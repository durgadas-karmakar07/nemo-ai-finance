export type Profile = {
  id: string;
  name: string | null;
  age_range: string | null;
  employment: string | null;
  occupation: string | null;
  currency: string;
  pay_frequency: string | null;
  primary_income_source: string | null;
  current_savings: number;
  total_debt: number;
  monthly_debt_payment: number;
  other_commitments: number;
  expected_expenses: Record<string, number>;
  goals: string[];
  challenges: string[];
  monthly_budget: number | null;
  onboarding: { done?: string[]; voice?: boolean; statement?: { file: string; count: number; at: string } };
  onboarding_complete: boolean;
  notif_prefs: { budget: boolean; goals: boolean; alerts: boolean; summary: boolean };
  is_demo: boolean;
};

export type Income = { id: string; source: string; amount: number; frequency: string; is_primary: boolean };

export type Tx = {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
  source: 'manual' | 'statement' | 'demo' | string;
};

export type Budget = { id: string; category: string; amount: number };
export type Goal = { id: string; name: string; target: number; saved: number; emoji: string; deadline: string | null };
export type Conversation = { id: string; title: string; created_at: string; updated_at: string };

export type ChatCard =
  | { type: 'breakdown'; items: { label: string; value: number }[] }
  | { type: 'budget'; items: { label: string; spent: number; limit: number }[] }
  | { type: 'goal'; items: { label: string; saved: number; target: number }[] }
  | { type: 'stat'; items: { label: string; value: number; note?: string }[] };

export type Message = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  meta?: { mood?: string; card?: ChatCard | null; suggestions?: string[]; sources?: string[] } | null;
  created_at: string;
};
