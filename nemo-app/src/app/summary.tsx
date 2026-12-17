import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Donut } from '@/components/charts';
import Nemo from '@/components/Nemo';
import { Badge, Btn, Card, Header, Row, Screen, T } from '@/components/ui';
import { computeSummary } from '@/lib/finance';
import { money, monthKey, monthLabel, shiftMonth } from '@/lib/format';
import { useApp } from '@/lib/store';
import { C, F } from '@/lib/theme';

/** "Your month in money" — the screen the monthly notification opens. */
export default function MonthlySummary() {
  const { profile, incomes, txs, budgets, goals } = useApp();
  const cur = profile?.currency || 'INR';
  const m = (n: number) => money(n, cur);
  // last finished month that has data, else current
  const key = useMemo(() => {
    const prev = shiftMonth(monthKey(new Date()), -1);
    return txs.some((t) => t.date.startsWith(prev)) ? prev : monthKey(new Date());
  }, [txs]);
  const s = useMemo(() => computeSummary(profile, incomes, txs, budgets, goals, key), [profile, incomes, txs, budgets, goals, key]);
  const before = useMemo(() => computeSummary(profile, incomes, txs, budgets, goals, shiftMonth(key, -1)), [profile, incomes, txs, budgets, goals, key]);
  const biggest = s.monthTx.filter((t) => t.type === 'expense').sort((a, b) => b.amount - a.amount)[0];
  const change = before.actualSpent ? (s.actualSpent - before.actualSpent) / before.actualSpent : null;
  const tip = s.insights.find((i) => i.tone !== 'good') ?? s.insights[0];
  const kept = s.income - s.spent;

  const rows: [string, string, string?][] = [
    ['💰', 'Came in', m(s.income)],
    ['💸', 'Went out', m(s.spent)],
    [kept >= 0 ? '🌱' : '⚠️', kept >= 0 ? 'You kept' : 'Overspent by', m(Math.abs(kept))],
  ];

  return (
    <Screen>
      <Header title={`${monthLabel(key, true)} in money`} subtitle="Your monthly story from Nemo" />
      <Animated.View entering={FadeInDown.springify()} style={{ alignItems: 'center', marginTop: 6 }}>
        <Nemo size={130} mood={kept >= 0 ? 'joy' : 'worried'} jar={kept >= 0} />
        <T v="h2" center style={{ marginTop: 6 }}>{kept >= 0 ? (s.savingsRate >= 0.2 ? 'What a month! 🎉' : 'Solid month 👍') : 'A tight one — let’s fix it'}</T>
        {s.spentIsEstimate ? <View style={{ marginTop: 6 }}><Badge kind="estimate" label="Based on estimates — upload a statement for actuals" /></View> : null}
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(120).springify()}>
        <Card style={{ marginTop: 18, gap: 12 }}>
          {rows.map(([e, l, v]) => (
            <Row key={l} style={{ justifyContent: 'space-between' }}>
              <T v="sub">{e}  {l}</T>
              <T style={{ fontFamily: F.x, fontSize: 18, color: C.ink }}>{v}</T>
            </Row>
          ))}
          {s.income > 0 ? <T v="caption">Savings rate: {Math.round(s.savingsRate * 100)}%{s.savingsRate >= 0.2 ? ' — above the 20% sweet spot.' : ''}</T> : null}
        </Card>
      </Animated.View>

      {s.byCategory.length ? (
        <Animated.View entering={FadeInDown.delay(200).springify()}>
          <Card style={{ marginTop: 12 }}>
            <Row>
              <Donut data={s.byCategory.slice(0, 6).map((c) => ({ label: c.label, value: c.value, color: c.color }))} size={110} stroke={15} />
              <View style={{ flex: 1, marginLeft: 14, gap: 8 }}>
                <T v="bodyB">Top spend: {s.byCategory[0].emoji} {s.byCategory[0].label}</T>
                <T v="sub" style={{ fontSize: 13 }}>{m(s.byCategory[0].value)} · {Math.round(s.byCategory[0].pct * 100)}% of spending</T>
                {biggest ? <T v="sub" style={{ fontSize: 13 }}>Biggest single spend: {biggest.description} ({m(biggest.amount)})</T> : null}
              </View>
            </Row>
          </Card>
        </Animated.View>
      ) : null}

      <Animated.View entering={FadeInDown.delay(280).springify()}>
        <Row gap={10} style={{ marginTop: 12 }}>
          <Card style={{ flex: 1, padding: 14 }}>
            <T v="caption">vs last month</T>
            <T style={{ fontFamily: F.x, fontSize: 18, color: change == null ? C.faint : change > 0 ? C.coral : C.mintDark }}>
              {change == null ? '—' : `${change > 0 ? '▲' : '▼'} ${Math.abs(Math.round(change * 100))}%`}
            </T>
            <T v="caption">{change == null ? 'Not enough history' : change > 0 ? 'more spending' : 'less spending'}</T>
          </Card>
          <Card style={{ flex: 1, padding: 14 }}>
            <T v="caption">Subscriptions</T>
            <T style={{ fontFamily: F.x, fontSize: 18, color: C.ink }}>{m(s.subsTotal)}</T>
            <T v="caption">{s.subscriptions.length} active</T>
          </Card>
        </Row>
      </Animated.View>

      {tip ? (
        <Card style={{ marginTop: 12, backgroundColor: C.mintSoft, borderColor: '#C6EEE4' }}>
          <T v="label" color={C.mintDark}>Nemo's tip for next month</T>
          <T v="bodyB" style={{ marginTop: 6 }}>{tip.emoji} {tip.title}</T>
          <T v="sub" style={{ marginTop: 2 }}>{tip.body}</T>
        </Card>
      ) : null}
      <Btn title="Talk it through with Nemo" icon="chatbubble-ellipses" onPress={() => router.push({ pathname: '/nemo', params: { q: `Give me a quick review of my ${monthLabel(key, true)} and one thing to do better next month.` } })} style={{ marginTop: 18 }} />
    </Screen>
  );
}
