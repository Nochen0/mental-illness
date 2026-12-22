import { join } from "node:path";

const TLS_DIR = join(import.meta.dir, "tls");

export type MockGameStage = "loading" | "running";

// Stands in for the game's Live Client Data API: 404 while loading, the event list once the match runs.
export function startMockGame({ port = 0, stage = "loading" as MockGameStage } = {}) {
  let current = stage;
  let requests = 0;
  const server = Bun.serve({
    port,
    hostname: "127.0.0.1",
    tls: { cert: Bun.file(join(TLS_DIR, "cert.pem")), key: Bun.file(join(TLS_DIR, "key.pem")) },
    fetch: (req) => {
      requests += 1;
      if (current === "loading" || !req.url.endsWith("/liveclientdata/eventdata")) return new Response(null, { status: 404 });
      return Response.json({ Events: [{ EventID: 0, EventName: "GameStart", EventTime: 0.02 }] });
    },
  });
  return {
    port: server.port ?? 0,
    get requests() {
      return requests;
    },
    setStage(next: MockGameStage) {
      current = next;
    },
    stop: () => server.stop(true),
  };
}
