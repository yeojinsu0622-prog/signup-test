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

## 주의

- `js/config.js`에는 **공개용(anon) 키만** 넣습니다. `service_role` 키는 절대 넣지 않습니다.
- 테스트 중에는 실제 사용하는 이메일과 비밀번호를 입력하지 않습니다.
- 가입한 테스트 계정은 Supabase 대시보드의 Authentication > Users 에서 확인하고 삭제할 수 있습니다.
