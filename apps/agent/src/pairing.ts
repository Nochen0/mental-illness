import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const PAIRING_WINDOW_MS = 5 * 60 * 1000;
export const MAX_BAD_ATTEMPTS = 5;

const digest = (value: string) => createHash("sha256").update(value).digest();

export type PairingStatus = { open: boolean; expiresAt: number | null };

// One pairing window at a time. Its secret works once; five wrong guesses or the clock close it.
export class PairingManager {
  private secretDigest: Buffer | null = null;
  private expiresAt = 0;
  private badAttempts = 0;
  private readonly listeners = new Set<(status: PairingStatus) => void>();

  constructor(
    private readonly now: () => number = Date.now,
    private readonly windowMs: number = PAIRING_WINDOW_MS,
    private readonly maxBadAttempts: number = MAX_BAD_ATTEMPTS,
  ) {}

  open(): { secret: string; expiresAt: number } {
    const secret = randomBytes(16).toString("base64url");
    this.secretDigest = digest(secret);
    this.expiresAt = this.now() + this.windowMs;
    this.badAttempts = 0;
    this.emit();
    return { secret, expiresAt: this.expiresAt };
  }

  close(): void {
    if (this.secretDigest === null) return;
    this.secretDigest = null;
    this.emit();
  }

  get status(): PairingStatus {
    this.expireIfDue();
    return { open: this.secretDigest !== null, expiresAt: this.secretDigest === null ? null : this.expiresAt };
  }

  // true consumes the window; a wrong or late secret never says which of the two it was
  attempt(secret: string): boolean {
    this.expireIfDue();
    if (this.secretDigest === null) return false;
    if (timingSafeEqual(digest(secret), this.secretDigest)) {
      this.close();
      return true;
    }
    this.badAttempts += 1;
    if (this.badAttempts >= this.maxBadAttempts) this.close();
    return false;
  }

  onChange(listener: (status: PairingStatus) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private expireIfDue(): void {
    if (this.secretDigest !== null && this.now() >= this.expiresAt) this.close();
  }

  private emit(): void {
    const status = { open: this.secretDigest !== null, expiresAt: this.secretDigest === null ? null : this.expiresAt };
    for (const listener of this.listeners) listener(status);
  }
}
