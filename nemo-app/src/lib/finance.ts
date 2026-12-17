import type { Mood } from '@/components/Nemo';
import { EXPENSE_CATS, cat, toMonthly } from './categories';
import { isoDate, money, monthKey, monthLabel, shiftMonth } from './format';
import type { Budget, Goal, Income, Profile, Tx } from './types';

export type CatRow = { key: string; label: string; emoji: string; color: string; value: number; pct: number };
export type CatBudget = { category: string; label: string; emoji: string; color: string; limit: number; spent: number; pct: number; left: number };
export type Insight = { id: string; tone: 'good' | 'warn' | 'info'; emoji: string; title: string; body: string; ask?: string };

export type Summary = {
  month: string;
  isCurrent: boolean;
  currency: string;
  plannedIncome: number;
  actualIncome: number;
  income: number;
  incomeIsEstimate: boolean;
  actualSpent: number;
  estimatedExpenses: number;
  spent: number;
  spentIsEstimate: boolean;
  available: number;
  savings: number;
  savingsRate: number;
  byCategory: CatRow[];
  budgetTotal: number | null;
  budgetLeft: number | null;
  budgetPct: number | null;
  catBudgets: CatBudget[];
  safeToday: number | null;
  daysLeft: number;
  monthProgress: number;
  subscriptions: { name: string; amount: number }[];
  subsTotal: number;
  trend: { label: string; value: number }[];
  health: number;
  mood: Mood;
  monthTx: Tx[];
  hasData: boolean;
  insights: Insight[];
};

const SUB_RE = /netflix|spotify|prime|hotstar|disney|youtube|apple|icloud|google one|zee5|sonyliv|jiocinema|audible|linkedin|chatgpt|openai|notion|canva|gym|cult\.?fit/i;

export function latestDataMonth(txs: Tx[]) {
  const cur = monthKey(new Date());
  if (!txs.length) return cur;
  if (txs.some((t) => t.date.startsWith(cur))) return cur;
  return txs.reduce((m, t) => (t.date.slice(0, 7) > m ? t.date.slice(0, 7) : m), '0000-00');
}

export function computeSummary(p: Profile | null, incomes: Income[], txs: Tx[], budgets: Budget[], goals: Goal[], month: string): Summary {
  const currency = p?.currency || 'INR';
  const now = new Date();
  const isCurrent = month === monthKey(now);
  const monthTx = txs.filter((t) => t.date.startsWith(month)).sort((a, b) => (a.date < b.date ? 1 : -1));

  const plannedIncome = incomes.reduce((a, i) => a + toMonthly(Number(i.amount), i.frequency), 0);
  const actualIncome = monthTx.filter((t) => t.type === 'income').reduce((a, t) => a + Number(t.amount), 0);
  const expenses = monthTx.filter((t) => t.type === 'expense');
  const actualSpent = expenses.reduce((a, t) => a + Number(t.amount), 0);
  const expected = p?.expected_expenses ?? {};
  const estimatedExpenses =
    Object.values(expected).reduce((a, v) => a + Number(v || 0), 0) + Number(p?.monthly_debt_payment || 0) + Number(p?.other_commitments || 0);

  const incomeIsEstimate = actualIncome === 0;
  const income = incomeIsEstimate ? plannedIncome : Math.max(actualIncome, isCurrent ? actualIncome : actualIncome);
  const spentIsEstimate = expenses.length === 0;
  const spent = spentIsEstimate ? estimatedExpenses : actualSpent;

  // category breakdown (actual if we have it, otherwise the user's own estimates)
  const map = new Map<string, number>();
  if (!spentIsEstimate) for (const t of expenses) map.set(t.category, (map.get(t.category) ?? 0) + Number(t.amount));
  else {
    for (const [k, v] of Object.entries(expected)) if (Number(v) > 0) map.set(k, Number(v));
    if (Number(p?.monthly_debt_payment)) map.set('Debt', (map.get('Debt') ?? 0) + Number(p?.monthly_debt_payment));
  }
  const catTotal = [...map.values()].reduce((a, b) => a + b, 0) || 1;
  const byCategory: CatRow[] = [...map.entries()]
    .map(([k, v]) => {
      const c = cat(k);
      return { key: k, label: c.label, emoji: c.emoji, color: c.color, value: v, pct: v / catTotal };
    })
    .sort((a, b) => b.value - a.value);

  // budgets
  const catBudgets: CatBudget[] = budgets
    .map((b) => {
      const c = cat(b.category);
      const sp = expenses.filter((t) => t.category === b.category).reduce((a, t) => a + Number(t.amount), 0);
      return { category: b.category, label: c.label, emoji: c.emoji, color: c.color, limit: Number(b.amount), spent: sp, pct: b.amount ? sp / Number(b.amount) : 0, left: Number(b.amount) - sp };
    })
    .sort((a, b) => b.pct - a.pct);
  const budgetTotal = p?.monthly_budget ? Number(p.monthly_budget) : catBudgets.length ? catBudgets.reduce((a, b) => a + b.limit, 0) : null;
  const budgetLeft = budgetTotal != null ? budgetTotal - actualSpent : null;
  const budgetPct = budgetTotal ? actualSpent / budgetTotal : null;

  const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = isCurrent ? dim - now.getDate() + 1 : 0;
  const monthProgress = isCurrent ? now.getDate() / dim : 1;
  let safeToday: number | null = null;
  if (isCurrent && (budgetTotal || income)) {
    const base = budgetTotal ?? income * 0.8; // keep 20% for savings when no budget is set
    safeToday = Math.max(0, (base - actualSpent) / Math.max(1, daysLeft));
  }

  // subscriptions
  const subMap = new Map<string, number>();
  for (const t of expenses)
    if (t.category === 'Subscriptions' || SUB_RE.test(t.description)) {
      const name = (t.description.match(SUB_RE)?.[0] ?? t.description).replace(/\b\w/g, (m) => m.toUpperCase()).trim();
      subMap.set(name, (subMap.get(name) ?? 0) + Number(t.amount));
    }
  const subscriptions = [...subMap.entries()].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
  const subsTotal = subscriptions.reduce((a, s) => a + s.amount, 0) || (spentIsEstimate ? Number(expected.Subscriptions || 0) : 0);

  // 6-month trend
  const trend = Array.from({ length: 6 }, (_, i) => {
    const m = shiftMonth(month, i - 5);
    const v = txs.filter((t) => t.type === 'expense' && t.date.startsWith(m)).reduce((a, t) => a + Number(t.amount), 0);
    return { label: monthLabel(m).slice(0, 3), value: v };
  });

  const available = income - spent;
  const savingsRate = income > 0 ? available / income : 0;

  // money health score -> Nemo's mood
  let health = 55;
  if (income > 0) {
    if (savingsRate >= 0.2) health += 25;
    else if (savingsRate >= 0.1) health += 12;
    else if (savingsRate < 0) health -= 30;
    else health -= 5;
  }
  if (budgetPct != null && isCurrent) health += budgetPct <= monthProgress + 0.05 ? 10 : budgetPct > 1 ? -20 : -8;
  if (catBudgets.some((b) => b.pct > 1)) health -= 8;
  if (income > 0 && Number(p?.monthly_debt_payment || 0) / income > 0.4) health -= 12;
  if (goals.some((g) => g.saved > 0)) health += 6;
  health = Math.max(5, Math.min(98, Math.round(health)));
  const mood: Mood = health >= 62 ? 'happy' : health >= 42 ? 'thinking' : 'worried';

  const hasData = txs.length > 0 || plannedIncome > 0 || estimatedExpenses > 0;
  const s: Summary = {
    month, isCurrent, currency, plannedIncome, actualIncome, income, incomeIsEstimate, actualSpent, estimatedExpenses, spent, spentIsEstimate,
    available, savings: Number(p?.current_savings || 0), savingsRate, byCategory, budgetTotal, budgetLeft, budgetPct, catBudgets, safeToday,
    daysLeft, monthProgress, subscriptions, subsTotal, trend, health, mood, monthTx, hasData, insights: [],
  };
  s.insights = buildInsights(s, goals, p);
  return s;
}

function buildInsights(s: Summary, goals: Goal[], p: Profile | null): Insight[] {
  const out: Insight[] = [];
  const m = (n: number) => money(n, s.currency);
  const top = s.byCategory[0];
  if (s.income > 0 && s.spent > s.income)
    out.push({ id: 'over', tone: 'warn', emoji: '🚨', title: 'Spending is above income', body: `${m(s.spent - s.income)} more went out than came in${s.spentIsEstimate ? ' (based on your estimates)' : ''}.`, ask: 'Am I spending more than I earn? What should I cut first?' });
  for (const b of s.catBudgets.filter((b) => b.pct > 1).slice(0, 2))
    out.push({ id: 'bo-' + b.category, tone: 'warn', emoji: b.emoji, title: `${b.label} budget crossed`, body: `You're ${m(b.spent - b.limit)} over the ${m(b.limit)} you planned.`, ask: `I crossed my ${b.label} budget. How do I get back on track?` });
  for (const b of s.catBudgets.filter((b) => b.pct >= 0.8 && b.pct <= 1).slice(0, 1))
    out.push({ id: 'bn-' + b.category, tone: 'info', emoji: b.emoji, title: `${b.label} is at ${Math.round(b.pct * 100)}%`, body: `Only ${m(b.left)} left here for ${s.daysLeft} day${s.daysLeft === 1 ? '' : 's'}.` });
  if (top && s.hasData)
    out.push({ id: 'top', tone: 'info', emoji: top.emoji, title: `Biggest expense: ${top.label}`, body: `${m(top.value)} — ${Math.round(top.pct * 100)}% of your ${s.spentIsEstimate ? 'estimated ' : ''}spending.`, ask: 'Where am I spending most of my money?' });
  if (s.subscriptions.length >= 2)
    out.push({ id: 'subs', tone: 'info', emoji: '📺', title: `${s.subscriptions.length} recurring subscriptions`, body: `${m(s.subsTotal)} this month: ${s.subscriptions.slice(0, 3).map((x) => x.name).join(', ')}.`, ask: 'How much am I spending on subscriptions?' });
  const disc = s.byCategory.filter((c) => EXPENSE_CATS.find((e) => e.key === c.key)?.discretionary);
  const discTotal = disc.reduce((a, c) => a + c.value, 0);
  if (discTotal > 0 && s.income > 0 && discTotal / s.income > 0.12)
    out.push({ id: 'disc', tone: 'info', emoji: '✂️', title: 'Easy win available', body: `Trimming food, shopping & fun by 20% frees up ${m(discTotal * 0.2)} a month.`, ask: 'How can I reduce my monthly expenses?' });
  if (s.income > 0 && s.available > 0)
    out.push({ id: 'left', tone: 'good', emoji: '🌱', title: `${m(s.available)} left after expenses`, body: s.savingsRate >= 0.2 ? `That's a ${Math.round(s.savingsRate * 100)}% savings rate — lovely.` : 'Moving part of it to a goal now makes saving automatic.', ask: 'How much should I save from my paycheck?' });
  const near = goals.find((g) => g.saved / g.target >= 0.75 && g.saved < g.target);
  if (near) out.push({ id: 'goal', tone: 'good', emoji: near.emoji, title: `${near.name} is ${Math.round((near.saved / near.target) * 100)}% done`, body: `Just ${m(near.target - near.saved)} to go!` });
  if (!s.monthTx.length)
    out.push({ id: 'nodata', tone: 'info', emoji: '📄', title: s.spentIsEstimate ? 'These are estimates' : 'No activity this month', body: 'Upload a bank statement or log a few spends and Nemo gets much sharper.' });
  if (p && !p.monthly_budget && !s.catBudgets.length && s.income > 0)
    out.push({ id: 'nobudget', tone: 'info', emoji: '🎯', title: 'No budget yet', body: `A simple plan: spend ${m(s.income * 0.5)} on needs, ${m(s.income * 0.3)} on wants, save ${m(s.income * 0.2)}.`, ask: 'Help me set a monthly budget' });
  return out.slice(0, 6);
}

/** Everything Nemo is allowed to know — the AI must answer only from this. */
export function aiSnapshot(s: Summary, p: Profile | null, incomes: Income[], txs: Tx[], goals: Goal[]) {
  const recent = [...txs].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 30);
  return {
    today: isoDate(),
    currency: s.currency,
    viewingMonth: monthLabel(s.month, true),
    user: p
      ? {
          name: p.name, ageRange: p.age_range, employment: p.employment, occupation: p.occupation, payFrequency: p.pay_frequency,
          currentSavings: p.current_savings, totalDebt: p.total_debt, monthlyDebtRepayment: p.monthly_debt_payment,
          otherMonthlyCommitments: p.other_commitments, goals: p.goals, challenges: p.challenges,
          estimatedMonthlyExpensesFromOnboarding: p.expected_expenses,
        }
      : null,
    incomeSources: incomes.map((i) => ({ source: i.source, amount: i.amount, frequency: i.frequency, monthlyEquivalent: Math.round(toMonthly(i.amount, i.frequency)) })),
    thisMonth: {
      income: Math.round(s.income), incomeIsEstimate: s.incomeIsEstimate, actualIncomeRecorded: s.actualIncome, plannedMonthlyIncome: Math.round(s.plannedIncome),
      spent: Math.round(s.spent), spentIsEstimate: s.spentIsEstimate, actualSpentRecorded: s.actualSpent, estimatedMonthlyExpenses: s.estimatedExpenses,
      leftAfterExpenses: Math.round(s.available), savingsRatePct: Math.round(s.savingsRate * 100),
      daysLeftInMonth: s.daysLeft, safeToSpendPerDay: s.safeToday != null ? Math.round(s.safeToday) : null,
      overallBudget: s.budgetTotal, budgetLeft: s.budgetLeft,
      categoryBreakdown: s.byCategory.map((c) => ({ category: c.label, amount: Math.round(c.value), pct: Math.round(c.pct * 100) })),
      categoryBudgets: s.catBudgets.map((b) => ({ category: b.label, limit: b.limit, spent: Math.round(b.spent), left: Math.round(b.left) })),
      subscriptions: s.subscriptions, subscriptionsTotal: s.subsTotal,
    },
    last6MonthsSpending: s.trend,
    savingsGoals: goals.map((g) => ({ name: g.name, target: g.target, saved: g.saved, deadline: g.deadline })),
    moneyHealthScore: s.health,
    recentTransactions: recent.map((t) => ({ date: t.date, description: t.description, amount: t.amount, type: t.type, category: t.category, source: t.source })),
    totalTransactionsOnRecord: txs.length,
  };
}

export function dataSources(p: Profile | null, txs: Tx[]) {
  const src: string[] = [];
  if (p?.onboarding_complete) src.push('Your profile answers');
  const st = txs.filter((t) => t.source === 'statement').length;
  if (st) src.push(`Bank statement · ${st} transactions`);
  const man = txs.filter((t) => t.source === 'manual').length;
  if (man) src.push(`${man} manual entries`);
  const demo = txs.filter((t) => t.source === 'demo').length;
  if (demo) src.push(`Demo data · ${demo} transactions`);
  return src;
}
