create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  color text,
  created_at timestamptz not null default now()
);

alter table public.projects enable row level security;

create policy "Users can read their projects"
  on public.projects
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their projects"
  on public.projects
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their projects"
  on public.projects
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their projects"
  on public.projects
  for delete
  using (auth.uid() = user_id);

-- Add project_id to tasks
alter table public.tasks 
add column if not exists project_id uuid references public.projects(id) on delete set null;

-- Add index for performance
create index if not exists tasks_project_id_idx on public.tasks(project_id);

comment on table public.projects is 'User created projects to organize tasks';


