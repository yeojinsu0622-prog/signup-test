-- 업데이트 4: 쇼핑몰 (상품, 장바구니, 주문) + 백오피스용 기능 + 예시 상품 12개
-- Supabase 대시보드 > SQL Editor 에 전체를 붙여넣고 Run 을 누르세요.
-- (supabase_update_03_admin.sql 을 먼저 실행한 뒤에 사용합니다. is_admin() 함수가 필요합니다.)
--
-- 보안 방식:
--   * 가격은 항상 데이터베이스에 저장된 값으로 계산합니다. (브라우저에서 조작 불가)
--   * 주문은 "주문 만들기" 전용 기능으로만 만들 수 있고, 재고 확인과 차감이 한 번에 처리됩니다.
--   * 장바구니와 주문은 본인 것만 볼 수 있습니다. 전체 주문은 관리자만 봅니다.

-- =====================================================================
-- 1. 표 만들기
-- =====================================================================

-- 상품
create table if not exists public.products (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 60),
  description text not null default '' check (char_length(description) <= 1000),
  price integer not null check (price >= 0 and price <= 100000000),
  stock integer not null default 0 check (stock >= 0 and stock <= 100000),
  emoji text not null default '🎁' check (char_length(emoji) between 1 and 8),
  image_url text check (image_url is null or image_url ~ '^https://'),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 장바구니 (회원 1명이 같은 상품을 한 줄로 담음)
create table if not exists public.cart_items (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id bigint not null references public.products (id) on delete cascade,
  quantity integer not null check (quantity between 1 and 99),
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

-- 주문 (회원이 탈퇴/삭제되어도 주문 기록은 남김)
create table if not exists public.orders (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  status text not null default 'paid'
    check (status in ('paid', 'preparing', 'shipping', 'delivered', 'cancelled')),
  total_price integer not null check (total_price >= 0),
  recipient text not null,
  phone text not null,
  address text not null,
  memo text not null default '',
  created_at timestamptz not null default now()
);

-- 주문 상품 (상품 이름과 가격을 그 시점 그대로 복사해 둠: 상품을 지워도 기록이 남음)
create table if not exists public.order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders (id) on delete cascade,
  product_id bigint references public.products (id) on delete set null,
  product_name text not null,
  unit_price integer not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0)
);

create index if not exists order_items_order_id_idx on public.order_items (order_id);
create index if not exists orders_user_id_idx on public.orders (user_id);

-- =====================================================================
-- 2. 보안 규칙(RLS)과 접근 권한
-- =====================================================================

alter table public.products enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

revoke all on public.products, public.cart_items, public.orders, public.order_items from anon, authenticated;

-- 상품: 누구나 "판매 중인 상품"을 볼 수 있고, 관리자는 모두 보고 추가/수정/삭제 가능
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

drop policy if exists "누구나 판매 중인 상품을 볼 수 있다" on public.products;
create policy "누구나 판매 중인 상품을 볼 수 있다"
  on public.products for select to anon, authenticated
  using (is_active);

drop policy if exists "관리자는 모든 상품을 볼 수 있다" on public.products;
create policy "관리자는 모든 상품을 볼 수 있다"
  on public.products for select to authenticated
  using (public.is_admin());

drop policy if exists "관리자만 상품을 추가할 수 있다" on public.products;
create policy "관리자만 상품을 추가할 수 있다"
  on public.products for insert to authenticated
  with check (public.is_admin());

drop policy if exists "관리자만 상품을 수정할 수 있다" on public.products;
create policy "관리자만 상품을 수정할 수 있다"
  on public.products for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "관리자만 상품을 삭제할 수 있다" on public.products;
create policy "관리자만 상품을 삭제할 수 있다"
  on public.products for delete to authenticated
  using (public.is_admin());

-- 장바구니: 내 것만 읽고, 수량 변경하고, 삭제 (담기는 아래 add_to_cart 기능으로)
grant select, update, delete on public.cart_items to authenticated;

drop policy if exists "내 장바구니만 볼 수 있다" on public.cart_items;
create policy "내 장바구니만 볼 수 있다"
  on public.cart_items for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "내 장바구니만 수정할 수 있다" on public.cart_items;
create policy "내 장바구니만 수정할 수 있다"
  on public.cart_items for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "내 장바구니만 삭제할 수 있다" on public.cart_items;
create policy "내 장바구니만 삭제할 수 있다"
  on public.cart_items for delete to authenticated
  using (user_id = (select auth.uid()));

-- 주문: 내 주문만 읽기 (주문 만들기는 place_order 기능으로만)
grant select on public.orders, public.order_items to authenticated;

drop policy if exists "내 주문만 볼 수 있다" on public.orders;
create policy "내 주문만 볼 수 있다"
  on public.orders for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "내 주문의 상품만 볼 수 있다" on public.order_items;
create policy "내 주문의 상품만 볼 수 있다"
  on public.order_items for select to authenticated
  using (exists (
    select 1 from public.orders o
     where o.id = order_items.order_id and o.user_id = (select auth.uid())
  ));

-- =====================================================================
-- 3. 장바구니에 담기
-- =====================================================================
create or replace function public.add_to_cart(p_product_id bigint, p_quantity integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_product public.products%rowtype;
  v_current integer := 0;
  v_new integer;
begin
  if v_uid is null then
    raise exception '로그인이 필요합니다.' using errcode = '42501';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 99 then
    raise exception '수량은 1개 이상 99개 이하로 선택해 주세요.';
  end if;

  select * into v_product from public.products where id = p_product_id and is_active;
  if not found then
    raise exception '판매 중인 상품이 아닙니다.';
  end if;
  if v_product.stock < 1 then
    raise exception '품절된 상품입니다.';
  end if;

  select quantity into v_current from public.cart_items
   where user_id = v_uid and product_id = p_product_id;
  v_new := coalesce(v_current, 0) + p_quantity;

  if v_new > least(v_product.stock, 99) then
    raise exception '재고가 부족합니다. 남은 수량은 %개입니다. (장바구니에 이미 %개)',
      v_product.stock, coalesce(v_current, 0);
  end if;

  insert into public.cart_items (user_id, product_id, quantity)
  values (v_uid, p_product_id, v_new)
  on conflict (user_id, product_id) do update set quantity = excluded.quantity;

  return v_new;
end;
$$;

-- =====================================================================
-- 4. 주문하기 (모의 결제: 실제 결제는 일어나지 않음)
-- =====================================================================
create or replace function public.place_order(
  p_recipient text,
  p_phone text,
  p_address text,
  p_memo text default ''
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_recipient text := trim(coalesce(p_recipient, ''));
  v_phone text := trim(coalesce(p_phone, ''));
  v_address text := trim(coalesce(p_address, ''));
  v_memo text := trim(coalesce(p_memo, ''));
  v_total integer := 0;
  v_order_id bigint;
  r record;
begin
  if v_uid is null then
    raise exception '로그인이 필요합니다.' using errcode = '42501';
  end if;
  if char_length(v_recipient) < 2 or char_length(v_recipient) > 20 then
    raise exception '받는 분 이름은 2자 이상 20자 이하로 입력해 주세요.';
  end if;
  if v_phone !~ '^[0-9-]{9,15}$' then
    raise exception '연락처는 숫자와 - 만 사용해 9~15자로 입력해 주세요.';
  end if;
  if char_length(v_address) < 5 or char_length(v_address) > 200 then
    raise exception '주소는 5자 이상 200자 이하로 입력해 주세요.';
  end if;
  if char_length(v_memo) > 100 then
    raise exception '배송 메모는 100자 이하로 입력해 주세요.';
  end if;
  if not exists (select 1 from public.cart_items where user_id = v_uid) then
    raise exception '장바구니가 비어 있습니다.';
  end if;

  -- 상품 줄을 잠가서(동시에 주문해도) 재고보다 많이 팔리지 않게 함
  for r in
    select c.product_id, c.quantity, p.name, p.price, p.stock, p.is_active
      from public.cart_items c
      join public.products p on p.id = c.product_id
     where c.user_id = v_uid
     order by p.id
       for update of p
  loop
    if not r.is_active then
      raise exception '판매가 중지된 상품이 있습니다: %', r.name;
    end if;
    if r.stock < r.quantity then
      raise exception '재고가 부족합니다: % (남은 수량 %개)', r.name, r.stock;
    end if;
    v_total := v_total + r.price * r.quantity;
  end loop;

  insert into public.orders (user_id, status, total_price, recipient, phone, address, memo)
  values (v_uid, 'paid', v_total, v_recipient, v_phone, v_address, v_memo)
  returning id into v_order_id;

  insert into public.order_items (order_id, product_id, product_name, unit_price, quantity)
  select v_order_id, p.id, p.name, p.price, c.quantity
    from public.cart_items c
    join public.products p on p.id = c.product_id
   where c.user_id = v_uid;

  update public.products p
     set stock = p.stock - c.quantity
    from public.cart_items c
   where c.product_id = p.id and c.user_id = v_uid;

  delete from public.cart_items where user_id = v_uid;

  return v_order_id;
end;
$$;

-- =====================================================================
-- 5. 백오피스(관리자) 전용: 주문 목록, 주문 상태 변경
-- =====================================================================
create or replace function public.admin_list_orders(p_status text default null)
returns table (
  order_id bigint,
  order_status text,
  order_total integer,
  order_created_at timestamptz,
  order_recipient text,
  order_phone text,
  order_address text,
  order_memo text,
  order_user_email text,
  order_items jsonb
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception '관리자만 사용할 수 있습니다.' using errcode = '42501';
  end if;

  return query
    select o.id,
           o.status,
           o.total_price,
           o.created_at,
           o.recipient,
           o.phone,
           o.address,
           o.memo,
           coalesce(u.email::text, '(탈퇴한 회원)'),
           coalesce((
             select jsonb_agg(
                      jsonb_build_object('name', i.product_name,
                                         'price', i.unit_price,
                                         'quantity', i.quantity)
                      order by i.id)
               from public.order_items i
              where i.order_id = o.id
           ), '[]'::jsonb)
      from public.orders o
      left join auth.users u on u.id = o.user_id
     where p_status is null or p_status = '' or o.status = p_status
     order by o.created_at desc, o.id desc
     limit 300;
end;
$$;

create or replace function public.admin_set_order_status(p_id bigint, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old text;
begin
  if not public.is_admin() then
    raise exception '관리자만 사용할 수 있습니다.' using errcode = '42501';
  end if;
  if p_status not in ('paid', 'preparing', 'shipping', 'delivered', 'cancelled') then
    raise exception '올바르지 않은 주문 상태입니다.';
  end if;

  select status into v_old from public.orders where id = p_id for update;
  if not found then
    raise exception '주문을 찾을 수 없습니다.';
  end if;
  if v_old = 'cancelled' then
    raise exception '이미 취소된 주문은 상태를 바꿀 수 없습니다.';
  end if;
  if v_old = p_status then
    return;
  end if;

  -- 취소하면 재고를 되돌림
  if p_status = 'cancelled' then
    update public.products p
       set stock = p.stock + i.quantity
      from public.order_items i
     where i.order_id = p_id and i.product_id = p.id;
  end if;

  update public.orders set status = p_status where id = p_id;
end;
$$;

-- =====================================================================
-- 6. 실행 권한: 로그인한 사용자만 호출 (함수 안에서 한 번 더 확인함)
-- =====================================================================
revoke all on function public.add_to_cart(bigint, integer) from public, anon;
revoke all on function public.place_order(text, text, text, text) from public, anon;
revoke all on function public.admin_list_orders(text) from public, anon;
revoke all on function public.admin_set_order_status(bigint, text) from public, anon;

grant execute on function public.add_to_cart(bigint, integer) to authenticated;
grant execute on function public.place_order(text, text, text, text) to authenticated;
grant execute on function public.admin_list_orders(text) to authenticated;
grant execute on function public.admin_set_order_status(bigint, text) to authenticated;

-- =====================================================================
-- 7. 예시 상품 12개 (상품이 하나도 없을 때만 넣음)
-- =====================================================================
insert into public.products (name, description, price, stock, emoji)
select v.name, v.description, v.price, v.stock, v.emoji
from (values
  ('새콩 사과 3개입',   '아삭아삭 달콤한 아침 사과예요. 한 입 베어 물면 기분이 좋아져요.',            3900, 40, '🍎'),
  ('콩콩 쿠키 세트',    '바삭한 쿠키 12개가 예쁜 상자에 쏙. 선물하기 딱 좋아요.',                     5500, 25, '🍪'),
  ('말랑 곰인형',       '안으면 푹신푹신, 말랑말랑한 곰인형이에요. 높이 30cm.',                      18000, 8,  '🧸'),
  ('딸기 우유 6팩',     '진한 딸기 향이 가득한 우유 6팩 묶음이에요.',                                 7200, 30, '🍓'),
  ('리본 머리끈 3종',   '파스텔 색 리본 머리끈 3개 세트. 머리 묶는 시간이 즐거워져요.',                 4500, 50, '🎀'),
  ('콩콩 다이어리',     '하루 한 줄 기록하기 좋은 작은 다이어리예요. 192쪽.',                          8900, 20, '📒'),
  ('포근 머그컵',       '따뜻한 차를 담으면 마음까지 포근해지는 도자기 머그컵.',                       9800, 15, '☕'),
  ('미니 튤립 화분',    '책상 위에 놓기 좋은 작은 튤립 화분이에요. 물은 일주일에 두 번!',               12000, 6,  '🌷'),
  ('구름 양말 5켤레',   '구름처럼 보들보들한 양말 5켤레 묶음. 겨울에도 따뜻해요.',                     6500, 60, '🧦'),
  ('아카시아 꿀 한 병', '향긋하고 깔끔한 아카시아 꿀 300g. 요즘 인기가 많아 잠시 품절이에요.',          15000, 0,  '🍯'),
  ('고양이 마우스패드', '졸고 있는 고양이가 그려진 귀여운 마우스패드예요.',                            7700, 35, '🐱'),
  ('파스텔 에코백',     '가볍고 튼튼한 파스텔 색 에코백. 책 두세 권도 거뜬해요.',                      11000, 18, '🎒')
) as v(name, description, price, stock, emoji)
where not exists (select 1 from public.products);
