<script setup>
// The Algorithm Sheet: every last-layer Case with its Moves, each playable.
import { computed } from "vue";
import { ALGORITHMS } from "../cube/algorithms.js";
import { COLORS, applyMoves, solvedState } from "../cube/model.js";
import { encode } from "../cube/share.js";
import { learnSolve } from "../cube/learn.js";
import SolutionPlayer from "./SolutionPlayer.vue";

const props = defineProps({
  // 1-based; 0 shows the sheet with nothing open.
  caseNumber: { type: Number, default: 0 },
});

// The top face with the top row of each side round it, on a 5x5 grid (null is a gap).
// Indices into a 3x3 Cube State; faces start at U 0, R 9, F 18, L 36, B 45.
const DIAGRAM = [
  [null, 47, 46, 45, null],
  [36, 0, 1, 2, 11],
  [37, 3, 4, 5, 10],
  [38, 6, 7, 8, 9],
  [null, 18, 19, 20, null],
].flat();

// The Moves come from the Learn Solve itself, so the sheet cannot disagree with it.
const cases = ALGORITHMS.map((entry, i) => {
  const state = applyMoves(solvedState(3), entry.setup);
  const stages = learnSolve(state);
  return {
    ...entry,
    number: i + 1,
    state,
    stages,
    moves: stages.flatMap((s) => s.steps.flatMap((step) => step.moves)).join(" "),
    link: `${location.origin}${location.pathname}#${encode(state, "learn")}`,
  };
});
const groups = Object.groupBy(cases, (c) => c.stage);
const chosen = computed(() => cases[props.caseNumber - 1]);
const href = (number) => `${location.pathname}?view=algorithms&case=${number}`;
</script>

<template>
  <div :class="['algorithms-view', { open: chosen }]">
    <section class="card sheet">
      <h1>Algorithms</h1>
      <p class="muted">The last-layer cases of the beginner method. Yellow is on top, green faces you.</p>
      <template v-for="(list, stage) in groups" :key="stage">
        <h2>{{ stage }}</h2>
        <ul>
          <li v-for="c in list" :key="c.number">
            <a :href="href(c.number)" :aria-current="chosen === c ? 'true' : undefined">
              <span class="diagram" aria-hidden="true">
                <span v-for="(at, i) in DIAGRAM" :key="i" :style="at === null ? undefined : { background: COLORS[c.state[at]].hex }" />
              </span>
              <span>
                {{ c.text }}
                <code translate="no">{{ c.moves }}</code>
              </span>
            </a>
          </li>
        </ul>
      </template>
    </section>

    <SolutionPlayer v-if="chosen" :key="chosen.number" :state="chosen.state" :stages="chosen.stages" :link="chosen.link" />
  </div>
</template>
