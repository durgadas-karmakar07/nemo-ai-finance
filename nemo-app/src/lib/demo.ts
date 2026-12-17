import { isoDate, monthKey } from './format';
import { supabase } from './supabase';

const rand = () => Math.random().toString(36).slice(2, 10);

/** Builds a realistic 2-month history so judges can explore without their own data. */
function demoTransactions() {
  const now = new Date();
  const out: { date: string; description: string; amount: number; type: 'income' | 'expense'; category: string; source: string }[] = [];
  const months = [new Date(now.getFullYear(), now.getMonth() - 1, 1), new Date(now.getFullYear(), now.getMonth(), 1)];
  months.forEach((m, mi) => {
    const add = (day: number, description: string, amount: number, category: string, type: 'income' | 'expense' = 'expense') => {
      const d = new Date(m.getFullYear(), m.getMonth(), day);
      if (d > now) return;
      out.push({ date: isoDate(d), description, amount, type, category, source: 'demo' });
    };
    const bump = mi === 1 ? 1.25 : 1; // this month the food habit is creeping up
    add(1, 'Salary — Pixelworks Pvt Ltd', 72000, 'Salary', 'income');
    add(1, 'Metro card recharge', 500, 'Transport');
    add(2, 'Rent — Sunrise Apartments', 18000, 'Housing');
    add(3, 'Netflix', 649, 'Subscriptions');
    add(3, 'Spotify Premium', 119, 'Subscriptions');
    add(5, 'Cult.fit membership', 1500, 'Subscriptions');
    add(8, 'YouTube Premium', 129, 'Subscriptions');
    add(5, 'Electricity — BESCOM', 1840, 'Bills');
    add(10, 'Airtel postpaid', 599, 'Bills');
    add(7, 'Car loan EMI — HDFC', 6500, 'Debt');
    [4, 11, 18, 25].forEach((d, i) => add(d, 'BigBasket groceries', [1480, 1625, 1390, 1710][i], 'Groceries'));
    [6, 9, 13, 16, 20, 23, 27, 29].forEach((d, i) => add(d, i % 2 ? 'Zomato order' : 'Swiggy order', Math.round([420, 385, 560, 310, 690, 445, 520, 380][i] * bump), 'Food'));
    [3, 8, 14, 19, 24].forEach((d, i) => add(d, 'Uber ride', [240, 315, 198, 276, 350][i], 'Transport'));
    add(12, 'Amazon — headphones', 2199, 'Shopping');
    add(22, 'Myntra order', 1899, 'Shopping');
    add(15, 'PVR — movie night', 780, 'Entertainment');
    add(17, 'Apollo Pharmacy', 640, 'Healthcare');
    add(15, 'Freelance — logo project', 8000, 'Freelance', 'income');
    add(26, 'Weekend brunch — Third Wave', 1150, 'Food');
  });
  return out;
}

/** Creates a ready account (no confirmation email) and signs in. */
export async function register(email: string, password: string, name: string) {
  const reg = await supabase.rpc('nemo_register', { p_email: email, p_password: password, p_name: name });
  if (reg.error) throw new Error(reg.error.message);
  const r = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (r.error) throw r.error;
  return r.data.user.id;
}

export async function startDemo() {
  const email = `demo.${rand()}@nemo-demo.app`;
  const password = `Nemo-${rand()}-${rand()}`;
  const uid = await register(email, password, 'Aarav');
  await seedDemo(uid);
}

export async function seedDemo(uid: string) {
  const prof = {
    id: uid,
    name: 'Aarav',
    age_range: '25–34',
    employment: 'Salaried',
    occupation: 'Product designer',
    currency: 'INR',
    pay_frequency: 'monthly',
    primary_income_source: 'Salary',
    current_savings: 85000,
    total_debt: 120000,
    monthly_debt_payment: 6500,
    other_commitments: 0,
    expected_expenses: { Housing: 18000, Groceries: 6000, Transport: 3000, Bills: 2500, Food: 3500, Shopping: 4000, Entertainment: 2000, Subscriptions: 1200, Healthcare: 1000, Other: 1500 },
    goals: ['Build savings', 'Reduce unnecessary spending', 'Save for a major purchase'],
    challenges: ['Spending more than planned'],
    monthly_budget: 48000,
    onboarding: { done: ['about', 'income', 'expenses', 'savings', 'goals', 'statement'] },
    onboarding_complete: true,
    is_demo: true,
  };
  const r1 = await supabase.from('profiles').upsert(prof);
  if (r1.error) throw r1.error;
  await Promise.all([
    supabase.from('incomes').insert([
      { user_id: uid, source: 'Salary', amount: 72000, frequency: 'monthly', is_primary: true },
      { user_id: uid, source: 'Freelance', amount: 8000, frequency: 'monthly', is_primary: false },
    ]),
    supabase.from('transactions').insert(demoTransactions().map((t) => ({ ...t, user_id: uid }))),
    supabase.from('budgets').insert(
      [
        ['Food', 3500],
        ['Shopping', 4000],
        ['Groceries', 6500],
        ['Entertainment', 2000],
        ['Transport', 2500],
        ['Subscriptions', 2000],
      ].map(([category, amount]) => ({ user_id: uid, category, amount })),
    ),
    supabase.from('goals').insert([
      { user_id: uid, name: 'Goa trip', target: 30000, saved: 24500, emoji: '🏖️', deadline: isoDate(new Date(Date.now() + 1000 * 60 * 60 * 24 * 75)) },
      { user_id: uid, name: 'Emergency fund', target: 216000, saved: 85000, emoji: '🛟', deadline: null },
      { user_id: uid, name: 'New MacBook', target: 120000, saved: 18000, emoji: '💻', deadline: null },
    ]),
  ]);
  return monthKey(new Date());
}
