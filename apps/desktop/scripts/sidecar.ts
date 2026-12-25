// compiles the agent into src-tauri/binaries under the name Tauri expects for the target being built
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { $ } from "bun";

const triple = process.env.TAURI_ENV_TARGET_TRIPLE || (await $`rustc --print host-tuple`.text()).trim();
const windows = triple.includes("windows");
const root = join(import.meta.dir, "..");
const outfile = join(root, "src-tauri", "binaries", `agent-${triple}${windows ? ".exe" : ""}`);

mkdirSync(join(root, "src-tauri", "binaries"), { recursive: true });
const result = await Bun.build({
  entrypoints: [join(root, "..", "agent", "src", "main.ts")],
  compile: windows ? { target: "bun-windows-x64", outfile } : { outfile },
});
if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}
console.log(`built ${outfile}`);
