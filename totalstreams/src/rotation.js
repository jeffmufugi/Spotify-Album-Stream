import { useSyncExternalStore } from "react";

// Lists without a ranking change their order every 20 minutes, by the clock, so everyone sees the same one.
const TURN = 20 * 60 * 1000;
const now = () => Math.floor(Date.now() / TURN);

let turn = now();
const listeners = new Set();
// Never under an open pop-up, where they may be swiping through a list.
const check = () => {
  if (turn === now() || document.querySelector("dialog[open]")) return;
  turn = now();
  listeners.forEach((listener) => listener());
};
setInterval(check, 5000);
document.addEventListener("visibilitychange", check);

export const getTurn = () => turn;
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useTurn = () => useSyncExternalStore(subscribe, getTurn);

const divisor = (a, b) => (b ? divisor(b, a % b) : a);
// The list from another starting point each turn. It moves by about three, so the first few are all new, and
// every item gets its turn at the front.
export const rotate = (list, turn) => {
  if (!list || list.length < 2) return list;
  let step = Math.min(3, list.length - 1);
  while (divisor(step, list.length) > 1) step += 1;
  const start = (turn * step) % list.length;
  return [...list.slice(start), ...list.slice(0, start)];
};
