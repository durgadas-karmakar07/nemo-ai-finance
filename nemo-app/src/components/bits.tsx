import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { cat } from '@/lib/categories';
import { dayLabel, money, monthKey, monthLabel, shiftMonth } from '@/lib/format';
import { useApp } from '@/lib/store';
import { C, F, R } from '@/lib/theme';
import type { Tx } from '@/lib/types';
import { Badge, Press, Row, T, tap } from './ui';

export function MonthSwitch() {
  const { month, setMonth } = useApp();
  const isNow = month === monthKey(new Date());
  return (
    <Row style={styles.month}>
      <Pressable hitSlop={10} onPress={() => { tap(); setMonth(shiftMonth(month, -1)); }} accessibilityLabel="Previous month">
        <Ionicons name="chevron-back" size={18} color={C.ink} />
      </Pressable>
      <T v="bodyB" style={{ marginHorizontal: 10, fontSize: 14 }}>{monthLabel(month, true)}</T>
      <Pressable hitSlop={10} disabled={isNow} onPress={() => { tap(); setMonth(shiftMonth(month, 1)); }} accessibilityLabel="Next month">
        <Ionicons name="chevron-forward" size={18} color={isNow ? C.line : C.ink} />
      </Pressable>
    </Row>
  );
}

export function TxRow({ t, currency, onPress }: { t: Tx; currency: string; onPress?: () => void }) {
  const c = cat(t.category, t.type);
  return (
    <Press onPress={onPress ?? (() => router.push(`/tx?id=${t.id}`))} style={styles.row}>
      <View style={[styles.ico, { backgroundColor: c.color + '22' }]}>
        <T style={{ fontSize: 19 }}>{c.emoji}</T>
      </View>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <T v="bodyB" numberOfLines={1}>{t.description || c.label}</T>
        <Row gap={6} style={{ marginTop: 2 }}>
          <T v="caption">{c.label} · {dayLabel(t.date)}</T>
          {t.source === 'statement' ? <Ionicons name="document-text-outline" size={12} color={C.faint} /> : null}
        </Row>
      </View>
      <T v="bodyB" style={{ fontFamily: F.b }} color={t.type === 'income' ? C.mintDark : C.ink}>
        {t.type === 'income' ? '+' : '−'}
        {money(t.amount, currency).replace('−', '')}
      </T>
    </Press>
  );
}

export function Stat({ label, value, estimate, color, icon }: { label: string; value: string; estimate?: boolean; color?: string; icon: keyof typeof Ionicons.glyphMap }) {
  return (
    <View style={styles.stat}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={[styles.statIco, { backgroundColor: (color ?? C.mint) + '1F' }]}>
          <Ionicons name={icon} size={15} color={color ?? C.mintDark} />
        </View>
        <Badge kind={estimate ? 'estimate' : 'actual'} label={estimate ? 'Est.' : 'Actual'} />
      </Row>
      <T v="caption" style={{ marginTop: 10 }}>{label}</T>
      <T v="h3" numberOfLines={1} adjustsFontSizeToFit style={{ marginTop: 2, fontFamily: F.x, fontSize: 17 }}>{value}</T>
    </View>
  );
}

export function SpeechBubble({ children, tail = 'left' }: { children: React.ReactNode; tail?: 'left' | 'top' }) {
  return (
    <View style={[styles.bubble, tail === 'top' && { borderTopLeftRadius: R.lg }]}>
      {tail === 'left' ? <View style={styles.tail} /> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  month: { backgroundColor: C.card, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: C.line, alignSelf: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11 },
  ico: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  stat: { flex: 1, backgroundColor: C.card, borderRadius: R.lg, padding: 14, borderWidth: 1, borderColor: C.line },
  statIco: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  bubble: { backgroundColor: C.card, borderRadius: R.lg, borderTopLeftRadius: 6, padding: 14, borderWidth: 1, borderColor: C.line, flex: 1 },
  tail: { position: 'absolute', left: -7, top: 14, width: 14, height: 14, backgroundColor: C.card, borderLeftWidth: 1, borderBottomWidth: 1, borderColor: C.line, transform: [{ rotate: '45deg' }] },
});
