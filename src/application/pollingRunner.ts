import type { KycApplication } from '../domain/types/kyc';
import type { IClock } from '../ports/clock';
import {
  POLL_CONFIG,
  isPollAttemptExceeded,
  isTerminalPollStatus,
  pollIntervalMs,
} from './pollConfig';

export type PollCallbacks = {
  onSuccess: (application: KycApplication) => void;
  onError: (error: unknown) => void;
  onExhausted: () => void;
};

export type PollOnce = () => Promise<KycApplication>;

export type PollingRunner = {
  start: () => void;
  stop: () => void;
  isRunning: () => boolean;
};

export function createPollingRunner(
  pollOnce: PollOnce,
  clock: IClock,
  callbacks: PollCallbacks
): PollingRunner {
  let timerId: ReturnType<typeof setTimeout> | null = null;
  let stopped = true;
  let attempt = 0;
  let generation = 0;

  const clear = () => {
    if (timerId !== null) {
      clock.clearTimeout(timerId);
      timerId = null;
    }
  };

  const isActive = (gen: number): boolean => !stopped && gen === generation;

  const stop = () => {
    stopped = true;
    generation += 1;
    attempt = 0;
    clear();
  };

  const scheduleNext = (gen: number) => {
    if (!isActive(gen)) return;
    clear();
    timerId = clock.setTimeout(() => {
      void tick(gen);
    }, pollIntervalMs(attempt + 1));
  };

  const tick = async (gen: number) => {
    if (!isActive(gen)) return;

    attempt += 1;
    if (isPollAttemptExceeded(attempt)) {
      if (!isActive(gen)) return;
      callbacks.onExhausted();
      stop();
      return;
    }

    try {
      const application = await pollOnce();
      if (!isActive(gen)) return;

      if (isTerminalPollStatus(application.status)) {
        callbacks.onSuccess(application);
        stop();
        return;
      }

      callbacks.onSuccess(application);
      scheduleNext(gen);
    } catch (error) {
      if (!isActive(gen)) return;
      callbacks.onError(error);
      stop();
    }
  };

  const start = () => {
    stop();
    stopped = false;
    attempt = 0;
    generation += 1;
    const gen = generation;
    void tick(gen);
  };

  return {
    start,
    stop,
    isRunning: () => !stopped,
  };
}

export { POLL_CONFIG };
