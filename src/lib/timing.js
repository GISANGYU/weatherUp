import { hourLabel, round } from './weather.js';

/* 활동하기 좋은 시간대: 그날 시간별 예보에서 조건을 만족하는 가장 긴 연속 구간.
   야외: 낮 · 강수확률 30% 미만 · 체감 5~28° · 바람 8m/s 미만.
   오늘이면 지금 이후만 본다. 2시간 이상 이어질 때만 추천 */
export function bestWindow(w, date, place) {
  if (!place || place[0] !== 'O') return null;
  const nowHour = date === w.today ? +w.now.time.slice(11, 13) : -1;
  const hours = w.hours.filter((h) => h.date === date && h.hour >= Math.max(8, nowHour + 1) && h.hour <= 20);
  const snowOk = place === 'OS';
  const good = (h) => h.day && (h.pop ?? 0) < (snowOk ? 101 : 30) && h.feels >= (place === 'OC' || snowOk ? -10 : 5) && h.feels <= 28 && h.wind < 8;

  let best = null;
  let run = [];
  for (const h of [...hours, null]) {
    if (h && good(h)) { run.push(h); continue; }
    if (run.length >= 2 && (!best || run.length > best.length)) best = run;
    run = [];
  }
  if (!best) return { ok: false, text: hours.length ? `${date === w.today ? '오늘은' : '이날은'} 밖에서 하기 좋은 시간이 없어요` : '남은 낮 시간이 없어요' };
  const from = best[0], to = best.at(-1);
  const pop = Math.max(...best.map((h) => h.pop ?? 0));
  const feels = best.reduce((s, h) => s + h.feels, 0) / best.length;
  return {
    ok: true,
    text: span(from.hour, to.hour + 1),
    detail: `강수확률 최대 ${pop}% · 체감 평균 ${round(feels)}°`,
  };
}

// "오후 1시~4시" · 오전에서 오후로 넘어가면 "오전 10시~오후 1시"
function span(a, b) {
  const A = hourLabel(a), B = hourLabel(b);
  return A.slice(0, 2) === B.slice(0, 2) ? `${A}~${B.slice(3)}` : `${A}~${B}`;
}
