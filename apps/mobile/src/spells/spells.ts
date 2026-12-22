// The nine summoner spells of Summoner's Rift draft, with Data Dragon's image names. Spell ids do not change between patches,
// so the list is kept here and only the icon URL needs the current game version.
export type Spell = { id: number; name: string; image: string };

export const SPELLS: readonly Spell[] = [
  { id: 4, name: "Flash", image: "SummonerFlash" },
  { id: 14, name: "Ignite", image: "SummonerDot" },
  { id: 7, name: "Heal", image: "SummonerHeal" },
  { id: 21, name: "Barrier", image: "SummonerBarrier" },
  { id: 1, name: "Cleanse", image: "SummonerBoost" },
  { id: 3, name: "Exhaust", image: "SummonerExhaust" },
  { id: 6, name: "Ghost", image: "SummonerHaste" },
  { id: 11, name: "Smite", image: "SummonerSmite" },
  { id: 12, name: "Teleport", image: "SummonerTeleport" },
];

export const SMITE_ID = 11;

// The client requires the jungler to keep Smite, so the slot that holds it cannot be changed. Moving Smite to the other slot
// (a swap) is still fine. Whether the client also keeps other roles off Smite is not known.
export function lockedSlot(slots: SpellPair, position: string): 0 | 1 | null {
  if (position !== "jungle") return null;
  if (slots[0] === SMITE_ID) return 0;
  if (slots[1] === SMITE_ID) return 1;
  return null;
}

// Smite is jungle-only. With no assigned role (blind pick, ARAM-like modes) nothing is known, so nothing is blocked.
export const canPick = (spellId: number, position: string): boolean => spellId !== SMITE_ID || position === "" || position === "jungle";

export const spellById = (id: number): Spell | undefined => SPELLS.find((s) => s.id === id);

export const spellIconUrl = (version: string, spell: Spell, saved?: Readonly<Record<string, string>>): string =>
  saved?.[`${spell.image}.png`] ?? `https://ddragon.leagueoflegends.com/cdn/${version}/img/spell/${spell.image}.png`;

export type SpellPair = readonly [number, number];

// Putting a spell in a slot: if the other slot already has it, the two swap. The client needs both ids, so an unknown (0)
// other slot is filled with the first spell that differs.
export function chooseSpell(current: SpellPair, slot: 0 | 1, spellId: number): SpellPair {
  const other = current[1 - slot] ?? 0;
  const previous = current[slot];
  const otherNext = other === spellId ? previous : other;
  const fixedOther = otherNext > 0 && otherNext !== spellId ? otherNext : (SPELLS.find((s) => s.id !== spellId)?.id ?? 0);
  return slot === 0 ? [spellId, fixedOther] : [fixedOther, spellId];
}
