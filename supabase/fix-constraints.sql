-- ============================================================================
-- Fix tickets constraints (Drop legacy category check, update status/priority checks)
-- Run this in Supabase SQL Editor:
-- Dashboard -> SQL Editor -> New Query -> Paste -> Run
-- ============================================================================

-- 1. Drop the legacy category check constraint so all 7 new categories work
alter table public.tickets drop constraint if exists tickets_category_check;

-- 2. Update status check constraint to support all 6 lifecycle statuses
alter table public.tickets drop constraint if exists tickets_status_check;
alter table public.tickets add constraint tickets_status_check check (status in (
  'Open', 'In Progress', 'Waiting for Customer', 'Waiting for Support',
  'Resolved', 'Closed', 'Awaiting User'
));

-- 3. Update priority check constraint
alter table public.tickets drop constraint if exists tickets_priority_check;
alter table public.tickets add constraint tickets_priority_check check (priority in (
  'Low', 'Normal', 'High', 'Urgent'
));

