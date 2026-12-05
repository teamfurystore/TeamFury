-- ============================================================================
-- TEAM FURY — Missing tables & columns fix
-- Run in Supabase SQL Editor: Dashboard -> SQL Editor -> New query -> paste -> Run
-- ============================================================================

-- Add missing columns to tickets table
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
alter table public.tickets add column if not exists resolution_message text;
alter table public.tickets add column if not exists resolved_at timestamptz;
alter table public.tickets add column if not exists resolved_by text;

-- ticket_activity_logs
create table if not exists public.ticket_activity_logs (
  id          uuid primary key default gen_random_uuid(),
  ticket_id   uuid not null references public.tickets (id) on delete cascade,
  actor_id    text not null,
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

alter table public.ticket_activity_logs enable row level security;

-- staff_members
create table if not exists public.staff_members (
  id          uuid primary key default gen_random_uuid(),
  user_id     text not null unique,
  name        text not null,
  email       text not null unique,
  department  text not null default 'General Support',
  role        text not null default 'staff' check (role in ('staff', 'manager', 'admin')),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists staff_members_active_idx on public.staff_members (is_active, department);

alter table public.staff_members enable row level security;

-- Additional indexes on tickets
create index if not exists tickets_department_idx      on public.tickets (department);
create index if not exists tickets_assigned_to_idx     on public.tickets (assigned_to);
create index if not exists tickets_priority_idx        on public.tickets (priority);
create index if not exists tickets_email_lower_idx     on public.tickets (lower(user_email));
create index if not exists tickets_ticket_code_idx     on public.tickets (ticket_code);

-- Auto-update trigger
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

