// Reads a Cube State from photos of its six sides. Instead of naming each colour on its own,
// it looks for the real Cube that best explains all the photos together (ADR 0007).
import { COLORS, CORNERS, EDGES, FACES, geometry, solvedState } from "./model.js";

const MAX_RUNS = 24; // ways of turning the photos that are fully checked, so a bad scan stays quick

// The median colour from the middle of each grid cell of a square RGBA picture.
export function sample(pixels, width, size) {
  const cell = width / size;
  return Array.from({ length: size * size }, (_, i) => {
    const found = [[], [], []];
    const x0 = (i % size) * cell;
    const y0 = Math.floor(i / size) * cell;
    for (let y = Math.floor(y0 + cell * 0.3); y < y0 + cell * 0.7; y++) {
      for (let x = Math.floor(x0 + cell * 0.3); x < x0 + cell * 0.7; x++) {
        for (let c = 0; c < 3; c++) found[c].push(pixels[(y * width + x) * 4 + c]);
      }
    }
    return found.map((values) => values.sort((a, b) => a - b)[values.length >> 1]);
  });
}

function toLab(rgb) {
  const [r, g, b] = rgb.map((v) => (v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505);
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

// Lightness counts for less: it changes with the angle of each side to the light.
const apart = (a, b) => 0.3 * (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
const costsOf = (labs, refs) => labs.map((lab) => refs.map((ref) => apart(lab, ref)));

const bits = (x) => {
  let count = 0;
  for (; x; x &= x - 1) count++;
  return count;
};

// Every piece and twist that could sit in a position, with what it costs there.
function options(slot, names, costs) {
  const list = [];
  names.forEach((name, piece) => {
    for (let twist = 0; twist < name.length; twist++) {
      let cost = 0;
      for (let j = 0; j < name.length; j++) cost += costs[slot[j]][FACES.indexOf(name[(j + twist) % name.length])];
      list.push({ piece, twist, cost });
    }
  });
  return list;
}

// The cheapest way to fill all corner (or edge) positions, each piece used once and the twists
// cancelling out. Returned once for an even and once for an odd arrangement.
function arrange(slots, names, costs) {
  const count = slots.length;
  const twists = names[0].length;
  const width = twists * 2;
  const total = new Float64Array((1 << count) * width).fill(Infinity);
  const from = new Int32Array(total.length);
  const chosen = new Int16Array(total.length);
  total[0] = 0;
  const choices = slots.map((slot) => options(slot, names, costs));
  for (let used = 0; used < (1 << count) - 1; used++) {
    const position = bits(used);
    for (let k = 0; k < width; k++) {
      const at = used * width + k;
      if (total[at] === Infinity) continue;
      for (const { piece, twist, cost } of choices[position]) {
        if ((used >> piece) & 1) continue;
        const parity = ((k & 1) + bits(used >> (piece + 1))) & 1;
        const next = (used | (1 << piece)) * width + (((k >> 1) + twist) % twists) * 2 + parity;
        if (total[at] + cost < total[next]) {
          total[next] = total[at] + cost;
          from[next] = at;
          chosen[next] = piece * twists + twist;
        }
      }
    }
  }
  return [0, 1].map((parity) => {
    let at = ((1 << count) - 1) * width + parity;
    const cost = total[at];
    const picks = [];
    for (let i = count - 1; i >= 0 && cost < Infinity; i--) {
      picks[i] = chosen[at];
      at = from[at];
    }
    return { cost, picks };
  });
}

// The legal Cube State closest to what the stickers look like.
function fit(costs, n) {
  const { slots } = geometry(n);
  const state = solvedState(n);
  const place = (positions, names, picks) =>
    positions.forEach((slot, i) => {
      const length = slot.length;
      const name = names[Math.floor(picks[i] / length)];
      slot.forEach((sticker, j) => (state[sticker] = name[(j + (picks[i] % length)) % length]));
    });
  const corners = arrange(slots.corners, CORNERS, costs);
  if (n === 2) {
    const best = corners[0].cost <= corners[1].cost ? corners[0] : corners[1];
    place(slots.corners, CORNERS, best.picks);
    return { cost: best.cost, state };
  }
  // On a 3x3 the corners and edges must be both even or both odd.
  const edges = arrange(slots.edges, EDGES, costs);
  const parity = corners[0].cost + edges[0].cost <= corners[1].cost + edges[1].cost ? 0 : 1;
  place(slots.corners, CORNERS, corners[parity].picks);
  place(slots.edges, EDGES, edges[parity].picks);
  return { cost: corners[parity].cost + edges[parity].cost, state };
}

// turned[k][i] is the sticker that lands at i when a side is turned k quarter turns.
export function turns(n) {
  const list = [[...Array(n * n).keys()]];
  for (let k = 1; k < 4; k++) {
    list.push(list[k - 1].map((_, i) => list[k - 1][(n - 1 - (i % n)) * n + Math.floor(i / n)]));
  }
  return list;
}

// Photos may be any way up. All 4096 combinations get a quick lower limit on their cost,
// and only those that could still win are fully checked, most promising first.
function bestTurning(labs, refs, n) {
  const area = n * n;
  const turned = turns(n);
  const costs = costsOf(labs, refs);
  const { slots } = geometry(n);
  const positions = [
    ...slots.corners.map((slot) => [slot, CORNERS]),
    ...(n === 3 ? slots.edges.map((slot) => [slot, EDGES]) : []),
  ];
  const tables = positions.map(([slot, names]) => {
    const faces = slot.map((i) => Math.floor(i / area));
    const table = Array.from({ length: 4 ** slot.length }, (_, v) => {
      const here = {};
      slot.forEach((i, j) => (here[i] = costs[faces[j] * area + turned[(v >> (2 * j)) & 3][i % area]]));
      return Math.min(...options(slot, names, here).map((o) => o.cost));
    });
    return { faces, table };
  });

  const limits = [];
  for (let way = 0; way < 4096; way++) {
    let limit = 0;
    let changed = 0;
    for (const { faces, table } of tables) {
      let v = 0;
      faces.forEach((face, j) => (v |= ((way >> (2 * face)) & 3) << (2 * j)));
      limit += table[v];
    }
    for (let face = 0; face < 6; face++) if ((way >> (2 * face)) & 3) changed++;
    limits.push({ way, limit, changed });
  }
  // On a tie, the way the person was asked to hold the Cube wins.
  limits.sort((a, b) => a.limit - b.limit || a.changed - b.changed);

  let best = { cost: Infinity };
  for (let run = 0; run < limits.length && run <= MAX_RUNS; run++) {
    const { way, limit } = limits[run];
    if (limit >= best.cost) break;
    const upright = labs.map((_, i) => {
      const face = Math.floor(i / area);
      return labs[face * area + turned[(way >> (2 * face)) & 3][i % area]];
    });
    const found = fit(costsOf(upright, refs), n);
    if (found.cost < best.cost) best = { ...found, labs: upright, way };
  }
  return best;
}

const average = (list) => list[0].map((_, c) => list.reduce((sum, lab) => sum + lab[c], 0) / list.length);
const nominal = () =>
  FACES.map((f) => toLab([1, 3, 5].map((i) => parseInt(COLORS[f].hex.slice(i, i + 2), 16))));

// samples: the six sides in FACES order, each a list of [r, g, b], any way up.
// Returns { state, unsure } (unsure lists sticker indices to check), or null if the photos
// do not look like one Cube.
export function readCube(samples, size) {
  const area = size * size;
  const labs = samples.flat().map(toLab);
  // Each attempt starts from guessed colours, then learns them from its own answer.
  const attempt = (refs) => {
    let found = bestTurning(labs, refs, size);
    let learned;
    for (let pass = 0; pass < 2; pass++) {
      learned = FACES.map((face) => average(found.labs.filter((_, i) => found.state[i] === face)));
      found = bestTurning(found.labs, learned, size);
    }
    return { ...found, learned };
  };
  // 3x3 centres never move, so they show how each colour looks in this light. A logo can spoil
  // one, so the standard colours get a try too, and whichever explains the photos better wins.
  let found = attempt(nominal());
  if (size === 3) {
    const centred = attempt(FACES.map((_, f) => labs[f * 9 + 4]));
    if (centred.cost <= found.cost) found = centred;
  }
  const { learned } = found;

  const unsure = [];
  let against = 0; // stickers that plainly look like another colour
  costsOf(found.labs, learned).forEach((costs, i) => {
    if (size === 3 && i % area === 4) return;
    const mine = costs[FACES.indexOf(found.state[i])];
    const other = Math.min(...costs.filter((_, f) => f !== FACES.indexOf(found.state[i])));
    if (mine * DOUBT > other) unsure.push(i);
    if (mine > other * WRONG) against++;
  });
  if (against > area * 6 * MAX_AGAINST) return null;
  return { state: found.state, unsure };
}

// How clearly a sticker must match its colour, and when a whole scan is refused.
const DOUBT = 3;
const WRONG = 2;
const MAX_AGAINST = 0.12;
