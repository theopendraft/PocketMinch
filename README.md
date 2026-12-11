# PocketMinch — Video Production & Task Management System

**PocketMinch** is an in-house video production, task allocation, QC review, and MIS workspace built for high-volume editing studios. It replaces fragmented WhatsApp task chasing and manual EOD spreadsheets with a single role-isolated web & mobile PWA application that syncs live with Google Sheets via the official Google Sheets API v4.

- **Live Production URL:** `https://pocketiminch.vercel.app/`
- **Repository:** `https://github.com/theopendraft/PocketMinch`
- **Tech Stack:** Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Supabase (Postgres + Google OAuth) · Google Sheets API v4 (RS256 JWT, zero heavy SDKs) · Installable Mobile PWA · Vercel

---

## 1. System Architecture & Data Flow

```mermaid
flowchart LR
    User["Editors, BMs & Admins\n(Web + iOS/Android PWA)"] --> NextApp["Next.js 15 App Router\n(Vercel)"]
    NextApp --> Store["ApexStoreContext\n(LocalStorage + HTTPS Sync Poll)"]
    Store <--> Supabase["Supabase Postgres\n(public.workspace_sync)"]
    NextApp --> Auth["Supabase Auth\n(Google OAuth + 2-Step Login)"]
    NextApp --> SheetsAPI["Next.js API Routes\n/api/sheets/connect | write | tab"]
    SheetsAPI <--> GSheets["Google Sheets API v4\n(Service Account RS256 JWT)"]
```

### How Sync Works (Zero Apps Script Required)
1. **Connecting Any Google Sheet:** A Brand Manager shares any Google Sheet as **Editor** with the single PocketMinch Service Account email (`GOOGLE_SERVICE_ACCOUNT_EMAIL`), then pastes the Sheet URL inside `/sheet` -> **Connect Google Sheet**.
2. **Blank Sheet Auto-Templating:** If the connected Google Sheet is empty (e.g. a brand-new monthly sheet), `/api/sheets/connect` automatically stamps the **19-column PocketMinch production header template (`A1:S1`)**, bolds and freezes Row 1, and opens it as an empty ready-to-use tab.
3. **Instant Task-ID-Matched Write-Back:** Every assignment, status change, submitted link, **Green approval**, or **Red flag/remark** calls `POST /api/sheets/write`, which locates the exact row by **Task ID** (Col B, falling back to EP NO in Col A) so rows never mismatch, and updates both cell values and real Green/Red background colors in Google Sheets.
4. **Live Tab & Row Creation:** Clicking **`+ New Show`**, **`+ Episodes`**, or **`Import / Paste`** in a connected workbook calls `POST /api/sheets/tab` to create real tabs and append rows directly in the attached Google Sheet.
5. **Cross-Device Sync:** `ApexStoreContext.tsx` persists state to `localStorage` for instant paint, upserts debounced snapshots to Supabase `public.workspace_sync` (`id = 'apex-prod-v2'`), and uses visibility-aware HTTPS polling (every 12s, guarded by a 4-second local-edit lock to prevent race conditions and avoid WebSocket errors on restricted networks).

---

## 2. Project Structure & Key Files

```text
apex-task-hub/
├── next.config.ts                     # Production HTTP security headers (HSTS, X-Frame-Options, etc.)
├── public/
│   ├── manifest.webmanifest           # Installable PWA manifest (standalone mode, #0071E3 theme)
│   ├── sw.js                          # Network-first Service Worker for fast PWA launch & offline shell
│   ├── pocketminch-logo.png           # Cropped PocketMinch brand mark
│   └── icons/                         # 180px (Apple), 192px, 512px PWA icons
└── src/
    ├── types/apex.ts                  # All TypeScript interfaces (UserProfile, ShowTab, EpisodeTask, ConnectedWorkbook, etc.)
    ├── lib/
    │   ├── supabase.ts                # Supabase browser client initialization
    │   ├── googleSheetsApi.ts         # Zero-dependency RS256 JWT signer + Google Sheets API v4 client
    │   ├── bandwidth.ts               # Weighted output math (0.5/0.5/1.0), local timezone dates, shift reset & pending stack
    │   ├── tat.ts                     # Episode SLA aging badges + Priority-aware Smart Auto-Assign planner
    │   ├── safeUrl.ts                 # External URL sanitizer (blocks javascript:/data: XSS)
    │   └── seedData.ts                # Initial team roster & demo seed data
    ├── context/
    │   └── ApexStoreContext.tsx       # Central state store, RBAC actions, Supabase sync, and Sheet write-back
    ├── components/
    │   ├── AppShell.tsx               # Responsive sidebar, frosted header, notifications (with Clear), mobile bottom nav
    │   ├── PwaManager.tsx             # Service Worker registration, Android/iOS Install banner, Offline pill
    │   ├── EpisodeDrawer.tsx          # Slide-over episode QC comment thread & audit history
    │   ├── EditorActivityExplorer.tsx # GitHub-style activity heatmap, date filter & show breakdown
    │   └── AnalyticsDashboard.tsx     # Studio KPIs, TAT/SLA metrics, and show-wise progress
    └── app/
        ├── layout.tsx                 # Inter + JetBrains Mono fonts, PWA metadata/viewport, ApexStoreProvider
        ├── globals.css                # Tailwind v4 tokens, Apple typography rules, safe-area (.pb-safe) utilities
        ├── error.tsx / not-found.tsx  # Global React Error Boundary & custom 404 page
        ├── page.tsx                   # Public Apple/Slack/Jira-inspired interactive Landing Page
        ├── login/page.tsx             # Google OAuth + Microsoft-style 2-step login + collapsible Quick Demo Accounts
        ├── overview/page.tsx          # BM/Admin dashboard: Live Team Presence rings + clickable Member Task Status Popup
        ├── sheet/page.tsx             # Multi-workbook Production Sheet (desktop 19-col grid + mobile Cards toggle, frozen bottom tabs, tab context menu & drag-reorder, Priority Smart Assign)
        ├── my-tasks/page.tsx          # Unified 4-column Kanban for Editors, BMs & Admins (drag-and-drop, collapsible columns, per-column Show More pagination, mobile column tabs)
        ├── eod/page.tsx               # Auto-compiled EOD submission (Editors, BMs, Admins) + End Shift reset + role-scoped logs
        ├── my-activity/page.tsx       # Editor-only private GitHub activity calendar & work history
        ├── team-mis/page.tsx          # BM/Admin member history (searchable sticky roster on desktop, dropdown on mobile)
        ├── team/page.tsx              # Admin-only Team Directory (add Senior/Jr. Editors, BMs, Admins, set daily caps)
        ├── analytics/page.tsx         # Studio analytics & health dashboard
        ├── settings/page.tsx          # User profile, browser push alerts, and sync info
        └── api/
            ├── sheets/connect/route.ts # GET share email + POST connect/parse/auto-template any Google Sheet URL
            ├── sheets/write/route.ts   # POST Task-ID-matched cell & Green/Red color write-back
            ├── sheets/tab/route.ts     # POST create new tab (with 19-col template) or append episode rows
            └── sync/sheet-webhook/route.ts # Legacy Apps Script webhook (hardened with timingSafeEqual)
```

---

## 3. Core Business Logic & Rules

### Role-Based Access Control (RBAC)
| Role | Accessible Pages | Capabilities |
| :--- | :--- | :--- |
| **Video Editor / Jr. Video Editor** (`editor`) | `/my-tasks`, `/my-activity`, `/eod`, `/settings` | View/update only own assigned tasks, drag-and-drop Kanban, Request Task, submit EOD & End Shift, view own private GitHub Work History. Junior editors display an amber `Jr` badge across all assignment pickers. |
| **Brand Manager** (`bm`) | `/overview`, `/sheet`, `/my-tasks`, `/team-mis`, `/eod`, `/analytics`, `/settings` | Connect/archive Google Sheets, create Shows & set Priority (`HIGH`/`MEDIUM`/`LOW`), Smart Auto-Assign, QC Review (Approve Green / Red Remark + assign revision), submit own BM EOD, view own + all Editors' EODs. |
| **Admin** (`admin`) | All BM pages + `/team` | Full studio oversight, add/edit/suspend team members (`Video Editor (Senior)`, `Jr. Video Editor`, `Brand Manager`, `Admin`), configure daily bandwidth caps, view all Editor + BM + Admin EOD reports. |

### Weighted Daily Bandwidth & Shift Stack (`src/lib/bandwidth.ts`)
- **Edit Only:** `0.5` pts
- **QC Only (Initial QC or BM Final QC):** `0.5` pts
- **QC + Edit (same person on same episode):** `1.0` pt (`0.5 + 0.5`)
- **Revision (Rev 1 / Rev 2):** `0.5` pts
- **Flagged tasks:** `0.0` pts (frees the editor's bandwidth slot immediately)
- **Daily Shift Reset + Pending Stack Carryover:**
  - **Completed tasks** only count toward the **current local calendar day** and **after** the user's `lastShiftEndedAt` timestamp. Submitting **`Submit EOD & End Shift`** (or starting a new calendar day) resets completed daily output to `0`.
  - **Unfinished / pending tasks** (`ASSIGNED`, `IN_PROGRESS`, `PAUSED`) always remain in the editor's active stack across shifts (e.g., allotted `7`, completed `5`, left `2` pending -> next shift starts at `2/7`).

### 19-Column Google Sheet Template (`Cols A–S`)
`EP NO`, `Task Id`, `Remarks`, `Raw video`, `Script`, `QC'ed by`, `FINAL QC STATUS`, `EDITOR`, `Edit status`, `1st Links`, `1st Final QC'ed by`, `Rev 1 EDITOR`, `Changes link`, `2nd LINKS`, `2nd Final QC'ed by`, `Rev 2 EDITOR`, `Changes link 2`, `Upload status`, `Uploaded by`.

---

## 4. First-Time Setup Guide (From Scratch)

### Prerequisites
- Node.js `20.x`+ and `npm`
- A **Supabase** project (free tier works)
- A **Google Cloud** project (for Google OAuth login + Google Sheets API v4 Service Account)
- A **Vercel** account (for hosting)

### Step 1: Clone & Install Locally
```bash
git clone https://github.com/theopendraft/PocketMinch.git
cd PocketMinch
npm install
```

### Step 2: Configure Supabase
1. Create a Supabase project and run the following SQL in the **Supabase SQL Editor** to create the live sync table:
   ```sql
   create table if not exists public.workspace_sync (
     id text primary key,
     state jsonb not null default '{}'::jsonb,
     updated_at timestamptz not null default now()
   );
   ```
2. Under **Authentication -> Providers -> Google**, enable Google OAuth using your Google Cloud OAuth 2.0 Web Client ID & Secret.
3. Under **Authentication -> URL Configuration**, add your Site URL (`https://your-domain.vercel.app`) and Redirect URLs (`https://your-domain.vercel.app/login`, `http://localhost:3000/login`).
4. *(Recommended)* Under **Authentication -> Password Security**, enable **Leaked Password Protection**.

### Step 3: Enable Google Sheets API v4 (One-Time Service Account)
1. In Google Cloud Console, enable **Google Sheets API**.
2. Go to **IAM & Admin -> Service Accounts -> Create Service Account** (e.g., `pocketminch-sync`).
3. Open the Service Account -> **Keys -> Add Key -> Create new key -> JSON**.
4. Extract `client_email` and `private_key` from the downloaded JSON file. **Never commit this JSON file to Git.**

### Step 4: Configure Environment Variables
Create `.env.local` locally (and add the exact same variables in **Vercel -> Project Settings -> Environment Variables**):

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-supabase-anon-key>

# Google Sheets API v4 (Zero-Apps-Script Sync)
GOOGLE_SERVICE_ACCOUNT_EMAIL=pocketminch-sync@<your-gcp-project>.iam.gserviceaccount.com
GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
NEXT_PUBLIC_GOOGLE_SHARE_EMAIL=pocketminch-sync@<your-gcp-project>.iam.gserviceaccount.com

# Optional Legacy Apps Script Webhook Secret (only if using /api/sync/sheet-webhook)
SHEET_WEBHOOK_SECRET=<strong-random-secret>
```

### Step 5: Run Locally or Deploy
```bash
# Local development
npm run dev

# Type-check before committing
npx tsc --noEmit

# Production build check
npm run build
```
Push to `main` on GitHub to trigger automatic production deployment on Vercel.

---

## 5. Security & Stability Architecture

- **HTTP Security Headers (`next.config.ts`):** `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `poweredByHeader: false`.
- **XSS Protection (`src/lib/safeUrl.ts`):** All user-entered video/script links are sanitized via `sanitizeExternalUrl()` (strictly allowing `http:` / `https:` only) with `rel="noopener noreferrer"`.
- **API Input Validation:** `/api/sheets/write` and `/api/sheets/tab` enforce strict `spreadsheetId` regex validation, `tabName` length limits (`<= 100`), and batch append caps (`<= 500` rows). `/api/sync/sheet-webhook` uses `crypto.timingSafeEqual` with no hardcoded fallback secret.
- **Error Recovery:** Global React Error Boundary (`src/app/error.tsx`) and custom 404 (`src/app/not-found.tsx`) ensure runtime errors degrade gracefully without losing saved state.
- **Sync Race Guard:** `lastLocalMutationAtRef` in `ApexStoreContext.tsx` prevents the 12-second background poll from overwriting in-flight local edits within 4 seconds of a user action.

---

## 6. Troubleshooting & Common Issues

| Issue | Root Cause | Fix |
| :--- | :--- | :--- |
| **`Cannot access this Google Sheet` (403/404) when connecting a URL** | The Google Sheet hasn't been shared with the Service Account email, or Google Sheets API isn't enabled. | Click **Share** on the Google Sheet -> add the `GOOGLE_SERVICE_ACCOUNT_EMAIL` as **Editor** -> verify **Google Sheets API** is enabled in Google Cloud Console. |
| **BM or Editor daily output shows `0.0` late at night (12:00 AM - 5:30 AM IST)** | UTC date (`toISOString().slice(0, 10)`) lags behind local IST date after midnight. | Already fixed via `getLocalTodayStr()` and `isoToLocalDateStr()` in `src/lib/bandwidth.ts`. Always use `getLocalTodayStr()` for any new date comparisons. |
| **Private key `DECODER routines::unsupported` error on Vercel** | Newlines in `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` were escaped or stripped. | Store the key with literal `\n` escapes; `googleSheetsApi.ts` automatically normalizes `.replace(/\\n/g, "\n")`. |
| **Old UI showing after deploy on installed Mobile PWA** | Service Worker (`public/sw.js`) cached an earlier shell. | Close and reopen the PWA twice, or bump `CACHE_NAME` in `public/sw.js` (e.g., `pocketminch-pwa-v2`). |
| **`ChunkLoadError` during local development** | Running `npm run build` while `npm run dev` is active clobbers `.next`. | Stop `npm run dev` before building, or use `npx tsc --noEmit` to verify changes while dev server is running. |
| **Windows `git push` fails with `schannel: SEC_E_UNTRUSTED_ROOT`** | Windows Git `schannel` TLS backend fails on some networks. | Push with `git -c http.sslBackend=openssl push origin main`. |

---

## 7. Mobile App (PWA) Installation
- **Android (Chrome):** Open the live URL -> tap **Install** on the PocketMinch banner (or Chrome menu -> **Install app**).
- **iPhone (Safari):** Open the live URL -> tap **Share** -> **Add to Home Screen** -> **Add**.

---

*Built with 💙 by Pankaj Yadav.*
