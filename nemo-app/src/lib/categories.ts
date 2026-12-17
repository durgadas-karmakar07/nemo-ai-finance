export type Cat = { key: string; label: string; emoji: string; color: string; discretionary?: boolean };

export const EXPENSE_CATS: Cat[] = [
  { key: 'Housing', label: 'Rent & housing', emoji: '🏠', color: '#7B6CF0' },
  { key: 'Groceries', label: 'Groceries', emoji: '🛒', color: '#34C8AD' },
  { key: 'Transport', label: 'Transport', emoji: '🚌', color: '#4AA3F0' },
  { key: 'Bills', label: 'Utilities & bills', emoji: '⚡', color: '#F4B53F' },
  { key: 'Food', label: 'Food & dining', emoji: '🍔', color: '#F2685A', discretionary: true },
  { key: 'Shopping', label: 'Shopping', emoji: '🛍️', color: '#EC6FA6', discretionary: true },
  { key: 'Entertainment', label: 'Entertainment', emoji: '🎬', color: '#A77BF3', discretionary: true },
  { key: 'Subscriptions', label: 'Subscriptions', emoji: '📺', color: '#FF9F43', discretionary: true },
  { key: 'Healthcare', label: 'Healthcare', emoji: '💊', color: '#2EC4E6' },
  { key: 'Debt', label: 'Loans & EMI', emoji: '💳', color: '#5C6B68' },
  { key: 'Other', label: 'Other', emoji: '📦', color: '#B8B2A7' },
];

export const INCOME_CATS: Cat[] = [
  { key: 'Salary', label: 'Salary', emoji: '💼', color: '#0F8F7A' },
  { key: 'Freelance', label: 'Freelance', emoji: '💻', color: '#4AA3F0' },
  { key: 'Business', label: 'Business', emoji: '🏪', color: '#7B6CF0' },
  { key: 'Investments', label: 'Investments', emoji: '📈', color: '#F4B53F' },
  { key: 'Gift', label: 'Gift / family', emoji: '🎁', color: '#EC6FA6' },
  { key: 'Other', label: 'Other', emoji: '💰', color: '#B8B2A7' },
];

const all = [...EXPENSE_CATS, ...INCOME_CATS];
export const cat = (key?: string | null, type: 'expense' | 'income' = 'expense'): Cat =>
  (type === 'income' ? INCOME_CATS : EXPENSE_CATS).find((c) => c.key === key) ??
  all.find((c) => c.key === key) ?? { key: key || 'Other', label: key || 'Other', emoji: '📦', color: '#B8B2A7' };

export const FREQUENCIES = [
  { key: 'monthly', label: 'Monthly' },
  { key: 'biweekly', label: 'Every 2 weeks' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'yearly', label: 'Yearly' },
  { key: 'one-time', label: 'One-time' },
];

export const toMonthly = (amount: number, freq: string) => {
  switch (freq) {
    case 'weekly': return (amount * 52) / 12;
    case 'biweekly': return (amount * 26) / 12;
    case 'yearly': return amount / 12;
    case 'one-time': return 0;
    default: return amount;
  }
};
