import type { Logger } from "./log";

export type LogEntry = { time: string; level: string; message: string; data?: unknown };

// keeps the last N entries for the control API's /logs, and forwards to another logger
export class RingLogger implements Logger {
  private entries: LogEntry[] = [];

  constructor(
    private readonly inner: Logger,
    private readonly capacity = 500,
  ) {}

  tail(count = 100): LogEntry[] {
    return this.entries.slice(-Math.max(0, count));
  }

  private record(level: "debug" | "info" | "warn" | "error", message: string, data?: unknown): void {
    this.entries.push({ time: new Date().toISOString(), level, message, ...(data === undefined ? {} : { data }) });
    if (this.entries.length > this.capacity) this.entries.splice(0, this.entries.length - this.capacity);
    this.inner[level](message, data);
  }

  debug = (m: string, d?: unknown) => this.record("debug", m, d);
  info = (m: string, d?: unknown) => this.record("info", m, d);
  warn = (m: string, d?: unknown) => this.record("warn", m, d);
  error = (m: string, d?: unknown) => this.record("error", m, d);
}
