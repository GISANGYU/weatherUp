// 위치: 기본 서울 → 현재 위치(브라우저 Geolocation) → 지역 검색(Open-Meteo Geocoding)
export const SEOUL = { name: '서울', sub: '중구', lat: 37.5636, lon: 126.9976, source: 'default' };

const KEY = 'wu.location';

export function loadSaved() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (v && typeof v.lat === 'number') return v;
  } catch { /* 저장소 막힘 */ }
  return null;
}

export function save(loc) {
  try { localStorage.setItem(KEY, JSON.stringify(loc)); } catch { /* 무시 */ }
}

export function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('unsupported'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      (e) => reject(e),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 10 * 60 * 1000 },
    );
  });
}

// 좌표 → 동네 이름 (BigDataCloud 클라이언트용 무료 엔드포인트)
export async function reverseName({ lat, lon }) {
  try {
    const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=ko`);
    const j = await r.json();
    const admin = j.localityInfo?.administrative || [];
    // 한국 기준 order 가 큰 쪽이 더 작은 행정구역(구·동)
    const sorted = [...admin].filter((a) => a.name).sort((a, b) => a.order - b.order);
    const city = j.city || j.principalSubdivision || sorted[1]?.name || '현재 위치';
    const sub = j.locality && j.locality !== city ? j.locality : sorted[sorted.length - 1]?.name;
    return { name: city.replace(/특별시|광역시|특별자치시/, ''), sub: sub && sub !== city ? sub : '' };
  } catch {
    return { name: '현재 위치', sub: '' };
  }
}

export async function searchPlace(query) {
  const q = new URLSearchParams({ name: query, count: '6', language: 'ko', format: 'json' });
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${q}`);
  const j = await r.json();
  return (j.results || []).map((x) => ({
    name: x.name,
    sub: [x.admin1, x.country_code !== 'KR' ? x.country : ''].filter(Boolean).join(' · '),
    lat: x.latitude,
    lon: x.longitude,
    source: 'search',
  }));
}
