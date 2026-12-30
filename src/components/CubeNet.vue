<script setup>
import { computed } from "vue";
import { COLORS, FACES, SIDES } from "../cube/model.js";

const props = defineProps({
  state: { type: Array, required: true },
  size: { type: Number, required: true },
  unsure: { type: Array, default: () => [] },
});
defineEmits(["paint"]);

const faces = computed(() =>
  FACES.map((face, f) => ({
    face,
    stickers: Array.from({ length: props.size ** 2 }, (_, i) => {
      const index = f * props.size ** 2 + i;
      return {
        index,
        color: props.state[index],
        row: Math.floor(i / props.size) + 1,
        col: (i % props.size) + 1,
        // A 3x3 centre never moves, so it is fixed in advance.
        locked: props.size === 3 && i === 4,
      };
    }),
  })),
);
</script>

<template>
  <div class="net">
    <div v-for="{ face, stickers } in faces" :key="face" :style="{ gridArea: face }">
      <span class="face-label">{{ SIDES[face] }}</span>
      <div class="face-grid" :style="{ gridTemplateColumns: `repeat(${size}, 1fr)` }">
        <button
          v-for="s in stickers"
          :key="s.index"
          type="button"
          :class="['sticker', { empty: !s.color, locked: s.locked, unsure: unsure.includes(s.index) }]"
          :style="{ background: s.color ? COLORS[s.color].hex : undefined }"
          :disabled="s.locked"
          :aria-label="`${SIDES[face]} face, row ${s.row}, column ${s.col}: ${s.color ? COLORS[s.color].name : 'empty'}${unsure.includes(s.index) ? ', check this' : ''}`"
          @click="$emit('paint', s.index)"
        />
      </div>
    </div>
  </div>
</template>
