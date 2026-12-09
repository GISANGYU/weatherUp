import { createClient } from '@supabase/supabase-js';
import catalog from '../data/catalog.js';
import { outfit, foods, activities } from './recommend.js';

/* Supabase 연결. 키는 공개용(publishable)만 쓴다.
   콘텐츠는 recommend RPC가 날씨 조건으로 골라 주고, 연결이 안 되면 같은 규칙의 로컬 엔진(recommend.js)으로 대신한다 */
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_KEY;
export const supabase = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;

/* 로그인 없이 기기마다 하나 만드는 익명 ID */
export function deviceId() {
  const K = 'wu.device.v1';
  try {
    let id = localStorage.getItem(K);
    if (!id) { id = crypto.randomUUID(); localStorage.setItem(K, id); }
    return id;
  } catch {
    return null;
  }
}

/* ───────── 추천 ───────── */
const memo = new Map();
const keyOf = (c) => [c.day, c.theme, Math.round(c.feels), c.wet ? 1 : 0, c.snow ? 1 : 0, Math.round(c.wind)].join('|');

export async function recommendRemote(ctx) {
  const c = { day: ctx.date, theme: ctx.theme, feels: ctx.feels, wet: ctx.wet, snow: ctx.snow, wind: ctx.wind };
  const k = keyOf(c);
  if (memo.has(k)) return memo.get(k);
  if (!supabase) throw new Error('no supabase');
  const job = supabase.rpc('recommend', { ctx: c }).then(({ data, error }) => {
    if (error || !data) throw error || new Error('empty');
    return { ...data, source: 'db' };
  });
  memo.set(k, job);
  job.catch(() => memo.delete(k));
  return job;
}

/* DB와 같은 모양으로 맞춘 로컬 추천 (오프라인 · 연결 실패용) */
export function recommendLocal(ctx) {
  const o = outfit(ctx);
  return {
    source: 'local',
    looks: o.looks.map((l) => ({
      id: l.id, theme: l.theme, title: l.title, description: null, brand: l.brand, items: l.items, badges: [],
      shop_url: l.url, image: l.img, temp_min: l.range[0], temp_max: l.range[1], rain: l.rain,
    })),
    foods: foods(ctx).list.map((f) => ({
      id: f.id, theme: f.theme, title: f.title, description: null, items: f.items, badges: [], image: f.img,
      temp_tag: f.temp, rain: f.rain, nearby: null,
    })),
    activities: activities(ctx).list.map((a) => ({
      id: a.id, theme: a.theme, title: a.title, description: null, items: a.items, badges: [], image: a.img,
      place: a.place, at_home: false, cost: a.meta?.cost, duration: a.meta?.duration, intensity: a.meta?.intensity, nearby: null,
    })),
    tracks: (catalog.music[ctx.theme] || []).map((m, i) => ({
      id: `${ctx.theme}-${i}`, theme: ctx.theme, title: m.title, artist: m.artist, genre: m.genre, mood: null, description: null, youtube_url: m.link,
    })),
    guide: null,
  };
}

/* 개인 보정값(°C). 피드백을 보낼 때마다 서버가 다시 계산해 돌려준다 */
const OFFSET = 'wu.offset.v1';
export const loadOffset = () => { try { return Number(localStorage.getItem(OFFSET)) || 0; } catch { return 0; } };
export const saveOffset = (v) => { try { localStorage.setItem(OFFSET, String(v ?? 0)); } catch { /* 무시 */ } };

/* ───────── 피드백 ───────── */
export async function sendFeedback({ day, region, feels, band, verdict }) {
  if (!supabase) throw new Error('no supabase');
  const { data, error } = await supabase.rpc('submit_feedback', {
    p_device: deviceId(), p_day: day, p_region: region, p_feels: Math.round(feels * 10) / 10, p_band: band, p_verdict: verdict,
  });
  if (error) throw error;
  return data;
}

export async function loadFeedback({ day, region, band }) {
  if (!supabase) throw new Error('no supabase');
  const { data, error } = await supabase.rpc('feedback_stats', {
    p_region: region, p_day: day, p_band: band, p_device: deviceId(),
  });
  if (error) throw error;
  return data;
}
