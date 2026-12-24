<script setup>
import { computed, ref, watch } from "vue";
import { COLORS, NORMALS, dot, geometry, sizeOf } from "../cube/model.js";

const props = defineProps({
  state: { type: Array, required: true },
  // { move, progress } while a turn is animating, otherwise null.
  turning: { type: Object, default: null },
  // Sticker indices to keep bright (the Highlight); everything else dims. Null: no dimming.
  bright: { type: Set, default: null },
  // A face the view should bring into sight ("front" looks straight at it), or null for the usual view.
  facing: { type: String, default: null },
});

const SIDE = 168;
const FACING = {
  U: "rotateX(90deg)",
  D: "rotateX(-90deg)",
  F: "",
  B: "rotateY(180deg)",
  R: "rotateY(90deg)",
  L: "rotateY(-90deg)",
};
// CSS axis and direction of a clockwise quarter turn of each face.
const SPIN = { U: ["Y", -1], D: ["Y", 1], R: ["X", 1], L: ["X", -1], F: ["Z", 1], B: ["Z", -1] };

const spin = computed(() => {
  if (!props.turning) return "";
  const { move, progress } = props.turning;
  const [axis, sign] = SPIN[move[0]];
  const angle = move.endsWith("2") ? 180 : move.endsWith("'") ? -90 : 90;
  return `rotate${axis}(${sign * angle * progress}deg)`;
});

const place = ([x, y, z], unit) => `translate3d(${x * unit}px, ${-y * unit}px, ${z * unit}px)`;

const stickers = computed(() => {
  const n = sizeOf(props.state);
  const unit = SIDE / (2 * n);
  return geometry(n).stickers.map((s, i) => {
    const moving = props.turning && dot(s.pos, NORMALS[props.turning.move[0]]) === n - 1;
    const centre = s.pos.map((v, axis) => v + s.normal[axis]);
    return {
      key: `${n}-${i}`,
      style: {
        width: `${SIDE / n}px`,
        height: `${SIDE / n}px`,
        margin: `${-unit}px`,
        transform: `${moving ? spin.value : ""} ${place(centre, unit)} ${FACING[s.face]}`,
      },
      color: COLORS[props.state[i]].hex,
      dim: props.bright && !props.bright.has(i),
    };
  });
});

// Dark squares that hide the inside of the cube while a layer is turning.
const caps = computed(() => {
  if (!props.turning) return [];
  const n = sizeOf(props.state);
  const face = props.turning.move[0];
  const cut = place(NORMALS[face].map((v) => v * (n - 2)), SIDE / (2 * n));
  return [spin.value, ""].map((rotation) => ({
    width: `${SIDE}px`,
    height: `${SIDE}px`,
    margin: `${-SIDE / 2}px`,
    transform: `${rotation} ${cut} ${FACING[face]}`,
  }));
});

// The usual view shows the top, front and right faces; these show the other three.
const HOME = { pitch: -28, yaw: -38 };
const VIEWS = { front: { pitch: 0, yaw: 0 }, D: { pitch: 32, yaw: -38 }, B: { pitch: -28, yaw: -142 }, L: { pitch: -28, yaw: 38 } };

// Drag to look around the cube.
const view = ref(HOME);
watch(
  () => props.facing,
  (face) => (view.value = VIEWS[face] ?? HOME),
);
let last = null;

function startDrag(event) {
  last = [event.clientX, event.clientY];
  event.currentTarget.setPointerCapture(event.pointerId);
}
function drag(event) {
  if (!last) return;
  const [x, y] = last;
  view.value = {
    pitch: Math.max(-90, Math.min(90, view.value.pitch - (event.clientY - y) * 0.6)),
    yaw: view.value.yaw + (event.clientX - x) * 0.6,
  };
  last = [event.clientX, event.clientY];
}
const endDrag = () => (last = null);

// Arrow keys look around too, for anyone who cannot drag.
const LOOK = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
function look(event) {
  const [x, y] = LOOK[event.key] ?? [];
  if (x === undefined) return;
  event.preventDefault();
  event.stopPropagation(); // the player's own arrow keys step through moves
  view.value = {
    pitch: Math.max(-90, Math.min(90, view.value.pitch - y * 10)),
    yaw: view.value.yaw + x * 10,
  };
}
</script>

<template>
  <div class="stage">
    <div
      class="viewport"
      role="group"
      tabindex="0"
      aria-label="3D view of the cube. Drag or use the arrow keys to look around."
      @keydown="look"
      @pointerdown="startDrag"
      @pointermove="drag"
      @pointerup="endDrag"
      @pointercancel="endDrag"
    >
      <div class="cube" :style="{ transform: `rotateX(${view.pitch}deg) rotateY(${view.yaw}deg)` }">
        <div v-for="(style, i) in caps" :key="`cap-${i}`" class="cap" :style="style" />
        <div v-for="s in stickers" :key="s.key" :class="['tile', { dim: s.dim }]" :style="s.style">
          <span :style="{ background: s.color }" />
        </div>
      </div>
    </div>
    <button type="button" class="link" @click="view = HOME">Reset view</button>
  </div>
</template>
