import { describe, expect, test } from "bun:test";
import { parseNotes } from "@mental-illness/protocol";
import { isNewer, parseRelease } from "../src/update/release";

describe("versions", () => {
  test("compares number by number", () => {
    expect(isNewer("0.1.10", "0.1.9")).toBe(true);
    expect(isNewer("0.2", "0.1.9")).toBe(true);
    expect(isNewer("0.1.4", "0.1.4")).toBe(false);
    expect(isNewer("0.1.3", "0.1.4")).toBe(false);
  });
});

describe("GitHub release", () => {
  const apk = { name: "Mental.Illness-0.1.5.apk", size: 10, browser_download_url: "https://example.test/a.apk" };
  test("takes the APK among the assets", () => {
    const json = { tag_name: "0.1.5", body: "- One", assets: [{ name: "latest.json" }, apk] };
    expect(parseRelease(json)).toEqual({ version: "0.1.5", notes: "- One", size: 10, url: apk.browser_download_url });
  });
  test("ignores a release without an APK or a plain version tag", () => {
    expect(parseRelease({ tag_name: "0.1.5", assets: [] })).toBeNull();
    expect(parseRelease({ tag_name: "nightly", assets: [apk] })).toBeNull();
    expect(parseRelease(null)).toBeNull();
  });
});

describe("release notes", () => {
  test("splits headings, bullets and plain lines", () => {
    expect(parseNotes("### Lobby\r\n\r\n- Leave it\r\nInstall both.\r\n")).toEqual([
      { kind: "heading", text: "Lobby" },
      { kind: "bullet", text: "Leave it" },
      { kind: "text", text: "Install both." },
    ]);
  });
});
