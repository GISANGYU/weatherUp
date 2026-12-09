import { useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import { dayName, round } from '../lib/weather.js';
import { useMusic } from '../lib/music.jsx';

const img = (path) => import.meta.env.BASE_URL + path;
const mapSearch = (q) => `https://map.naver.com/p/search/${encodeURIComponent(q)}`;

/* 추천 탭: 날짜 고르기 → 코디 · 먹을 것 · 할 것 · 음악 */
export default function Picks({ w, date, onDate, ctx, look, food, act, music, placeName }) {
  return (
    <div className="picks">
      <div className="chips" role="tablist" aria-label="추천 날짜">
        {w.days.map((d) => (
          <button key={d.date} role="tab" aria-selected={d.date === date} className="chip" onClick={() => onDate(d.date)}>
            {dayName(d.date, w.today)}
          </button>
        ))}
      </div>
      <p className="picks-lead">
        {ctx.label} · 체감 {round(ctx.feels)}°{ctx.wet ? ' · 비 소식' : ''} 기준으로 골랐어요
      </p>

      <Row title="코디" icon="shirt" note={look.band.title}>
        {look.looks.map((l) => (
          <Photo key={l.id} href={l.url} src={l.img} tall title={l.items.slice(0, 2).join(' + ')} sub={l.brand} />
        ))}
      </Row>

      <Row title="먹을 것" icon="bowl" note={food.why}>
        {food.list.slice(0, 5).map((f) => (
          <Photo key={f.id} href={mapSearch(`${placeName} ${f.title}`)} src={f.img} title={f.title}
            sub={f.items.slice(0, 2).join(' · ')} badge={f.rain ? '비 오는 날' : f.temp === 'W' ? '따뜻한' : f.temp === 'C' ? '시원한' : null} />
        ))}
      </Row>

      <Row title="할 것" icon="walk" note={act.why}>
        {act.list.map((a) => {
          const title = ACTIVITY_NAMES[a.id] || a.title;
          const atHome = HOME_ACTIVITIES.has(a.id);
          const meta = a.meta ? [a.meta.duration, a.meta.cost].filter((x) => x && x !== '자유').join(' · ') : '';
          return (
            <Photo key={a.id} src={a.img} title={title} sub={meta || a.items.join(' · ')}
              badge={atHome ? '집에서' : a.place.startsWith('O') ? '야외' : '실내'}
              href={atHome ? `https://www.google.com/search?q=${encodeURIComponent(title)}` : mapSearch(`${placeName} ${title}`)} />
          );
        })}
      </Row>

      <section className="card" aria-labelledby="h-music">
        <header className="card-head">
          <h2 id="h-music"><Icon name="note" size={16} />들을 것</h2>
          <span>누르면 바로 재생</span>
        </header>
        <ul className="tracks">
          {music.map((m) => <Track key={m.title + m.artist} m={m} />)}
        </ul>
      </section>
    </div>
  );
}

function Row({ title, icon, note, children }) {
  return (
    <section className="row" aria-label={title}>
      <header className="row-head">
        <h2><Icon name={icon} size={16} />{title}</h2>
        {note && <span>{note}</span>}
      </header>
      <ul className="row-list">{children}</ul>
    </section>
  );
}

function Photo({ href, src, title, sub, badge, tall }) {
  return (
    <li className={'photo' + (tall ? ' tall' : '')}>
      <a href={href} target="_blank" rel="noreferrer">
        <span className="photo-img">
          <img src={img(src)} alt="" loading="lazy" />
          {badge && <em>{badge}</em>}
        </span>
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </a>
    </li>
  );
}

const ACTIVITY_NAMES = {
  sa1: '자전거 타기', sa3: '공원에서 달리기', sa7: '카약 체험',
  pca1: '한옥 골목 산책', pca2: '카페 방문', pca3: '공원 피크닉',
  pca4: '전통시장 구경', pca5: '자전거 타기', pca6: '골목 맛집 방문',
  pca7: '한옥마을 산책', pca8: '전통시장 구경', pca9: '독립서점 방문',
  pca10: '둘레길 걷기', pca11: '공원 산책', pca12: '전시 관람',
  dua1: '미술관 관람', dua2: '대형 서점', dua11: '복합 쇼핑몰', dua12: '전시 관람',
};
const HOME_ACTIVITIES = new Set(['ca3', 'ca10', 'rai3', 'rai4', 'rai5', 'rai6', 'rai7', 'rai8', 'rai9', 'rai10', 'rai11', 'snoa4']);

/* 앨범 커버: iTunes 검색 API(JSONP). 실패하면 첫 글자 타일 */
const COVER_KEY = 'wu.covers.v2'; // v1은 country=KR 검색 실패로 빈 값만 쌓여서 버림
let coverCache = {};
try { coverCache = JSON.parse(localStorage.getItem(COVER_KEY)) || {}; } catch { /* 무시 */ }
let seq = 0;
function fetchCover(term) {
  if (coverCache[term] !== undefined) return Promise.resolve(coverCache[term]);
  return new Promise((resolve) => {
    const cb = `__wu_cover_${++seq}`;
    const s = document.createElement('script');
    const done = (url) => {
      delete window[cb]; s.remove(); clearTimeout(timer);
      coverCache[term] = url;
      // 실패(null)는 이번 세션에만 기억하고 저장하지 않는다
      if (url) try { localStorage.setItem(COVER_KEY, JSON.stringify(Object.fromEntries(Object.entries(coverCache).filter(([, v]) => v)))); } catch { /* 무시 */ }
      resolve(url);
    };
    const timer = setTimeout(() => done(null), 6000);
    window[cb] = (j) => done(j.results?.[0]?.artworkUrl100?.replace('100x100', '200x200') || null);
    s.onerror = () => done(null);
    s.src = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=1&callback=${cb}`;
    document.head.appendChild(s);
  });
}

function useCover(title, artist) {
  const term = `${artist.split(/ ft\.| &|\(/)[0]} ${title.split('(')[0]}`.trim();
  const [url, setUrl] = useState(coverCache[term] || null);
  useEffect(() => {
    let alive = true;
    fetchCover(term).then((u) => alive && setUrl(u));
    return () => { alive = false; };
  }, [term]);
  return url;
}

function Track({ m }) {
  const { track, paused, play } = useMusic();
  const cover = useCover(m.title, m.artist);
  const id = m.title + '|' + m.artist;
  const on = track?.id === id;
  return (
    <li className={on ? 'on' : ''}>
      <button onClick={() => play({ id, title: m.title, artist: m.artist, link: m.link, cover })} aria-pressed={on && !paused}>
        <span className="tr-cover">{cover ? <img src={cover} alt="" loading="lazy" /> : <em>{m.title[0]}</em>}</span>
        <span className="tr-txt"><b>{m.title}</b><span>{m.artist}{m.genre ? ` · ${m.genre}` : ''}</span></span>
        {on && !paused ? <span className="eq" aria-hidden="true"><i /><i /><i /></span> : <Icon name="play" size={14} className="tr-play" />}
        <span className="sr-only">{on && !paused ? '일시정지' : '재생'}</span>
      </button>
    </li>
  );
}
