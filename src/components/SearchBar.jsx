import { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { searchPlace } from '../lib/geo.js';
import { describe, dayName, PREVIEWS, round } from '../lib/weather.js';

/* 상단 검색바: 지역 · 날짜 · 날씨 세 칸 + 현재 위치 버튼
   칸을 누르면 바로 아래에 패널이 열린다. 패널은 한 번에 하나만 */
export default function SearchBar({ loc, w, date, preview, onPlace, onDate, onPreview, onLocate, locating }) {
  const [open, setOpen] = useState(null); // 'place' | 'date' | 'mood'
  const box = useRef(null);

  useEffect(() => {
    if (!open) return;
    const off = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(null); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(null); };
    document.addEventListener('mousedown', off);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc); };
  }, [open]);

  const toggle = (k) => setOpen((v) => (v === k ? null : k));
  const placeName = [loc.name, loc.sub].filter(Boolean).join(' ');
  const dateText = w && date ? `${dayName(date, w.today)} · ${+date.slice(5, 7)}월 ${+date.slice(8, 10)}일` : '오늘';
  const moodText = preview == null ? '실제 날씨' : `${describe(preview).label} 미리보기`;

  return (
    <div className={'search' + (open ? ' is-open' : '')} ref={box}>
      <div className="search-pill" role="group" aria-label="지역, 날짜, 날씨 선택">
        <button className={'seg' + (open === 'place' ? ' on' : '')} onClick={() => toggle('place')} aria-expanded={open === 'place'}>
          <span className="seg-label">지역</span>
          <span className="seg-value">{placeName}</span>
        </button>
        <span className="seg-div" aria-hidden="true" />
        <button className={'seg' + (open === 'date' ? ' on' : '')} onClick={() => toggle('date')} aria-expanded={open === 'date'} disabled={!w}>
          <span className="seg-label">날짜</span>
          <span className="seg-value">{dateText}</span>
        </button>
        <span className="seg-div" aria-hidden="true" />
        <button className={'seg' + (open === 'mood' ? ' on' : '') + (preview != null ? ' is-preview' : '')} onClick={() => toggle('mood')} aria-expanded={open === 'mood'}>
          <span className="seg-label">날씨</span>
          <span className="seg-value">{moodText}</span>
        </button>
        <button className="orb" onClick={onLocate} disabled={locating} aria-label="현재 위치로 보기" title="현재 위치로 보기">
          <Icon name="locate" size={20} />
        </button>
      </div>

      {open === 'place' && <PlacePanel onPick={(p) => { onPlace(p); setOpen(null); }} onLocate={() => { onLocate(); setOpen(null); }} locating={locating} />}

      {open === 'date' && w && (
        <div className="panel panel-date" role="dialog" aria-label="날짜 고르기">
          <p className="panel-title">어느 날 추천을 볼까요?</p>
          <ol className="date-row">
            {w.days.map((d) => {
              const desc = describe(d.code);
              const on = d.date === date;
              return (
                <li key={d.date}>
                  <button className={'date-cell' + (on ? ' on' : '')} aria-pressed={on} onClick={() => { onDate(d.date); setOpen(null); }}>
                    <span className="dc-day">{dayName(d.date, w.today).replace('요일', '')}</span>
                    <span className="dc-num">{+d.date.slice(8, 10)}</span>
                    <Icon name={desc.icon} size={20} />
                    <span className="dc-temp">{round(d.min)}° / {round(d.max)}°</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {open === 'mood' && (
        <div className="panel panel-mood" role="dialog" aria-label="날씨 바꿔 보기">
          <p className="panel-title">다른 날씨였다면 뭘 추천할까요?</p>
          <p className="panel-note">기온은 그대로 두고 날씨만 바꿔서 추천을 다시 골라요.</p>
          <div className="mood-grid">
            <button className={'mood' + (preview == null ? ' on' : '')} onClick={() => { onPreview(null); setOpen(null); }}>
              <Icon name="pin" size={22} /><span>실제 날씨</span>
            </button>
            {PREVIEWS.map((p) => (
              <button key={p.code} className={'mood' + (preview === p.code ? ' on' : '')} onClick={() => { onPreview(p.code); setOpen(null); }}>
                <Icon name={describe(p.code).icon} size={22} /><span>{p.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function PlacePanel({ onPick, onLocate, locating }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const input = useRef(null);

  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => {
    setRes([]); setFailed(false);
    if (q.trim().length < 2) { setBusy(false); return; }
    let alive = true;
    setBusy(true);
    const t = setTimeout(async () => {
      try { const r = await searchPlace(q.trim()); if (alive) setRes(r); }
      catch { if (alive) setFailed(true); }
      finally { if (alive) setBusy(false); }
    }, 300);
    return () => { alive = false; clearTimeout(t); };
  }, [q]);

  const quick = ['서울', '부산', '대구', '인천', '광주', '대전', '제주'];

  return (
    <div className="panel panel-place" role="dialog" aria-label="지역 바꾸기">
      <label className="field">
        <Icon name="search" size={18} />
        <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="도시나 동네 이름 (두 글자 이상)" aria-label="지역 이름" />
      </label>
      <button className="row-btn" onClick={onLocate} disabled={locating}>
        <span className="row-ico"><Icon name="locate" size={18} /></span>
        <span><b>{locating ? '위치 찾는 중' : '현재 위치 사용'}</b><small>브라우저 위치 권한이 필요해요</small></span>
      </button>
      {q.trim().length >= 2 ? (
        <ul className="results">
          {busy && !res.length && <li className="muted">찾는 중</li>}
          {!busy && !res.length && <li className="muted">{failed ? '검색이 잠시 안 돼요. 다시 시도해 주세요.' : '검색 결과가 없어요.'}</li>}
          {res.map((r) => (
            <li key={`${r.lat},${r.lon}`}>
              <button className="row-btn" onClick={() => onPick(r)}>
                <span className="row-ico"><Icon name="pin" size={18} /></span>
                <span><b>{r.name}</b><small>{r.sub}</small></span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="quick">
          <p className="panel-note">자주 찾는 지역</p>
          <div className="quick-chips">
            {quick.map((c) => <button key={c} className="pill" onClick={() => setQ(c)}>{c}</button>)}
          </div>
        </div>
      )}
    </div>
  );
}
