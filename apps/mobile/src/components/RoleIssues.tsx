import { useRef, useState, type ComponentRef } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import type { RoleIssues as Issues } from "../champSelect/derive";
import { colors, radius } from "../theme/tokens";
import { AppText } from "./AppText";
import type { Anchor } from "./SpellMenu";

type Props = { issues: Issues; summary: string };

const MAX_HEIGHT = 240;

// One line however many problems there are; tapping it lists them above.
export function RoleIssues({ issues, summary }: Props) {
  const bar = useRef<ComponentRef<typeof View>>(null);
  const { height: windowHeight } = useWindowDimensions();
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const [height, setHeight] = useState<number | null>(null);
  const close = () => setAnchor(null);
  const { missing, clashes } = issues;
  return (
    <>
      <Pressable
        ref={bar}
        accessibilityRole="button"
        accessibilityState={{ expanded: anchor !== null }}
        onPress={() => bar.current?.measureInWindow((x, y, width, h) => setAnchor({ x, y, width, height: h }))}
        style={styles.bar}
      >
        <AppText numberOfLines={1} style={styles.summary}>{summary}</AppText>
        <AppText variant="mono" style={styles.chevron}>{anchor ? "▼" : "▲"}</AppText>
      </Pressable>
      {anchor ? (
        <Modal transparent animationType="fade" statusBarTranslucent visible onRequestClose={close}>
          <Pressable style={styles.scrim} onPress={close}>
            <View
              onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
              style={[styles.list, { left: anchor.x, width: anchor.width, maxHeight: Math.min(MAX_HEIGHT, windowHeight / 2), top: Math.max(8, anchor.y - (height ?? 0) - 6), opacity: height === null ? 0 : 1 }]}
              // taps on the list itself must not reach the scrim
              onStartShouldSetResponder={() => true}
            >
              <ScrollView contentContainerStyle={styles.content}>
                {missing.length ? (
                  <View style={styles.group}>
                    <AppText variant="label" style={styles.heading}>Need roles</AppText>
                    {missing.map((name, i) => (
                      <AppText key={i} style={styles.line}>{name}</AppText>
                    ))}
                  </View>
                ) : null}
                {clashes.length ? (
                  <View style={styles.group}>
                    <AppText variant="label" style={styles.heading}>Same roles</AppText>
                    {clashes.map((clash, i) => (
                      <AppText key={i} style={styles.line}>{`${clash.names}: ${clash.roles}`}</AppText>
                    ))}
                  </View>
                ) : null}
              </ScrollView>
            </View>
          </Pressable>
        </Modal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  bar: { alignSelf: "stretch", minHeight: 42, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.errorLine, borderRadius: radius.r, backgroundColor: colors.errorBg },
  summary: { flex: 1, fontSize: 13, color: colors.errorText },
  chevron: { fontSize: 11, color: colors.errorText },
  scrim: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  list: { position: "absolute", backgroundColor: colors.panel2, borderWidth: 1, borderColor: colors.errorLine, borderRadius: radius.r },
  content: { padding: 14, gap: 12 },
  group: { gap: 4 },
  heading: { color: colors.errorText },
  line: { fontSize: 13 },
});
