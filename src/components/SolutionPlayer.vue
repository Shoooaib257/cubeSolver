<script setup>
import { computed, onBeforeUnmount, ref, shallowRef } from "vue";
import { applyMoves, describeMove } from "../cube/model.js";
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
const current = computed(() => moves[position.value]);

// The pieces the current step is about stay bright, wherever they are right now.
const bright = computed(() => {
  const focus = current.value?.step.focus;
  return focus && new Set(focus.flatMap((piece) => placeOf(states[position.value], piece).stickers));
});

let frame = null;
let timer = null;

function stop() {
  cancelAnimationFrame(frame);
  clearTimeout(timer);
  playing.value = false;
  turning.value = null;
}

function animate(direction, then) {
  const target = position.value + direction;
  if (target < 0 || target > moves.length) return stop();

  let { move } = moves[Math.min(position.value, target)];
  // Going back plays the opposite turn.
  if (direction < 0 && !move.endsWith("2")) move = move.endsWith("'") ? move[0] : `${move}'`;

  const duration = move.endsWith("2") ? 650 : 420;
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
    animate(1, () => (timer = setTimeout(next, 250)));
  };
  next();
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
}

onBeforeUnmount(stop);
</script>

<template>
  <section class="card solution">
    <h2>Solution · {{ moves.length }} moves</h2>

    <p v-if="!moves.length">This cube is already solved.</p>

    <template v-else>
      <Cube3D :state="states[position]" :turning="turning" :bright="bright" />

      <div class="now" aria-live="polite">
        <template v-if="current">
          <p class="counter">Move {{ position + 1 }} of {{ moves.length }}</p>
          <p class="big-move">{{ current.move }}</p>
          <p>{{ describeMove(current.move) }}</p>
          <p v-if="current.stage.name" class="muted">
            <strong>{{ current.stage.name }}:</strong> {{ current.step.note }}
          </p>
          <p v-if="current.step.case" class="case">{{ current.step.case }}</p>
        </template>
        <p v-else class="done">Solved!</p>
      </div>

      <div class="controls">
        <button type="button" :disabled="position === 0" @click="jump(0)">Start</button>
        <button type="button" :disabled="position === 0" @click="step(-1)">Back</button>
        <button type="button" class="primary" @click="play">{{ playing ? "Pause" : "Play" }}</button>
        <button type="button" :disabled="position === moves.length" @click="step(1)">Next</button>
      </div>

      <div class="controls">
        <button type="button" @click="copy(moves.map((m) => m.move).join(' '), 'moves')">
          {{ copied === "moves" ? "Copied!" : "Copy moves" }}
        </button>
        <button type="button" @click="copy(link, 'link')">{{ copied === "link" ? "Copied!" : "Copy link" }}</button>
      </div>
      <p v-if="copied === 'failed'" class="errors" role="alert">Your browser blocked copying.</p>

      <div v-for="(stage, s) in groups" :key="s" class="stage-block">
        <template v-if="stage.name">
          <h3>{{ s + 1 }}. {{ stage.name }}</h3>
          <p>{{ stage.goal }}</p>
          <p class="muted">{{ stage.tip }}</p>
          <p v-if="!stage.steps.length" class="muted">Already done on your cube.</p>
        </template>
        <div v-for="(part, p) in stage.steps" :key="p" class="step">
          <p v-if="part.note" class="note">{{ part.note }}</p>
          <p v-if="part.case" class="note case">{{ part.case }}</p>
          <div class="moves">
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
