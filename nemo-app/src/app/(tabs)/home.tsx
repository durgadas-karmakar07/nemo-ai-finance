import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MonthSwitch, SpeechBubble, Stat, TxRow } from '@/components/bits';
import { Bars, Donut, Ring } from '@/components/charts';
import Nemo from '@/components/Nemo';
import { Badge, Bar, Btn, Card, Empty, ErrorNote, Press, Row, SectionTitle, Skeleton, T } from '@/components/ui';
import { greeting, money } from '@/lib/format';
import { useApp } from '@/lib/store';
import { C, F, R, shadow } from '@/lib/theme';

export default function Home() {
  const { profile, summary: s, goals, loaded, loading, error, reload } = useApp();
  const [refreshing, setRefreshing] = useState(false);
  const cur = s.currency;
  const m = (n: number) => money(n, cur);
  const first = profile?.name?.split(' ')[0] || 'there';
  const lead = s.insights[0];

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  if (!loaded && !error) return <HomeSkeleton />;

  const heroLabel = s.isCurrent && s.safeToday != null ? 'Safe to spend today' : s.isCurrent ? 'Left this month' : 'Left after expenses';
  const heroValue = s.isCurrent && s.safeToday != null ? s.safeToday : s.available;
  const usedPct = s.budgetTotal ? Math.min(1.2, s.actualSpent / s.budgetTotal) : s.income ? Math.min(1.2, s.spent / s.income) : 0;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 130 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.mint} colors={[C.mintDark]} />}
      >
        {/* header */}
        <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
          <View>
            <T v="sub">{greeting()},</T>
            <T v="h1">{first} 👋</T>
          </View>
          <Press onPress={() => router.push('/me')} style={styles.avatar}>
            <T v="h3" color={C.white}>{first[0]?.toUpperCase()}</T>
          </Press>
        </Row>
        <Row style={{ marginTop: 14, justifyContent: 'space-between' }}>
          <MonthSwitch />
          {profile?.is_demo ? <Badge kind="info" label="Demo data" /> : null}
        </Row>
        {error ? <ErrorNote message={error} onRetry={reload} /> : null}

        {/* hero */}
        <Animated.View entering={FadeInDown.springify().damping(16)}>
          <LinearGradient colors={[C.heroA, C.heroB]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
            <View style={{ flex: 1 }}>
              <Row gap={6}>
                <T v="sub" color="#A9D9CF">{heroLabel}</T>
                <View style={[styles.estPill, { backgroundColor: s.spentIsEstimate || s.incomeIsEstimate ? '#F4B53F33' : '#34C8AD33' }]}>
                  <T style={{ fontFamily: F.b, fontSize: 10, color: s.spentIsEstimate || s.incomeIsEstimate ? '#FFD77A' : '#7FF0D8' }}>
                    {s.spentIsEstimate || s.incomeIsEstimate || (s.isCurrent && s.safeToday != null) ? 'ESTIMATE' : 'ACTUAL'}
                  </T>
                </View>
              </Row>
              <T style={styles.heroNum} numberOfLines={1} adjustsFontSizeToFit>
                {m(heroValue)}
              </T>
              <T v="sub" color="#CDE9E3" style={{ fontSize: 13 }}>
                {s.isCurrent && s.budgetTotal
                  ? `${m(Math.max(0, s.budgetLeft ?? 0))} left of ${m(s.budgetTotal)} · ${s.daysLeft} days to go`
                  : s.isCurrent
                    ? `Keeps 20% of income for savings · ${s.daysLeft} days to go`
                    : `${m(s.income)} in · ${m(s.spent)} out`}
              </T>
              <View style={{ marginTop: 14 }}>
                <Bar pct={usedPct} color={usedPct > 1 ? C.coral : usedPct > s.monthProgress + 0.08 ? C.coin : C.mint} track="#FFFFFF22" h={7} />
                {s.isCurrent ? <View style={[styles.pace, { left: `${s.monthProgress * 100}%` }]} /> : null}
              </View>
              <T v="caption" color="#9CC7BE" style={{ marginTop: 6 }}>
                {Math.round(usedPct * 100)}% used{s.isCurrent ? ` · ${Math.round(s.monthProgress * 100)}% of month gone` : ''}
              </T>
            </View>
            <View style={styles.heroNemo}>
              <Nemo size={92} mood={s.mood} onPress={() => router.push('/nemo')} />
            </View>
          </LinearGradient>
        </Animated.View>

        {/* stats */}
        <Animated.View entering={FadeInDown.delay(80).springify().damping(16)}>
          <Row gap={10} style={{ marginTop: 12 }}>
            <Stat label="Income" value={m(s.income)} estimate={s.incomeIsEstimate} icon="arrow-down-circle" color={C.mintDark} />
            <Stat label="Spent" value={m(s.spent)} estimate={s.spentIsEstimate} icon="arrow-up-circle" color={C.coral} />
            <Stat label="Savings" value={m(s.savings)} icon="shield-checkmark" color={C.violet} />
          </Row>
        </Animated.View>

        {/* Nemo says */}
        {lead ? (
          <Animated.View entering={FadeInDown.delay(140).springify().damping(16)}>
            <Row style={{ marginTop: 18, alignItems: 'flex-start' }}>
              <Nemo size={58} mood={lead.tone === 'warn' ? 'worried' : lead.tone === 'good' ? 'happy' : 'thinking'} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <SpeechBubble>
                  <T v="bodyB">{lead.emoji} {lead.title}</T>
                  <T v="sub" style={{ marginTop: 3 }}>{lead.body}</T>
                  {lead.ask ? (
                    <Press onPress={() => router.push({ pathname: '/nemo', params: { q: lead.ask } })} style={styles.askBtn}>
                      <Ionicons name="chatbubble-ellipses" size={14} color={C.mintDark} />
                      <T v="bodyB" color={C.mintDark} style={{ fontSize: 13, marginLeft: 6 }}>Ask Nemo about this</T>
                    </Press>
                  ) : null}
                </SpeechBubble>
              </View>
            </Row>
          </Animated.View>
        ) : null}

        {!s.hasData ? (
          <Card style={{ marginTop: 18 }}>
            <Empty title="Nemo needs a little info" body="Finish your money profile or upload a statement to see your dashboard come alive." action="Finish setup" onAction={() => router.push('/onboarding')} mood="thinking" />
          </Card>
        ) : null}

        {/* breakdown */}
        {s.byCategory.length ? (
          <>
            <SectionTitle title="Where it went" action="Details" onAction={() => router.push('/money')} />
            <Card>
              <Row style={{ alignItems: 'center' }}>
                <Donut data={s.byCategory.slice(0, 6).map((c) => ({ label: c.label, value: c.value, color: c.color }))} size={136} stroke={18} center={money(s.spent, cur, { compact: true })} sub={s.spentIsEstimate ? 'estimated' : 'spent'} />
                <View style={{ flex: 1, marginLeft: 16, gap: 9 }}>
                  {s.byCategory.slice(0, 5).map((c) => (
                    <Row key={c.key} style={{ justifyContent: 'space-between' }}>
                      <Row gap={7} style={{ flex: 1 }}>
                        <View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: c.color }} />
                        <T v="sub" numberOfLines={1} style={{ fontSize: 13, flex: 1 }}>{c.label}</T>
                      </Row>
                      <T v="bodyB" style={{ fontSize: 13 }}>{Math.round(c.pct * 100)}%</T>
                    </Row>
                  ))}
                </View>
              </Row>
              {s.spentIsEstimate ? (
                <Row gap={6} style={{ marginTop: 14 }}>
                  <Badge kind="estimate" />
                  <T v="caption" style={{ flex: 1 }}>From your onboarding answers. Upload a statement for actuals.</T>
                </Row>
              ) : null}
            </Card>
          </>
        ) : null}

        {/* budgets */}
        {s.catBudgets.length ? (
          <>
            <SectionTitle title="Budgets" action="Manage" onAction={() => router.push('/plan')} />
            <Card style={{ gap: 14 }}>
              {s.catBudgets.slice(0, 4).map((b) => (
                <View key={b.category}>
                  <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                    <T v="bodyB" style={{ fontSize: 14 }}>{b.emoji} {b.label}</T>
                    <T v="caption" color={b.pct > 1 ? C.coral : C.sub}>
                      {m(b.spent)} / {m(b.limit)}
                    </T>
                  </Row>
                  <Bar pct={b.pct} color={b.pct > 1 ? C.coral : b.pct > 0.8 ? C.coin : b.color} />
                </View>
              ))}
            </Card>
          </>
        ) : s.hasData ? (
          <Card style={{ marginTop: 18 }} onPress={() => router.push('/budget')}>
            <Row>
              <T style={{ fontSize: 26 }}>🎯</T>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <T v="bodyB">Set a monthly budget</T>
                <T v="sub" style={{ fontSize: 13 }}>Nemo can suggest one from your income in a tap.</T>
              </View>
              <Ionicons name="chevron-forward" size={18} color={C.faint} />
            </Row>
          </Card>
        ) : null}

        {/* goals */}
        <SectionTitle title="Savings goals" action={goals.length ? 'All goals' : 'Add goal'} onAction={() => router.push(goals.length ? '/plan?tab=goals' : '/goal')} />
        {goals.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 20 }} style={{ marginHorizontal: -20, paddingLeft: 20 }}>
            {goals.map((g) => {
              const pct = g.saved / g.target;
              return (
                <Card key={g.id} style={{ width: 150, padding: 14 }} onPress={() => router.push(`/goal?id=${g.id}`)}>
                  <Ring pct={pct} size={58} color={pct >= 1 ? C.coin : C.mint}>
                    <T style={{ fontSize: 22 }}>{g.emoji}</T>
                  </Ring>
                  <T v="bodyB" numberOfLines={1} style={{ marginTop: 10 }}>{g.name}</T>
                  <T v="caption">{m(g.saved)} of {money(g.target, cur, { compact: true })}</T>
                  <T v="bodyB" color={pct >= 1 ? '#B07A08' : C.mintDark} style={{ fontSize: 13, marginTop: 4 }}>{pct >= 1 ? 'Reached 🎉' : `${Math.round(pct * 100)}%`}</T>
                </Card>
              );
            })}
          </ScrollView>
        ) : (
          <Card onPress={() => router.push('/goal')}>
            <Row>
              <T style={{ fontSize: 26 }}>🐷</T>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <T v="bodyB">Start your first goal</T>
                <T v="sub" style={{ fontSize: 13 }}>Trip, gadget, emergency fund — Nemo tracks the progress.</T>
              </View>
              <Ionicons name="add-circle" size={24} color={C.mint} />
            </Row>
          </Card>
        )}

        {/* insights */}
        {s.insights.length > 1 ? (
          <>
            <SectionTitle title="Nemo noticed" />
            <View style={{ gap: 10 }}>
              {s.insights.slice(1).map((ins) => (
                <Card key={ins.id} onPress={ins.ask ? () => router.push({ pathname: '/nemo', params: { q: ins.ask } }) : undefined} style={{ padding: 14 }}>
                  <Row style={{ alignItems: 'flex-start' }}>
                    <View style={[styles.insIco, { backgroundColor: ins.tone === 'warn' ? C.coralSoft : ins.tone === 'good' ? C.mintSoft : C.field }]}>
                      <T style={{ fontSize: 18 }}>{ins.emoji}</T>
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <T v="bodyB" style={{ fontSize: 14 }}>{ins.title}</T>
                      <T v="sub" style={{ fontSize: 13, marginTop: 2 }}>{ins.body}</T>
                    </View>
                    {ins.ask ? <Ionicons name="chatbubble-ellipses-outline" size={17} color={C.mintDark} /> : null}
                  </Row>
                </Card>
              ))}
            </View>
          </>
        ) : null}

        {/* trend */}
        {s.trend.some((t) => t.value > 0) ? (
          <>
            <SectionTitle title="Spending trend" />
            <Card>
              <Bars data={s.trend} />
            </Card>
          </>
        ) : null}

        {/* recent */}
        <SectionTitle title="Recent activity" action={s.monthTx.length ? 'See all' : undefined} onAction={() => router.push('/money')} />
        <Card style={{ paddingVertical: 6 }}>
          {s.monthTx.length ? (
            s.monthTx.slice(0, 5).map((t) => <TxRow key={t.id} t={t} currency={cur} />)
          ) : (
            <Empty title="No transactions yet" body="Log a spend or upload your statement — Nemo will sort it for you." action="Upload statement" onAction={() => router.push('/statement')} size={90} />
          )}
        </Card>
      </ScrollView>

      <Press onPress={() => router.push('/tx')} style={styles.fab} accessibilityLabel="Add a transaction">
        <Ionicons name="add" size={28} color={C.white} />
      </Press>
      {loading && loaded ? <View style={styles.syncDot} /> : null}
    </SafeAreaView>
  );
}

function HomeSkeleton() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, paddingHorizontal: 20 }}>
      <Skeleton h={14} w={120} style={{ marginTop: 14 }} />
      <Skeleton h={28} w={180} style={{ marginTop: 8 }} />
      <Skeleton h={180} r={28} style={{ marginTop: 22 }} />
      <Row gap={10} style={{ marginTop: 12 }}>
        <Skeleton h={96} r={22} w="31%" />
        <Skeleton h={96} r={22} w="31%" />
        <Skeleton h={96} r={22} w="31%" />
      </Row>
      <View style={{ alignItems: 'center', marginTop: 40 }}>
        <Nemo size={90} mood="thinking" />
        <T v="sub" style={{ marginTop: 8 }}>Nemo is crunching your numbers…</T>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  hero: { marginTop: 16, borderRadius: R.xl, padding: 20, flexDirection: 'row', overflow: 'hidden', ...shadow },
  heroNum: { fontFamily: F.x, fontSize: 40, lineHeight: 50, letterSpacing: -1.5, color: C.white, marginTop: 4 },
  heroNemo: { position: 'absolute', right: -6, top: 4 },
  estPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  pace: { position: 'absolute', top: -3, width: 2, height: 13, borderRadius: 1, backgroundColor: '#FFFFFFAA' },
  askBtn: { flexDirection: 'row', alignItems: 'center', marginTop: 10, alignSelf: 'flex-start', backgroundColor: C.mintSoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: R.pill },
  insIco: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  fab: { position: 'absolute', right: 20, bottom: 106, width: 58, height: 58, borderRadius: 29, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', ...shadow },
  syncDot: { position: 'absolute', top: 54, right: 24, width: 8, height: 8, borderRadius: 4, backgroundColor: C.mint },
});
