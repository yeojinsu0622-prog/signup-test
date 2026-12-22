-- 업데이트 1: 로그인하지 않아도 게시글을 읽을 수 있게 변경
-- (글쓰기와 삭제는 계속 로그인한 사용자만 가능합니다.)
-- Supabase 대시보드 > SQL Editor 에 전체를 붙여넣고 Run 을 누르세요.

-- 읽기 권한만 비로그인 방문자(anon)에게 열기
grant select on public.posts to anon;

drop policy if exists "누구나 글을 읽을 수 있다" on public.posts;
create policy "누구나 글을 읽을 수 있다"
  on public.posts for select
  to anon
  using (true);
