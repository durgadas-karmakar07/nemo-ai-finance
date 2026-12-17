import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ring } from '@/components/charts';
import { Btn, Card, Chip, ErrorNote, Field, Press, Row, T, tap } from '@/components/ui';
import { isoDate, money, parseAmount, SYMBOLS } from '@/lib/format';
import { useApp } from '@/lib/store';
import { C, R } from '@/lib/theme';

const EMOJIS = ['🎯', '🏖️', '🛟', '💻', '📱', '🚗', '🏠', '🎓', '💍', '✈️', '🎁', '🐷'];
const HORIZONS = [
  { k: 0, l: 'No deadline' },
  { k: 3, l: '3 months' },
  { k: 6, l: '6 months' },
  { k: 12, l: '1 year' },
  { k: 24, l: '2 years' },
];

export default function GoalModal() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { goals, saveGoal, deleteGoal, profile, summary } = useApp();
  const ex = goals.find((g) => g.id === id);
  const cur = profile?.currency || 'INR';
  const [name, setName] = useState(ex?.name ?? '');
  const [emoji, setEmoji] = useState(ex?.emoji ?? '🎯');
  const [target, setTarget] = useState(ex ? String(ex.target) : '');
  const [saved, setSaved] = useState(ex ? String(ex.saved) : '');
  const [months, setMonths] = useState<number>(() => {
    if (!ex?.deadline) return 0;
    const d = new Date(ex.deadline);
    return Math.max(1, (d.getFullYear() - new Date().getFullYear()) * 12 + d.getMonth() - new Date().getMonth());
  });
  const [add, setAdd] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const t = parseAmount(target);
  const sv = parseAmount(saved);
  const perMonth = months && t > sv ? (t - sv) / months : 0;
  const affordable = summary.income > 0 ? perMonth / summary.income : 0;

  const save = async (extra = 0) => {
    if (!name.trim()) return setErr('Give your goal a name.');
    if (!t) return setErr('Set a target amount.');
    setBusy(true);
    setErr(null);
    try {
      const deadline = months ? isoDate(new Date(new Date().getFullYear(), new Date().getMonth() + months, 1)) : null;
      await saveGoal({ id: ex?.id, name: name.trim(), emoji, target: t, saved: sv + extra, deadline });
      if (!ex) tap('success');
      router.back();
    } catch (e: any) {
      setErr(e?.message ?? 'Could not save.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <Row style={{ paddingHorizontal: 20, paddingVertical: 8, justifyContent: 'space-between' }}>
        <Pressable onPress={() => router.back()} hitSlop={10}><Ionicons name="close" size={26} color={C.ink} /></Pressable>
        <T v="h3">{ex ? 'Edit goal' : 'New goal'}</T>
        {ex ? (
          <Pressable
            hitSlop={10}
            onPress={() =>
              Alert.alert('Delete goal?', `"${ex.name}" and its progress will be removed.`, [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: async () => { await deleteGoal(ex.id); router.back(); } },
              ])
            }
          >
            <Ionicons name="trash-outline" size={22} color={C.coral} />
          </Pressable>
        ) : <View style={{ width: 26 }} />}
      </Row>
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', marginBottom: 16 }}>
          <Ring pct={t ? sv / t : 0} size={96} stroke={9}>
            <T style={{ fontSize: 38 }}>{emoji}</T>
          </Ring>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 18 }}>
          {EMOJIS.map((e) => (
            <Press key={e} onPress={() => setEmoji(e)} style={{ width: 46, height: 46, borderRadius: R.md, alignItems: 'center', justifyContent: 'center', backgroundColor: emoji === e ? C.mintSoft : C.card, borderWidth: 1.5, borderColor: emoji === e ? C.mint : C.line }}>
              <T style={{ fontSize: 22 }}>{e}</T>
            </Press>
          ))}
        </ScrollView>
        <Field label="Goal name" value={name} onChangeText={setName} placeholder="e.g. Goa trip, Emergency fund" autoFocus={!ex} />
        <Row gap={10}>
          <Field style={{ flex: 1 }} label="Target" prefix={SYMBOLS[cur]} keyboardType="numeric" value={target} onChangeText={(x) => setTarget(x.replace(/[^0-9]/g, ''))} placeholder="0" />
          <Field style={{ flex: 1 }} label="Saved so far" prefix={SYMBOLS[cur]} keyboardType="numeric" value={saved} onChangeText={(x) => setSaved(x.replace(/[^0-9]/g, ''))} placeholder="0" />
        </Row>
        <T v="label" style={{ marginBottom: 8 }}>When do you want it?</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {HORIZONS.map((h) => <Chip key={h.k} label={h.l} selected={months === h.k} onPress={() => setMonths(h.k)} />)}
        </View>
        {perMonth > 0 ? (
          <Card style={{ marginTop: 16, backgroundColor: affordable > 0.3 ? C.coralSoft : C.mintSoft, borderColor: 'transparent' }}>
            <T v="bodyB">Save {money(perMonth, cur)} a month</T>
            <T v="caption" color={C.sub}>
              {summary.income ? `That's ${Math.round(affordable * 100)}% of your monthly income${affordable > 0.3 ? ' — a stretch. Consider a longer timeline.' : ' — doable!'}` : 'Add your income so Nemo can check if this is realistic.'}
            </T>
          </Card>
        ) : null}
        {ex && sv < t ? (
          <Card style={{ marginTop: 18 }}>
            <T v="h3">Add money</T>
            <Row gap={8} style={{ marginTop: 10 }}>
              <Field style={{ flex: 1, marginBottom: 0 }} prefix={SYMBOLS[cur]} keyboardType="numeric" value={add} onChangeText={(x) => setAdd(x.replace(/[^0-9]/g, ''))} placeholder="Amount" />
              <Btn title="Add" kind="mint" onPress={() => parseAmount(add) && save(parseAmount(add))} disabled={!parseAmount(add)} style={{ height: 54 }} />
            </Row>
          </Card>
        ) : null}
        {err ? <ErrorNote message={err} /> : null}
      </ScrollView>
      <View style={{ padding: 16, borderTopWidth: 1, borderTopColor: C.line }}>
        <Btn title={ex ? 'Save goal' : 'Create goal'} onPress={() => save()} loading={busy} />
      </View>
    </SafeAreaView>
  );
}
