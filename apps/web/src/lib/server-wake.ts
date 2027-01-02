/**
 * The API's host puts it to sleep when nobody uses it, and for a minute or so after the next
 * visit every request is refused. One watcher per tab notices, asks the API every few seconds
 * whether it's up, and tells everyone waiting. Nothing runs while the API answers normally.
 */

const HEALTH_URL = `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api"}/health`;

const CHECK_EVERY = 5_000;
/** An API that's waking can also hold a request open instead of refusing it. */
const SLOW_AFTER = 4_000;
const GIVE_UP_AFTER = 3 * 60_000;
const CHECK_EVERY_AFTER_GIVING_UP = 20_000;
const SHOW_BACK_FOR = 2_500;

/** "back" is a moment of "We're back" between waking and awake. */
export type ServerStatus = "awake" | "waking" | "down" | "back";
/** awake: it was up all along; woke: it was asleep and is up now; down: still no answer. */
export type WakeResult = "awake" | "woke" | "down";

let status: ServerStatus = "awake";
let watch: Promise<WakeResult> | null = null;
const listeners = new Set<() => void>();

function setStatus(next: ServerStatus) {
  if (status === next) return;
  status = next;
  listeners.forEach((listener) => listener());
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Any JSON answer is the API's own. The host's "asleep" answers are plain text or a web page. */
async function answers(): Promise<boolean> {
  try {
    const response = await fetch(HEALTH_URL, { cache: "no-store", signal: AbortSignal.timeout(30_000) });
    return (response.headers.get("content-type") ?? "").includes("json");
  } catch {
    return false;
  }
}

async function run(finish: (result: WakeResult) => void) {
  const started = Date.now();
  const slow = setTimeout(() => setStatus("waking"), SLOW_AFTER);
  while (!(await answers())) {
    clearTimeout(slow);
    const givenUp = Date.now() - started > GIVE_UP_AFTER;
    setStatus(givenUp ? "down" : "waking");
    if (givenUp) finish("down");
    await pause(givenUp ? CHECK_EVERY_AFTER_GIVING_UP : CHECK_EVERY);
  }
  clearTimeout(slow);
  watch = null;
  if (status === "awake") return finish("awake");
  setStatus("back");
  finish("woke");
  await pause(SHOW_BACK_FOR);
  if (status === "back") setStatus("awake");
}

/** Resolves once the API answers, or says "down" after three minutes of trying. Browser only. */
export function serverAwake(): Promise<WakeResult> {
  watch ??= new Promise((resolve) => void run(resolve));
  return watch;
}

/** For hooks/use-server-status.ts. */
export const serverStatus = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  current: () => status,
};
