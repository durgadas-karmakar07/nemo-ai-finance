import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G } from 'react-native-svg';
import { C, F } from '@/lib/theme';

const ACircle = Animated.createAnimatedComponent(Circle);

export type Slice = { label: string; value: number; color: string };

function Arc({ r, stroke, color, start, len, total, delay }: { r: number; stroke: number; color: string; start: number; len: number; total: number; delay: number }) {
  const circ = 2 * Math.PI * r;
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = 0;
    p.value = withDelay(delay, withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }));
  }, [len, total]);
  const gap = total > 1 ? 3 : 0;
  const props = useAnimatedProps(() => {
    const L = Math.max(0, (len / total) * circ - gap) * p.value;
    return { strokeDasharray: [L, circ] as any };
  });
  return (
    <ACircle
      cx={0}
      cy={0}
      r={r}
      stroke={color}
      strokeWidth={stroke}
      fill="none"
      strokeLinecap="butt"
      animatedProps={props}
      transform={`rotate(${(start / total) * 360 - 90})`}
    />
  );
}

export function Donut({ data, size = 150, stroke = 20, center, sub }: { data: Slice[]; size?: number; stroke?: number; center?: string; sub?: string }) {
  const total = data.reduce((a, d) => a + d.value, 0) || 1;
  const r = (size - stroke) / 2;
  let acc = 0;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <G x={size / 2} y={size / 2}>
          <Circle r={r} stroke={C.field} strokeWidth={stroke} fill="none" />
          {data.map((d, i) => {
            const start = acc;
            acc += d.value;
            return <Arc key={d.label} r={r} stroke={stroke} color={d.color} start={start} len={d.value} total={total} delay={i * 90} />;
          })}
        </G>
      </Svg>
      {center ? (
        <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.x, fontSize: size / 8.5, color: C.ink }} numberOfLines={1} adjustsFontSizeToFit>
            {center}
          </Text>
          {sub ? <Text style={{ fontFamily: F.m, fontSize: 11, color: C.faint }}>{sub}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

export function Ring({ pct, size = 56, stroke = 7, color = C.mint, children }: { pct: number; size?: number; stroke?: number; color?: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withTiming(Math.max(0, Math.min(1, pct)), { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [pct]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: circ * (1 - p.value) }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <G x={size / 2} y={size / 2} rotation={-90}>
          <Circle r={r} stroke={C.field} strokeWidth={stroke} fill="none" />
          <ACircle r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={[circ, circ]} animatedProps={props} />
        </G>
      </Svg>
      {children}
    </View>
  );
}

/** Simple animated vertical bars, e.g. spending over the last months. */
export function Bars({ data, height = 90, color = C.mint, highlightLast = true }: { data: { label: string; value: number }[]; height?: number; color?: string; highlightLast?: boolean }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: height + 22 }}>
      {data.map((d, i) => (
        <BarCol key={d.label + i} h={(d.value / max) * height} label={d.label} color={highlightLast && i === data.length - 1 ? color : '#CDEFE8'} delay={i * 70} />
      ))}
    </View>
  );
}

function BarCol({ h, label, color, delay }: { h: number; label: string; color: string; delay: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(delay, withTiming(h, { duration: 650, easing: Easing.out(Easing.cubic) }));
  }, [h]);
  const a = useAnimatedStyle(() => ({ height: Math.max(4, v.value) }));
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Animated.View style={[{ width: 22, borderRadius: 8, backgroundColor: color }, a]} />
      <Text style={{ fontFamily: F.s, fontSize: 11, color: C.faint, marginTop: 6 }}>{label}</Text>
    </View>
  );
}
