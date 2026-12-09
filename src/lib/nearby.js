import { supabase } from './supabase.js';

/* 근처 장소: Edge Function(nearby)이 OpenStreetMap에서 찾아 DB에 7일 캐시해 둔 결과 */
export const KIND_LABEL = {
  restaurant: '식당', cafe: '카페', bakery: '빵집', ice_cream: '아이스크림 가게',
  museum: '미술관 · 박물관', park: '공원', cinema: '영화관', books: '서점', library: '도서관',
  karaoke: '노래방', boardgame: '보드게임 카페', marketplace: '시장', mall: '쇼핑몰',
  sauna: '찜질방 · 목욕탕', sports: '운동 시설',
};

const memo = new Map();

export function fetchNearby(kind, lat, lon) {
  const key = `${kind}:${lat.toFixed(2)},${lon.toFixed(2)}`;
  if (memo.has(key)) return memo.get(key);
  if (!supabase) return Promise.reject(new Error('no supabase'));
  const job = supabase.functions.invoke('nearby', { body: { kind, lat, lon } }).then(({ data, error }) => {
    if (error || !data?.places) throw error || new Error('empty');
    return data;
  });
  memo.set(key, job);
  job.catch(() => memo.delete(key));
  return job;
}

export const distLabel = (m) => (m < 1000 ? `${Math.round(m / 10) * 10}m` : `${(m / 1000).toFixed(1)}km`);
// 걸어서 분(분당 70m)
export const walkLabel = (m) => `걸어서 ${Math.max(1, Math.round(m / 70))}분`;
