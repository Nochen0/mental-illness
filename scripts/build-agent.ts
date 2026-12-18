// bun run build:agent -> dist/agent.exe (Windows x64, single file, Bun runtime embedded)
import { mkdirSync } from "node:fs";

mkdirSync("dist", { recursive: true });
const result = await Bun.build({
  entrypoints: ["apps/agent/src/main.ts"],
  compile: { target: "bun-windows-x64", outfile: "dist/agent.exe" },
});
if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}
console.log("built dist/agent.exe");
