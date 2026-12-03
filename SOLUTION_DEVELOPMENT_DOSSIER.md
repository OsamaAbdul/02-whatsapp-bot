# LedgerBot — WhatsApp Financial Accounting Bot & Admin Dashboard
## Solution Development & Technical Evidence Dossier

> **Purpose:** Comprehensive technical design, architecture, UI/UX evidence, engineering iteration log, and verification report for the **Ledger Bot (`o2-accounting-bot`)** and **Next.js Admin Dashboard (`admin-dashboard`)**.

---

## 1. Executive Summary & Problem Statement

Over **90% of SMEs in emerging markets** struggle with accurate bookkeeping and cash-flow visibility due to high-friction desktop accounting software, paper ledgers, and uncollected customer receivables (derived from `BUSINESS_MODEL.md`).

**Solution Overview:**
The platform turns WhatsApp into an automated bookkeeping and debt-recovery interface backed by a SQLite ledger and a mobile-first Next.js 16 dashboard:
1. **Natural-Language & Receipt OCR Ingress:** Users message the WhatsApp bot with plain text (e.g., expenses, income, or customer debts) or snap receipt photos (`test_receipt.png`), which are parsed into structured ledger entries.
2. **Idempotent Ledger & Duplicate Protection:** Incoming messages and receipts are checked against same-day and strict duplicate rules before committing to SQLite.
3. **Automated Real-Time Debt Recovery:** A cron-driven scheduler dispatches formatted WhatsApp debt reminders with interactive single-choice polls (`SETTLE`, `REMIND`, `SNOOZE`, `CALL`) and deep links to the dashboard.
4. **Executive Web Dashboard & Official Exports:** A Next.js 16 + Framer Motion web interface (`/`, `/demo`, `/dashboard`, `/records/manage/[id]`) with timeframe-filtered CSV and branded PDF statement exports (`/api/export/pdf`).

---

## 2. System Architecture & Technical Design

### 2.1 High-Level Component Architecture

```mermaid
flowchart LR
    WA["WhatsApp User / Owner"] <-->|"Text, Receipt Images, Polls"| OWA["OpenWA Gateway (Multi-Device)"]
    OWA -->|"POST /api/webhook (HMAC-SHA256)"| BOT["Bot Engine (Express + TypeScript)"]
    BOT -->|"OpenWA REST API"| OWA

    subgraph Core["bot/ (o2-accounting-bot)"]
        BOT --> MH["message.handler.ts & poll.handler.ts"]
        MH --> NLP["nlp.service.ts & ocr.service.ts"]
        MH --> DUP["duplicate.service.ts"]
        MH --> DB[("SQLite Ledger (better-sqlite3)")]
        SCHED["scheduler.service.ts (node-cron)"] -->|"Triggers Due Reminders"| OWA
        SCHED --> DB
        ADMIN["routes/admin.routes.ts (/api/admin/*)"] --> DB
        ADMIN --> PDF["pdf.service.ts (pdfkit)"]
    end

    TUN["Cloudflare Tunnel (tunnel_runner.js)"] <-->|"HTTPS Proxy"| ADMIN
    NEXT["admin-dashboard/ (Next.js 16 App Router)"] -->|"safeFetchJson + Bypass-Tunnel-Reminder"| TUN
    USER["Admin / Stakeholder Browser"] <--> NEXT
```

### 2.2 Core Data Flows

#### A. Message & Receipt OCR Ingestion Flow
```mermaid
sequenceDiagram
    autonumber
    participant U as WhatsApp User
    participant O as OpenWA Gateway
    participant B as Bot (/api/webhook)
    participant P as NLP / OCR Service
    participant D as Duplicate Service
    participant S as SQLite Ledger

    U->>O: Sends text message or receipt image
    O->>B: POST /api/webhook (x-openwa-signature)
    B->>B: Verify HMAC-SHA256 & reply 200 OK
    B->>B: Loop guard (botSentMessages / fromMe)
    alt Image / Receipt
        B->>P: parseReceiptImage()
    else Natural-Language Text
        B->>P: parseAccountingMessage()
    end
    P-->>B: Structured intent (INCOME, EXPENSE, DEBT)
    B->>D: checkStrictDuplicate() / checkSameDayDuplicate()
    alt Duplicate Detected
        B->>O: Send interactive confirmation poll
    else Unique Record
        B->>S: Insert into transactions or debts_receivables
        B->>O: Send confirmation summary
    end
```

#### B. Automated Debt Reminder & Settlement Flow
```mermaid
sequenceDiagram
    autonumber
    participant C as scheduler.service.ts
    participant S as SQLite (debts_receivables)
    participant O as OpenWA Gateway
    participant U as WhatsApp User
    participant PH as poll.handler.ts

    C->>S: Query UNPAID debts due now
    C->>O: sendText + single-choice Poll (SETTLE / REMIND / SNOOZE / CALL)
    O->>U: Delivers reminder + deep link (/records/manage/:id)
    U->>O: Votes on poll option
    O->>PH: Webhook poll vote event
    PH->>S: executeDebtAction() (e.g., settleDebt + post INCOME txn)
    PH->>O: Send confirmation ("Debt Cleared & Recorded!")
```

### 2.3 Database Schema (`bot/src/db/schema.sql`)

```mermaid
erDiagram
    transactions {
        TEXT id PK
        TEXT company_id
        TEXT chat_id
        TEXT type "INCOME | EXPENSE"
        REAL amount
        TEXT category
        TEXT description
        TEXT payer_or_payee
        TEXT transaction_date
        TEXT created_at
        TEXT status
        TEXT raw_message
        TEXT reference_number
    }

    debts_receivables {
        TEXT id PK
        TEXT company_id
        TEXT chat_id
        TEXT customer_name
        REAL amount_due
        TEXT due_date
        TEXT status "UNPAID | SETTLED | POSTPONED"
        TEXT notes
        TEXT created_at
    }

    upcoming_liabilities {
        TEXT id PK
        TEXT company_id
        TEXT title
        REAL amount
        TEXT due_date
        TEXT category
        TEXT status "PENDING | DISBURSED | CANCELLED"
        TEXT created_at
    }

    pending_poll_actions {
        TEXT poll_id PK
        TEXT chat_id
        TEXT action_type "OCR_CONFIRMATION | DUPLICATE_RESOLUTION | DEBT_SETTLEMENT | LIABILITY_PAYMENT"
        TEXT payload_json
        TEXT created_at
    }
```

### 2.4 Backend Admin REST API (`bot/src/routes/admin.routes.ts`)

| Method & Path | Purpose |
| :--- | :--- |
| `GET /health` | Service health check, OpenWA gateway URL, and session ID (`bot/src/index.ts`). |
| `POST /api/webhook` | OpenWA webhook ingress with HMAC-SHA256 verification and echo-loop filtering. |
| `GET /api/admin/overview` | Aggregated income, expenses, debts, categories, and currency metadata. |
| `GET /api/admin/transactions` | Filtered & paginated transactions (`type`, `search`, `category`, `startDate`, `endDate`, `limit`, `offset`). |
| `GET / POST / PUT / DELETE /api/admin/transactions/:id` | Full CRUD lifecycle for manual or bot-logged ledger entries. |
| `GET / POST / PUT / DELETE /api/admin/debts/:id` | Debt & receivable management; updating `due_date` re-arms `last_reminded_at`. |
| `POST /api/admin/debts/:id/settle` | Marks a debt `SETTLED` and records settlement state. |
| `GET /api/admin/reminders` | Lists `upcoming_liabilities` and `unpaidDebts`. |
| `POST /api/admin/reminders/trigger` | Triggers an instant live WhatsApp debt reminder (`sendInstantDebtReminder`). |
| `GET /api/admin/export/csv` | Exports timeframe-filtered transactions as downloadable CSV. |
| `GET /api/admin/export/pdf` | Generates an official branded PDF financial statement via `pdfkit` (`generateFinancialSummaryPdf`). |

---

## 3. UI/UX Mockups & Visual Evidence

### 3.1 Existing Repository Visual Artifacts

* **WhatsApp Multi-Device Pairing QR (`qr.png`)**:
  ![WhatsApp Pairing QR](./qr.png)
* **Receipt OCR Test Input (`test_receipt.png`)**:
  ![Sample Receipt for OCR Verification](./test_receipt.png)

### 3.2 Live Application Screenshots (`admin-dashboard/`)

1. **SaaS Landing Page (`/`) — Hero (`1440×900`)** (`admin-dashboard/src/components/LandingPage.tsx`):
   ![Landing Page Hero](./docs/screenshots/01-landing-hero.png)

2. **SaaS Landing Page (`/`) — Interactive WhatsApp Simulator (`#demo-section`)**:
   ![Interactive WhatsApp Simulator](./docs/screenshots/02-landing-simulator.png)

3. **SaaS Landing Page (`/`) — Savings & ROI Calculator (`#calculator`)**:
   ![ROI Calculator](./docs/screenshots/03-landing-roi-calculator.png)

4. **SaaS Landing Page (`/`) — Dynamic Pricing Tiers (`#pricing`)**:
   ![Pricing Tiers](./docs/screenshots/04-landing-pricing.png)

5. **Interactive Demo Page (`/demo`)** (`admin-dashboard/src/app/demo/page.tsx`):
   ![Demo Page](./docs/screenshots/05-demo-page.png)

6. **Executive Dashboard (`/dashboard`) — Desktop (`1440×900`)** (`admin-dashboard/src/components/DashboardView.tsx`):
   ![Dashboard Desktop](./docs/screenshots/06-dashboard-desktop.png)

7. **Executive Dashboard (`/dashboard`) — Mobile-First Viewport (`390×844`)** (bottom navigation & touch cards):
   ![Dashboard Mobile](./docs/screenshots/07-dashboard-mobile.png)

8. **Record Management Modal (`Edit Record` on `/dashboard`)**:
   ![Manage Record Modal](./docs/screenshots/08-manage-record-modal.png)

9. **Targeted Record Deep-Link Route (`/records/manage/txn-ocr-1793622765413`)** (`admin-dashboard/src/app/records/manage/[id]/page.tsx`):
   ![Targeted Record Route](./docs/screenshots/09-targeted-record-route.png)

> **Optional Manual Additions:** If you also want live WhatsApp chat screenshots (poll reminder + receipt OCR reply) or a rendered PDF statement from `GET /api/admin/export/pdf`, drop them into `./docs/screenshots/` and link them here.

---

## 4. Development Timeline & Key Engineering Decisions

### 4.1 Git Commit Evolution

| Commit | Date | Engineering Milestone |
| :--- | :--- | :--- |
| `e5fb2e0` | 2026-11-01 | Initial O2 Innovation Lab WhatsApp bot (`OpenWA` + `bot/`) and Next.js accounting dashboard. |
| `badf221` | 2026-11-01 | Added tunnel bypass headers (`Bypass-Tunnel-Reminder`) and central API client (`admin-dashboard/src/lib/api.ts`). |
| `b223475` | 2026-11-01 | Auto-normalized `BOT_API_URL` and added `safeFetchJson` to gracefully surface non-JSON tunnel errors. |
| `1157f2e` | 2026-11-01 | Mobile-first responsive UI redesign with bottom navigation, touch cards, and bottom sheets. |
| `5deb2c1` | 2026-11-01 | Fixed NLP debt extraction (`owes me/us`) to prevent receivables from defaulting to expenses. |
| `e39dbc1` | 2026-11-01 | Switched automated debt reminders to interactive WhatsApp polls. |
| `7ba25ec` | 2026-11-02 | Added real-time debt reminder scheduler, date/time picker, and manual WhatsApp test trigger. |
| `7602d52` | 2026-11-02 | Matched debt reminder message format and interactive actions to design specification. |
| `403446d` | 2026-11-02 | Replaced deprecated `sendButtons` with guaranteed `sendText` + single-choice poll. |
| `b6260b8` | 2026-11-02 | Added SaaS business model and multi-tenant strategy document (`BUSINESS_MODEL.md`). |
| `dd094e4` | 2026-11-02 | Launched SaaS landing page with Framer Motion effects, interactive simulator, ROI calculator, and dynamic pricing. |
| `f081f8d` | 2026-11-02 | Removed gradients, applied pure black canvas, smooth scrolling, and copy refinements. |

### 4.2 Key Architectural Trade-offs & Fixes
1. **Replacing `sendButtons` with `sendText` + Single-Choice Polls (`403446d`)**: WhatsApp Web deprecated legacy interactive buttons on many multi-device clients; migrating to native single-choice polls + `pending_poll_actions` table guaranteed reliable 1-tap `SETTLE` / `REMIND` / `SNOOZE` / `CALL` handling.
2. **Tunnel Resilience (`badf221`, `b223475`)**: Because the Next.js frontend (Vercel) communicates with a locally hosted bot behind a tunnel (`CURRENT_TUNNEL_URL.txt`), `safeFetchJson` normalizes `BOT_API_URL`, injects `Bypass-Tunnel-Reminder: true`, and safely parses non-JSON HTML error pages from sleeping tunnels.
3. **Unambiguous Debt Settlement Guard (`bot/src/handlers/message.handler.ts`)**: `executeDebtAction('SETTLE', ...)` refuses to clear a debt unless an exact `debtId` or unambiguous `customerName` match is found, preventing accidental ledger corruption.
4. **Webhook Echo-Loop Prevention (`bot/src/index.ts`)**: Combines `botSentMessages` tracking with bot message prefix guards so outbound confirmations never re-trigger the NLP parser.

---

## 5. Verification & Build Evidence

* **`bot/` TypeScript Build (`cd bot && npm run build`)**:
  ```text
  > o2-accounting-bot@1.0.0 build
  > tsc
  (Exited with code 0)
  ```
* **`admin-dashboard/` Next.js Production Build (`cd admin-dashboard && npm run build`)**:
  *(Insert final `next build` output once verified.)*

