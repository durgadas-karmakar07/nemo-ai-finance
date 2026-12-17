const fmtCache: Record<string, Intl.NumberFormat> = {};

export const SYMBOLS: Record<string, string> = { INR: '₹', USD: '$', EUR: '€', GBP: '£', AED: 'AED ' };

export function money(n: number | null | undefined, currency = 'INR', opts: { sign?: boolean; compact?: boolean } = {}) {
  const v = Number(n ?? 0);
  const sym = SYMBOLS[currency] ?? currency + ' ';
  const abs = Math.abs(v);
  let body: string;
  if (opts.compact && abs >= 100000 && currency === 'INR') body = (abs / 100000).toFixed(abs >= 1000000 ? 0 : 1).replace(/\.0$/, '') + 'L';
  else if (opts.compact && abs >= 1000) body = (abs / 1000).toFixed(abs >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'k';
  else {
    const key = currency === 'INR' ? 'en-IN' : 'en-US';
    fmtCache[key] ??= new Intl.NumberFormat(key, { maximumFractionDigits: 0 });
    body = fmtCache[key].format(Math.round(abs));
  }
  const sign = v < 0 ? '−' : opts.sign && v > 0 ? '+' : '';
  return `${sign}${sym}${body}`;
}

export const monthKey = (d: Date | string) => {
  const x = typeof d === 'string' ? new Date(d) : d;
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthLabel = (key: string, long = false) => {
  const [y, m] = key.split('-').map(Number);
  const full = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${long ? full[m - 1] : MONTHS[m - 1]} ${y}`;
};
export const shiftMonth = (key: string, delta: number) => {
  const [y, m] = key.split('-').map(Number);
  return monthKey(new Date(y, m - 1 + delta, 1));
};
export const dayLabel = (iso: string) => {
  const d = new Date(iso + (iso.length === 10 ? 'T00:00:00' : ''));
  const today = new Date();
  const y = new Date(); y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
export const isoDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

export const parseAmount = (s: string) => {
  const n = Number(String(s).replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : 0;
};
