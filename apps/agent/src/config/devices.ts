import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { PushToken } from "@mental-illness/protocol";
import { z } from "zod";
import type { Logger } from "../log";

const Push = z.object({ token: PushToken, matchFound: z.boolean(), gameStarted: z.boolean() });
export type Push = z.infer<typeof Push>;

const Device = z.object({
  deviceId: z.string().min(1),
  name: z.string(),
  tokenHash: z.string().length(64),
  createdAt: z.string(),
  push: Push.optional(),
});
type Device = z.infer<typeof Device>;

const DevicesFile = z.object({ version: z.literal(1), devices: z.array(Device) });

export type DeviceInfo = Omit<Device, "tokenHash" | "push">;

// tokens are 256 random bits, so a fast hash is enough: there is nothing to brute-force
const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");
const NO_DEVICE_HASH = hashToken("no such device");

export class DeviceStore {
  private devices: Device[] = [];
  private readonly revokeListeners = new Set<(deviceIds: string[]) => void>();
  private saving: Promise<void> = Promise.resolve();

  private constructor(
    private readonly path: string,
    private readonly logger: Logger,
  ) {}

  static async open(path: string, logger: Logger): Promise<DeviceStore> {
    const store = new DeviceStore(path, logger);
    let text: string;
    try {
      text = await readFile(path, "utf8");
    } catch {
      return store;
    }
    try {
      store.devices = DevicesFile.parse(JSON.parse(text)).devices;
    } catch (err) {
      // fail closed: nobody is trusted, and the unreadable file is kept for inspection
      const aside = `${path}.corrupt-${Date.now()}`;
      await rename(path, aside).catch(() => {});
      logger.error("devices file is unreadable, starting with no paired devices", { movedTo: aside, error: String(err) });
    }
    return store;
  }

  get count(): number {
    return this.devices.length;
  }

  list(): DeviceInfo[] {
    return this.devices.map(({ deviceId, name, createdAt }) => ({ deviceId, name, createdAt }));
  }

  // the raw token is returned once and never stored
  async add(name: string): Promise<{ deviceId: string; token: string }> {
    const token = randomBytes(32).toString("base64url");
    const device: Device = { deviceId: randomUUID(), name, tokenHash: hashToken(token), createdAt: new Date().toISOString() };
    this.devices = [...this.devices, device];
    await this.save();
    return { deviceId: device.deviceId, token };
  }

  // compares hashes in constant time, and does the same work for an unknown device id
  verify(deviceId: string, token: string): boolean {
    const device = this.devices.find((d) => d.deviceId === deviceId);
    const equal = timingSafeEqual(Buffer.from(hashToken(token)), Buffer.from(device?.tokenHash ?? NO_DEVICE_HASH));
    return device !== undefined && equal;
  }

  pushTargets(): (Push & { deviceId: string })[] {
    return this.devices.flatMap(({ deviceId, push }) => (push ? [{ deviceId, ...push }] : []));
  }

  async setPush(deviceId: string, push: Push | null): Promise<void> {
    const before = JSON.stringify(this.devices);
    this.devices = this.devices.map((d) => {
      if (d.deviceId === deviceId) return { ...d, push: push ?? undefined };
      // a phone that paired again keeps its token, and would be notified twice
      return push && d.push?.token === push.token ? { ...d, push: undefined } : d;
    });
    if (JSON.stringify(this.devices) !== before) await this.save();
  }

  onRevoked(listener: (deviceIds: string[]) => void): () => void {
    this.revokeListeners.add(listener);
    return () => this.revokeListeners.delete(listener);
  }

  async revoke(deviceId: string): Promise<boolean> {
    if (!this.devices.some((d) => d.deviceId === deviceId)) return false;
    this.devices = this.devices.filter((d) => d.deviceId !== deviceId);
    await this.save();
    this.notifyRevoked([deviceId]);
    return true;
  }

  async revokeAll(): Promise<number> {
    const ids = this.devices.map((d) => d.deviceId);
    this.devices = [];
    await this.save();
    if (ids.length > 0) this.notifyRevoked(ids);
    return ids.length;
  }

  private notifyRevoked(ids: string[]): void {
    for (const listener of this.revokeListeners) listener(ids);
  }

  // written to a temp file and renamed, so a crash never leaves a half-written device list
  private save(): Promise<void> {
    // one at a time: concurrent writes would share the temp file
    const next = this.saving.then(() => this.write());
    this.saving = next.catch(() => {});
    return next;
  }

  private async write(): Promise<void> {
    await mkdir(dirname(this.path), { recursive: true, mode: 0o700 });
    const tmp = `${this.path}.tmp`;
    await writeFile(tmp, JSON.stringify({ version: 1, devices: this.devices }, null, 2), { mode: 0o600 });
    await rename(tmp, this.path);
  }
}
