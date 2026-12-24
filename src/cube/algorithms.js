// The Algorithm Sheet: one fixed setup for each last-layer Case, applied to a solved 3x3.
// Each was chosen so that the Learn Solve of it is that single step (the tests check this).
import { LAST_LAYER_CASES } from "./cases.js";

const SETUPS = {
  "Yellow cross": [
    "U F U R U' R' F' U' F U R U' R' U R U' R' F'",
    "F U R U' R' U R U' R' F'",
    "F U R U' R' F'",
  ],
  "Yellow face": [
    "R U2 R' U' R U R' U' R U' R'",
    "R U2 R' U' R U' R'",
    "R U2 R' U' R U R' U' R U R' U' R U' R'",
  ],
  "Yellow corners": ["U'", "R2 B2 R F R' B2 R F' R", "R2 B2 R F R' B2 R F' R U' R2 B2 R F R' B2 R F' R"],
  "Yellow edges": ["R2 U R U R' U' R' U' R' U R'", "U R2 U R U R' U' R' U' R' U R' U' R2 U R U R' U' R' U' R' U R'"],
};

export const ALGORITHMS = Object.entries(SETUPS).flatMap(([stage, setups]) =>
  setups.map((setup, i) => ({ stage, text: LAST_LAYER_CASES[stage][i], setup })),
);
