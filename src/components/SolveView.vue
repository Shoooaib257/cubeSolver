<script setup>
import { computed, nextTick, onActivated, reactive, ref, shallowRef, watch } from "vue";
import { ALL_MOVES, COLORS, FACES, applyMoves, parseMoves, randomScramble, solvedState } from "../cube/model.js";
import { dailyNumber, dailyScramble } from "../cube/daily.js";
import { validate } from "../cube/validate.js";
import { decode, encode } from "../cube/share.js";
import { learnSolve } from "../cube/learn.js";
import { setQuery } from "../url.js";
import Cube3D from "./Cube3D.vue";
import CubeNet from "./CubeNet.vue";
import CubeScanner from "./CubeScanner.vue";
import SolutionPlayer from "./SolutionPlayer.vue";

// An unpainted Net; only the 3x3 centres are known in advance.
const blank = (n) => solvedState(n).map((face, i) => (n === 3 && i % 9 === 4 ? face : null));

const props = defineProps({
  // { hash } from a Share Link or the Cube of the Day address.
  incoming: { type: Object, default: null },
});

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
watch(size, () => {
  undo.value = null;
  unsure.value = [];
  scanned.value = false;
});

// Stickers a scan was not sure of, until they are painted over.
const unsure = ref([]);
const scanning = ref(false);
const scanned = ref(false);
function useScan(found) {
  scanning.value = false;
  replace(found.state);
  unsure.value = found.unsure;
  scanned.value = true;
}

function setPainting(next) {
  unsure.value = [];
  scanned.value = false;
  paintings[size.value] = next;
  forget();
}
// The painting just before the last Clear, Fill, Scramble or typed scramble.
const undo = shallowRef(null);
function replace(next) {
  undo.value = state.value;
  setPainting(next);
}
function paint(index) {
  undo.value = null; // undoing now would also throw away this sticker
  const still = unsure.value.filter((i) => i !== index);
  const wasScan = scanned.value;
  setPainting(state.value.map((c, i) => (i === index ? brush.value : c)));
  unsure.value = still;
  scanned.value = wasScan;
}
const clear = () => replace(blank(size.value));
const fillSolved = () => replace(solvedState(size.value));
const scramble = () => replace(applyMoves(solvedState(size.value), randomScramble()));

const typed = ref("");
const typedError = ref("");
const input = ref(null);
function useTyped() {
  // Phones and chat apps turn ' into a curly quote.
  typedError.value = "";
  const moves = parseMoves(typed.value.replaceAll("’", "'"));
  const bad = moves.filter((move) => !ALL_MOVES.includes(move));
  if (!bad.length) return replace(applyMoves(solvedState(size.value), moves));
  forget();
  typedError.value = `Not a move: ${bad.join(" ")}. Use U R F D L B, each with ' or 2 if needed.`;
  input.value.focus();
}

async function solve(daily = null) {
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
      const { shortSolve } = await import("../cube/short.js");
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
  undo.value = null;
  unsure.value = [];
  scanned.value = false;
  paintings[3] = applyMoves(solvedState(3), dailyScramble(number));
  solve(number);
}

const link = computed(
  () => solution.value && `${location.origin}${location.pathname}#${encode(solution.value.state, solution.value.mode)}`,
);

// A Share Link opens with its cube painted and solved. App takes it off the address.
async function open({ hash }) {
  if (hash === "#daily") return useDaily();
  const shared = decode(hash);
  size.value = shared.size;
  mode.value = shared.mode;
  await nextTick(); // let the size and mode watcher clear the old answer first
  undo.value = null;
  unsure.value = [];
  scanned.value = false;
  paintings[shared.size] = shared.state;
  solve();
}

// Size and mode live in the address too, while this view is the one showing.
function readAddress() {
  const query = new URLSearchParams(location.search);
  if (query.has("size")) size.value = query.get("size") === "2" ? 2 : 3;
  if (query.has("mode")) mode.value = query.get("mode") === "learn" ? "learn" : "short";
}
const writeAddress = () =>
  setQuery("solve", { size: size.value === 2 && 2, mode: mode.value === "learn" && "learn" });

readAddress();
watch(() => props.incoming, (incoming) => incoming && open(incoming), { immediate: true });
watch([size, mode], writeAddress);
onActivated(() => {
  readAddress();
  writeAddress();
});
</script>

<template>
  <div class="solve-view">
    <section class="card">
      <h1>Solve</h1>
      <p class="muted">Paint your scrambled cube, then follow the moves.</p>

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

      <div class="row">
        <button type="button" @click="scanning = true">Scan with Camera</button>
      </div>
      <CubeScanner v-if="scanning" :size="size" @done="useScan" @close="scanning = false" />
      <p v-if="scanned" class="hint" role="status">
        Check these colours against your cube<template v-if="unsure.length">, starting with the
        {{ unsure.length }} marked sticker{{ unsure.length === 1 ? "" : "s" }}</template>. Then press Solve.
      </p>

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

      <CubeNet :state="state" :size="size" :unsure="unsure" @paint="paint" />

      <div class="row">
        <button type="button" @click="scramble">Random Scramble</button>
        <button type="button" @click="fillSolved">Fill as Solved</button>
        <button type="button" @click="clear">Clear</button>
        <button v-if="undo" type="button" @click="setPainting(undo); undo = null">Undo</button>
      </div>

      <form class="scramble" @submit.prevent="useTyped">
        <input
          ref="input"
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
      </div>

      <ul v-if="errors.length" class="errors" role="alert">
        <li v-for="error in errors" :key="error">{{ error }}</li>
      </ul>
    </section>

    <SolutionPlayer
      v-if="solution"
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
  </div>
</template>
