// Timer arithmetic. A Time is { id, ms, penalty } where penalty is "", "+2" or "dnf".
// A DNF counts as Infinity, so it sorts last.
export const PENALTIES = ["", "+2", "dnf"];

export const result = ({ ms, penalty }) => (penalty === "dnf" ? Infinity : ms + (penalty === "+2" ? 2000 : 0));

// Truncated to hundredths, as in competition.
export function formatTime(ms) {
  if (ms === null) return "–";
  if (ms === Infinity) return "DNF";
  const total = Math.floor(ms / 10);
  const minutes = Math.floor(total / 6000);
  const seconds = ((total % 6000) / 100).toFixed(2);
  return minutes ? `${minutes}:${seconds.padStart(5, "0")}` : seconds;
}

export const best = (times) => (times.length ? Math.min(...times.map(result)) : null);

// Average of the latest n: drop the best and worst, mean the rest. Two DNFs leave one in, so DNF.
export function average(times, n) {
  if (times.length < n) return null;
  const kept = times.slice(-n).map(result).sort((a, b) => a - b).slice(1, -1);
  return kept.reduce((sum, ms) => sum + ms, 0) / kept.length;
}

export const inspectionPenalty = (ms) => (ms > 17_000 ? "dnf" : ms > 15_000 ? "+2" : "");

const isTime = (t) => Number.isFinite(t?.id) && Number.isFinite(t.ms) && t.ms >= 0 && PENALTIES.includes(t.penalty);

// Saved text comes from the browser's storage, so keep only what really is a Time.
export function parseTimes(text) {
  let saved = null;
  try {
    saved = JSON.parse(text);
  } catch {
    // Damaged data: start empty.
  }
  const list = (size) => (Array.isArray(saved?.[size]) ? saved[size].filter(isTime) : []);
  return { 2: list(2), 3: list(3) };
}
