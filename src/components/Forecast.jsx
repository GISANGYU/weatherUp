import { useState } from 'react';
import Icon from './Icon.jsx';
import { describe, dayName, round } from '../lib/weather.js';

const COLUMN = 54;
const GRAPH_HEIGHT = 42;

export function Hourly({ w, date }) {
  const [metric, setMetric] = useState('temp');
  const today = date === w.today;
  const hours = today ? w.hours.slice(w.nowIndex, w.nowIndex + 24) : w.hours.filter((h) => h.date === date);
  if (today && hours.length) {
    const [first] = hours;
    hours[0] = { ...first, temp: w.now.temp, code: w.now.code, day: w.now.day };
  }
  const temps = hours.map((h) => h.temp);
  const high = Math.max(...temps);
  const low = Math.min(...temps);
  const y = (temp) => high === low ? GRAPH_HEIGHT / 2 : 5 + (1 - (temp - low) / (high - low)) * (GRAPH_HEIGHT - 10);
  const x = (index) => index * COLUMN + COLUMN / 2;
  const width = hours.length * COLUMN;

  return (
    <>
      <div className="panel-title hourly-title">
        <div><h2>{today ? '시간별 예보' : `${dayName(date, w.today)} 시간별 예보`}</h2>
          {today && <span>지금부터 24시간</span>}
        </div>
        <div className="metric" role="group" aria-label="그래프 항목">
          <button type="button" aria-pressed={metric === 'temp'} onClick={() => setMetric('temp')}>기온</button>
          <button type="button" aria-pressed={metric === 'pop'} onClick={() => setMetric('pop')}>강수확률</button>
        </div>
      </div>
      <div className="hourly" tabIndex={0} role="region" aria-label="옆으로 스크롤하여 시간별 예보 보기">
        <div className="hourly-track" style={{ width }}>
          <ol className="hourly-list">
            {hours.map((h, i) => {
              const desc = describe(h.code);
              const showDate = today && i > 0 && h.hour === 0;
              return (
                <li className={'hour' + (showDate ? ' new-day' : '')} key={h.time} style={{ width: COLUMN }}>
                  <span className="hour-time">{today && i === 0 ? '지금' : showDate ? `${+h.date.slice(5, 7)}/${+h.date.slice(8, 10)}` : `${h.hour}시`}</span>
                  <span className="hour-icon" title={desc.label}><Icon name={desc.icon} day={h.day} size={22} /><span className="sr-only">{desc.label}</span></span>
                  <span className="hour-value">{metric === 'temp' ? `${round(h.temp)}°` : h.pop == null ? '–' : `${h.pop}%`}</span>
                  <span className="hour-graph" aria-hidden="true">
                    {metric === 'pop' && h.pop != null && <i style={{ height: h.pop + '%' }} />}
                  </span>
                </li>
              );
            })}
          </ol>
          {metric === 'temp' && (
            <svg className="hourly-line" width={width} height={GRAPH_HEIGHT} aria-hidden="true">
              <polyline points={hours.map((h, i) => `${x(i)},${y(h.temp)}`).join(' ')} />
              {hours.map((h, i) => <circle key={h.time} cx={x(i)} cy={y(h.temp)} r="2.6" />)}
            </svg>
          )}
        </div>
      </div>
    </>
  );
}

export function Weekly({ w, selected, onSelect }) {
  const low = Math.min(...w.days.map((d) => d.min));
  const high = Math.max(...w.days.map((d) => d.max));
  const position = (temp) => (temp - low) / (high - low || 1) * 100;

  return (
    <ol className="weekly">
      {w.days.map((d) => {
        const desc = describe(d.code);
        return (
          <li key={d.date}>
            <button className="day" type="button" onClick={() => onSelect(d.date)} aria-pressed={d.date === selected}>
              <span className="day-name">{dayName(d.date, w.today)}<small>{+d.date.slice(5, 7)}/{+d.date.slice(8, 10)}</small></span>
              <span className="day-icon" title={desc.label}><Icon name={desc.icon} size={23} /><span className="sr-only">{desc.label}</span></span>
              <span className="day-pop" title="최대 강수확률"><span className="sr-only">최대 강수확률 </span>{d.pop == null ? '–' : `${d.pop}%`}</span>
              <span className="day-min">{round(d.min)}°</span>
              <span className="day-range" aria-hidden="true"><i style={{ left: position(d.min) + '%', width: position(d.max) - position(d.min) + '%' }} /></span>
              <span className="day-max">{round(d.max)}°</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
