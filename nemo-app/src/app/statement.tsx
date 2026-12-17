import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Donut } from '@/components/charts';
import Nemo from '@/components/Nemo';
import { Badge, Bar, Btn, Card, Chip, Field, Header, Press, Row, Seg, T, tap } from '@/components/ui';
import { ApiError, upload } from '@/lib/api';
import { cat, EXPENSE_CATS, INCOME_CATS } from '@/lib/categories';
import { API_URL } from '@/lib/config';
import { dayLabel, money, parseAmount } from '@/lib/format';
import { useApp } from '@/lib/store';
import { C, F, R } from '@/lib/theme';

type Picked = { uri: string; name: string; size: number; sample?: boolean };
type XTx = { date: string; description: string; amount: number; type: 'income' | 'expense'; category: string; confidence: number; include: boolean; dup?: boolean };
type Result = { meta: { bankName: string | null; periodStart: string | null; periodEnd: string | null; currency: string; closingBalance: number | null }; summary: { count: number; income: number; expense: number }; transactions: Omit<XTx, 'include'>[] };
type Phase = 'pick' | 'ready' | 'working' | 'review' | 'done' | 'error';

const STEPS = ['Uploading securely', 'Reading every page', 'Finding transactions', 'Sorting into categories', 'Building your summary'];
const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default function Statement() {
  const { from, sample } = useLocalSearchParams<{ from?: string; sample?: string }>();
  const { txs, incomes, profile, addTxs, saveIncome, updateProfile, celebrate, showToast } = useApp();
  const cur = profile?.currency || 'INR';
  const [phase, setPhase] = useState<Phase>('pick');
  const [file, setFile] = useState<Picked | null>(null);
  const [step, setStep] = useState(0);
  const [progress, setProgress] = useState(0);
  const [err, setErr] = useState<{ msg: string; code?: string } | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [rows, setRows] = useState<XTx[]>([]);
  const [filter, setFilter] = useState<'all' | 'expense' | 'income' | 'check'>('all');
  const [editing, setEditing] = useState<number | null>(null);
  const [importing, setImporting] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (sample === '1') loadSample();
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  async function loadSample() {
    try {
      setErr(null);
      const dest = new File(Paths.cache, 'horizon-bank-statement.pdf');
      const f = await File.downloadFileAsync(`${API_URL}/api/sample-statement`, dest, { idempotent: true });
      setFile({ uri: f.uri, name: 'horizon-bank-statement.pdf', size: f.size ?? 12000, sample: true });
      setPhase('ready');
      tap();
    } catch {
      setErr({ msg: "Couldn't download the sample. Check your internet and try again.", code: 'offline' });
      setPhase('error');
    }
  }

  async function pick() {
    setErr(null);
    const r = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
    if (r.canceled || !r.assets?.[0]) return;
    const a = r.assets[0];
    if (a.mimeType && !a.mimeType.includes('pdf') && !a.name.toLowerCase().endsWith('.pdf')) {
      setErr({ msg: 'Please choose a PDF file — that’s the format banks use for statements.', code: 'not_pdf' });
      return setPhase('error');
    }
    if ((a.size ?? 0) > 4 * 1024 * 1024) {
      setErr({ msg: 'That PDF is over 4 MB. Try a one-month statement instead.', code: 'too_large' });
      return setPhase('error');
    }
    setFile({ uri: a.uri, name: a.name, size: a.size ?? 0 });
    setPhase('ready');
    tap();
  }

  async function preview() {
    if (!file) return;
    try {
      const f = new File(file.uri);
      if (await f.canPreview({ mimeType: 'application/pdf' })) await f.preview();
      else showToast({ title: 'No PDF viewer found', body: 'Install a PDF reader to preview — Nemo can still read it.', mood: 'thinking' });
    } catch {
      showToast({ title: "Couldn't open preview", body: 'Nemo can still read the file.', mood: 'thinking' });
    }
  }

  async function process() {
    if (!file) return;
    setPhase('working');
    setStep(0);
    setProgress(0);
    setErr(null);
    if (timer.current) clearInterval(timer.current);
    try {
      const r = await upload<Result>('/api/statement', file.uri, 'application/pdf', { 'X-File-Name': file.name }, (p) => setProgress(p));
      if (timer.current) clearInterval(timer.current);
      setStep(STEPS.length - 1);
      const seen = new Set(txs.map((t) => `${t.date}|${Math.round(t.amount)}|${t.type}`));
      const list = r.transactions.map((t) => {
        const dup = seen.has(`${t.date}|${Math.round(t.amount)}|${t.type}`);
        return { ...t, include: !dup, dup };
      });
      setRes(r);
      setRows(list);
      setTimeout(() => {
        setPhase('review');
        tap('success');
      }, 450);
    } catch (e: any) {
      if (timer.current) clearInterval(timer.current);
      setErr({ msg: e instanceof ApiError ? e.message : 'Nemo could not read this file.', code: e?.code });
      setPhase('error');
      tap('warning');
    }
  }

  // advance the visible pipeline while the server works
  useEffect(() => {
    if (phase !== 'working') return;
    if (progress >= 1 && step === 0) setStep(1);
    if (progress >= 1 && !timer.current) {
      timer.current = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 2)), 3200);
    }
  }, [progress, phase]);

  const selected = rows.filter((r) => r.include);
  const totals = useMemo(() => {
    const inc = selected.filter((r) => r.type === 'income').reduce((a, r) => a + r.amount, 0);
    const exp = selected.filter((r) => r.type === 'expense').reduce((a, r) => a + r.amount, 0);
    const by = new Map<string, number>();
    for (const r of selected) if (r.type === 'expense') by.set(r.category, (by.get(r.category) ?? 0) + r.amount);
    const cats = [...by.entries()].map(([k, v]) => ({ label: cat(k).label, value: v, color: cat(k).color, emoji: cat(k).emoji })).sort((a, b) => b.value - a.value);
    return { inc, exp, cats };
  }, [rows]);

  async function doImport() {
    if (!selected.length || !res) return;
    setImporting(true);
    try {
      await addTxs(selected.map((r) => ({ date: r.date, description: r.description, amount: r.amount, type: r.type, category: r.category, source: 'statement' })));
      // combine with the profile: if no income was entered, learn it from the statement
      if (!incomes.length) {
        const salary = selected.filter((r) => r.type === 'income' && r.category === 'Salary').sort((a, b) => b.amount - a.amount)[0];
        const top = salary ?? selected.filter((r) => r.type === 'income').sort((a, b) => b.amount - a.amount)[0];
        if (top) await saveIncome({ source: top.category === 'Salary' ? 'Salary' : top.category, amount: top.amount, frequency: 'monthly', is_primary: true });
      }
      const done = Array.from(new Set([...(profile?.onboarding?.done ?? []), 'statement']));
      await updateProfile({ onboarding: { ...profile?.onboarding, done, statement: { file: file?.name ?? 'statement.pdf', count: selected.length, at: new Date().toISOString() } } });
      setPhase('done');
      celebrate(`${selected.length} transactions imported`, totals.cats[0] ? `Biggest spend: ${totals.cats[0].label} (${money(totals.cats[0].value, cur)}).` : 'Your dashboard now uses real numbers.');
    } catch (e: any) {
      showToast({ title: "Couldn't import", body: e?.message ?? 'Please try again.', mood: 'worried', tone: 'warn' });
    } finally {
      setImporting(false);
    }
  }

  const finish = () => {
    if (from === 'onboarding') router.replace('/onboarding?step=finish');
    else router.replace('/home');
  };

  const visible = rows.map((r, i) => ({ r, i })).filter(({ r }) => (filter === 'all' ? true : filter === 'check' ? r.confidence < 0.7 || r.dup : r.type === filter));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ paddingHorizontal: 20 }}>
        <Header title={phase === 'review' ? 'Review transactions' : 'Bank statement'} subtitle={phase === 'review' ? 'Tap any row to fix it' : undefined} />
      </View>

      {(phase === 'pick' || phase === 'ready') && (
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 6 }}>
          <View style={{ alignItems: 'center' }}>
            <Nemo size={120} mood={phase === 'ready' ? 'joy' : 'happy'} />
            <T v="h2" center style={{ marginTop: 8 }}>{phase === 'ready' ? 'Got it! Ready when you are.' : 'Let me read your statement'}</T>
            <T v="sub" center style={{ marginTop: 6, maxWidth: 300 }}>I'll pull out every transaction, sort it into categories and you can check my work before anything is saved.</T>
          </View>

          {phase === 'ready' && file ? (
            <Animated.View entering={FadeInUp.springify()}>
              <Card style={{ marginTop: 22 }}>
                <Row>
                  <View style={styles.pdf}>
                    <T style={{ fontFamily: F.x, fontSize: 11, color: C.white }}>PDF</T>
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <T v="bodyB" numberOfLines={1}>{file.name}</T>
                    <T v="caption">{kb(file.size)}{file.sample ? ' · sample statement' : ''}</T>
                  </View>
                  <Pressable hitSlop={8} onPress={() => { setFile(null); setPhase('pick'); }}>
                    <Ionicons name="close-circle" size={22} color={C.faint} />
                  </Pressable>
                </Row>
                <View style={styles.paper}>
                  {[0.9, 0.6, 0.75, 0.5, 0.8, 0.65].map((w, i) => (
                    <View key={i} style={{ height: 6, borderRadius: 3, width: `${w * 100}%`, backgroundColor: i === 0 ? '#CFE9E3' : '#ECE6DA', marginBottom: 7 }} />
                  ))}
                </View>
                <Btn title="Preview document" kind="outline" small icon="eye-outline" onPress={preview} />
              </Card>
              <Btn title="Read it, Nemo" icon="sparkles" onPress={process} style={{ marginTop: 16 }} />
            </Animated.View>
          ) : (
            <View style={{ gap: 12, marginTop: 22 }}>
              <Press onPress={pick} style={styles.drop}>
                <Ionicons name="cloud-upload-outline" size={34} color={C.mintDark} />
                <T v="bodyB" style={{ marginTop: 8 }}>Choose PDF statement</T>
                <T v="caption">From your bank app or email · max 4 MB</T>
              </Press>
              <Btn title="Use a sample statement instead" kind="ghost" icon="flask-outline" onPress={loadSample} />
            </View>
          )}
          <Card style={{ marginTop: 18, backgroundColor: C.field, borderColor: C.field }}>
            {[
              ['lock-closed', 'Read once, never stored. Only the extracted transactions are saved.'],
              ['create-outline', 'You review and edit everything before importing.'],
              ['key-outline', 'Password-protected PDF? Download an unlocked copy from your bank.'],
            ].map(([i, t]) => (
              <Row key={t} gap={10} style={{ paddingVertical: 5 }}>
                <Ionicons name={i as any} size={15} color={C.sub} />
                <T v="sub" style={{ flex: 1, fontSize: 13 }}>{t}</T>
              </Row>
            ))}
          </Card>
        </ScrollView>
      )}

      {phase === 'working' && (
        <View style={{ flex: 1, padding: 24, alignItems: 'center' }}>
          <Nemo size={150} mood="thinking" />
          <T v="h2" center style={{ marginTop: 10 }}>Reading {file?.sample ? 'the sample' : 'your statement'}…</T>
          <T v="sub" center style={{ marginTop: 4 }}>Usually 10–30 seconds. Hang tight!</T>
          <Card style={{ marginTop: 24, alignSelf: 'stretch', gap: 14 }}>
            {STEPS.map((s, i) => (
              <Row key={s} gap={12}>
                {i < step ? (
                  <Ionicons name="checkmark-circle" size={22} color={C.mint} />
                ) : i === step ? (
                  <Animated.View entering={FadeIn}><Ionicons name="ellipsis-horizontal-circle" size={22} color={C.coin} /></Animated.View>
                ) : (
                  <Ionicons name="ellipse-outline" size={22} color={C.line} />
                )}
                <T v={i === step ? 'bodyB' : 'sub'} style={{ flex: 1 }}>{s}{i === 0 && step === 0 ? ` · ${Math.round(progress * 100)}%` : ''}</T>
              </Row>
            ))}
            {step === 0 ? <Bar pct={progress} /> : null}
          </Card>
        </View>
      )}

      {phase === 'error' && (
        <ScrollView contentContainerStyle={{ padding: 24, alignItems: 'center' }}>
          <Nemo size={140} mood="worried" />
          <T v="h2" center style={{ marginTop: 10 }}>Hmm, that didn't work</T>
          <T v="sub" center style={{ marginTop: 8, maxWidth: 320 }}>{err?.msg}</T>
          <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 24 }}>
            {file && !['not_pdf', 'too_large', 'encrypted', 'not_statement'].includes(err?.code ?? '') ? <Btn title="Try again" icon="refresh" onPress={process} /> : null}
            <Btn title="Choose another file" kind={file ? 'outline' : 'primary'} icon="document-outline" onPress={pick} />
            <Btn title="Use the sample statement" kind="ghost" icon="flask-outline" onPress={loadSample} />
            <Btn title="Skip — I'll enter things manually" kind="ghost" onPress={() => (from === 'onboarding' ? router.back() : router.back())} />
          </View>
        </ScrollView>
      )}

      {phase === 'review' && res && (
        <>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }}>
            <Animated.View entering={FadeInDown.springify()}>
              <Card>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <T v="label">{res.meta.bankName || 'Your statement'}</T>
                    <T v="h2" style={{ marginTop: 4 }}>{rows.length} transactions found</T>
                    {res.meta.periodStart ? <T v="caption">{dayLabel(res.meta.periodStart)} → {dayLabel(res.meta.periodEnd ?? res.meta.periodStart)}</T> : null}
                  </View>
                  <Nemo size={70} mood="joy" />
                </Row>
                <Row gap={10} style={{ marginTop: 14 }}>
                  <View style={[styles.tot, { backgroundColor: C.mintSoft }]}>
                    <T v="caption">Money in</T>
                    <T v="h3" color={C.mintDark}>{money(totals.inc, cur)}</T>
                  </View>
                  <View style={[styles.tot, { backgroundColor: C.coralSoft }]}>
                    <T v="caption">Money out</T>
                    <T v="h3" color={C.coral}>{money(totals.exp, cur)}</T>
                  </View>
                </Row>
                {totals.cats.length ? (
                  <Row style={{ marginTop: 16 }}>
                    <Donut data={totals.cats.slice(0, 6)} size={110} stroke={15} />
                    <View style={{ flex: 1, marginLeft: 14, gap: 6 }}>
                      {totals.cats.slice(0, 4).map((c) => (
                        <Row key={c.label} style={{ justifyContent: 'space-between' }}>
                          <T v="sub" style={{ fontSize: 13 }}>{c.emoji} {c.label}</T>
                          <T v="bodyB" style={{ fontSize: 13 }}>{money(c.value, cur)}</T>
                        </Row>
                      ))}
                    </View>
                  </Row>
                ) : null}
              </Card>
            </Animated.View>
            {rows.some((r) => r.dup) ? (
              <Row gap={8} style={styles.note}>
                <Ionicons name="copy-outline" size={16} color="#9A6A06" />
                <T v="sub" style={{ flex: 1, fontSize: 13 }} color="#7A5506">{rows.filter((r) => r.dup).length} look like duplicates of transactions you already have — unticked for you.</T>
              </Row>
            ) : null}
            <View style={{ marginTop: 16, marginBottom: 6 }}>
              <Seg
                items={[
                  { key: 'all', label: `All ${rows.length}` },
                  { key: 'expense', label: 'Out' },
                  { key: 'income', label: 'In' },
                  { key: 'check', label: `Check ${rows.filter((r) => r.confidence < 0.7 || r.dup).length}` },
                ]}
                value={filter}
                onChange={setFilter}
              />
            </View>
            <Card style={{ paddingVertical: 4, marginTop: 8 }}>
              {visible.map(({ r, i }) => {
                const c = cat(r.category, r.type);
                return (
                  <Pressable key={i} onPress={() => setEditing(i)} style={[styles.row, !r.include && { opacity: 0.45 }]}>
                    <Pressable
                      hitSlop={10}
                      onPress={() => {
                        tap();
                        setRows((all) => all.map((x, j) => (j === i ? { ...x, include: !x.include } : x)));
                      }}
                    >
                      <Ionicons name={r.include ? 'checkbox' : 'square-outline'} size={22} color={r.include ? C.mint : C.faint} />
                    </Pressable>
                    <T style={{ fontSize: 18, marginLeft: 10 }}>{c.emoji}</T>
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <T v="bodyB" numberOfLines={1} style={{ fontSize: 14 }}>{r.description}</T>
                      <Row gap={6}>
                        <T v="caption">{c.label} · {dayLabel(r.date)}</T>
                        {r.dup ? <Badge kind="warn" label="Duplicate?" /> : r.confidence < 0.7 ? <Badge kind="estimate" label="Check" /> : null}
                      </Row>
                    </View>
                    <T v="bodyB" color={r.type === 'income' ? C.mintDark : C.ink} style={{ fontSize: 14 }}>
                      {r.type === 'income' ? '+' : '−'}{money(r.amount, cur)}
                    </T>
                  </Pressable>
                );
              })}
            </Card>
          </ScrollView>
          <View style={styles.footer}>
            <Btn title={`Import ${selected.length} transactions`} icon="checkmark" onPress={doImport} loading={importing} disabled={!selected.length} />
          </View>
        </>
      )}

      {phase === 'done' && (
        <View style={{ flex: 1, padding: 24, alignItems: 'center', justifyContent: 'center' }}>
          <Nemo size={170} mood="joy" jar />
          <T v="h1" center style={{ marginTop: 12 }}>All sorted!</T>
          <T v="sub" center style={{ marginTop: 8, maxWidth: 300 }}>
            {selected.length} transactions are in. {totals.cats[0] ? `${totals.cats[0].label} is where most money went (${money(totals.cats[0].value, cur)}).` : ''} Your dashboard and my answers now use your real numbers.
          </T>
          <Btn title={from === 'onboarding' ? 'Continue' : 'See my dashboard'} icon="arrow-forward" onPress={finish} style={{ marginTop: 24, alignSelf: 'stretch' }} />
        </View>
      )}

      <EditSheet
        row={editing != null ? rows[editing] : null}
        currency={cur}
        onClose={() => setEditing(null)}
        onSave={(r) => {
          setRows((all) => all.map((x, j) => (j === editing ? { ...r, confidence: 1, include: true } : x)));
          setEditing(null);
          tap('success');
        }}
      />
    </SafeAreaView>
  );
}

function EditSheet({ row, currency, onClose, onSave }: { row: XTx | null; currency: string; onClose: () => void; onSave: (r: XTx) => void }) {
  const [d, setD] = useState<XTx | null>(null);
  useEffect(() => setD(row), [row]);
  return (
    <Modal visible={!!row} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} />
      {d ? (
        <View style={styles.sheet}>
          <View style={styles.grab} />
          <T v="h2" style={{ marginBottom: 14 }}>Fix this transaction</T>
          <Seg items={[{ key: 'expense', label: 'Money out' }, { key: 'income', label: 'Money in' }]} value={d.type} onChange={(t) => setD({ ...d, type: t, category: t === 'income' ? 'Salary' : 'Other' })} />
          <Field label="Description" value={d.description} onChangeText={(x) => setD({ ...d, description: x })} style={{ marginTop: 14 }} />
          <Field label="Amount" keyboardType="numeric" value={String(d.amount)} onChangeText={(x) => setD({ ...d, amount: parseAmount(x) })} prefix={currency === 'INR' ? '₹' : ''} />
          <T v="label" style={{ marginBottom: 8 }}>Category</T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {(d.type === 'income' ? INCOME_CATS : EXPENSE_CATS).map((c) => (
              <Chip key={c.key} emoji={c.emoji} label={c.label} selected={d.category === c.key} onPress={() => setD({ ...d, category: c.key })} />
            ))}
          </ScrollView>
          <Btn title="Save" onPress={() => onSave(d)} style={{ marginTop: 18 }} />
        </View>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  pdf: { width: 44, height: 52, borderRadius: 10, backgroundColor: C.coral, alignItems: 'center', justifyContent: 'center' },
  paper: { backgroundColor: C.field, borderRadius: R.md, padding: 14, marginVertical: 14 },
  drop: { borderWidth: 2, borderStyle: 'dashed', borderColor: '#BDE7DD', backgroundColor: '#F3FBF8', borderRadius: R.lg, alignItems: 'center', paddingVertical: 30 },
  tot: { flex: 1, borderRadius: R.md, padding: 12 },
  note: { marginTop: 12, backgroundColor: C.coinSoft, padding: 12, borderRadius: R.md, alignItems: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, paddingBottom: 24, backgroundColor: C.bg, borderTopWidth: 1, borderTopColor: C.line },
  scrim: { flex: 1, backgroundColor: '#0006' },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 34 },
  grab: { width: 40, height: 5, borderRadius: 3, backgroundColor: C.line, alignSelf: 'center', marginBottom: 14 },
});
