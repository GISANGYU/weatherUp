import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';

/* 1학기 MusicContext 구조 그대로: 재생 상태는 앱 전체가 공유하고,
   YouTube 플레이어는 화면 밖에 숨겨 둔 채 소리만 쓴다. 탭을 옮겨도 계속 재생된다.
   v2에서 더한 것: enablejsapi로 일시정지/재개, 아래쪽 미니 플레이어 */
const MusicContext = createContext(null);

export const videoId = (url) => url?.match(/(?:youtu\.be\/|[?&]v=)([A-Za-z0-9_-]{11})/)?.[1] ?? null;

export function MusicProvider({ children }) {
  const [track, setTrack] = useState(null); // { id, title, artist, link, cover }
  const [paused, setPaused] = useState(false);
  const frame = useRef(null);

  const command = (func) => {
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args: [] }), '*');
  };

  const now = useRef({ track: null, paused: false });
  now.current = { track, paused };

  const toggle = useCallback(() => {
    const p = now.current.paused;
    command(p ? 'playVideo' : 'pauseVideo');
    setPaused(!p);
  }, []);

  const play = useCallback((t) => {
    // 같은 곡을 다시 누르면 일시정지 ↔ 재개
    if (now.current.track?.id === t.id) return toggle();
    setPaused(false);
    setTrack(t);
  }, [toggle]);
  const stop = () => { setTrack(null); setPaused(false); };

  const id = videoId(track?.link);

  return (
    <MusicContext.Provider value={{ track, paused, play, toggle, stop }}>
      {children}
      {id && (
        <iframe
          key={id}
          ref={frame}
          className="yt-hidden"
          src={`https://www.youtube.com/embed/${id}?autoplay=1&enablejsapi=1&rel=0&playsinline=1`}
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
  const { track, paused, toggle, stop } = useMusic();
  const [shown, setShown] = useState(false);
  useEffect(() => { setShown(!!track); }, [track]);
  if (!track) return null;
  return (
    <div className={'mini' + (shown ? ' on' : '')} role="region" aria-label="재생 중인 음악">
      <span className="mini-cover">{track.cover ? <img src={track.cover} alt="" /> : <Icon name="note" size={18} />}</span>
      <span className="mini-txt">
        <b>{track.title}</b>
        <small>{track.artist}</small>
      </span>
      {!paused && <span className="eq" aria-hidden="true"><i /><i /><i /></span>}
      <button className="icon-btn" onClick={toggle} aria-label={paused ? '재생' : '일시정지'}>
        <Icon name={paused ? 'play' : 'pause'} size={18} />
      </button>
      <button className="icon-btn" onClick={stop} aria-label="닫기"><Icon name="close" size={18} /></button>
    </div>
  );
}
