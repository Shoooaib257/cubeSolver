// A Cube State is an array of 6 * N * N face letters, face by face in FACES order,
// each face read row by row as it appears on the Net.
// Coordinates: x points right, y up, z to the front. Neighbouring cubies are 2 apart.

export const FACES = ["U", "R", "F", "D", "L", "B"];

// The person holds the Cube yellow up, green front (see README).
export const COLORS = {
  U: { name: "yellow", hex: "#ffd500" },
  R: { name: "orange", hex: "#ff7a00" },
  F: { name: "green", hex: "#00a651" },
  D: { name: "white", hex: "#f4f4f4" },
  L: { name: "red", hex: "#d5202a" },
  B: { name: "blue", hex: "#1259c3" },
};

export const SIDES = { U: "top", R: "right", F: "front", D: "bottom", L: "left", B: "back" };

export const NORMALS = {
  U: [0, 1, 0],
  R: [1, 0, 0],
  F: [0, 0, 1],
  D: [0, -1, 0],
  L: [-1, 0, 0],
  B: [0, 0, -1],
};

// Position of the sticker at (row, col) of a face; k is the outermost coordinate.
const PLACE = {
  U: (r, c, k) => [-k + 2 * c, k, -k + 2 * r],
  R: (r, c, k) => [k, k - 2 * r, k - 2 * c],
  F: (r, c, k) => [-k + 2 * c, k - 2 * r, k],
  D: (r, c, k) => [-k + 2 * c, -k, k - 2 * r],
  L: (r, c, k) => [-k, k - 2 * r, -k + 2 * c],
  B: (r, c, k) => [k - 2 * c, k - 2 * r, -k],
};

// Quarter turn clockwise as seen from outside that face.
const TURN = {
  U: ([x, y, z]) => [-z, y, x],
  R: ([x, y, z]) => [x, z, -y],
  F: ([x, y, z]) => [y, -x, z],
  D: ([x, y, z]) => [z, y, -x],
  L: ([x, y, z]) => [x, -z, y],
  B: ([x, y, z]) => [-y, x, z],
};

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Corner and edge positions in the order cubing.js uses. The first letter of each
// name is the sticker that defines the piece's orientation.
export const CORNERS = ["UFR", "URB", "UBL", "ULF", "DRF", "DFL", "DLB", "DBR"];
export const EDGES = ["UF", "UR", "UB", "UL", "DF", "DR", "DB", "DL", "FR", "FL", "BR", "BL"];

export const ALL_MOVES = FACES.flatMap((f) => [f, `${f}'`, `${f}2`]);

const cache = {};

export function geometry(n) {
  if (cache[n]) return cache[n];
  const k = n - 1;
  const stickers = [];
  for (const face of FACES) {
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        stickers.push({ face, row: r, col: c, pos: PLACE[face](r, c, k), normal: NORMALS[face] });
      }
    }
  }
  const index = new Map(stickers.map((s, i) => [`${s.pos}|${s.normal}`, i]));

  // moves[name][i] is where the sticker at i ends up.
  const moves = {};
  for (const face of FACES) {
    const quarter = stickers.map((s, i) => {
      if (dot(s.pos, NORMALS[face]) !== k) return i;
      return index.get(`${TURN[face](s.pos)}|${TURN[face](s.normal)}`);
    });
    const half = quarter.map((to) => quarter[to]);
    moves[face] = quarter;
    moves[`${face}2`] = half;
    moves[`${face}'`] = half.map((to) => quarter[to]);
  }

  // Sticker indices of each piece position, in the order of the position's name.
  const slot = (name) => {
    const pos = [0, 1, 2].map((axis) => k * [...name].reduce((sum, f) => sum + NORMALS[f][axis], 0));
    return [...name].map((f) => index.get(`${pos}|${NORMALS[f]}`));
  };
  const slots = { corners: CORNERS.map(slot), edges: n === 3 ? EDGES.map(slot) : [] };

  return (cache[n] = { n, stickers, moves, slots });
}

export const sizeOf = (state) => Math.sqrt(state.length / 6);

export const solvedState = (n) => FACES.flatMap((f) => Array(n * n).fill(f));

export const parseMoves = (text) => text.trim().split(/\s+/).filter(Boolean);

export function applyMoves(state, moves) {
  const { moves: perms } = geometry(sizeOf(state));
  let current = state;
  for (const move of typeof moves === "string" ? parseMoves(moves) : moves) {
    const next = Array(current.length);
    perms[move].forEach((to, from) => (next[to] = current[from]));
    current = next;
  }
  return current;
}

export const isSolved = (state) => state.join("") === solvedState(sizeOf(state)).join("");

const turns = (move) => (move.endsWith("2") ? 2 : move.endsWith("'") ? 3 : 1);

// Merge neighbouring turns of the same face: U U -> U2, U U' -> nothing.
export function simplify(moves) {
  const out = [];
  for (const move of moves) {
    const last = out.at(-1);
    if (!last || last[0] !== move[0]) {
      out.push(move);
      continue;
    }
    out.pop();
    const total = (turns(last) + turns(move)) % 4;
    if (total) out.push(move[0] + ["", "", "2", "'"][total]);
  }
  return out;
}

// The Move that undoes a Move, and the Moves that undo a whole list.
export const inverse = (move) => (move.endsWith("2") ? move : move.endsWith("'") ? move[0] : `${move}'`);
export const invert = (moves) => moves.toReversed().map(inverse);

// Repeatable random numbers, so the same seed always gives the same Scramble.
export function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomScramble(length = 30, random = Math.random) {
  const moves = [];
  while (moves.length < length) {
    const move = ALL_MOVES[Math.floor(random() * ALL_MOVES.length)];
    if (moves.at(-1)?.[0] !== move[0]) moves.push(move);
  }
  return moves;
}

export function describeMove(move) {
  const how = move.endsWith("2")
    ? "half a turn (twice)"
    : move.endsWith("'")
      ? "a quarter turn anticlockwise"
      : "a quarter turn clockwise";
  return `Turn the ${SIDES[move[0]]} face ${how}, as seen looking at that face.`;
}
