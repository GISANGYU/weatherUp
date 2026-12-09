import { describe, hourLabel, round } from './weather.js';

/* 한 줄 브리핑
   앞으로 24시간 시간별 예보를 읽어 문장 후보를 만들고, 우선순위가 높은 것 두 개를 고른다.
   head = 홈 맨 위 한 줄, sub = 그 아래 보조 문장 */

const wetKind = (h) => (describe(h.code).theme === 'snowy' ? '눈' : '비');
const isWet = (h) => (h.pop ?? 0) >= 50 || h.rain >= 0.2 || ['rainy', 'stormy', 'snowy'].includes(describe(h.code).theme) && (h.pop ?? 0) >= 30;

export function briefing(w) {
  const today = w.today;
  const when = (h) => (h.date !== today ? '내일 ' : '') + hourLabel(h.hour);
  // 지금 시각이 든 칸부터 24시간 (옷차림 추천의 우산 판단과 같은 범위)
  const next = w.hours.slice(w.nowIndex, w.nowIndex + 24);
  const nowWet = w.now.rain > 0 || ['rainy', 'stormy', 'snowy'].includes(describe(w.now.code).theme);
  const day = w.days[0];
  const tomorrow = w.days[1];
  const lines = [];

  // 1. 지금 내리는 중: 언제 그치는지
  if (nowWet) {
    const kind = describe(w.now.code).theme === 'snowy' ? '눈' : '비';
    const stop = next.slice(1).find((h) => !isWet(h));
    lines.push({
      p: 100,
      text: stop
        ? `${kind === '눈' ? '눈은' : '비는'} ${when(stop)}쯤 그쳐요`
        : `${kind === '눈' ? '눈이' : '비가'} 내일까지 이어져요`,
      tone: 'wet',
    });
  } else {
    // 2. 곧 내림: 시작과 끝
    const startIdx = next.findIndex(isWet);
    if (startIdx >= 0 && startIdx < 18) {
      const start = next[startIdx];
      const kind = wetKind(start);
      const endRel = next.slice(startIdx).findIndex((h) => !isWet(h));
      const end = endRel > 0 ? next[startIdx + endRel] : null;
      const from = startIdx === 0 ? '곧' : `${when(start)}부터`;
      const span = end ? `${from === '곧' ? '지금부터' : from} ${end.date === start.date ? hourLabel(end.hour) : when(end)}까지` : from;
      lines.push({
        p: 90,
        text: `${span} ${kind} 소식, ${kind === '눈' ? '미끄럼에 조심하세요' : '우산 챙기세요'}`,
        tone: 'wet',
      });
    }
  }

  // 3. 어제보다 크게 달라짐
  if (w.yesterday) {
    const diff = w.now.temp - w.yesterday.temp;
    if (Math.abs(diff) >= 4) {
      lines.push({
        p: 70,
        text: `어제 이맘때보다 ${Math.abs(round(diff))}° ${diff > 0 ? '따뜻해요' : '추워요'}${diff < 0 ? '. 한 겹 더 입으세요' : ''}`,
      });
    }
  }

  // 4. 내일 아침 기온 급변
  if (tomorrow && Math.abs(tomorrow.min - day.min) >= 4) {
    const d = tomorrow.min - day.min;
    lines.push({ p: 55, text: `내일 아침은 오늘보다 ${Math.abs(round(d))}° ${d > 0 ? '덜 추워요' : '더 추워요'}` });
  }

  // 5. 일교차
  const gap = day.max - day.min;
  if (gap >= 10) lines.push({ p: 60, text: `일교차가 ${round(gap)}°예요. 아침저녁엔 겉옷이 필요해요` });

  // 6. 바람
  const windMax = Math.max(...next.slice(0, 12).map((h) => h.wind));
  if (windMax >= 8) lines.push({ p: 65, text: `바람이 강해요. 최대 ${round(windMax)}m/s` });

  // 7. 자외선 (낮이고 비 없을 때)
  if (w.now.day && day.uv >= 6 && !nowWet) lines.push({ p: 50, text: `자외선 지수 ${round(day.uv)}, 한낮엔 그늘로 다니세요` });

  // 8. 체감이 실제와 많이 다름
  if (Math.abs(w.now.feels - w.now.temp) >= 4) {
    lines.push({ p: 45, text: `바람 때문에 체감온도는 ${round(w.now.feels)}°예요` });
  }

  // 기본 문장
  if (!lines.some((l) => l.tone === 'wet')) {
    const peak = Math.max(0, ...next.map((h) => h.pop ?? 0));
    lines.push({
      p: 10,
      text: w.now.day
        ? `${describe(day.code).label}, 앞으로 24시간 비 소식 없어요${peak ? ` (강수확률 최대 ${peak}%)` : ''}`
        : `밤사이 ${round(Math.min(...next.slice(0, 10).map((h) => h.temp)))}°까지 내려가요`,
    });
  }

  lines.sort((a, b) => b.p - a.p);
  return { head: lines[0], sub: lines[1] || null };
}
