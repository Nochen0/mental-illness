import { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet } from "react-native";
import { BanSlot } from "./BanSlot";

type Props = { id: number | null; iconUrl: string | number | null; index: number };

const HALF_MS = 170;
const STAGGER_MS = 390;

// Turns over from "?" to the ban when it is revealed, each slot a little after the one before it. A ban already known on mount is just shown.
export function EnemyBanSlot({ id, iconUrl, index }: Props) {
  const revealed = id !== null;
  const [open, setOpen] = useState(revealed);
  const openAtStart = useRef(revealed);
  const t = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (openAtStart.current) {
      openAtStart.current = false;
      return;
    }
    if (!revealed) {
      setOpen(false);
      return;
    }
    const half = (toValue: number, delay: number) => Animated.timing(t, { toValue, delay, duration: HALF_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    half(0, index * STAGGER_MS).start(({ finished }) => {
      if (!finished) return;
      setOpen(true);
      half(1, 0).start();
    });
    return () => {
      t.stopAnimation();
      t.setValue(1);
    };
  }, [revealed, index, t]);
  return (
    <Animated.View style={[styles.slot, { transform: [{ scaleX: t }] }]}>
      <BanSlot id={open ? id : null} iconUrl={iconUrl} hidden={!open} now={false} />
    </Animated.View>
  );
}

// a row, so the slot inside fills the width and takes its height from it
const styles = StyleSheet.create({ slot: { flex: 1, maxWidth: 27, flexDirection: "row" } });
