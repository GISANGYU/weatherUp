import catalog from '../data/catalog.js';
import { describe, hourLabel, round } from './weather.js';

/* ───────── 하루 조건 정리 ─────────
   추천은 전부 이 ctx 하나에서 나온다. 오늘이면 지금부터 남은 낮 시간, 다른 날이면 그날 9~21시 기준 */
export function dayContext(w, date, previewCode = null) {
  const day = w.days.find((d) => d.date === date) || w.days[0];
  const isToday = date === w.today;
  const nowHour = isToday ? +w.now.time.slice(11, 13) : 0;
  const out = w.hours.filter((h) => h.date === date && h.hour >= Math.max(9, isToday ? nowHour : 9) && h.hour <= 21);
  const span = out.length ? out : w.hours.filter((h) => h.date === date);
  const feels = span.reduce((s, h) => s + h.feels, 0) / span.length;
  const wetHours = span.filter((h) => h.pop >= 50);
  const code = previewCode ?? (isToday ? w.now.code : day.code);
  const d = describe(code);
  const preview = previewCode != null;
  const wet = preview ? ['rainy', 'stormy'].includes(d.theme) : wetHours.length > 0 || ['rainy', 'stormy'].includes(d.theme);
  const snow = preview ? d.theme === 'snowy' : d.theme === 'snowy' || span.some((h) => describe(h.code).theme === 'snowy' && h.pop >= 40);
  return {
    date, isToday, preview, code, ...d,
    feels, min: day.min, max: day.max, gap: day.max - day.min,
    pop: day.pop, wetHours, wet, snow,
    wind: Math.max(...span.map((h) => h.wind)),
    uv: day.uv,
  };
}

/* ───────── 옷차림: 체감온도 구간 ───────── */
const BANDS = [
  { from: 28, title: '가장 얇게', outer: '없음', top: '민소매 · 반팔', bottom: '반바지 · 린넨 팬츠', shoes: '샌들' },
  { from: 23, title: '반팔이면 충분해요', outer: '없음', top: '반팔 · 얇은 셔츠', bottom: '반바지 · 면바지', shoes: '스니커즈 · 로퍼' },
  { from: 20, title: '긴팔 한 장', outer: '얇은 가디건', top: '긴팔 티 · 셔츠', bottom: '면바지 · 청바지', shoes: '스니커즈' },
  { from: 17, title: '가디건을 걸치세요', outer: '가디건 · 셔켓', top: '얇은 니트 · 맨투맨', bottom: '청바지 · 슬랙스', shoes: '스니커즈' },
  { from: 12, title: '자켓이 필요해요', outer: '자켓 · 트렌치코트', top: '니트 · 맨투맨', bottom: '청바지 · 슬랙스', shoes: '스니커즈 · 로퍼' },
  { from: 9, title: '트렌치코트 날씨', outer: '트렌치코트 · 야상', top: '니트 · 후드티', bottom: '청바지 · 두꺼운 슬랙스', shoes: '스니커즈 · 첼시부츠' },
  { from: 5, title: '코트를 입으세요', outer: '울 코트 · 가죽자켓', top: '니트 + 발열 내의', bottom: '기모 바지', shoes: '부츠' },
  { from: -99, title: '패딩을 꺼낼 날씨', outer: '패딩 · 두꺼운 코트', top: '니트 + 발열 내의', bottom: '기모 바지', shoes: '방한 부츠' },
];
export const BAND_SCALE = [-5, 5, 9, 12, 17, 20, 23, 28, 33];

export function outfit(ctx) {
  const t = ctx.feels;
  const band = BANDS.find((b) => t >= b.from);
  const extras = [];
  if (ctx.wet) extras.push({ k: '우산', why: ctx.wetHours.length ? `${hourLabel(ctx.wetHours[0].hour)}부터 강수확률 ${ctx.wetHours[0].pop}%` : '비 예보' });
  if (ctx.snow) extras.push({ k: '미끄럼 방지 신발', why: '눈 예보' });
  if (t <= 2) extras.push({ k: '장갑 · 목도리', why: `체감 ${round(t)}°` });
  if (ctx.wind >= 7) extras.push({ k: '바람막이 · 후드', why: `바람 최대 ${round(ctx.wind)}m/s` });
  if (ctx.gap >= 10) extras.push({ k: '벗기 쉬운 겉옷', why: `일교차 ${round(ctx.gap)}°` });
  if (ctx.uv >= 6 && !ctx.wet) extras.push({ k: '선크림 · 모자', why: `자외선 지수 ${round(ctx.uv)}` });

  const looks = rank(catalog.looks, ctx.date + 'look', (l) => {
    const [lo, hi] = l.range;
    const dist = t < lo ? lo - t : t > hi ? t - hi : 0;
    return (dist === 0 ? 6 : -dist) + (ctx.wet && l.rain ? 3 : 0) + (l.theme === ctx.theme ? 1 : 0);
  }).slice(0, 3);

  return { band, extras, looks };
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
  const why = ctx.wet ? '비 소식이 있어서 부침개 · 국물 쪽으로'
    : cold ? `체감 ${round(ctx.feels)}°라 따뜻한 국물 위주로`
    : hot ? `체감 ${round(ctx.feels)}°라 시원한 쪽으로`
    : '덥지도 춥지도 않아서 가볍게';
  return { list, why };
}

/* ───────── 할 것 ───────── */
export function activities(ctx) {
  const t = ctx.feels;
  const outdoorOk = !ctx.wet && !['stormy', 'dusty'].includes(ctx.theme) && t >= 2 && t <= 31;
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
  const why = ctx.snow ? '눈이 오니까 눈 올 때만 할 수 있는 것부터'
    : ctx.wet ? '비 예보가 있어서 실내 위주로'
    : ctx.theme === 'dusty' ? '공기가 뿌예서 실내 위주로'
    : !outdoorOk && t < 2 ? `체감 ${round(t)}°라 오래 밖에 있기 힘들어서 실내 위주로`
    : outdoorOk ? '밖에 있기 괜찮은 날이라 야외 위주로'
    : '실내 위주로';
  return { list, why, outdoorOk };
}

/* ───────── 들을 것 ───────── */
export function tracks(ctx, isDay) {
  const pool = catalog.music[ctx.theme] || catalog.music.cloudy;
  return rank(pool, ctx.date + ctx.theme + (isDay ? 'd' : 'n'), () => 0).slice(0, 6);
}

/* ───────── 하루 요약 문장 ───────── */
export function summary(w, ctx) {
  const lines = [];
  if (ctx.isToday && !ctx.preview) {
    if (w.yesterday) {
      const diff = round(w.now.temp - w.yesterday.temp);
      lines.push(diff === 0 ? '어제 이 시간과 기온이 같아요.' : `어제 이 시간보다 ${Math.abs(diff)}° ${diff > 0 ? '높아요' : '낮아요'}.`);
    }
    const nowIdx = w.nowIndex;
    const next = w.hours.slice(nowIdx + 1, nowIdx + 13).find((h) => h.pop >= 50);
    const nowWet = ['rainy', 'stormy', 'snowy'].includes(describe(w.now.code).theme);
    if (nowWet) {
      const stop = w.hours.slice(nowIdx + 1, nowIdx + 13).find((h) => h.pop < 30);
      lines.push(stop ? `${hourLabel(stop.hour)}쯤 그칠 것 같아요.` : '오늘 안에는 그치지 않을 것 같아요.');
    } else if (next) {
      const kind = describe(next.code).theme === 'snowy' ? '눈' : '비';
      lines.push(`${hourLabel(next.hour)}부터 ${kind} 소식이 있어요. 강수확률 ${next.pop}%.`);
    } else {
      lines.push('앞으로 12시간 동안 비 소식은 없어요.');
    }
  } else {
    if (ctx.pop >= 50) lines.push(`강수확률이 최대 ${ctx.pop}%예요.`);
    else lines.push('비 소식은 거의 없어요.');
  }
  if (ctx.gap >= 10) lines.push(`일교차가 ${round(ctx.gap)}°나 돼요.`);
  return lines;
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
