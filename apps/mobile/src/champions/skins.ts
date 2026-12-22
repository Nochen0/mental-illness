import type { Skin } from "@mental-illness/protocol";

// Data Dragon's skin number: the client's ids are championId * 1000 + n
export const skinNumber = (skinId: number) => skinId % 1000;

// usable skins come first, so swiping reaches them without passing the locked ones
export const ownedFirst = (skins: readonly Skin[]) => [...skins.filter((s) => s.unlocked), ...skins.filter((s) => !s.unlocked)];

// a chroma belongs to the page of its skin; the default skin when the id is unknown
export const skinIndexOf = (skins: readonly Skin[], skinId: number) =>
  Math.max(0, skins.findIndex((s) => s.id === skinId || s.chromas.some((c) => c.id === skinId)));

// "Nemesis Jax Sand Cream" or "Arcade Ahri (Ruby)" under its skin reads as "Sand Cream" or "Ruby"
export const chromaLabel = (chromaName: string, skinName: string) =>
  (chromaName.startsWith(skinName) ? chromaName.slice(skinName.length) : chromaName).trim().replace(/^\((.*)\)$/, "$1");
