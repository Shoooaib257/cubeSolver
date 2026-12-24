import { describe, expect, it } from "vitest";
import { cube2x2x2, cube3x3x3 } from "cubing/puzzles";
import {
  ALL_MOVES,
  FACES,
  applyMoves,
  geometry,
  isSolved,
  inverse,
  invert,
  randomScramble,
  seeded,
  simplify,
  solvedState,
} from "../src/cube/model.js";
import { validate } from "../src/cube/validate.js";
import { learnSolve } from "../src/cube/learn.js";
import { shortSolve, toPattern } from "../src/cube/short.js";
import { decode, encode } from "../src/cube/share.js";
import { dailyNumber, dailyScramble, nextStreak, resultText } from "../src/cube/daily.js";
import { LAST_LAYER_CASES, placeOf, whereIs, yellowCorners, yellowCross, yellowFace } from "../src/cube/cases.js";
import { ALGORITHMS } from "../src/cube/algorithms.js";
import { average, best, formatTime, inspectionPenalty, parseTimes, result } from "../src/cube/timer.js";

const scrambled = (n, scramble) => applyMoves(solvedState(n), scramble);
const loaders = { 2: cube2x2x2, 3: cube3x3x3 };

describe.each([2, 3])("%ix cube model", (n) => {
  it("returns to solved after four quarter turns", () => {
    for (const face of FACES) {
      expect(isSolved(applyMoves(solvedState(n), [face, face, face, face]))).toBe(true);
      expect(isSolved(applyMoves(solvedState(n), [face, `${face}'`]))).toBe(true);
    }
  });

  it("agrees with cubing.js on every move and on random scrambles", async () => {
    const kpuzzle = await loaders[n].kpuzzle();
    const random = seeded(n);
    const scrambles = [...ALL_MOVES.map((m) => [m]), ...Array.from({ length: 200 }, () => randomScramble(30, random))];
    for (const scramble of scrambles) {
      const mine = await toPattern(scrambled(n, scramble));
      const theirs = kpuzzle.defaultPattern().applyAlg(scramble.join(" "));
      expect(mine.patternData.CORNERS).toEqual(theirs.patternData.CORNERS);
      expect(mine.patternData.EDGES).toEqual(theirs.patternData.EDGES);
    }
  });

  it("accepts every reachable state", () => {
    const random = seeded(10 + n);
    for (let i = 0; i < 200; i++) {
      expect(validate(scrambled(n, randomScramble(30, random)))).toEqual([]);
    }
  });

  it("Learn Solve solves random states", () => {
    const random = seeded(20 + n);
    const lengths = [];
    for (let i = 0; i < 300; i++) {
      const scramble = randomScramble(30, random);
      const state = scrambled(n, scramble);
      const moves = learnSolve(state).flatMap((stage) => stage.steps.flatMap((s) => s.moves));
      expect(isSolved(applyMoves(state, moves)), scramble.join(" ")).toBe(true);
      lengths.push(moves.length);
    }
    const average = lengths.reduce((a, b) => a + b) / lengths.length;
    console.log(`${n}x${n} learn: average ${average.toFixed(0)} moves, longest ${Math.max(...lengths)}`);
  }, 600_000);

  it("Short Solve solves random states", async () => {
    const random = seeded(30 + n);
    let longest = 0;
    for (let i = 0; i < 30; i++) {
      const scramble = randomScramble(30, random);
      const state = scrambled(n, scramble);
      const moves = await shortSolve(state);
      expect(isSolved(applyMoves(state, moves)), scramble.join(" ")).toBe(true);
      longest = Math.max(longest, moves.length);
    }
    console.log(`${n}x${n} short: longest ${longest} moves`);
  }, 120_000);

  it("needs no moves when already solved", async () => {
    expect(await shortSolve(solvedState(n))).toEqual([]);
    expect(learnSolve(solvedState(n)).flatMap((s) => s.steps)).toEqual([]);
  });
});

describe("validation", () => {
  const swap = (state, pairs) => {
    const next = [...state];
    for (const [a, b] of pairs) [next[a], next[b]] = [next[b], next[a]];
    return next;
  };
  const rotate = (state, slot) => {
    const next = [...state];
    slot.forEach((index, j) => (next[index] = state[slot[(j + 1) % slot.length]]));
    return next;
  };

  it("reports unpainted stickers and wrong colour counts", () => {
    const state = solvedState(3);
    state[0] = null;
    expect(validate(state)[0]).toMatch(/not painted/);
    state[0] = "R";
    expect(validate(state)[0]).toMatch(/must be exactly 9/);
  });

  it.each([2, 3])("reports a twisted corner on %ix", (n) => {
    expect(validate(rotate(solvedState(n), geometry(n).slots.corners[0]))[0]).toMatch(/corner is twisted/);
  });

  it("reports a flipped edge", () => {
    expect(validate(rotate(solvedState(3), geometry(3).slots.edges[0]))[0]).toMatch(/edge is flipped/);
  });

  it("reports two swapped pieces", () => {
    const [a, b] = geometry(3).slots.edges;
    expect(validate(swap(solvedState(3), a.map((index, j) => [index, b[j]])))[0]).toMatch(/swapped/);
  });

  it("reports a corner that cannot exist", () => {
    const [, right, front] = geometry(2).slots.corners[0];
    expect(validate(swap(solvedState(2), [[right, front]])).join()).toMatch(/does not exist/);
  });
});

describe("simplify", () => {
  it("merges turns of the same face", () => {
    expect(simplify(["U", "U", "R", "R'", "U2", "F"])).toEqual(["F"]);
    expect(simplify(["U", "U2", "R"])).toEqual(["U'", "R"]);
  });
});

describe("share links", () => {
  it.each([2, 3])("round-trips a %ix cube", (n) => {
    const state = scrambled(n, randomScramble(30, seeded(40 + n)));
    expect(decode(encode(state, "learn"))).toEqual({ size: n, mode: "learn", state });
    expect(decode(`#${encode(state, "short")}`).mode).toBe("short");
  });

  it("ignores anything that is not a link we made", () => {
    const good = encode(solvedState(3), "short");
    for (const bad of ["", "#", "#hello", "#4s-UUUU", `#${good.slice(0, -1)}`, `#${good}U`, "#3x-" + good.slice(3), "#2s-UUUUUURRRRRRFFFFFFDDDDDDLLLLLLBBBBBX"]) {
      expect(decode(bad), bad).toBeNull();
    }
  });
});

describe("centres on a 3x3", () => {
  it("must stay put", () => {
    const state = solvedState(3);
    [state[4], state[13]] = [state[13], state[4]]; // swap the top and right centres
    expect(validate(state)[0]).toMatch(/top centre must be yellow/);
    expect(validate(solvedState(2))).toEqual([]);
  });
});

describe("cases", () => {
  it.each([2, 3])("every %ix step has a Case and a piece to highlight, and the last-layer Cases are the known ones", (n) => {
    const random = seeded(50 + n);
    const seen = {};
    for (let i = 0; i < 400; i++) {
      const state = scrambled(n, randomScramble(30, random));
      for (const stage of learnSolve(state)) {
        for (const step of stage.steps) {
          expect(step.case, `${stage.name}: ${step.note}`).toMatch(/^[A-Z].*\.$/);
          expect(step.focus.length).toBeGreaterThan(0);
          for (const piece of step.focus) expect(placeOf(state, piece).stickers.length).toBe(piece.length);
          if (LAST_LAYER_CASES[stage.name]) (seen[stage.name] ??= new Set()).add(step.case);
        }
      }
    }
    for (const [stage, cases] of Object.entries(seen)) {
      for (const text of cases) expect(LAST_LAYER_CASES[stage], `${stage}: ${text}`).toContain(text);
    }
    // A random cube hits every shape: a dot, an L and a line; zero, one and two yellow corners.
    expect(seen["Yellow face"].size).toBe(3);
    // On a 3x3 every listed Case really happens, so the drill offers no impossible answer.
    if (n === 3) {
      for (const [stage, cases] of Object.entries(LAST_LAYER_CASES)) expect(seen[stage].size, stage).toBe(cases.length);
    }
  });

  it("reads yellow on top from hand-built cubes", () => {
    const geo = geometry(3);
    const without = (slots, indices) => {
      const state = solvedState(3);
      for (const i of indices) state[slots[i][0]] = "F"; // no longer yellow on top
      return state;
    };
    expect(yellowCross(without(geo.slots.edges, [0, 1, 2, 3]))).toMatch(/dot/);
    expect(yellowCross(without(geo.slots.edges, [2, 3]))).toMatch(/L-shape/);
    expect(yellowCross(without(geo.slots.edges, [1, 3]))).toMatch(/line/);
    expect(yellowFace(without(geo.slots.corners, [0, 1, 2]))).toBe("One top corner shows yellow on top.");
    expect(yellowFace(without(geo.slots.corners, [0, 1]))).toBe("Two top corners show yellow on top.");
    expect(yellowCorners(applyMoves(solvedState(3), ["U"]))).toMatch(/right order/);
  });

  it("follows a piece as it moves", () => {
    const solved = solvedState(3);
    expect(whereIs(solved, "DF", "edge")).toBe("The white–green edge is in the bottom layer, its white sticker facing down.");
    // F carries the bottom-front edge up the left side, so its white sticker points sideways.
    expect(whereIs(applyMoves(solved, ["F"]), "DF", "edge")).toMatch(/middle layer.*sideways/);
    expect(placeOf(applyMoves(solved, ["F"]), "DF").slot).toBe("FL");
  });
});

describe("undoing moves", () => {
  it("inverts single moves and whole scrambles", () => {
    expect(["R", "R'", "R2"].map(inverse)).toEqual(["R'", "R", "R2"]);
    const random = seeded(7);
    for (let i = 0; i < 50; i++) {
      const moves = randomScramble(30, random);
      expect(isSolved(applyMoves(applyMoves(solvedState(3), moves), invert(moves)))).toBe(true);
    }
  });

  it.each([2, 3])("gives moves that set up the exact %ix cube on a real one", async (n) => {
    const random = seeded(60 + n);
    for (let i = 0; i < 10; i++) {
      const state = scrambled(n, randomScramble(30, random));
      expect(applyMoves(solvedState(n), invert(await shortSolve(state)))).toEqual(state);
    }
  }, 60_000);
});

describe("cube of the day", () => {
  it("numbers days by the calendar date", () => {
    expect(dailyNumber(new Date(2026, 11, 1, 0, 1))).toBe(1);
    expect(dailyNumber(new Date(2026, 11, 1, 23, 59))).toBe(1);
    expect(dailyNumber(new Date(2027, 0, 1))).toBe(32);
  });

  it("gives the same scramble for a day and another the next", () => {
    expect(dailyScramble(16)).toEqual(dailyScramble(16));
    expect(dailyScramble(16)).not.toEqual(dailyScramble(17));
  });

  it("counts a streak of days in a row", () => {
    expect(nextStreak(null, 5)).toBe(1);
    expect(nextStreak({ last: 4, streak: 3 }, 5)).toBe(4);
    expect(nextStreak({ last: 5, streak: 3 }, 5)).toBe(3);
    expect(nextStreak({ last: 2, streak: 3 }, 5)).toBe(1);
  });

  it("writes a result that shows no moves", () => {
    const stages = [{ right: 8, total: 8 }, { right: 6, total: 8 }, { right: 1, total: 8 }, { right: 0, total: 0 }];
    expect(resultText(16, stages, "https://example.test/#daily")).toBe(
      "Cube #16 · 15/24 first try\n🟩🟨⬜\nhttps://example.test/#daily",
    );
  });
});

describe("algorithm sheet", () => {
  it("has every last-layer Case once", () => {
    expect(ALGORITHMS.map((a) => a.text)).toEqual(Object.values(LAST_LAYER_CASES).flat());
  });

  it.each(ALGORITHMS)("$stage: $setup is solved by that one Case", ({ stage, text, setup }) => {
    const state = scrambled(3, setup);
    const stages = learnSolve(state);
    const steps = stages.flatMap((s) => s.steps.map((step) => [s.name, step.case]));
    expect(steps).toEqual([[stage, text]]);
    expect(isSolved(applyMoves(state, stages.flatMap((s) => s.steps.flatMap((p) => p.moves))))).toBe(true);
  });
});

describe("timer", () => {
  const times = (...ms) => ms.map((value, id) => ({ id, ms: value, penalty: value === Infinity ? "dnf" : "" }));

  it("writes times to hundredths", () => {
    expect([0, 9999, 61_005, 600_000].map(formatTime)).toEqual(["0.00", "9.99", "1:01.00", "10:00.00"]);
    expect(formatTime(Infinity)).toBe("DNF");
    expect(formatTime(null)).toBe("–");
  });

  it("applies penalties", () => {
    expect(result({ ms: 1000, penalty: "+2" })).toBe(3000);
    expect(result({ ms: 1000, penalty: "dnf" })).toBe(Infinity);
    expect([15_000, 15_001, 17_000, 17_001].map(inspectionPenalty)).toEqual(["", "+2", "+2", "dnf"]);
  });

  it("averages the latest five without the best and worst", () => {
    expect(average(times(1, 2, 3, 4), 5)).toBeNull();
    expect(average(times(99_000, 1000, 2000, 3000, 4000, 9000), 5)).toBe(3000);
    expect(average(times(1000, 2000, 3000, 4000, Infinity), 5)).toBe(3000);
    expect(average(times(1000, 2000, 3000, Infinity, Infinity), 5)).toBe(Infinity);
    expect(best(times(3000, 1000))).toBe(1000);
    expect(best([])).toBeNull();
  });

  it("keeps only real Times from saved data", () => {
    const good = { id: 1, ms: 5000, penalty: "" };
    expect(parseTimes(null)).toEqual({ 2: [], 3: [] });
    expect(parseTimes("{oops")).toEqual({ 2: [], 3: [] });
    expect(parseTimes(JSON.stringify({ 3: [good, null, { id: 2, ms: -1, penalty: "" }, { ...good, penalty: "x" }] }))).toEqual({
      2: [],
      3: [good],
    });
  });
});
