<script setup>
import { computed, nextTick, onMounted, ref, shallowRef } from "vue";
import { decode } from "./cube/share.js";
import { reloadIntoNewVersion, waiting } from "./update.js";
import AlgorithmsView from "./components/AlgorithmsView.vue";
import CaseDrill from "./components/CaseDrill.vue";
import HomeView from "./components/HomeView.vue";
import SolveView from "./components/SolveView.vue";
import TimerView from "./components/TimerView.vue";

const VIEWS = {
  home: { component: HomeView, title: "Cube Solver" },
  solve: { component: SolveView, title: "Solve · Cube Solver" },
  timer: { component: TimerView, title: "Timer · Cube Solver" },
  algorithms: { component: AlgorithmsView, title: "Algorithms · Cube Solver" },
  drill: { component: CaseDrill, title: "Case Drill · Cube Solver" },
};
const NAV = [
  ["solve", "Solve"],
  ["timer", "Timer"],
  ["algorithms", "Algorithms"],
  ["drill", "Case Drill"],
];
const home = location.pathname;

const view = ref("home");
const caseNumber = ref(0);
const incoming = shallowRef(null);
const main = ref(null);

// The address decides the view. A Share Link or #daily always opens Solve.
function read() {
  const { hash } = location;
  if (hash === "#daily" || decode(hash)) {
    incoming.value = { hash };
    // Dropped from the address so a reload does not bring back an old cube.
    history.replaceState(null, "", `${home}?view=solve`);
  }
  const query = new URLSearchParams(location.search);
  view.value = Object.hasOwn(VIEWS, query.get("view")) ? query.get("view") : "home";
  caseNumber.value = Number(query.get("case")) || 0;
  document.title = VIEWS[view.value].title;
}

async function go(href) {
  history.pushState(null, "", href);
  read();
  await nextTick();
  window.scrollTo(0, 0);
  main.value.focus({ preventScroll: true }); // so screen readers start at the new view
}

// Plain clicks on links within the site change the view without reloading.
function onClick(event) {
  const link = event.target.closest("a");
  if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return;
  const url = new URL(link.href);
  if (link.getAttribute("href").startsWith("#") || url.origin !== location.origin || url.pathname !== home) return;
  event.preventDefault();
  go(url.href);
}

const bound = computed(
  () =>
    ({
      home: { onGo: go },
      solve: { incoming: incoming.value },
      algorithms: { caseNumber: caseNumber.value },
    })[view.value] ?? {},
);

onMounted(() => {
  window.addEventListener("popstate", read);
  window.addEventListener("hashchange", read);
});
read();
</script>

<template>
  <div :class="['shell', `on-${view}`]" @click="onClick">
    <a class="skip" href="#main">Skip to content</a>
    <header>
      <a class="brand" :href="home">Cube Solver</a>
      <nav aria-label="Views">
        <a
          v-for="[id, label] in NAV"
          :key="id"
          :href="`${home}?view=${id}`"
          :aria-current="view === id ? 'page' : undefined"
        >
          {{ label }}
        </a>
      </nav>
    </header>

    <!-- The running timer covers the page, so this cannot interrupt a solve. -->
    <p v-if="waiting" class="update" role="status">
      New version ready. <button type="button" @click="reloadIntoNewVersion">Reload</button>
    </p>

    <main id="main" ref="main" tabindex="-1">
      <!-- The opening page is not kept, so its entrance plays again on return. -->
      <KeepAlive exclude="HomeView">
        <component :is="VIEWS[view].component" :key="view" v-bind="bound" />
      </KeepAlive>
    </main>
  </div>
</template>
