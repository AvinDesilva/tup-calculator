import { addPoints, getScore } from "../api/game.ts";

/** Keeps the coin game's score. Points wait in this browser until someone is
 *  signed in, and are then added to their account, so points earned before
 *  signing in, or while offline, aren't lost. */

const KEY = "tup_coin_game";
const MAX_SEND = 100_000; // what the server takes at once

interface Kept { pending: number; stacks: unknown }

let kept: Kept = { pending: 0, stacks: undefined };
let stores = true; // false once the browser refuses, as in some private windows

/** What the browser has now. Another tab may have changed it since the last look. */
function read(): Kept {
  if (!stores) return kept;
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return { pending: Number.isInteger(kept?.pending) && kept.pending > 0 ? kept.pending : 0, stacks: kept?.stacks };
  } catch {
    return kept;
  }
}
function write(change: Partial<Kept>) {
  kept = { ...read(), ...change };
  try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { stores = false; /* kept for this visit only */ }
}

kept = read();
let account: number | null = null; // the score on the server, null while signed out
let sending = false;
let session = 0; // so an answer that arrives after signing out is ignored

const listeners = new Set<() => void>();
const changed = () => listeners.forEach(tell => tell());
/** Adds to what is waiting, rather than setting it, so two tabs can both play. */
const addPending = (points: number) => write({ pending: Math.max(0, read().pending + points) });

/** One tab at a time, or two would send the same points. */
const alone = async (send: () => Promise<void>) => {
  if (typeof navigator !== "undefined" && navigator.locks) await navigator.locks.request(KEY, send);
  else await send();
};

export const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => { listeners.delete(tell); };
};
export const currentScore = () => (account ?? 0) + kept.pending;

export const keptStacks = () => kept.stacks;
export const keepStacks = (stacks: number[]) => write({ stacks });

export function earn(points: number) {
  addPending(points);
  changed();
}

/** Sends waiting points to the account. If that fails they wait for the next time. */
export async function save() {
  if (account == null || sending || kept.pending === 0) return;
  const mine = session;
  sending = true;
  try {
    await alone(async () => {
      const points = Math.min(read().pending, MAX_SEND);
      if (points === 0 || mine !== session) return;
      const score = await addPoints(points);
      addPending(-points);
      if (mine === session) account = score;
      changed();
    });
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

/** Another tab earned points, or sent the waiting ones to the account. */
export async function otherTabChanged(key: string | null) {
  if (key !== KEY) return;
  const before = kept.pending;
  kept = read();
  changed();
  if (account == null || kept.pending >= before) return;
  const mine = session;
  try {
    const score = await getScore();
    if (mine === session) { account = score; changed(); }
  } catch { /* right again on the next visit */ }
}
if (typeof window !== "undefined") window.addEventListener("storage", e => { otherTabChanged(e.key); });
