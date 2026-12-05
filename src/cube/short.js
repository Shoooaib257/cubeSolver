import { KPattern } from "cubing/kpuzzle";
import { cube2x2x2, cube3x3x3 } from "cubing/puzzles";
import { experimentalSolve2x2x2, experimentalSolve3x3x3IgnoringCenters } from "cubing/search";
import { isSolved, parseMoves, sizeOf } from "./model.js";
import { toPieces } from "./validate.js";

const orbit = (found) => ({
  pieces: found.map((p) => p.piece),
  orientation: found.map((p) => p.twist),
});

// Convert a valid Cube State into the structure cubing.js solves.
export async function toPattern(state) {
  const n = sizeOf(state);
  const kpuzzle = await (n === 2 ? cube2x2x2 : cube3x3x3).kpuzzle();
  const { corners, edges } = toPieces(state);
  const data = { CORNERS: orbit(corners) };
  if (n === 3) {
    data.EDGES = orbit(edges);
    data.CENTERS = structuredClone(kpuzzle.defaultPattern().patternData.CENTERS);
  }
  return new KPattern(kpuzzle, data);
}

export async function shortSolve(state) {
  if (isSolved(state)) return [];
  const solve = sizeOf(state) === 2 ? experimentalSolve2x2x2 : experimentalSolve3x3x3IgnoringCenters;
  const alg = await solve(await toPattern(state));
  return parseMoves(alg.toString());
}
