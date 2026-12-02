-- Phase 0: baseline. Real tables arrive in Phase 1 (sites, environments, tasks, runs, …).
--
-- Vault holds credential secrets (Phase 2). It ships with the local stack; this makes the
-- dependency explicit so the cloud project created from these migrations has it too.
create extension if not exists supabase_vault with schema vault;

-- Robinson's own app schema version marker, handy for sanity checks from the worker/UI.
create table if not exists public.robinson_meta (
  key text primary key,
  value text not null
);

alter table public.robinson_meta enable row level security;

-- Readable by signed-in users; written only by migrations / service role.
create policy "robinson_meta readable by authenticated users"
  on public.robinson_meta for select
  to authenticated
  using (true);

insert into public.robinson_meta (key, value)
values ('schema_phase', '0')
on conflict (key) do update set value = excluded.value;
