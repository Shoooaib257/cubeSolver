import { sizeOf } from "./model.js";

const MODES = { s: "short", l: "learn" };

// "3s-" + one letter per sticker, e.g. #3s-UUUUUUUUU… (size, mode, then the Net's stickers).
export const encode = (state, mode) => `${sizeOf(state)}${mode[0]}-${state.join("")}`;

// Returns { size, mode, state } or null. The text comes from a link, so check it all;
// whether the cube can exist is validate()'s job.
export function decode(hash) {
  const match = /^#?([23])([sl])-([URFDLB]+)$/.exec(hash);
  if (!match) return null;
  const size = Number(match[1]);
  if (match[3].length !== 6 * size * size) return null;
  return { size, mode: MODES[match[2]], state: [...match[3]] };
}
