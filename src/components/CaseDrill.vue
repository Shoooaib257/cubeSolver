<script setup>
// Case Drill: name the Case a last-layer step starts from, the skill needed to solve unaided.
import { computed, ref, shallowRef } from "vue";
import { applyMoves, randomScramble, solvedState } from "../cube/model.js";
import { LAST_LAYER_CASES, placeOf } from "../cube/cases.js";
import { learnSolve } from "../cube/learn.js";
import Cube3D from "./Cube3D.vue";

// A random cube stopped at the start of one of its last-layer steps.
function draw() {
  let state = applyMoves(solvedState(3), randomScramble());
  const points = [];
  for (const stage of learnSolve(state)) {
    for (const step of stage.steps) {
      if (LAST_LAYER_CASES[stage.name]) points.push({ stage, step, state });
      state = applyMoves(state, step.moves);
    }
  }
  return points.length ? points[Math.floor(Math.random() * points.length)] : draw();
}

const question = shallowRef(draw());
const picked = ref(null);
const score = ref({ right: 0, total: 0 });
const answer = computed(() => question.value.step.case);
const bright = computed(
  () => new Set(question.value.step.focus.flatMap((piece) => placeOf(question.value.state, piece).stickers)),
);

function pick(choice) {
  if (picked.value) return;
  picked.value = choice;
  score.value = { right: score.value.right + (choice === answer.value), total: score.value.total + 1 };
}

function next() {
  question.value = draw();
  picked.value = null;
}
</script>

<template>
  <section class="card solution drill">
    <h1>Case Drill</h1>
    <h2>{{ question.stage.name }}</h2>
    <p>{{ question.stage.goal }} Which case is this? Drag the cube, or use its arrow keys, to see the other sides.</p>

    <Cube3D :state="question.state" :bright="bright" />

    <div class="choices" role="group" aria-label="Which case is this?">
      <button
        v-for="choice in LAST_LAYER_CASES[question.stage.name]"
        :key="choice"
        type="button"
        :aria-disabled="!!picked"
        :class="{ correct: picked && choice === answer, wrong: choice === picked && picked !== answer }"
        @click="pick(choice)"
      >
        {{ choice }}
      </button>
    </div>

    <div aria-live="polite">
      <template v-if="picked">
        <p class="hint">
          <span :class="['lamp', picked === answer ? 'green' : 'red']" aria-hidden="true" />
          {{ picked === answer ? "Right." : "Not quite. The outlined answer is this cube’s case." }}
        </p>
        <p class="muted">{{ question.stage.tip }}</p>
      </template>
    </div>

    <p class="counter">{{ score.right }} of {{ score.total }} right</p>
    <div class="controls">
      <button type="button" class="primary" :disabled="!picked" @click="next">Next cube</button>
    </div>
  </section>
</template>
