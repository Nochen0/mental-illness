import { appendFileSync, mkdirSync, renameSync, rmSync, statSync } from "node:fs";
import { dirname } from "node:path";
import type { Logger } from "./log";

export const LOG_MAX_BYTES = 5 * 1024 * 1024;

type Level = "debug" | "info" | "warn" | "error";

// Appends to agent.log; at the size cap the file moves to agent.log.1 (replacing the older one), so two files at most.
export class FileLogger implements Logger {
  private size: number;

  constructor(
    private readonly path: string,
    private readonly maxBytes = LOG_MAX_BYTES,
    private readonly minLevel: Level = "info",
  ) {
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    try {
      this.size = statSync(path).size;
    } catch {
      this.size = 0;
    }
  }

  private write(level: Level, message: string, data?: unknown): void {
    const order: Level[] = ["debug", "info", "warn", "error"];
    if (order.indexOf(level) < order.indexOf(this.minLevel)) return;
    const line = `${new Date().toISOString()} ${level} ${message}${data === undefined ? "" : " " + JSON.stringify(data)}\n`;
    try {
      if (this.size + line.length > this.maxBytes) this.rotate();
      appendFileSync(this.path, line, { mode: 0o600 });
      this.size += line.length;
    } catch {
      // logging must never take the agent down
    }
  }

  private rotate(): void {
    rmSync(`${this.path}.1`, { force: true });
    renameSync(this.path, `${this.path}.1`);
    this.size = 0;
  }

  debug = (m: string, d?: unknown) => this.write("debug", m, d);
  info = (m: string, d?: unknown) => this.write("info", m, d);
  warn = (m: string, d?: unknown) => this.write("warn", m, d);
  error = (m: string, d?: unknown) => this.write("error", m, d);
}

export function teeLogger(...loggers: Logger[]): Logger {
  const each = (level: Level) => (m: string, d?: unknown) => loggers.forEach((l) => l[level](m, d));
  return { debug: each("debug"), info: each("info"), warn: each("warn"), error: each("error") };
}
