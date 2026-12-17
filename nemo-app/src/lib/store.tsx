import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Mood } from '@/components/Nemo';
import { tap } from '@/components/ui';
import { computeSummary, latestDataMonth, type Summary } from './finance';
import { isoDate, money, monthKey } from './format';
import { notifyNow } from './notifications';
import { supabase } from './supabase';
import type { Budget, Goal, Income, Profile, Tx } from './types';

export type ToastMsg = { id: number; title: string; body?: string; mood?: Mood; tone?: 'good' | 'warn' | 'info' };

type Ctx = {
  session: Session | null;
  ready: boolean;
  loaded: boolean;
  loading: boolean;
  error: string | null;
  profile: Profile | null;
  incomes: Income[];
  txs: Tx[];
  budgets: Budget[];
  goals: Goal[];
  month: string;
  setMonth: (m: string) => void;
  summary: Summary;
  reload: () => Promise<void>;
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
  addTx: (t: Omit<Tx, 'id'>) => Promise<void>;
  addTxs: (t: Omit<Tx, 'id'>[]) => Promise<void>;
  updateTx: (id: string, patch: Partial<Tx>) => Promise<void>;
  deleteTx: (id: string) => Promise<void>;
  saveIncome: (i: Partial<Income> & { source: string; amount: number; frequency: string }) => Promise<void>;
  deleteIncome: (id: string) => Promise<void>;
  saveBudget: (category: string, amount: number) => Promise<void>;
  deleteBudget: (category: string) => Promise<void>;
  saveGoal: (g: Partial<Goal> & { name: string; target: number }) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  toast: ToastMsg | null;
  showToast: (t: Omit<ToastMsg, 'id'>) => void;
  confetti: number;
  celebrate: (title: string, body?: string) => void;
  signOut: () => Promise<void>;
};

const AppCtx = createContext<Ctx | null>(null);

const must = <T,>(r: { data: T; error: any }) => {
  if (r.error) throw new Error(r.error.message);
  return r.data;
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [month, setMonth] = useState(monthKey(new Date()));
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const [confetti, setConfetti] = useState(0);
  const uid = session?.user.id;
  const monthTouched = useRef(false);
  const uidRef = useRef<string | undefined>(undefined);
  uidRef.current = uid;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const reload = useCallback(async () => {
    let uid = uidRef.current;
    if (!uid) uid = (await supabase.auth.getSession()).data.session?.user.id;
    if (!uid) return;
    setLoading(true);
    setError(null);
    try {
      const since = new Date();
      since.setMonth(since.getMonth() - 7, 1);
      const [p, i, t, b, g] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
        supabase.from('incomes').select('*').order('created_at'),
        supabase.from('transactions').select('*').gte('date', isoDate(since)).order('date', { ascending: false }).limit(3000),
        supabase.from('budgets').select('*'),
        supabase.from('goals').select('*').order('created_at'),
      ]);
      let prof = must(p) as Profile | null;
      if (!prof) prof = must(await supabase.from('profiles').upsert({ id: uid }).select().single()) as Profile;
      const tx = (must(t) as Tx[]).map((x) => ({ ...x, amount: Number(x.amount) }));
      setProfile(prof);
      setIncomes((must(i) as Income[]).map((x) => ({ ...x, amount: Number(x.amount) })));
      setTxs(tx);
      setBudgets((must(b) as Budget[]).map((x) => ({ ...x, amount: Number(x.amount) })));
      setGoals((must(g) as Goal[]).map((x) => ({ ...x, target: Number(x.target), saved: Number(x.saved) })));
      if (!monthTouched.current) setMonth(latestDataMonth(tx));
      setLoaded(true);
    } catch (e: any) {
      setError(/fetch|network/i.test(String(e?.message)) ? "You're offline — showing what Nemo remembers." : e?.message ?? 'Could not load your data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (uid) reload();
    else {
      setProfile(null);
      setIncomes([]);
      setTxs([]);
      setBudgets([]);
      setGoals([]);
      setLoaded(false);
      monthTouched.current = false;
    }
  }, [uid, reload]);

  const summary = useMemo(() => computeSummary(profile, incomes, txs, budgets, goals, month), [profile, incomes, txs, budgets, goals, month]);

  const showToast = useCallback((t: Omit<ToastMsg, 'id'>) => setToast({ ...t, id: Date.now() }), []);
  const celebrate = useCallback(
    (title: string, body?: string) => {
      setConfetti(Date.now());
      tap('success');
      showToast({ title, body, mood: 'joy', tone: 'good' });
    },
    [showToast],
  );

  /** Compare budgets before/after a new expense and let Nemo react. */
  const checkAlerts = useCallback(
    (next: Tx[], added: Omit<Tx, 'id'>[]) => {
      if (!profile || !added.some((a) => a.type === 'expense')) return;
      const m = monthKey(new Date());
      const before = computeSummary(profile, incomes, txs, budgets, goals, m);
      const after = computeSummary(profile, incomes, next, budgets, goals, m);
      const cur = profile.currency;
      for (const b of after.catBudgets) {
        const prev = before.catBudgets.find((x) => x.category === b.category);
        const was = prev?.pct ?? 0;
        if (was <= 1 && b.pct > 1) {
          tap('warning');
          showToast({ title: `${b.emoji} ${b.label} budget crossed`, body: `You're ${money(b.spent - b.limit, cur)} over. Want a plan to recover?`, mood: 'worried', tone: 'warn' });
          if (profile.notif_prefs?.alerts) notifyNow('Spending limit alert 🚨', `${b.label} is ${money(b.spent - b.limit, cur)} over budget this month.`, '/plan', 2);
          return;
        }
        if (was < 0.8 && b.pct >= 0.8) {
          tap('warning');
          showToast({ title: `${b.emoji} ${b.label} at ${Math.round(b.pct * 100)}%`, body: `${money(b.left, cur)} left for ${after.daysLeft} days.`, mood: 'thinking', tone: 'info' });
          if (profile.notif_prefs?.alerts) notifyNow('Heads up from Nemo 👀', `${b.label} has used ${Math.round(b.pct * 100)}% of its budget.`, '/plan', 2);
          return;
        }
      }
      if (after.budgetPct != null && (before.budgetPct ?? 0) <= 1 && after.budgetPct > 1) {
        tap('warning');
        showToast({ title: 'Monthly budget crossed', body: `${money(-(after.budgetLeft ?? 0), cur)} over the plan.`, mood: 'worried', tone: 'warn' });
      }
    },
    [profile, incomes, txs, budgets, goals, showToast],
  );

  const updateProfile = useCallback(
    async (patch: Partial<Profile>) => {
      if (!uid) return;
      setProfile((p) => (p ? { ...p, ...patch } : p));
      const r = await supabase.from('profiles').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', uid).select().single();
      setProfile(must(r) as Profile);
    },
    [uid],
  );

  const addTxs = useCallback(
    async (list: Omit<Tx, 'id'>[]) => {
      if (!list.length) return;
      const r = await supabase.from('transactions').insert(list).select();
      const rows = (must(r) as Tx[]).map((x) => ({ ...x, amount: Number(x.amount) }));
      const next = [...rows, ...txs].sort((a, b) => (a.date < b.date ? 1 : -1));
      checkAlerts(next, list);
      setTxs(next);
      monthTouched.current = true;
      setMonth(latestDataMonth(next));
    },
    [txs, checkAlerts],
  );
  const addTx = useCallback((t: Omit<Tx, 'id'>) => addTxs([t]), [addTxs]);

  const updateTx = useCallback(async (id: string, patch: Partial<Tx>) => {
    const r = await supabase.from('transactions').update(patch).eq('id', id).select().single();
    const row = must(r) as Tx;
    setTxs((all) => all.map((t) => (t.id === id ? { ...row, amount: Number(row.amount) } : t)).sort((a, b) => (a.date < b.date ? 1 : -1)));
  }, []);

  const deleteTx = useCallback(async (id: string) => {
    const prev = txs;
    setTxs((all) => all.filter((t) => t.id !== id));
    const r = await supabase.from('transactions').delete().eq('id', id);
    if (r.error) {
      setTxs(prev);
      throw new Error(r.error.message);
    }
  }, [txs]);

  const saveIncome = useCallback(async (i: Partial<Income> & { source: string; amount: number; frequency: string }) => {
    const r = i.id
      ? await supabase.from('incomes').update({ source: i.source, amount: i.amount, frequency: i.frequency, is_primary: !!i.is_primary }).eq('id', i.id).select().single()
      : await supabase.from('incomes').insert({ source: i.source, amount: i.amount, frequency: i.frequency, is_primary: !!i.is_primary }).select().single();
    const row = must(r) as Income;
    setIncomes((all) => (i.id ? all.map((x) => (x.id === i.id ? { ...row, amount: Number(row.amount) } : x)) : [...all, { ...row, amount: Number(row.amount) }]));
  }, []);

  const deleteIncome = useCallback(async (id: string) => {
    must(await supabase.from('incomes').delete().eq('id', id));
    setIncomes((all) => all.filter((x) => x.id !== id));
  }, []);

  const saveBudget = useCallback(async (category: string, amount: number) => {
    const r = await supabase.from('budgets').upsert({ user_id: uid, category, amount }, { onConflict: 'user_id,category' }).select().single();
    const row = must(r) as Budget;
    setBudgets((all) => [...all.filter((b) => b.category !== category), { ...row, amount: Number(row.amount) }]);
  }, [uid]);

  const deleteBudget = useCallback(async (category: string) => {
    must(await supabase.from('budgets').delete().eq('category', category));
    setBudgets((all) => all.filter((b) => b.category !== category));
  }, []);

  const saveGoal = useCallback(
    async (g: Partial<Goal> & { name: string; target: number }) => {
      const before = goals.find((x) => x.id === g.id);
      const body = { name: g.name, target: g.target, saved: g.saved ?? 0, emoji: g.emoji ?? '🎯', deadline: g.deadline ?? null };
      const r = g.id ? await supabase.from('goals').update(body).eq('id', g.id).select().single() : await supabase.from('goals').insert(body).select().single();
      const row = must(r) as Goal;
      const fixed = { ...row, target: Number(row.target), saved: Number(row.saved) };
      setGoals((all) => (g.id ? all.map((x) => (x.id === g.id ? fixed : x)) : [...all, fixed]));
      if (fixed.saved >= fixed.target && (!before || before.saved < before.target)) celebrate(`${fixed.emoji} ${fixed.name} reached!`, 'You did it. Nemo is doing a happy dance.');
      else if (before && fixed.saved > before.saved) {
        tap('success');
        showToast({ title: `+${money(fixed.saved - before.saved, profile?.currency)} to ${fixed.name}`, body: `${Math.round((fixed.saved / fixed.target) * 100)}% there. Every bit counts!`, mood: 'happy', tone: 'good' });
      }
    },
    [goals, celebrate, showToast, profile?.currency],
  );

  const deleteGoal = useCallback(async (id: string) => {
    must(await supabase.from('goals').delete().eq('id', id));
    setGoals((all) => all.filter((x) => x.id !== id));
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const value: Ctx = {
    session, ready, loaded, loading, error, profile, incomes, txs, budgets, goals,
    month, setMonth: (m) => { monthTouched.current = true; setMonth(m); },
    summary, reload, updateProfile, addTx, addTxs, updateTx, deleteTx, saveIncome, deleteIncome, saveBudget, deleteBudget, saveGoal, deleteGoal,
    toast, showToast, confetti, celebrate, signOut,
  };
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp outside provider');
  return c;
}
