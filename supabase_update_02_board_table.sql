-- 업데이트 2: 읽은 수(조회수) 기능 추가 + 예시 글 30개 넣기
-- Supabase 대시보드 > SQL Editor 에 전체를 붙여넣고 Run 을 누르세요.
-- (supabase_setup.sql 과 supabase_update_01_public_read.sql 을 먼저 실행한 뒤에 사용합니다.)

-- 1. 읽은 수 칸 추가
alter table public.posts
  add column if not exists view_count integer not null default 0;

-- 2. 예시 글은 작성자 계정이 없으므로, 작성자 계정(user_id)을 비워 둘 수 있게 변경
--    (비어 있는 글은 화면에서 삭제할 수 없고, SQL로만 지울 수 있습니다.)
alter table public.posts
  alter column user_id drop not null;

-- 3. 읽은 수 올리기 함수
--    로그인하지 않은 방문자는 표를 직접 수정할 수 없으므로,
--    "읽은 수를 1 올리는 일"만 할 수 있는 전용 함수를 열어 둡니다.
create or replace function public.increment_view_count(p_id bigint)
returns integer
language sql
security definer
set search_path = public
as $$
  update public.posts
     set view_count = view_count + 1
   where id = p_id
  returning view_count;
$$;

revoke all on function public.increment_view_count(bigint) from public;
grant execute on function public.increment_view_count(bigint) to anon, authenticated;

-- 4. 예시 글 30개 넣기 (제목이 [예시] 로 시작하는 글이 이미 있으면 넣지 않음)
insert into public.posts (user_id, author_name, title, content, created_at, view_count)
select
  null,
  (array['하늘','바다','나무','구름','햇살','별빛','달무리','새벽'])[1 + (g % 8)],
  '[예시] ' || (array[
    '안녕하세요, 처음 인사드립니다',
    '오늘 점심 뭐 드셨나요?',
    '주말에 가볼 만한 산책 코스 추천',
    '요즘 읽고 있는 책 공유해요',
    '퇴근 후 취미 생활 이야기',
    '커피 맛있게 내리는 방법',
    '재택근무 꿀팁 모음',
    '이번 주 날씨가 정말 좋네요',
    '운동 습관 만들기 도전기',
    '맛집 후기: 골목 안 작은 국수집',
    '초보 텃밭 가꾸기 질문 있어요',
    '새로 산 노트북 사용 후기',
    '영화 추천 부탁드립니다',
    '독서 모임 같이 하실 분',
    '자전거 출퇴근 한 달 후기',
    '요즘 즐겨 듣는 음악 목록',
    '집에서 하는 간단한 스트레칭',
    '여행 가고 싶은 곳 이야기',
    '코딩 공부 시작했어요',
    '반려식물 키우는 법 공유',
    '아침형 인간이 되고 싶어요',
    '저렴하게 장보는 요령',
    '오늘 하루 감사한 일 세 가지',
    '사진 찍는 취미 시작했어요',
    '겨울철 건강 관리 방법',
    '제가 만든 요리 자랑합니다',
    '이번 연말 계획 있으세요?',
    '게시판 이용 안내와 예절',
    '공부 집중 잘 되는 장소 추천',
    '새해 목표 같이 세워 봐요'
  ])[g],
  '테스트용 예시 글입니다. 게시판 화면과 페이지 이동을 확인하기 위해 자동으로 넣은 글이며, 나중에 지워도 됩니다.',
  now() - (g * interval '9 hours'),
  ((g * 37) % 180) + 5
from generate_series(1, 30) as g
where not exists (
  select 1 from public.posts where title like '[예시]%'
);

-- (참고) 예시 글을 모두 지우고 싶을 때는 아래 줄의 앞쪽 -- 를 지우고 실행하세요.
-- delete from public.posts where user_id is null;
