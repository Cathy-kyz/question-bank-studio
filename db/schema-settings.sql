-- 問AI（Gemini）の API キーとモデル名を、ログインしているアカウントに保存して、別のブラウザーでも使えるようにするための追加スキーマ。
-- db/schema.sql を実行したあとに、SQL Editor でこのファイルを実行し、Data API の「Refresh schema cache」を押します。
-- 自分の行だけ読み書きできます（RLS）。キーは平文で保存されるので、他人と共有する Neon プロジェクトには使わないでください。
create table if not exists public.user_settings (
  user_id    text        primary key default (auth.user_id()),
  ai_key     text,
  ai_model   text,
  updated_at timestamptz not null default now()
);
alter table public.user_settings enable row level security;
drop policy if exists "own settings" on public.user_settings;
create policy "own settings" on public.user_settings
  for all to authenticated
  using ((select auth.user_id()) = user_id)
  with check ((select auth.user_id()) = user_id);
grant select, insert, update, delete on public.user_settings to authenticated;
