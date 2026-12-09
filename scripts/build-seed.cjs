// 1학기 weatherData.js → supabase/seed.sql
// 추천용 태그(음식 온도 · 활동 장소 · 코디 기온 범위)는 build-catalog.cjs 의 표를 그대로 쓴다
// 사용: node scripts/build-seed.cjs <1학기 src/data/weatherData.js 경로>
const fs = require('fs');
const path = require('path');

const SRC = process.argv[2];
if (!SRC) throw new Error('weatherData.js 경로를 주세요');
let s = fs.readFileSync(SRC, 'utf8').replace(/process\.env\.PUBLIC_URL/g, "''").replace(/export default weatherData;?/, '');
const wd = eval(s + ';weatherData');

// build-catalog.cjs 에서 태그 표만 꺼내 쓴다 (한 곳에서만 관리)
const tagSrc = fs.readFileSync(path.join(__dirname, 'build-catalog.cjs'), 'utf8');
const pick = (name) => eval('(' + tagSrc.match(new RegExp(`const ${name} = (\\{[\\s\\S]*?\\});`))[1] + ')');
const FOOD = pick('FOOD');
const ACT = pick('ACT');
const LOOK = pick('LOOK');

const LABEL = { sunny: '맑음', 'partly-cloudy': '구름 조금', cloudy: '흐림', rainy: '비', stormy: '뇌우', snowy: '눈', dusty: '안개' };

// v2에서 다듬은 활동 이름 · 집에서 하는 활동 (Picks.jsx 에 있던 표를 DB로 옮김)
const ACT_NAME = {
  sa1: '자전거 타기', sa3: '공원에서 달리기', sa7: '카약 체험',
  pca1: '한옥 골목 산책', pca2: '카페 방문', pca3: '공원 피크닉', pca4: '전통시장 구경', pca5: '자전거 타기',
  pca6: '골목 맛집 방문', pca7: '한옥마을 산책', pca8: '전통시장 구경', pca9: '독립서점 방문',
  pca10: '둘레길 걷기', pca11: '공원 산책', pca12: '전시 관람',
  dua1: '미술관 관람', dua2: '대형 서점', dua11: '복합 쇼핑몰', dua12: '전시 관람',
};
const AT_HOME = new Set(['ca3', 'ca10', 'rai3', 'rai4', 'rai5', 'rai6', 'rai7', 'rai8', 'rai9', 'rai10', 'rai11', 'snoa4']);

// 근처 장소 검색 종류 (OpenStreetMap 태그와 맞춘 이름)
function foodNearby(i) {
  const t = [i.title, i.desc, ...(i.keywords || [])].join(' ');
  if (/빙수|아이스크림|젤라또/.test(t)) return 'ice_cream';
  if (/빵|베이커리|크루아상|바게트|도넛|와플/.test(t)) return 'bakery';
  if (/커피|라떼|카페|티|차 한|케이크|디저트|핫초코|코코아/.test(t)) return 'cafe';
  return 'restaurant';
}
function actNearby(i, home) {
  if (home) return null;
  const t = [ACT_NAME[i.id] || i.title, i.desc, ...(i.keywords || [])].join(' ');
  if (/미술관|전시|갤러리|박물관/.test(t)) return 'museum';
  if (/영화/.test(t)) return 'cinema';
  if (/서점|책방/.test(t)) return 'books';
  if (/도서관/.test(t)) return 'library';
  if (/노래방|코인/.test(t)) return 'karaoke';
  if (/보드게임/.test(t)) return 'boardgame';
  if (/시장/.test(t)) return 'marketplace';
  if (/쇼핑|몰|백화점/.test(t)) return 'mall';
  if (/찜질|사우나|스파|온천/.test(t)) return 'sauna';
  if (/볼링|클라이밍|헬스|요가원|수영장|실내 스포츠/.test(t)) return 'sports';
  if (/카페/.test(t)) return 'cafe';
  if (/공원|산책|피크닉|달리기|러닝|자전거|둘레길|한강|썰매|눈사람|눈싸움/.test(t)) return 'park';
  return null;
}

const q = (v) => (v == null || v === '' ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const arr = (a) => (a && a.length ? `array[${a.map(q).join(',')}]::text[]` : "'{}'::text[]");
const img = (cat, t, id) => `img/${cat}/${t}/${id}.jpg`;

const out = ['-- scripts/build-seed.cjs 로 생성. schema.sql 다음에 실행', 'begin;',
  'delete from tracks; delete from activities; delete from foods; delete from looks; delete from weather_themes;'];
const n = { looks: 0, foods: 0, acts: 0, tracks: 0 };

for (const [t, v] of Object.entries(wd)) {
  out.push(`insert into weather_themes (id, label, ootd_tips, ootd_avoids) values (${q(t)}, ${q(LABEL[t])}, ${arr(v.ootdGuide?.tips)}, ${arr(v.ootdGuide?.avoids)});`);
}
for (const [t, v] of Object.entries(wd)) {
  const [lo, hi] = LOOK[t];
  for (const i of v.ootd) {
    n.looks++;
    out.push(`insert into looks values (${[q(i.id), q(t), q(i.title), q(i.desc), q(i.brand), arr(i.keywords), arr(i.badges), q(i.shopUrl), q(img('ootd', t, i.id)), lo, hi, ['rainy', 'stormy'].includes(t)].join(', ')});`);
  }
  for (const i of v.food) {
    n.foods++;
    const tag = FOOD[i.id] || 'N';
    out.push(`insert into foods values (${[q(i.id), q(t), q(i.title), q(i.desc), arr(i.keywords), arr(i.badges), q(img('food', t, i.id)), q(tag[0]), tag.includes('R'), q(foodNearby(i))].join(', ')});`);
  }
  for (const i of v.activity) {
    n.acts++;
    const home = AT_HOME.has(i.id);
    const m = i.meta || {};
    out.push(`insert into activities values (${[q(i.id), q(t), q(ACT_NAME[i.id] || i.title), q(i.desc), arr(i.keywords), arr(i.badges), q(img('activity', t, i.id)), q(ACT[i.id] || 'I'), home, q(m.cost), q(m.duration), q(m.intensity), q(actNearby(i, home))].join(', ')});`);
  }
  for (const [k, i] of v.music.entries()) {
    n.tracks++;
    out.push(`insert into tracks values (${[q(i.id || `${t}-m${k + 1}`), q(t), q(i.title), q(i.artist), q(i.genre), q(i.mood), q(i.desc), q(i.link)].join(', ')});`);
  }
}
out.push('commit;');
fs.writeFileSync(path.join(__dirname, '..', 'supabase', 'seed.sql'), out.join('\n') + '\n');
console.log(n);
