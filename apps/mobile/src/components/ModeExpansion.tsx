import { useEffect, useState } from "react";
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { queueSections } from "../champSelect/derive";
import { useEnabledQueues } from "../hooks/useEnabledQueues";
import { reduceMotion } from "../theme/reduceMotion";
import { colors, fonts, radius } from "../theme/tokens";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { ModeRow } from "./ModeRow";
import type { Anchor } from "./SpellMenu";

type Props = { anchor: Anchor; label: string; current: number | null; startLabel: string; onChoose: (queueId: number) => void; onClose: () => void };

const DURATION = 220;
const TOP_MARGIN = 56;

const animate = (value: Animated.Value, toValue: number) =>
  Animated.timing(value, { toValue, duration: reduceMotion() ? 0 : DURATION, easing: Easing.out(Easing.cubic), useNativeDriver: false });

// Redraws the dock over itself in a Modal: Android does not deliver touches to views outside their parent's bounds.
export function ModeExpansion({ anchor, label, current, startLabel, onChoose, onClose }: Props) {
  const enabled = useEnabledQueues();
  const sections = enabled ? queueSections(enabled) : [];
  const [contentHeight, setContentHeight] = useState(0);
  const [height] = useState(() => new Animated.Value(0));
  const [scrim] = useState(() => new Animated.Value(0));
  const [closing, setClosing] = useState(false);
  const target = closing ? 0 : Math.min(contentHeight, Math.max(0, anchor.y - TOP_MARGIN));

  useEffect(() => {
    const move = Animated.parallel([animate(height, target), animate(scrim, closing ? 0 : 1)]);
    move.start(({ finished }) => {
      if (finished && closing) onClose();
    });
    return () => move.stop();
    // onClose is left out: a new identity must not restart the animation
  }, [height, scrim, target, closing]);

  const close = () => setClosing(true);

  return (
    <Modal transparent animationType="none" statusBarTranslucent visible onRequestClose={close}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, { opacity: scrim }]} />
      <Pressable accessibilityLabel="Close game modes" style={StyleSheet.absoluteFill} onPress={close} />
      <View pointerEvents="box-none" style={[styles.frame, { left: anchor.x, width: anchor.width, height: anchor.y + anchor.height }]}>
        <View style={styles.dock}>
          <Animated.View style={[styles.clip, { height }]}>
            <ScrollView bounces={false} onContentSizeChange={(_width, h) => setContentHeight(h)}>
              <View style={styles.list}>
                {enabled === null ? <AppText variant="dim" style={styles.note}>Loading modes…</AppText> : null}
                {enabled !== null && sections.length === 0 ? <AppText variant="dim" style={styles.note}>No modes are available right now.</AppText> : null}
                {sections.map((section) => (
                  <View key={section.title}>
                    <AppText variant="label" style={styles.group}>{section.title}</AppText>
                    {section.queues.map((q) => {
                      const selected = q.queueId === current;
                      return (
                        <Pressable
                          key={q.queueId}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          disabled={closing}
                          onPress={() => {
                            if (!selected) onChoose(q.queueId);
                            close();
                          }}
                          style={({ pressed }) => [styles.option, (selected || pressed) && styles.highlight]}
                        >
                          <AppText variant={selected ? "body" : "dim"} style={styles.name}>{q.name}</AppText>
                          {selected ? (
                            <Svg width={17} height={17} viewBox="0 0 24 24">
                              <Path d="M5 12l5 5 9-10" fill="none" stroke={colors.accent} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                            </Svg>
                          ) : null}
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
              </View>
            </ScrollView>
          </Animated.View>
          <ModeRow label={label} expanded={!closing} onPress={close} />
          <Button label={startLabel} disabled onPress={close} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: "rgba(0,0,0,0.7)" },
  frame: { position: "absolute", top: 0, justifyContent: "flex-end" },
  dock: { padding: 6, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.lineHi, borderRadius: radius.tile },
  clip: { overflow: "hidden" },
  list: { paddingBottom: 6, marginBottom: 2, borderBottomWidth: 1, borderBottomColor: colors.line },
  note: { padding: 14 },
  group: { fontSize: 10, letterSpacing: 1.2, paddingTop: 10, paddingBottom: 6, paddingHorizontal: 10 },
  option: { height: 44, flexDirection: "row", alignItems: "center", paddingHorizontal: 10, borderRadius: radius.r },
  highlight: { backgroundColor: colors.panel2 },
  name: { flex: 1, fontFamily: fonts.semibold },
});
