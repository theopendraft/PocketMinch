-- ============================================================================
-- Apex Task Hub — Supabase PostgreSQL Schema
-- Maps directly to "Apex Internal 2" (Brand -> Show Tabs -> Episodes Cols A-S)
-- ============================================================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. USERS (Editors, Brand Managers, Admins)
-- Linked to Supabase Auth (Google Sign-In) with normalized short Editor IDs
create table if not exists public.users (
  id uuid primary key default uuid_generate_v4(),
  auth_uid uuid unique,
  email text unique not null,
  name text not null,
  editor_id text unique not null, -- e.g. 'ED-01', 'PANKAJ', 'JOY' (case-normalized)
  role text not null check (role in ('editor', 'bm', 'admin')),
  daily_capacity numeric(4,1) not null default 4.0, -- Weighted slots/day (1st Edit = 1.0, Rev = 0.5)
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. BRANDS (Google Spreadsheets, e.g., Pocket / Apex Internal 2)
create table if not exists public.brands (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  google_sheet_id text,
  google_sheet_name text,
  apps_script_url text,
  column_mapping jsonb not null default '{
    "ep_no": "A",
    "task_id": "B",
    "remarks": "C",
    "raw_video_url": "D",
    "script_url": "E",
    "initial_qc_by": "F",
    "initial_qc_status": "G",
    "edit1_editor": "H",
    "edit1_status": "I",
    "edit1_link": "J",
    "qc1_by": "K",
    "rev1_editor": "L",
    "rev1_link": "M",
    "rev2_input_link": "N",
    "qc2_by": "O",
    "rev2_editor": "P",
    "rev2_link": "Q",
    "upload_status": "R",
    "uploaded_by": "S"
  }'::jsonb,
  created_at timestamptz not null default now()
);

-- 3. SHOWS (Tabs inside a Brand Spreadsheet, e.g., Pheonix System, Godseed)
create table if not exists public.shows (
  id uuid primary key default uuid_generate_v4(),
  brand_id uuid not null references public.brands(id) on delete cascade,
  tab_name text not null,
  target_episodes integer not null default 0,
  target_date date,
  created_at timestamptz not null default now(),
  unique(brand_id, tab_name)
);

-- 4. EPISODES (Rows inside a Show Tab — exact 19-column A-S mapping)
create table if not exists public.episodes (
  id uuid primary key default uuid_generate_v4(),
  show_id uuid not null references public.shows(id) on delete cascade,
  sheet_row_number integer not null,

  -- Cols A-E: Core & Assets
  ep_no text not null,
  task_id text not null,
  remarks text not null default 'UNASSIGNED', -- COMPLETED, IN_PROGRESS, FLAGGED, UNASSIGNED
  raw_video_url text,
  script_url text,

  -- Cols F-J: Stage 1 (Initial QC & 1st Edit) -> Weight 1.0
  initial_qc_by text,
  initial_qc_status text default 'Pending',
  edit1_editor_id uuid references public.users(id),
  edit1_status text not null default 'UNASSIGNED'
    check (edit1_status in ('UNASSIGNED', 'ASSIGNED', 'IN_PROGRESS', 'PAUSED', 'FLAG', 'DONE')),
  edit1_link text,
  edit1_link_color text default 'NONE' check (edit1_link_color in ('NONE', 'RED', 'GREEN')),
  edit1_flag_reason text,

  -- Cols K-M: Stage 2 (1st Final QC & Revision 1) -> Weight 0.5
  qc1_by text,
  rev1_editor_id uuid references public.users(id),
  rev1_status text not null default 'NONE'
    check (rev1_status in ('NONE', 'ASSIGNED', 'IN_PROGRESS', 'PAUSED', 'FLAG', 'DONE')),
  rev1_link text,
  rev1_link_color text default 'NONE' check (rev1_link_color in ('NONE', 'RED', 'GREEN')),
  rev1_flag_reason text,

  -- Cols N-Q: Stage 3 (2nd Final QC & Revision 2) -> Weight 0.5
  rev2_input_link text,
  qc2_by text,
  rev2_editor_id uuid references public.users(id),
  rev2_status text not null default 'NONE'
    check (rev2_status in ('NONE', 'ASSIGNED', 'IN_PROGRESS', 'PAUSED', 'FLAG', 'DONE')),
  rev2_link text,
  rev2_link_color text default 'NONE' check (rev2_link_color in ('NONE', 'RED', 'GREEN')),

  -- Cols R-S: Stage 4 (Final Upload)
  upload_status text not null default 'PENDING' check (upload_status in ('PENDING', 'YES')),
  uploaded_by_id uuid references public.users(id),

  -- Sync & Timestamps
  assigned_at timestamptz,
  completed_at timestamptz,
  last_synced_at timestamptz,
  sync_source text default 'app' check (sync_source in ('app', 'sheet')),
  updated_at timestamptz not null default now(),

  unique(show_id, task_id)
);

-- 5. TASK EVENTS (Full Audit Trail & Reallocation History)
create table if not exists public.task_events (
  id uuid primary key default uuid_generate_v4(),
  episode_id uuid not null references public.episodes(id) on delete cascade,
  actor_id uuid references public.users(id),
  stage text not null check (stage in ('edit1', 'rev1', 'rev2', 'upload', 'sync')),
  event_type text not null check (event_type in ('assigned', 'reallocated', 'status_changed', 'flagged', 'link_submitted', 'uploaded', 'sheet_sync')),
  from_value text,
  to_value text,
  note text,
  created_at timestamptz not null default now()
);

-- 6. NOTIFICATIONS (Realtime Bell + Browser Push)
create table if not exists public.notifications (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.users(id) on delete cascade,
  episode_id uuid references public.episodes(id) on delete set null,
  type text not null check (type in ('assigned', 'reallocated', 'flagged', 'bandwidth_warning', 'eod')),
  title text not null,
  message text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 7. EOD LOGS (Auto-compiled daily editor work updates)
create table if not exists public.eod_logs (
  id uuid primary key default uuid_generate_v4(),
  editor_id uuid not null references public.users(id) on delete cascade,
  log_date date not null default current_date,
  edit1_completed integer not null default 0,
  rev_completed integer not null default 0,
  flagged_count integer not null default 0,
  weighted_points numeric(5,1) not null default 0,
  items jsonb not null default '[]'::jsonb,
  notes text,
  submitted_at timestamptz not null default now(),
  unique(editor_id, log_date)
);

-- Helpful Indexes
create index if not exists idx_episodes_show on public.episodes(show_id);
create index if not exists idx_episodes_edit1_editor on public.episodes(edit1_editor_id);
create index if not exists idx_episodes_rev1_editor on public.episodes(rev1_editor_id);
create index if not exists idx_notifications_user_unread on public.notifications(user_id, read);

-- Enable Supabase Realtime on episodes and notifications
alter publication supabase_realtime add table public.episodes;
alter publication supabase_realtime add table public.notifications;
