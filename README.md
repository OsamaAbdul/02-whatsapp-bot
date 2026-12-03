# 02-whatsapp-bot

> **02 Innovation Lab - WhatsApp Accounting Bot & Financial Management Platform**

An end-to-end automated bookkeeping, accounts receivable, and expense tracking platform powered by WhatsApp and Next.js.

---

## 🏛️ Project Architecture

```
02-whatsapp-bot/
├── admin-dashboard/       # Modern Next.js 16 Web Dashboard (Deploy to Vercel)
│   ├── src/app/           # Next.js App Router (Dashboard, Ledger Tables, Filter Views, PDF Statements)
│   ├── src/components/    # Framer Motion animated components & pop-up modal detail views
│   └── public/            # Static assets
├── bot/                   # Core Accounting Bot Engine
│   ├── src/handlers/      # Message, OCR, Poll & Button interaction handlers
│   ├── src/services/      # NLP parsing, fallback accounting parser, PDF generation & schedulers
│   ├── src/db/            # SQLite Ledger Repository with idempotency & timeframe filters
│   └── src/routes/        # Admin REST API & Webhook ingress endpoints
└── OpenWA/                # OpenWA WhatsApp Web Gateway (Multi-device engine)
```

---

## 🚀 Quick Start

### 1. Requirements
- Node.js 18+ (Node 20+ recommended)
- npm or pnpm

### 2. Setup OpenWA Gateway
```bash
cd OpenWA
npm install
npm run build
npm run start
```

### 3. Setup Accounting Bot
```bash
cd bot
npm install
cp .env.example .env
npm run build
npm run start
```

### 4. Setup Admin Dashboard (Local)
```bash
cd admin-dashboard
npm install
cp .env.example .env.local
npm run dev
```

---

## ☁️ Deploying Frontend to Vercel

1. Import this repository (`02-whatsapp-bot`) on [Vercel](https://vercel.com).
2. Set **Root Directory** to `admin-dashboard`.
3. Set Environment Variable:
   - `BOT_API_URL`: `https://<YOUR_BOT_BACKEND_PUBLIC_URL>/api/admin`
4. Deploy!
5. In your `bot/.env`, set `ADMIN_BASE_URL` to your assigned Vercel URL (`https://your-app.vercel.app`).

---

## 🛡️ License
Private & Proprietary - 02 Innovation Lab.
