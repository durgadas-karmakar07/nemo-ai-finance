# Nemo — APK aur submission tak ke steps

> **Abhi ki halat (17 Dec, 10 PM):** Server live hai: https://nemo-server.vercel.app.
> App aur `eas.json` pehle se isi server se jude hue hain. Ab sirf ye bacha hai:
> 1. Vercel mein Gemini key daalo (agar abhi tak nahi daali):
>    `cd D:\nemo-ai-finance\nemo-server` → `npx vercel env add GEMINI_API_KEY production` → key paste karo
> 2. Server dobara deploy karo taaki key lag jaaye: `npx vercel deploy --prod --yes`
>    Check karo: https://nemo-server.vercel.app/api/health pe `"aiConfigured": true` aana chahiye.
> 3. APK banao: `cd D:\nemo-ai-finance\nemo-app` → `npx eas-cli@latest login` → `npx eas-cli@latest build -p android --profile preview`
> 4. Demo video record karo (neeche step 6) aur Telegram pe submit karo.
>
> Neeche ke step 3 aur 4 ho chuke hain.

Do folders hain:
- `nemo-app` → React Native + Expo app (saari screens, Nemo character, charts)
- `nemo-server` → Node.js (Express) API: AI chat, PDF statement padhna, voice

Database + login: Supabase project **nemo-ai** (pehle se bana hua, tables + security ready).
Signup ke liye email confirm ki zaroorat nahi hai (database function `nemo_register` se account turant ban jaata hai).

---

## 1. Gemini API key (AI ke liye zaroori)

1. https://aistudio.google.com/apikey pe jao, phir **Create API key** dabao.
2. `nemo-server/.env` file kholo aur aise likho:
   ```
   GEMINI_API_KEY=yahan_apni_key
   GEMINI_MODEL=gemini-2.5-flash
   ```
3. Check karo: server chalao (step 2), phir browser mein `http://localhost:8787/api/health` kholo.
   Wahan `"aiConfigured": true` dikhna chahiye.

## 2. Phone pe test (Expo Go)

Do PowerShell windows kholo.

Window 1 (server):
```powershell
cd nemo-server
npm run dev
```
Window 2 (app):
```powershell
cd nemo-app
npx expo start
```
QR code ko **Expo Go** se scan karo. Phone aur PC ek hi Wi-Fi pe hone chahiye.
`nemo-app/.env` mein `EXPO_PUBLIC_API_URL=http://<PC ka IP>:8787` hona chahiye. Abhi `192.168.1.6` hai, IP badle to `ipconfig` se dekh lo.

## 3. Server ko internet pe daalo (Vercel, free)

APK har jagah chale, isliye server online chahiye:
```powershell
cd nemo-server
npx vercel login
npx vercel deploy --prod --yes
npx vercel env add GEMINI_API_KEY production
npx vercel deploy --prod --yes
```
- `vercel env add` key maangega, wahan apni Gemini key paste karo.
- Aakhri command ek URL degi, jaise `https://nemo-server-xxxx.vercel.app`.
- Check karo: `https://nemo-server-xxxx.vercel.app/api/health` pe `aiConfigured: true` aana chahiye.

## 4. Server URL app mein daalo

`nemo-app/eas.json` mein **dono jagah** `REPLACE_WITH_SERVER_URL` ko apne Vercel host se badlo.
Example: `"EXPO_PUBLIC_API_URL": "https://nemo-server-xxxx.vercel.app"`

## 5. APK banao (EAS, free)

```powershell
cd nemo-app
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```
- "Create EAS project?" puchhe to **Yes**. "Generate a new Android Keystore?" puchhe to **Yes**.
- Build mein 15–40 minute lagte hain. Aakhir mein APK ka download link milega (expo.dev pe bhi dikhega).
- APK phone pe install karke poora flow ek baar zaroor test karo.

## 6. Demo video (2–3 min), sabse zaroori

Phone ki screen record karo, saath mein awaaz ya captions daalo. Ye order rakho:
1. **Problem (10 sec):** "Salary aati hai, pata nahi chalta kahan jaati hai."
2. **Splash:** Nemo coin jar ke saath girta hai. Welcome slides dikhao (Nemo hath hilata hai).
3. **Signup:** Password type karte waqt Nemo aankhen band kar leta hai (ye zaroor dikhana).
4. **Onboarding:** Voice mode ON karo, Nemo sawaal bolta hai. Bolo: "I get 65 thousand salary monthly". Form apne aap bhar jaata hai.
5. **Statement:** "Try with a sample statement" → Nemo padhta hai → review screen (category badlo, duplicates) → Import → confetti.
6. **Dashboard:** "Safe to spend today", Actual vs Estimate badges, donut chart, budgets, goals, "Nemo noticed" insights.
7. **Expense add karo** jo budget cross kare. Nemo pareshan ho jaata hai, alert aata hai.
8. **Nemo chat:** "Where am I spending most?" pucho, jawab ke andar chart aata hai. Neeche "Based on: …" source dikhta hai. Follow-up chip tap karo. History kholo.
9. **Goal:** "+₹5k" tap karo jab tak goal poora na ho. Confetti aur Nemo ka dance.
10. **Me → "Send me a test reminder"**, app band karo, notification tap karo, sahi screen khulti hai.
11. **"Try the live demo"** button bhi dikhao (judges ke liye ready data).

## 7. Submit
- Telegram group join karo: https://t.me/+4h6HXYFzXJJlNjhl
- APK + demo video link bhejo. Respectful aur active raho, unhone discipline pe alag se zor diya hai.

---

### App mein kya kya hai (judges ke liye highlight)
- Nemo SVG se bana hai aur zinda lagta hai: palak jhapakna, 8 moods (happy, joy, thinking, worried, sleepy, listening, wave, surprised). Squash-and-stretch, sparkles, thought dots, Zzz, aawaaz pe react karne wale sound rings. Tap karo to hasta hai.
- Paise ki halat ke hisaab se Nemo ka mood badalta hai (money health score).
- Onboarding Nemo se baat jaisa hai: voice + manual, "skip for now", baad mein wahin se resume, har section edit ho sakta hai.
- PDF statement: preview, upload progress, AI se transactions nikalna aur category lagana, duplicate pakadna, password-protected PDF ka saaf error, review/edit, aur profile ke saath merge.
- Har number pe "Actual" vs "Estimate" label.
- AI ke jawab sirf user ke data se, aur source dikhaya jaata hai. Jawab ke andar charts, follow-up chips, history, aur pichli baatein yaad rehti hain.
- Budgets: pace projection, 50/30/20 paycheck split, aur "Suggest for me" button.
- Goals: progress rings, har mahine kitna bachana hai, confetti.
- Notifications: budget, goals, alerts aur monthly summary. Tap karne pe sahi screen khulti hai. Monthly "money story" screen.
- Loading skeletons, empty states (Nemo sota hai), error states (Nemo pareshan), offline messages, aur har tap pe vibration.
