import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

export type Mood = 'happy' | 'joy' | 'thinking' | 'worried' | 'sleepy' | 'listening' | 'wave' | 'surprised';

const AEllipse = Animated.createAnimatedComponent(Ellipse);
const ACircle = Animated.createAnimatedComponent(Circle);

const INK = '#17302C';

type Props = {
  size?: number;
  mood?: Mood;
  jar?: boolean;
  /** 0..1 voice level while listening */
  level?: number;
  interactive?: boolean;
  onPress?: () => void;
};

/**
 * Nemo, drawn in SVG so every part can move: blinking eyes, mood faces,
 * squash-and-stretch body, sparkles, thought bubbles, Zzz and sound rings.
 */
export default function Nemo({ size = 160, mood = 'happy', jar = false, level = 0, interactive = true, onPress }: Props) {
  const [tempMood, setTempMood] = useState<Mood | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const m: Mood = tempMood ?? mood;

  const bob = useSharedValue(0);
  const sx = useSharedValue(1);
  const sy = useSharedValue(1);
  const rot = useSharedValue(0);
  const tx = useSharedValue(0);
  const press = useSharedValue(1);
  const pop = useSharedValue(1);
  const blink = useSharedValue(1);
  const fx = useSharedValue(0);
  const wave = useSharedValue(0);

  useEffect(() => {
    blink.value = withRepeat(
      withSequence(
        withDelay(2400, withTiming(0.08, { duration: 80 })),
        withTiming(1, { duration: 120 }),
        withDelay(1700, withTiming(0.08, { duration: 80 })),
        withTiming(1, { duration: 110 }),
        withDelay(160, withTiming(0.08, { duration: 70 })),
        withTiming(1, { duration: 110 }),
      ),
      -1,
    );
    fx.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.linear }), -1, false);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    [bob, sx, sy, rot, tx, wave].forEach((v) => cancelAnimation(v));
    bob.value = withTiming(0, { duration: 150 });
    sx.value = withTiming(1, { duration: 150 });
    sy.value = withTiming(1, { duration: 150 });
    rot.value = withTiming(0, { duration: 150 });
    tx.value = 0;
    pop.value = withSequence(withTiming(0.9, { duration: 90 }), withSpring(1, { damping: 7, stiffness: 240 }));
    const ease = Easing.inOut(Easing.sin);
    const h = size * 0.11;
    switch (m) {
      case 'joy':
        bob.value = withRepeat(
          withSequence(
            withTiming(-h, { duration: 260, easing: Easing.out(Easing.quad) }),
            withTiming(0, { duration: 230, easing: Easing.in(Easing.quad) }),
            withTiming(0, { duration: 170 }),
          ),
          -1,
        );
        sy.value = withRepeat(
          withSequence(withTiming(1.07, { duration: 260 }), withTiming(1, { duration: 230 }), withTiming(0.88, { duration: 85 }), withTiming(1, { duration: 85 })),
          -1,
        );
        sx.value = withRepeat(
          withSequence(withTiming(0.95, { duration: 260 }), withTiming(1, { duration: 230 }), withTiming(1.1, { duration: 85 }), withTiming(1, { duration: 85 })),
          -1,
        );
        rot.value = withRepeat(withSequence(withTiming(-7, { duration: 330 }), withTiming(7, { duration: 330 })), -1, true);
        break;
      case 'thinking':
        rot.value = withRepeat(withTiming(-8, { duration: 1300, easing: ease }), -1, true);
        bob.value = withRepeat(withTiming(-size * 0.02, { duration: 1300, easing: ease }), -1, true);
        break;
      case 'worried':
        tx.value = withRepeat(withSequence(withTiming(-1.5, { duration: 55 }), withTiming(1.5, { duration: 55 }), withDelay(700, withTiming(0, { duration: 55 }))), -1);
        sy.value = withRepeat(withTiming(0.96, { duration: 900, easing: ease }), -1, true);
        break;
      case 'sleepy':
        sy.value = withRepeat(withTiming(1.05, { duration: 2200, easing: ease }), -1, true);
        sx.value = withRepeat(withTiming(0.98, { duration: 2200, easing: ease }), -1, true);
        rot.value = withTiming(-6, { duration: 700 });
        break;
      case 'listening':
        break;
      case 'wave':
        wave.value = withRepeat(withSequence(withTiming(1, { duration: 220 }), withTiming(-0.4, { duration: 220 })), -1, true);
        bob.value = withRepeat(withTiming(-size * 0.03, { duration: 900, easing: ease }), -1, true);
        break;
      default:
        bob.value = withRepeat(withTiming(-size * 0.035, { duration: 1500, easing: ease }), -1, true);
        sy.value = withRepeat(withTiming(1.025, { duration: 1500, easing: ease }), -1, true);
        sx.value = withRepeat(withTiming(0.985, { duration: 1500, easing: ease }), -1, true);
    }
  }, [m, size]);

  useEffect(() => {
    if (m !== 'listening') return;
    const l = Math.max(0, Math.min(1, level));
    sy.value = withTiming(1 + l * 0.12, { duration: 110 });
    sx.value = withTiming(1 - l * 0.04, { duration: 110 });
  }, [level, m]);

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: bob.value },
      { rotate: `${rot.value}deg` },
      { scaleX: sx.value * press.value * pop.value },
      { scaleY: sy.value * press.value * pop.value },
    ],
  }));
  const shadowStyle = useAnimatedStyle(() => {
    const k = 1 + bob.value / (size * 0.35);
    return { transform: [{ scaleX: Math.max(0.55, k) }], opacity: 0.1 + 0.08 * k };
  });

  const handlePress = () => {
    press.value = withSequence(withTiming(0.84, { duration: 90 }), withSpring(1, { damping: 5, stiffness: 260 }));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (interactive && m !== 'listening') {
      setTempMood('joy');
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setTempMood(null), 1300);
    }
    onPress?.();
  };

  const Body = (
    <View style={{ width: size, height: size }}>
      <Animated.View
        style={[
          styles.shadow,
          { width: size * 0.5, height: size * 0.07, left: size * 0.25, top: size * 0.905, borderRadius: size },
          shadowStyle,
        ]}
      />
      {m === 'listening' && <Rings size={size} level={level} />}
      <Animated.View style={[{ width: size, height: size, transformOrigin: ['50%', '88%', 0] }, bodyStyle]}>
        <Svg width={size} height={size} viewBox="0 0 200 200">
          <Defs>
            <RadialGradient id="nb" cx="38%" cy="30%" r="75%">
              <Stop offset="0" stopColor="#B4F5E7" />
              <Stop offset="0.45" stopColor="#5FD9C2" />
              <Stop offset="1" stopColor="#25AE97" />
            </RadialGradient>
            <LinearGradient id="jar" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#F4FEFF" stopOpacity="0.95" />
              <Stop offset="1" stopColor="#CFEFF4" stopOpacity="0.9" />
            </LinearGradient>
          </Defs>
          {/* feet */}
          <Ellipse cx="80" cy="177" rx="15" ry="8" fill="#22A28C" />
          <Ellipse cx="120" cy="177" rx="15" ry="8" fill="#22A28C" />
          {/* arms behind (no jar) */}
          {!jar && m !== 'wave' && (
            <>
              <Ellipse cx="29" cy="124" rx="11" ry="17" fill="#3CC6AC" transform="rotate(25 29 124)" />
              <Ellipse cx="171" cy="124" rx="11" ry="17" fill="#3CC6AC" transform="rotate(-25 171 124)" />
            </>
          )}
          {!jar && m === 'wave' && <Ellipse cx="29" cy="124" rx="11" ry="17" fill="#3CC6AC" transform="rotate(25 29 124)" />}
          {/* body */}
          <Path d="M100 30 C152 30 179 66 179 109 C179 151 147 178 100 178 C53 178 21 151 21 109 C21 66 48 30 100 30 Z" fill="url(#nb)" />
          <Ellipse cx="68" cy="60" rx="17" ry="9" fill="#FFFFFF" opacity={0.5} transform="rotate(-28 68 60)" />
          <Circle cx="92" cy="47" r="4" fill="#FFFFFF" opacity={0.45} />
          {/* cheeks */}
          <Ellipse cx="58" cy="123" rx="12" ry="7" fill="#FFA6BA" opacity={m === "worried" ? 0.4 : 0.85} />
          <Ellipse cx="142" cy="123" rx="12" ry="7" fill="#FFA6BA" opacity={m === "worried" ? 0.4 : 0.85} />
          <Face mood={m} blink={blink} />
          {jar && <Jar />}
        </Svg>
      </Animated.View>
      {!jar && m === 'wave' && <WaveArm size={size} wave={wave} />}
      {(m === 'happy' || m === 'joy' || m === 'wave') && <Sparkles size={size} fx={fx} burst={m === 'joy'} />}
      {m === 'thinking' && <ThoughtDots size={size} fx={fx} />}
      {m === 'sleepy' && <Zzz size={size} fx={fx} />}
    </View>
  );

  if (!interactive && !onPress) return Body;
  return (
    <Pressable onPress={handlePress} hitSlop={8} accessibilityRole="button" accessibilityLabel="Nemo, your money companion">
      {Body}
    </Pressable>
  );
}

function Face({ mood, blink }: { mood: Mood; blink: SharedValue<number> }) {
  const big = mood === 'listening' || mood === 'surprised';
  const ry = big ? 15 : 13;
  const eyeProps = useAnimatedProps(() => ({ ry: ry * blink.value }));
  const shineProps = useAnimatedProps(() => ({ opacity: blink.value > 0.5 ? 1 : 0 }));
  const look = mood === 'thinking' ? { x: 5, y: -5 } : { x: 0, y: 0 };

  const closedArc = (cx: number, up: boolean) =>
    up ? `M${cx - 11} 103 Q${cx} 89 ${cx + 11} 103` : `M${cx - 11} 100 Q${cx} 109 ${cx + 11} 100`;

  return (
    <G>
      {mood === 'joy' || mood === 'sleepy' ? (
        <>
          <Path d={closedArc(78, mood === 'joy')} stroke={INK} strokeWidth={5} strokeLinecap="round" fill="none" />
          <Path d={closedArc(122, mood === 'joy')} stroke={INK} strokeWidth={5} strokeLinecap="round" fill="none" />
        </>
      ) : (
        <>
          {[78, 122].map((cx) => (
            <G key={cx}>
              <AEllipse cx={cx + look.x} cy={100 + look.y} rx={big ? 11.5 : 10.5} animatedProps={eyeProps} fill={INK} />
              <ACircle cx={cx + look.x + 3.5} cy={100 + look.y - 5} r={3.8} fill="#FFFFFF" animatedProps={shineProps} />
              <ACircle cx={cx + look.x - 3.5} cy={100 + look.y + 5} r={1.7} fill="#FFFFFF" animatedProps={shineProps} />
            </G>
          ))}
        </>
      )}
      {mood === 'worried' && (
        <>
          <Path d="M64 84 L88 78" stroke={INK} strokeWidth={4} strokeLinecap="round" />
          <Path d="M136 84 L112 78" stroke={INK} strokeWidth={4} strokeLinecap="round" />
          <Path d="M156 62 C150 72 152 80 158 80 C164 80 166 72 156 62 Z" fill="#9FE3FF" stroke="#6CCBF0" strokeWidth={1.5} />
        </>
      )}
      {mood === 'thinking' && <Path d="M110 80 Q122 72 134 78" stroke={INK} strokeWidth={4} strokeLinecap="round" fill="none" />}
      {/* mouths */}
      {(mood === 'happy' || mood === 'wave') && (
        <Path d="M89 124 Q100 136 111 124" stroke={INK} strokeWidth={4.5} strokeLinecap="round" fill="none" />
      )}
      {mood === 'joy' && (
        <>
          <Path d="M85 119 Q100 145 115 119 Z" fill={INK} strokeLinejoin="round" />
          <Ellipse cx="100" cy="132" rx="7" ry="4.5" fill="#FF7B8C" />
        </>
      )}
      {mood === 'thinking' && <Path d="M93 128 Q103 125 111 129" stroke={INK} strokeWidth={4} strokeLinecap="round" fill="none" />}
      {mood === 'worried' && (
        <Path d="M86 131 Q93 124 100 131 Q107 138 114 131" stroke={INK} strokeWidth={4} strokeLinecap="round" fill="none" />
      )}
      {mood === 'sleepy' && <Ellipse cx="100" cy="127" rx="4.5" ry="3.5" fill={INK} />}
      {(mood === 'listening' || mood === 'surprised') && <Ellipse cx="100" cy="129" rx="7" ry="8.5" fill={INK} />}
    </G>
  );
}

function Jar() {
  return (
    <G>
      {/* arms holding the jar */}
      <Ellipse cx="66" cy="164" rx="11" ry="13" fill="#3CC6AC" />
      <Ellipse cx="134" cy="164" rx="11" ry="13" fill="#3CC6AC" />
      <Rect x="73" y="147" width="54" height="40" rx="12" fill="url(#jar)" stroke="#A9DFE8" strokeWidth={2} />
      <Ellipse cx="88" cy="178" rx="10" ry="5" fill="#F4B53F" />
      <Ellipse cx="108" cy="180" rx="11" ry="5" fill="#E9A22A" />
      <Ellipse cx="100" cy="173" rx="10" ry="5" fill="#FFCB5C" />
      <Ellipse cx="112" cy="168" rx="8" ry="4" fill="#F4B53F" />
      <Rect x="70" y="140" width="60" height="10" rx="5" fill="#F4B53F" />
      <Rect x="70" y="140" width="60" height="4" rx="2" fill="#FFD77A" />
      <Path d="M80 155 L80 175" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" opacity={0.8} />
      <Ellipse cx="146" cy="138" rx="8" ry="8" fill="#FFC943" stroke="#E2A02A" strokeWidth={2} />
    </G>
  );
}

function WaveArm({ size, wave }: { size: number; wave: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${-20 + wave.value * 28}deg` }] }));
  const w = size * 0.16;
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', left: size * 0.78, top: size * 0.36, width: w, height: w * 1.5, transformOrigin: ['30%', '95%', 0] }, style]}
    >
      <Svg width={w} height={w * 1.5} viewBox="0 0 30 45">
        <Ellipse cx="15" cy="20" rx="11" ry="18" fill="#3CC6AC" />
      </Svg>
    </Animated.View>
  );
}

function Star({ s, color }: { s: number; color: string }) {
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path d="M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0 Z" fill={color} />
    </Svg>
  );
}

function Sparkles({ size, fx, burst }: { size: number; fx: SharedValue<number>; burst: boolean }) {
  const a = useAnimatedStyle(() => {
    const t = (fx.value + 0) % 1;
    const v = Math.sin(t * Math.PI);
    return { opacity: 0.25 + v * 0.75, transform: [{ scale: 0.6 + v * 0.5 }, { rotate: `${t * 90}deg` }] };
  });
  const b = useAnimatedStyle(() => {
    const t = (fx.value + 0.5) % 1;
    const v = Math.sin(t * Math.PI);
    return { opacity: 0.25 + v * 0.75, transform: [{ scale: 0.5 + v * 0.5 }] };
  });
  const lines = useAnimatedStyle(() => ({ opacity: burst ? 1 : 0.85, transform: [{ scale: burst ? 0.9 + Math.sin(fx.value * Math.PI * 4) * 0.12 : 1 }] }));
  return (
    <>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: size * 0.04, top: size * 0.2 }, a]}>
        <Star s={size * 0.12} color="#FFC943" />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', right: size * 0.02, top: size * 0.52 }, b]}>
        <Star s={size * 0.08} color="#7FE3D0" />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', right: size * 0.06, top: size * 0.02 }, lines]}>
        <Svg width={size * 0.2} height={size * 0.2} viewBox="0 0 40 40">
          <Path d="M12 18 L8 6" stroke="#FFC943" strokeWidth={4.5} strokeLinecap="round" />
          <Path d="M21 20 L28 8" stroke="#FFC943" strokeWidth={4.5} strokeLinecap="round" />
          <Path d="M25 28 L37 24" stroke="#FFC943" strokeWidth={4.5} strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </>
  );
}

function Dot({ fx, i, style }: { fx: SharedValue<number>; i: number; style: object }) {
  const a = useAnimatedStyle(() => {
    const t = (fx.value * 3 - i + 3) % 3;
    return { opacity: t < 1 ? 0.35 + t * 0.65 : 1 - (t - 1) * 0.3 };
  });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', backgroundColor: '#FFFFFF', borderColor: '#CBEDE6', borderWidth: 2 }, style, a]} />;
}

function ThoughtDots({ size, fx }: { size: number; fx: SharedValue<number> }) {
  return (
    <>
      <Dot fx={fx} i={0} style={{ width: size * 0.06, height: size * 0.06, borderRadius: size, right: size * 0.16, top: size * 0.14 }} />
      <Dot fx={fx} i={1} style={{ width: size * 0.09, height: size * 0.09, borderRadius: size, right: size * 0.06, top: size * 0.04 }} />
      <Dot fx={fx} i={2} style={{ width: size * 0.13, height: size * 0.13, borderRadius: size, right: -size * 0.06, top: -size * 0.07 }} />
    </>
  );
}

function ZLetter({ fx, off, size, fs }: { fx: SharedValue<number>; off: number; size: number; fs: number }) {
  const a = useAnimatedStyle(() => {
    const t = (fx.value + off) % 1;
    return { opacity: Math.sin(t * Math.PI), transform: [{ translateY: -t * size * 0.25 }, { translateX: t * size * 0.08 }, { scale: 0.7 + t * 0.5 }] };
  });
  return <Animated.Text style={[{ position: 'absolute', right: size * 0.08, top: size * 0.18, color: '#5FB8A8', fontWeight: '800', fontSize: fs }, a]}>z</Animated.Text>;
}

function Zzz({ size, fx }: { size: number; fx: SharedValue<number> }) {
  return (
    <>
      <ZLetter fx={fx} off={0} size={size} fs={size * 0.13} />
      <ZLetter fx={fx} off={0.5} size={size} fs={size * 0.1} />
    </>
  );
}

function Ring({ size, level, delay }: { size: number; level: number; delay: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(delay, withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1, false));
  }, []);
  const a = useAnimatedStyle(() => ({ opacity: (1 - v.value) * (0.35 + level * 0.6), transform: [{ scale: 0.75 + v.value * (0.55 + level * 0.3) }] }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', left: size * 0.1, top: size * 0.12, width: size * 0.8, height: size * 0.8, borderRadius: size, borderWidth: 3, borderColor: '#34C8AD' }, a]}
    />
  );
}

function Rings({ size, level }: { size: number; level: number }) {
  return (
    <>
      <Ring size={size} level={level} delay={0} />
      <Ring size={size} level={level} delay={800} />
    </>
  );
}

const styles = StyleSheet.create({
  shadow: { position: 'absolute', backgroundColor: '#0E2A26' },
});
