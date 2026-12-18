import { describe, expect, test } from "bun:test";
import { discoverCredentials, parseCommandLine, parseLockfile } from "../src/lcu/credentials";
import { parseFrame } from "../src/lcu/socket";
import type { Platform } from "../src/platform/types";

describe("parseLockfile", () => {
  test("reads name:pid:port:password:protocol", () => {
    expect(parseLockfile("LeagueClient:1234:54321:s3cret:https")).toEqual({ port: 54321, password: "s3cret", source: "lockfile" });
  });

  test("tolerates a trailing newline and a colon inside the password", () => {
    expect(parseLockfile("LeagueClient:1:2000:ab:cd:https\r\n")).toMatchObject({ port: 2000, password: "ab:cd" });
  });

  test.each(["", "LeagueClient:1:2000:https", "LeagueClient:1:abc:pw:https", "LeagueClient:1:0:pw:https", "LeagueClient:1:2000::https", "LeagueClient:1:2000:pw:http"])(
    "rejects %p",
    (text) => {
      expect(parseLockfile(text)).toBeNull();
    },
  );
});

describe("parseCommandLine", () => {
  const cmd = '"C:\\Riot Games\\League of Legends\\LeagueClientUx.exe" --riotclient-app-port=1 --app-port=60123 --remoting-auth-token=abc_DEF-123 --foo';

  test("reads the app port and auth token", () => {
    expect(parseCommandLine(cmd)).toEqual({ port: 60123, password: "abc_DEF-123", source: "commandLine" });
  });

  test("does not mistake the riotclient port for the app port", () => {
    expect(parseCommandLine("--riotclient-app-port=1 --remoting-auth-token=x")).toBeNull();
  });

  test("needs both values", () => {
    expect(parseCommandLine("--app-port=60123")).toBeNull();
    expect(parseCommandLine("")).toBeNull();
  });
});

const fakePlatform = (files: Record<string, string>, commandLine: string | null): Platform => ({
  readTextFile: async (path) => files[path] ?? null,
  leagueClientCommandLine: async () => commandLine,
});

describe("discoverCredentials", () => {
  const good = "LeagueClient:1:1111:from-lockfile:https";
  const cmd = "--app-port=2222 --remoting-auth-token=from-cmd";

  test("prefers the lockfile", async () => {
    expect(await discoverCredentials(fakePlatform({ lock: good }, cmd), "lock")).toMatchObject({ port: 1111, source: "lockfile" });
  });

  test("falls back to the command line when the lockfile is missing or unreadable", async () => {
    expect(await discoverCredentials(fakePlatform({}, cmd), "lock")).toMatchObject({ port: 2222, source: "commandLine" });
    expect(await discoverCredentials(fakePlatform({ lock: "garbage" }, cmd), "lock")).toMatchObject({ source: "commandLine" });
  });

  test("returns null when the client is not running", async () => {
    expect(await discoverCredentials(fakePlatform({}, null), "lock")).toBeNull();
  });
});

describe("parseFrame", () => {
  test("reads an OnJsonApiEvent frame", () => {
    const raw = JSON.stringify([8, "OnJsonApiEvent", { data: "Lobby", eventType: "Update", uri: "/lol-gameflow/v1/gameflow-phase" }]);
    expect(parseFrame(raw)).toEqual({ ok: true, event: { uri: "/lol-gameflow/v1/gameflow-phase", eventType: "Update", data: "Lobby" } });
  });

  test("keeps frames without data", () => {
    const raw = JSON.stringify([8, "OnJsonApiEvent", { eventType: "Delete", uri: "/x" }]);
    expect(parseFrame(raw)).toMatchObject({ ok: true, event: { uri: "/x", eventType: "Delete" } });
  });

  test("ignores the empty frame the client sends on open and other opcodes", () => {
    expect(parseFrame("")).toEqual({ ok: "ignored" });
    expect(parseFrame(JSON.stringify([0, "x"]))).toEqual({ ok: "ignored" });
  });

  test("reports junk and malformed event frames", () => {
    expect(parseFrame("not json")).toMatchObject({ ok: false });
    expect(parseFrame(JSON.stringify([8, "OnJsonApiEvent", { uri: 5 }]))).toMatchObject({ ok: false });
  });
});
