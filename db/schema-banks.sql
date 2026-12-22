-- 問題集そのものを Neon に保存し、招待コードで友人と共有するための追加スキーマ。
-- db/schema.sql を実行したあとに、SQL Editor でこのファイルを実行します。
-- user_banks   : 自分がアップロードした問題集（取り込み用の元 JSON）。自分の行だけ読み書きできます。
-- bank_invites : 主題（トピック）単位の招待コード。コードを知っている人だけが redeem_invite() で、その主題の問題集をまとめて受け取れます。取り消し可。
create table if not exists public.user_banks (
  user_id    text        not null default (auth.user_id()),
  bank_key   text        not null,
  name       text        not null,
  type       text,
  topic      text        not null default 'general',   -- 主題 ID（例：jtest、jlpt-n2、custom:Office Talk）
  data       jsonb       not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, bank_key)
);
alter table public.user_banks enable row level security;
drop policy if exists "own banks" on public.user_banks;
create policy "own banks" on public.user_banks
  for all to authenticated
  using ((select auth.user_id()) = user_id)
  with check ((select auth.user_id()) = user_id);

create table if not exists public.bank_invites (
  code       text        primary key default substr(replace(gen_random_uuid()::text, '-', ''), 1, 16),
  owner_id   text        not null default (auth.user_id()),
  topic      text        not null,
  revoked    boolean     not null default false,
  created_at timestamptz not null default now()
);
alter table public.bank_invites enable row level security;
drop policy if exists "own invites" on public.bank_invites;
create policy "own invites" on public.bank_invites
  for all to authenticated
  using ((select auth.user_id()) = owner_id)
  with check ((select auth.user_id()) = owner_id);

-- コードを知っている（ログイン済みの）人にだけ、発行者のその主題の問題集をすべて返す。テーブルを直接読ませない。
create or replace function public.redeem_invite(p_code text)
returns table (bank_key text, name text, type text, topic text, data jsonb)
language sql security definer set search_path = public as $$
  select b.bank_key, b.name, b.type, b.topic, b.data
  from public.bank_invites i
  join public.user_banks b on b.user_id = i.owner_id and b.topic = i.topic
  where i.code = p_code and not i.revoked
$$;
revoke all on function public.redeem_invite(text) from public;
grant execute on function public.redeem_invite(text) to authenticated;

grant select, insert, update, delete on public.user_banks to authenticated;
grant select, insert, update, delete on public.bank_invites to authenticated;
