<script setup>
import { computed, reactive, ref, shallowRef, watch } from "vue";
import { COLORS, FACES, applyMoves, randomScramble, solvedState } from "./cube/model.js";
import { validate } from "./cube/validate.js";
import { learnSolve } from "./cube/learn.js";
import CubeNet from "./components/CubeNet.vue";
import SolutionPlayer from "./components/SolutionPlayer.vue";

// An unpainted Net; only the 3x3 centres are known in advance.
const blank = (n) => solvedState(n).map((face, i) => (n === 3 && i % 9 === 4 ? face : null));

const size = ref(3);
const mode = ref("short");
const brush = ref("U");
// Each size keeps its own painting.
const paintings = reactive({ 2: blank(2), 3: blank(3) });
const state = computed(() => paintings[size.value]);

const errors = ref([]);
const solution = shallowRef(null);
const solving = ref(false);
let request = 0;

const left = computed(() =>
  Object.fromEntries(FACES.map((f) => [f, size.value ** 2 - state.value.filter((c) => c === f).length])),
);

// Any change to the question makes the old answer wrong.
function forget() {
  request++;
  errors.value = [];
  solution.value = null;
  solving.value = false;
}
watch([size, mode], forget);

function setPainting(next) {
  paintings[size.value] = next;
  forget();
}
const paint = (index) => setPainting(state.value.map((c, i) => (i === index ? brush.value : c)));
const clear = () => setPainting(blank(size.value));
const fillSolved = () => setPainting(solvedState(size.value));
const scramble = () => setPainting(applyMoves(solvedState(size.value), randomScramble()));

async function solve() {
  forget();
  const painted = [...state.value];
  errors.value = validate(painted);
  if (errors.value.length) return;

  const mine = request;
  solving.value = true;
  try {
    let stages;
    if (mode.value === "learn") {
      stages = learnSolve(painted);
    } else {
      // Loaded on demand so the solver's worker never shares a file with page code.
      const { shortSolve } = await import("./cube/short.js");
      stages = [{ steps: [{ moves: await shortSolve(painted) }] }];
    }
    if (mine === request) solution.value = { id: mine, state: painted, stages };
  } catch (error) {
    console.error(error);
    if (mine === request) errors.value = ["The solver failed. Reload the page and try again."];
  } finally {
    if (mine === request) solving.value = false;
  }
}
</script>

<template>
  <header>
    <h1>Cube Solver</h1>
    <p>Paint your scrambled cube, then follow the moves.</p>
  </header>

  <main>
    <section class="card">
      <div class="toggle" role="group" aria-label="Cube size">
        <button v-for="n in [2, 3]" :key="n" type="button" :aria-pressed="size === n" @click="size = n">
          {{ n }}x{{ n }}
        </button>
      </div>

      <p v-if="size === 3">
        Hold your cube with the <strong>yellow centre on top</strong> and the
        <strong>green centre facing you</strong>. Keep it that way while painting and solving.
      </p>
      <p v-else>
        Hold your cube any way you like, but keep the same side on top and the same side facing you while
        painting and solving.
      </p>

      <details>
        <summary>How to read each face</summary>
        <p>
          Left, right and back: turn the whole cube until that side faces you, keeping the same side on top.
          Top: tip the cube towards you, so the front edge is at the bottom. Bottom: tip it away from you,
          so the front edge is at the top.
        </p>
      </details>

      <div class="palette" role="group" aria-label="Paint colour">
        <button
          v-for="f in FACES"
          :key="f"
          type="button"
          class="swatch"
          :aria-pressed="brush === f"
          @click="brush = f"
        >
          <span class="dot" :style="{ background: COLORS[f].hex }" />
          <span>{{ COLORS[f].name }}</span>
          <small>{{ left[f] }} left</small>
        </button>
      </div>

      <CubeNet :state="state" :size="size" @paint="paint" />

      <div class="row">
        <button type="button" @click="scramble">Random scramble</button>
        <button type="button" @click="fillSolved">Fill as solved</button>
        <button type="button" @click="clear">Clear</button>
      </div>

      <fieldset class="modes">
        <legend>Kind of solution</legend>
        <label>
          <input v-model="mode" type="radio" value="short" />
          <span><strong>Short solve</strong> — as few moves as practical</span>
        </label>
        <label>
          <input v-model="mode" type="radio" value="learn" />
          <span><strong>Learn solve</strong> — beginner method, explained in stages</span>
        </label>
      </fieldset>

      <button type="button" class="primary solve" :disabled="solving" @click="solve">
        {{ solving ? "Searching…" : "Solve" }}
      </button>

      <ul v-if="errors.length" class="errors" role="alert">
        <li v-for="error in errors" :key="error">{{ error }}</li>
      </ul>
    </section>

    <SolutionPlayer v-if="solution" :key="solution.id" :state="solution.state" :stages="solution.stages" />
    <section v-else class="card placeholder">
      <p>Your solution will appear here.</p>
      <p class="muted">
        Moves: <strong>U D R L F B</strong> mean top, bottom, right, left, front, back. A letter alone is a
        quarter turn clockwise, <strong>'</strong> is anticlockwise, <strong>2</strong> is a half turn.
      </p>
    </section>
  </main>
</template>
