import { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { searchPlace } from '../lib/geo.js';

export default function Place({ loc, onPick, onLocate, locating }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [res, setRes] = useState([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const input = useRef(null);
  const trigger = useRef(null);
  const box = useRef(null);

  useEffect(() => { if (open) input.current?.focus(); }, [open]);

  // 바깥 클릭 · Esc 로 닫기
  useEffect(() => {
    if (!open) return;
    const off = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener('mousedown', off);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc); };
  }, [open]);

  // 입력 멈추고 0.3초 뒤 검색
  useEffect(() => {
    setRes([]);
    setFailed(false);
    if (!open || q.trim().length < 2) { setBusy(false); return; }
    let alive = true;
    setBusy(true);
    const t = setTimeout(async () => {
      try { const r = await searchPlace(q.trim()); if (alive) setRes(r); }
      catch { if (alive) setFailed(true); }
      finally { if (alive) setBusy(false); }
    }, 300);
    return () => { alive = false; clearTimeout(t); };
  }, [q, open]);

  const pick = (p) => { onPick(p); setOpen(false); setQ(''); trigger.current?.focus(); };

  return (
    <div className="place" ref={box}>
      <button ref={trigger} className="place-btn" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={`${loc.name} ${loc.sub || ""} 지역 변경`}>
        <Icon name="pin" size={18} />
        <span>{loc.name}{loc.sub ? <small> {loc.sub}</small> : null}</span>
      </button>
      {open && (
        <div className="place-panel" role="dialog" aria-label="지역 바꾸기">
          <label className="place-search">
            <Icon name="search" size={18} />
            <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} aria-label="지역 이름" placeholder="지역 검색" />
          </label>
          <button className="place-locate" onClick={() => { onLocate(); setOpen(false); }} disabled={locating}>
            <Icon name="locate" size={18} />
            {locating ? '위치 찾는 중' : '현재 위치 사용'}
          </button>
          {q.trim().length >= 2 && (
            <ul className="place-results">
              {busy && !res.length && <li className="muted">찾는 중</li>}
              {!busy && !res.length && <li className="muted">{failed ? '지역 검색을 완료하지 못했습니다.' : '검색 결과가 없습니다.'}</li>}
              {res.map((r) => (
                <li key={`${r.lat},${r.lon}`}>
                  <button onClick={() => pick(r)}>
                    <b>{r.name}</b><span>{r.sub}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
