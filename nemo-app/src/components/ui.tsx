import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, F, R, shadow, softShadow } from '@/lib/theme';
import Nemo, { type Mood } from './Nemo';

export const tap = (style: 'light' | 'medium' | 'success' | 'warning' = 'light') => {
  if (style === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  else if (style === 'warning') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  else Haptics.impactAsync(style === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

type V = 'display' | 'h1' | 'h2' | 'h3' | 'body' | 'bodyB' | 'sub' | 'caption' | 'label';
const TV: Record<V, TextStyle> = {
  display: { fontFamily: F.x, fontSize: 34, letterSpacing: -1, color: C.ink },
  h1: { fontFamily: F.x, fontSize: 26, letterSpacing: -0.6, color: C.ink },
  h2: { fontFamily: F.b, fontSize: 20, letterSpacing: -0.3, color: C.ink },
  h3: { fontFamily: F.b, fontSize: 16, color: C.ink },
  body: { fontFamily: F.m, fontSize: 15, lineHeight: 22, color: C.ink },
  bodyB: { fontFamily: F.s, fontSize: 15, lineHeight: 22, color: C.ink },
  sub: { fontFamily: F.m, fontSize: 14, lineHeight: 20, color: C.sub },
  caption: { fontFamily: F.m, fontSize: 12, color: C.faint },
  label: { fontFamily: F.b, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: C.faint },
};

export function T({ v = 'body', style, color, center, ...p }: TextProps & { v?: V; color?: string; center?: boolean }) {
  return <Text {...p} style={[TV[v], color ? { color } : null, center ? { textAlign: 'center' } : null, style]} />;
}

export function Screen({ children, scroll = true, pad = true, style, edges }: { children: ReactNode; scroll?: boolean; pad?: boolean; style?: StyleProp<ViewStyle>; edges?: ('top' | 'bottom')[] }) {
  const inner = pad ? { paddingHorizontal: 20 } : null;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={edges ?? ['top']}>
      {scroll ? (
        <ScrollView contentContainerStyle={[inner, { paddingBottom: 120 }, style]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, inner, style]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (onPress)
    return (
      <Press onPress={onPress} style={[s.card, style]}>
        {children}
      </Press>
    );
  return <View style={[s.card, style]}>{children}</View>;
}

/** Pressable with a springy scale + haptic tick. */
// Layout keys must sit on the outer Pressable: a `flex` on the inner view would
// collapse it to zero size inside an auto-sized Pressable (invisible buttons).
const OUTER_KEYS = ['flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'width', 'minWidth', 'maxWidth', 'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical', 'position', 'top', 'bottom', 'left', 'right', 'zIndex'] as const;

export function Press({ children, style, onPress, haptic = true, disabled, ...p }: PressableProps & { style?: StyleProp<ViewStyle>; haptic?: boolean; children: ReactNode }) {
  const sc = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: sc.value }] }));
  const flat: Record<string, any> = { ...(StyleSheet.flatten(style) ?? {}) };
  const outer: Record<string, any> = {};
  for (const k of OUTER_KEYS) {
    if (flat[k] !== undefined) {
      outer[k] = flat[k];
      delete flat[k];
    }
  }
  const inner: ViewStyle = { ...flat, ...(outer.flex != null || outer.flexGrow != null ? { flexGrow: 1 } : null) };
  return (
    <Pressable
      {...p}
      style={outer}
      disabled={disabled}
      onPressIn={() => (sc.value = withSpring(0.96, { damping: 15, stiffness: 400 }))}
      onPressOut={() => (sc.value = withSpring(1, { damping: 12, stiffness: 300 }))}
      onPress={(e) => {
        if (haptic) tap();
        onPress?.(e);
      }}
    >
      <Animated.View style={[inner, a, disabled ? { opacity: 0.5 } : null]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Btn({
  title,
  onPress,
  kind = 'primary',
  loading,
  disabled,
  icon,
  style,
  small,
}: {
  title: string;
  onPress?: () => void;
  kind?: 'primary' | 'mint' | 'ghost' | 'outline' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
}) {
  const bg = { primary: C.ink, mint: C.mint, ghost: 'transparent', outline: C.card, danger: C.coralSoft }[kind];
  const fg = { primary: C.white, mint: C.ink, ghost: C.ink, outline: C.ink, danger: C.coral }[kind];
  return (
    <Press
      onPress={loading || disabled ? undefined : onPress}
      disabled={disabled}
      style={[
        s.btn,
        { backgroundColor: bg, height: small ? 42 : 54, paddingHorizontal: small ? 16 : 22 },
        kind === 'outline' && { borderWidth: 1.5, borderColor: C.line },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={small ? 16 : 19} color={fg} style={{ marginRight: 8 }} />}
          <Text style={{ fontFamily: F.b, fontSize: small ? 14 : 16, color: fg }}>{title}</Text>
        </>
      )}
    </Press>
  );
}

export function Chip({ label, selected, onPress, emoji, style }: { label: string; selected?: boolean; onPress?: () => void; emoji?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Press onPress={onPress} style={[s.chip, selected && { backgroundColor: C.ink, borderColor: C.ink }, style]}>
      {emoji ? <Text style={{ fontSize: 15, marginRight: 6 }}>{emoji}</Text> : null}
      <Text style={{ fontFamily: F.s, fontSize: 14, color: selected ? C.white : C.ink }}>{label}</Text>
    </Press>
  );
}

export function Field({ label, error, prefix, style, ...p }: TextInputProps & { label?: string; error?: string | null; prefix?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ marginBottom: 14 }, style]}>
      {label ? <T v="label" style={{ marginBottom: 8 }}>{label}</T> : null}
      <View style={[s.field, error ? { borderColor: C.coral } : null]}>
        {prefix ? <Text style={{ fontFamily: F.b, fontSize: 16, color: C.sub, marginRight: 6 }}>{prefix}</Text> : null}
        <TextInput placeholderTextColor={C.faint} {...p} style={{ flex: 1, fontFamily: F.s, fontSize: 16, color: C.ink, paddingVertical: 0 }} />
      </View>
      {error ? <T v="caption" color={C.coral} style={{ marginTop: 6 }}>{error}</T> : null}
    </View>
  );
}

/** Distinguishes real numbers from estimates everywhere money is shown. */
export function Badge({ kind, label }: { kind: 'actual' | 'estimate' | 'warn' | 'good' | 'info'; label?: string }) {
  const map = {
    actual: { bg: C.mintSoft, fg: C.mintDark, t: 'Actual', i: 'checkmark-circle' as const },
    estimate: { bg: C.coinSoft, fg: '#9A6A06', t: 'Estimate', i: 'analytics' as const },
    warn: { bg: C.coralSoft, fg: C.coral, t: 'Heads up', i: 'alert-circle' as const },
    good: { bg: C.mintSoft, fg: C.mintDark, t: 'On track', i: 'sparkles' as const },
    info: { bg: '#EAF2FE', fg: '#2F7FD0', t: 'Info', i: 'information-circle' as const },
  }[kind];
  return (
    <View style={[s.badge, { backgroundColor: map.bg }]}>
      <Ionicons name={map.i} size={11} color={map.fg} />
      <Text style={{ fontFamily: F.b, fontSize: 10.5, color: map.fg, marginLeft: 3 }}>{label ?? map.t}</Text>
    </View>
  );
}

export function Bar({ pct, color = C.mint, h = 8, track = C.field }: { pct: number; color?: string; h?: number; track?: string }) {
  const w = useSharedValue(0);
  useEffect(() => {
    w.value = withTiming(Math.max(0, Math.min(1, pct)), { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [pct]);
  const a = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  return (
    <View style={{ height: h, borderRadius: h, backgroundColor: track, overflow: 'hidden' }}>
      <Animated.View style={[{ height: h, borderRadius: h, backgroundColor: color }, a]} />
    </View>
  );
}

export function Skeleton({ h = 16, w = '100%', r = 10, style }: { h?: number; w?: number | `${number}%`; r?: number; style?: StyleProp<ViewStyle> }) {
  const o = useSharedValue(0.5);
  useEffect(() => {
    o.value = withRepeat(withTiming(1, { duration: 750 }), -1, true);
  }, []);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ height: h, width: w, borderRadius: r, backgroundColor: '#ECE6DA' }, a, style]} />;
}

export function Empty({ title, body, action, onAction, mood = 'sleepy', size = 110 }: { title: string; body?: string; action?: string; onAction?: () => void; mood?: Mood; size?: number }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 28, paddingHorizontal: 20 }}>
      <Nemo size={size} mood={mood} />
      <T v="h3" center style={{ marginTop: 12 }}>{title}</T>
      {body ? <T v="sub" center style={{ marginTop: 6, maxWidth: 280 }}>{body}</T> : null}
      {action ? <Btn title={action} onPress={onAction} small kind="mint" style={{ marginTop: 16 }} /> : null}
    </View>
  );
}

export function Header({ title, back = true, right, subtitle }: { title?: string; back?: boolean; right?: ReactNode; subtitle?: string }) {
  return (
    <View style={s.header}>
      {back ? (
        <Press onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} style={s.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={C.ink} />
        </Press>
      ) : (
        <View style={{ width: 4 }} />
      )}
      <View style={{ flex: 1, marginHorizontal: 10 }}>
        {title ? <T v="h2" numberOfLines={1}>{title}</T> : null}
        {subtitle ? <T v="caption">{subtitle}</T> : null}
      </View>
      {right}
    </View>
  );
}

export function IconBtn({ name, onPress, color = C.ink, bg = C.card }: { name: keyof typeof Ionicons.glyphMap; onPress?: () => void; color?: string; bg?: string }) {
  return (
    <Press onPress={onPress} style={[s.iconBtn, { backgroundColor: bg }]}>
      <Ionicons name={name} size={20} color={color} />
    </Press>
  );
}

export function Seg<K extends string>({ items, value, onChange }: { items: { key: K; label: string }[]; value: K; onChange: (k: K) => void }) {
  return (
    <View style={s.seg}>
      {items.map((it) => (
        <Pressable
          key={it.key}
          onPress={() => {
            tap();
            onChange(it.key);
          }}
          style={[s.segItem, value === it.key && s.segOn]}
        >
          <Text style={{ fontFamily: F.b, fontSize: 14, color: value === it.key ? C.ink : C.sub }}>{it.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Row({ children, style, gap = 0 }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: 26, marginBottom: 12 }}>
      <T v="h3">{title}</T>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10}>
          <T v="bodyB" color={C.mintDark} style={{ fontSize: 14 }}>{action}</T>
        </Pressable>
      ) : null}
    </Row>
  );
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={s.error}>
      <Ionicons name="cloud-offline-outline" size={18} color={C.coral} />
      <T v="sub" color={C.coral} style={{ flex: 1, marginLeft: 8 }}>{message}</T>
      {onRetry ? (
        <Pressable onPress={onRetry} hitSlop={8}>
          <T v="bodyB" color={C.coral}>Retry</T>
        </Pressable>
      ) : null}
    </View>
  );
}

export const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: R.lg, padding: 18, borderWidth: 1, borderColor: C.line, ...softShadow },
  btn: { borderRadius: R.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderRadius: R.pill, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.line },
  field: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: R.md, borderWidth: 1.5, borderColor: C.line, paddingHorizontal: 16, height: 54 },
  badge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 7, paddingVertical: 3, borderRadius: R.pill, alignSelf: 'flex-start' },
  header: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  iconBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  seg: { flexDirection: 'row', backgroundColor: C.field, borderRadius: R.pill, padding: 4 },
  segItem: { flex: 1, height: 38, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: C.card, ...shadow },
  error: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.coralSoft, borderRadius: R.md, padding: 12, marginVertical: 8 },
});
