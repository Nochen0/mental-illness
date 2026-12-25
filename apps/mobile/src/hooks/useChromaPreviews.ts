import { Image } from "expo-image";
import { useCallback, useEffect, useState } from "react";
import { championAssetsUrl, parseChromaPreviews } from "../champions/chromas";

export type ChromaPreview = { status: "loading" } | { status: "ready"; uri: string } | { status: "failed" };

const LOADING: ChromaPreview = { status: "loading" };
const FAILED: ChromaPreview = { status: "failed" };
const byChampion = new Map<number, Promise<Record<number, string>>>();

function championPreviews(championId: number) {
  let request = byChampion.get(championId);
  if (!request) {
    request = fetch(championAssetsUrl(championId)).then(async (res) => {
      if (!res.ok) throw new Error(`champion assets: ${res.status}`);
      return parseChromaPreviews(await res.json());
    });
    byChampion.set(championId, request);
    // a failed request must not stick
    request.catch(() => byChampion.delete(championId));
  }
  return request;
}

// Downloads the model of every given chroma at once, so switching between them is instant.
export function useChromaPreviews(championId: number, ids: readonly number[]) {
  const [results, setResults] = useState<Readonly<Record<number, ChromaPreview>>>({});
  const [attempt, setAttempt] = useState(0);
  // the list is rebuilt on every render, its contents rarely change
  const key = ids.join(",");

  useEffect(() => {
    let alive = true;
    const settle = (id: number, preview: ChromaPreview) => {
      if (alive) setResults((prev) => ({ ...prev, [id]: preview }));
    };
    const wanted = key.split(",").map(Number);
    championPreviews(championId).then(
      (uris) => {
        for (const id of wanted) {
          const uri = uris[id];
          if (!uri) settle(id, FAILED);
          else void Image.prefetch(uri).then((ok) => settle(id, ok ? { status: "ready", uri } : FAILED), () => settle(id, FAILED));
        }
      },
      () => wanted.forEach((id) => settle(id, FAILED)),
    );
    return () => {
      alive = false;
    };
  }, [championId, key, attempt]);

  const retry = useCallback(() => {
    setResults((prev) => Object.fromEntries(Object.entries(prev).filter(([, p]) => p.status !== "failed")));
    setAttempt((n) => n + 1);
  }, []);

  const preview = (id: number) => results[id] ?? LOADING;
  return { preview, retry };
}
