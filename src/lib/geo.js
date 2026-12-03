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

const CITIES = [
  SEOUL,
  { name: '부산', sub: '', lat: 35.1796, lon: 129.0756 },
  { name: '대구', sub: '', lat: 35.8714, lon: 128.6014 },
  { name: '인천', sub: '', lat: 37.4563, lon: 126.7052 },
  { name: '광주', sub: '', lat: 35.1595, lon: 126.8526 },
  { name: '대전', sub: '', lat: 36.3504, lon: 127.3845 },
  { name: '울산', sub: '', lat: 35.5384, lon: 129.3114 },
  { name: '세종', sub: '', lat: 36.4800, lon: 127.2890 },
];

export async function searchPlace(query) {
  const cityName = query.replace(/\s*(특별자치시|특별시|광역시|시)$/, '');
  const city = CITIES.find((place) => place.name === cityName);
  const q = new URLSearchParams({ name: city ? cityName : query, count: '6', language: 'ko', format: 'json' });

  try {
    const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${q}`);
    if (!response.ok) throw new Error(`geocoding ${response.status}`);
    const data = await response.json();
    const results = (data.results || [])
      .filter((place) => !city || place.country_code !== 'KR' ||
        Math.abs(place.latitude - city.lat) >= 0.2 || Math.abs(place.longitude - city.lon) >= 0.2)
      .map((place) => ({
        name: place.name,
        sub: [...new Set([place.admin2, place.admin1, place.country_code !== 'KR' ? place.country : '']
          .filter((part) => part && part !== place.name))].join(' · '),
        lat: place.latitude,
        lon: place.longitude,
        source: 'search',
      }));
    return city ? [{ ...city, source: 'search' }, ...results] : results;
  } catch (error) {
    if (city) return [{ ...city, source: 'search' }];
    throw error;
  }
}
