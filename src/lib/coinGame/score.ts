import { addPoints, getScore } from "../api/game.ts";

/** Keeps the coin game's score. Points wait in this browser until someone is
 *  signed in, and are then added to their account, so points earned before
 *  signing in, or while offline, aren't lost. */

const KEY = "tup_coin_game";
const MAX_SEND = 100_000; // what the server takes at once

interface Kept { pending: number; stacks: unknown }

function read(): Kept {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return { pending: Number.isInteger(kept?.pending) && kept.pending > 0 ? kept.pending : 0, stacks: kept?.stacks };
  } catch {
    return { pending: 0, stacks: undefined };
  }
}
function write(change: Partial<Kept>) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...change })); } catch { /* private browsing: kept for this visit only */ }
}

let kept = read();
let account: number | null = null; // the score on the server, null while signed out
let sending = false;
let session = 0; // so an answer that arrives after signing out is ignored

const listeners = new Set<() => void>();
const changed = () => listeners.forEach(tell => tell());
const setPending = (pending: number) => { kept = { ...kept, pending }; write({ pending }); };

export const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => { listeners.delete(tell); };
};
export const currentScore = () => (account ?? 0) + kept.pending;

export const keptStacks = () => kept.stacks;
export const keepStacks = (stacks: number[]) => { kept = { ...kept, stacks }; write({ stacks }); };

export function earn(points: number) {
  setPending(kept.pending + points);
  changed();
}

/** Sends waiting points to the account. If that fails they wait for the next time. */
export async function save() {
  if (account == null || sending || kept.pending === 0) return;
  const mine = session, points = Math.min(kept.pending, MAX_SEND);
  sending = true;
  try {
    const score = await addPoints(points);
    setPending(kept.pending - points);
    if (mine === session) account = score;
    changed();
  } catch { /* still waiting in this browser */ }
  finally { sending = false; }
}

export async function signedIn() {
  const mine = ++session;
  try {
    const score = await getScore();
    if (mine !== session) return;
    account = score;
    changed();
    await save();
  } catch { /* shows what this browser has, until the next visit */ }
}

export function signedOut() {
  session++;
  account = null;
  changed();
}
