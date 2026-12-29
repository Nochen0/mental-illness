import { useEffect, useState } from "react";
import type { Friend } from "@mental-illness/protocol";
import { session } from "../app/services";
import { invitableFriends } from "../lobby/party";

type Friends = { kind: "loading" } | { kind: "failed" } | { kind: "loaded"; friends: Friend[] };

// Asked for when the component mounts and on every retry; it does not follow friends coming online.
export function useFriends(): { state: Friends; retry: () => void } {
  const [state, setState] = useState<Friends>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void session.command({ name: "listFriends" }).then((result) => {
      if (live) setState(result.ok && result.data?.kind === "friends" ? { kind: "loaded", friends: invitableFriends(result.data.friends) } : { kind: "failed" });
    });
    return () => {
      live = false;
    };
  }, [attempt]);
  const retry = () => {
    setState({ kind: "loading" });
    setAttempt((n) => n + 1);
  };
  return { state, retry };
}
