import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MonthSwitch } from '@/components/bits';
import { Ring } from '@/components/charts';
import Nemo from '@/components/Nemo';
import { Badge, Bar, Btn, Card, Chip, Empty, IconBtn, Press, Row, SectionTitle, Seg, T } from '@/components/ui';
import { EXPENSE_CATS, cat } from '@/lib/categories';
import { money, monthLabel } from '@/lib/format';
import { useApp } from '@/lib/store';
import { C, F, R } from '@/lib/theme';
import type { Goal } from '@/lib/types';

export default function Plan() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<'budget' | 'goals'>(params.tab === 'goals' ? 'goals' : 'budget');
  useEffect(() => {
    if (params.tab === 'goals' || params.tab === 'budget') setTab(params.tab);
  }, [params.tab]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 140 }} showsVerticalScrollIndicator={false}>
        <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
          <T v="h1">Plan</T>
          <IconBtn name={tab === 'budget' ? 'options-outline' : 'add'} onPress={() => router.push(tab === 'budget' ? '/budget' : '/goal')} />
        </Row>
        <View style={{ marginTop: 12 }}>
          <Seg items={[{ key: 'budget', label: 'Budget' }, { key: 'goals', label: 'Savings goals' }]} value={tab} onChange={setTab} />
        </View>
        {tab === 'budget' ? <BudgetView /> : <GoalsView />}
      </ScrollView>
    </SafeAreaView>
  );
}

function BudgetView() {
  const { summary: s, profile } = useApp();
  const cur = s.currency;
  const m = (n: number) => money(n, cur);
  const projected = s.isCurrent && s.monthProgress > 0.05 ? s.actualSpent / s.monthProgress : s.actualSpent;
  const unbudgeted = s.byCategory.filter((c) => !s.catBudgets.some((b) => b.category === c.key) && !s.spentIsEstimate);

  // 50/30/20 paycheck split
  const needsKeys = ['Housing', 'Groceries', 'Transport', 'Bills', 'Healthcare', 'Debt'];
  const needs = s.byCategory.filter((c) => needsKeys.includes(c.key)).reduce((a, c) => a + c.value, 0);
  const wants = s.spent - needs;
  const saved = Math.max(0, s.income - s.spent);

  return (
    <Animated.View entering={FadeInDown.springify().damping(16)}>
      <Row style={{ marginTop: 16 }}>
        <MonthSwitch />
      </Row>
      {s.budgetTotal ? (
        <Card style={{ marginTop: 14 }}>
          <Row>
            <Ring pct={s.budgetPct ?? 0} size={118} stroke={12} color={(s.budgetPct ?? 0) > 1 ? C.coral : (s.budgetPct ?? 0) > s.monthProgress + 0.08 ? C.coin : C.mint}>
              <T style={{ fontFamily: F.x, fontSize: 24, color: C.ink }}>{Math.round((s.budgetPct ?? 0) * 100)}%</T>
              <T v="caption">used</T>
            </Ring>
            <View style={{ flex: 1, marginLeft: 18, gap: 8 }}>
              <View>
                <T v="caption">Monthly budget</T>
                <T v="h3">{m(s.budgetTotal)}</T>
              </View>
              <View>
                <T v="caption">Spent</T>
                <T v="h3">{m(s.actualSpent)}</T>
              </View>
              <View>
                <T v="caption">{(s.budgetLeft ?? 0) >= 0 ? 'Left' : 'Over by'}</T>
                <T v="h3" color={(s.budgetLeft ?? 0) >= 0 ? C.mintDark : C.coral}>{m(Math.abs(s.budgetLeft ?? 0))}</T>
              </View>
            </View>
          </Row>
          {s.isCurrent ? (
            <Row style={[styles.pace, { backgroundColor: projected > s.budgetTotal ? C.coralSoft : C.mintSoft }]}>
              <Nemo size={40} mood={projected > s.budgetTotal ? 'worried' : 'happy'} interactive={false} />
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Row gap={6}><T v="bodyB" style={{ fontSize: 13 }}>At this pace: {m(projected)}</T><Badge kind="estimate" /></Row>
                <T v="caption" color={C.sub}>
                  {projected > s.budgetTotal ? `≈ ${m(projected - s.budgetTotal)} over by month end. Aim for ${m(Math.max(0, s.safeToday ?? 0))}/day.` : `≈ ${m(s.budgetTotal - projected)} to spare by ${monthLabel(s.month)} end. Nice!`}
                </T>
              </View>
            </Row>
          ) : null}
        </Card>
      ) : (
        <Card style={{ marginTop: 14 }}>
          <Empty title="No budget yet" body={s.income ? `Nemo can suggest one from your ${m(s.income)} income in one tap.` : 'Set a monthly limit and Nemo will keep an eye on it.'} action="Create my budget" onAction={() => router.push('/budget')} mood="thinking" size={90} />
        </Card>
      )}

      {s.catBudgets.length ? (
        <>
          <SectionTitle title="By category" action="Edit" onAction={() => router.push('/budget')} />
          <Card style={{ gap: 16 }}>
            {s.catBudgets.map((b) => (
              <Press key={b.category} onPress={() => router.push('/budget')} haptic={false}>
                <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                  <T v="bodyB" style={{ fontSize: 14 }}>{b.emoji} {b.label}</T>
                  <T v="caption" color={b.pct > 1 ? C.coral : C.sub}>{b.left >= 0 ? `${m(b.left)} left` : `${m(-b.left)} over`}</T>
                </Row>
                <Bar pct={b.pct} color={b.pct > 1 ? C.coral : b.pct > 0.8 ? C.coin : b.color} />
                <T v="caption" style={{ marginTop: 4 }}>{m(b.spent)} of {m(b.limit)}</T>
              </Press>
            ))}
          </Card>
        </>
      ) : null}

      {unbudgeted.length && s.catBudgets.length ? (
        <>
          <SectionTitle title="No limit set" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {unbudgeted.map((c) => <Chip key={c.key} emoji={c.emoji} label={`${c.label} · ${m(c.value)}`} onPress={() => router.push('/budget')} />)}
          </View>
        </>
      ) : null}

      {s.income > 0 ? (
        <>
          <SectionTitle title="Your paycheck, split" />
          <Card style={{ gap: 14 }}>
            <T v="sub" style={{ fontSize: 13 }}>A simple guide: 50% needs, 30% wants, 20% savings. Here's you{s.spentIsEstimate ? ' (estimated)' : ''}:</T>
            {[
              { k: 'Needs', v: needs, target: 0.5, color: C.violet },
              { k: 'Wants', v: Math.max(0, wants), target: 0.3, color: C.coin },
              { k: 'Savings', v: saved, target: 0.2, color: C.mint },
            ].map((x) => (
              <View key={x.k}>
                <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                  <T v="bodyB" style={{ fontSize: 14 }}>{x.k}</T>
                  <T v="caption">{m(x.v)} · {Math.round((x.v / s.income) * 100)}% <T v="caption" color={C.faint}>(goal {x.target * 100}%)</T></T>
                </Row>
                <Bar pct={x.v / s.income / (x.target * 2)} color={x.color} />
              </View>
            ))}
          </Card>
        </>
      ) : null}
      {profile?.is_demo ? null : null}
    </Animated.View>
  );
}

function GoalsView() {
  const { goals, saveGoal, profile } = useApp();
  const cur = profile?.currency || 'INR';
  if (!goals.length)
    return (
      <Card style={{ marginTop: 16 }}>
        <Empty title="Dream a little" body="A trip, a gadget, an emergency fund — give it a name and Nemo will cheer you on." action="Create a goal" onAction={() => router.push('/goal')} mood="joy" />
      </Card>
    );
  const totalSaved = goals.reduce((a, g) => a + g.saved, 0);
  const totalTarget = goals.reduce((a, g) => a + g.target, 0);
  return (
    <Animated.View entering={FadeInDown.springify().damping(16)}>
      <Card style={{ marginTop: 16, backgroundColor: C.ink, borderColor: C.ink }}>
        <Row>
          <View style={{ flex: 1 }}>
            <T v="caption" color="#9CC7BE">Saved across goals</T>
            <T style={{ fontFamily: F.x, fontSize: 28, color: C.white }}>{money(totalSaved, cur)}</T>
            <T v="caption" color="#9CC7BE">of {money(totalTarget, cur)} · {Math.round((totalSaved / totalTarget) * 100)}%</T>
          </View>
          <Nemo size={80} mood="happy" jar />
        </Row>
      </Card>
      <View style={{ gap: 12, marginTop: 14 }}>
        {goals.map((g) => <GoalCard key={g.id} g={g} currency={cur} onAdd={(n) => saveGoal({ ...g, saved: g.saved + n })} />)}
      </View>
      <Btn title="Add another goal" kind="outline" icon="add" onPress={() => router.push('/goal')} style={{ marginTop: 14 }} />
    </Animated.View>
  );
}

function GoalCard({ g, currency, onAdd }: { g: Goal; currency: string; onAdd: (n: number) => void }) {
  const pct = g.saved / g.target;
  const left = Math.max(0, g.target - g.saved);
  let perMonth: number | null = null;
  let when = '';
  if (g.deadline && left > 0) {
    const d = new Date(g.deadline + 'T00:00:00');
    const months = Math.max(1, (d.getFullYear() - new Date().getFullYear()) * 12 + d.getMonth() - new Date().getMonth());
    perMonth = left / months;
    when = monthLabel(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  const step = g.target >= 100000 ? [2000, 5000, 10000] : g.target >= 20000 ? [500, 1000, 2500] : [100, 250, 500];
  return (
    <Animated.View layout={LinearTransition}>
      <Card onPress={() => router.push(`/goal?id=${g.id}`)}>
        <Row>
          <Ring pct={pct} size={64} color={pct >= 1 ? C.coin : C.mint}>
            <T style={{ fontSize: 24 }}>{g.emoji}</T>
          </Ring>
          <View style={{ flex: 1, marginLeft: 14 }}>
            <T v="bodyB">{g.name}</T>
            <T v="sub" style={{ fontSize: 13 }}>{money(g.saved, currency)} of {money(g.target, currency)}</T>
            {pct >= 1 ? (
              <T v="bodyB" color="#B07A08" style={{ fontSize: 13, marginTop: 2 }}>Goal reached! 🎉</T>
            ) : perMonth ? (
              <Row gap={6} style={{ marginTop: 2 }}>
                <T v="caption" color={C.mintDark}>Save {money(perMonth, currency)}/mo to hit it by {when}</T>
              </Row>
            ) : (
              <T v="caption" style={{ marginTop: 2 }}>{money(left, currency)} to go</T>
            )}
          </View>
          <T style={{ fontFamily: F.x, fontSize: 18, color: pct >= 1 ? '#B07A08' : C.ink }}>{Math.round(pct * 100)}%</T>
        </Row>
        {pct < 1 ? (
          <Row gap={8} style={{ marginTop: 14 }}>
            {step.map((n) => (
              <Press key={n} onPress={() => onAdd(n)} style={styles.add}>
                <Ionicons name="add" size={14} color={C.mintDark} />
                <T v="bodyB" color={C.mintDark} style={{ fontSize: 13 }}>{money(n, currency, { compact: true })}</T>
              </Press>
            ))}
          </Row>
        ) : null}
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pace: { marginTop: 16, borderRadius: R.md, padding: 10, alignItems: 'center' },
  add: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.mintSoft, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
});
void EXPENSE_CATS;
void cat;
