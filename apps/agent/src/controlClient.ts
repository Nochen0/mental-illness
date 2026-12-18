import { readFile } from "node:fs/promises";
import { controlTokenPath } from "./config/controlToken";

export class AgentNotRunningError extends Error {
  constructor() {
    super("the agent isn't running (start it with `run`)");
  }
}

export type ControlClient = {
  get<T>(path: string): Promise<T>;
  post<T>(path: string): Promise<T>;
};

// Talks to the running agent's control API. A missing token file or a refused connection both mean "not running".
export function controlClient(configDir: string, port: number): ControlClient {
  async function call<T>(method: string, path: string): Promise<T> {
    let token: string;
    try {
      token = (await readFile(controlTokenPath(configDir), "utf8")).trim();
    } catch {
      throw new AgentNotRunningError();
    }
    let res: Response;
    try {
      res = await fetch(`http://127.0.0.1:${port}${path}`, { method, headers: { authorization: `Bearer ${token}` } });
    } catch {
      throw new AgentNotRunningError();
    }
    if (res.status === 401) throw new Error(`port ${port} answered but rejected the control token; is another program using it?`);
    if (!res.ok) throw new Error(`the agent answered ${res.status} for ${method} ${path}`);
    return (await res.json()) as T;
  }
  return { get: (p) => call("GET", p), post: (p) => call("POST", p) };
}
