<div align="center">

<img src="nemo-app/assets/images/icon.png" width="120" alt="Nemo" />

# Nemo — your AI money companion

**A friendly, animated finance companion that turns your paycheck into a plan you can actually follow.**

React Native · Expo · Node.js · Supabase (Postgres) · Gemini

</div>

---

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/01-welcome.jpg" width="200" /><br/><sub>Welcome — Nemo waves hello</sub></td>
    <td align="center"><img src="docs/screenshots/02-dashboard.jpg" width="200" /><br/><sub>Dashboard — safe to spend today, Actual vs Estimate</sub></td>
    <td align="center"><img src="docs/screenshots/03-budgets-goals.jpg" width="200" /><br/><sub>Budgets and savings goals</sub></td>
    <td align="center"><img src="docs/screenshots/04-nemo-chat.jpg" width="200" /><br/><sub>Nemo chat — grounded answer and data card</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/05-plan.jpg" width="200" /><br/><sub>Plan — budget pace and projection</sub></td>
    <td align="center"><img src="docs/screenshots/06-money.jpg" width="200" /><br/><sub>Money — transactions by day</sub></td>
    <td align="center"><img src="docs/screenshots/07-statement.jpg" width="200" /><br/><sub>Bank statement upload</sub></td>
    <td align="center"><img src="docs/screenshots/00-icon.png" width="200" /><br/><sub>App icon</sub></td>
  </tr>
</table>

<sub>Captured from the app running at phone size (390×844). Nemo's animations — blinking, bouncing, mood changes — are best seen in the APK or the demo video.</sub>

## Live links

| What | Link |
|---|---|
| API server (Node.js on Vercel) | https://nemo-server.vercel.app/api/health |
| Android APK (download) | https://expo.dev/artifacts/eas/u43netBEbrz-2TwLYfrbGgvUf35WvkCPcoOtE_UP4UU.apk |
| EAS project | https://expo.dev/accounts/durgadask96/projects/nemo-ai |
| Try it without signing up | Open the app and tap **“Just exploring? Try the live demo”** |

## Why Nemo

Most people get paid every month and still can't answer three simple questions: *Where did my money go? How much can I safely spend? How much should I save?*

Nemo answers them in one place. It learns your situation through a short conversational setup (by voice or typing), reads your bank statement, builds a live dashboard, and lets you ask questions in plain language. Every answer comes from your own numbers.

## Highlights

### Nemo feels alive
- Drawn entirely in SVG, so every part can move: blinking eyes, squash-and-stretch, sparkles, thought bubbles, “Zzz”, and sound rings that react to your voice.
- 8 moods (happy, joy, thinking, worried, sleepy, listening, waving, surprised), driven by your **money health score**.
- Nemo reacts as things happen: worried when a budget is crossed, dancing with confetti when a goal is reached, and eyes closed while you type your password.

### Onboarding that feels like a conversation
- Six short steps (about you, income, spending, savings and debt, goals, statement) with chips instead of long forms.
- **Voice mode:** Nemo reads the question aloud, you answer naturally (English, Hindi or Hinglish), and the AI fills in the fields for you to confirm.
- Skip any step, come back later, and edit every answer from your profile.

### Bank statement → real numbers
- Upload a PDF statement with preview, upload progress and a step-by-step processing view.
- The AI extracts each transaction's date, description and amount, then classifies it as income or expense and assigns a category.
- A review screen lets you fix categories and amounts. Possible duplicates are flagged and unticked for you.
- Clear errors for password-protected, oversized, scanned and non-statement files.
- Statement data is merged with your onboarding answers. For example, if no income was entered, it is learned from the statement.
- A **sample statement** lets anyone try the full flow.

### A dashboard that tells the truth
- **“Safe to spend today”**, budget pace and days left.
- Every figure is labelled **Actual** (from transactions) or **Estimate** (from onboarding answers or projections).
- Spending donut, category budgets, savings goals, a 6-month trend, recent activity and “Nemo noticed” insights. Insights include overspending, subscriptions, the biggest expense, easy wins and goals that are nearly reached.

### Talk to Nemo
- Context-aware chat grounded in a structured snapshot of the user's finances. The model is instructed never to invent numbers.
- Answers can include inline visual cards (breakdown bars, budget bars, goal rings, stat tiles), list the data they are based on, and offer follow-up suggestion chips.
- Conversation history: view, continue, start new, delete. Nemo remembers relevant earlier conversations.
- Voice input for questions.

### Plan and stay on track
- Income sources with frequency, plus expense and income transactions you can add, edit or remove.
- A monthly budget and category limits, a **“Suggest a budget for me”** button based on real spending, a month-end projection, and a 50/30/20 paycheck split.
- Savings goals with progress rings, “save ₹X/month to hit it by …”, quick top-ups and celebrations.
- Local notifications for budget check-ins, spending-limit alerts, goal nudges and a monthly money story. Tapping one opens the relevant screen.

### Built for judges
- **“Try the live demo”** creates a private sandbox account with two months of realistic data in one tap.
- **Send a test reminder** arrives after 5 seconds, so you can close the app and see it.

## Architecture

```
┌──────────────────────┐        ┌───────────────────────────┐
│  Expo app (RN)       │  JWT   │  Node.js API (Express)    │
│  • Expo Router       ├───────►│  /api/chat       grounded │
│  • Reanimated + SVG  │        │  /api/statement  PDF → tx │
│  • expo-audio/speech │        │  /api/voice      speech → │
│  • expo-notifications│        │                  fields   │
└─────────┬────────────┘        └─────────────┬─────────────┘
          │ supabase-js (RLS)                 │ Gemini API
          ▼                                   ▼
┌──────────────────────┐              ┌────────────────┐
│ Supabase             │              │ Google Gemini  │
│ Auth + Postgres      │              │ (JSON-schema   │
│ row-level security   │              │  output)       │
└──────────────────────┘              └────────────────┘
```

- **Money maths is deterministic** (`nemo-app/src/lib/finance.ts`). The AI receives these computed figures and only explains them. It never calculates totals on its own.
- **Structured AI output:** every AI call uses a JSON schema (reply, mood, card, suggestions, title), so the UI can render charts and animate Nemo reliably.
- **Privacy:** statements are processed in memory and never stored. Each user can read only their own rows (Postgres RLS). Users can erase all their data from Settings.

## Project structure

```
nemo-ai-finance/
├── nemo-app/                 # Expo (React Native) app
│   └── src/
│       ├── app/              # screens (Expo Router)
│       │   ├── (tabs)/       # home, money, nemo (chat), plan, me
│       │   ├── onboarding.tsx, statement.tsx, auth.tsx, welcome.tsx …
│       ├── components/       # Nemo.tsx (animated mascot), charts, UI kit
│       └── lib/              # finance engine, store, api, notifications
└── nemo-server/              # Node.js API (Express, deployable to Vercel)
    ├── api/index.js          # routes: chat, statement, voice, sample PDF
    └── lib/                  # Gemini client, sample statement generator
```

## Run it locally

**Prerequisites:** Node 20+, the Expo Go app on your phone, and a free Gemini API key (https://aistudio.google.com/apikey).

```bash
# 1) API server
cd nemo-server
npm install
cp .env.example .env        # then paste your GEMINI_API_KEY
npm run dev                 # http://localhost:8787/api/health

# 2) App
cd ../nemo-app
npm install
echo EXPO_PUBLIC_API_URL=http://<your-PC-LAN-IP>:8787 > .env
npx expo start              # scan the QR with Expo Go
```

## Build the APK

```bash
cd nemo-app
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```
Set `EXPO_PUBLIC_API_URL` in `eas.json` to your deployed server URL first.

## Deploy the API

```bash
cd nemo-server
npx vercel deploy --prod
npx vercel env add GEMINI_API_KEY production
```

## Tech stack

| Layer | Choice |
|---|---|
| App | React Native 0.88, Expo SDK 58, Expo Router, Reanimated 4, react-native-svg |
| Device APIs | expo-audio (voice), expo-speech (Nemo speaks), expo-notifications, expo-document-picker, expo-file-system, expo-haptics |
| Backend | Node.js, Express 5, deployed on Vercel |
| Data and auth | Supabase Auth + Postgres with row-level security |
| AI | Google Gemini 3.5 Flash / Flash-Lite (structured JSON output, PDF and audio understanding, automatic retry and model fallback) |

## Roadmap

- Automatic bank sync (Account Aggregator) instead of PDF uploads
- Bill-due reminders detected from recurring transactions
- Shared budgets for couples and families
- Home-screen widget showing Nemo and the safe-to-spend amount

---

<sub>Nemo gives general guidance, not licensed financial advice.</sub>
