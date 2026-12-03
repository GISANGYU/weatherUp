import Icon from './Icon.jsx';
import { describe, dayName, round } from '../lib/weather.js';

/* 시간별: 선택한 날의 시간들. 오늘이면 지금부터 24시간 */
export function Hourly({ w, date }) {
  const hours = date === w.today
    ? w.hours.slice(w.nowIndex, w.nowIndex + 25)
    : w.hours.filter((h) => h.date === date);
  if (!hours.length) return null;
  const temps = hours.map((h) => h.temp);
  const hi = Math.max(...temps), lo = Math.min(...temps);
  const COL = 58, H = 28;
  const y = (t) => (hi === lo ? H / 2 : 4 + (1 - (t - lo) / (hi - lo)) * (H - 8));
  const pts = hours.map((h, i) => `${i * COL + COL / 2},${y(h.temp)}`).join(' ');

  return (
    <div className="hourly" role="list" aria-label="시간별 예보">
      <div className="hourly-track" style={{ width: hours.length * COL }}>
        <svg className="hourly-line" width={hours.length * COL} height={H} aria-hidden="true">
          <polyline points={pts} />
          {hours.map((h, i) => <circle key={h.time} cx={i * COL + COL / 2} cy={y(h.temp)} r="2.2" />)}
        </svg>
        {hours.map((h, i) => {
          const d = describe(h.code);
          const isNow = date === w.today && i === 0;
          const newDay = i > 0 && h.hour === 0;
          return (
            <div className={'hour' + (newDay ? ' new-day' : '')} key={h.time} role="listitem" style={{ width: COL }}>
              <span className="hour-temp">{round(h.temp)}°</span>
              <Icon name={d.icon} day={h.day} size={22} />
              <span className={'hour-pop' + (h.pop >= 50 ? ' wet' : '')}>{h.pop >= 20 ? `${h.pop}%` : ''}</span>
              <span className="hour-time">{isNow ? '지금' : newDay ? dayName(h.date, w.today).replace('요일', '') : `${h.hour}시`}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* 7일: 누르면 아래 추천이 그날 기준으로 바뀜 */
export function Weekly({ w, selected, onSelect }) {
  const lo = Math.min(...w.days.map((d) => d.min));
  const hi = Math.max(...w.days.map((d) => d.max));
  const pct = (t) => ((t - lo) / (hi - lo || 1)) * 100;
  return (
    <ol className="weekly" aria-label="7일 예보">
      {w.days.map((d) => {
        const desc = describe(d.code);
        const on = d.date === selected;
        const md = `${+d.date.slice(5, 7)}.${+d.date.slice(8, 10)}`;
        return (
          <li key={d.date}>
            <button className={'day' + (on ? ' on' : '')} onClick={() => onSelect(d.date)} aria-pressed={on}>
              <span className="day-name">{dayName(d.date, w.today)}<small>{md}</small></span>
              <span className="day-icon" title={desc.label}><Icon name={desc.icon} size={22} /></span>
              <span className={'day-pop' + (d.pop >= 50 ? ' wet' : '')}>{d.pop >= 20 ? `${d.pop}%` : ''}</span>
              <span className="day-min">{round(d.min)}°</span>
              <span className="day-bar"><i style={{ left: pct(d.min) + '%', right: 100 - pct(d.max) + '%' }} /></span>
              <span className="day-max">{round(d.max)}°</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
