import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Keyboard, Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import type { Position } from "../champions/roles";
import { usePalette } from "../theme/mode";
import { colors, radius } from "../theme/tokens";
import { RoleFilter } from "./RoleFilter";
import { SearchInput, type SearchInputRef } from "./SearchInput";

type Props = { query: string; onQuery: (query: string) => void; role: Position | null; onRole: (role: Position | null) => void; showRoles: boolean };

const OPEN_MS = 180;

// Search is a button beside the roles; open, its field grows over them. Losing focus closes it and clears the text, so no filter stays on unseen.
export function PickerTools({ query, onQuery, role, onRole, showRoles }: Props) {
  const palette = usePalette();
  const [open, setOpen] = useState(false);
  const input = useRef<SearchInputRef>(null);
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    // width cannot run on the native driver
    const animation = Animated.timing(t, { toValue: open ? 1 : 0, duration: OPEN_MS, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [open, t]);
  const close = () => {
    setOpen(false);
    onQuery("");
  };
  return (
    <View style={styles.root}>
      {showRoles ? (
        <Animated.View pointerEvents={open ? "none" : "auto"} importantForAccessibility={open ? "no-hide-descendants" : "auto"} style={[styles.roles, { opacity: t.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: "clamp" }) }]}>
          <RoleFilter selected={role} onChange={onRole} />
        </Animated.View>
      ) : null}
      <Animated.View style={[styles.field, { backgroundColor: palette.panel, borderColor: open ? palette.lineHi : palette.line, width: t.interpolate({ inputRange: [0, 1], outputRange: ["15%", "100%"] }) }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Search champions" disabled={open} onPress={() => input.current?.focus()} style={[styles.lens, !open && styles.lensClosed]}>
          <Svg width={19} height={19} viewBox="0 0 24 24" fill="none" stroke={open ? colors.dim : colors.text} strokeWidth={2.2} strokeLinecap="round">
            <Circle cx={11} cy={11} r={7} />
            <Path d="M20 20l-3.5-3.5" />
          </Svg>
        </Pressable>
        <SearchInput ref={input} open={open} value={query} onChangeText={onQuery} onOpen={() => setOpen(true)} onClose={close} />
        {open ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Close search" onPress={() => Keyboard.dismiss()} style={styles.close}>
            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={colors.dim} strokeWidth={2.4} strokeLinecap="round">
              <Path d="M5 5l14 14M19 5L5 19" />
            </Svg>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { height: 44, marginHorizontal: 14, marginTop: 8 },
  roles: { position: "absolute", left: "17%", right: 0, top: 0, bottom: 0 },
  field: { height: 44, flexDirection: "row", alignItems: "center", overflow: "hidden", borderWidth: 1, borderRadius: radius.rs },
  lens: { width: 44, height: "100%", alignItems: "center", justifyContent: "center" },
  lensClosed: { position: "absolute", left: 0, top: 0, width: "100%", zIndex: 1 },
  close: { width: 44, height: "100%", alignItems: "center", justifyContent: "center" },
});
