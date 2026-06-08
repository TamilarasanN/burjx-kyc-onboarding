import { redactForLog } from './safeError';

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const ENABLED = __DEV__;

function log(level: LogLevel, event: string, meta?: Record<string, unknown>): void {
  if (!ENABLED) return;
  const payload = meta ? redactForLog(meta) : undefined;
  // eslint-disable-next-line no-console
  console[level](`[kyc:${event}]`, payload ?? '');
}

export const logger = {
  debug: (event: string, meta?: Record<string, unknown>) => log('debug', event, meta),
  info: (event: string, meta?: Record<string, unknown>) => log('info', event, meta),
  warn: (event: string, meta?: Record<string, unknown>) => log('warn', event, meta),
  error: (event: string, meta?: Record<string, unknown>) => log('error', event, meta),
};
