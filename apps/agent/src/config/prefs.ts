import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { initialPcPrefsState, PcPrefs, PcPrefsState } from "@mental-illness/protocol";
import { z } from "zod";
import type { Logger } from "../log";

const PrefsFile = z.object({ version: z.literal(1), rev: z.number().int().nonnegative(), values: PcPrefs });

export type SetPrefsResult = { ok: true; prefs: PcPrefsState } | { ok: false; error: "staleRev" | "invalid"; prefs: PcPrefsState };

// The PC's settings, edited from any paired phone. Kept apart from config.json, which is the user's hand-edited file.
export class PrefsStore {
  private state: PcPrefsState = initialPcPrefsState();
  private readonly listeners = new Set<(prefs: PcPrefsState) => void>();
  private writes: Promise<unknown> = Promise.resolve();

  private constructor(
    private readonly path: string,
    private readonly logger: Logger,
  ) {}

  static async open(path: string, logger: Logger): Promise<PrefsStore> {
    const store = new PrefsStore(path, logger);
    let text: string;
    try {
      text = await readFile(path, "utf8");
    } catch {
      return store;
    }
    try {
      const file = PrefsFile.parse(JSON.parse(text));
      store.state = { rev: file.rev, values: file.values };
    } catch (err) {
      // fail safe: defaults mean auto-accept is off
      const aside = `${path}.corrupt-${Date.now()}`;
      await rename(path, aside).catch(() => {});
      logger.error("prefs file is unreadable, using defaults", { movedTo: aside, error: String(err) });
    }
    return store;
  }

  get current(): PcPrefsState {
    return this.state;
  }

  onChange(listener: (prefs: PcPrefsState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  set(baseRev: number, values: unknown): Promise<SetPrefsResult> {
    return this.serial(async () => {
      if (baseRev !== this.state.rev) return { ok: false, error: "staleRev", prefs: this.state };
      const parsed = PcPrefs.safeParse(values);
      if (!parsed.success) return { ok: false, error: "invalid", prefs: this.state };
      const { autoAccept } = parsed.data;
      if (autoAccept.mode === "delayed" && !autoAccept.delayedAcknowledged) return { ok: false, error: "invalid", prefs: this.state };
      await this.commit({ rev: this.state.rev + 1, values: parsed.data });
      this.logger.info("prefs changed", { rev: this.state.rev, values: this.state.values });
      return { ok: true, prefs: this.state };
    });
  }

  // no phone is left to see or change them, so nothing should keep acting on its behalf
  reset(): Promise<void> {
    return this.serial(() => this.commit({ rev: this.state.rev + 1, values: initialPcPrefsState().values }));
  }

  private serial<T>(work: () => Promise<T>): Promise<T> {
    const result = this.writes.then(work);
    this.writes = result.catch(() => {});
    return result;
  }

  private async commit(next: PcPrefsState): Promise<void> {
    await mkdir(dirname(this.path), { recursive: true, mode: 0o700 });
    const tmp = `${this.path}.tmp`;
    await writeFile(tmp, JSON.stringify({ version: 1, ...next }, null, 2), { mode: 0o600 });
    await rename(tmp, this.path);
    this.state = next;
    for (const listener of this.listeners) listener(next);
  }
}
