-- 게시판 표와 보안 규칙 만들기
-- Supabase 대시보드 > SQL Editor 에 전체를 붙여넣고 Run 을 누르세요.

-- 1. 게시글 표
create table if not exists public.posts (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  author_name text not null default '익명',
  title text not null check (char_length(title) between 1 and 100),
  content text not null check (char_length(content) between 1 and 2000),
  created_at timestamptz not null default now()
);

-- 2. 보안 규칙(RLS) 켜기: 규칙에 맞는 요청만 허용됨
alter table public.posts enable row level security;

-- 3. 접근 권한: 로그인한 사용자만 사용 (로그인 안 한 방문자는 모두 차단)
revoke all on public.posts from anon;
grant select, insert, delete on public.posts to authenticated;

-- 4. 규칙 만들기
drop policy if exists "로그인한 사용자는 글을 읽을 수 있다" on public.posts;
create policy "로그인한 사용자는 글을 읽을 수 있다"
  on public.posts for select
  to authenticated
  using (true);

drop policy if exists "로그인한 사용자는 자기 이름으로 글을 쓸 수 있다" on public.posts;
create policy "로그인한 사용자는 자기 이름으로 글을 쓸 수 있다"
  on public.posts for insert
  to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "내가 쓴 글만 삭제할 수 있다" on public.posts;
create policy "내가 쓴 글만 삭제할 수 있다"
  on public.posts for delete
  to authenticated
  using (user_id = (select auth.uid()));
