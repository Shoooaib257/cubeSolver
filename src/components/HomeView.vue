<script setup>
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from "vue";
import { applyMoves, invert, parseMoves, solvedState } from "../cube/model.js";
import Cube3D from "./Cube3D.vue";

const emit = defineEmits(["go"]);

const LINES = ["Solve", "the cube"];
// Letters rise one after another, counted across both lines.
const delay = (line, i) => `${(line ? LINES[0].length + i : i) * 50}ms`;

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

// The cube arrives a few turns from solved and finishes itself.
const MOVES = parseMoves("R U R' U' F' U F");
const state = shallowRef(still ? solvedState(3) : applyMoves(solvedState(3), invert(MOVES)));
const turning = shallowRef(null);
let frame = null;
let timer = null;
let wait = null;

function play(at) {
  if (at === MOVES.length) return;
  const move = MOVES[at];
  let start = null;
  const tick = (now) => {
    start ??= now;
    const t = Math.min(1, (now - start) / 180);
    if (t < 1) {
      turning.value = { move, progress: (1 - Math.cos(Math.PI * t)) / 2 };
      frame = requestAnimationFrame(tick);
    } else {
      turning.value = null;
      state.value = applyMoves(state.value, [move]);
      play(at + 1);
    }
  };
  frame = requestAnimationFrame(tick);
}

// Start: turn the cube to face you, fly into it, and let the dark page open from there.
const leaving = ref(false);
const facing = computed(() => (leaving.value ? "front" : null));
function start(event) {
  if (still || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (leaving.value) return;
  leaving.value = true;
  const { href } = event.currentTarget;
  wait = setTimeout(() => emit("go", href), 700);
}

const home = location.pathname;
onMounted(() => {
  if (!still) timer = setTimeout(() => play(0), 700);
});
onBeforeUnmount(() => {
  cancelAnimationFrame(frame);
  clearTimeout(timer);
  clearTimeout(wait);
});
</script>

<template>
  <div :class="['hero', { leaving }]">
    <h1>
      <span class="sr-only">Solve the cube</span>
      <span v-for="(line, l) in LINES" :key="line" class="line" aria-hidden="true">
        <span v-for="(c, i) in line" :key="i" class="letter" :style="{ animationDelay: delay(l, i) }">{{ c === " " ? "\u00a0" : c }}</span>
      </span>
    </h1>
    <div class="hero-cube">
      <Cube3D :state="state" :turning="turning" :facing="facing" />
    </div>
    <div class="hero-foot">
      <p>Scan or paint your scrambled cube and follow the moves, or learn the method and race the clock.</p>
      <div class="row">
        <a class="button primary" :href="`${home}?view=solve`" @click="start">Start Solving</a>
        <a class="button" :href="`${home}?view=solve#daily`">Cube of the Day</a>
      </div>
    </div>
    <div class="portal" aria-hidden="true" />
  </div>
</template>
