import Icon from './Icon.jsx';
import { PREVIEWS } from '../lib/weather.js';
import { useInstall } from '../lib/hooks.js';

/* 설정: 날씨 미리보기(7테마 수동 전환) + 데이터 출처 */
export default function Settings({ preview, onPreview }) {
  const { canInstall, standalone, install } = useInstall();
  return (
    <div className="settings">
      {(canInstall || standalone) && (
        <section className="install">
          <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" width="48" height="48" />
          <div>
            <h3>{standalone ? '앱으로 실행 중' : '홈 화면에 추가'}</h3>
            <p className="muted">{standalone ? '마지막 예보는 오프라인에서도 볼 수 있어요.' : '앱처럼 바로 열고, 연결이 끊겨도 마지막 예보를 볼 수 있어요.'}</p>
          </div>
          {canInstall && <button className="btn-primary" onClick={install}>설치</button>}
        </section>
      )}
      <section>
        <h3>날씨 미리보기</h3>
        <p className="muted">다른 날씨일 때 화면과 추천이 어떻게 바뀌는지 볼 수 있어요. 기온과 예보는 실제 값 그대로예요.</p>
        <div className="preview-grid">
          <button className={'pv' + (preview == null ? ' on' : '')} onClick={() => onPreview(null)} aria-pressed={preview == null}>
            <span className="pv-swatch live"><Icon name="locate" size={18} /></span>실제 날씨
          </button>
          {PREVIEWS.map((p) => (
            <button key={p.theme} className={'pv' + (preview === p.code ? ' on' : '')} onClick={() => onPreview(p.code)} aria-pressed={preview === p.code}>
              <span className={`pv-swatch t-${p.theme}`} />{p.label}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h3>데이터</h3>
        <ul className="sources">
          <li><span>예보</span><a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a></li>
          <li><span>장소 이름</span><span>Open-Meteo Geocoding · BigDataCloud</span></li>
          <li><span>앨범 커버</span><span>iTunes Search</span></li>
          <li><span>사진</span><span>Unsplash</span></li>
        </ul>
        <p className="muted small">예보는 10분마다 새로 받아요. 기상특보는 <a href="https://www.weather.go.kr/" target="_blank" rel="noreferrer">기상청 날씨누리</a>에서 확인하세요.</p>
      </section>
      <p className="muted small">© 2026 유기상 · WeatherUp</p>
    </div>
  );
}
