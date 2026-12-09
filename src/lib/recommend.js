import catalog from '../data/catalog.js';
import { describe, dayName, hourLabel, round } from './weather.js';

/* ───────── 하루 조건 정리 ─────────
   추천은 전부 이 ctx 하나에서 나온다. 오늘이면 지금부터 남은 낮 시간, 다른 날이면 그날 9~21시 기준 */
export function dayContext(w, date, previewCode = null) {
  const day = w.days.find((d) => d.date === date) || w.days[0];
  const isToday = date === w.today;
  const nowHour = isToday ? +w.now.time.slice(11, 13) : 0;
  const hours = w.hours.filter((h) => h.date === date);
  const firstHour = Math.max(9, nowHour);
  const daytime = hours.filter((h) => h.hour >= firstHour && h.hour <= 21);
  const remaining = hours.filter((h) => h.hour >= nowHour);
  const span = daytime.length ? daytime : remaining;
  const feels = span.length ? span.reduce((sum, h) => sum + h.feels, 0) / span.length : w.now.feels;
  const period = span.length ? [span[0].hour, span.at(-1).hour] : null;
  const wetHours = span.filter((h) => h.pop >= 50 && describe(h.code).theme !== 'snowy');
  const code = previewCode ?? (isToday ? w.now.code : day.code);
  const d = describe(code);
  const preview = previewCode != null;
  const wet = preview ? ['rainy', 'stormy'].includes(d.theme) : wetHours.length > 0 || ['rainy', 'stormy'].includes(d.theme);
  const snow = preview ? d.theme === 'snowy' : d.theme === 'snowy' || span.some((h) => describe(h.code).theme === 'snowy' && (h.pop >= 40 || h.rain > 0));
  return {
    date, isToday, preview, code, ...d,
    feels, period, min: day.min, max: day.max, gap: day.max - day.min,
    pop: day.pop, wetHours, wet, snow,
    wind: span.length ? Math.max(...span.map((h) => h.wind)) : w.now.wind,
    uv: day.uv,
  };
}

/* ───────── 옷차림: 체감온도 구간 ───────── */
export const BANDS = [
  { from: 28, title: '민소매나 반팔', outer: '없음', top: '민소매 · 반팔', bottom: '반바지 · 린넨 팬츠', shoes: '샌들' },
  { from: 23, title: '반팔이나 얇은 셔츠', outer: '없음', top: '반팔 · 얇은 셔츠', bottom: '반바지 · 면바지', shoes: '스니커즈 · 로퍼' },
  { from: 20, title: '긴팔과 얇은 가디건', outer: '얇은 가디건', top: '긴팔 티 · 셔츠', bottom: '면바지 · 청바지', shoes: '스니커즈' },
  { from: 17, title: '가디건이나 셔켓', outer: '가디건 · 셔켓', top: '얇은 니트 · 맨투맨', bottom: '청바지 · 슬랙스', shoes: '스니커즈' },
  { from: 12, title: '재킷이나 트렌치코트', outer: '재킷 · 트렌치코트', top: '니트 · 맨투맨', bottom: '청바지 · 슬랙스', shoes: '스니커즈 · 로퍼' },
  { from: 9, title: '트렌치코트와 니트', outer: '트렌치코트 · 야상', top: '니트 · 후드티', bottom: '청바지 · 두꺼운 슬랙스', shoes: '스니커즈 · 첼시부츠' },
  { from: 5, title: '울 코트와 기모 바지', outer: '울 코트 · 가죽재킷', top: '니트 + 발열 내의', bottom: '기모 바지', shoes: '부츠' },
  { from: -99, title: '패딩과 발열 내의', outer: '패딩 · 두꺼운 코트', top: '니트 + 발열 내의', bottom: '기모 바지', shoes: '방한 부츠' },
];

export function outfit(ctx) {
  const t = ctx.feels;
  const bandIndex = Math.max(0, BANDS.findIndex((b) => t >= b.from));
  const band = BANDS[bandIndex];
  const extras = [];
  const firstWet = ctx.wetHours[0];
  if (ctx.wet) extras.push({ k: '우산', why: ctx.preview ? '비가 올 때' : firstWet ? `${hourLabel(firstWet.hour)} 강수확률 ${firstWet.pop}%` : '비 예보' });
  if (ctx.snow) extras.push({ k: '미끄럼 방지 신발', why: ctx.preview ? '눈이 올 때' : '눈 예보' });
  if (t <= 2) extras.push({ k: '장갑 · 목도리', why: `체감 ${round(t)}°` });
  if (!ctx.preview && ctx.wind >= 7) extras.push({ k: '바람막이 · 후드', why: `바람 최대 ${round(ctx.wind)}m/s` });
  if (ctx.gap >= 10) extras.push({ k: '벗기 쉬운 겉옷', why: `일교차 ${round(ctx.gap)}°` });
  if (!ctx.preview && ctx.uv >= 6 && !ctx.wet) extras.push({ k: '선크림 · 모자', why: `자외선 지수 ${round(ctx.uv)}` });

  const looks = rank(catalog.looks, ctx.date + 'look', (l) => {
    const [lo, hi] = l.range;
    const dist = t < lo ? lo - t : t > hi ? t - hi : 0;
    return (dist === 0 ? 6 : -dist) + (ctx.wet && l.rain ? 3 : 0) + (l.theme === ctx.theme ? 1 : 0);
  }).slice(0, 3);

  return { band, bandIndex, extras, looks };
}

/* ───────── 먹을 것 ───────── */
const NEAR = {
  sunny: ['partly-cloudy'], 'partly-cloudy': ['sunny', 'cloudy'], cloudy: ['partly-cloudy', 'dusty'],
  rainy: ['stormy', 'cloudy'], stormy: ['rainy'], snowy: ['cloudy'], dusty: ['cloudy'],
};
const near = (a, b) => (a === b ? 3 : NEAR[a]?.includes(b) ? 1 : 0);

export function foods(ctx) {
  const cold = ctx.feels <= 13;
  const hot = ctx.feels >= 22;
  const list = rank(catalog.foods, ctx.date + ctx.theme + 'food', (f) => {
    let s = near(ctx.theme, f.theme);
    if (f.temp === 'W') s += cold ? 3 : hot ? -6 : 0;
    if (f.temp === 'C') s += hot ? 3 : cold ? -6 : 0;
    if (f.temp === 'N') s += 1;
    if (ctx.wet && f.rain) s += 3;
    return s;
  }).slice(0, 5);
  return { list, why: ctx.wet ? '비 오는 날 먹기 좋은 메뉴'
    : cold ? '따뜻한 한 끼' : hot ? '시원하게 먹기 좋은 메뉴' : null };
}

/* ───────── 할 것 ───────── */
export function activities(ctx) {
  const t = ctx.feels;
  const outdoorOk = !ctx.wet && !['stormy', 'dusty'].includes(ctx.theme) && ctx.wind < 10 && t >= 2 && t <= 31;
  const ok = (a) => {
    switch (a.place) {
      case 'I': return true;
      case 'IC': return t <= 8;
      case 'O': return outdoorOk;
      case 'OW': return outdoorOk && t >= 15;
      case 'OS': return ctx.snow;
      case 'OC': return t <= 5 && !ctx.wet;
      default: return true;
    }
  };
  const list = rank(catalog.acts.filter(ok), ctx.date + ctx.theme + 'act', (a) => {
    const outdoor = a.place[0] === 'O';
    return near(ctx.theme, a.theme) + (outdoorOk && outdoor ? 3 : 0) + (ctx.snow && a.place === 'OS' ? 4 : 0);
  }).slice(0, 4);
  return { list, why: ctx.snow ? '눈 오는 날 할 만한 활동'
    : ctx.wet ? (ctx.preview ? '비가 올 때 · 실내 위주' : '비 예보 · 실내 위주')
    : ctx.theme === 'dusty' ? '안개 · 실내 위주'
    : outdoorOk ? '가까운 곳에서 즐기는 야외 활동' : '실내 위주' };
}

/* ───────── 들을 것 ───────── */
export function tracks(ctx, isDay) {
  const pool = catalog.music[ctx.theme] || catalog.music.cloudy;
  return rank(pool, ctx.date + ctx.theme + (isDay ? 'd' : 'n'), () => 0).slice(0, 6);
}

export function summary(w, ctx) {
  const hours = ctx.isToday ? w.hours.slice(w.nowIndex + 1, w.nowIndex + 13) : w.hours.filter((h) => h.date === ctx.date);
  const rainfall = hours.filter((h) => Number.isFinite(h.pop));
  const firstWet = rainfall.find((h) => h.pop >= 50);
  if (firstWet) {
    const day = firstWet.date === ctx.date ? '' : dayName(firstWet.date, w.today) + ' ';
    return `${day}${hourLabel(firstWet.hour)} 강수확률 ${firstWet.pop}%`;
  }
  if (ctx.gap >= 10) return `일교차 ${round(ctx.gap)}° · 아침저녁에 입을 겉옷을 챙기세요.`;
  if (rainfall.length) {
    const peak = Math.max(...rainfall.map((h) => h.pop));
    return `${ctx.isToday ? '앞으로 12시간' : dayName(ctx.date, w.today)} 강수확률 최대 ${peak}%`;
  }
  return '강수확률 자료가 없습니다.';
}

/* ───────── 공통: 점수순 정렬 + 날짜로 고정되는 섞기 ─────────
   같은 날에는 새로고침해도 같은 추천, 날짜가 바뀌면 순서가 바뀐다 */
function rank(items, seed, score) {
  return items
    .map((it) => ({ it, s: score(it) + hash(seed + (it.id || it.title)) * 0.9 }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.it);
}

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}
