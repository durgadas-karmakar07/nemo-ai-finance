import { useEffect, useMemo } from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

const COLORS = ['#34C8AD', '#F4B53F', '#F2685A', '#7B6CF0', '#4AA3F0', '#EC6FA6', '#FFD77A'];
const { width: W, height: H } = Dimensions.get('window');

function Piece({ i, seed }: { i: number; seed: number }) {
  const r = (k: number) => {
    const x = Math.sin(seed * 9301 + i * 49297 + k * 233) * 10000;
    return x - Math.floor(x);
  };
  const p = useSharedValue(0);
  const startX = W / 2 + (r(1) - 0.5) * 80;
  const endX = r(2) * W;
  const peak = H * (0.15 + r(3) * 0.25);
  const spin = (r(4) - 0.5) * 1080;
  const color = COLORS[i % COLORS.length];
  const w = 7 + r(5) * 6;
  useEffect(() => {
    p.value = 0;
    p.value = withDelay(r(6) * 150, withTiming(1, { duration: 1700 + r(7) * 700, easing: Easing.out(Easing.quad) }));
  }, [seed]);
  const a = useAnimatedStyle(() => {
    const t = p.value;
    const y = H * 0.55 - Math.sin(Math.min(t * 1.6, 1) * Math.PI * 0.5) * (H * 0.55 - peak) + Math.max(0, t - 0.55) * H * 1.1;
    return {
      opacity: t === 0 || t === 1 ? 0 : 1,
      transform: [{ translateX: startX + (endX - startX) * t }, { translateY: y }, { rotate: `${spin * t}deg` }, { scaleX: Math.cos(t * 12) }],
    };
  });
  return <Animated.View style={[{ position: 'absolute', width: w, height: w * 1.6, borderRadius: 2, backgroundColor: color }, a]} />;
}

/** Fire by changing `seed` (e.g. Date.now()). 0 = idle. */
export default function Confetti({ seed }: { seed: number }) {
  const pieces = useMemo(() => Array.from({ length: 36 }, (_, i) => i), []);
  if (!seed) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((i) => (
        <Piece key={i} i={i} seed={seed} />
      ))}
    </View>
  );
}
