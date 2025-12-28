-- Add task completion metadata.
-- We model completion with a simple status + completed_at timestamp.

alter table if exists public.tasks
  add column if not exists status text not null default 'open' check (status in ('open', 'completed')),
  add column if not exists completed_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

comment on column public.tasks.status is 'open | completed';
comment on column public.tasks.completed_at is 'Timestamp when task was completed (null when open)';
comment on column public.tasks.updated_at is 'Last updated timestamp';



