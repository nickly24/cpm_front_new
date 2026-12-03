import { BFF_BASE_URL } from "./config";

const standard = "https://back1.cpm-lms.ru/bff";
const alternate = "https://back1.cpm-lms.ru:8443/bff";
let activeBase = BFF_BASE_URL;

// Only the session read can select a route. All writes use the last reachable port once.
export async function withBffRoute<T>(
  path: string,
  method: string,
  signal: AbortSignal,
  send: (base: string, signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const primary = activeBase;
  if (path !== "/auth/me" || method !== "GET" || (primary !== standard && primary !== alternate)) {
    return send(primary, signal);
  }
  if (signal.aborted) throw signal.reason;

  const secondary = primary === alternate ? standard : alternate;
  const attempts = new AbortController();
  const abort = () => attempts.abort();
  signal.addEventListener("abort", abort, { once: true });
  let startSecondary!: () => void;
  const delay = new Promise<void>(resolve => { startSecondary = resolve; });
  const timer = setTimeout(startSecondary, 3000);
  async function read(base: string) {
    if (attempts.signal.aborted) throw attempts.signal.reason;
    const result = await send(base, attempts.signal);
    return { base, result };
  }

  try {
    const first = read(primary).catch(error => { startSecondary(); throw error; });
    const second = delay.then(() => read(secondary));
    const winner = await Promise.any([first, second]);
    if (signal.aborted) throw signal.reason;
    activeBase = winner.base;
    return winner.result;
  } finally {
    clearTimeout(timer);
    attempts.abort();
    startSecondary();
    signal.removeEventListener("abort", abort);
  }
}
