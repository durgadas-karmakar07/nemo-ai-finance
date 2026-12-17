import cors from 'cors';
import express from 'express';
import { AIError, generate } from '../lib/gemini.js';
import { sampleStatement } from '../lib/samplePdf.js';

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://objmauwbegvzmopvdztg.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_ecISEyx3Qhlx0uyvKCAnuA_F_ePivoo';

const EXPENSE_CATS = ['Housing', 'Groceries', 'Transport', 'Bills', 'Food', 'Shopping', 'Entertainment', 'Subscriptions', 'Healthcare', 'Debt', 'Other'];
const INCOME_CATS = ['Salary', 'Freelance', 'Business', 'Investments', 'Gift', 'Other'];

const app = express();
app.use(cors());

// ---------- auth: verify the Supabase session token ----------
const tokenCache = new Map();
async function requireUser(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Please sign in again.', code: 'auth' });
  const hit = tokenCache.get(token);
  if (hit && hit.exp > Date.now()) {
    req.user = hit.user;
    return next();
  }
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { Authorization: `Bearer ${token}`, apikey: SUPABASE_KEY } });
    if (!r.ok) return res.status(401).json({ error: 'Your session expired. Please sign in again.', code: 'auth' });
    const user = await r.json();
    tokenCache.set(token, { user, exp: Date.now() + 5 * 60 * 1000 });
    if (tokenCache.size > 500) tokenCache.delete(tokenCache.keys().next().value);
    req.user = user;
    next();
  } catch {
    res.status(503).json({ error: 'Could not verify your session. Try again.', code: 'auth_unavailable' });
  }
}

// ---------- tiny per-user rate limit ----------
const hits = new Map();
function limit(max, windowMs) {
  return (req, res, next) => {
    const k = (req.user?.id || req.ip) + req.path;
    const now = Date.now();
    const arr = (hits.get(k) || []).filter((t) => now - t < windowMs);
    if (arr.length >= max) return res.status(429).json({ error: 'Slow down a little — try again in a minute.', code: 'rate_limited' });
    arr.push(now);
    hits.set(k, arr);
    next();
  };
}

const fail = (res, e) => {
  const status = e instanceof AIError ? e.status : 500;
  console.error('[nemo]', e?.message);
  res.status(status).json({ error: e instanceof AIError ? e.message : 'Something went wrong on our side. Please try again.', code: e?.code || 'server' });
};

app.get(['/', '/api', '/api/health'], (_req, res) =>
  res.json({ ok: true, name: 'nemo-server', model: process.env.GEMINI_MODEL || 'gemini-3.5-flash', aiConfigured: Boolean(process.env.GEMINI_API_KEY) }),
);

// ---------- sample statement for demos ----------
app.get('/api/sample-statement', (_req, res) => {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'inline; filename="horizon-bank-statement.pdf"');
  res.send(sampleStatement());
});

// ---------- bank statement → transactions ----------
const STATEMENT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    isStatement: { type: 'BOOLEAN' },
    reason: { type: 'STRING' },
    bankName: { type: 'STRING' },
    currency: { type: 'STRING' },
    periodStart: { type: 'STRING' },
    periodEnd: { type: 'STRING' },
    openingBalance: { type: 'NUMBER' },
    closingBalance: { type: 'NUMBER' },
    transactions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          date: { type: 'STRING', description: 'YYYY-MM-DD' },
          description: { type: 'STRING', description: 'Short clean merchant/payee name, e.g. "Swiggy", "Rent — Greenview Homes", "Salary — Acme"' },
          amount: { type: 'NUMBER', description: 'Always positive' },
          type: { type: 'STRING', enum: ['income', 'expense'] },
          category: { type: 'STRING', enum: [...new Set([...EXPENSE_CATS, ...INCOME_CATS])] },
          confidence: { type: 'NUMBER', description: '0..1 how sure you are about the category' },
        },
        required: ['date', 'description', 'amount', 'type', 'category'],
      },
    },
  },
  required: ['isStatement', 'transactions'],
};

app.post('/api/statement', requireUser, limit(8, 10 * 60 * 1000), express.raw({ type: () => true, limit: '6mb' }), async (req, res) => {
  try {
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || buf.length < 100) return res.status(400).json({ error: 'The file looks empty. Please pick your statement again.', code: 'empty' });
    if (buf.length > 4.2 * 1024 * 1024) return res.status(413).json({ error: 'That PDF is larger than 4 MB. Please upload a shorter statement (one month works best).', code: 'too_large' });
    if (buf.subarray(0, 1024).indexOf('%PDF') === -1) return res.status(415).json({ error: "That doesn't look like a PDF. Please upload your bank statement as a PDF file.", code: 'not_pdf' });
    if (buf.indexOf('/Encrypt') !== -1)
      return res.status(422).json({ error: 'This PDF is password-protected. Please upload an unlocked copy — most bank apps let you download one without a password.', code: 'encrypted' });

    const { data } = await generate({
      system:
        'You are a meticulous bank-statement parser for a personal finance app. Extract EVERY transaction row exactly as printed. Never invent rows or amounts. ' +
        'Debits/withdrawals are "expense", credits/deposits are "income". Skip opening/closing balance lines. Convert dates to YYYY-MM-DD. ' +
        `Expense categories: ${EXPENSE_CATS.join(', ')} (Food = restaurants/food delivery like Swiggy, Zomato, cafes; Groceries = supermarkets, Blinkit, BigBasket, DMart; Bills = electricity, phone, internet, gas, water; Subscriptions = Netflix, Spotify, YouTube, gym memberships, software; Debt = EMI, loan, credit card bill; ATM cash withdrawals = Other). ` +
        `Income categories: ${INCOME_CATS.join(', ')} (interest = Investments). ` +
        'If the document is not a bank/credit card statement, set isStatement=false, give a short friendly reason and return an empty list.',
      contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'application/pdf', data: buf.toString('base64') } }, { text: 'Extract all transactions from this statement.' }] }],
      schema: STATEMENT_SCHEMA,
      temperature: 0.1,
      timeoutMs: 110000,
      prefer: ['gemini-3.5-flash-lite'],
    });

    if (!data.isStatement) return res.status(422).json({ error: data.reason || "This doesn't look like a bank statement.", code: 'not_statement' });
    const transactions = (data.transactions || [])
      .filter((t) => t && /^\d{4}-\d{2}-\d{2}$/.test(t.date) && Number(t.amount) > 0)
      .map((t) => ({
        date: t.date,
        description: String(t.description || '').slice(0, 80),
        amount: Math.round(Number(t.amount) * 100) / 100,
        type: t.type === 'income' ? 'income' : 'expense',
        category: (t.type === 'income' ? INCOME_CATS : EXPENSE_CATS).includes(t.category) ? t.category : 'Other',
        confidence: typeof t.confidence === 'number' ? t.confidence : 0.9,
      }));
    if (!transactions.length) return res.status(422).json({ error: "Nemo couldn't find any transactions in this file. Is it a scanned image? Try the PDF from your bank's app.", code: 'no_transactions' });

    const income = transactions.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0);
    const expense = transactions.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0);
    const byCategory = {};
    for (const t of transactions) if (t.type === 'expense') byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
    res.json({
      meta: { bankName: data.bankName || null, currency: data.currency || 'INR', periodStart: data.periodStart || null, periodEnd: data.periodEnd || null, openingBalance: data.openingBalance ?? null, closingBalance: data.closingBalance ?? null },
      summary: { count: transactions.length, income, expense, net: income - expense, byCategory },
      transactions,
    });
  } catch (e) {
    fail(res, e);
  }
});

// ---------- Nemo chat ----------
const CHAT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    reply: { type: 'STRING' },
    mood: { type: 'STRING', enum: ['happy', 'joy', 'thinking', 'worried'] },
    card: {
      type: 'OBJECT',
      properties: {
        type: { type: 'STRING', enum: ['none', 'breakdown', 'budget', 'goal', 'stat'] },
        items: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              label: { type: 'STRING' },
              value: { type: 'NUMBER' },
              spent: { type: 'NUMBER' },
              limit: { type: 'NUMBER' },
              saved: { type: 'NUMBER' },
              target: { type: 'NUMBER' },
              note: { type: 'STRING' },
            },
            required: ['label'],
          },
        },
      },
      required: ['type'],
    },
    suggestions: { type: 'ARRAY', items: { type: 'STRING' } },
    title: { type: 'STRING' },
  },
  required: ['reply', 'mood', 'card', 'suggestions', 'title'],
};

const NEMO_SYSTEM = (snapshot, memory) => `You are Nemo, a warm, sharp personal-finance companion inside a mobile app. You are a small mint-green character who loves helping people feel calm about money.

HARD RULES
- Use ONLY the numbers in FINANCIAL_DATA below. Never invent, guess or round figures into something new. You may do simple arithmetic on them (sums, differences, percentages, per-day amounts) and show the result.
- If something isn't in the data, say so plainly and tell the user exactly how to add it in the app (e.g. "add your income in Money → Income", "upload a statement", "set a budget in Plan"). Ask a short clarifying question when the request is ambiguous.
- When a figure is an estimate (fields ending in IsEstimate=true or coming from onboarding answers), say it's an estimate.
- No generic motivation or platitudes. Every answer must reference the user's actual situation with at least one specific number.
- Be concise: 2–5 short sentences or a tight bullet list, under 110 words. Use the currency symbol for ${snapshot?.currency || 'INR'} (₹ for INR) and Indian digit grouping for INR.
- Reply in the same language/style the user writes in (English, Hindi or Hinglish).
- End with a useful next step when relevant. You are not a licensed financial adviser; for investment product picks, keep it general.

OUTPUT
- reply: your message (plain text, can use "•" bullets and **bold** for key numbers).
- mood: "joy" for wins/celebrations, "worried" when overspending or risk, "thinking" for analysis/plans, otherwise "happy".
- card: a small visual to show under the message, only when it genuinely helps. "breakdown" = category amounts (label,value); "budget" = label,spent,limit; "goal" = label,saved,target; "stat" = 1–3 key figures (label,value,note). Otherwise type "none" with empty items. All card numbers must come from the data.
- suggestions: 2–3 short follow-up questions the user might tap next (max 6 words each), specific to their data.
- title: 2–5 word title for this conversation.

FINANCIAL_DATA (source of truth, JSON):
${JSON.stringify(snapshot)}

EARLIER_CONVERSATIONS (for continuity, may be empty):
${JSON.stringify(memory || [])}`;

app.post('/api/chat', express.json({ limit: '1mb' }), requireUser, limit(30, 5 * 60 * 1000), async (req, res) => {
  try {
    const { messages = [], snapshot = {}, memory = [] } = req.body || {};
    const convo = messages
      .filter((m) => m && typeof m.content === 'string' && m.content.trim())
      .slice(-16)
      .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content.slice(0, 2000) }] }));
    if (!convo.length || convo[convo.length - 1].role !== 'user') return res.status(400).json({ error: 'Ask Nemo something first.', code: 'empty' });
    const { data } = await generate({ system: NEMO_SYSTEM(snapshot, memory), contents: convo, schema: CHAT_SCHEMA, temperature: 0.5, timeoutMs: 85000, prefer: ['gemini-3.5-flash-lite'] });
    const card = data.card && data.card.type !== 'none' && Array.isArray(data.card.items) && data.card.items.length ? data.card : null;
    res.json({
      reply: String(data.reply || '').trim() || "Hmm, I couldn't put that together. Could you rephrase?",
      mood: ['happy', 'joy', 'thinking', 'worried'].includes(data.mood) ? data.mood : 'happy',
      card,
      suggestions: (data.suggestions || []).slice(0, 3),
      title: String(data.title || '').slice(0, 40),
    });
  } catch (e) {
    fail(res, e);
  }
});

// ---------- voice: transcribe + extract onboarding answers ----------
const VOICE_SCHEMAS = {
  about: {
    name: { type: 'STRING' },
    ageRange: { type: 'STRING', enum: ['18–24', '25–34', '35–44', '45–54', '55+'] },
    employment: { type: 'STRING', enum: ['Salaried', 'Self-employed', 'Freelancer', 'Student', 'Business owner', 'Not working'] },
    occupation: { type: 'STRING' },
  },
  income: {
    incomes: {
      type: 'ARRAY',
      items: { type: 'OBJECT', properties: { source: { type: 'STRING', enum: INCOME_CATS }, amount: { type: 'NUMBER' }, frequency: { type: 'STRING', enum: ['monthly', 'biweekly', 'weekly', 'yearly', 'one-time'] } } },
    },
  },
  expenses: Object.fromEntries(EXPENSE_CATS.filter((c) => c !== 'Debt').map((c) => [c, { type: 'NUMBER' }])),
  savings: { currentSavings: { type: 'NUMBER' }, totalDebt: { type: 'NUMBER' }, monthlyDebtPayment: { type: 'NUMBER' }, otherCommitments: { type: 'NUMBER' } },
  goals: {
    goals: { type: 'ARRAY', items: { type: 'STRING', enum: ['Build savings', 'Reduce unnecessary spending', 'Manage monthly expenses', 'Reduce debt', 'Save for a major purchase', 'Improve overall financial wellness'] } },
    challenges: { type: 'ARRAY', items: { type: 'STRING', enum: ['Difficulty saving money', 'Spending more than planned', 'Not knowing how to allocate a paycheck', 'Difficulty managing expenses', 'Not having a clear financial plan'] } },
  },
  chat: {},
};

app.post('/api/voice', requireUser, limit(40, 5 * 60 * 1000), express.raw({ type: () => true, limit: '8mb' }), async (req, res) => {
  try {
    const section = String(req.query.section || 'chat');
    const fields = VOICE_SCHEMAS[section];
    if (!fields) return res.status(400).json({ error: 'Unknown section.', code: 'bad_section' });
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || buf.length < 1000) return res.status(400).json({ error: "I didn't catch anything — hold the mic and speak a little longer.", code: 'too_short' });
    const mime = String(req.headers['content-type'] || 'audio/mp4').split(';')[0];
    const schema = { type: 'OBJECT', properties: { transcript: { type: 'STRING' }, data: { type: 'OBJECT', properties: fields.type ? { v: fields } : fields } }, required: ['transcript'] };
    if (!Object.keys(fields).length) delete schema.properties.data;
    const { data } = await generate({
      system:
        'Transcribe the user\'s speech accurately (it may be English, Hindi or Hinglish; write Hinglish in Roman script). ' +
        (section === 'chat'
          ? 'Only return the transcript.'
          : `Then extract the values for the "${section}" step of a personal finance onboarding. Only fill fields the user actually said; omit the rest. Amounts are numbers in the user's currency (convert words like "50 thousand", "1.2 lakh", "60k" to digits). Expenses are monthly amounts.`),
      contents: [{ role: 'user', parts: [{ inline_data: { mime_type: mime === 'audio/m4a' ? 'audio/mp4' : mime, data: buf.toString('base64') } }] }],
      schema,
      temperature: 0.1,
      timeoutMs: 60000,
      prefer: ['gemini-3.5-flash-lite'],
    });
    res.json({ transcript: String(data.transcript || '').trim(), data: data.data || {} });
  } catch (e) {
    fail(res, e);
  }
});

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

export default app;
