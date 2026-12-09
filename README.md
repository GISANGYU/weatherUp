# WeatherUp

지금 있는 곳의 실제 날씨로 옷차림 · 먹을 것 · 할 것 · 음악을 골라 주는 날씨 앱.

- React 18 · Vite · React Router · PWA
- Supabase: 콘텐츠 테이블 · 추천 RPC · 옷차림 피드백 집계 · Edge Functions(근처 장소 · 앨범 커버)
- 예보 Open-Meteo · 지명 BigDataCloud · 근처 장소 OpenStreetMap · 커버 iTunes Search

```
npm i
cp .env.example .env.local   # Supabase URL · publishable 키
npm run dev
```

DB는 `supabase/schema.sql` → `supabase/seed.sql`, 서버 함수는 `supabase/functions/`.
설계 · 과정 정리는 `docs/PORTFOLIO_NOTES.md`.
