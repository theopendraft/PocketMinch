# Apex Task Hub — In-House Video Production & Bandwidth Manager

Built specifically around the **Apex Internal 2** (`Pocket`) Google Sheet workflow (`Brand → Show Tabs → Episodes Cols A–S`).

## Key Capabilities
- **Hybrid Two-Way Google Sheets Sync**: BMs can assign/reallocate in the Excel-like **BM Sheet Grid** OR directly in Google Sheets (`scripts/apps-script-sync.gs`).
- **4-Stage Pipeline**: Tracks `1st Edit (Cols H–J) → 1st Final QC & Rev 1 (Cols K–M) → 2nd Final QC & Rev 2 (Cols N–Q) → Final Upload (Cols R–S)`.
- **Weighted Editor Bandwidth Engine**: Configurable daily capacity per editor (`1st Edit = 1.0 slot`, `Revision = 0.5 slot`). Soft over-allocation warning modal suggests idle/available editors while allowing BM overrides.
- **Red Flag Workflow**: Flagging an episode captures a reason, turns the Sheet link **RED**, alerts the BM instantly, and **frees the editor's active daily bandwidth**.
- **Auto-Generated EOD Report**: Editors never fill a separate EOD sheet—1-click Submit EOD & CSV export compiled from their live task updates.

## Quick Start (Local Demo Mode)
```bash
npm install
npm run dev
```
Open `http://localhost:3000`. Use the top-right **Role Switcher** to test:
- `Akanksha (BM)` → BM Sheet Grid + Bandwidth Balancer + Soft Over-Allocation Warning
- `Pankaj (ED-01)` / `Sushmita (ED-03)` / `Ayush (ED-04)` → Editor Portal + Flag Modal + Auto-EOD
- `Sid (Admin)` → Show Progress, Editor Output MIS, Flag Queue & Audit Trail

## Connecting Live Supabase + Google Sheets (`Apex Internal 2`)
1. Create a free project at [supabase.com](https://supabase.com), open **SQL Editor**, and run `supabase/schema.sql`.
2. Enable **Google** under Supabase Authentication → Providers.
3. Copy `.env.example` to `.env.local` and fill in your Supabase URL/keys and `SHEET_WEBHOOK_SECRET`.
4. Open `Apex Internal 2` in Google Sheets → **Extensions → Apps Script**, paste `scripts/apps-script-sync.gs`, set your deployed URL & secret, add an **On edit** installable trigger for `onSheetEditInstalled`, and deploy as a Web App.
