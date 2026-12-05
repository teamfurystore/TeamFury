-- ============================================================================
-- TEAM FURY — COMPLETE CUSTOMER SUPPORT & TICKET SYSTEM SCHEMA
-- Supabase schema (PostgreSQL + Storage)
--
-- Run this in your Supabase SQL editor:
-- (Dashboard -> SQL Editor -> New query -> paste -> Run).
-- Safe and idempotent to run on new or existing installations.
-- ============================================================================

create extension if not exists pgcrypto;

-- Human-readable ticket IDs: TF-10001, TF-10002, ...
create sequence if not exists public.ticket_code_seq start with 10001;

-- ----------------------------------------------------------------------------
-- tickets
-- ----------------------------------------------------------------------------
create table if not exists public.tickets (
  id                  uuid primary key default gen_random_uuid(),
  ticket_code         text not null unique
                        default ('TF-' || nextval('public.ticket_code_seq')::text),
  user_id             text not null,                 -- Clerk user id
  user_email          text not null,
  user_name           text,
  category            text not null,
  subcategory         text,
  department          text not null default 'General Support',
  assigned_to         text,                          -- Clerk user id / Staff ID
  assigned_to_name    text,
  assigned_to_email   text,
  subject             text not null,
  description         text not null,

  -- Dynamic fields per category
  order_id            text,                          -- Order / Transaction ID
  product_name        text,                          -- Account / Product Name
  payment_reference   text,                          -- Payment Reference / UTR
  riot_id             text,                          -- Riot ID (e.g. Player#TAG)
  region              text,                          -- Server / Region
  vp_package          text,                          -- VP Package (e.g. 1050 VP, 5350 VP)
  trade_reference     text,                          -- Trade Reference
  account_reference   text,                          -- Account ID / Reference
  refund_reason       text,                          -- Stated Reason for Refund
  item_name           text,                          -- Legacy support
  ban_reason          text,                          -- Legacy support
  appeal_statement    text,                          -- Legacy support

  status              text not null default 'Open' check (status in (
                        'Open', 'In Progress', 'Waiting for Customer', 'Waiting for Support',
                        'Resolved', 'Closed', 'Awaiting User'
                      )),
  priority            text not null default 'Normal' check (priority in (
                        'Low', 'Normal', 'High', 'Urgent'
                      )),
  resolution_message  text,
  resolved_at         timestamptz,
  resolved_by         text,                          -- Clerk user id of staff who resolved
  first_responded_at  timestamptz,                   -- Timestamp of first admin response
  closed_at           timestamptz,
  closed_by           text,
  reopened_at         timestamptz,
  reopened_by         text,
  last_message_at     timestamptz not null default now(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- Existing table alter statements (safe for existing setups)
alter table public.tickets add column if not exists subcategory text;
alter table public.tickets add column if not exists department text not null default 'General Support';
alter table public.tickets add column if not exists assigned_to text;
alter table public.tickets add column if not exists assigned_to_name text;
alter table public.tickets add column if not exists assigned_to_email text;
alter table public.tickets add column if not exists product_name text;
alter table public.tickets add column if not exists payment_reference text;
alter table public.tickets add column if not exists riot_id text;
alter table public.tickets add column if not exists region text;
alter table public.tickets add column if not exists vp_package text;
alter table public.tickets add column if not exists trade_reference text;
alter table public.tickets add column if not exists account_reference text;
alter table public.tickets add column if not exists refund_reason text;
alter table public.tickets add column if not exists first_responded_at timestamptz;
alter table public.tickets add column if not exists closed_at timestamptz;
alter table public.tickets add column if not exists closed_by text;
alter table public.tickets add column if not exists reopened_at timestamptz;
alter table public.tickets add column if not exists reopened_by text;

-- Indexes for performance
create index if not exists tickets_user_id_idx         on public.tickets (user_id, updated_at desc);
create index if not exists tickets_status_idx          on public.tickets (status);
create index if not exists tickets_category_idx        on public.tickets (category);
create index if not exists tickets_department_idx      on public.tickets (department);
create index if not exists tickets_assigned_to_idx     on public.tickets (assigned_to);
create index if not exists tickets_priority_idx        on public.tickets (priority);
create index if not exists tickets_created_at_idx      on public.tickets (created_at desc);
create index if not exists tickets_last_message_idx    on public.tickets (last_message_at desc);
create index if not exists tickets_email_lower_idx     on public.tickets (lower(user_email));
create index if not exists tickets_ticket_code_idx     on public.tickets (ticket_code);

-- ----------------------------------------------------------------------------
-- ticket_messages
-- ----------------------------------------------------------------------------
create table if not exists public.ticket_messages (
  id            uuid primary key default gen_random_uuid(),
  ticket_id     uuid not null references public.tickets (id) on delete cascade,
  author_id     text not null,                      -- Clerk user id
  author_role   text not null check (author_role in ('user', 'admin')),
  author_name   text,
  body          text not null,
  is_internal   boolean not null default false,     -- admin-only notes
  attachments   jsonb not null default '[]'::jsonb,
  created_at    timestamptz not null default now()
);

create index if not exists ticket_messages_ticket_idx
  on public.ticket_messages (ticket_id, created_at asc);
create index if not exists ticket_messages_internal_idx
  on public.ticket_messages (ticket_id, is_internal);

-- ----------------------------------------------------------------------------
-- ticket_activity_logs (Audit Trail for changes)
-- ----------------------------------------------------------------------------
create table if not exists public.ticket_activity_logs (
  id          uuid primary key default gen_random_uuid(),
  ticket_id   uuid not null references public.tickets (id) on delete cascade,
  actor_id    text not null,                        -- Clerk user ID or 'system'
  actor_name  text,
  actor_role  text not null check (actor_role in ('customer', 'staff', 'system')),
  action      text not null check (action in (
                'created', 'status_change', 'priority_change', 'department_transfer',
                'assigned', 'unassigned', 'internal_note', 'resolved', 'closed', 'reopened'
              )),
  old_value   text,
  new_value   text,
  notes       text,
  created_at  timestamptz not null default now()
);

create index if not exists ticket_activity_logs_ticket_idx
  on public.ticket_activity_logs (ticket_id, created_at desc);

-- ----------------------------------------------------------------------------
-- staff_members (Directory for assignment)
-- ----------------------------------------------------------------------------
create table if not exists public.staff_members (
  id          uuid primary key default gen_random_uuid(),
  user_id     text not null unique,                 -- Clerk user ID
  name        text not null,
  email       text not null unique,
  department  text not null default 'General Support',
  role        text not null default 'staff' check (role in ('staff', 'manager', 'admin')),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists staff_members_active_idx on public.staff_members (is_active, department);

-- ----------------------------------------------------------------------------
-- admin_notifications
-- ----------------------------------------------------------------------------
create table if not exists public.admin_notifications (
  id          uuid primary key default gen_random_uuid(),
  ticket_id   uuid references public.tickets (id) on delete cascade,
  type        text not null default 'new_ticket'
                check (type in ('new_ticket', 'user_reply', 'user_reopen', 'urgent_ticket')),
  title       text not null,
  body        text,
  is_read     boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists admin_notifications_unread_idx
  on public.admin_notifications (is_read, created_at desc);
create index if not exists admin_notifications_created_idx
  on public.admin_notifications (created_at desc);

-- ----------------------------------------------------------------------------
-- user_notifications
-- ----------------------------------------------------------------------------
create table if not exists public.user_notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     text not null,                        -- Clerk user id
  ticket_id   uuid references public.tickets (id) on delete cascade,
  type        text not null default 'admin_reply'
                check (type in ('ticket_created', 'admin_reply', 'info_requested', 'ticket_resolved', 'ticket_closed', 'status_changed')),
  title       text not null,
  body        text,
  is_read     boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists user_notifications_user_idx
  on public.user_notifications (user_id, created_at desc);
create index if not exists user_notifications_unread_idx
  on public.user_notifications (user_id, is_read, created_at desc);

-- ----------------------------------------------------------------------------
-- email_outbox (Transactional queue)
-- ----------------------------------------------------------------------------
create table if not exists public.email_outbox (
  id          uuid primary key default gen_random_uuid(),
  "to"        text not null,
  subject     text not null,
  html        text not null,
  sent        boolean not null default false,
  sent_at     timestamptz,
  error       text,
  created_at  timestamptz not null default now()
);

create index if not exists email_outbox_created_idx
  on public.email_outbox (created_at desc);
create index if not exists email_outbox_sent_idx
  on public.email_outbox (sent, created_at);

-- ----------------------------------------------------------------------------
-- Trigger for automatic updated_at timestamp
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'tickets_set_updated_at') then
    create trigger tickets_set_updated_at
      before update on public.tickets
      for each row execute function public.set_updated_at();
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- Secure Storage bucket for attachments (if not existing)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ticket-attachments',
  'ticket-attachments',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- Row Level Security (RLS)
-- Server accesses through SUPABASE_SECRET_KEY / Service Role key.
-- Direct anon and authenticated access is denied.
-- ----------------------------------------------------------------------------
alter table public.tickets              enable row level security;
alter table public.ticket_messages      enable row level security;
alter table public.ticket_activity_logs enable row level security;
alter table public.staff_members        enable row level security;
alter table public.admin_notifications  enable row level security;
alter table public.user_notifications   enable row level security;
alter table public.email_outbox         enable row level security;
