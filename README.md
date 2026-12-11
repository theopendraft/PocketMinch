# PocketMinch

In-house video production & task management workspace (Web + Installable Mobile PWA) with live zero-Apps-Script Google Sheets sync, weighted daily bandwidth (`0.5 / 0.5 / 1.0`), unified Editor/BM Kanban, and auto-compiled EOD reports.

- **Live App:** https://pocketiminch.vercel.app/
- **Full Technical Handover & Documentation:** [docs/TECHNICAL_DOCUMENTATION.md](./docs/TECHNICAL_DOCUMENTATION.md)

## Quick Highlights
- **Zero-Apps-Script Google Sheets Sync:** Share any new monthly/brand sheet with the PocketMinch Service Account email, paste the URL, and auto-stamp the 19-column template with live Task-ID-matched Green/Red write-back.
- **Weighted Bandwidth & Shift Stack:** Edit Only (`0.5`), QC Only (`0.5`), QC + Edit (`1.0`), Revision (`0.5`). Completed output resets to `0` on shift end / new day while unfinished tasks stay in the pending stack.
- **Role-Isolated Workspaces:** Tailored views for **Video Editors / Jr. Editors**, **Brand Managers**, and **Admins**.
- **Installable Mobile App (PWA):** Full-screen iOS & Android Home Screen app with thumb-friendly mobile Episode Cards and offline shell support.

## Tech Stack
`Next.js 15 (App Router)` · `React 19` · `TypeScript` · `Tailwind CSS v4` · `Supabase (Postgres + Google OAuth)` · `Google Sheets API v4` · `Vercel`

## Quick Start

```bash
git clone https://github.com/theopendraft/PocketMinch.git
cd PocketMinch
npm install
npm run dev
```

Create `.env.local` (and add the same variables in Vercel):

```env
NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
GOOGLE_SERVICE_ACCOUNT_EMAIL=<service-account>@<project>.iam.gserviceaccount.com
GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
NEXT_PUBLIC_GOOGLE_SHARE_EMAIL=<service-account>@<project>.iam.gserviceaccount.com
SHEET_WEBHOOK_SECRET=<optional-random-secret>
```

For the complete architecture, data schemas, business rules, first-time cloud setup, security model, and troubleshooting guide, see **[docs/TECHNICAL_DOCUMENTATION.md](./docs/TECHNICAL_DOCUMENTATION.md)**.

---
*Made with 💙 by Pankaj Yadav.*
