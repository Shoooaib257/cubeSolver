// Cube of the Day: everyone gets the same Scramble on the same calendar date.
import { randomScramble, seeded } from "./model.js";

const FIRST_DAY = Date.UTC(2026, 11, 1); // Cube #1

// Uses the person's own date, so the cube changes at their midnight.
export const dailyNumber = (date = new Date()) =>
  Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - FIRST_DAY) / 86_400_000) + 1;

export const dailyScramble = (number) => randomScramble(30, seeded(number));

// saved is { last, streak } from the previous finish, or null.
export function nextStreak(saved, number) {
  if (saved?.last === number) return saved.streak;
  return saved?.last === number - 1 ? saved.streak + 1 : 1;
}

const square = ({ right, total }) => (right === total ? "🟩" : right >= total * 0.75 ? "🟨" : "⬜");

// A result to paste into a chat: it gives away no Moves. stages is [{ right, total }].
export function resultText(number, stages, url) {
  const sum = (key) => stages.reduce((total, stage) => total + stage[key], 0);
  const squares = stages.filter((stage) => stage.total).map(square).join("");
  return `Cube #${number} · ${sum("right")}/${sum("total")} first try\n${squares}\n${url}`;
}
