import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createAgent, type Agent } from "../src/agent";
import { defaultSettings } from "../src/config/settings";
import { silentLogger } from "../src/log";
import { realPlatform } from "../src/platform/real";
import { MockLcu, type MockOptions } from "../mock/server";
import { pairPhone, PhoneClient } from "../mock/phoneClient";
import { untilState } from "./harness";

export async function startAgentHarness(opts: { mock?: MockOptions; authTimeoutMs?: number; settings?: object; connect?: boolean; pushUrl?: string } = {}) {
  const dir = await mkdtemp(join(tmpdir(), "mi-e2e-"));
  const lockfilePath = join(dir, "lockfile");
  const mock = new MockLcu(opts.mock);
  await mock.start();
  await mock.writeLockfile(lockfilePath);
  const agent: Agent = await createAgent({
    platform: realPlatform,
    configDir: join(dir, "config"),
    settings: { ...defaultSettings(), phonePort: 0, controlPort: 0, lockfilePath, ...opts.settings },
    logger: silentLogger,
    retryMs: 20,
    authTimeoutMs: opts.authTimeoutMs,
    pushUrl: opts.pushUrl,
  });
  if (opts.connect ?? true) await untilState(agent.store, (s) => s.lcu === "connected");
  const wsUrl = `ws://127.0.0.1:${agent.phonePort}`;
  const control = (path: string, init: RequestInit & { token?: string | null } = {}) => {
    const { token = agent.controlToken, ...rest } = init;
    const headers = new Headers(rest.headers);
    if (token) headers.set("authorization", `Bearer ${token}`);
    return fetch(`http://127.0.0.1:${agent.controlPort}${path}`, { ...rest, headers });
  };
  const phones: PhoneClient[] = [];
  return {
    dir, mock, agent, wsUrl, control,
    async pairedPhone(name = "phone") {
      const { secret } = agent.openPairing().payload;
      const creds = await pairPhone(wsUrl, secret, name);
      if (!creds) throw new Error("pairing failed");
      const phone = new PhoneClient(wsUrl, creds);
      phones.push(phone);
      await phone.connect();
      await phone.until(() => phone.seq >= 0);
      return { phone, creds };
    },
    async close() {
      for (const p of phones) p.close();
      await agent.stop();
      mock.stop();
      await rm(dir, { recursive: true, force: true });
    },
  };
}
