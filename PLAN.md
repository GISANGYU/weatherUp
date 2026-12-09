# WeatherUp v2 — 방향 (2026-12-09 확정)

12.03 airbnb 구조(검색바·카테고리 탭·사진 카드)는 폐기하고 날씨앱 구조로 다시 설계한다.

## 원칙
앱을 열고 3초 안에 "오늘 뭐 입고, 우산이 필요한지"를 안다. 추천은 날씨 정보의 결론으로 붙는다.

## 화면
| 탭 | 내용 |
|---|---|
| 오늘 | 지역명 · 큰 기온 · 최고/최저 → 한 줄 브리핑 → 오늘의 옷차림 카드 + 피드백 버튼 → 24시간 가로 스크롤(강수확률 막대) → 상세 타일(체감·바람·습도·UV·일출일몰) |
| 주간 | 7일 리스트 + 최저~최고 범위 막대, 날짜 탭 → 바텀시트(그날 예보·추천) |
| 추천 | 음식 · 활동 · 음악 (1학기 콘텐츠) |
| 장소 | 저장 도시 목록 + 각 도시 현재 기온, 좌우 스와이프로 도시 전환 |

- 모바일 기준 하단 탭바. 데스크톱(≥1024px)은 왼쪽 장소 목록 + 오른쪽 상세 2단.
- 첫 진입: 위치 권한 설명 → 현재 위치 / 도시 검색. 거부 시 검색으로.
- 상태: 스켈레톤, 권한 거부, 오프라인(마지막 데이터 + "n분 전 업데이트"), 당겨서 새로고침.

## 비주얼
- 배경 = 실제 날씨 코드 → 7테마 + 낮/밤(is_day). 1학기 7테마 토큰 재사용.
- 수동 테마 전환은 설정 안 "날씨 미리보기"로 축소.

## 데이터
- 날씨: Open-Meteo (기존 lib/weather.js 유지)
- DB: Supabase, 로그인 없이 익명 기기 ID(localStorage UUID)
  - saved_places(device_id, name, lat, lon, order)
  - outfit_feedback(device_id, date, feels_like, band, verdict: cold|ok|hot)
  - 보정: 최근 피드백으로 개인 오프셋(℃)을 계산해 옷차림 구간 경계를 이동
  - Supabase 연결 실패 시 localStorage로 동작
- 한 줄 브리핑: 시간별 예보에서 강수 시작/종료, 기온 급변, 일교차를 읽어 문장 생성
- PWA: manifest + service worker, 마지막 예보 캐시

## 제외
미세먼지, 카카오맵, airbnb식 카테고리·저장 카드

## 순서
1. ~~앱 셸(탭바·라우팅·2단 레이아웃) + 오늘 화면~~ 12.09 완료
2. ~~주간·바텀시트, 장소 관리~~ 12.09 완료
3. ~~한 줄 브리핑~~ 12.09 완료 (src/lib/briefing.js)
4. Supabase 피드백·보정 (프로젝트 생성 후 키 필요)
5. PWA, 상태 처리 마무리
6. 배포(/weatherUp/ 덮어쓰기 — 승인 후), 포트폴리오 data.js·resume·letter 설명 갱신

---

# 12.09 추가 결정 — 쟁점: DB 구축 · 백엔드 콘텐츠 · React 강점

## 선택한 것
- DB(Supabase): 콘텐츠 테이블(looks/foods/activities/tracks + 날씨 태그) + 추천 RPC, 피드백 + 집계("서울 31명 중 74%"), Edge Function 캐시(근처 장소 · iTunes)
- 콘텐츠: 전 콘텐츠 앱 안 상세 시트(외부 링크는 보조 버튼), 근처 장소(OpenStreetMap Overpass), 활동 "하기 좋은 시간" 계산, 음악 이어 재생
- React: React Router(화면별 URL, 뒤로가기 · 공유)
- 하지 않음: 관리자 페이지, TanStack Query

## 확인한 것
- OSM 데이터: 서울 중구 반경 1km 카페 98곳(이름 84), 2km 미술관·박물관 126곳 → 쓸 만함
- 공개 Overpass 서버가 불안정함: overpass-api.de는 이 PC IP 차단, 미러는 요청 절반 실패
  → 브라우저 직접 호출은 임시, Edge Function에서 받아 캐시하는 게 사실상 필수. 실패 시 근처 장소 칸만 숨김

## 새 순서
A. 키 없이 가능 (지금)
  1. ~~React Router~~ 12.09 완료 (시트도 주소, state.bg 패턴)
  2. ~~상세 시트: 코디 · 음식 · 활동~~ 12.09 완료
  3. ~~활동 하기 좋은 시간대~~ 12.09 완료 (src/lib/timing.js)
  4. ~~음악 이어 재생~~ 12.09 완료
  5. ~~근처 장소~~ 12.09 완료 (상세 시트, Edge Function 경유)
B. Supabase (프로젝트 weatherup, ref hhlrrtgthznffelxhuwz, 서울, 무료 · 키는 .env.local)
  6. ~~스키마 + 이관 스크립트 + 추천 RPC~~ 12.09 완료 (supabase/schema.sql · seed.sql, scripts/build-seed.cjs)
  7. ~~피드백 · 개인 보정 · 집계~~ 12.09 완료 · 상세 시트 · 음악 이어 재생도 완료
  8. ~~Edge Function(근처 장소 · iTunes 캐시)~~ 12.09 완료: nearby · cover (대시보드 편집기로 배포, 코드는 supabase/functions/)
     공개 Overpass 중 12.09 기준 mail.ru 미러만 동작(느림, 504 잦음) → 재시도 + api_cache 7일. 처음 찾는 동네는 10~25초
C. ~~PWA~~ 12.09 완료 · 녹화 docs/media · 정리 docs/PORTFOLIO_NOTES.md
   남음: 배포(gh-pages 덮어쓰기 + v2 브랜치 푸시, 사용자 확인 필요), 포트폴리오 data.js · resume · letter 문구
