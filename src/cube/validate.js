import { COLORS, CORNERS, EDGES, FACES, SIDES, geometry, sizeOf } from "./model.js";

const placeName = (name) => [...name].map((f) => SIDES[f]).join("-");
const colorNames = (letters) => letters.map((f) => COLORS[f].name).join(", ");

// Identify the piece sitting in each position as { piece, twist }. A position holds
// sticker (j + twist) % size of its piece at its j-th facelet.
function readPieces(state, slots, names) {
  return slots.map((slot) => {
    const letters = slot.map((i) => state[i]);
    const size = letters.length;
    for (let piece = 0; piece < names.length; piece++) {
      for (let twist = 0; twist < size; twist++) {
        if (letters.every((letter, j) => letter === names[piece][(j + twist) % size])) {
          return { piece, twist, letters };
        }
      }
    }
    return { piece: -1, twist: 0, letters };
  });
}

const isOddPermutation = (pieces) => {
  let inversions = 0;
  for (let i = 0; i < pieces.length; i++) {
    for (let j = i + 1; j < pieces.length; j++) if (pieces[i] > pieces[j]) inversions++;
  }
  return inversions % 2 === 1;
};

export function toPieces(state) {
  const { slots } = geometry(sizeOf(state));
  return {
    corners: readPieces(state, slots.corners, CORNERS),
    edges: readPieces(state, slots.edges, EDGES),
  };
}

// Returns a list of problems; an empty list means a real Cube can reach this state.
export function validate(state) {
  const n = sizeOf(state);
  const blank = state.filter((letter) => !letter).length;
  if (blank) return [`${blank} sticker${blank === 1 ? " is" : "s are"} not painted yet.`];

  const errors = [];
  for (const face of FACES) {
    const count = state.filter((letter) => letter === face).length;
    if (count !== n * n) {
      errors.push(`There are ${count} ${COLORS[face].name} stickers; there must be exactly ${n * n}.`);
    }
  }
  // Centres never move, so on a 3x3 each must match its face (a link could say otherwise).
  if (n === 3) {
    FACES.forEach((face, f) => {
      if (state[f * 9 + 4] !== face) {
        errors.push(`The ${SIDES[face]} centre must be ${COLORS[face].name}: centres never move.`);
      }
    });
  }
  if (errors.length) return errors;

  const { corners, edges } = toPieces(state);
  const check = (found, names, kind) => {
    const seen = new Map();
    found.forEach(({ piece, letters }, position) => {
      const where = placeName(names[position]);
      if (piece < 0) {
        errors.push(`The ${where} ${kind} (${colorNames(letters)}) does not exist on a real cube.`);
      } else if (seen.has(piece)) {
        errors.push(`The ${kind} with ${colorNames(letters)} appears twice: ${seen.get(piece)} and ${where}.`);
      } else {
        seen.set(piece, where);
      }
    });
  };
  check(corners, CORNERS, "corner");
  if (n === 3) check(edges, EDGES, "edge");
  if (errors.length) return errors;

  if (corners.reduce((sum, c) => sum + c.twist, 0) % 3) {
    errors.push("One corner is twisted. Check the colours around each corner, or twist that corner back by hand.");
  }
  if (n === 3) {
    if (edges.reduce((sum, e) => sum + e.twist, 0) % 2) {
      errors.push("One edge is flipped. Check the colours on each edge, or flip that edge back by hand.");
    }
    if (isOddPermutation(corners.map((c) => c.piece)) !== isOddPermutation(edges.map((e) => e.piece))) {
      errors.push("Two pieces are swapped. Check your painting, or the cube was reassembled wrongly.");
    }
  }
  return errors;
}
