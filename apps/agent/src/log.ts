export interface Logger {
  debug(message: string, data?: unknown): void;
  info(message: string, data?: unknown): void;
  warn(message: string, data?: unknown): void;
  error(message: string, data?: unknown): void;
}

const noop = () => {};
export const silentLogger: Logger = { debug: noop, info: noop, warn: noop, error: noop };

const line = (level: string, message: string, data?: unknown) =>
  data === undefined ? `${new Date().toISOString()} ${level} ${message}` : `${new Date().toISOString()} ${level} ${message} ${JSON.stringify(data)}`;

export const consoleLogger: Logger = {
  debug: (m, d) => console.debug(line("debug", m, d)),
  info: (m, d) => console.info(line("info", m, d)),
  warn: (m, d) => console.warn(line("warn", m, d)),
  error: (m, d) => console.error(line("error", m, d)),
};
