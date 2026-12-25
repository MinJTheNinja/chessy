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
  coachModel: env.COACH_MODEL || 'claude-opus-5-6',
  // 하루 사용 한도. 비용이 예상 밖으로 커지는 것을 막는다.
  coachPerGuest: Number(env.COACH_DAILY_GUEST || 10),
  coachPerUser: Number(env.COACH_DAILY_USER || 60),
  coachTotal: Number(env.COACH_DAILY_TOTAL || 1500),
  elevenKey: env.ELEVENLABS_API_KEY || '',
  elevenVoice: env.ELEVENLABS_VOICE_ID || '',
  elevenModel: env.ELEVENLABS_MODEL_ID || 'eleven_flash_v2_5',
  voiceTotal: Number(env.VOICE_DAILY_TOTAL || 1500),
};
