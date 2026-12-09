# Aurum Alert — Real-Time Indian Bullion Desk & Automated Telegram Engine

[![Live Demo](https://img.shields.io/badge/Live-aurumalert.vercel.app-17332A?style=for-the-badge)](https://aurumalert.vercel.app)
[![Next.js 16](https://img.shields.io/badge/Next.js-16_App_Router-0F1E19?style=for-the-badge)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-216349?style=for-the-badge)](https://www.typescriptlang.org)
[![Cost](https://img.shields.io/badge/Infrastructure-$0%2Fmonth-A67E31?style=for-the-badge)](#architecture)

**Aurum Alert** is a full-stack Indian bullion tracking workspace and automated morning alert engine running at **\$0/month**. It tracks live **24K Gold (10g)**, **22K Gold (10g)**, and **Fine Silver 999 (1kg)** in INR, renders a procedural Three.js 3D bullion ingot, plots real historical COMEX candles (`7D–1Y`), estimates Indian retail jewellery bills (making charges + 3% GST), tracks personal vault Profit & Loss, aggregates live Gold & Silver market news, and broadcasts crisp daily updates at **07:00 AM IST sharp** to both Telegram personal DM and group chats.

---

## Key Features

- **Resilient 3-Tier Market Data Waterfall:** `GoldAPI.io` primary (with 30-min global edge cache + 6-hour quota circuit breaker) → automatic failover to unlimited free **COMEX Live (`GC=F` / `SI=F` + `INR=X`)** → backup **`api.gold-api.com` + `open.er-api.com`**. Never fabricates fake prices.
- **Exact 07:00 AM IST Telegram Multi-Chat Broadcast:** Bearer `CRON_SECRET`-authenticated serverless webhook (`/api/notifications/dispatch`) triggered by `cron-job.org` in `Asia/Kolkata` timezone, fanning out in parallel (`Promise.all`) to both personal DM and Telegram groups with full un-truncated top bullion headlines.
- **Real Historical Candles (`7D / 1M / 3M / 1Y`):** Interactive Recharts area curves powered by real historical COMEX + `USD/INR` sessions.
- **Procedural 3D WebGL Assay Vault:** Interactive 360° draggable gold/silver ingot built procedurally in **Three.js** (`ExtrudeGeometry` + dynamic `CanvasTexture` hallmarks — **0 KB** external `.glb` downloads).
- **Valuation Studio & India Retail Bill Estimator:** Converts across grams, tola (`11.6638g`), troy ounces (`31.1035g`), and kilograms, with a toggleable **India Retail Bill** breakdown (making charges slider, optional customs/landing spread, and automatic 3% GST).
- **My Vault (Personal Holdings & Live P&L):** Privacy-first browser-stored bullion portfolio computing real-time worth and unrealized Profit/Loss (`₹` and `%`).
- **Live Bullion Newsroom:** Free India-focused RSS news aggregator (`Gold`, `Silver`, `All`) with 15-minute server-side caching and SHA-256 deduplication.
- **Shareable Daily Rate Card & Installable PWA:** One-click high-DPI (`1080×1080`) PNG rate card export for WhatsApp/Telegram + standalone Web App Manifest.

---

## Architecture

```text
                    ┌─────────────────────────────────────────┐
                    │   3-Tier Resilient Pricing Waterfall    │
                    │ 1. GoldAPI.io (30m edge cache + breaker)│
                    │ 2. COMEX Live (GC=F, SI=F + INR=X)      │
                    │ 3. api.gold-api.com + open.er-api.com   │
                    └────────────────────┬────────────────────┘
                                         │
┌───────────────────────┐                ▼                ┌──────────────────────────┐
│  cron-job.org (Free)  │  POST Bearer CRON_SECRET        │   Google News RSS (IN)   │
│  Daily 07:00 AM IST   ├────────────────┐                │ 15m cache + SHA-256 dedup│
└───────────────────────┘                ▼                └────────────┬─────────────┘
                              ┌─────────────────────┐                  │
                              │  Next.js 16 Server  │◄─────────────────┘
                              │   (Vercel Edge)     │
                              └────┬───────────┬────┘
                                   │           │
             ┌─────────────────────┘           └─────────────────────┐
             ▼                                                       ▼
┌────────────────────────────┐                       ┌───────────────────────────────┐
│   FinTech App Workspace    │                       │    Telegram Bot API Fan-Out   │
│ • Live Watchlist & Charts  │                       │ • Personal DM (TELEGRAM_CHAT) │
│ • 3D WebGL Assay Vault     │                       │ • Group Chat (GROUP_CHAT_ID)  │
│ • Retail Estimator & Vault │                       │ • Live Rates + Full Headlines │
│ • Newsroom & PNG Rate Card │                       └───────────────────────────────┘
└────────────────────────────┘
```

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 16 (App Router), React 19, TypeScript |
| **Styling & UI** | Tailwind CSS, Space Grotesk + Inter + JetBrains Mono, Lucide Icons |
| **3D & Charts** | Three.js (Procedural WebGL), Recharts |
| **Market Data** | GoldAPI.io, COMEX (`GC=F`, `SI=F`, `INR=X`), `gold-api.com`, `open.er-api.com` |
| **News Feed** | Google News India RSS (Server-side XML parser, SHA-256 dedup) |
| **Automation** | Telegram Bot API, `cron-job.org` (Exact `Asia/Kolkata` schedule), Vercel |

---

## API Routes

- `GET /api/prices` — Live normalized 24K/22K Gold (`10g`) & Silver (`1kg`) INR spot rates (3-tier failover)
- `GET /api/prices/history?metal=gold_24k&limit=30` — Real historical COMEX INR candles (`7D–1Y`)
- `GET /api/news?category=all|gold|silver` — Cached, deduplicated Gold & Silver market headlines
- `GET | POST /api/notifications/dispatch` — `Bearer CRON_SECRET`-protected daily Telegram broadcast webhook
- `POST /api/notifications/test` — Manual live test dispatch to configured Telegram chats
- `GET /api/health` — Runtime diagnostics & failover chain status

---

## Local Setup

```bash
git clone https://github.com/Shoaib1890/Aurum-Alert.git
cd Aurum-Alert
npm install
cp .env.example .env.local
# Fill in GOLDAPI_API_KEY (optional — COMEX auto-failover works without it),
# TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, TELEGRAM_GROUP_CHAT_ID, and CRON_SECRET
npm run dev
```

Open `http://localhost:3000`.

> **Disclaimer:** Displayed prices represent international wholesale bullion spot/COMEX rates converted to INR (excluding customs duties, landing charges, and 3% GST) and are not official IBJA domestic retail benchmark rates.
