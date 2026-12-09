import Icon from './Icon.jsx';
import { Hourly, Weekly } from './Forecast.jsx';
import { describe, round } from '../lib/weather.js';
import Feedback from './Feedback.jsx';

/* 오늘 화면: 지역 · 기온 → 한 줄 브리핑 → 옷차림 → 시간별 → 주간 미리보기 → 상세 */
export function Hero({ place, w, label, brief, updated, preview }) {
  const now = describe(w.now.code);
  const day = w.days[0];
  return (
    <section className="hero" aria-label={`${place.name} 지금 날씨`}>
      <p className="hero-place">
        {place.source === 'gps' && <Icon name="locate" size={14} />}
        {place.name}{place.sub ? <small> {place.sub}</small> : null}
      </p>
      <p className="hero-temp">{round(w.now.temp)}<span>°</span></p>
      <p className="hero-cond">{preview ? `${label} 미리보기` : now.label}</p>
      <p className="hero-range">최고 {round(day.max)}° · 최저 {round(day.min)}°</p>
      {brief && <p className={'hero-brief' + (brief.head.tone === 'wet' ? ' wet' : '')}>{brief.head.text}</p>}
      {updated && <p className="hero-updated">{updated}</p>}
    </section>
  );
}

export function OutfitCard({ ctx, data, onMore, feedback }) {
  const { band, bandIndex, extras } = data;
  const period = ctx.period && (ctx.period[0] === ctx.period[1] ? `${ctx.period[0]}시` : `${ctx.period[0]}~${ctx.period[1]}시`);
  const rows = [['겉옷', band.outer], ['상의', band.top], ['하의', band.bottom], ['신발', band.shoes]];
  return (
    <section className="card outfit" aria-labelledby="h-outfit">
      <header className="card-head">
        <h2 id="h-outfit"><Icon name="shirt" size={16} />{ctx.isToday ? '오늘 옷차림' : '옷차림'}</h2>
        <span>{period ? `${period} ` : ''}체감 {round(ctx.feels)}°{ctx.offset ? ` (보정 ${ctx.offset > 0 ? '+' : ''}${ctx.offset}°)` : ''}</span>
      </header>
      <p className="outfit-title">{band.title}</p>
      <dl className="outfit-rows">
        {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      {extras.length > 0 && (
        <ul className="bring" aria-label="챙길 것">
          {extras.map((e) => (
            <li key={e.k}><b>{e.k}</b><span>{e.why}</span></li>
          ))}
        </ul>
      )}
      {onMore && <button className="card-more" onClick={onMore}>비슷한 코디 보기<Icon name="chevron" size={14} /></button>}
      {feedback && (
        <Feedback day={feedback.day} region={feedback.region} feels={ctx.feels - (ctx.offset || 0)} band={bandIndex}
          onOffset={feedback.onOffset} />
      )}
    </section>
  );
}

export function HourlyCard({ w, brief }) {
  return (
    <section className="card" aria-labelledby="h-hourly">
      <header className="card-head">
        <h2 id="h-hourly"><Icon name="clear" size={16} />시간별 예보</h2>
      </header>
      {brief?.sub && <p className="card-lead">{brief.sub.text}</p>}
      <Hourly w={w} date={w.today} />
    </section>
  );
}

export function WeekCard({ w, onSelect, onAll }) {
  return (
    <section className="card" aria-labelledby="h-week">
      <header className="card-head">
        <h2 id="h-week"><Icon name="calendar" size={16} />7일 예보</h2>
        {onAll && <button className="card-link" onClick={onAll}>전체<Icon name="chevron" size={14} /></button>}
      </header>
      <Weekly w={w} onSelect={onSelect} limit={onAll ? 4 : undefined} />
    </section>
  );
}

const uvLevel = (uv) => (uv < 3 ? '낮음' : uv < 6 ? '보통' : uv < 8 ? '높음' : uv < 11 ? '매우 높음' : '위험');

export function Details({ w }) {
  const n = w.now;
  const d = w.days[0];
  const diff = round(n.feels) - round(n.temp);
  const todayRain = w.hours.filter((h) => h.date === w.today).reduce((s, h) => s + (h.rain || 0), 0);
  const tomorrow = w.days[1];
  const tiles = [
    {
      k: '체감온도', icon: 'thermo', v: `${round(n.feels)}°`,
      note: diff === 0 ? '실제 기온과 비슷해요' : `실제보다 ${Math.abs(diff)}° ${diff < 0 ? '낮게' : '높게'} 느껴져요`,
    },
    {
      k: '습도', icon: 'drop', v: `${n.humidity}%`,
      note: n.humidity >= 70 ? '습해요' : n.humidity <= 30 ? '건조해요. 보습에 신경 쓰세요' : '쾌적한 편이에요',
    },
    {
      k: '바람', icon: 'wind', v: `${round(n.wind)}`, unit: 'm/s',
      note: `오늘 최대 ${round(d.wind)}m/s${d.wind >= 9 ? ' · 강함' : ''}`,
    },
    {
      k: '자외선', icon: 'uv', v: `${round(d.uv)}`, unit: uvLevel(d.uv),
      note: d.uv >= 6 ? '한낮 외출 땐 선크림' : '오늘 최고 기준',
      meter: Math.min(1, d.uv / 11),
    },
    {
      k: '강수량', icon: 'umbrella', v: `${todayRain < 1 && todayRain > 0 ? todayRain.toFixed(1) : round(todayRain)}`, unit: 'mm',
      note: tomorrow ? `내일 예상 ${tomorrow.rain < 1 && tomorrow.rain > 0 ? tomorrow.rain.toFixed(1) : round(tomorrow.rain)}mm` : '오늘 합계',
    },
    {
      k: '일출 · 일몰', icon: 'sunrise', v: d.sunrise?.slice(11, 16) ?? '–',
      note: `일몰 ${d.sunset?.slice(11, 16) ?? '–'}`,
    },
  ];
  return (
    <section className="tiles" aria-label="상세 날씨">
      {tiles.map((t) => (
        <div className="tile" key={t.k}>
          <p className="tile-k"><Icon name={t.icon} size={14} />{t.k}</p>
          <p className="tile-v">{t.v}{t.unit && <small>{t.unit}</small>}</p>
          {t.meter != null && <span className="tile-meter" aria-hidden="true"><i style={{ left: `calc(${t.meter * 100}% - 4px)` }} /></span>}
          <p className="tile-note">{t.note}</p>
        </div>
      ))}
    </section>
  );
}
