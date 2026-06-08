import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";

const BAR_COUNT = 5;
const MAX_H = 18;
const MIN_H = 3;
const DELAYS = [0, 120, 60, 180, 90];
const DURATIONS = [340, 420, 280, 390, 310];

function EqBar({
  isPlaying,
  delay,
  duration,
  color,
}: {
  isPlaying: boolean;
  delay: number;
  duration: number;
  color: string;
}) {
  const h = useRef(new Animated.Value(MIN_H)).current;
  const loopRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (loopRef.current) {
      loopRef.current.stop();
      loopRef.current = null;
    }

    if (isPlaying) {
      const peak = MIN_H + Math.floor(Math.random() * (MAX_H - MIN_H));
      const loop = Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(h, { toValue: peak, duration, useNativeDriver: false }),
          Animated.timing(h, { toValue: MIN_H, duration, useNativeDriver: false }),
          Animated.timing(h, { toValue: peak * 0.6, duration: duration * 0.7, useNativeDriver: false }),
          Animated.timing(h, { toValue: MIN_H, duration: duration * 0.7, useNativeDriver: false }),
        ])
      );
      loopRef.current = loop;
      loop.start();
    } else {
      Animated.timing(h, { toValue: MIN_H, duration: 220, useNativeDriver: false }).start();
    }

    return () => {
      loopRef.current?.stop();
    };
  }, [isPlaying]);

  return (
    <Animated.View
      style={[
        styles.bar,
        { height: h, backgroundColor: color },
      ]}
    />
  );
}

export function AnimatedEqualizer({
  isPlaying,
  color,
}: {
  isPlaying: boolean;
  color: string;
}) {
  return (
    <View style={styles.container}>
      {DELAYS.map((d, i) => (
        <EqBar
          key={i}
          isPlaying={isPlaying}
          delay={d}
          duration={DURATIONS[i]!}
          color={color}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 3,
    height: MAX_H,
  },
  bar: {
    width: 3,
    borderRadius: 2,
  },
});
