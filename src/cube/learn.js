// Learn Solve: the beginner layer-by-layer method. Each Stage allows only the
// algorithms a beginner would use, and a breadth-first search picks which of them
// to apply, in what order, to reach the Stage's goal.
import { ALL_MOVES, CORNERS, EDGES, geometry, parseMoves, simplify, sizeOf, applyMoves } from "./model.js";
import { middleEdge, named, placeOf, whereIs, yellowCorners, yellowCross, yellowEdges, yellowFace } from "./cases.js";

const TOP = ["U", "U'", "U2"].map((m) => [m]);

// The same algorithm performed with another side facing you.
const NEXT_SIDE = { F: "R", R: "B", B: "L", L: "F", U: "U", D: "D" };
function fromEverySide(alg) {
  let moves = parseMoves(alg);
  return [0, 1, 2, 3].map(() => {
    const current = moves;
    moves = moves.map((m) => NEXT_SIDE[m[0]] + m.slice(1));
    return current;
  });
}

// "Take a slot out of the way, line up the top, put it back": X U X'.
const TRIGGERS = ["R", "R'", "L", "L'", "F", "F'", "B", "B'"].flatMap((x) => {
  const back = x.endsWith("'") ? x[0] : `${x}'`;
  return TOP.map(([u]) => [x, u, back]);
});

const SUNE = "R U R' U R U2 R'";
const CROSS_ALG = "F R U R' U' F'";
const CORNER_CYCLE = "R' F R' B2 R F' R' B2 R2";
const EDGE_CYCLE = "R U' R U R U R U' R' U' R2";
const RIGHT_INSERT = "U R U' R' U' F' U F";
const LEFT_INSERT = "U' L' U L U F U' F'";

const FIRST_CORNERS = ["DRF", "DBR", "DLB", "DFL"];
const TOP_CORNERS = CORNERS.slice(0, 4);
const TOP_EDGES = EDGES.slice(0, 4);

const home = (piece) => ({ piece, goal: "home" });
const yellowUp = (piece) => ({ piece, goal: "yellowUp" });

// A Stage is a list of searches. Each search lists everything that must be true afterwards,
// the pieces to highlight (`focus`), and how to describe the Case it starts from.
function onePieceAtATime(pieces, already, macrosFor, kind, explain = (state, piece) => whereIs(state, piece, kind)) {
  return pieces.map((piece, i) => ({
    note: `Place the ${named(piece)} ${kind}.`,
    targets: [...already, ...pieces.slice(0, i + 1)].map(home),
    macros: macrosFor(i),
    focus: [piece],
    explain: (state) => explain(state, piece),
  }));
}

function stagesFor(n) {
  const crossEdges = n === 3 ? ["DF", "DR", "DB", "DL"] : [];
  const middleEdges = n === 3 ? ["FR", "BR", "BL", "FL"] : [];
  const stages = [];

  if (n === 3) {
    stages.push({
      name: "White cross",
      goal: "Make a white plus sign on the bottom, with each edge matching the centre beside it.",
      tip: "No fixed algorithm here: follow each turn and watch the white edge travel into place.",
      searches: onePieceAtATime(crossEdges, [], () => ALL_MOVES.map((m) => [m]), "edge"),
    });
  }

  stages.push({
    name: n === 3 ? "White corners" : "White layer",
    goal: "Complete the whole bottom layer, one corner at a time.",
    tip: "Bring a corner above its spot, then use a three-move insert such as R U R'.",
    searches: onePieceAtATime(
      FIRST_CORNERS,
      crossEdges,
      // On a 2x2 the first corner has nothing to protect, so any turn is allowed.
      (i) => (n === 2 && i === 0 ? ALL_MOVES.map((m) => [m]) : [...TOP, ...TRIGGERS]),
      "corner",
    ),
  });

  if (n === 3) {
    stages.push({
      name: "Middle layer",
      goal: "Put the four middle-layer edges in place.",
      tip: `Line the edge up on top, then insert right (${RIGHT_INSERT}) or left (${LEFT_INSERT}).`,
      searches: onePieceAtATime(
        middleEdges,
        [...crossEdges, ...FIRST_CORNERS],
        () => [...TOP, ...fromEverySide(RIGHT_INSERT), ...fromEverySide(LEFT_INSERT)],
        "edge",
        middleEdge,
      ),
    });
    stages.push({
      name: "Yellow cross",
      goal: "Get a yellow plus sign on top. The side colours do not matter yet.",
      tip: `Repeat ${CROSS_ALG}, turning the top between tries.`,
      searches: [
        {
          note: "Turn all four top edges yellow side up.",
          targets: TOP_EDGES.map(yellowUp),
          macros: [...TOP, ...fromEverySide(CROSS_ALG)],
          focus: TOP_EDGES,
          explain: yellowCross,
        },
      ],
    });
  }

  stages.push({
    name: "Yellow face",
    goal: "Make the whole top face yellow.",
    tip: `Use ${SUNE} (called Sune), turning the top between tries.`,
    searches: [
      {
        note: "Turn all four top corners yellow side up.",
        targets: [...(n === 3 ? TOP_EDGES : []), ...TOP_CORNERS].map(yellowUp),
        macros: [...TOP, ...fromEverySide(SUNE)],
        focus: TOP_CORNERS,
        explain: yellowFace,
      },
    ],
  });

  stages.push({
    name: "Yellow corners",
    goal: "Move the top corners to their correct places.",
    tip: `${CORNER_CYCLE} swaps three corners round and leaves the rest alone.`,
    searches: [
      {
        note: "Put each top corner where it belongs.",
        targets: TOP_CORNERS.map(home),
        macros: [...TOP, ...fromEverySide(CORNER_CYCLE)],
        focus: TOP_CORNERS,
        explain: yellowCorners,
      },
    ],
  });

  if (n === 3) {
    stages.push({
      name: "Yellow edges",
      goal: "Move the last edges into place to finish the cube.",
      tip: `${EDGE_CYCLE} swaps three top edges round and leaves the rest alone.`,
      searches: [
        {
          note: "Put each top edge where it belongs.",
          targets: [...TOP_CORNERS, ...TOP_EDGES].map(home),
          macros: [...TOP, ...fromEverySide(EDGE_CYCLE)],
          focus: TOP_EDGES,
          explain: yellowEdges,
        },
      ],
    });
  }
  return stages;
}

// Breadth-first search that follows only the stickers named in the targets.
function search(state, { targets, macros }) {
  const geo = geometry(sizeOf(state));
  const slotsOf = (piece) => (piece.length === 3 ? geo.slots.corners : geo.slots.edges);

  const start = targets.map(({ piece }) => placeOf(state, piece).main);
  // "home" needs the piece in its place; "yellowUp" only needs its yellow sticker on top.
  const done = targets.map(({ piece, goal }) => {
    const homeIndex = slotsOf(piece)[(piece.length === 3 ? CORNERS : EDGES).indexOf(piece)][0];
    return goal === "home" ? (at) => at === homeIndex : (at) => geo.stickers[at].face === "U";
  });
  const reached = (at) => at.every((position, i) => done[i](position));

  const perms = macros.map((macro) =>
    geo.stickers.map((_, from) => macro.reduce((at, move) => geo.moves[move][at], from)),
  );

  const key = (at) => String.fromCharCode(...at);
  const seen = new Set([key(start)]);
  const queue = [{ at: start, parent: null, macro: -1 }];
  for (let head = 0; head < queue.length; head++) {
    const node = queue[head];
    if (reached(node.at)) {
      const path = [];
      for (let step = node; step.parent; step = step.parent) path.push(macros[step.macro]);
      return path.reverse().flat();
    }
    for (let m = 0; m < perms.length; m++) {
      const at = node.at.map((position) => perms[m][position]);
      const id = key(at);
      if (seen.has(id)) continue;
      seen.add(id);
      queue.push({ at, parent: node, macro: m });
    }
  }
  throw new Error("No way to reach this stage; the cube state is not valid.");
}

// state must be valid. Returns Stages: { name, goal, tip, steps: [{ note, case, focus, moves }] }.
export function learnSolve(state) {
  let current = state;
  return stagesFor(sizeOf(state)).map(({ name, goal, tip, searches }) => {
    const steps = [];
    for (const step of searches) {
      const moves = simplify(search(current, step));
      const description = step.explain(current); // the Case, before the moves change anything
      current = applyMoves(current, moves);
      if (moves.length) steps.push({ note: step.note, case: description, focus: step.focus, moves });
    }
    return { name, goal, tip, steps };
  });
}
