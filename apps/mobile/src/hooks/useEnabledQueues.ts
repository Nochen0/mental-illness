import { useEffect, useState } from "react";
import { CREATABLE_QUEUES } from "@mental-illness/protocol";
import { session } from "../app/services";

const ALL = CREATABLE_QUEUES.map((q) => q.queueId);

// The creatable queue ids the client has enabled, asked for once when the component mounts. Null while waiting. If the
// agent cannot answer (offline, an older agent) every creatable mode is offered, and the client refuses a bad one.
export function useEnabledQueues(): readonly number[] | null {
  const [ids, setIds] = useState<readonly number[] | null>(null);
  useEffect(() => {
    let live = true;
    void session.command({ name: "listQueues" }).then((result) => {
      if (live) setIds(result.ok && result.data?.kind === "queues" ? result.data.queueIds : ALL);
    });
    return () => {
      live = false;
    };
  }, []);
  return ids;
}
