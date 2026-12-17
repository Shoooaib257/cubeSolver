<script setup>
import { computed, nextTick, onMounted, reactive, ref, shallowRef, watch } from "vue";
import { ALL_MOVES, COLORS, FACES, applyMoves, parseMoves, randomScramble, solvedState } from "./cube/model.js";
import { dailyNumber, dailyScramble } from "./cube/daily.js";
import { validate } from "./cube/validate.js";
import { decode, encode } from "./cube/share.js";
import { learnSolve } from "./cube/learn.js";
import CaseDrill from "./components/CaseDrill.vue";
import Cube3D from "./components/Cube3D.vue";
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
  typedError.value = "";
  errors.value = [];
  solution.value = null;
  solving.value = false;
}
watch([size, mode], forget);
watch(size, () => (undo.value = null));

function setPainting(next) {
  paintings[size.value] = next;
  forget();
}
// The painting just before the last Clear, Fill, Scramble or typed scramble.
const undo = shallowRef(null);
function replace(next) {
  undo.value = state.value;
  setPainting(next);
}
const paint = (index) => setPainting(state.value.map((c, i) => (i === index ? brush.value : c)));
const clear = () => replace(blank(size.value));
const fillSolved = () => replace(solvedState(size.value));
const scramble = () => replace(applyMoves(solvedState(size.value), randomScramble()));

const typed = ref("");
const typedError = ref("");
function useTyped() {
  // Phones and chat apps turn ' into a curly quote.
  typedError.value = "";
  const moves = parseMoves(typed.value.replaceAll("’", "'"));
  const bad = moves.filter((move) => !ALL_MOVES.includes(move));
  if (!bad.length) return replace(applyMoves(solvedState(size.value), moves));
  forget();
  typedError.value = `Not a move: ${bad.join(" ")}. Use U R F D L B, each with ' or 2 if needed.`;
}

const drill = ref(false);

async function solve(daily = null) {
  drill.value = false;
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
    if (mine === request) solution.value = { id: mine, state: painted, stages, mode: mode.value, daily };
  } catch (error) {
    console.error(error);
    if (mine === request) errors.value = ["The solver failed. Reload the page and try again."];
  } finally {
    if (mine === request) solving.value = false;
  }
}

async function useDaily() {
  const number = dailyNumber();
  size.value = 3;
  mode.value = "learn";
  await nextTick(); // let the size and mode watcher clear the old answer first
  paintings[3] = applyMoves(solvedState(3), dailyScramble(number));
  solve(number);
}

const link = computed(
  () => solution.value && `${location.origin}${location.pathname}#${encode(solution.value.state, solution.value.mode)}`,
);

// A Share Link opens with its cube painted and solved, whether it loads the page or is
// pasted into a tab that already has it open. Drop it from the address afterwards so a
// reload does not bring back an old cube.
async function openLink() {
  const daily = location.hash === "#daily";
  const shared = decode(location.hash);
  if (!daily && !shared) return;
  history.replaceState(null, "", location.pathname + location.search);
  if (daily) return useDaily();
  size.value = shared.size;
  mode.value = shared.mode;
  paintings[shared.size] = shared.state;
  await nextTick(); // let the size and mode watcher clear the old answer first
  solve();
}
onMounted(() => {
  openLink();
  window.addEventListener("hashchange", openLink);
});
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
        <button type="button" @click="scramble">Random Scramble</button>
        <button type="button" @click="fillSolved">Fill as Solved</button>
        <button type="button" @click="clear">Clear</button>
        <button v-if="undo" type="button" @click="setPainting(undo); undo = null">Undo</button>
      </div>

      <form class="scramble" @submit.prevent="useTyped">
        <input
          v-model="typed"
          name="scramble"
          aria-label="Scramble moves"
          :aria-describedby="typedError ? 'scramble-error' : undefined"
          :aria-invalid="!!typedError"
          placeholder="Type a scramble, e.g. R U R' F2 D L'…"
          autocapitalize="characters"
          autocomplete="off"
          spellcheck="false"
        />
        <button type="submit">Use Scramble</button>
      </form>
      <p v-if="typedError" id="scramble-error" class="errors" role="alert">{{ typedError }}</p>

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

      <button type="button" class="primary solve" :disabled="solving" @click="solve()">
        {{ solving ? "Searching…" : "Solve" }}
      </button>

      <div class="row extras">
        <button type="button" @click="useDaily">Cube of the Day</button>
        <button type="button" :aria-pressed="drill" @click="drill = !drill">Case Drill</button>
      </div>

      <ul v-if="errors.length" class="errors" role="alert">
        <li v-for="error in errors" :key="error">{{ error }}</li>
      </ul>
    </section>

    <CaseDrill v-if="drill" @close="drill = false" />
    <SolutionPlayer
      v-else-if="solution"
      :key="solution.id"
      :state="solution.state"
      :stages="solution.stages"
      :link="link"
      :daily="solution.daily"
    />
    <section v-else class="card placeholder">
      <Cube3D :state="solvedState(size)" />
      <p>Your solution will appear here.</p>
      <p class="muted">
        Moves: <strong>U D R L F B</strong> mean top, bottom, right, left, front, back. A letter alone is a
        quarter turn clockwise, <strong>'</strong> is anticlockwise, <strong>2</strong> is a half turn.
      </p>
    </section>
  </main>
</template>
