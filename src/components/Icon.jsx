// 날씨 아이콘: 1.5px 선 하나로 통일. 색은 currentColor
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' };

const sun = (cx = 12, cy = 12, r = 4, ray = 3) => (
  <g>
    <circle cx={cx} cy={cy} r={r} />
    {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
      const rad = (a * Math.PI) / 180;
      const x1 = cx + Math.cos(rad) * (r + 2.2);
      const y1 = cy + Math.sin(rad) * (r + 2.2);
      const x2 = cx + Math.cos(rad) * (r + 2.2 + ray);
      const y2 = cy + Math.sin(rad) * (r + 2.2 + ray);
      return <line key={a} x1={x1} y1={y1} x2={x2} y2={y2} />;
    })}
  </g>
);
const moon = (dx = 0, dy = 0, s = 1) => (
  <path transform={`translate(${dx} ${dy}) scale(${s})`} d="M16.5 14.6A7 7 0 0 1 9.4 7.5a7 7 0 0 1 .6-2.9 7.5 7.5 0 1 0 9.4 9.4 7 7 0 0 1-2.9.6z" />
);
const cloud = 'M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 9.6 4.5 4.5 0 0 0 7 18.5z';
const cloudHi = 'M7.5 13.5h9a3.6 3.6 0 0 0 .5-7.15A4.9 4.9 0 0 0 7.6 5.3 4.1 4.1 0 0 0 7.5 13.5z';

export default function Icon({ name, day = true, size = 24, className, style }) {
  let body;
  switch (name) {
    case 'clear':
      body = day ? sun() : moon(0, 0, 1);
      break;
    case 'partly':
      body = (
        <>
          {day ? sun(9, 8, 3, 2) : moon(-3, -3, 0.75)}
          <path d="M9 20h9a3.5 3.5 0 0 0 .5-6.96A4.8 4.8 0 0 0 9.3 12.2 3.9 3.9 0 0 0 9 20z" fill="var(--icon-bg, transparent)" />
        </>
      );
      break;
    case 'cloud':
      body = <path d={cloud} />;
      break;
    case 'fog':
      body = (
        <>
          <path d="M7 13h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 4.1 4.5 4.5 0 0 0 7 13z" />
          <line x1="4" y1="16.5" x2="20" y2="16.5" />
          <line x1="6" y1="20" x2="18" y2="20" />
        </>
      );
      break;
    case 'drizzle':
      body = (
        <>
          <path d={cloudHi} />
          <line x1="9" y1="16.5" x2="8.5" y2="18" />
          <line x1="12.5" y1="17.5" x2="12" y2="19" />
          <line x1="16" y1="16.5" x2="15.5" y2="18" />
        </>
      );
      break;
    case 'rain':
      body = (
        <>
          <path d={cloudHi} />
          <line x1="9" y1="16" x2="7.8" y2="20.5" />
          <line x1="12.5" y1="16" x2="11.3" y2="20.5" />
          <line x1="16" y1="16" x2="14.8" y2="20.5" />
        </>
      );
      break;
    case 'snow':
      body = (
        <>
          <path d={cloudHi} />
          {[8, 12, 16].map((x, i) => (
            <g key={x} transform={`translate(${x} ${17.5 + (i % 2) * 2.5})`}>
              <line x1="-1.8" y1="0" x2="1.8" y2="0" />
              <line x1="-0.9" y1="-1.55" x2="0.9" y2="1.55" />
              <line x1="0.9" y1="-1.55" x2="-0.9" y2="1.55" />
            </g>
          ))}
        </>
      );
      break;
    case 'storm':
      body = (
        <>
          <path d={cloudHi} />
          <path d="M13 14.5l-2.5 3.8h3.2l-2.2 3.7" />
        </>
      );
      break;
    // UI 아이콘
    case 'pin':
      body = (
        <>
          <path d="M12 21s-6.5-5.7-6.5-11a6.5 6.5 0 0 1 13 0c0 5.3-6.5 11-6.5 11z" />
          <circle cx="12" cy="10" r="2.3" />
        </>
      );
      break;
    case 'locate':
      body = (
        <>
          <circle cx="12" cy="12" r="6.5" />
          <circle cx="12" cy="12" r="2" />
          <line x1="12" y1="2.5" x2="12" y2="5" />
          <line x1="12" y1="19" x2="12" y2="21.5" />
          <line x1="2.5" y1="12" x2="5" y2="12" />
          <line x1="19" y1="12" x2="21.5" y2="12" />
        </>
      );
      break;
    case 'search':
      body = (
        <>
          <circle cx="10.5" cy="10.5" r="6" />
          <line x1="15" y1="15" x2="20" y2="20" />
        </>
      );
      break;
    case 'close':
      body = (
        <>
          <line x1="6" y1="6" x2="18" y2="18" />
          <line x1="18" y1="6" x2="6" y2="18" />
        </>
      );
      break;
    case 'drop':
      body = <path d="M12 3.5s-5.5 6.2-5.5 10.2a5.5 5.5 0 0 0 11 0C17.5 9.7 12 3.5 12 3.5z" />;
      break;
    case 'play':
      body = <path d="M8 5.5v13l10.5-6.5z" />;
      break;
    case 'arrow':
      body = (
        <>
          <line x1="5" y1="12" x2="19" y2="12" />
          <path d="M13 6l6 6-6 6" />
        </>
      );
      break;
    case 'undo':
      body = (
        <>
          <path d="M9 7L4.5 11.5 9 16" />
          <path d="M5 11.5h9.5a5 5 0 0 1 0 10H11" />
        </>
      );
      break;
    case 'shirt':
      body = <path d="M9 3.5L4 6l1.6 4.2L8 9.3V20.5h8V9.3l2.4.9L20 6l-5-2.5c-.4 1.4-1.6 2.3-3 2.3s-2.6-.9-3-2.3z" />;
      break;
    case 'bowl':
      body = (
        <>
          <path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0z" />
          <path d="M8 20h8" />
          <path d="M9 8.5c0-1.5 1-1.5 1-3M13 8.5c0-1.5 1-1.5 1-3" />
        </>
      );
      break;
    case 'walk':
      body = (
        <>
          <circle cx="13" cy="4.5" r="1.8" />
          <path d="M10.5 21l2-6-2.5-2.5 1-4.5 3.5 3 3 1" />
          <path d="M11 8l-3 2v3.5M12.5 15l2.5 2.5 1 3.5" />
        </>
      );
      break;
    case 'note':
      body = (
        <>
          <path d="M9 18V5.5l11-2V16" />
          <circle cx="6.5" cy="18" r="2.5" />
          <circle cx="17.5" cy="16" r="2.5" />
        </>
      );
      break;
    case 'heart':
      body = <path d="M12 20s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.3a4.4 4.4 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z" />;
      break;
    case 'calendar':
      body = (
        <>
          <rect x="4" y="5.5" width="16" height="15" rx="2" />
          <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
        </>
      );
      break;
    case 'chevron':
      body = <path d="M9 6l6 6-6 6" />;
      break;
    case 'pause':
      body = <path d="M8.5 5.5v13M15.5 5.5v13" />;
      break;
    case 'next':
      body = <path d="M6 5.5l9 6.5-9 6.5zM18 5.5v13" />;
      break;
    case 'gear':
      body = (
        <>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.5-2-3.4-2.3 1a7.5 7.5 0 0 0-2.6-1.5L14 2.6h-4l-.4 2.5A7.5 7.5 0 0 0 7 6.6l-2.3-1-2 3.4 2 1.5a7.6 7.6 0 0 0 0 3l-2 1.5 2 3.4 2.3-1a7.5 7.5 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.5 7.5 0 0 0 2.6-1.5l2.3 1 2-3.4z" />
        </>
      );
      break;
    case 'plus':
      body = <path d="M12 5v14M5 12h14" />;
      break;
    case 'minus':
      body = <path d="M5 12h14" />;
      break;
    case 'list':
      body = <path d="M8.5 6.5h11M8.5 12h11M8.5 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />;
      break;
    case 'sparkle':
      body = (
        <>
          <path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z" />
          <path d="M18.5 16v4M16.5 18h4" />
        </>
      );
      break;
    case 'wind':
      body = <path d="M3.5 9h11a2.5 2.5 0 1 0-2.5-2.5M3.5 13h15a2.5 2.5 0 1 1-2.5 2.5M3.5 17h7" />;
      break;
    case 'thermo':
      body = (
        <>
          <path d="M10 14.2V5a2 2 0 0 1 4 0v9.2a4 4 0 1 1-4 0z" />
          <path d="M12 10v6.5" />
        </>
      );
      break;
    case 'sunrise':
      body = (
        <>
          <path d="M3.5 18.5h17M7.5 18.5a4.5 4.5 0 0 1 9 0" />
          <path d="M12 3.5v6M9.5 6.5L12 4l2.5 2.5M4.8 12.3l1.4 1M19.2 12.3l-1.4 1" />
        </>
      );
      break;
    case 'uv':
      body = sun(12, 12, 3.2, 2.4);
      break;
    case 'umbrella':
      body = (
        <>
          <path d="M3.5 12a8.5 8.5 0 0 1 17 0z" />
          <path d="M12 12v6.5a2 2 0 0 1-4 0" />
          <path d="M12 3.5v-1" />
        </>
      );
      break;
    case 'refresh':
      body = <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4" />;
      break;
    case 'cloud-off':
      body = (
        <>
          <path d="M7 18.5h10a4 4 0 0 0 1.9-.5M20.7 15a4 4 0 0 0-3.1-4.45A5.5 5.5 0 0 0 9.9 7.1M6.4 9.9A4.5 4.5 0 0 0 7 18.5" />
          <path d="M3.5 3.5l17 17" />
        </>
      );
      break;
    default:
      body = <circle cx="12" cy="12" r="3" />;
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={style} aria-hidden="true" {...P}>
      {body}
    </svg>
  );
}
