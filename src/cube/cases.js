// Cases: plain-English descriptions of the situation a Learn Solve step starts from,
// worked out from the Cube State alone (not from the Moves the search picks), and
// where a piece sits now, so the 3D cube can highlight it.
import { COLORS, CORNERS, EDGES, geometry, sizeOf } from "./model.js";

export const named = (piece) => [...piece].map((f) => COLORS[f].name).join("–");

const sameColours = (letters, piece) => [...letters].sort().join("") === [...piece].sort().join("");

// Where a piece is now: its position, its stickers, and the sticker showing its first colour.
export function placeOf(state, piece) {
  const geo = geometry(sizeOf(state));
  const corner = piece.length === 3;
  const slots = corner ? geo.slots.corners : geo.slots.edges;
  const at = slots.findIndex((slot) => sameColours(slot.map((i) => state[i]), piece));
  const stickers = slots[at];
  return { slot: (corner ? CORNERS : EDGES)[at], stickers, main: stickers.find((i) => state[i] === piece[0]) };
}

const layerOf = (slot) => ({ U: "top", D: "bottom" })[slot[0]] ?? "middle";
const facingOf = (face) => ({ U: "up", D: "down" })[face] ?? "sideways";

// White cross and white corners: which layer the piece is in and where its white sticker points.
export function whereIs(state, piece, kind) {
  const { slot, main } = placeOf(state, piece);
  const face = geometry(sizeOf(state)).stickers[main].face;
  const white = COLORS[piece[0]].name;
  return `The ${named(piece)} ${kind} is in the ${layerOf(slot)} layer, its ${white} sticker facing ${facingOf(face)}.`;
}

export function middleEdge(state, piece) {
  const top = layerOf(placeOf(state, piece).slot) === "top";
  const where = top
    ? "in the top layer, ready to drop into the middle"
    : "stuck in the middle layer, in the wrong place or flipped, so it must be lifted out first";
  return `The ${named(piece)} edge is ${where}.`;
}

// The last layer's pieces sit in slots 0-3 of each list, and a slot's first sticker is on top.
const yellowOnTop = (state, slots) => slots.slice(0, 4).map((slot) => state[slot[0]] === "U");

export function yellowCross(state) {
  const up = yellowOnTop(state, geometry(3).slots.edges);
  const [a, b] = up.flatMap((on, i) => (on ? [i] : []));
  if (b === undefined) return "No top edge shows yellow on top: only the centre does (a dot).";
  const shape = (b - a) % 2 ? "next to each other (an L-shape)" : "opposite each other (a line)";
  return `Two top edges show yellow, ${shape}.`;
}

export function yellowFace(state) {
  const k = yellowOnTop(state, geometry(sizeOf(state)).slots.corners).filter(Boolean).length;
  const count = ["No", "One", "Two", "Three", "Four"][k];
  return `${count} top corner${k === 1 ? " shows" : "s show"} yellow on top.`;
}

export function yellowCorners(state) {
  const slots = geometry(sizeOf(state)).slots.corners.slice(0, 4);
  const sits = slots.map((slot) => CORNERS.slice(0, 4).findIndex((p) => sameColours(slot.map((i) => state[i]), p)));
  // Turning the top layer shifts every corner one place round. The best turn puts
  // either all four in place, or two: a pair side by side or diagonally opposite.
  const matches = [0, 1, 2, 3].map((turn) => [0, 1, 2, 3].filter((i) => (sits[i] + turn) % 4 === i));
  const best = matches.reduce((a, b) => (b.length > a.length ? b : a));
  if (best.length === 4) return "The top corners are in the right order; only a turn of the top layer is left.";
  const pair = (best[1] - best[0]) % 2 ? "side by side" : "diagonally opposite";
  return `After the best turn of the top layer, two corners ${pair} are in place.`;
}

// Every Case a last-layer step can start from: the Case Drill's answer choices.
export const LAST_LAYER_CASES = {
  "Yellow cross": [
    "No top edge shows yellow on top: only the centre does (a dot).",
    "Two top edges show yellow, next to each other (an L-shape).",
    "Two top edges show yellow, opposite each other (a line).",
  ],
  "Yellow face": [
    "No top corners show yellow on top.",
    "One top corner shows yellow on top.",
    "Two top corners show yellow on top.",
  ],
  "Yellow corners": [
    "The top corners are in the right order; only a turn of the top layer is left.",
    "After the best turn of the top layer, two corners side by side are in place.",
    "After the best turn of the top layer, two corners diagonally opposite are in place.",
  ],
  "Yellow edges": [
    "One top edge is in place; the other three swap round.",
    "No top edge is in place: two pairs of edges are swapped.",
  ],
};

// The corners are home by now, so an edge is in place only if it is in its own slot.
export function yellowEdges(state) {
  const slots = geometry(3).slots.edges.slice(0, 4);
  const inPlace = slots.filter((slot, i) => sameColours(slot.map((j) => state[j]), EDGES[i])).length;
  if (inPlace === 4) return "Every top edge is already in place.";
  return inPlace === 1
    ? "One top edge is in place; the other three swap round."
    : "No top edge is in place: two pairs of edges are swapped.";
}
