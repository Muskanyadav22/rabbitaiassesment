# 🐇 Talking Rabbitt — MVP

> *Stop dashboarding. Start talking.*

Conversational data intelligence — upload any sales CSV and ask questions in plain English. Powered by Claude AI.

---

## ✨ Features

- 📤 **CSV Upload** — drag & drop or file picker
- 💬 **Natural Language Queries** — plain English questions answered instantly
- 📊 **Auto-generated Charts** — bar, line, and pie charts chosen automatically
- 🔒 **Secure API** — Anthropic key stays server-side, never exposed to the browser

---

## 🚀 Deploy to Vercel (5 minutes)

### Option A — Vercel CLI (fastest)

```bash
# 1. Install Vercel CLI
npm install -g vercel

# 2. Clone / enter the project
cd talking-rabbitt

# 3. Install dependencies
npm install

# 4. Deploy
vercel

# 5. When prompted, add your environment variable:
#    ANTHROPIC_API_KEY = sk-ant-...
```

### Option B — Vercel Dashboard (no CLI)

1. Push this repo to GitHub
2. Go to [vercel.com/new](https://vercel.com/new) → Import your repo
3. In **Environment Variables**, add:
   - `ANTHROPIC_API_KEY` → your key from [console.anthropic.com](https://console.anthropic.com)
4. Click **Deploy** ✅

---

## 💻 Run Locally

```bash
npm install

# Copy env template and add your key
cp .env.example .env.local
# Edit .env.local: ANTHROPIC_API_KEY=sk-ant-...

npm run dev
# Open http://localhost:3000
```

---

## 📁 Project Structure

```
talking-rabbitt/
├── src/
│   └── app/
│       ├── page.js              # Entry point
│       ├── TalkingRabbitt.js    # Main UI component
│       ├── layout.js            # Next.js layout
│       ├── globals.css          # Global styles
│       └── api/
│           └── chat/
│               └── route.js    # 🔒 Secure Anthropic API proxy
├── .env.example                 # Env template (safe to commit)
├── .env.local                   # Your real key (git-ignored)
├── next.config.js
└── package.json
```

---

## 🔑 Environment Variables

| Variable | Description |
|---|---|
| `ANTHROPIC_API_KEY` | Your Anthropic API key — get it at [console.anthropic.com](https://console.anthropic.com) |

> ⚠️ **Never commit `.env.local`** — it's in `.gitignore` by default.
> On Vercel, set this in Project Settings → Environment Variables.

---

## 🛠 Tech Stack

- **Next.js 14** (App Router)
- **Recharts** — bar, line, pie charts
- **Claude claude-sonnet-4-20250514** — NLQ + chart spec generation
- **Vercel** — deployment

---

*Built for the Talking Rabbitt AI Product Manager Challenge · 2025*
