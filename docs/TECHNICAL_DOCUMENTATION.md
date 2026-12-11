# PocketMinch — Complete Technical & Engineering Handover Documentation

> **Audience:** Any developer, tech lead, or maintainer onboarding onto PocketMinch from scratch.  
> **Live Production:** https://pocketiminch.vercel.app/  
> **Repository:** https://github.com/theopendraft/PocketMinch (branch `main`)

---

## 1. Product Context & Business Problem Solved

Before PocketMinch, the studio operated on three disconnected manual tools:
1. **WhatsApp:** Editors messaged daily asking for tasks; Brand Managers (BMs) manually replied with row numbers and episode IDs.
2. **Google Sheets (19-column monthly workbooks):** BMs listed shows and episodes across tabs, tagged editor names, pasted links, colored cells Green (Approved) or Red (Remarks/Flagged), and reallocated tasks manually.
3. **Separate Editor EOD Sheets:** Editors manually copied their completed episode links at end of day, frequently leading to missing records, mismatched MIS numbers, and uneven workloads (some editors overloaded while others sat idle).

**PocketMinch** solves this by acting as an **App-First, Google-Sheets-Synced Production OS** with:
- Strict **role isolation** (`editor`, `bm`, `admin`) so editors never overwrite each other's tasks or allocations.
- **Weighted daily bandwidth** (`0.5 / 0.5 / 1.0`) with **automatic daily shift resets** and **pending task stack carryover**.
- **Zero-Apps-Script Google Sheets API v4** two-way sync: BMs connect any new monthly/brand Google Sheet in 10 seconds by sharing with one Service Account email and pasting the URL.
- **Installable Mobile PWA** (iOS & Android) with thumb-friendly mobile Episode Cards, collapsible paginated Kanban, and mobile Team MIS dropdowns.

---

## 2. System Architecture & Data Flow

```mermaid
flowchart TB
    subgraph Client["Browser / Installable Mobile PWA (iOS & Android)"]
        UI["Next.js 15 App Router Pages\n(/, /login, /overview, /sheet, /my-tasks, /eod, /my-activity, /team-mis, /team, /analytics, /settings)"]
        Store["ApexStoreContext.tsx\n- React State + localStorage Cache\n- 350ms Debounced Cloud Save\n- 12s Visibility-Aware HTTPS Poll (4s Local Edit Guard)"]
        SW["public/sw.js\nNetwork-First Service Worker\n(Shell Cache Only, Skips /api/*)"]
    end

    subgraph Vercel["Vercel Serverless (Next.js API Routes)"]
        Connect["/api/sheets/connect\nGET shareEmail | POST parse + auto-template"]
        Write["/api/sheets/write\nPOST Task-ID row lookup + cell & color write"]
        Tab["/api/sheets/tab\nPOST create_tab | append_rows"]
        Legacy["/api/sync/sheet-webhook\nOptional Legacy Apps Script Bridge"]
        JWT["src/lib/googleSheetsApi.ts\nPure Node crypto RS256 JWT Signer\n(Cached 1h OAuth2 Bearer Token)"]
    end

    subgraph Cloud["External Cloud Services"]
        SupabaseDB["Supabase Postgres\nTable: public.workspace_sync\nRow ID: apex-prod-v2 (JSONB snapshot)"]
        SupabaseAuth["Supabase Auth\nGoogle OAuth 2.0 Provider"]
        GSheetsAPI["Google Sheets REST API v4\nhttps://sheets.googleapis.com/v4/spreadsheets"]
    end

    UI <--> Store
    Store <--> SupabaseDB
    UI <--> SupabaseAuth
    Store --> Connect & Write & Tab & Legacy
    Connect & Write & Tab --> JWT
    JWT <--> GSheetsAPI
```

### Why Pure RS256 JWT Instead of `googleapis` SDK?
The official `googleapis` npm package adds >150MB to `node_modules` and increases Vercel serverless cold starts. `src/lib/googleSheetsApi.ts` implements RS256 JWT signing in ~40 lines using Node's built-in `crypto.createSign("RSA-SHA256")`, caches the OAuth2 access token in memory for ~59 minutes, and calls the Google Sheets v4 REST endpoints directly via `fetch`.

### Why HTTPS Polling Instead of Supabase Realtime WebSockets?
Strict office Wi-Fi networks and mobile carriers frequently block or drop `wss://` WebSocket connections, flooding browser consoles with retry errors. `ApexStoreContext.tsx` uses a clean 12-second HTTPS poll (`document.visibilityState === "visible"`) that checks `updated_at` before applying remote changes and skips applying if a local mutation happened within the last 4 seconds (`lastLocalMutationAtRef`).

---

## 3. Complete Repository & File Map

### Configuration & Public Assets
| Path | Responsibility |
| :--- | :--- |
| `next.config.ts` | Strict React mode, `poweredByHeader: false`, and global HTTP security headers (`HSTS`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`). |
| `public/manifest.webmanifest` | PWA manifest (`display: "standalone"`, `start_url: "/login"`, `theme_color: "#0071E3"`, `background_color: "#F8FAFC"`, 192px & 512px maskable icons). |
| `public/sw.js` | Network-first Service Worker (`CACHE_NAME = "pocketminch-pwa-v1"`). Caches app shell & icons for offline launch; explicitly skips `/api/*` and third-party origins. |
| `public/pocketminch-logo.png` | Cropped 608×608 PocketMinch brand mark used in navbar, sidebar, login, and footer. |
| `public/icons/*` | `apple-touch-icon.png` (180×180), `icon-192.png`, `icon-512.png`. |
| `src/app/icon.png` | Next.js App Router auto-detected browser favicon. |

### Core Libraries (`src/lib/` & `src/types/`)
| Path | Responsibility |
| :--- | :--- |
| `src/types/apex.ts` | Complete TypeScript domain types (`UserProfile`, `ShowTab`, `ShowPriority`, `ConnectedWorkbook`, `EpisodeTask`, `EpisodeComment`, `TaskRequest`, `TaskEvent`, `AppNotification`, `EodSubmission`, `EditorBandwidth`). |
| `src/lib/supabase.ts` | Browser Supabase client (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) + `isSupabaseConfigured` guard. |
| `src/lib/googleSheetsApi.ts` | Google Service Account JWT auth, URL `spreadsheetId` extractor, `POCKETMINCH_HEADERS` (19 cols A–S), `fetchWorkbookFromGoogleSheets`, `writeEpisodeToGoogleSheet` (Task-ID matched + RGB Green/Red cell fill), `initializeEmptyTabWithTemplate`, `createTabInGoogleSheet`, `appendRowsToGoogleSheet`. |
| `src/lib/bandwidth.ts` | Weighted daily output calculator (`0.5 / 0.5 / 1.0`), local timezone date helpers (`getLocalTodayStr`, `isoToLocalDateStr`), daily shift reset (`lastShiftEndedAt`), pending stack carryover, and `checkAllocationWarning` soft-cap advisor. |
| `src/lib/tat.ts` | SLA aging badges (`>12h` amber, `>24h` red), studio average Edit/QC TAT metrics, and `planSmartAutoAssign` (sorts unassigned episodes by Show Priority `HIGH -> MEDIUM -> LOW`, balances across `available` editors by highest remaining capacity). |
| `src/lib/safeUrl.ts` | `sanitizeExternalUrl()` — strictly allows `https:` and `http:` links only, neutralizing `javascript:`, `data:`, and `vbscript:` XSS payloads. |
| `src/lib/seedData.ts` | Initial 23-member studio roster (3 Admins, 3 Brand Managers, 17 Senior/Junior Editors) and fallback demo episodes. |

### State Management & Shared Components (`src/context/`, `src/components/`)
| Path | Responsibility |
| :--- | :--- |
| `src/context/ApexStoreContext.tsx` | Central workspace state provider. Handles auth/OAuth binding, `localStorage` (`apex_task_hub_state_v7`), debounced Supabase upsert (`apex-prod-v2`), 12s HTTPS sync poll, RBAC mutations, EOD compilation, workbook connect/sync/archive, tab CRUD/reorder, and instant Google Sheets write-back. |
| `src/components/AppShell.tsx` | Quiet 240px left sidebar (`#FAFAFC`), frosted top header, presence status picker, notifications popover (with `Mark read` & `Clear`), role guard redirect, and iOS safe-area mobile bottom navigation bar. |
| `src/components/PwaManager.tsx` | Registers `/sw.js`, captures `beforeinstallprompt` for 1-tap Android install, shows 2-step Share tip on iOS Safari, and renders a live top `You're offline` pill when disconnected. |
| `src/components/EpisodeDrawer.tsx` | Slide-over drawer for timestamped episode QC comments (`02:14`) and full audit log. |
| `src/components/EditorActivityExplorer.tsx` | 16-week GitHub-style activity heatmap, Single Date / Last 7 Days / All Time filters, Show-wise breakdown, and CSV export. Tracks Edits, Revisions, Initial QC, and BM Final QC reviews. |
| `src/components/AnalyticsDashboard.tsx` | 4 KPI cards (`tabular-nums`), TAT/SLA health, show-wise completion bars, and efficiency metrics. |
| `src/components/WorkspaceSkeleton.tsx` | Shimmer skeleton loader shown during initial state hydration. |

### Application Pages (`src/app/`)
| Route | Allowed Roles | Description |
| :--- | :--- | :--- |
| `/` (`page.tsx`) | Public | Apple/Slack/Jira-inspired landing page with interactive 4-tab product preview (Sheet, Kanban, Bandwidth, EOD), asymmetric Bento grid, role breakdown, and footer credit. |
| `/login` (`login/page.tsx`) | Public | Google OAuth + 2-step Work Email/ID -> Password flow + collapsible Quick Demo Accounts drawer. |
| `/overview` (`overview/page.tsx`) | `bm`, `admin` | Live Team Presence avatar rings (Gray/Amber/Green/Red progress stroke, `Jr` badges, sortable by Available), clickable **Member Task Status Popup Modal**, pending Editor Task Requests, Production Completion donut, scrollable Shows & Pipelines, and Red Flags table. |
| `/sheet` (`sheet/page.tsx`) | `bm`, `admin` | Multi-workbook Production Sheet: 2-step `Connect Google Sheet` modal, Show Priority (`High/Med/Low`), 2-click `New Show` + CSV upload, Priority `Smart Assign`, inline click-to-edit links, frozen bottom Show tabs with `☰` visibility menu + `Rename/Duplicate/Hide/Delete` context menu + drag-to-reorder, persistent active workbook/tab (`localStorage`), and **Mobile Episode Cards** with `Cards | Sheet` toggle. |
| `/my-tasks` (`my-tasks/page.tsx`) | `editor`, `bm`, `admin` | Unified 4-column drag-and-drop Kanban (`To Do`, `In Progress`, `Paused / Flagged`, `Completed`) for both Edit and QC tasks, collapsible column headers, per-column `Show 5 more / Show less` pagination, mobile column switcher tabs, `Request Task` button, and unified Red Flag / Remark modal. |
| `/eod` (`eod/page.tsx`) | `editor`, `bm`, `admin` | Auto-compiled daily EOD summary (Edits, QC Done, Revisions, Flagged, Total Points), CSV export, **`Submit EOD & End Shift`** button (resets daily completed count to `0`), and role-scoped EOD history table. |
| `/my-activity` (`my-activity/page.tsx`) | `editor` | Private Editor-only GitHub activity heatmap and date/show work history. |
| `/team-mis` (`team-mis/page.tsx`) | `bm`, `admin` | Member work history explorer with searchable, filterable (`All / Sr / Jr / BM`) sticky sidebar on desktop and full-width dropdown selector on mobile. |
| `/team` (`team/page.tsx`) | `admin` | Admin directory to add/suspend members, assign roles (`Video Editor (Senior)`, `Jr. Video Editor`, `Brand Manager`, `Admin`), set daily bandwidth caps, and scope BM shows. |
| `/analytics` (`analytics/page.tsx`) | `bm`, `admin` | Studio analytics, TAT/SLA health, and show pipeline breakdown. |
| `/settings` (`settings/page.tsx`) | `editor`, `bm`, `admin` | Account profile, browser push notification toggle, and sync status. |

---

## 4. Data Models, Storage & Persistence

### Supabase Table (`public.workspace_sync`)
The entire live workspace state is persisted as a single atomic JSONB snapshot row (`id = 'apex-prod-v2'`) for instant hydration and zero join latency:
```sql
create table if not exists public.workspace_sync (
  id text primary key,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
```
**Snapshot keys stored in `state`:**
`_sender`, `users`, `shows`, `episodes`, `notifications`, `events`, `eodSubmissions`, `comments`, `taskRequests`, `extraBrands`, `workbooks`.

### Browser `localStorage` Keys
| Key | Purpose |
| :--- | :--- |
| `apex_task_hub_state_v7` | Local instant-paint cache of workspace state + `currentUserId`. |
| `pocketminch_active_brand` | Persists the selected Workbook / Brand across page navigation in `/sheet`. |
| `pocketminch_active_show` | Persists the selected Show tab across page navigation in `/sheet`. |
| `pocketminch_hidden_shows` | Array of Show IDs hidden via the `☰` visibility menu or `Hide sheet` option. |
| `pocketminch_bm_qc_state_v1` | Tracks local BM QC `IN_REVIEW` / `PAUSED` card states in `/my-tasks`. |
| `pocketminch_pwa_install_dismissed_v1` | Remembers if the user dismissed the PWA Install banner (`"1"`). |

### Exact 19-Column Google Sheet Mapping (`Cols A–S`)
| Col | Index | Header | `EpisodeTask` Field | Notes |
| :--- | :---: | :--- | :--- | :--- |
| **A** | `0` | `EP NO` | `epNo` | Fallback row lookup key |
| **B** | `1` | `Task Id` | `taskId` | **Primary row lookup key** (prevents row mismatch) |
| **C** | `2` | `Remarks` | `remarks` | `COMPLETED` / `IN_PROGRESS` / `FLAGGED` / `UNASSIGNED` |
| **D** | `3` | `Raw video` | `rawVideoUrl` | Empty by default; sanitized via `safeUrl.ts` |
| **E** | `4` | `Script` | `scriptUrl` | Empty by default; sanitized via `safeUrl.ts` |
| **F** | `5` | `QC'ed by` | `initialQcBy` / `qcEditorId` | Initial QC owner (`0.5` pts) |
| **G** | `6` | `FINAL QC STATUS` | `initialQcStatus` | `Pending` / `IN_PROGRESS` / `PAUSED` / `FLAG` / `Qc done` |
| **H** | `7` | `EDITOR` | `edit1EditorId` | 1st Edit owner (`0.5` pts; `1.0` if same as Col F) |
| **I** | `8` | `Edit status` | `edit1Status` | `UNASSIGNED` / `ASSIGNED` / `IN_PROGRESS` / `PAUSED` / `FLAG` / `DONE` |
| **J** | `9` | `1st Links` | `edit1Link` + `edit1LinkColor` | Cell fill colored Green (`#4ADE80`) or Red (`#EF4444`) on BM review |
| **K** | `10` | `1st Final QC'ed by` | `qc1By` | BM / Reviewer name (`0.5` pts) |
| **L** | `11` | `Rev 1 EDITOR` | `rev1EditorId` | Revision 1 editor (`0.5` pts) |
| **M** | `12` | `Changes link` | `rev1Link` + `rev1LinkColor` | Cell fill colored Green/Red on 2nd review |
| **N** | `13` | `2nd LINKS` | `rev2InputLink` | Optional 2nd round link |
| **O** | `14` | `2nd Final QC'ed by` | `qc2By` | 2nd Final QC reviewer (`0.5` pts) |
| **P** | `15` | `Rev 2 EDITOR` | `rev2EditorId` | Revision 2 editor (`0.5` pts) |
| **Q** | `16` | `Changes link 2` | `rev2Link` | Revision 2 output link |
| **R** | `17` | `Upload status` | `uploadStatus` | `YES` or blank (`PENDING`) |
| **S** | `18` | `Uploaded by` | `uploadedById` | Uploader name |

---

## 5. Detailed Business Logic & Edge-Case Rules

### 5.1 Weighted Bandwidth & Daily Shift Stack (`src/lib/bandwidth.ts`)
- **Weights:**
  - `WEIGHT_EDIT_ONLY = 0.5`
  - `WEIGHT_QC_ONLY = 0.5`
  - `WEIGHT_QC_AND_EDIT = 1.0` (achieved naturally because Initial QC `0.5` + 1st Edit `0.5` = `1.0` when both belong to the same member)
  - `WEIGHT_REVISION = 0.5`
  - Flagged tasks (`FLAG`) contribute `0.0` (immediately freeing the editor's slot).
- **Daily Shift Reset + Pending Stack Carryover:**
  - Every active/pending task (`ASSIGNED`, `IN_PROGRESS`, `PAUSED`) is **always** counted in `activeLoad` — so unfinished videos stay in the editor's stack the next day.
  - Every completed task (`DONE`, `Qc done`, Final QC `GREEN`/`RED`) is counted in `completedLoad` **only if**:
    1. Its local completion date (`completedDate` or `isoToLocalDateStr(reviewedAt || updatedAt)`) equals **today's local date** (`getLocalTodayStr()`), **AND**
    2. If `member.lastShiftEndedAt` is set, the task timestamp is strictly **after** `member.lastShiftEndedAt`.
  - When a user clicks **`Submit EOD & End Shift`** on `/eod`, `lastShiftEndedAt` is stamped to `new Date().toISOString()`, instantly resetting today's completed count to `0` while keeping any unfinished tasks in their stack.
- **Presence Ring Colors (`/overview`):**
  - `used <= 0` -> Gray (`#CBD5E1`)
  - `0 < used < capacity` -> Amber (`#F59E0B`)
  - `used === capacity` -> Green (`#10B981`)
  - `used > capacity` -> Red (`#EF4444`)

### 5.2 Role-Scoped EOD Reports (`/eod`)
- **Editors, BMs, and Admins** can all submit their own daily EOD report.
- **Visibility:**
  - `editor` -> sees only their own submitted EOD logs.
  - `bm` -> sees their own EOD logs + all `editor` EOD logs (cannot see other BMs' or Admins' EODs).
  - `admin` -> sees all EOD logs across `editor`, `bm`, and `admin` with filter pills.

### 5.3 Priority Smart Auto-Assign (`src/lib/tat.ts`)
- BMs set Show Priority (`HIGH`, `MEDIUM`, `LOW`) per Show tab.
- `planSmartAutoAssign(unassignedEpisodes, bandwidths, shows)` sorts unassigned episodes by `PRIORITY_RANK` (`HIGH = 0`, `MEDIUM = 1`, `LOW = 2`), then by `sheetRowNumber`.
- Eligible pool: `role === "editor"`, `active === true`, `presenceStatus === "available"`, `remainingLoad >= 0.5`.
- For each episode, picks the eligible editor with the highest remaining capacity and shows a preview modal before committing.

### 5.4 Non-Destructive Google Sheet Merge
- When connecting or re-syncing an existing Google Sheet, episodes are matched by `${showId}::${taskId || sheetRowNumber}`.
- Existing in-app episodes are **never overwritten** — only newly added rows/tabs are appended, and empty `rawVideoUrl` / `scriptUrl` fields are backfilled.

---

## 6. API Route Reference

### `GET /api/sheets/connect`
Returns Service Account readiness and share email for the 2-step UI:
```json
{
  "configured": true,
  "shareEmail": "pocketminch-sync@pocketminch-517316.iam.gserviceaccount.com"
}
```

### `POST /api/sheets/connect`
- **Body:** `{ sheetUrl: string, users?: UserProfile[], ownerBmId?: string }`
- **Behavior:** Extracts `spreadsheetId`, fetches spreadsheet metadata + `values:batchGet` (`A1:S500`) across all visible tabs. If a tab has 0 rows (brand-new blank Google Sheet), automatically stamps `POCKETMINCH_HEADERS` onto `A1:S1`, bolds/highlights Row 1, and freezes Row 1.
- **Returns:** `{ ok: true, workbook, shows, episodes, message }`.

### `POST /api/sheets/write`
- **Body:** `{ spreadsheetId, tabName, taskId?, epNo?, fallbackRowNumber?, patch, users }`
- **Validation:** `spreadsheetId` must match `/^[a-zA-Z0-9-_]{20,120}$/`, `tabName.length <= 100`.
- **Behavior:** Reads `A1:B500` to find the exact row by `taskId` (Col B) or `epNo` (Col A), writes updated cell values via `values:batchUpdate`, and applies Green (`#4ADE80`) / Red (`#EF4444`) / White cell fills via `spreadsheets.batchUpdate` (`repeatCell`).

### `POST /api/sheets/tab`
- **Body:** `{ action: "create_tab" | "append_rows", spreadsheetId, tabName, rows?: string[][] }`
- **Validation:** Strict `spreadsheetId` regex, `tabName.length <= 100`, `rows.length <= 500`.
- **Behavior:** Creates a new Google Sheet tab with the 19-column template (`create_tab`), or appends new episode rows (`append_rows`).

### `GET / POST / PUT /api/sync/sheet-webhook` *(Optional Legacy Apps Script Route)*
- Protected by `process.env.SHEET_WEBHOOK_SECRET` using `crypto.timingSafeEqual` (no hardcoded fallback secret).

---

## 7. First-Time Setup Guide (Zero to Production)

### Step 1: Local Clone & Dependencies
```bash
git clone https://github.com/theopendraft/PocketMinch.git
cd PocketMinch
npm install
```

### Step 2: Supabase Setup
1. Create a Supabase project and run the `public.workspace_sync` SQL table creation script from Section 4.
2. Go to **Authentication -> Providers -> Google**, enable it, and paste your Google OAuth 2.0 Web Client ID & Client Secret.
3. Go to **Authentication -> URL Configuration** and add:
   - Site URL: `https://<your-vercel-domain>.vercel.app`
   - Redirect URLs: `https://<your-vercel-domain>.vercel.app/login`, `http://localhost:3000/login`
4. *(Recommended)* Go to **Authentication -> Password Security** and enable **Leaked Password Protection**.

### Step 3: Google Cloud Service Account (One-Time Setup for Unlimited Sheets)
1. Open Google Cloud Console -> **APIs & Services -> Library** -> search **Google Sheets API** -> click **Enable**.
2. Go to **IAM & Admin -> Service Accounts -> Create Service Account** (e.g., `pocketminch-sync`).
3. Click the new Service Account -> **Keys -> Add Key -> Create new key -> JSON**.
4. Keep the downloaded `.json` file strictly outside the Git repository. Copy its `client_email` and `private_key` values for Step 4.

### Step 4: Environment Variables (`.env.local` & Vercel)
Add these variables in `.env.local` for local dev and in **Vercel -> Project Settings -> Environment Variables** (`Production`, `Preview`, `Development`):

| Variable | Type | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Plain | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Plain | Supabase public anon key |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | Plain | Service Account `client_email` |
| `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` | Encrypted/Secret | Service Account `private_key` (with `\n` newlines) |
| `NEXT_PUBLIC_GOOGLE_SHARE_EMAIL` | Plain | Displayed in the UI "Copy Share Email" step |
| `SHEET_WEBHOOK_SECRET` | Secret *(optional)* | Only needed if using legacy Apps Script webhook |

### Step 5: Verify & Deploy
```bash
npx tsc --noEmit      # Fast TypeScript check (safe while npm run dev is running)
npm run build         # Full Next.js production build
```
Push to `main` on GitHub to trigger Vercel auto-deploy.

---

## 8. Security & Stability Controls

- **HTTP Security Headers (`next.config.ts`):** `HSTS` (2-year preload), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `poweredByHeader: false`.
- **XSS Link Sanitization (`src/lib/safeUrl.ts`):** Every user-entered external URL passes through `sanitizeExternalUrl()` before rendering in `<a href>` with `rel="noopener noreferrer"`.
- **Secret Hygiene:** Service Account private key is only read server-side inside Next.js API routes and stored encrypted in Vercel. Never committed to Git.
- **Error Boundaries:** `src/app/error.tsx` catches unexpected React runtime errors with a `Try Again` recovery button; `src/app/not-found.tsx` handles unknown routes cleanly.
- **Sync Race Guard:** 4-second `lastLocalMutationAtRef` window prevents 12-second background HTTPS polls from reverting active local edits.
- **Supabase RLS:** Legacy relational tables (`brands`, `eod_logs`, `episodes`, `notifications`, `shows`, `task_events`, `users`) have RLS enabled with default-deny.

---

## 9. Mobile PWA Architecture & Install Guide

- **Manifest:** `public/manifest.webmanifest` launches `/login` in `standalone` mode (no browser address bar) with `#0071E3` Apple Cobalt Blue theme color.
- **Service Worker (`public/sw.js`):** Uses network-first strategy for same-origin pages/assets and falls back to cache when offline; never intercepts `/api/*` or external Supabase requests.
- **iOS Safe Areas:** `layout.tsx` sets `viewportFit: "cover"`, and `globals.css` provides `.pb-safe` (`padding-bottom: max(0.35rem, env(safe-area-inset-bottom))`) on the mobile bottom tab bar.
- **Mobile-Specific UX:**
  - `/sheet` defaults to thumb-friendly **Mobile Episode Cards** on `< 768px` screens with a 1-tap **`Cards | Sheet`** toggle.
  - `/my-tasks` renders mobile column filter tabs (`To Do` / `In Progress` / `Paused / Flagged` / `Completed`) + collapsible columns + `Show 5 more` pagination.
  - `/team-mis` replaces the desktop sidebar with a full-width **`Select Team Member` dropdown** on mobile.

---

## 10. Exhaustive Troubleshooting Playbook

| # | Symptom / Error | Root Cause | Exact Fix |
| :-: | :--- | :--- | :--- |
| 1 | `Cannot access this Google Sheet` (403/404) on Connect | Sheet not shared with Service Account or Sheets API disabled | Share the Google Sheet as **Editor** with `GOOGLE_SERVICE_ACCOUNT_EMAIL` and verify **Google Sheets API** is enabled in Google Cloud. |
| 2 | BM/Editor Daily Output shows `0.0` between 12:00 AM–5:30 AM IST | UTC date (`toISOString().slice(0,10)`) lags behind local IST date | Always use `getLocalTodayStr()` and `isoToLocalDateStr()` from `src/lib/bandwidth.ts`. |
| 3 | `DECODER routines::unsupported` when signing Google JWT | Escaped `\n` in `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` | Handled by `.replace(/\\n/g, "\n")` in `googleSheetsApi.ts`; ensure the entire PEM block including `-----BEGIN/END PRIVATE KEY-----` is pasted in Vercel. |
| 4 | Empty connected workbook shows previous workbook's episodes | `activeShowId` not cleared when `brandShows.length === 0` | Already fixed in `sheet/page.tsx` (`if (brandShows.length === 0) setActiveShowId("")`). |
| 5 | WebSocket `wss://...supabase.co/realtime` console errors | Corporate/mobile network blocks WebSockets | Already fixed by replacing Realtime WebSocket channel with 12s HTTPS polling in `ApexStoreContext.tsx`. |
| 6 | Installed PWA displays stale UI after a deploy | Old shell cached in `public/sw.js` | Close and reopen the PWA twice, or increment `CACHE_NAME` in `public/sw.js` (e.g. `pocketminch-pwa-v2`). |
| 7 | `ChunkLoadError` during local dev | Running `npm run build` while `npm run dev` is running | Stop `npm run dev` before building, or use `npx tsc --noEmit` while dev server is active. |
| 8 | Windows `git push` fails with `schannel: SEC_E_UNTRUSTED_ROOT` | Windows Git TLS backend issue | Push using `git -c http.sslBackend=openssl push origin main`. |

---

## 11. Future Engineering Roadmap (When Scaling)

1. **Normalized Postgres Tables (5,000+ Episodes):** Currently `public.workspace_sync` stores the workspace as a single JSONB row (ideal for <2,000 active episodes with sub-100ms loads). When scaling past ~5,000 active episodes, migrate reads/writes to the normalized `shows`, `episodes`, `eod_logs`, and `task_events` tables with per-role Supabase RLS policies.
2. **Server-Side Session Verification on `/api/sheets/*`:** Once all team members sign in exclusively via Supabase Google OAuth (and Quick Demo Accounts are turned off), validate the Supabase JWT in `/api/sheets/connect`, `/write`, and `/tab` to restrict write endpoints strictly to authenticated `bm` / `admin` sessions.
3. **Web Push Notifications (VAPID):** Add Web Push subscriptions so editors receive native lock-screen alerts on Android & iOS PWA when a BM assigns a new episode or marks a video Red.
4. **Optional Play Store / APK Wrapper:** Wrap `https://pocketiminch.vercel.app` using **Bubblewrap (Trusted Web Activity)** or **Capacitor** if you ever want an installable `.apk` file.
