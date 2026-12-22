# 회원가입 테스트 (GitHub Pages + Supabase)

## 개요

| 항목 | 내용 |
|---|---|
| 목적 | Supabase 회원가입 기능을 GitHub Pages에 올려 테스트 |
| 사용 기술 | 순수 HTML, CSS, JavaScript (외부 라이브러리 없음) |
| 가입 방식 | Supabase Auth REST API (`/auth/v1/signup`) 를 `fetch`로 호출 |

## 파일 구성

| 파일 | 설명 |
|---|---|
| `index.html` | 회원가입 화면 |
| `css/style.css` | 스타일 |
| `js/config.js` | Supabase 주소와 공개용(anon) 키 |
| `js/signup.js` | 입력 검사와 가입 요청 |

## 커뮤니티 게시판 (로그인 후 사용)

| 파일 | 설명 |
|---|---|
| `index.html`, `js/board.js` | **첫 페이지.** 글 목록 표(글쓴날짜, 제목, 글쓴이, 읽은수), 10개씩 페이지 이동 |
| `write.html`, `js/write.js` | 글쓰기 (로그인 필요, 안 했으면 로그인 페이지로 이동) |
| `signup.html`, `js/signup.js` | 회원가입 |
| `login.html`, `js/login.js` | 로그인 |
| `post.html`, `js/post.js` | 글 보기, 내 글 삭제 |
| `js/auth.js` | 로그인 상태 관리와 데이터 요청 (공통) |
| `css/style.css`, `css/board.css` | 공통 스타일(색상 변수 포함), 게시판 스타일 (귀여운 파스텔 디자인) |
| `images/logo.svg` | 상단 로고. 누르면 첫 페이지(게시판 목록)로 이동 |
| `supabase_setup.sql` | 게시글 표와 보안 규칙(RLS) 만들기 |
| `supabase_update_01_public_read.sql` | 로그인 없이 글 읽기 허용 (setup 다음에 실행) |
| `supabase_update_02_board_table.sql` | 읽은수 기능 추가, 예시 글 30개 넣기 (update_01 다음에 실행) |

### 처음 한 번 설정

1. Supabase 대시보드 > SQL Editor 에 `supabase_setup.sql` 전체를 붙여넣고 Run 을 누릅니다.
2. Authentication > Sign In / Providers > Email 에서 `Confirm email` 을 끕니다. (테스트용)

### 보안 규칙

- 글 읽기는 누구나 가능합니다. 글쓰기는 로그인한 사용자만 가능합니다.
- 삭제는 내가 쓴 글만 가능합니다.

## 쇼핑몰 (콩콩이 쇼핑몰)

| 파일 | 설명 |
|---|---|
| `shop.html`, `js/shop.js` | 상품 목록 (8개씩 페이지 이동, 바로 장바구니 담기) |
| `product.html`, `js/product.js` | 상품 상세, 수량 선택, 장바구니 담기, 바로 구매 |
| `cart.html`, `js/cart.js` | 장바구니 (수량 변경, 삭제, 합계) |
| `checkout.html`, `js/checkout.js` | 주문서 (배송 정보 입력, 모의 결제) |
| `orders.html`, `js/orders.js` | 내 주문내역 |
| `js/site.js` | 상단 메뉴 표시, 장바구니 개수, 가격 표시 등 공통 기능 |
| `css/shop.css` | 쇼핑몰 스타일 |
| `supabase_update_04_shop.sql` | 상품/장바구니/주문 표, 보안 규칙, 주문 기능, 예시 상품 12개 (update_03 다음에 실행) |

- 결제는 **모의 결제**입니다. 실제 결제가 일어나지 않고 카드 정보도 받지 않습니다.
- 가격과 재고는 항상 데이터베이스에서 확인합니다. 주문하면 재고가 차감되고, 관리자가 취소하면 재고가 돌아옵니다.
- 장바구니와 주문은 본인 것만 볼 수 있습니다.

## 백오피스(관리자)

| 파일 | 설명 |
|---|---|
| `admin.html`, `js/admin.js`, `css/admin.css` | 관리자 로그인, 회원 목록/추가/수정/삭제 |
| `supabase_update_03_admin.sql` | 관리자 표와 관리자 전용 기능(함수) 만들기 (update_02 다음에 실행) |

- 관리자 화면은 **회원 관리 / 상품 관리 / 주문 관리** 세 개의 탭으로 되어 있습니다. (`js/admin.js` 회원, `js/admin-shop.js` 상품·주문)
- 상품 관리: 목록, 추가, 수정(이름·가격·재고·이모지·이미지 주소·설명), 판매 중지/재개, 삭제
- 주문 관리: 상태별 보기, 주문 상세(주문자·받는 분·주소·상품), 상태 변경(결제완료 → 배송준비 → 배송중 → 배송완료 / 취소). 취소하면 재고가 돌아옵니다.
- 모든 페이지 우측 상단의 **Admin** 버튼으로 들어갑니다.
- 기본 관리자: 아이디 `admin` / 비밀번호 `admin1234` (내부적으로는 `admin@kongkong.app`). **공개 주소에서는 반드시 비밀번호를 바꾸세요.** (회원 목록에서 관리자 줄의 '수정'으로 변경)
- 회원 정보는 브라우저에서 직접 고칠 수 없고, 관리자만 실행할 수 있는 데이터베이스 함수로만 바뀝니다.
- 회원을 삭제해도 그 회원이 쓴 글은 남습니다.

## 주의

- `js/config.js`에는 **공개용(anon) 키만** 넣습니다. `service_role` 키는 절대 넣지 않습니다.
- 테스트 중에는 실제 사용하는 이메일과 비밀번호를 입력하지 않습니다.
- 가입한 테스트 계정은 Supabase 대시보드의 Authentication > Users 에서 확인하고 삭제할 수 있습니다.

## 옛 화면이 보일 때 (버전 번호)
- 모든 HTML 파일의 css/js 주소 끝에 ?v=20261222a 가 붙어 있습니다. 파일을 고쳐서 올릴 때 이 번호를 바꾸면(예: 20261223a) 방문자 브라우저가 새 파일을 받아 갑니다.

