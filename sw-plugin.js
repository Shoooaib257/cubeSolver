// Writes dist/sw.js, which stores one whole build for offline use (ADR 0008).
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Of the fonts, only the Latin ones the site's text uses. The link preview is for other sites.
const wanted = (file) =>
  file !== "sw.js" &&
  file !== "preview.png" &&
  (!/\.woff2?$/.test(file) || /-latin-\d+-normal-[^/]*\.woff2$/.test(file));

const worker = (version, files) => `const CACHE = "cube-solver-${version}";
const FILES = ${JSON.stringify(files)};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" })))),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n.startsWith("cube-solver-") && n !== CACHE).map((n) => caches.delete(n)))),
  );
});

// The page asks before a new version takes over.
self.addEventListener("message", (event) => event.data === "update" && self.skipWaiting());

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  const page = request.mode === "navigate" && url.pathname === new URL("./", location).pathname;
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(page ? "./" : request, { ignoreVary: true }))
      .then((stored) => stored ?? fetch(request)),
  );
});
`;

export default function serviceWorker() {
  let out;
  return {
    name: "service-worker",
    apply: "build",
    configResolved(config) {
      out = join(config.root, config.build.outDir);
    },
    closeBundle() {
      const files = readdirSync(out, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => join(entry.parentPath, entry.name).slice(out.length + 1).replaceAll("\\", "/"))
        .filter(wanted)
        .sort();
      const hash = createHash("sha256");
      for (const file of files) hash.update(file).update(readFileSync(join(out, file)));
      const addresses = files.map((file) => (file === "index.html" ? "./" : `./${file}`));
      writeFileSync(join(out, "sw.js"), worker(hash.digest("hex").slice(0, 12), addresses));
    },
  };
}
