-- Neon Console で先に Data API を有効にしてください（「Use Neon Auth」にチェック）。その後、SQL Editor でこのファイルを実行します。
-- 進捗は (利用者, プロフィール, 問題集, 項目) 単位で JSON のまま保存します。項目は stats / wrongBook / practice / favorites / resume。
create table if not exists public.user_progress (
  user_id    text        not null default (auth.user_id()),
  profile_id text        not null,
  bank_id    text        not null,
  part       text        not null,
  value      jsonb,                       -- null は「削除済み」を表す
  updated_at timestamptz not null default now(),
  primary key (user_id, profile_id, bank_id, part)
);

alter table public.user_progress enable row level security;

-- 自分の行だけ読み書きできる。RLS を外すと全員のデータが見えるので、必ず有効のままにすること。
drop policy if exists "own rows" on public.user_progress;
create policy "own rows" on public.user_progress
  for all to authenticated
  using ((select auth.user_id()) = user_id)
  with check ((select auth.user_id()) = user_id);

-- Data API needs USAGE on the schema as well as table privileges; without it every request returns 403.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.user_progress to authenticated;
