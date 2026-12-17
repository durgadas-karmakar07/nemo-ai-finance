import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Btn, Chip, ErrorNote, Field, Row, Seg, T, tap } from '@/components/ui';
import { EXPENSE_CATS, INCOME_CATS } from '@/lib/categories';
import { dayLabel, isoDate, money, parseAmount, SYMBOLS } from '@/lib/format';
import { useApp } from '@/lib/store';
import { C, F } from '@/lib/theme';

const shift = (iso: string, d: number) => {
  const x = new Date(iso + 'T00:00:00');
  x.setDate(x.getDate() + d);
  return isoDate(x);
};

export default function TxModal() {
  const p = useLocalSearchParams<{ id?: string; type?: string }>();
  const { txs, addTx, updateTx, deleteTx, profile, showToast } = useApp();
  const existing = txs.find((t) => t.id === p.id);
  const cur = profile?.currency || 'INR';
  const [type, setType] = useState<'expense' | 'income'>(existing?.type ?? (p.type === 'income' ? 'income' : 'expense'));
  const [amount, setAmount] = useState(existing ? String(existing.amount) : '');
  const [category, setCategory] = useState(existing?.category ?? (type === 'income' ? 'Salary' : 'Food'));
  const [desc, setDesc] = useState(existing?.description ?? '');
  const [date, setDate] = useState(existing?.date ?? isoDate());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const cats = type === 'income' ? INCOME_CATS : EXPENSE_CATS;
  const today = isoDate();

  const save = async () => {
    const n = parseAmount(amount);
    if (!n) {
      tap('warning');
      return setErr('Enter an amount greater than zero.');
    }
    setBusy(true);
    setErr(null);
    try {
      const body = { type, amount: n, category, description: desc.trim() || (cats.find((c) => c.key === category)?.label ?? category), date };
      if (existing) await updateTx(existing.id, body);
      else {
        await addTx({ ...body, source: 'manual' });
        tap('success');
        showToast({ title: type === 'expense' ? `Logged ${money(n, cur)}` : `+${money(n, cur)} received`, body: `${cats.find((c) => c.key === category)?.emoji} ${body.description} · ${dayLabel(date)}`, mood: type === 'income' ? 'joy' : 'happy', tone: 'good' });
      }
      router.back();
    } catch (e: any) {
      setErr(e?.message?.includes('fetch') ? "Couldn't save — you seem to be offline." : e?.message ?? 'Could not save.');
    } finally {
      setBusy(false);
    }
  };

  const remove = () =>
    Alert.alert('Delete transaction?', 'This will update your dashboard and budgets.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteTx(existing!.id);
            tap('warning');
            router.back();
          } catch (e: any) {
            setErr(e?.message ?? 'Could not delete.');
          }
        },
      },
    ]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Row style={{ paddingHorizontal: 20, paddingVertical: 8, justifyContent: 'space-between' }}>
          <Pressable onPress={() => router.back()} hitSlop={10}><Ionicons name="close" size={26} color={C.ink} /></Pressable>
          <T v="h3">{existing ? 'Edit transaction' : 'New transaction'}</T>
          {existing ? <Pressable onPress={remove} hitSlop={10}><Ionicons name="trash-outline" size={22} color={C.coral} /></Pressable> : <View style={{ width: 26 }} />}
        </Row>
        <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
          <Seg
            items={[{ key: 'expense', label: 'Money out' }, { key: 'income', label: 'Money in' }]}
            value={type}
            onChange={(t) => {
              setType(t);
              setCategory(t === 'income' ? 'Salary' : 'Food');
            }}
          />
          <View style={styles.amountBox}>
            <T style={styles.sym}>{SYMBOLS[cur] ?? ''}</T>
            <TextInput
              value={amount}
              onChangeText={(x) => setAmount(x.replace(/[^0-9.]/g, ''))}
              placeholder="0"
              placeholderTextColor={C.line}
              keyboardType="decimal-pad"
              autoFocus={!existing}
              style={[styles.amount, { color: type === 'income' ? C.mintDark : C.ink }]}
            />
          </View>
          <T v="label" style={{ marginBottom: 10 }}>Category</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
            {cats.map((c) => <Chip key={c.key} emoji={c.emoji} label={c.label} selected={category === c.key} onPress={() => setCategory(c.key)} />)}
          </View>
          <Field label="Note" value={desc} onChangeText={setDesc} placeholder={type === 'expense' ? 'e.g. Dinner with friends' : 'e.g. December salary'} />
          <T v="label" style={{ marginBottom: 8 }}>Date</T>
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            <Chip label="Today" selected={date === today} onPress={() => setDate(today)} />
            <Chip label="Yesterday" selected={date === shift(today, -1)} onPress={() => setDate(shift(today, -1))} />
            <Row style={styles.dateStep}>
              <Pressable hitSlop={8} onPress={() => setDate(shift(date, -1))}><Ionicons name="chevron-back" size={18} color={C.ink} /></Pressable>
              <T v="bodyB" style={{ marginHorizontal: 10, fontSize: 14 }}>{dayLabel(date)}</T>
              <Pressable hitSlop={8} disabled={date >= today} onPress={() => setDate(shift(date, 1))}><Ionicons name="chevron-forward" size={18} color={date >= today ? C.line : C.ink} /></Pressable>
            </Row>
          </Row>
          {err ? <ErrorNote message={err} /> : null}
        </ScrollView>
        <View style={{ padding: 16, borderTopWidth: 1, borderTopColor: C.line }}>
          <Btn title={existing ? 'Save changes' : type === 'expense' ? 'Add expense' : 'Add income'} onPress={save} loading={busy} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  amountBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginVertical: 26 },
  sym: { fontFamily: F.b, fontSize: 30, color: C.faint, marginRight: 4 },
  amount: { fontFamily: F.x, fontSize: 52, letterSpacing: -2, minWidth: 80, textAlign: 'center', padding: 0 },
  dateStep: { backgroundColor: C.card, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1.5, borderColor: C.line },
});
