<script setup>
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from "vue";
import { ALL_MOVES, FACES, SIDES, applyMoves, describeMove, geometry, sizeOf } from "../cube/model.js";
import { placeOf } from "../cube/cases.js";
import Cube3D from "./Cube3D.vue";

const props = defineProps({
  state: { type: Array, required: true },
  // [{ name?, goal?, tip?, steps: [{ note?, moves }] }]
  stages: { type: Array, required: true },
  link: { type: String, required: true },
});

// One flat list of moves, each remembering where it came from.
const moves = [];
const groups = props.stages.map((stage) => ({
  ...stage,
  steps: stage.steps.map((step) => ({
    ...step,
    items: step.moves.map((move) => {
      moves.push({ move, stage, step });
      return { move, index: moves.length - 1 };
    }),
  })),
}));

// states[i] is the cube after the first i moves.
const states = [props.state];
for (const { move } of moves) states.push(applyMoves(states.at(-1), [move]));

const position = ref(0);
const playing = ref(false);
const turning = shallowRef(null);
const speed = ref(1);
const current = computed(() => moves[position.value]);

// The pieces the current step is about stay bright, wherever they are right now.
const bright = computed(() => {
  const focus = current.value?.step.focus;
  return focus && new Set(focus.flatMap((piece) => placeOf(states[position.value], piece).stickers));
});

// Which faces those pieces are on, since the 3D view only shows three at a time.
const lookAt = computed(() => {
  if (!bright.value) return "";
  const { stickers } = geometry(sizeOf(props.state));
  const faces = new Set([...bright.value].map((i) => stickers[i].face));
  const names = FACES.filter((f) => faces.has(f)).map((f) => SIDES[f]);
  return `Highlighted on the ${new Intl.ListFormat("en").format(names)} ${names.length === 1 ? "face" : "faces"}.`;
});

let frame = null;
let timer = null;
let locked = false; // a right answer is turning the cube; ignore taps until it lands

function stop() {
  cancelAnimationFrame(frame);
  clearTimeout(timer);
  locked = false;
  playing.value = false;
  turning.value = null;
}

function animate(direction, then) {
  const target = position.value + direction;
  if (target < 0 || target > moves.length) return stop();

  let { move } = moves[Math.min(position.value, target)];
  // Going back plays the opposite turn.
  if (direction < 0 && !move.endsWith("2")) move = move.endsWith("'") ? move[0] : `${move}'`;

  const duration = (move.endsWith("2") ? 650 : 420) / speed.value;
  let start = null;
  const tick = (now) => {
    start ??= now;
    const t = Math.min(1, (now - start) / duration);
    if (t < 1) {
      turning.value = { move, progress: (1 - Math.cos(Math.PI * t)) / 2 };
      frame = requestAnimationFrame(tick);
    } else {
      turning.value = null;
      position.value = target;
      then?.();
    }
  };
  frame = requestAnimationFrame(tick);
}

function step(direction) {
  stop();
  animate(direction);
}

function play() {
  if (playing.value) return stop();
  stop();
  if (position.value === moves.length) position.value = 0;
  playing.value = true;
  const next = () => {
    if (position.value === moves.length) return stop();
    animate(1, () => (timer = setTimeout(next, 250 / speed.value)));
  };
  next();
}

// Practice: the person picks each move; the cube only turns when they are right.
const learn = props.stages.some((stage) => stage.name);
const practice = ref(false);
const firstTry = ref(0);
const misses = ref(0); // wrong guesses at the current move
const hint = ref("");

function resetPractice() {
  firstTry.value = 0;
  misses.value = 0;
  hint.value = "";
}

function setPractice(on) {
  stop();
  practice.value = on;
  position.value = 0;
  resetPractice();
}

function answer(move) {
  if (!current.value || locked) return;
  if (move === current.value.move) {
    if (!misses.value) firstTry.value++;
    misses.value = 0;
    hint.value = "";
    locked = true;
    animate(1, () => (locked = false));
  } else {
    misses.value++;
    hint.value = misses.value < 2 ? "Not that one. Look at the case again and try another." : `Not quite. The move is ${current.value.move}.`;
  }
}

const copied = ref("");
async function copy(text, what) {
  try {
    await navigator.clipboard.writeText(text);
    copied.value = what;
  } catch {
    copied.value = "failed";
  }
  setTimeout(() => (copied.value = ""), 2000);
}

function jump(to) {
  stop();
  position.value = to;
  if (practice.value) {
    misses.value = 0;
    hint.value = "";
    if (to === 0) firstTry.value = 0;
  }
}

// Arrow keys step through; space plays. A focused button keeps its own space and enter.
function onKey(event) {
  if (event.metaKey || event.ctrlKey || event.altKey || event.target.closest("input, textarea, select")) return;
  if (event.key === "ArrowRight") step(1);
  else if (event.key === "ArrowLeft" && !practice.value) step(-1);
  else if (event.key === " " && !practice.value && !event.target.closest("button")) {
    event.preventDefault();
    play();
  }
}
onMounted(() => window.addEventListener("keydown", onKey));
onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKey);
  stop();
});
</script>

<template>
  <section class="card solution">
    <h2>Solution · {{ moves.length }} moves</h2>

    <p v-if="!moves.length">This cube is already solved.</p>

    <template v-else>
      <Cube3D :state="states[position]" :turning="turning" :bright="bright" />

      <div class="now" aria-live="polite">
        <template v-if="current">
          <p class="counter">
            Move {{ position + 1 }} of {{ moves.length }}<template v-if="practice"> · {{ firstTry }} right first time</template>
          </p>
          <template v-if="practice">
            <p class="big-move">?</p>
            <p>Which move comes next? Use the case below, then tap a move.</p>
          </template>
          <template v-else>
            <p class="big-move">{{ current.move }}</p>
            <p>{{ describeMove(current.move) }}</p>
          </template>
          <p v-if="current.stage.name" class="muted">
            <strong>{{ current.stage.name }}:</strong> {{ current.step.note }}
          </p>
          <p v-if="current.step.case" class="case">{{ current.step.case }}</p>
          <p v-if="lookAt" class="muted">{{ lookAt }}</p>
          <p v-if="hint" class="hint" role="status">{{ hint }}</p>
        </template>
        <template v-else>
          <p class="done">Solved</p>
          <p v-if="practice">{{ firstTry }} of {{ moves.length }} moves right first time.</p>
        </template>
      </div>

      <div v-if="practice && current" class="pad" role="group" aria-label="Choose the next move">
        <button v-for="m in ALL_MOVES" :key="m" type="button" class="move" @click="answer(m)">{{ m }}</button>
      </div>

      <div class="controls">
        <button type="button" :disabled="position === 0" @click="jump(0)">Start</button>
        <template v-if="!practice">
          <button type="button" :disabled="position === 0" @click="step(-1)">Back</button>
          <button type="button" class="primary" @click="play">{{ playing ? "Pause" : "Play" }}</button>
        </template>
        <button type="button" :disabled="position === moves.length" @click="step(1)">{{ practice ? "Skip" : "Next" }}</button>
      </div>

      <div class="controls">
        <button v-if="learn" type="button" :aria-pressed="practice" @click="setPractice(!practice)">
          Try it yourself
        </button>
        <label class="speed">
          Speed
          <input v-model.number="speed" type="range" min="0.5" max="3" step="0.25" />
          {{ speed }}x
        </label>
      </div>

      <div class="controls">
        <button type="button" @click="copy(moves.map((m) => m.move).join(' '), 'moves')">
          {{ copied === "moves" ? "Copied" : "Copy moves" }}
        </button>
        <button type="button" @click="copy(link, 'link')">{{ copied === "link" ? "Copied" : "Copy link" }}</button>
      </div>
      <p v-if="copied === 'failed'" class="errors" role="alert">Your browser blocked copying.</p>

      <div
        v-for="(stage, s) in groups"
        :key="s"
        :class="['stage-block', { here: stage.name && current?.stage.name === stage.name }]"
      >
        <template v-if="stage.name">
          <h3>{{ s + 1 }}. {{ stage.name }}</h3>
          <p>{{ stage.goal }}</p>
          <p class="muted">{{ stage.tip }}</p>
          <p v-if="!stage.steps.length" class="muted">Already done on your cube.</p>
        </template>
        <div v-for="(part, p) in stage.steps" :key="p" class="step">
          <p v-if="part.note" class="note">{{ part.note }}</p>
          <p v-if="part.case" class="note case">{{ part.case }}</p>
          <!-- The moves are the answers, so practice hides them. -->
          <div v-if="!practice" class="moves">
            <button
              v-for="item in part.items"
              :key="item.index"
              type="button"
              :class="['move', { past: item.index < position, active: item.index === position }]"
              :aria-current="item.index === position ? 'step' : undefined"
              @click="jump(item.index)"
            >
              {{ item.move }}
            </button>
          </div>
        </div>
      </div>
    </template>
  </section>
</template>
