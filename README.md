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

## 주의

- `js/config.js`에는 **공개용(anon) 키만** 넣습니다. `service_role` 키는 절대 넣지 않습니다.
- 테스트 중에는 실제 사용하는 이메일과 비밀번호를 입력하지 않습니다.
- 가입한 테스트 계정은 Supabase 대시보드의 Authentication > Users 에서 확인하고 삭제할 수 있습니다.
