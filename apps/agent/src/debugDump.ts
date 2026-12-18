import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import type { SocketHooks } from "./lcu/socket";

export const DUMP_MAX_BYTES = 50 * 1024 * 1024;

const SECRET_KEY = /jwt|token|secret|password|authorization|claim|key/i;
const JWT = /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/g;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

const scrubString = (s: string) => s.replace(JWT, "<jwt>").replace(UUID, "<uuid>");

// Removes anything credential-shaped before a dump touches disk: by key name, JWT shape and UUID shape.
export function redact(value: unknown): unknown {
  if (typeof value === "string") return scrubString(value);
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, SECRET_KEY.test(k) && v !== null && v !== undefined ? "<redacted>" : redact(v)]),
    );
  }
  return value;
}

// --debug: raw client frames and anything the translator could not read, one JSON object per line.
export class DebugDump {
  readonly path: string;
  private size = 0;
  private full = false;

  constructor(dir: string, private readonly maxBytes = DUMP_MAX_BYTES, now = new Date()) {
    this.path = join(dir, `lcu-${now.toISOString().replace(/[:.]/g, "-")}.jsonl`);
    mkdirSync(dirname(this.path), { recursive: true, mode: 0o700 });
  }

  private write(entry: object): void {
    if (this.full) return;
    const line = JSON.stringify({ t: new Date().toISOString(), ...entry }) + "\n";
    if (this.size + line.length > this.maxBytes) {
      this.full = true;
      appendFileSync(this.path, JSON.stringify({ t: new Date().toISOString(), kind: "dump-full" }) + "\n", { mode: 0o600 });
      return;
    }
    appendFileSync(this.path, line, { mode: 0o600 });
    this.size += line.length;
  }

  readonly hooks: SocketHooks = {
    onRawFrame: (raw) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        // cannot be redacted structurally, so only the shape is kept
        this.write({ kind: "frame-unreadable", length: raw.length });
        return;
      }
      this.write({ kind: "frame", frame: redact(parsed) });
    },
    onUnparseable: (raw, reason) => this.write({ kind: "unparseable", reason, length: raw.length, text: scrubString(raw.slice(0, 2000)) }),
  };
}
