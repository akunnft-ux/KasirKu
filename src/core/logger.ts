type Level = 'debug' | 'info' | 'warn' | 'error';

/* eslint-disable no-console -- logger adalah satu-satunya pintu output log */
function emit(level: Level, msg: string, meta?: Record<string, unknown>) {
  const line = `[KasirKu][${level}] ${msg}`;
  const fn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
  if (meta && Object.keys(meta).length > 0) fn(line, meta);
  else fn(line);
}

export const logger = {
  debug: (msg: string, meta?: Record<string, unknown>) => emit('debug', msg, meta),
  info: (msg: string, meta?: Record<string, unknown>) => emit('info', msg, meta),
  warn: (msg: string, meta?: Record<string, unknown>) => emit('warn', msg, meta),
  error: (msg: string, meta?: Record<string, unknown>) => emit('error', msg, meta),
};
