import { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { searchPlace } from '../lib/geo.js';
import { describe, round } from '../lib/weather.js';

/* 장소: 검색 → 추가, 저장한 장소 목록(지금 기온 미리보기), 편집에서 삭제
   모바일은 장소 탭, 데스크톱은 왼쪽 사이드바에 그대로 들어간다 */
export default function Places({ places, active, forecasts, onPick, onAdd, onRemove, onLocate, locating, autoFocus }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const input = useRef(null);

  useEffect(() => { if (autoFocus) input.current?.focus(); }, [autoFocus]);

  // 입력이 멈추고 0.3초 뒤 검색
  useEffect(() => {
    setRes([]);
    setFailed(false);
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

  const searching = q.trim().length >= 2;
  const hasHere = places.some((p) => p.source === 'gps');

  return (
    <div className="places">
      <label className="search">
        <Icon name="search" size={18} />
        <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="도시나 동네 이름" aria-label="장소 검색" />
        {q && <button className="icon-btn" onClick={() => setQ('')} aria-label="검색어 지우기"><Icon name="close" size={16} /></button>}
      </label>

      {searching ? (
        <ul className="results" aria-live="polite">
          {busy && !res.length && <li className="muted">찾는 중</li>}
          {!busy && !res.length && <li className="muted">{failed ? '검색을 완료하지 못했어요. 연결을 확인해 주세요.' : '검색 결과가 없어요.'}</li>}
          {res.map((r) => {
            const added = places.some((p) => Math.abs(p.lat - r.lat) < 0.01 && Math.abs(p.lon - r.lon) < 0.01);
            return (
              <li key={`${r.lat},${r.lon}`}>
                <button onClick={() => { onAdd(r); setQ(''); }}>
                  <span><b>{r.name}</b>{r.sub && <small>{r.sub}</small>}</span>
                  <em>{added ? '보기' : '추가'}</em>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <>
          {!hasHere && (
            <button className="here" onClick={onLocate} disabled={locating}>
              <Icon name="locate" size={18} />
              <span><b>{locating ? '위치 찾는 중' : '현재 위치 사용'}</b><small>지금 있는 곳의 날씨를 맨 위에 둬요</small></span>
            </button>
          )}

          {places.length > 0 && (
            <div className="list-head">
              <h2>내 장소</h2>
              <button className="text-btn" onClick={() => setEditing((v) => !v)}>{editing ? '완료' : '편집'}</button>
            </div>
          )}

          <ul className="place-list">
            {places.map((p) => {
              const f = forecasts[p.id];
              const w = f?.data;
              const d = w && describe(w.now.code);
              return (
                <li key={p.id} className={(p.id === active ? 'on' : '') + (w ? ` t-${d.theme}${w.now.day ? '' : ' night'}` : '')}>
                  <button className="place-card" onClick={() => !editing && onPick(p.id)} aria-current={p.id === active} disabled={editing}>
                    <span className="pc-left">
                      <b>{p.source === 'gps' && <Icon name="locate" size={13} />}{p.source === 'gps' ? '현재 위치' : p.name}</b>
                      <small>{p.source === 'gps' ? [p.name, p.sub].filter(Boolean).join(' ') : p.sub || ' '}</small>
                      <small className="pc-cond">{d ? d.label : f?.error ? '불러오지 못함' : '불러오는 중'}</small>
                    </span>
                    <span className="pc-right">
                      <b>{w ? `${round(w.now.temp)}°` : '–'}</b>
                      {w && <small>최고 {round(w.days[0].max)}° 최저 {round(w.days[0].min)}°</small>}
                    </span>
                  </button>
                  {editing && (
                    <button className="remove" onClick={() => onRemove(p.id)} aria-label={`${p.name} 삭제`}>
                      <Icon name="minus" size={16} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {!places.length && <p className="muted empty">검색해서 날씨를 볼 장소를 추가하세요.</p>}
        </>
      )}
    </div>
  );
}
