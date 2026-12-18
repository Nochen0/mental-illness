import path from "node:path";

export const RUN_KEY = "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run";
export const RUN_VALUE = "lol-remote";

export type CommandRunner = (args: string[]) => Promise<{ code: number; stdout: string; stderr: string }>;

export const bunRunner: CommandRunner = async (args) => {
  const proc = Bun.spawn(args, { stdout: "pipe", stderr: "pipe" });
  const [stdout, stderr, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { code, stdout, stderr };
};

// what Windows runs at login; quoted because the path may contain spaces
export const launchCommand = (exePath: string): string => `"${exePath}" run`;

export const addArgs = (exePath: string): string[] => ["reg", "add", RUN_KEY, "/v", RUN_VALUE, "/t", "REG_SZ", "/d", launchCommand(exePath), "/f"];
export const deleteArgs = (): string[] => ["reg", "delete", RUN_KEY, "/v", RUN_VALUE, "/f"];
export const queryArgs = (): string[] => ["reg", "query", RUN_KEY, "/v", RUN_VALUE];

// `bun src/main.ts` would register the bun binary, which is never what anyone wants
export const isCompiledExe = (exePath: string): boolean => !/^bun(\.exe)?$/i.test(path.win32.basename(exePath).replace(/\//g, "\\"));

export const displayCommand = (args: string[]): string => args.map((a) => (/[\s"]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a)).join(" ");
