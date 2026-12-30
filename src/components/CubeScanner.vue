<script setup>
// Takes a picture of each side and works out the Cube State. Nothing leaves the device.
import { computed, nextTick, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref, shallowRef } from "vue";
import { COLORS, FACES } from "../cube/model.js";
import { readCube, sample } from "../cube/scan.js";

const props = defineProps({ size: { type: Number, required: true } });
const emit = defineEmits(["done", "close"]);

// The order to show the sides in, and which way up each should be so it reads like the Net.
const STEPS = [
  { face: "F", byPlace: "Show the front, with the top still on top.", top: "U" },
  { face: "R", byPlace: "Show the right side, with the top still on top.", top: "U" },
  { face: "B", byPlace: "Show the back, with the top still on top.", top: "U" },
  { face: "L", byPlace: "Show the left side, with the top still on top.", top: "U" },
  { face: "U", byPlace: "Show the top, with the front edge at the bottom.", top: "B" },
  { face: "D", byPlace: "Show the bottom, with the front edge at the top.", top: "F" },
];
const PIXELS = 240;

const step = ref(0);
const shots = ref(Array(6).fill(null)); // colours read from each side, in the order shown
const live = shallowRef([]);
const cameraProblem = ref("");
const failed = ref("");
const reading = ref(false);
const dialog = ref(null);
const video = ref(null);
const shutter = ref(null);
const photo = ref(null);
const canvas = document.createElement("canvas");
canvas.width = canvas.height = PIXELS;

const prompt = computed(() => {
  const { face, top, byPlace } = STEPS[step.value];
  return props.size === 3 ? `Show the ${COLORS[face].name} side, with ${COLORS[top].name} on top.` : byPlace;
});
const taken = computed(() => shots.value.filter(Boolean).length);
const css = (rgb) => (rgb ? `rgb(${rgb.join(" ")})` : undefined);

// ---- Camera
let stream = null;
let wanted = 0; // goes up whenever the camera is stopped, so a slow start can be thrown away
let timer = null;

function stop() {
  wanted++;
  clearInterval(timer);
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  live.value = [];
}

async function start() {
  stop();
  const mine = wanted;
  cameraProblem.value = "";
  if (!navigator.mediaDevices?.getUserMedia) {
    cameraProblem.value = "This browser cannot open the camera here. Use a photo instead.";
    return;
  }
  try {
    const opened = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
    });
    if (mine !== wanted) return opened.getTracks().forEach((track) => track.stop());
    stream = opened;
    video.value.srcObject = opened;
    await video.value.play();
    timer = setInterval(() => (live.value = look() ?? []), 250);
  } catch (error) {
    if (mine !== wanted) return;
    console.error(error);
    const why = {
      NotAllowedError: "Camera access was refused. Allow it in your browser's settings, or use a photo.",
      NotFoundError: "No camera was found. Use a photo instead.",
      NotReadableError: "Another app is using the camera. Close it, or use a photo.",
    };
    cameraProblem.value = why[error.name] ?? "The camera did not start. Use a photo instead.";
    await nextTick();
    photo.value?.focus();
  }
}

// The colours in the centre square of a picture.
function look(source = video.value) {
  const width = source.videoWidth ?? source.width;
  const height = source.videoHeight ?? source.height;
  if (!width || !height) return null;
  const side = Math.min(width, height);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(source, (width - side) / 2, (height - side) / 2, side, side, 0, 0, PIXELS, PIXELS);
  return sample(context.getImageData(0, 0, PIXELS, PIXELS).data, PIXELS, props.size);
}

// ---- Taking sides
function keep(colours) {
  if (!colours) return;
  shots.value = shots.value.with(step.value, colours);
  failed.value = "";
  const next = shots.value.findIndex((shot) => !shot);
  if (next >= 0) step.value = next;
  else read();
}

async function usePhoto(event) {
  const [file] = event.target.files;
  event.target.value = ""; // so the same photo can be picked again
  if (!file) return;
  try {
    const picture = await createImageBitmap(file);
    keep(look(picture));
    picture.close();
  } catch (error) {
    console.error(error);
    failed.value = "That file could not be read as a photo.";
  }
}

function read() {
  reading.value = true;
  // A moment for "Reading…" to appear before the work starts.
  setTimeout(() => {
    const samples = FACES.map((face) => shots.value[STEPS.findIndex((s) => s.face === face)]);
    const found = readCube(samples, props.size);
    reading.value = false;
    if (found) emit("done", found);
    else failed.value = "These photos don't fit one cube. Pick any side that looks wrong below and take it again.";
  }, 50);
}

const onVisibility = () => (document.hidden ? stop() : start());
onMounted(() => {
  dialog.value.showModal();
  shutter.value.focus();
  document.addEventListener("visibilitychange", onVisibility);
  start();
});
onBeforeUnmount(() => {
  document.removeEventListener("visibilitychange", onVisibility);
  stop();
  dialog.value.close(); // hands focus back to the button that opened it
});
// Back can leave the Solve view while this is open.
onDeactivated(() => emit("close"));
onActivated(() => dialog.value?.open || dialog.value?.showModal());
</script>

<template>
  <!-- Keys stop here so they cannot also drive the player behind. -->
  <dialog ref="dialog" class="scanner" aria-labelledby="scan-title" @close="emit('close')" @keydown.stop>
    <div class="scanner-head">
      <h2 id="scan-title">Scan your cube</h2>
      <button type="button" @click="emit('close')">Cancel</button>
    </div>
    <p class="muted">Side {{ step + 1 }} of 6 · {{ taken }} taken. Photos stay on this device.</p>
    <p class="scan-prompt" role="status">{{ prompt }}</p>

    <div class="finder">
      <video ref="video" muted playsinline aria-label="Camera view" />
      <div class="finder-grid" :style="{ gridTemplateColumns: `repeat(${size}, 1fr)` }" aria-hidden="true">
        <span v-for="i in size * size" :key="i"><i v-if="live.length" :style="{ background: css(live[i - 1]) }" /></span>
      </div>
      <p v-if="cameraProblem" class="finder-problem" role="alert">{{ cameraProblem }}</p>
    </div>

    <p v-if="reading" role="status">Reading…</p>
    <p v-if="failed" class="errors" role="alert">{{ failed }}</p>

    <div class="row">
      <button ref="shutter" type="button" class="primary" :disabled="reading || !!cameraProblem" @click="keep(look())">Take Side</button>
      <label class="button">
        Use a Photo
        <input ref="photo" type="file" accept="image/*" class="sr-only" :disabled="reading" @change="usePhoto" />
      </label>
    </div>

    <div class="shots" role="group" aria-label="Sides">
      <button
        v-for="(s, i) in STEPS"
        :key="s.face"
        type="button"
        :aria-current="step === i || undefined"
        :aria-label="`Side ${i + 1}, ${shots[i] ? 'taken' : 'not taken'}. Select to take it.`"
        @click="step = i; failed = ''"
      >
        <span class="shot" :style="{ gridTemplateColumns: `repeat(${size}, 1fr)` }">
          <span v-for="c in size * size" :key="c" :style="{ background: css(shots[i]?.[c - 1]) }" />
        </span>
        {{ i + 1 }}
      </button>
    </div>
  </dialog>
</template>
