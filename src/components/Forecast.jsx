import Icon from './Icon.jsx';
import { describe, dayName, round } from '../lib/weather.js';

const COLUMN = 58;

/* 시간별: 시각 · 아이콘 · 강수확률(있을 때만) · 기온 */
export function Hourly({ w, date }) {
  const today = date === w.today;
  const hours = today ? w.hours.slice(w.nowIndex, w.nowIndex + 25) : w.hours.filter((h) => h.date === date);
  if (today && hours.length) hours[0] = { ...hours[0], temp: w.now.temp, code: w.now.code, day: w.now.day };
  const day = w.days.find((d) => d.date === date);

  // 해 뜨고 지는 시각을 시간 열 사이에 끼워 넣는다
  const marks = [];
  for (const d of w.days) {
    for (const [kind, t] of [['sunrise', d.sunrise], ['sunset', d.sunset]]) {
      if (t) marks.push({ kind, time: t, key: t.slice(0, 13) });
    }
  }

  const items = [];
  hours.forEach((h, i) => {
    items.push({ type: 'h', h, i });
    const mark = marks.find((m) => m.key === h.time.slice(0, 13));
    if (mark && (i > 0 || mark.time > h.time)) items.push({ type: 'm', mark });
  });

  return (
    <div className="hourly" tabIndex={0} role="region" aria-label="시간별 예보, 옆으로 스크롤">
      <ol className="hourly-list">
        {items.map((it) => {
          if (it.type === 'm') {
            const rise = it.mark.kind === 'sunrise';
            return (
              <li className="hour hour-mark" key={it.mark.time} style={{ width: COLUMN }}>
                <span className="hour-time">{it.mark.time.slice(11, 16)}</span>
                <span className="hour-icon"><Icon name="sunrise" size={22} /></span>
                <span className="hour-pop" />
                <span className="hour-temp">{rise ? '일출' : '일몰'}</span>
              </li>
            );
          }
          const { h, i } = it;
          const desc = describe(h.code);
          const label = today && i === 0 ? '지금' : h.hour === 0 && today ? `${+h.date.slice(5, 7)}/${+h.date.slice(8, 10)}` : `${h.hour}시`;
          return (
            <li className={'hour' + (today && i === 0 ? ' now' : '')} key={h.time} style={{ width: COLUMN }}>
              <span className="hour-time">{label}</span>
              <span className="hour-icon" title={desc.label}>
                <Icon name={desc.icon} day={h.day} size={24} /><span className="sr-only">{desc.label}</span>
              </span>
              <span className="hour-pop">{h.pop >= 20 ? `${h.pop}%` : ''}</span>
              <span className="hour-temp">{round(h.temp)}°</span>
            </li>
          );
        })}
      </ol>
      {!hours.length && day && <p className="muted">시간별 자료가 없어요.</p>}
    </div>
  );
}

/* 주간: 요일 · 아이콘 · 강수확률 · 최저 — 범위 막대 — 최고 */
export function Weekly({ w, onSelect, limit }) {
  const days = limit ? w.days.slice(0, limit) : w.days;
  const low = Math.min(...w.days.map((d) => d.min));
  const high = Math.max(...w.days.map((d) => d.max));
  const pos = (t) => ((t - low) / (high - low || 1)) * 100;
  const nowPos = pos(w.now.temp);

  return (
    <ol className="weekly">
      {days.map((d) => {
        const desc = describe(d.code);
        const isToday = d.date === w.today;
        return (
          <li key={d.date}>
            <button className="day" type="button" onClick={() => onSelect(d.date)}>
              <span className="day-name">{dayName(d.date, w.today)}</span>
              <span className="day-icon" title={desc.label}>
                <Icon name={desc.icon} size={24} />
                <span className="day-pop">{d.pop >= 20 ? `${d.pop}%` : ''}</span>
                <span className="sr-only">{desc.label}, 최대 강수확률 {d.pop ?? 0}%</span>
              </span>
              <span className="day-min"><span className="sr-only">최저 </span>{round(d.min)}°</span>
              <span className="day-range" aria-hidden="true">
                <i style={{ left: pos(d.min) + '%', width: Math.max(4, pos(d.max) - pos(d.min)) + '%' }} />
                {isToday && <b style={{ left: `calc(${Math.min(100, Math.max(0, nowPos))}% - 3px)` }} />}
              </span>
              <span className="day-max"><span className="sr-only">최고 </span>{round(d.max)}°</span>
              <Icon name="chevron" size={16} className="day-go" />
            </button>
          </li>
        );
      })}
    </ol>
  );
}
