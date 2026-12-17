import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Btn, Card, Chip, ErrorNote, Field, Row, T, tap } from '@/components/ui';
import { FREQUENCIES, INCOME_CATS, toMonthly } from '@/lib/categories';
import { money, parseAmount, SYMBOLS } from '@/lib/format';
import { useApp } from '@/lib/store';
import { C } from '@/lib/theme';

export default function IncomeModal() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { incomes, saveIncome, deleteIncome, profile } = useApp();
  const ex = incomes.find((i) => i.id === id);
  const cur = profile?.currency || 'INR';
  const [source, setSource] = useState(ex?.source ?? 'Salary');
  const [amount, setAmount] = useState(ex ? String(ex.amount) : '');
  const [freq, setFreq] = useState(ex?.frequency ?? 'monthly');
  const [primary, setPrimary] = useState(ex?.is_primary ?? incomes.length === 0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const save = async () => {
    const n = parseAmount(amount);
    if (!n) return setErr('Enter an amount.');
    setBusy(true);
    try {
      await saveIncome({ id: ex?.id, source, amount: n, frequency: freq, is_primary: primary });
      tap('success');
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
        <T v="h3">{ex ? 'Edit income' : 'Add income'}</T>
        {ex ? (
          <Pressable
            hitSlop={10}
            onPress={() =>
              Alert.alert('Remove this income?', 'Your plan and Nemo will update.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Remove', style: 'destructive', onPress: async () => { await deleteIncome(ex.id); router.back(); } },
              ])
            }
          >
            <Ionicons name="trash-outline" size={22} color={C.coral} />
          </Pressable>
        ) : <View style={{ width: 26 }} />}
      </Row>
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <T v="label" style={{ marginBottom: 8 }}>Source</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
          {INCOME_CATS.map((c) => <Chip key={c.key} emoji={c.emoji} label={c.label} selected={source === c.key} onPress={() => setSource(c.key)} />)}
        </View>
        <Field label="Amount" prefix={SYMBOLS[cur]} keyboardType="numeric" value={amount} onChangeText={(x) => setAmount(x.replace(/[^0-9.]/g, ''))} placeholder="0" autoFocus={!ex} />
        <T v="label" style={{ marginBottom: 8 }}>How often</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
          {FREQUENCIES.map((f) => <Chip key={f.key} label={f.label} selected={freq === f.key} onPress={() => setFreq(f.key)} />)}
        </View>
        <Card>
          <Row>
            <View style={{ flex: 1 }}>
              <T v="bodyB">Main income</T>
              <T v="caption">Nemo plans your month around this one.</T>
            </View>
            <Switch value={primary} onValueChange={setPrimary} trackColor={{ true: C.mint, false: C.line }} thumbColor={C.white} />
          </Row>
        </Card>
        {parseAmount(amount) && freq !== 'monthly' ? (
          <T v="sub" style={{ marginTop: 12 }}>≈ {money(toMonthly(parseAmount(amount), freq), cur)} per month{freq === 'one-time' ? ' (one-time income isn’t counted monthly)' : ''}</T>
        ) : null}
        {err ? <ErrorNote message={err} /> : null}
      </ScrollView>
      <View style={{ padding: 16, borderTopWidth: 1, borderTopColor: C.line }}>
        <Btn title="Save income" onPress={save} loading={busy} />
      </View>
    </SafeAreaView>
  );
}
