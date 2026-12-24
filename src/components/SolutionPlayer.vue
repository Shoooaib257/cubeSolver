<script setup>
import { computed, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref, shallowRef, watch } from "vue";
import { ALL_MOVES, FACES, SIDES, applyMoves, describeMove, geometry, inverse, invert, sizeOf } from "../cube/model.js";
import { placeOf } from "../cube/cases.js";
import { nextStreak, resultText } from "../cube/daily.js";
import Cube3D from "./Cube3D.vue";

const props = defineProps({
  state: { type: Array, required: true },
  // [{ name?, goal?, tip?, steps: [{ note?, moves }] }]
  stages: { type: Array, required: true },
  link: { type: String, required: true },
  // The Cube of the Day number, or null for any other cube.
  daily: { type: Number, default: null },
});

// One flat list of moves, each remembering where it came from.
const moves = [];
const groups = props.stages.map((stage, s) => ({
  ...stage,
  steps: stage.steps.map((step) => ({
    ...step,
    items: step.moves.map((move) => {
      moves.push({ move, stage, step, s });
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
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    position.value = target;
    return then?.();
  }

  let { move } = moves[Math.min(position.value, target)];
  if (direction < 0) move = inverse(move); // going back plays the opposite turn
  say(move);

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
    animate(1, () => pause(next));
  };
  next();
}

// Between moves in Playback, wait long enough to finish reading the last one out.
function pause(then) {
  timer = setTimeout(() => (aloud.value && speechSynthesis.speaking ? pause(then) : then()), 250 / speed.value);
}

const canSpeak = "speechSynthesis" in window;
const aloud = ref(false);
function say(move) {
  // In Practice the spoken Move would give the answer away.
  if (!aloud.value || practice.value) return;
  speechSynthesis.cancel();
  speechSynthesis.speak(new SpeechSynthesisUtterance(describeMove(move).split(",")[0]));
}

const follow = ref(false);
const facing = computed(() => {
  if (!follow.value || practice.value) return null;
  return (turning.value?.move ?? current.value?.move)?.[0] ?? null;
});

// Moves that turn a solved real cube into this one: the Short Solve backwards.
const setup = ref("");
const setupFailed = ref(false);
const settingUp = ref(false);
async function showSetup() {
  settingUp.value = true;
  setupFailed.value = false;
  try {
    const { shortSolve } = await import("../cube/short.js");
    setup.value = invert(await shortSolve(props.state)).join(" ");
  } catch (error) {
    console.error(error);
    setup.value = "";
    setupFailed.value = true;
  }
  settingUp.value = false;
}

// Practice: the person picks each move; the cube only turns when they are right.
const learn = props.stages.some((stage) => stage.name);
const practice = ref(props.daily !== null);
const rights = ref(props.stages.map(() => 0)); // Moves right first time, per Stage
const firstTry = computed(() => rights.value.reduce((a, b) => a + b, 0));
const misses = ref(0); // wrong guesses at the current move
const hint = ref("");
const praised = ref(false); // the last pick was right

function resetPractice() {
  rights.value = props.stages.map(() => 0);
  misses.value = 0;
  hint.value = "";
  praised.value = false;
}

const keepScore = () => firstTry.value && !confirm("Start over? Your score so far will reset.");

function setPractice(on) {
  if (practice.value && !on && keepScore()) return;
  stop();
  practice.value = on;
  position.value = 0;
  resetPractice();
}

function answer(move) {
  if (!current.value || locked) return;
  if (move === current.value.move) {
    if (!misses.value) rights.value[current.value.s]++;
    misses.value = 0;
    hint.value = "";
    praised.value = true;
    locked = true;
    animate(1, () => (locked = false));
  } else {
    misses.value++;
    praised.value = false;
    hint.value = misses.value < 2 ? "Not that one. Look at the case again and try another." : `Not quite. The move is ${current.value.move}.`;
  }
}

// Only the first finish of a day counts: its result and streak are kept in the browser.
const STORE = "cube-of-the-day";
const result = ref(null);
function finishDaily() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORE));
  } catch {
    // Private windows may block storage; the result still shows.
  }
  if (saved?.last !== props.daily) {
    const stages = props.stages.map((stage, s) => ({
      right: rights.value[s],
      total: stage.steps.reduce((n, step) => n + step.moves.length, 0),
    }));
    const url = `${location.origin}${location.pathname}#daily`;
    saved = { last: props.daily, streak: nextStreak(saved, props.daily), text: resultText(props.daily, stages, url) };
    try {
      localStorage.setItem(STORE, JSON.stringify(saved));
    } catch {
      // As above.
    }
  }
  result.value = saved;
}
watch(position, (at) => {
  if (props.daily !== null && practice.value && at === moves.length) finishDaily();
});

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
  if (practice.value && to === 0 && keepScore()) return;
  stop();
  position.value = to;
  if (practice.value) {
    misses.value = 0;
    hint.value = "";
    praised.value = false;
    if (to === 0) resetPractice();
  }
}

// Arrow keys step through; space plays. A focused button keeps its own space and enter.
function onKey(event) {
  if (event.metaKey || event.ctrlKey || event.altKey || event.target.closest("input, textarea, select")) return;
  if (event.key === "ArrowRight") step(1);
  else if (event.key === "ArrowLeft" && !practice.value) step(-1);
  else if (event.key === " " && !practice.value && !event.target.closest("button, a, summary")) {
    event.preventDefault();
    play();
  }
}
// Views are kept when you leave them, so a hidden player must let go of the keys and go quiet.
// Adding the same listener twice does nothing, so mounting and activating can both ask.
const listen = () => window.addEventListener("keydown", onKey);
function leave() {
  window.removeEventListener("keydown", onKey);
  stop();
  if (canSpeak) speechSynthesis.cancel();
}
onMounted(listen);
onActivated(listen);
onDeactivated(leave);
onBeforeUnmount(leave);
</script>

<template>
  <section class="card solution">
    <h2>{{ daily === null ? "Solution" : `Cube of the Day #${daily}` }} · {{ moves.length }} moves</h2>

    <p v-if="!moves.length">This cube is already solved.</p>

    <template v-else>
      <Cube3D :state="states[position]" :turning="turning" :bright="bright" :facing="facing" />

      <div class="controls transport">
        <button type="button" :disabled="position === 0" @click="jump(0)">Start</button>
        <template v-if="!practice">
          <button type="button" :disabled="position === 0" @click="step(-1)">Back</button>
          <button type="button" class="primary" @click="play">{{ playing ? "Pause" : "Play" }}</button>
        </template>
        <button type="button" :disabled="position === moves.length" @click="step(1)">{{ practice ? "Skip" : "Next" }}</button>
      </div>

      <div class="now">
        <template v-if="current">
          <p class="counter">
            Move {{ position + 1 }} of {{ moves.length }}<template v-if="practice"> · {{ firstTry }} right first time</template>
          </p>
          <template v-if="practice">
            <p class="big-move">?</p>
            <p>Which move comes next? Use the case below, then tap a move.</p>
          </template>
          <template v-else>
            <p class="big-move" translate="no">{{ current.move }}</p>
            <p>{{ describeMove(current.move) }}</p>
          </template>
          <p v-if="current.stage.name" class="muted">
            <strong>{{ current.stage.name }}:</strong> {{ current.step.note }}
          </p>
          <p v-if="current.step.case" class="case">{{ current.step.case }}</p>
          <p v-if="lookAt" class="muted">{{ lookAt }}</p>
          <p v-if="hint" class="hint" role="alert"><span class="lamp red" aria-hidden="true" />{{ hint }}</p>
          <p v-else-if="practice && praised" class="hint" role="status"><span class="lamp green" aria-hidden="true" />Right.</p>
        </template>
        <template v-else>
          <p class="done" role="status">Solved</p>
          <p v-if="practice">{{ firstTry }} of {{ moves.length }} moves right first time.</p>
          <template v-if="practice && result">
            <p class="result">{{ result.text.split("\n")[0] }} · streak {{ result.streak }}</p>
            <button type="button" class="primary" @click="copy(result.text, 'result')">
              {{ copied === "result" ? "Copied" : "Copy result" }}
            </button>
          </template>
        </template>
      </div>

      <div v-if="practice && current" class="pad" role="group" aria-label="Choose the next move">
        <button v-for="m in ALL_MOVES" :key="m" type="button" class="move" translate="no" @click="answer(m)">{{ m }}</button>
      </div>

      <div class="controls quiet">
        <button v-if="learn" type="button" :aria-pressed="practice" @click="setPractice(!practice)">
          Try it yourself
        </button>
        <label class="speed">
          Speed
          <input v-model.number="speed" type="range" min="0.5" max="3" step="0.25" :aria-valuetext="`${speed}×`" />
          {{ speed }}×
        </label>
      </div>

      <div class="controls quiet">
        <label v-if="canSpeak" class="check"><input v-model="aloud" type="checkbox" /> Read moves aloud</label>
        <label class="check"><input v-model="follow" type="checkbox" /> Follow the moving face</label>
      </div>

      <div class="controls">
        <button type="button" @click="copy(moves.map((m) => m.move).join(' '), 'moves')">
          {{ copied === "moves" ? "Copied" : "Copy moves" }}
        </button>
        <button type="button" @click="copy(link, 'link')">{{ copied === "link" ? "Copied" : "Copy link" }}</button>
      </div>
      <p v-if="copied === 'failed'" class="errors" role="alert">Your browser blocked copying. Select the text yourself and copy it.</p>
      <p class="sr-only" role="status">{{ copied && copied !== "failed" ? "Copied" : "" }}</p>

      <p v-if="setupFailed" class="errors" role="alert">Could not work out the setup. Try again.</p>
      <button v-if="!setup" type="button" class="link" :disabled="settingUp" @click="showSetup">
        {{ settingUp ? "Searching…" : "Set up a real cube" }}
      </button>
      <p v-else class="setup">
        Start from a solved cube, yellow on top and green facing you, then do:
        <strong translate="no">{{ setup }}</strong>
      </p>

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
              translate="no"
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
