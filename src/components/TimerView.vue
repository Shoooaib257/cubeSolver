<script setup>
import { computed, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref, watch } from "vue";
import { applyMoves, randomScramble, solvedState } from "../cube/model.js";
import { encode } from "../cube/share.js";
import { average, best, formatTime, inspectionPenalty, parseTimes, result } from "../cube/timer.js";
import { setQuery } from "../url.js";
import Cube3D from "./Cube3D.vue";

const STORE = "cube-times";
const HOLD = 300; // ms the key must be held before the green lamp

const sizeFromAddress = () => (new URLSearchParams(location.search).get("size") === "2" ? 2 : 3);
const size = ref(sizeFromAddress());
const newScramble = () => randomScramble(size.value === 3 ? 20 : 10);
const scramble = ref(newScramble());
const cube = computed(() => applyMoves(solvedState(size.value), scramble.value));
const solutionHref = computed(() => `${location.pathname}?view=solve#${encode(cube.value, "learn")}`);

// ---- Saved times
const blocked = ref(false);
function load() {
  try {
    return parseTimes(localStorage.getItem(STORE));
  } catch {
    blocked.value = true;
    return parseTimes(null);
  }
}
const all = ref(load());
function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify(all.value));
  } catch {
    blocked.value = true;
  }
}
const times = computed(() => all.value[size.value]);
const stats = computed(() => [
  ["Best", best(times.value)],
  ["Average of 5", average(times.value, 5)],
  ["Average of 12", average(times.value, 12)],
]);
const rows = computed(() => times.value.map((time, i) => ({ time, number: i + 1 })).reverse());

// ---- The timer
const phase = ref("idle"); // idle | inspecting | running
const hold = ref(null); // null | holding | ready
const inspect = ref(false);
const elapsed = ref(0);
const lastId = ref(null); // the Time just recorded, shown until the next attempt
const said = ref(""); // for screen readers: changes of state, never the running digits
let started = 0;
let inspected = 0;
let armInspection = false;
let holdTimer = null;
let frame = null;

const last = computed(() => times.value.find((t) => t.id === lastId.value));

function tick() {
  elapsed.value = performance.now() - (phase.value === "running" ? started : inspected);
  frame = requestAnimationFrame(tick);
}

function cancelHold() {
  clearTimeout(holdTimer);
  hold.value = null;
  armInspection = false;
}

function reset() {
  cancelHold();
  cancelAnimationFrame(frame);
  phase.value = "idle";
}

function press() {
  if (phase.value === "running") return stop();
  if (phase.value === "idle" && inspect.value) {
    armInspection = true; // inspection starts on release
    return;
  }
  hold.value = "holding";
  holdTimer = setTimeout(() => {
    hold.value = "ready";
    said.value = "Ready. Release to start.";
  }, HOLD);
}

function release() {
  if (armInspection) {
    armInspection = false;
    lastId.value = null;
    phase.value = "inspecting";
    inspected = performance.now();
    said.value = "Inspection started. 15 seconds.";
    tick();
  } else if (hold.value === "ready") {
    start();
  } else {
    cancelHold();
  }
}

let penalty = "";
function start() {
  penalty = phase.value === "inspecting" ? inspectionPenalty(performance.now() - inspected) : "";
  cancelHold();
  cancelAnimationFrame(frame);
  lastId.value = null;
  phase.value = "running";
  started = performance.now();
  said.value = "Timer started.";
  tick();
}

function stop() {
  const time = { id: Date.now(), ms: Math.round(performance.now() - started), penalty };
  reset();
  // Re-read first, so a second tab's times are not written over.
  if (!blocked.value) all.value = load();
  all.value[size.value].push(time);
  save();
  lastId.value = time.id;
  removed.value = null;
  scramble.value = newScramble();
  said.value = `Time ${formatTime(result(time))}.`;
}

const shown = computed(() => {
  if (phase.value === "running") return formatTime(elapsed.value);
  if (hold.value === "ready") return "0.00";
  if (phase.value === "inspecting") {
    const late = inspectionPenalty(elapsed.value);
    return late ? late.toUpperCase() : String(Math.ceil((15_000 - elapsed.value) / 1000));
  }
  return last.value ? formatTime(result(last.value)) : "0.00";
});

const prompt = computed(() => {
  if (phase.value === "running") return "Press any key or tap to stop";
  if (hold.value === "ready") return "Release to start";
  if (hold.value) return "Keep holding";
  if (phase.value === "inspecting") return "Inspecting. Hold space or the mat to start";
  return inspect.value ? "Press space or tap to start inspection" : "Hold space or the mat, then release";
});

// ---- Input
function onKeydown(event) {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (phase.value === "running") {
    event.preventDefault();
    if (!event.repeat) stop();
    return;
  }
  if (event.key === "Escape") return reset();
  // A focused control keeps its own space.
  if (event.key !== " " || event.target.closest("input, summary, button:not(.mat)")) return;
  event.preventDefault();
  if (!event.repeat) press();
}
function onKeyup(event) {
  if (event.key === " " && (hold.value || armInspection)) {
    event.preventDefault();
    release();
  }
}
function onPointerdown(event) {
  if (event.button) return;
  event.currentTarget.setPointerCapture(event.pointerId);
  press();
}

// ---- History
const removed = ref(null);
function change(time, value) {
  time.penalty = time.penalty === value ? "" : value;
  save();
}
function remove(time) {
  const list = all.value[size.value];
  const at = list.indexOf(time);
  list.splice(at, 1);
  removed.value = { time, at, size: size.value };
  save();
}
function restore() {
  all.value[removed.value.size].splice(removed.value.at, 0, removed.value.time);
  removed.value = null;
  save();
}
function onStorage(event) {
  if (event.key === STORE && !blocked.value) all.value = load();
}

watch(size, () => {
  reset();
  lastId.value = null;
  removed.value = null;
  scramble.value = newScramble();
  setQuery("timer", { size: size.value === 2 && 2 });
});

function listen() {
  window.addEventListener("keydown", onKeydown);
  window.addEventListener("keyup", onKeyup);
  window.addEventListener("blur", cancelHold);
  window.addEventListener("storage", onStorage);
}
function leave() {
  reset(); // an attempt left part way is thrown away
  window.removeEventListener("keydown", onKeydown);
  window.removeEventListener("keyup", onKeyup);
  window.removeEventListener("blur", cancelHold);
  window.removeEventListener("storage", onStorage);
}
onMounted(listen);
onActivated(() => {
  listen();
  if (new URLSearchParams(location.search).has("size")) size.value = sizeFromAddress();
  setQuery("timer", { size: size.value === 2 && 2 });
  if (!blocked.value) all.value = load();
});
onDeactivated(leave);
onBeforeUnmount(leave);
</script>

<template>
  <div class="timer-view">
    <section class="timer-main">
      <h1>Timer</h1>

      <div class="row">
        <div class="toggle" role="group" aria-label="Cube size">
          <button v-for="n in [2, 3]" :key="n" type="button" :aria-pressed="size === n" @click="size = n">
            {{ n }}x{{ n }}
          </button>
        </div>
        <label class="check"><input v-model="inspect" type="checkbox" /> 15-second inspection</label>
      </div>

      <p class="scramble-text" translate="no">{{ scramble.join(" ") }}</p>

      <button
        type="button"
        :class="['mat', phase, hold, { finished: last && phase === 'idle' && !hold }]"
        @pointerdown="onPointerdown"
        @pointerup="release"
        @pointercancel="cancelHold"
        @contextmenu.prevent
      >
        <span class="lamps" aria-hidden="true">
          <span :class="['lamp', 'red', { off: !hold && phase !== 'running' }]" />
          <span :class="['lamp', 'green', { off: hold !== 'ready' && phase !== 'running' }]" />
        </span>
        <span class="time" aria-hidden="true">
          <span v-for="(c, i) in shown" :key="i" :class="{ digit: c >= '0' && c <= '9' }">{{ c }}</span>
        </span>
        <span class="prompt">{{ prompt }}</span>
      </button>
      <p class="sr-only" role="status">{{ said }}</p>

      <div class="timer-scramble">
        <Cube3D :state="cube" />
        <div>
          <p v-if="size === 3">Scramble with the yellow centre on top and the green centre facing you.</p>
          <p v-else>Scramble holding the same side on top and the same side facing you throughout.</p>
          <div class="row">
            <button type="button" :disabled="phase !== 'idle'" @click="scramble = newScramble()">New Scramble</button>
            <a class="button" :href="solutionHref">Show Me the Solution</a>
          </div>
        </div>
      </div>
    </section>

    <section class="card history">
      <h2>Times · {{ size }}x{{ size }}</h2>
      <dl class="stats">
        <div v-for="[label, value] in stats" :key="label">
          <dt>{{ label }}</dt>
          <dd>{{ formatTime(value) }}</dd>
        </div>
      </dl>
      <p v-if="blocked" class="errors" role="alert">
        Your browser is blocking storage, so these times will be lost when you close the page.
      </p>
      <p v-if="removed && removed.size === size" role="status">
        Deleted {{ formatTime(result(removed.time)) }}.
        <button type="button" class="link" @click="restore">Undo</button>
      </p>
      <p v-if="!rows.length" class="muted">No times yet. Scramble your cube and start the timer.</p>
      <ol v-else class="times">
        <li v-for="{ time, number } in rows" :key="time.id">
          <span class="number">{{ number }}</span>
          <span class="value">{{ formatTime(result(time)) }}{{ time.penalty === "+2" ? "+" : "" }}</span>
          <button type="button" :aria-pressed="time.penalty === '+2'" :aria-label="`Plus 2 on time ${number}`" @click="change(time, '+2')">+2</button>
          <button type="button" :aria-pressed="time.penalty === 'dnf'" :aria-label="`Did not finish on time ${number}`" @click="change(time, 'dnf')">DNF</button>
          <button type="button" :aria-label="`Delete time ${number}`" @click="remove(time)">×</button>
        </li>
      </ol>
    </section>
  </div>
</template>
