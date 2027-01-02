# EasyMate

두는 이유까지 배우는 AI 체스 코치. Node 22 서버 하나로 화면, 로그인, 저장, AI 코치를 모두 처리한다.

## 내 컴퓨터에서 실행

```
npm install
cp .env.example .env
npm start
```

http://localhost:3000 을 연다. `.env`를 비워 두어도 대국, 퍼즐, 배우기, 학습 플랜은 돌아간다.

테스트에는 빈 Postgres가 필요하다. 운영 DB 주소를 넣으면 안 된다: `TEST_DATABASE_URL=postgres://... npm test`

## 영어와 한국어

기본은 영어이고, 오른쪽 위 단추나 주소 끝의 `?lang=ko`로 한국어를 고른다. 고른 말은 `lang` 쿠키에 남는다.

- 코드에는 한국어 문장을 ``ko`...` ``로 적고, 같은 문장의 영어를 `public/js/en.js`(명경기는 `en-archive.js`)에 넣는다. 적는 법은 `public/js/lang.js` 맨 위에 있다. 영어가 빠지면 `npm test`가 알려 준다.
- 모듈이 켜질 때 만드는 표는 `each(() => ({...}))`로 감싼다. 서버는 요청마다 말이 달라서 그냥 두면 처음 말로 굳는다.
- 기록(판정, 생각 유형, 어디서 둔 판인지)은 한국어 이름으로 저장하고, 보여 줄 때 `gradeName`, `srcName`으로 바꾼다.
- 영어로 말한 수와 질문은 `public/js/moves-en.js`, `en-faq.js`가 알아듣는다.

## 기존 서비스에서 그대로 쓰는 것

| 서비스 | 쓰는 곳 | 바뀌는 점 |
|---|---|---|
| Postgres (`DATABASE_URL`) | 회원, 로그인, 학습 기록 | 기존 `users`, `sessions` 표를 그대로 읽는다. 새 표 `easymate_progress`, `easymate_usage`만 추가하고 옛 표는 고치거나 지우지 않는다 |
| Google 로그인 (`GOOGLE_CLIENT_ID`) | 로그인 | 없음. 시험 주소에서 쓰려면 그 주소를 허용 목록에 추가 |
| Render | 서버 | 같은 설정 |
| PostHog | 방문 통계 | 화면 이동만 보낸다 |

Upstash Redis, Metered TURN, NVIDIA 번역은 새 사이트가 쓰지 않는다. 사람끼리 두는 실시간 대국, 리그, 게시판, 상점, 번역이 새 사이트에 없기 때문이다.

회원이 계정을 지우면 그 회원의 옛 기록도 기존 표의 규칙에 따라 함께 지워진다.

## 올리는 순서

1. **시험 주소로 띄우기.** Render에서 New > Web Service, 이 코드가 있는 저장소와 브랜치 선택. Build `npm ci --omit=dev`, Start `npm start`, Health check `/api/health`, 지역은 Singapore.
2. **환경 변수.** 기존 서비스의 `DATABASE_URL`, `GOOGLE_CLIENT_ID`, `STAFF_EMAILS`, `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN`, 있으면 `PGSSLMODE`, `PGSSLROOTCERT`를 같은 이름으로 복사한다. 여기에 `NODE_ENV=production`, `SITE_URL=https://easymate.online`, 새 `ANTHROPIC_API_KEY`를 넣는다.
3. **Google 로그인 허용.** Google Cloud Console > 사용자 인증 정보 > 기존 클라이언트 > 승인된 자바스크립트 원본에 시험 주소(`https://...onrender.com`)를 추가한다.
4. **확인.** 기존 계정으로 로그인, 대국 한 판, 코치 질문, 학습 플랜, 다른 기기에서 이어지는지.
5. **도메인 옮기기.** 기존 서비스 Settings > Custom Domains에서 `easymate.online`과 `www`를 빼고 새 서비스에 추가한다. DNS는 새 서비스가 보여 주는 값과 다르면 그것만 고친다.
6. **되돌리기.** 문제가 있으면 도메인을 기존 서비스로 다시 옮긴다. 옛 서비스는 2주쯤 켜 두고 끈다.

새 서비스를 하나 더 두기 싫으면 5번 대신 `main`에 합쳐도 된다. 기존 서비스가 새 코드로 바로 바뀌고 도메인과 환경 변수는 그대로다. 되돌릴 때는 Render의 Rollback을 쓴다.

## 비용 막기

AI 코치는 하루 사용량을 제한한다. `COACH_DAILY_GUEST`(기본 10), `COACH_DAILY_USER`(60), `COACH_DAILY_TOTAL`(1500)로 바꾼다. Anthropic Console에서도 월 한도를 걸어 둔다. 기본 모델 `claude-opus-5-6`은 30일 데이터 보관이 필요하고, `COACH_MODEL`로 바꿀 수 있다.

이메일 가입은 메일로 받은 여섯 자리 코드를 넣어야 끝난다. 보내는 계정은 `MAIL_USER`와 `MAIL_PASSWORD`(Gmail은 2단계 인증을 켠 뒤 만드는 앱 비밀번호)이고, 비어 있으면 이메일 가입이 닫히고 Google 가입만 된다. 하루 메일은 `MAIL_DAILY_TOTAL`(400)통까지.

손님과 가입한 지 하루가 안 된 비밀번호 계정은 코치 사용량을 따로 센다. `COACH_DAILY_NEW`(20), 한 인터넷 주소에서 함께 쓰는 `COACH_DAILY_PLACE`(300), 전체의 70%까지. 한 주소의 하루 가입은 `SIGNUP_DAILY_PLACE`(40). 학교나 행사장에서 여러 명이 쓰는 날에는 뒤의 두 값을 늘린다. 목소리는 코치가 방금 한 말과 화면 코드에 있는 낱말로 된 대사만 읽는다(`server/voice.js`).

## 상태 확인

- `/api/health`: 서버가 살아 있으면 200. DB가 끊겨도 화면, 대국, 코치는 돌아가므로 `db: "down"`만 표시한다. Render가 이 주소를 본다.
- `/api/ready`: DB까지 되는지. 끊기면 503. 알림을 걸 때는 이쪽을 본다.

## 화면 파일

빌드 단계는 없다. 운영(`NODE_ENV=production`)에서는 서버가 켜질 때 파일 내용으로 버전을 만들어 `/v/<버전>/js/...`로 내주고 1년 동안 저장하게 한다. 파일을 고쳐서 배포하면 주소가 저절로 바뀐다. 글꼴은 화면에 쓰인 글자를 첫 조각에 모아 두었다. 문구를 많이 바꿨으면 `tools/build-fonts.py`를 다시 돌린다(안 돌려도 빠진 글자는 다른 조각에서 받는다).

## 상대의 Elo

`public/js/curve.js`가 정한 Elo를 두는 방식으로 바꾼다. 컴퓨터끼리 1,300판쯤 두게 해서 맞춘 추정값이라 Chess.com 점수와는 다를 수 있다. 다시 재려면 `node tools/match.mjs b800 b1000 20`.

## 라이선스

- Stockfish 19: GPLv3. `public/vendor/stockfish/`에 라이선스와 소스 주소가 있다. 엔진 파일은 고치지 않고 별도 파일로 불러온다.
- chess.js: BSD-2-Clause
- 퍼즐: Lichess 공개 데이터베이스(CC0)와 EasyMate가 만든 입문 문제
