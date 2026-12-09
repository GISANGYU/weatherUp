// 브라우저 저장: 장소 목록 · 마지막으로 본 장소 · 장소별 마지막 예보
// 4단계에서 Supabase가 붙으면 장소 목록은 서버와 동기화하고, 여기는 오프라인 대비용으로 남는다
const PLACES = 'wu.places.v1';
const ACTIVE = 'wu.active.v1';
const ONBOARD = 'wu.onboarded.v1';
const PREVIEW = 'wu.preview.v1';
const WX = 'wu.wx.v1.';

const read = (key, fallback) => {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; }
};
const write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 저장소 막힘 · 용량 초과 */ }
};

export const placeId = (p) => (p.source === 'gps' ? 'here' : `${p.lat.toFixed(2)},${p.lon.toFixed(2)}`);

export function loadPlaces() {
  const list = read(PLACES, null);
  if (Array.isArray(list)) return list;
  // v2 첫 버전에서 저장한 단일 위치를 옮겨 온다
  const old = read('wu.location', null);
  if (old && typeof old.lat === 'number') return [{ ...old, id: placeId(old) }];
  return [];
}
export const savePlaces = (list) => write(PLACES, list);

export const loadActive = () => read(ACTIVE, null);
export const saveActive = (id) => write(ACTIVE, id);

export const isOnboarded = () => read(ONBOARD, false);
export const setOnboarded = () => write(ONBOARD, true);

export const loadPreview = () => read(PREVIEW, null);
export const savePreview = (code) => write(PREVIEW, code);

export const loadWeather = (id) => read(WX + id, null);
export const saveWeather = (id, entry) => write(WX + id, entry);
export const dropWeather = (id) => { try { localStorage.removeItem(WX + id); } catch { /* 무시 */ } };
