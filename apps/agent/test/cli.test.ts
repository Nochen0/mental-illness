import { afterEach, describe, expect, test } from "bun:test";
import { appendFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PortInUseError, createAgent } from "../src/agent";
import { addArgs, deleteArgs, isCompiledExe, launchCommand, type CommandRunner } from "../src/autostart";
import { parseArgs, runCli, type CliEnv, type Parsed } from "../src/cli";
import { defaultSettings } from "../src/config/settings";
import { DebugDump, redact } from "../src/debugDump";
import { FileLogger } from "../src/fileLogger";
import { silentLogger } from "../src/log";
import { realPlatform } from "../src/platform/real";
import { startAgentHarness } from "./agentHarness";

const tmp = () => mkdtempSync(join(tmpdir(), "mi-cli-"));

describe("argument parsing", () => {
  test("defaults to run", () => {
    expect(parseArgs([])).toEqual({ command: "run", debug: false, exitWithParent: false });
    expect(parseArgs(["run", "--debug"])).toEqual({ command: "run", debug: true, exitWithParent: false });
  });
  test("commands and flags", () => {
    expect(parseArgs(["pair"])).toEqual({ command: "pair", yes: false });
    expect(parseArgs(["reset", "--yes"])).toEqual({ command: "reset", yes: true });
    expect(parseArgs(["autostart", "enable"])).toEqual({ command: "autostart", action: "enable", yes: false });
    expect(parseArgs(["--help"])).toEqual({ command: "help" });
  });
  test("mistakes are errors, not silently ignored", () => {
    expect(parseArgs(["frobnicate"]).command).toBe("error");
    expect(parseArgs(["autostart"]).command).toBe("error");
    expect(parseArgs(["pair", "--nope"]).command).toBe("error");
    // the old names are gone
    expect(parseArgs(["install"]).command).toBe("error");
  });
});

describe("file logger", () => {
  test("rotates at the cap and keeps two files", () => {
    const dir = tmp();
    const path = join(dir, "agent.log");
    const log = new FileLogger(path, 200);
    for (let i = 0; i < 20; i++) log.info(`line ${i} ${"x".repeat(20)}`);
    expect(existsSync(`${path}.1`)).toBe(true);
    expect(readdirSync(dir).sort()).toEqual(["agent.log", "agent.log.1"]);
    expect(statSync(path).size).toBeLessThanOrEqual(200);
    expect(readFileSync(path, "utf8")).toContain("line 19");
  });
  test("respects the level and appends to an existing file", () => {
    const path = join(tmp(), "agent.log");
    appendFileSync(path, "old\n");
    const log = new FileLogger(path);
    log.debug("hidden");
    log.warn("shown", { a: 1 });
    const text = readFileSync(path, "utf8");
    expect(text).toContain("old");
    expect(text).not.toContain("hidden");
    expect(text).toContain('shown {"a":1}');
  });
});

describe("debug dump", () => {
  test("redacts credential-shaped data", () => {
    const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghijk";
    const out = JSON.stringify(
      redact({ data: { jwt, multiUserChatPassword: "pw", note: `has ${jwt} inside`, id: "123e4567-e89b-12d3-a456-426614174000", spectatorKey: "k", championId: 5 } }),
    );
    for (const secret of [jwt, '"pw"', "123e4567", '"k"']) expect(out).not.toContain(secret);
    expect(out).toContain('"championId":5');
  });
  test("writes frames, notes unreadable ones, and stops at the cap", () => {
    const dump = new DebugDump(tmp(), 400);
    dump.hooks.onRawFrame?.(JSON.stringify([8, "OnJsonApiEvent", { uri: "/x", data: { token: "t0p" } }]));
    dump.hooks.onRawFrame?.("{ not json t0p");
    dump.hooks.onUnparseable?.("bad frame", "why");
    for (let i = 0; i < 20; i++) dump.hooks.onRawFrame?.(JSON.stringify({ i }));
    const text = readFileSync(dump.path, "utf8");
    expect(text).not.toContain("t0p");
    expect(text).toContain("frame-unreadable");
    expect(text).toContain("dump-full");
    expect(statSync(dump.path).size).toBeLessThan(700);
    expect(statSync(dump.path).mode & 0o777).toBe(0o600);
  });
});

describe("autostart commands", () => {
  test("registry command is exact and quoted", () => {
    const exe = "C:\\Program Files\\lol-remote\\agent.exe";
    expect(launchCommand(exe)).toBe(`"${exe}" run`);
    expect(addArgs(exe)).toEqual(["reg", "add", "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run", "/v", "lol-remote", "/t", "REG_SZ", "/d", `"${exe}" run`, "/f"]);
    expect(deleteArgs().slice(0, 2)).toEqual(["reg", "delete"]);
  });
  test("bun itself is not a compiled agent", () => {
    expect(isCompiledExe("C:\\Users\\a\\.bun\\bin\\bun.exe")).toBe(false);
    expect(isCompiledExe("/usr/bin/bun")).toBe(false);
    expect(isCompiledExe("C:\\x\\agent.exe")).toBe(true);
  });
});

function makeEnv(over: Partial<CliEnv> & { answer?: boolean } = {}) {
  const out: string[] = [];
  const err: string[] = [];
  const ran: string[][] = [];
  const questions: string[] = [];
  const runCommand: CommandRunner = async (args) => {
    ran.push(args);
    return { code: 0, stdout: "", stderr: "" };
  };
  const env: CliEnv = {
    configDir: tmp(),
    settings: defaultSettings(),
    out: (l) => out.push(l),
    err: (l) => err.push(l),
    confirm: async (q) => (questions.push(q), over.answer ?? true),
    platform: "win32",
    exePath: "C:\\x\\agent.exe",
    runCommand,
    ...over,
  };
  return { env, out, err, ran, questions };
}
const run = (argv: string[], env: CliEnv) => runCli(parseArgs(argv) as Exclude<Parsed, { command: "run" }>, env);

describe("autostart via the CLI", () => {
  test("shows the exact command and asks before touching the registry", async () => {
    const t = makeEnv({ answer: false });
    expect(await run(["autostart", "enable"], t.env)).toBe(1);
    expect(t.ran).toEqual([]);
    expect(t.out.join("\n")).toContain("reg add");
    expect(t.questions.length).toBe(1);
  });
  test("runs reg after consent, or with --yes without asking", async () => {
    const t = makeEnv();
    expect(await run(["autostart", "enable"], t.env)).toBe(0);
    expect(t.ran).toEqual([addArgs("C:\\x\\agent.exe")]);
    const u = makeEnv();
    expect(await run(["autostart", "disable", "--yes"], u.env)).toBe(0);
    expect(u.ran).toEqual([deleteArgs()]);
    expect(u.questions).toEqual([]);
  });
  test("refuses off Windows and when not the compiled exe", async () => {
    const linux = makeEnv({ platform: "linux" });
    expect(await run(["autostart", "enable", "--yes"], linux.env)).toBe(1);
    expect(linux.ran).toEqual([]);
    const dev = makeEnv({ exePath: "C:\\bun.exe" });
    expect(await run(["autostart", "enable", "--yes"], dev.env)).toBe(1);
    expect(dev.ran).toEqual([]);
  });
});

let h: Awaited<ReturnType<typeof startAgentHarness>>;
afterEach(async () => h?.close());

describe("pair, status and reset against a running agent", () => {
  const envFor = () => makeEnv({ configDir: join(h.dir, "config"), settings: { ...defaultSettings(), controlPort: h.agent.controlPort } });

  test("not running: says so and exits 1", async () => {
    const t = makeEnv();
    expect(await run(["status"], t.env)).toBe(1);
    expect(t.err.join("")).toContain("isn't running");
  });
  test("status", async () => {
    h = await startAgentHarness();
    const t = envFor();
    expect(await run(["status"], t.env)).toBe(0);
    expect(t.out.join("\n")).toContain("League client: connected");
  });
  test("pair opens a fresh window whose secret pairs a phone", async () => {
    h = await startAgentHarness();
    const t = envFor();
    expect(await run(["pair"], t.env)).toBe(0);
    expect(t.out.join("\n")).toContain("Address: ws://");
    expect(h.agent.pairing.status.open).toBe(true);
  });
  test("reset asks, then revokes everyone; declining changes nothing", async () => {
    h = await startAgentHarness();
    await h.pairedPhone();
    const no = envFor();
    no.env.confirm = async () => false;
    expect(await run(["reset"], no.env)).toBe(1);
    expect(h.agent.devices.count).toBe(1);
    const yes = envFor();
    expect(await run(["reset"], yes.env)).toBe(0);
    expect(h.agent.devices.count).toBe(0);
  });
});

describe("single instance", () => {
  test("a second agent on the same control port is refused and leaves the first working", async () => {
    h = await startAgentHarness();
    const second = createAgent({
      platform: realPlatform,
      configDir: join(h.dir, "config2"),
      settings: { ...defaultSettings(), phonePort: 0, controlPort: h.agent.controlPort, lockfilePath: join(h.dir, "lockfile") },
      logger: silentLogger,
    });
    await expect(second).rejects.toBeInstanceOf(PortInUseError);
    expect((await h.control("/status")).status).toBe(200);
  });
});
