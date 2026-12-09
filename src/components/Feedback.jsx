import { useEffect, useState } from 'react';
import { sendFeedback, loadFeedback, saveOffset } from '../lib/supabase.js';

const CHOICES = [
  { v: 'cold', label: '추웠어요' },
  { v: 'ok', label: '딱 맞았어요' },
  { v: 'hot', label: '더웠어요' },
];

const pct = (n, total) => (total ? Math.round((n / total) * 100) : 0);

/* 옷차림 피드백: 누르면 화면부터 바꾸고(낙관적 업데이트) 저장이 실패하면 되돌린다.
   서버는 같은 기기 · 같은 날 응답을 덮어쓰고, 지역 집계와 개인 보정값을 돌려준다 */
export default function Feedback({ day, region, feels, band, onOffset }) {
  const [stats, setStats] = useState(null);
  const [mine, setMine] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    setStats(null);
    loadFeedback({ day, region, band })
      .then((s) => {
        if (!alive) return;
        setStats(s);
        setMine(s.mine);
        // 서버 보정값과 기기 값을 맞춘다 (다른 날 응답이 반영된 값)
        saveOffset(s.offset);
        onOffset?.(Number(s.offset) || 0);
      })
      .catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, region]);

  async function vote(v) {
    if (saving || v === mine) return;
    const prev = { mine, stats };
    setError('');
    setMine(v);
    setStats((s) => s && bump(s, prev.mine, v));
    setSaving(true);
    try {
      const s = await sendFeedback({ day, region, feels, band, verdict: v });
      setStats(s);
      saveOffset(s.offset);
      onOffset?.(Number(s.offset) || 0);
    } catch {
      setMine(prev.mine);
      setStats(prev.stats);
      setError('저장하지 못했어요. 연결을 확인하고 다시 눌러 주세요.');
    } finally {
      setSaving(false);
    }
  }

  const r = stats?.region;
  const b = stats?.band;
  const offset = Number(stats?.offset) || 0;

  return (
    <div className="fb">
      <p className="fb-q">이 옷차림, 오늘 어땠어요?</p>
      <div className="fb-btns" role="group" aria-label="옷차림 피드백">
        {CHOICES.map((c) => (
          <button key={c.v} className={'fb-btn' + (mine === c.v ? ' on' : '')} aria-pressed={mine === c.v}
            onClick={() => vote(c.v)} disabled={saving && mine !== c.v}>
            {c.label}
          </button>
        ))}
      </div>
      {error && <p className="fb-err" role="alert">{error}</p>}
      {mine && r && (
        <div className="fb-stats" aria-live="polite">
          {r.total <= 1 ? (
            <p>{region}에서 오늘 첫 응답이에요.</p>
          ) : (
            <>
              <p>{region} 오늘 {r.total}명 응답 · 딱 맞았어요 <b>{pct(r.ok, r.total)}%</b></p>
              <Bar s={r} />
            </>
          )}
          {b && b.total >= 3 && (
            <p className="muted">이 옷차림은 최근 30일 {b.total}명 중 {pct(b.ok, b.total)}%가 맞았다고 했어요.</p>
          )}
          {offset !== 0 && (
            <p className="muted">응답을 반영해 체감온도를 {offset > 0 ? '+' : ''}{offset}° 보정해서 골라요.</p>
          )}
        </div>
      )}
    </div>
  );
}

function Bar({ s }) {
  return (
    <span className="fb-bar" aria-hidden="true">
      <i className="c" style={{ flex: s.cold }} />
      <i className="o" style={{ flex: s.ok }} />
      <i className="h" style={{ flex: s.hot }} />
    </span>
  );
}

function bump(s, from, to) {
  const r = { ...s.region };
  if (from) r[from] = Math.max(0, r[from] - 1); else r.total += 1;
  r[to] += 1;
  return { ...s, region: r, mine: to };
}
