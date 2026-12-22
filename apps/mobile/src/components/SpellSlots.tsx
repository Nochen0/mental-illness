import { useEffect, useRef, useState, type ComponentRef } from "react";
import { StyleSheet, View } from "react-native";
import { useChampionData } from "../hooks/useChampionData";
import { useSpellKeys } from "../hooks/useSpellKeys";
import { useSummonerSpells } from "../hooks/useSummonerSpells";
import { spellById, spellIconUrl } from "../spells/spells";
import { colors } from "../theme/tokens";
import { AppText } from "./AppText";
import { SpellMenu, type Anchor } from "./SpellMenu";
import { SpellSlotButton } from "./SpellSlotButton";

const SLOT_NAMES = ["First summoner spell", "Second summoner spell"] as const;

// My two summoner spells. Tapping one opens a menu above it with all the spells.
export function SpellSlots() {
  const { data, icons } = useChampionData();
  const keys = useSpellKeys();
  const { slots, locked, position, choose, error } = useSummonerSpells();
  const [note, setNote] = useState<string | null>(null);
  const [open, setOpen] = useState<{ slot: 0 | 1; anchor: Anchor } | null>(null);
  const row = useRef<ComponentRef<typeof View>>(null);

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), 2500);
    return () => clearTimeout(timer);
  }, [note]);

  const version = data?.version ?? null;
  const iconOf = (slot: 0 | 1) => {
    const spell = spellById(slots[slot]);
    return version && spell ? spellIconUrl(version, spell, icons) : null;
  };
  const show = (slot: 0 | 1) => {
    if (locked === slot) {
      setNote("Junglers must keep Smite");
      return;
    }
    row.current?.measureInWindow((x, y, width, height) => setOpen({ slot, anchor: { x, y, width, height } }));
  };

  return (
    <View ref={row} collapsable={false} style={styles.row}>
      <AppText variant="mono" style={[styles.label, error ? styles.error : note ? styles.note : null]} numberOfLines={1}>
        {error ?? note ?? "SUMMONER SPELLS"}
      </AppText>
      {([0, 1] as const).map((slot) => (
        <SpellSlotButton key={slot} iconUrl={iconOf(slot)} keyLabel={keys[slot]} label={SLOT_NAMES[slot]} open={open?.slot === slot} locked={locked === slot} onPress={() => show(slot)} />
      ))}
      {open ? (
        <SpellMenu
          anchor={open.anchor}
          slot={open.slot}
          slots={slots}
          position={position}
          keyLabel={keys[open.slot]}
          version={version}
          icons={icons}
          onChoose={(spellId) => {
            choose(open.slot, spellId);
            setOpen(null);
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line, borderRadius: 8 },
  label: { flex: 1, fontSize: 10, letterSpacing: 1.2 },
  error: { color: colors.errorText },
  note: { color: colors.text },
});
