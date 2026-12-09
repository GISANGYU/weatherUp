import Icon from './Icon.jsx';

/* 첫 진입: 위치 권한을 묻기 전에 왜 필요한지 먼저 말한다 */
export default function Onboarding({ onLocate, onSearch, locating, error }) {
  return (
    <div className="onboard">
      <div className="onboard-in">
        <span className="onboard-mark"><Icon name="partly" size={44} /></span>
        <h1>WeatherUp</h1>
        <p className="onboard-lead">오늘 날씨를 보고<br />뭘 입을지, 우산이 필요한지 알려 드려요.</p>
        <ul className="onboard-points">
          <li><Icon name="clear" size={18} />현재 날씨와 시간별 · 7일 예보</li>
          <li><Icon name="shirt" size={18} />체감온도에 맞춘 옷차림</li>
          <li><Icon name="umbrella" size={18} />비 오기 전에 미리 한 줄로</li>
        </ul>
        <div className="onboard-actions">
          <button className="btn-primary" onClick={onLocate} disabled={locating}>
            <Icon name="locate" size={18} />{locating ? '위치 찾는 중' : '현재 위치로 시작'}
          </button>
          <button className="btn-ghost" onClick={onSearch}>도시 검색해서 시작</button>
        </div>
        {error && <p className="onboard-error" role="alert">{error}</p>}
        <p className="onboard-note">위치는 예보를 받는 데만 쓰고 따로 저장하지 않아요.</p>
      </div>
    </div>
  );
}
