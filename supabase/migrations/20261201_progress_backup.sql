-- Cópia do progresso na nuvem: uma linha por pessoa, visível só para ela.
-- Rodar uma vez no SQL Editor do projeto. Depois, em Authentication:
--   1. Email: ligado, com o código {{ .Token }} no modelo "Magic Link".
--   2. Criar o usuário do dono em Users; e desligar "Allow new users to sign up".

create table if not exists public.progress_backups (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  -- Um progresso real tem poucos MB; o limite evita abuso.
  constraint progress_backups_size check (octet_length(data::text) < 20000000)
);

alter table public.progress_backups enable row level security;

create or replace function public.touch_progress_backup() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists progress_backups_touch on public.progress_backups;
create trigger progress_backups_touch before insert or update on public.progress_backups
  for each row execute function public.touch_progress_backup();

drop policy if exists "owner reads" on public.progress_backups;
create policy "owner reads" on public.progress_backups for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "owner inserts" on public.progress_backups;
create policy "owner inserts" on public.progress_backups for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "owner updates" on public.progress_backups;
create policy "owner updates" on public.progress_backups for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.progress_backups from anon, authenticated;
grant select, insert, update on public.progress_backups to authenticated;
