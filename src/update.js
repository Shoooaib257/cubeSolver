// Offline support. A new version waits until the person chooses to reload.
import { shallowRef } from "vue";

export const waiting = shallowRef(null); // the new service worker, once it is ready

let asked = false;
export function reloadIntoNewVersion() {
  asked = true;
  waiting.value.postMessage("update");
}

export function register() {
  navigator.serviceWorker.addEventListener("controllerchange", () => asked && location.reload());
  navigator.serviceWorker
    .register("./sw.js")
    .then((registration) => {
      // Only an update has something to replace; the first install needs no notice.
      const ready = (worker) => worker && navigator.serviceWorker.controller && (waiting.value = worker);
      ready(registration.waiting);
      registration.addEventListener("updatefound", () => {
        const worker = registration.installing;
        worker.addEventListener("statechange", () => worker.state === "installed" && ready(worker));
      });
      // An installed app can stay open for days.
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) registration.update().catch(() => {});
      });
    })
    .catch((error) => console.error(error));
}
