import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Btn, Card, ErrorNote, Field, Press, Row, T, tap } from '@/components/ui';
import { EXPENSE_CATS } from '@/lib/categories';
import { money, parseAmount, shiftMonth, SYMBOLS } from '@/lib/format';
import { useApp } from '@/lib/store';
import { C, F, R } from '@/lib/theme';

export default function BudgetModal() {
  const { profile, budgets, txs, summary, month, saveBudget, deleteBudget, updateProfile, showToast } = useApp();
  const cur = profile?.currency || 'INR';
  const sym = SYMBOLS[cur] ?? '';
  const [overall, setOverall] = useState(profile?.monthly_budget ? String(profile.monthly_budget) : '');
  const [vals, setVals] = useState<Record<string, string>>(() =>
    Object.fromEntries(EXPENSE_CATS.map((c) => [c.key, String(budgets.find((b) => b.category === c.key)?.amount ?? '')])),
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const catSum = Object.values(vals).reduce((a, v) => a + parseAmount(v), 0);

  // Suggest: recent actual average (trimmed 10%), else onboarding estimate, else income split
  const suggest = () => {
    const months = [0, -1, -2].map((d) => shiftMonth(month, d));
    const next: Record<string, string> = {};
    for (const c of EXPENSE_CATS) {
      const per = months.map((mm) => txs.filter((t) => t.type === 'expense' && t.category === c.key && t.date.startsWith(mm)).reduce((a, t) => a + t.amount, 0)).filter((v) => v > 0);
      let v = per.length ? per.reduce((a, b) => a + b, 0) / per.length : Number(profile?.expected_expenses?.[c.key] ?? 0);
      if (c.discretionary) v *= 0.9;
      next[c.key] = v > 0 ? String(Math.ceil(v / 100) * 100) : '';
    }
    setVals(next);
    const total = Object.values(next).reduce((a, v) => a + parseAmount(v), 0);
    const cap = summary.income ? Math.min(total, Math.round((summary.income * 0.8) / 500) * 500) : total;
    setOverall(String(Math.max(cap, 0) || ''));
    tap('success');
    showToast({ title: 'Nemo drafted a budget', body: 'Based on your real spending, with 10% trimmed off the fun stuff. Tweak anything.', mood: 'happy', tone: 'good' });
  };

  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      await updateProfile({ monthly_budget: parseAmount(overall) || null });
      for (const c of EXPENSE_CATS) {
        const n = parseAmount(vals[c.key]);
        const had = budgets.some((b) => b.category === c.key);
        if (n) await saveBudget(c.key, n);
        else if (had) await deleteBudget(c.key);
      }
      tap('success');
      showToast({ title: 'Budget saved', body: 'Nemo will warn you before anything runs out.', mood: 'happy', tone: 'good' });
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
        <T v="h3">Monthly budget</T>
        <View style={{ width: 26 }} />
      </Row>
      <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
        <Press onPress={suggest} style={styles.suggest}>
          <Ionicons name="sparkles" size={18} color={C.mintDark} />
          <View style={{ flex: 1, marginLeft: 10 }}>
            <T v="bodyB" color={C.mintDark}>Suggest a budget for me</T>
            <T v="caption">Uses your last 3 months{summary.income ? ` and ${money(summary.income, cur)} income` : ''}</T>
          </View>
        </Press>
        <Field label="Total monthly spending limit" prefix={sym} keyboardType="numeric" value={overall} onChangeText={(x) => setOverall(x.replace(/[^0-9]/g, ''))} placeholder={catSum ? String(catSum) : '0'} />
        {summary.income && parseAmount(overall) ? (
          <T v="caption" style={{ marginTop: -6, marginBottom: 16 }} color={parseAmount(overall) > summary.income ? C.coral : C.sub}>
            {parseAmount(overall) > summary.income ? 'This is more than your income.' : `Leaves ${money(summary.income - parseAmount(overall), cur)} (${Math.round((1 - parseAmount(overall) / summary.income) * 100)}%) for savings.`}
          </T>
        ) : null}
        <T v="label" style={{ marginBottom: 10 }}>Category limits (optional)</T>
        <Card style={{ paddingVertical: 6 }}>
          {EXPENSE_CATS.map((c) => {
            const spent = summary.catBudgets.find((b) => b.category === c.key)?.spent ?? summary.byCategory.find((b) => b.key === c.key)?.value ?? 0;
            return (
              <Row key={c.key} style={styles.row}>
                <T style={{ fontSize: 20, width: 32 }}>{c.emoji}</T>
                <View style={{ flex: 1 }}>
                  <T v="bodyB" style={{ fontSize: 14 }}>{c.label}</T>
                  {spent ? <T v="caption">{money(spent, cur)} this month</T> : null}
                </View>
                <View style={styles.inp}>
                  <T v="sub">{sym}</T>
                  <TextInput value={vals[c.key]} onChangeText={(x) => setVals({ ...vals, [c.key]: x.replace(/[^0-9]/g, '') })} keyboardType="numeric" placeholder="—" placeholderTextColor={C.faint} style={styles.input} />
                </View>
              </Row>
            );
          })}
        </Card>
        <T v="caption" style={{ marginTop: 10 }}>Category limits add up to {money(catSum, cur)}.</T>
        {err ? <ErrorNote message={err} /> : null}
      </ScrollView>
      <View style={{ padding: 16, borderTopWidth: 1, borderTopColor: C.line }}>
        <Btn title="Save budget" onPress={save} loading={busy} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  suggest: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.mintSoft, borderRadius: R.md, padding: 14, marginBottom: 18 },
  row: { paddingVertical: 8 },
  inp: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.field, borderRadius: 12, paddingHorizontal: 10, width: 120, height: 42 },
  input: { flex: 1, fontFamily: F.b, fontSize: 15, color: C.ink, marginLeft: 4, padding: 0 },
});
