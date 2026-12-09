import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { useCover } from './covers.js';

/* 1학기 MusicContext 구조 그대로: 재생 상태는 앱 전체가 공유하고,
   YouTube 플레이어는 화면 밖에 숨겨 둔 채 소리만 쓴다. 탭을 옮겨도 계속 재생된다.
   v2에서 더한 것: 일시정지/재개, 재생 목록 이어 재생(곡이 끝나면 다음 곡), 미니 플레이어 */
const MusicContext = createContext(null);

export const videoId = (url) => url?.match(/(?:youtu\.be\/|[?&]v=)([A-Za-z0-9_-]{11})/)?.[1] ?? null;

export function MusicProvider({ children }) {
  const [track, setTrack] = useState(null); // { id, title, artist, youtube_url, cover }
  const [paused, setPaused] = useState(false);
  const frame = useRef(null);
  const queue = useRef([]);
  const now = useRef({ track: null, paused: false });
  now.current = { track, paused };

  const command = (func) => {
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args: [] }), '*');
  };

  const toggle = useCallback(() => {
    const p = now.current.paused;
    command(p ? 'playVideo' : 'pauseVideo');
    setPaused(!p);
  }, []);

  const play = useCallback((t, list) => {
    if (list) queue.current = list.filter((x) => videoId(x.youtube_url));
    // 같은 곡을 다시 누르면 일시정지 ↔ 재개
    if (now.current.track?.id === t.id) return toggle();
    setPaused(false);
    setTrack(t);
  }, [toggle]);

  const step = useCallback((dir) => {
    const list = queue.current;
    if (!list.length) return;
    const i = list.findIndex((x) => x.id === now.current.track?.id);
    const next = list[(i + dir + list.length) % list.length];
    setPaused(false);
    setTrack(next);
  }, []);

  const stop = () => { setTrack(null); setPaused(false); };

  // 플레이어가 보내는 상태 메시지를 듣다가 곡이 끝나면(0) 다음 곡
  useEffect(() => {
    const onMsg = (e) => {
      if (!String(e.origin).includes('youtube.com')) return;
      let d;
      try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; }
      const state = d?.event === 'onStateChange' ? d.info : d?.event === 'infoDelivery' ? d.info?.playerState : undefined;
      if (state === 0) step(1);
      if (state === 1 && now.current.paused) setPaused(false);
      if (state === 2 && !now.current.paused) setPaused(true);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [step]);

  const id = videoId(track?.youtube_url);
  const listen = () => {
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 'wu', channel: 'widget' }), '*');
  };

  return (
    <MusicContext.Provider value={{ track, paused, play, toggle, stop, step }}>
      {children}
      {id && (
        <iframe
          key={id}
          ref={frame}
          onLoad={listen}
          className="yt-hidden"
          src={`https://www.youtube.com/embed/${id}?autoplay=1&enablejsapi=1&rel=0&playsinline=1&origin=${encodeURIComponent(location.origin)}`}
          allow="autoplay; encrypted-media"
          title={`${track.title} 재생`}
          tabIndex={-1}
          aria-hidden="true"
        />
      )}
    </MusicContext.Provider>
  );
}

export const useMusic = () => useContext(MusicContext);

export function MiniPlayer() {
  const { track, paused, toggle, stop, step } = useMusic();
  const [shown, setShown] = useState(false);
  const cover = useCover(track?.title || '', track?.artist || '');
  useEffect(() => { setShown(!!track); }, [track]);
  if (!track) return null;
  return (
    <div className={'mini' + (shown ? ' on' : '')} role="region" aria-label="재생 중인 음악">
      <span className="mini-cover">{cover ? <img src={cover} alt="" /> : <Icon name="note" size={18} />}</span>
      <span className="mini-txt">
        <b>{track.title}</b>
        <small>{track.artist}</small>
      </span>
      {!paused && <span className="eq" aria-hidden="true"><i /><i /><i /></span>}
      <button className="icon-btn" onClick={toggle} aria-label={paused ? '재생' : '일시정지'}>
        <Icon name={paused ? 'play' : 'pause'} size={18} />
      </button>
      <button className="icon-btn" onClick={() => step(1)} aria-label="다음 곡"><Icon name="next" size={18} /></button>
      <button className="icon-btn" onClick={stop} aria-label="닫기"><Icon name="close" size={18} /></button>
    </div>
  );
}
