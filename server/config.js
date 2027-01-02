// 환경 변수는 여기에서만 읽는다. 이름은 기존 사이트(chessy)와 같아서 Render 설정을 그대로 쓸 수 있다.
const env = process.env;
const list = v => String(v || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);

export const config = {
  port: Number(env.PORT || 3000),
  production: env.NODE_ENV === 'production',
  // 검색 엔진과 공유 링크에 쓰는 대표 주소. 도메인을 바꾸면 이 값만 바꾼다.
  siteUrl: (env.SITE_URL || 'https://easymate.online').replace(/\/$/, ''),
  databaseUrl: env.DATABASE_URL || '',
  pgSslMode: env.PGSSLMODE || '',
  pgSslRootCert: env.PGSSLROOTCERT || '',
  pgPoolMax: Number(env.PG_POOL_MAX || 5),
  googleClientId: env.GOOGLE_CLIENT_ID || '',
  posthogKey: env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN || '',
  posthogHost: (env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com').replace(/\/$/, ''),
  staffEmails: list(env.STAFF_EMAILS),
  coachEnabled: Boolean(env.ANTHROPIC_API_KEY),
  coachModel: env.COACH_MODEL || 'claude-sonnet-5-6', // 2027-01-02 비교에서 Opus와 답의 질이 같았고 값은 절반
  coachShowUse: env.COACH_SHOW_USE === '1', // 시험할 때만: 답 끝에 쓴 토큰과 값을 함께 보낸다
  // 하루 사용 한도. 비용이 예상 밖으로 커지는 것을 막는다.
  coachPerGuest: Number(env.COACH_DAILY_GUEST || 5),
  coachPerUser: Number(env.COACH_DAILY_USER || 10), // 무료 회원
  coachPerPlus: Number(env.COACH_DAILY_PLUS || 200), // 유료 회원. 사람이 쓰기에는 넉넉하고, 프로그램으로 돌리는 것만 막는다
  plusTotal: Number(env.COACH_DAILY_PLUS_TOTAL || 3000), // 유료 회원의 몫은 무료 손님이 몰려도 줄지 않게 따로 센다
  classicTotal: Number(env.CLASSIC_DAILY_TOTAL || 150), // 명경기 설명을 하루에 새로 만드는 수. 한 번 만든 설명은 모두가 나눠 본다
  coachPerPlace: Number(env.COACH_DAILY_PLACE || 300), // 한 인터넷 주소에서 손님과 새 계정이 함께 쓰는 몫
  signupsPerPlace: Number(env.SIGNUP_DAILY_PLACE || 40), // 학교나 행사장은 여러 명이 한 주소를 쓴다
  // 가입 인증코드를 보내는 메일. 둘 다 없으면 이메일 가입은 닫히고 Google 가입만 된다
  mailUser: env.MAIL_USER || '',
  mailPassword: (env.MAIL_PASSWORD || '').replace(/\s/g, ''), // Google이 네 글자씩 띄어 보여 주는 대로 붙여 넣어도 된다
  mailHost: env.MAIL_HOST || 'smtp.gmail.com',
  mailPort: Number(env.MAIL_PORT || 465),
  mailTotal: Number(env.MAIL_DAILY_TOTAL || 400), // 개인 Gmail은 하루 500통까지
  coachTotal: Number(env.COACH_DAILY_TOTAL || 1500),
  elevenKey: env.ELEVENLABS_API_KEY || '',
  elevenVoice: env.ELEVENLABS_VOICE_ID || '',
  elevenVoiceEn: env.ELEVENLABS_VOICE_ID_EN || env.ELEVENLABS_VOICE_ID || '', // 영어로 말할 때의 목소리. 없으면 같은 목소리를 쓴다
  elevenModel: env.ELEVENLABS_MODEL_ID || 'eleven_flash_v2_5',
  voiceTotal: Number(env.VOICE_DAILY_TOTAL || 1500),
};
