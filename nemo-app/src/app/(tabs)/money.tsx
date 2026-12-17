import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MonthSwitch, TxRow } from '@/components/bits';
import { Badge, Btn, Card, Chip, Empty, IconBtn, Press, Row, Seg, T } from '@/components/ui';
import { cat, FREQUENCIES, toMonthly } from '@/lib/categories';
import { dayLabel, money } from '@/lib/format';
import { useApp } from '@/lib/store';
import { C, F, R, shadow } from '@/lib/theme';

export default function Money() {
  const { summary: s, incomes, profile } = useApp();
  const cur = profile?.currency || 'INR';
  const [tab, setTab] = useState<'expense' | 'income'>('expense');
  const [filter, setFilter] = useState<string>('all');

  const list = useMemo(() => s.monthTx.filter((t) => t.type === tab && (filter === 'all' || t.category === filter)), [s.monthTx, tab, filter]);
  const cats = useMemo(() => {
    const m = new Map<string, number>();
    s.monthTx.filter((t) => t.type === tab).forEach((t) => m.set(t.category, (m.get(t.category) ?? 0) + t.amount));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [s.monthTx, tab]);
  const groups = useMemo(() => {
    const g: { day: string; total: number; items: typeof list }[] = [];
    for (const t of list) {
      const last = g[g.length - 1];
      if (last && last.day === t.date) {
        last.items.push(t);
        last.total += t.amount;
      } else g.push({ day: t.date, total: t.amount, items: [t] });
    }
    return g;
  }, [list]);
  const total = list.reduce((a, t) => a + t.amount, 0);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 140 }} showsVerticalScrollIndicator={false} stickyHeaderIndices={[1]}>
        <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
          <T v="h1">Money</T>
          <Row gap={8}>
            <IconBtn name="document-attach-outline" onPress={() => router.push('/statement')} />
          </Row>
        </Row>
        <View style={{ backgroundColor: C.bg, paddingTop: 12, paddingBottom: 8 }}>
          <Seg items={[{ key: 'expense', label: 'Expenses' }, { key: 'income', label: 'Income' }]} value={tab} onChange={(k) => { setTab(k); setFilter('all'); }} />
        </View>

        <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
          <MonthSwitch />
          <View style={{ alignItems: 'flex-end' }}>
            <T v="caption">{tab === 'expense' ? 'Spent' : 'Received'}{filter !== 'all' ? ` · ${cat(filter, tab).label}` : ''}</T>
            <T style={{ fontFamily: F.x, fontSize: 20, color: tab === 'income' ? C.mintDark : C.ink }}>{money(total, cur)}</T>
          </View>
        </Row>

        {tab === 'income' ? (
          <>
            <Row style={{ justifyContent: 'space-between', marginTop: 20, marginBottom: 10 }}>
              <T v="h3">Income sources</T>
              <Badge kind="estimate" label="Planned" />
            </Row>
            {incomes.length ? (
              <Card style={{ paddingVertical: 4 }}>
                {incomes.map((i) => {
                  const c = cat(i.source, 'income');
                  return (
                    <Press key={i.id} onPress={() => router.push(`/income?id=${i.id}`)} style={styles.row}>
                      <View style={[styles.ico, { backgroundColor: c.color + '22' }]}>
                        <T style={{ fontSize: 19 }}>{c.emoji}</T>
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Row gap={6}>
                          <T v="bodyB">{c.label}</T>
                          {i.is_primary ? <Badge kind="good" label="Primary" /> : null}
                        </Row>
                        <T v="caption">{FREQUENCIES.find((f) => f.key === i.frequency)?.label} · ≈ {money(toMonthly(i.amount, i.frequency), cur)}/mo</T>
                      </View>
                      <T v="bodyB">{money(i.amount, cur)}</T>
                    </Press>
                  );
                })}
              </Card>
            ) : (
              <Card>
                <Empty title="No income sources" body="Add your salary or other income so Nemo can plan your month." mood="thinking" size={80} />
              </Card>
            )}
            <Btn title="Add income source" kind="outline" icon="add" small onPress={() => router.push('/income')} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
            <T v="h3" style={{ marginTop: 24, marginBottom: 4 }}>Money received</T>
            <T v="caption" style={{ marginBottom: 10 }}>Actual credits from statements and your entries.</T>
          </>
        ) : cats.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, marginTop: 16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
            <Chip label="All" selected={filter === 'all'} onPress={() => setFilter('all')} />
            {cats.map(([k, v]) => {
              const c = cat(k);
              return <Chip key={k} emoji={c.emoji} label={`${c.label} · ${money(v, cur, { compact: true })}`} selected={filter === k} onPress={() => setFilter(filter === k ? 'all' : k)} />;
            })}
          </ScrollView>
        ) : null}

        {groups.length ? (
          groups.map((g) => (
            <Animated.View key={g.day} entering={FadeIn} layout={LinearTransition} style={{ marginTop: 16 }}>
              <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                <T v="label">{dayLabel(g.day)}</T>
                <T v="caption">{money(g.total, cur)}</T>
              </Row>
              <Card style={{ paddingVertical: 2 }}>
                {g.items.map((t) => <TxRow key={t.id} t={t} currency={cur} />)}
              </Card>
            </Animated.View>
          ))
        ) : (
          <Card style={{ marginTop: 16 }}>
            <Empty
              title={tab === 'expense' ? 'No expenses this month' : 'No money received yet'}
              body={tab === 'expense' ? 'Log a spend with + or upload a statement.' : 'Income from statements shows up here.'}
              action="Upload statement"
              onAction={() => router.push('/statement')}
              size={90}
            />
          </Card>
        )}
      </ScrollView>
      <Press onPress={() => router.push(`/tx?type=${tab}`)} style={styles.fab} accessibilityLabel="Add transaction">
        <Ionicons name="add" size={28} color={C.white} />
      </Press>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11 },
  ico: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  fab: { position: 'absolute', right: 20, bottom: 106, width: 58, height: 58, borderRadius: 29, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', ...shadow },
});
void R;
