-- 업데이트 3: 관리자(백오피스) 기능
-- Supabase 대시보드 > SQL Editor 에 전체를 붙여넣고 Run 을 누르세요.
-- (먼저 관리자 계정 admin@kongkong.app 이 가입되어 있어야 합니다. 화면에서는 아이디 admin 으로 입력합니다.)
--
-- 보안 방식:
--   회원 정보(auth.users)는 브라우저에서 직접 고칠 수 없습니다.
--   아래의 "관리자 전용 기능(함수)"만 고칠 수 있고, 함수는 실행할 때마다
--   "지금 요청한 사람이 관리자인가?"를 데이터베이스가 직접 확인합니다.

-- 1. 회원을 삭제해도 그 회원이 쓴 글은 남기기 (글의 user_id 만 비움)
alter table public.posts drop constraint if exists posts_user_id_fkey;
alter table public.posts
  add constraint posts_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete set null;

-- 2. 관리자 명단 표 (브라우저에서 직접 읽거나 쓸 수 없음)
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

-- 3. admin@kongkong.app 계정을 관리자로 지정
insert into public.admins (user_id)
select id from auth.users where email = 'admin@kongkong.app'
on conflict do nothing;

-- 4. "관리자인가?" 확인 함수
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- 5. 회원 목록 (관리자만)
create or replace function public.admin_list_users()
returns table (
  user_id uuid,
  user_email text,
  user_nickname text,
  user_created_at timestamptz,
  user_last_sign_in_at timestamptz,
  user_is_admin boolean
)
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then
    raise exception '관리자만 사용할 수 있습니다.' using errcode = '42501';
  end if;

  return query
    select u.id,
           u.email::text,
           coalesce(u.raw_user_meta_data ->> 'nickname', '익명'),
           u.created_at,
           u.last_sign_in_at,
           exists (select 1 from public.admins a where a.user_id = u.id)
      from auth.users u
     order by u.created_at desc;
end;
$$;

-- 6. 회원 수정 (관리자만): 이메일, 닉네임, 비밀번호(비우면 그대로)
create or replace function public.admin_update_user(
  p_id uuid,
  p_email text,
  p_nickname text,
  p_password text default null
)
returns void
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_email text := lower(trim(p_email));
  v_nick text := trim(p_nickname);
  v_old_email text;
begin
  if not public.is_admin() then
    raise exception '관리자만 사용할 수 있습니다.' using errcode = '42501';
  end if;

  select email into v_old_email from auth.users where id = p_id;
  if not found then
    raise exception '회원을 찾을 수 없습니다.';
  end if;

  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception '이메일 형식이 올바르지 않습니다.';
  end if;
  if char_length(v_nick) < 2 or char_length(v_nick) > 20 then
    raise exception '닉네임은 2자 이상 20자 이하로 입력해 주세요.';
  end if;
  if coalesce(p_password, '') <> '' and char_length(p_password) < 6 then
    raise exception '비밀번호는 6자 이상 입력해 주세요.';
  end if;
  if exists (select 1 from auth.users where lower(email) = v_email and id <> p_id) then
    raise exception '이미 사용 중인 이메일입니다.';
  end if;
  if exists (select 1 from public.admins where user_id = p_id)
     and lower(v_old_email) <> v_email then
    raise exception '관리자 계정의 아이디(이메일)는 바꿀 수 없습니다.';
  end if;

  update auth.users
     set email = v_email,
         raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb)
                              || jsonb_build_object('nickname', v_nick),
         encrypted_password = case
           when coalesce(p_password, '') = '' then encrypted_password
           else extensions.crypt(p_password, extensions.gen_salt('bf'))
         end,
         updated_at = now()
   where id = p_id;

  update auth.identities
     set identity_data = coalesce(identity_data, '{}'::jsonb)
                         || jsonb_build_object('email', v_email),
         updated_at = now()
   where user_id = p_id and provider = 'email';

  -- 글에 표시되는 글쓴이 이름도 같이 바꾸기
  update public.posts set author_name = v_nick where user_id = p_id;
end;
$$;

-- 7. 회원 삭제 (관리자만): 글은 남고, 본인 계정과 다른 관리자 계정은 삭제 불가
create or replace function public.admin_delete_user(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then
    raise exception '관리자만 사용할 수 있습니다.' using errcode = '42501';
  end if;
  if p_id = auth.uid() then
    raise exception '본인 계정은 삭제할 수 없습니다.';
  end if;
  if exists (select 1 from public.admins where user_id = p_id) then
    raise exception '관리자 계정은 삭제할 수 없습니다.';
  end if;

  delete from auth.users where id = p_id;
  if not found then
    raise exception '회원을 찾을 수 없습니다.';
  end if;
end;
$$;

-- 8. 실행 권한: 로그인한 사용자만 호출 가능 (함수 안에서 한 번 더 관리자인지 확인함)
revoke all on function public.is_admin() from public, anon;
revoke all on function public.admin_list_users() from public, anon;
revoke all on function public.admin_update_user(uuid, text, text, text) from public, anon;
revoke all on function public.admin_delete_user(uuid) from public, anon;

grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.admin_update_user(uuid, text, text, text) to authenticated;
grant execute on function public.admin_delete_user(uuid) to authenticated;
