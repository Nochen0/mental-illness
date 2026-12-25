import type { Skin } from "@mental-illness/protocol";
import { chromaLabel } from "./skins";

const GAME_DATA = "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default";

export const RIFT_GROUND_URL = `${GAME_DATA}/content/src/leagueclient/gamemodeassets/classic_sru/img/champ-select-flyout-background.jpg`;

export const championAssetsUrl = (championId: number) => `${GAME_DATA}/v1/champions/${championId}.json`;

export type ChromaChoice = { id: number; label: string; colors: readonly string[] };

// The skin without a chroma, then the chromas I own. Empty when there is nothing to switch between.
export function chromaChoices(skin: Skin): ChromaChoice[] {
  const owned = skin.chromas.flatMap((c, i) => (c.unlocked ? [{ id: c.id, label: chromaLabel(c.name, skin.name) || `Chroma ${i + 1}`, colors: c.colors }] : []));
  if (owned.length === 0) return [];
  return skin.unlocked ? [{ id: skin.id, label: "Default", colors: [] }, ...owned] : owned;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

// Model render of every skin and chroma, by id. The mirror serves the client's asset paths lowercased.
export function parseChromaPreviews(json: unknown): Record<number, string> {
  const previews: Record<number, string> = {};
  const add = (entry: unknown) => {
    if (!isRecord(entry) || typeof entry.id !== "number" || typeof entry.chromaPath !== "string") return;
    previews[entry.id] = GAME_DATA + entry.chromaPath.replace("/lol-game-data/assets", "").toLowerCase();
  };
  for (const skin of list(isRecord(json) ? json.skins : null)) {
    add(skin);
    if (isRecord(skin)) list(skin.chromas).forEach(add);
  }
  return previews;
}
