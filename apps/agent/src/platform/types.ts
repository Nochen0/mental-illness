// everything that differs between Windows and the Linux dev box sits behind this, so it can be faked in tests
export interface Platform {
  readTextFile(path: string): Promise<string | null>;
  leagueClientCommandLine(): Promise<string | null>;
}

export const DEFAULT_WINDOWS_LOCKFILE = "C:\\Riot Games\\League of Legends\\lockfile";
