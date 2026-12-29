import { useRef, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { AppText } from "../components/AppText";
import { AppVersion } from "../components/AppVersion";
import { Sheet } from "../components/Sheet";
import { AutoAcceptSection } from "./AutoAcceptSection";
import { PhoneSection } from "./PhoneSection";

type Props = { visible: boolean; onClose: () => void };

// Each section owns its settings; a new setting is a new section (or a row in one) here.
export function SettingsSheet({ visible, onClose }: Props) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  return (
    <Sheet visible={visible} onClose={onClose} style={styles.sheet}>
      <View style={styles.header}>
        <AppText variant="heading">Settings</AppText>
        <Pressable accessibilityRole="button" accessibilityLabel="Close settings" hitSlop={10} onPress={onClose}>
          <AppText variant="dim" style={styles.close}>Done</AppText>
        </Pressable>
      </View>
      <ScrollView ref={scroll} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <PhoneSection />
        {/* the last section, so its warning ends at the bottom */}
        <AutoAcceptSection onWarningShown={() => scroll.current?.scrollToEnd({ animated: true })} />
      </ScrollView>
      <AppVersion />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sheet: { maxHeight: "88%" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  close: { fontSize: 14 },
  body: { gap: 20, paddingTop: 6, paddingBottom: 4 },
});
