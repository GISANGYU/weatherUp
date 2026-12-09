import { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';

/* 아래에서 올라오는 시트. 배경 누르기 · Esc · 손잡이를 아래로 끌기로 닫힘 */
export default function Sheet({ title, onClose, children, label }) {
  const box = useRef(null);
  const [drag, setDrag] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const startY = useRef(null);

  const close = () => {
    setLeaving(true);
    setTimeout(onClose, 220);
  };

  useEffect(() => {
    const prev = document.activeElement;
    box.current?.focus();
    const esc = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', esc);
    document.body.classList.add('locked');
    return () => {
      document.removeEventListener('keydown', esc);
      document.body.classList.remove('locked');
      prev?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onDown = (e) => { startY.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); };
  const onMove = (e) => { if (startY.current != null) setDrag(Math.max(0, e.clientY - startY.current)); };
  const onUp = () => {
    if (startY.current == null) return;
    startY.current = null;
    if (drag > 90) close(); else setDrag(0);
  };

  return (
    <div className={'sheet-layer' + (leaving ? ' leaving' : '')} onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div
        className="sheet" role="dialog" aria-modal="true" aria-label={label || title} tabIndex={-1} ref={box}
        style={drag ? { transform: `translateY(${drag}px)`, transition: 'none' } : undefined}
      >
        <div className="sheet-grip" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <span />
        </div>
        <header className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={close} aria-label="닫기"><Icon name="close" size={20} /></button>
        </header>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}
