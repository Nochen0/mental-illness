import type { Credentials } from "./credentials";

export class LcuUnavailableError extends Error {
  constructor(cause: unknown) {
    super(`LCU unreachable: ${cause instanceof Error ? cause.message : String(cause)}`);
  }
}

export class LcuAuthError extends Error {
  constructor() {
    super("LCU rejected the credentials (401)");
  }
}

export class LcuHttpError extends Error {
  constructor(
    readonly method: string,
    readonly path: string,
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`${method} ${path} -> ${status}`);
  }
}

export type LcuResponse = { status: number; body: unknown };

export const LOOPBACK = "127.0.0.1";

// certificate verification is skipped, which is only safe because the host is fixed to loopback
type LoopbackInit = RequestInit & { tls: { rejectUnauthorized: false } };

export class LcuHttp {
  constructor(
    private readonly creds: Credentials,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async request(method: string, path: string, body?: unknown): Promise<LcuResponse> {
    const init: LoopbackInit = {
      method,
      headers: {
        Authorization: "Basic " + Buffer.from(`riot:${this.creds.password}`).toString("base64"),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
      tls: { rejectUnauthorized: false },
    };
    let res: Response;
    try {
      res = await this.fetchFn(`https://${LOOPBACK}:${this.creds.port}${path}`, init);
    } catch (err) {
      throw new LcuUnavailableError(err);
    }
    if (res.status === 401) throw new LcuAuthError();
    const text = await res.text();
    let parsed: unknown = undefined;
    if (text !== "") {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }
    }
    return { status: res.status, body: parsed };
  }
}
