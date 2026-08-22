# TRENCHZAP ⚡ — Solana & Pump.fun Migration & Cluster Radar

**TRENCHZAP ⚡** is a real-time surveillance and cluster detection web app designed for the Solana & Pump.fun trench degen ecosystem, fully deployable to **Cloudflare under the Free Plan**.

---

## ⚡ Key Capabilities & Pipeline Architecture

### 1. Phased Ingestion Lifecycle
1. **t = 0s (New Migration Event)**:
   - Ingests real-time migration stream from `wss://pumpportal.fun/api/data` (`subscribeMigration`).
   - Dispatches instant `NEW_MIGRATION` event with electric zap audio cue and live countdown timers.
2. **t = +5s (Metadata & Coin Narrative)**:
   - Server-side query to Pump.fun Coins V3 (`frontend-api-v3.pump.fun/coins-v3/{mint}`) and AI Narrative endpoint (`frontend-api-v3.pump.fun/coin-narrative/by-mints`).
   - Extracts AI narrative story summary, social links (Twitter/X, Telegram, Website), creator wallet, and referenced viral tweets with view/like engagement.
3. **t = +55s (Top Holders & Cluster Mapping)**:
   - Server-side query to Pump.fun Advanced Top Holders (`advanced-api-v2.pump.fun/coins/top-holders/{mint}`).
   - Runs deterministic cluster algorithms:
     - **Wallet Cluster**: 2 or more wallets where `fundingSource.funder` is identical.
     - **Time-Based Cluster**: 2 or more wallets where `fundingSource.timestamp` falls within a 120-second (2 minute) window.
     - Identifies Snipers, Bundlers, Dev holdings %, and calculates overall Risk Score (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`).

---

## 📊 Exact Formatting Standards Implemented

- **Timestamps & Dates**:
  - `MM:WW:DD hh:mm:ss` (Month : Week-of-Year : Day-of-Month Hour : Minute : Second)
  - Example: `08:33:11 09:29:33`
- **Bond Duration**:
  - `(migrated_timestamp - created_timestamp)` formatted in `MM:WW:DD hh:mm:ss` + compact tag (e.g. `1h 24m 41s`, `⚡ FAST BOND <15m`, `ORGANIC BOND`).
- **Numbers & Market Caps**:
  - Compact standard: `100`, `1k`, `1M`, `1B` (e.g. `$89.3k`, `$148.5k`, `$1.25M`).

---

## ☁️ Cloudflare Free Plan Architecture

| Free Limit | Actual Workload Consumption (1,000 migrations/day) | Status |
|---|---|---|
| **DO Requests** | **100,000/day free** vs ~21,000/day used | ✅ Under Limit (10x headroom vs Queues) |
| **CPU Time** | **10 ms / invocation** vs ~2 ms parse time per wallet alarm | ✅ Under Limit |
| **DO Duration** | **13,000 GB-s/day free** vs ~475 GB-s used | ✅ Under Limit |
| **Workers Requests** | **100,000/day free** for static dashboard + SSE | ✅ Under Limit |

---

## 🚀 Quickstart & Local Development

### 1. Install Dependencies
```bash
npm install
```

### 2. Run Local Development (Single Command)
Starts both the **Backend API & SSE Engine (port 3000)** and **Frontend Vite UI (port 5173)** concurrently:
```bash
npm run dev
```

Then open **`http://localhost:5173`** in your browser.

*(Optional: If you prefer running them in separate terminals)*
```bash
# Terminal 1: Backend Hono Server
npm run dev:server

# Terminal 2: Frontend Vite App
npm run dev:frontend
```

### 3. Build for Production & Deploy to Cloudflare
```bash
# Build Vite production bundle
npm run build

# Deploy to Cloudflare Workers Free Plan
npm run deploy
```

---

## 🛠️ Tech Stack & SDKs
- **Frontend**: Vite, React 18, TypeScript, Tailwind CSS, Lucide React, Web Audio API Synth.
- **Backend & Edge**: Hono, Cloudflare Workers Types, Durable Objects, Server-Sent Events (SSE), Node.js / tsx.
- **Data Integrations**: PumpPortal WebSocket (`wss://pumpportal.fun/api/data`), Pump.fun Coins V3, Coin Narrative API, and Advanced Top Holders API.
