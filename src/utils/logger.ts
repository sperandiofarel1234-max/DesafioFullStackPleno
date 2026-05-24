type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';

type LogMeta = Record<string, unknown>;

const format = (level: LogLevel, message: string, meta?: LogMeta): string => {
  const timestamp = new Date().toISOString();
  const metaPart = meta ? ` | ${JSON.stringify(meta)}` : '';
  return `[${timestamp}] [${level}] ${message}${metaPart}`;
};

export const logger = {
  info(message: string, meta?: LogMeta): void {
    console.log(format('INFO', message, meta));
  },

  warn(message: string, meta?: LogMeta): void {
    console.warn(format('WARN', message, meta));
  },

  error(message: string, meta?: LogMeta): void {
    console.error(format('ERROR', message, meta));
  },

  debug(message: string, meta?: LogMeta): void {
    if (process.env['NODE_ENV'] !== 'production') {
      console.debug(format('DEBUG', message, meta));
    }
  },
};
