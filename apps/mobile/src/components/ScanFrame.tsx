import { CameraView } from "expo-camera";
import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { colors, radius } from "../theme/tokens";

type Props = { onScanned: (data: string) => void };

const SIZE = 236;

export function ScanFrame({ onScanned }: Props) {
  const line = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(line, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(line, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [line]);

  return (
    <View style={styles.frame}>
      <CameraView
        style={styles.camera}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
        onBarcodeScanned={(result) => onScanned(result.data)}
      />
      <Animated.View style={[styles.line, { transform: [{ translateY: line.interpolate({ inputRange: [0, 1], outputRange: [14, SIZE - 18] }) }] }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: SIZE, height: SIZE, borderRadius: radius.r, borderWidth: 1, borderColor: colors.lineHi, overflow: "hidden", backgroundColor: colors.panel },
  camera: { flex: 1 },
  line: { position: "absolute", left: 12, right: 12, height: 2, backgroundColor: colors.accent },
});
