import type { IClock } from '../ports/clock';

export const systemClock: IClock = {
  now: () => Date.now(),
  nowIso: () => new Date().toISOString(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (id) => clearTimeout(id),
};

export function createFakeClock(startMs = 1_700_000_000_000): IClock & { advance: (ms: number) => void } {
  let current = startMs;
  const timers: Array<{
    id: ReturnType<typeof setTimeout>;
    at: number;
    fn: () => void;
  }> = [];
  let nextId = 1;

  return {
    now: () => current,
    nowIso: () => new Date(current).toISOString(),
    setTimeout: (fn, ms) => {
      const id = nextId++ as unknown as ReturnType<typeof setTimeout>;
      timers.push({ id, at: current + ms, fn });
      return id;
    },
    clearTimeout: (id) => {
      const idx = timers.findIndex((t) => t.id === id);
      if (idx >= 0) timers.splice(idx, 1);
    },
    advance: (ms) => {
      current += ms;
      const due = timers.filter((t) => t.at <= current);
      timers.splice(
        0,
        timers.length,
        ...timers.filter((t) => t.at > current)
      );
      due.sort((a, b) => a.at - b.at).forEach((t) => t.fn());
    },
  };
}
