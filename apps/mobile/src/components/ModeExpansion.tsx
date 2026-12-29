import { useEffect, useState } from "react";
import { Animated, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { queueSections } from "../champSelect/derive";
import { useEnabledQueues } from "../hooks/useEnabledQueues";
import { glide } from "../theme/glide";
import { reduceMotion } from "../theme/reduceMotion";
import { colors, fonts, radius } from "../theme/tokens";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { ModeRow } from "./ModeRow";
import type { Anchor } from "./SpellMenu";

type Props = { anchor: Anchor; label: string; current: number | null; startLabel: string; onChoose: (queueId: number) => void; onClose: () => void };

const DURATION = 220;
const TOP_MARGIN = 56;
// the dock's border plus padding
const INSET = 7;

// a spring cannot take no time, so reduced motion needs a timing
const animate = (value: Animated.Value, toValue: number) =>
  reduceMotion() ? Animated.timing(value, { toValue, duration: 0, useNativeDriver: true }) : glide(value, toValue, DURATION);

// Redraws the dock over itself in a Modal: Android does not deliver touches to views outside their parent's bounds.
export function ModeExpansion({ anchor, label, current, startLabel, onChoose, onClose }: Props) {
  const enabled = useEnabledQueues();
  const sections = enabled ? queueSections(enabled) : [];
  const [contentHeight, setContentHeight] = useState(0);
  const [listHeight, setListHeight] = useState(0);
  const [slide] = useState(() => new Animated.Value(0));
  const [scrim] = useState(() => new Animated.Value(0));
  const [closing, setClosing] = useState(false);
  const maxHeight = Math.max(0, anchor.y - TOP_MARGIN);
  const ready = listHeight > 0;

  useEffect(() => {
    const move = Animated.parallel([animate(slide, ready && !closing ? 1 : 0), animate(scrim, closing ? 0 : 1)]);
    move.start(({ finished }) => {
      if (finished && closing) onClose();
    });
    return () => move.stop();
    // onClose is left out: a new identity must not restart the animation
  }, [slide, scrim, ready, closing]);

  const close = () => setClosing(true);

  return (
    <Modal transparent animationType="none" statusBarTranslucent visible onRequestClose={close}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, { opacity: scrim }]} />
      <Pressable accessibilityLabel="Close game modes" style={StyleSheet.absoluteFill} onPress={close} />
      <View pointerEvents="box-none" style={[styles.frame, { left: anchor.x, width: anchor.width, height: anchor.y + anchor.height }]}>
        {/* transforms only: animating the height re-lays out the dock each frame and makes it jitter */}
        <Animated.View style={[styles.card, { paddingBottom: anchor.height - INSET, opacity: ready ? 1 : 0, transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [listHeight, 0] }) }] }]}>
          {enabled ? (
            <ScrollView bounces={false} overScrollMode="never" showsVerticalScrollIndicator={false} scrollEnabled={contentHeight > maxHeight + 1} style={[styles.scroll, { maxHeight }]} onLayout={(e) => setListHeight(e.nativeEvent.layout.height)} onContentSizeChange={(_width, h) => setContentHeight(h)}>
              <View style={styles.list}>
                {sections.length === 0 ? <AppText variant="dim" style={styles.note}>No modes are available right now.</AppText> : null}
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
          ) : null}
        </Animated.View>
        <View style={styles.controls}>
          <ModeRow label={label} expanded={!closing} onPress={close} />
          <Button label={startLabel} disabled onPress={close} />
        </View>
        <View pointerEvents="none" style={styles.edge}>
          <View style={styles.outline} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: "rgba(0,0,0,0.7)" },
  frame: { position: "absolute", top: 0, overflow: "hidden", borderBottomLeftRadius: radius.tile, borderBottomRightRadius: radius.tile },
  card: { position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: INSET - 1, paddingHorizontal: INSET - 1, backgroundColor: colors.panel, borderWidth: 1, borderBottomWidth: 0, borderColor: colors.lineHi, borderTopLeftRadius: radius.tile, borderTopRightRadius: radius.tile },
  controls: { position: "absolute", left: INSET, right: INSET, bottom: 0, paddingBottom: INSET, backgroundColor: colors.panel },
  // only the bottom of the outline shows, so no line crosses the open card
  edge: { position: "absolute", left: 0, right: 0, bottom: 0, height: radius.tile, overflow: "hidden" },
  outline: { position: "absolute", left: 0, right: 0, bottom: 0, height: radius.tile * 3, borderWidth: 1, borderColor: colors.lineHi, borderRadius: radius.tile },
  scroll: { flexGrow: 0, flexShrink: 0 },
  list: { paddingBottom: 6, marginBottom: 2, borderBottomWidth: 1, borderBottomColor: colors.line },
  note: { padding: 14 },
  group: { fontSize: 10, letterSpacing: 1.2, paddingTop: 10, paddingBottom: 6, paddingHorizontal: 10 },
  option: { height: 44, flexDirection: "row", alignItems: "center", paddingHorizontal: 10, borderRadius: radius.r },
  highlight: { backgroundColor: colors.panel2 },
  name: { flex: 1, fontFamily: fonts.semibold },
});
