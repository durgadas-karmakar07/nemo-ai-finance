import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import * as Speech from 'expo-speech';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import Animated, { FadeInDown, FadeInRight, FadeOutLeft } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SpeechBubble } from '@/components/bits';
import Nemo, { type Mood } from '@/components/Nemo';
import { Btn, Card, Chip, ErrorNote, Field, Press, Row, T, tap } from '@/components/ui';
import { MicButton, useVoice, VoiceHint } from '@/components/VoiceButton';
import { EXPENSE_CATS, FREQUENCIES, INCOME_CATS, toMonthly } from '@/lib/categories';
import { money, parseAmount, SYMBOLS } from '@/lib/format';
import { scheduleReminders } from '@/lib/notifications';
import { useApp } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { C, F, R } from '@/lib/theme';

type Key = 'about' | 'income' | 'expenses' | 'savings' | 'goals' | 'statement';
const SECTIONS: { key: Key; title: string; say: string; mood: Mood; example: string }[] = [
  { key: 'about', title: 'About you', say: "Let's start simple. Tell me a little about you.", mood: 'wave', example: "I'm Riya, 27, working as a software engineer" },
  { key: 'income', title: 'Income', say: 'What lands in your account? Your take-home pay is perfect.', mood: 'happy', example: 'I get 65 thousand salary monthly and about 10k from freelancing' },
  { key: 'expenses', title: 'Spending', say: 'Roughly where does it go each month? Ballparks are totally fine.', mood: 'thinking', example: 'Rent is 16k, groceries 5k, food delivery around 4k, Netflix and Spotify' },
  { key: 'savings', title: 'Savings & debt', say: 'Any savings set aside, or loans I should plan around?', mood: 'thinking', example: 'I have 80k saved and a bike loan EMI of 4200' },
  { key: 'goals', title: 'Goals', say: 'What would make you feel great about money this year?', mood: 'joy', example: 'I want to build savings and stop overspending on food' },
  { key: 'statement', title: 'Statement', say: 'Want me to read your bank statement? I’ll replace estimates with your real numbers.', mood: 'happy', example: '' },
];

const AGES = ['18–24', '25–34', '35–44', '45–54', '55+'];
const JOBS = ['Salaried', 'Self-employed', 'Freelancer', 'Student', 'Business owner', 'Not working'];
const GOALS = ['Build savings', 'Reduce unnecessary spending', 'Manage monthly expenses', 'Reduce debt', 'Save for a major purchase', 'Improve overall financial wellness'];
const PAINS = ['Difficulty saving money', 'Spending more than planned', 'Not knowing how to allocate a paycheck', 'Difficulty managing expenses', 'Not having a clear financial plan'];
const SPLIT: Record<string, number> = { Housing: 0.28, Groceries: 0.09, Transport: 0.05, Bills: 0.04, Food: 0.06, Shopping: 0.06, Entertainment: 0.03, Subscriptions: 0.02, Healthcare: 0.03, Other: 0.04 };

type Draft = {
  name: string; age: string; job: string; occupation: string;
  incAmount: string; incFreq: string; incSource: string; extras: { source: string; amount: string }[];
  exp: Record<string, string>;
  savings: string; debt: string; emi: string; other: string;
  goals: string[]; pains: string[];
};

const str = (n: any) => (n ? String(Math.round(Number(n))) : '');

export default function Onboarding() {
  const params = useLocalSearchParams<{ section?: Key; edit?: string; step?: string }>();
  const edit = params.edit === '1';
  const { profile, incomes, updateProfile, reload, summary, showToast } = useApp();
  const cur = profile?.currency || 'INR';
  const sym = SYMBOLS[cur] ?? '';

  const [draft, setDraft] = useState<Draft | null>(null);
  const [idx, setIdx] = useState(0);
  const [finish, setFinish] = useState(params.step === 'finish');
  const [voice, setVoice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [heard, setHeard] = useState<string | null>(null);

  // hydrate once the profile arrives
  useEffect(() => {
    if (!profile || draft) return;
    const primary = incomes.find((i) => i.is_primary) ?? incomes[0];
    setDraft({
      name: profile.name ?? '', age: profile.age_range ?? '', job: profile.employment ?? '', occupation: profile.occupation ?? '',
      incAmount: str(primary?.amount), incFreq: primary?.frequency ?? 'monthly', incSource: primary?.source ?? 'Salary',
      extras: incomes.filter((i) => i !== primary).map((i) => ({ source: i.source, amount: str(i.amount) })),
      exp: Object.fromEntries(EXPENSE_CATS.filter((c) => c.key !== 'Debt').map((c) => [c.key, str(profile.expected_expenses?.[c.key])])),
      savings: str(profile.current_savings), debt: str(profile.total_debt), emi: str(profile.monthly_debt_payment), other: str(profile.other_commitments),
      goals: profile.goals ?? [], pains: profile.challenges ?? [],
    });
    voiceSet(!!profile.onboarding?.voice);
    if (params.section) setIdx(Math.max(0, SECTIONS.findIndex((s) => s.key === params.section)));
    else if (!finish) {
      const done = profile.onboarding?.done ?? [];
      const first = SECTIONS.findIndex((s) => !done.includes(s.key));
      if (first === -1) setFinish(true);
      else setIdx(first);
    }
  }, [profile, incomes]);

  function voiceSet(v: boolean) {
    setVoice(v);
  }

  const sec = SECTIONS[idx];
  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));

  // Nemo reads the question aloud in voice mode
  useEffect(() => {
    if (voice && sec && !finish) {
      Speech.stop();
      Speech.speak(sec.say, { language: 'en-IN', rate: 1.02, pitch: 1.15 });
    }
    return () => {
      Speech.stop();
    };
  }, [idx, voice, finish]);

  const v = useVoice(
    sec?.key ?? 'about',
    ({ transcript, data }) => {
      setHeard(transcript);
      setErr(null);
      applyVoice(sec.key, data ?? {});
      tap('success');
    },
    (m) => setErr(m),
  );

  function applyVoice(key: Key, d: any) {
    if (!draft) return;
    if (key === 'about') set({ name: d.name || draft.name, age: d.ageRange || draft.age, job: d.employment || draft.job, occupation: d.occupation || draft.occupation });
    if (key === 'income' && Array.isArray(d.incomes) && d.incomes.length) {
      const [p, ...rest] = d.incomes;
      set({ incAmount: str(p.amount) || draft.incAmount, incFreq: p.frequency || 'monthly', incSource: p.source || 'Salary', extras: rest.map((r: any) => ({ source: r.source || 'Other', amount: str(r.amount) })) });
    }
    if (key === 'expenses') {
      const exp = { ...draft.exp };
      for (const k of Object.keys(exp)) if (d[k]) exp[k] = str(d[k]);
      set({ exp });
    }
    if (key === 'savings') set({ savings: str(d.currentSavings) || draft.savings, debt: str(d.totalDebt) || draft.debt, emi: str(d.monthlyDebtPayment) || draft.emi, other: str(d.otherCommitments) || draft.other });
    if (key === 'goals') set({ goals: d.goals?.length ? d.goals : draft.goals, pains: d.challenges?.length ? d.challenges : draft.pains });
  }

  const monthlyIncome = useMemo(() => {
    if (!draft) return 0;
    return toMonthly(parseAmount(draft.incAmount), draft.incFreq) + draft.extras.reduce((a, e) => a + parseAmount(e.amount), 0);
  }, [draft]);
  const expTotal = draft ? Object.values(draft.exp).reduce((a, x) => a + parseAmount(x), 0) : 0;

  async function saveSection(key: Key) {
    if (!draft || !profile) return;
    const done = Array.from(new Set([...(profile.onboarding?.done ?? []), key]));
    const onboarding = { ...profile.onboarding, done, voice };
    if (key === 'about') await updateProfile({ name: draft.name.trim(), age_range: draft.age || null, employment: draft.job || null, occupation: draft.occupation.trim() || null, onboarding });
    if (key === 'income') {
      const rows = [
        ...(parseAmount(draft.incAmount) ? [{ source: draft.incSource, amount: parseAmount(draft.incAmount), frequency: draft.incFreq, is_primary: true }] : []),
        ...draft.extras.filter((e) => parseAmount(e.amount)).map((e) => ({ source: e.source, amount: parseAmount(e.amount), frequency: 'monthly', is_primary: false })),
      ];
      const del = await supabase.from('incomes').delete().eq('user_id', profile.id);
      if (del.error) throw new Error(del.error.message);
      if (rows.length) {
        const ins = await supabase.from('incomes').insert(rows);
        if (ins.error) throw new Error(ins.error.message);
      }
      await updateProfile({ pay_frequency: draft.incFreq, primary_income_source: draft.incSource, onboarding });
      await reload();
    }
    if (key === 'expenses') {
      const exp: Record<string, number> = {};
      for (const [k, val] of Object.entries(draft.exp)) if (parseAmount(val)) exp[k] = parseAmount(val);
      await updateProfile({ expected_expenses: exp, onboarding });
    }
    if (key === 'savings')
      await updateProfile({ current_savings: parseAmount(draft.savings), total_debt: parseAmount(draft.debt), monthly_debt_payment: parseAmount(draft.emi), other_commitments: parseAmount(draft.other), onboarding });
    if (key === 'goals') await updateProfile({ goals: draft.goals, challenges: draft.pains, onboarding });
    if (key === 'statement') await updateProfile({ onboarding });
  }

  async function next(skip = false) {
    if (!sec) return;
    setErr(null);
    if (!skip && sec.key === 'about' && !draft?.name.trim()) return setErr('What should Nemo call you?');
    setSaving(true);
    try {
      if (!skip) await saveSection(sec.key);
      setHeard(null);
      tap();
      if (edit) {
        showToast({ title: 'Saved', body: 'Nemo updated your numbers everywhere.', mood: 'happy', tone: 'good' });
        return router.back();
      }
      if (idx < SECTIONS.length - 1) setIdx(idx + 1);
      else setFinish(true);
    } catch (e: any) {
      setErr(e?.message?.includes('fetch') ? "Couldn't save — check your internet." : e?.message ?? 'Could not save.');
    } finally {
      setSaving(false);
    }
  }

  if (!draft || !profile)
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Nemo size={110} mood="thinking" />
        <ActivityIndicator color={C.mint} style={{ marginTop: 16 }} />
      </SafeAreaView>
    );

  if (finish) return <Finish monthlyIncome={summary.plannedIncome || monthlyIncome} planned={summary.estimatedExpenses || expTotal} currency={cur} />;

  const nemoMood: Mood = v.recording ? 'listening' : v.busy || saving ? 'thinking' : err ? 'worried' : sec.key === 'expenses' && monthlyIncome && expTotal > monthlyIncome ? 'worried' : sec.mood;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* progress */}
        <View style={{ paddingHorizontal: 20, paddingTop: 6 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Pressable hitSlop={12} onPress={() => (edit || idx === 0 ? (router.canGoBack() ? router.back() : null) : setIdx(idx - 1))} style={{ opacity: edit || idx > 0 || router.canGoBack() ? 1 : 0 }}>
              <Ionicons name="chevron-back" size={24} color={C.ink} />
            </Pressable>
            <T v="label">{edit ? 'Edit' : `Step ${idx + 1} of ${SECTIONS.length}`} · {sec.title}</T>
            <Row gap={6}>
              <Ionicons name={voice ? 'mic' : 'mic-outline'} size={16} color={voice ? C.mintDark : C.faint} />
              <Switch
                value={voice}
                onValueChange={(x) => {
                  tap();
                  setVoice(x);
                  if (!x) Speech.stop();
                }}
                trackColor={{ true: C.mint, false: C.line }}
                thumbColor={C.white}
                style={{ transform: [{ scale: 0.85 }] }}
              />
            </Row>
          </Row>
          {!edit && (
            <Row gap={5} style={{ marginTop: 10 }}>
              {SECTIONS.map((s, i) => (
                <View key={s.key} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i < idx || profile.onboarding?.done?.includes(s.key) ? C.mint : i === idx ? C.ink : C.line }} />
              ))}
            </Row>
          )}
        </View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
          <Animated.View key={sec.key} entering={FadeInRight.springify().damping(18)} exiting={FadeOutLeft.duration(150)}>
            <Row style={{ alignItems: 'flex-start', marginTop: 18 }}>
              <Nemo size={78} mood={nemoMood} level={v.level} />
              <View style={{ flex: 1, marginLeft: 8, marginTop: 6 }}>
                <SpeechBubble>
                  <T v="bodyB" style={{ fontSize: 16, lineHeight: 23 }}>{idx === 0 && draft.name ? `Hey ${draft.name.split(' ')[0]}! ` : ''}{sec.say}</T>
                </SpeechBubble>
              </View>
            </Row>

            {voice && sec.key !== 'statement' ? (
              <Card style={{ marginTop: 16, alignItems: 'center', paddingVertical: 20 }}>
                <MicButton recording={v.recording} busy={v.busy} onPress={v.toggle} level={v.level} />
                <VoiceHint recording={v.recording} busy={v.busy} seconds={v.seconds} example={sec.example} />
                {heard ? (
                  <Animated.View entering={FadeInDown} style={styles.heard}>
                    <Ionicons name="checkmark-circle" size={16} color={C.mintDark} />
                    <T v="sub" style={{ flex: 1, marginLeft: 6, fontSize: 13 }}>“{heard}” — I filled in what I heard below. Fix anything I got wrong.</T>
                  </Animated.View>
                ) : null}
              </Card>
            ) : null}

            {err ? <ErrorNote message={err} /> : null}

            <View style={{ marginTop: 16 }}>
              {sec.key === 'about' && (
                <>
                  <Field label="What should I call you?" value={draft.name} onChangeText={(x) => set({ name: x })} placeholder="Your first name" autoCapitalize="words" />
                  <Q label="Age group">
                    {AGES.map((a) => <Chip key={a} label={a} selected={draft.age === a} onPress={() => set({ age: a })} />)}
                  </Q>
                  <Q label="Work">
                    {JOBS.map((a) => <Chip key={a} label={a} selected={draft.job === a} onPress={() => set({ job: a })} />)}
                  </Q>
                  {draft.job && !['Student', 'Not working'].includes(draft.job) ? (
                    <Field label="What do you do? (optional)" value={draft.occupation} onChangeText={(x) => set({ occupation: x })} placeholder="e.g. Designer, Teacher, Shop owner" />
                  ) : null}
                </>
              )}

              {sec.key === 'income' && (
                <>
                  <Field label="Main take-home pay" prefix={sym} keyboardType="numeric" value={draft.incAmount} onChangeText={(x) => set({ incAmount: x.replace(/[^0-9]/g, '') })} placeholder="0" />
                  <Q label="How often?">
                    {FREQUENCIES.filter((f) => f.key !== 'one-time').map((f) => <Chip key={f.key} label={f.label} selected={draft.incFreq === f.key} onPress={() => set({ incFreq: f.key })} />)}
                  </Q>
                  <Q label="Source">
                    {INCOME_CATS.slice(0, 4).map((c) => <Chip key={c.key} emoji={c.emoji} label={c.label} selected={draft.incSource === c.key} onPress={() => set({ incSource: c.key })} />)}
                  </Q>
                  <T v="label" style={{ marginTop: 8, marginBottom: 8 }}>Other monthly income</T>
                  {draft.extras.map((e, i) => (
                    <Row key={i} gap={8} style={{ marginBottom: 8 }}>
                      <Press
                        onPress={() => {
                          const order = INCOME_CATS.map((c) => c.key);
                          const nx = order[(order.indexOf(e.source) + 1) % order.length];
                          set({ extras: draft.extras.map((x, j) => (j === i ? { ...x, source: nx } : x)) });
                        }}
                        style={styles.srcPill}
                      >
                        <T v="bodyB" style={{ fontSize: 13 }}>{INCOME_CATS.find((c) => c.key === e.source)?.emoji} {e.source}</T>
                      </Press>
                      <Field style={{ flex: 1, marginBottom: 0 }} prefix={sym} keyboardType="numeric" value={e.amount} onChangeText={(x) => set({ extras: draft.extras.map((y, j) => (j === i ? { ...y, amount: x.replace(/[^0-9]/g, '') } : y)) })} placeholder="0" />
                      <Pressable hitSlop={8} onPress={() => set({ extras: draft.extras.filter((_, j) => j !== i) })}>
                        <Ionicons name="close-circle" size={22} color={C.faint} />
                      </Pressable>
                    </Row>
                  ))}
                  <Btn title="Add another income" kind="outline" small icon="add" onPress={() => set({ extras: [...draft.extras, { source: 'Freelance', amount: '' }] })} style={{ alignSelf: 'flex-start' }} />
                  {monthlyIncome > 0 ? (
                    <Card style={{ marginTop: 16, backgroundColor: C.mintSoft, borderColor: '#C6EEE4' }}>
                      <T v="sub" color={C.mintDark}>That's about <T v="bodyB" color={C.mintDark}>{money(monthlyIncome, cur)}</T> a month. Nice — let's make it work for you.</T>
                    </Card>
                  ) : null}
                </>
              )}

              {sec.key === 'expenses' && (
                <>
                  {monthlyIncome > 0 ? (
                    <Press
                      onPress={() => set({ exp: Object.fromEntries(Object.keys(draft.exp).map((k) => [k, draft.exp[k] || String(Math.round((monthlyIncome * (SPLIT[k] ?? 0.03)) / 100) * 100)])) })}
                      style={styles.helper}
                    >
                      <Ionicons name="sparkles" size={16} color={C.mintDark} />
                      <T v="bodyB" color={C.mintDark} style={{ marginLeft: 8, fontSize: 13, flex: 1 }}>Not sure? Fill gaps with a typical split for your income</T>
                    </Press>
                  ) : null}
                  {EXPENSE_CATS.filter((c) => c.key !== 'Debt').map((c) => (
                    <Row key={c.key} style={styles.expRow}>
                      <T style={{ fontSize: 20, width: 32 }}>{c.emoji}</T>
                      <T v="bodyB" style={{ flex: 1, fontSize: 14 }}>{c.label}</T>
                      <View style={styles.expInput}>
                        <T v="sub" style={{ marginRight: 4 }}>{sym}</T>
                        <Field
                          style={{ marginBottom: 0, flex: 1 }}
                          keyboardType="numeric"
                          value={draft.exp[c.key]}
                          onChangeText={(x) => set({ exp: { ...draft.exp, [c.key]: x.replace(/[^0-9]/g, '') } })}
                          placeholder="0"
                        />
                      </View>
                    </Row>
                  ))}
                  <Card style={{ marginTop: 12, backgroundColor: monthlyIncome && expTotal > monthlyIncome ? C.coralSoft : C.card }}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <T v="sub">Monthly total</T>
                      <T v="h3">{money(expTotal, cur)}</T>
                    </Row>
                    {monthlyIncome > 0 ? (
                      <T v="caption" color={expTotal > monthlyIncome ? C.coral : C.sub} style={{ marginTop: 4 }}>
                        {expTotal > monthlyIncome
                          ? `That's ${money(expTotal - monthlyIncome, cur)} more than you earn — we'll work on it together.`
                          : `${Math.round((expTotal / monthlyIncome) * 100)}% of your income · ${money(monthlyIncome - expTotal, cur)} could go to savings`}
                      </T>
                    ) : null}
                  </Card>
                </>
              )}

              {sec.key === 'savings' && (
                <>
                  <Field label="Savings you have today" prefix={sym} keyboardType="numeric" value={draft.savings} onChangeText={(x) => set({ savings: x.replace(/[^0-9]/g, '') })} placeholder="0" />
                  <Field label="Total loans / debt outstanding" prefix={sym} keyboardType="numeric" value={draft.debt} onChangeText={(x) => set({ debt: x.replace(/[^0-9]/g, '') })} placeholder="0" />
                  <Field label="Monthly EMIs / debt repayments" prefix={sym} keyboardType="numeric" value={draft.emi} onChangeText={(x) => set({ emi: x.replace(/[^0-9]/g, '') })} placeholder="0" />
                  <Field label="Other fixed commitments (SIPs, family support…)" prefix={sym} keyboardType="numeric" value={draft.other} onChangeText={(x) => set({ other: x.replace(/[^0-9]/g, '') })} placeholder="0" />
                  <Row gap={6}>
                    <Ionicons name="lock-closed" size={12} color={C.faint} />
                    <T v="caption">Only you can see this. Leave blank if it doesn't apply.</T>
                  </Row>
                </>
              )}

              {sec.key === 'goals' && (
                <>
                  <Q label="I want to… (pick any)">
                    {GOALS.map((g) => (
                      <Chip key={g} label={g} selected={draft.goals.includes(g)} onPress={() => set({ goals: draft.goals.includes(g) ? draft.goals.filter((x) => x !== g) : [...draft.goals, g] })} />
                    ))}
                  </Q>
                  <Q label="What feels hardest right now?">
                    {PAINS.map((g) => (
                      <Chip key={g} label={g} selected={draft.pains.includes(g)} onPress={() => set({ pains: draft.pains.includes(g) ? draft.pains.filter((x) => x !== g) : [...draft.pains, g] })} />
                    ))}
                  </Q>
                </>
              )}

              {sec.key === 'statement' && (
                <View style={{ gap: 12 }}>
                  {profile.onboarding?.statement ? (
                    <Card style={{ backgroundColor: C.mintSoft, borderColor: '#C6EEE4' }}>
                      <T v="bodyB" color={C.mintDark}>✓ {profile.onboarding.statement.file}</T>
                      <T v="sub" style={{ fontSize: 13 }}>{profile.onboarding.statement.count} transactions imported.</T>
                    </Card>
                  ) : null}
                  <Card onPress={() => router.push('/statement?from=onboarding')}>
                    <Row>
                      <View style={[styles.opt, { backgroundColor: C.mintSoft }]}><Ionicons name="document-attach" size={22} color={C.mintDark} /></View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <T v="bodyB">Upload my bank statement (PDF)</T>
                        <T v="sub" style={{ fontSize: 13 }}>Most accurate. Takes ~20 seconds.</T>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={C.faint} />
                    </Row>
                  </Card>
                  <Card onPress={() => router.push('/statement?from=onboarding&sample=1')}>
                    <Row>
                      <View style={[styles.opt, { backgroundColor: C.coinSoft }]}><Ionicons name="flask" size={22} color="#B07A08" /></View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <T v="bodyB">Try with a sample statement</T>
                        <T v="sub" style={{ fontSize: 13 }}>See how it works without sharing yours.</T>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={C.faint} />
                    </Row>
                  </Card>
                  <Row gap={6} style={{ paddingHorizontal: 4 }}>
                    <Ionicons name="shield-checkmark" size={13} color={C.faint} />
                    <T v="caption" style={{ flex: 1 }}>The PDF is read once to extract transactions and is not stored.</T>
                  </Row>
                </View>
              )}
            </View>
          </Animated.View>
        </ScrollView>

        <View style={styles.footer}>
          {!edit && sec.key !== 'about' ? (
            <Btn title={sec.key === 'statement' ? 'Maybe later' : 'Skip for now'} kind="ghost" onPress={() => next(sec.key !== 'statement')} style={{ flex: 1 }} />
          ) : null}
          <Btn
            title={edit ? 'Save changes' : sec.key === 'statement' ? (profile.onboarding?.statement ? 'Continue' : 'Skip statement') : 'Continue'}
            onPress={() => next(false)}
            loading={saving}
            style={{ flex: 1.4 }}
            kind={sec.key === 'statement' && !profile.onboarding?.statement ? 'outline' : 'primary'}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Q({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: 16 }}>
      <T v="label" style={{ marginBottom: 8 }}>{label}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>
    </View>
  );
}

function Finish({ monthlyIncome, planned, currency }: { monthlyIncome: number; planned: number; currency: string }) {
  const { profile, updateProfile, celebrate } = useApp();
  const [prefs, setPrefs] = useState(profile?.notif_prefs ?? { budget: true, goals: true, alerts: true, summary: true });
  const [busy, setBusy] = useState(false);
  const save = monthlyIncome - planned;

  useEffect(() => {
    const t = setTimeout(() => celebrate('Your money profile is ready!', 'Nemo built your dashboard from your answers.'), 350);
    return () => clearTimeout(t);
  }, []);

  const go = async () => {
    setBusy(true);
    try {
      await updateProfile({ onboarding_complete: true, notif_prefs: prefs });
      if (Object.values(prefs).some(Boolean)) await scheduleReminders(prefs);
    } catch {}
    setBusy(false);
    router.replace('/home');
  };

  const Toggle = ({ k, label, sub }: { k: keyof typeof prefs; label: string; sub: string }) => (
    <Row style={{ paddingVertical: 8 }}>
      <View style={{ flex: 1 }}>
        <T v="bodyB" style={{ fontSize: 14 }}>{label}</T>
        <T v="caption">{sub}</T>
      </View>
      <Switch value={prefs[k]} onValueChange={(x) => { tap(); setPrefs({ ...prefs, [k]: x }); }} trackColor={{ true: C.mint, false: C.line }} thumbColor={C.white} />
    </Row>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ padding: 22, paddingBottom: 40 }}>
        <View style={{ alignItems: 'center', marginTop: 10 }}>
          <Nemo size={150} mood="joy" jar />
          <T v="h1" center style={{ marginTop: 10 }}>You're all set{profile?.name ? `, ${profile.name.split(' ')[0]}` : ''}!</T>
          <T v="sub" center style={{ marginTop: 6 }}>Here's what I learned about your month.</T>
        </View>
        <Animated.View entering={FadeInDown.delay(250).springify()}>
          <Card style={{ marginTop: 20, gap: 12 }}>
            <Row style={{ justifyContent: 'space-between' }}><T v="sub">Monthly income</T><T v="h3">{money(monthlyIncome, currency)}</T></Row>
            <Row style={{ justifyContent: 'space-between' }}><T v="sub">Planned spending</T><T v="h3">{money(planned, currency)}</T></Row>
            <View style={{ height: 1, backgroundColor: C.line }} />
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="bodyB">{save >= 0 ? 'You could save' : 'Monthly gap'}</T>
              <T style={{ fontFamily: F.x, fontSize: 20, color: save >= 0 ? C.mintDark : C.coral }}>{money(Math.abs(save), currency)}</T>
            </Row>
            {monthlyIncome > 0 ? (
              <T v="caption">{save >= 0 ? `That's ${Math.round((save / monthlyIncome) * 100)}% of your income. ${save / monthlyIncome >= 0.2 ? 'Great habit!' : "Let's push it toward 20%."}` : "Don't worry — I'll show you exactly where to trim."}</T>
            ) : null}
          </Card>
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(400).springify()}>
          <Card style={{ marginTop: 14 }}>
            <Row gap={8} style={{ marginBottom: 4 }}>
              <Ionicons name="notifications" size={18} color={C.ink} />
              <T v="h3">Can I nudge you?</T>
            </Row>
            <T v="caption" style={{ marginBottom: 6 }}>Gentle reminders only. Change these anytime in Me → Notifications.</T>
            <Toggle k="budget" label="Budget check-ins" sub="Start of month + weekly" />
            <Toggle k="alerts" label="Spending alerts" sub="When a category nears its limit" />
            <Toggle k="goals" label="Goal reminders" sub="Weekend top-up nudges" />
            <Toggle k="summary" label="Monthly money story" sub="Your wins and leaks, on the 1st" />
          </Card>
        </Animated.View>
        <Btn title="Open my dashboard" icon="arrow-forward" onPress={go} loading={busy} style={{ marginTop: 20 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.bg },
  heard: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 14, backgroundColor: C.mintSoft, borderRadius: R.md, padding: 10 },
  srcPill: { height: 54, paddingHorizontal: 12, borderRadius: R.md, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.line, justifyContent: 'center' },
  helper: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.mintSoft, borderRadius: R.md, padding: 12, marginBottom: 12 },
  expRow: { paddingVertical: 4 },
  expInput: { width: 140, flexDirection: 'row', alignItems: 'center' },
  opt: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
