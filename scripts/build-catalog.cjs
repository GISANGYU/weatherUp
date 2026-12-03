// 1학기 weatherData.js 에서 쓸 필드만 뽑고, 추천 엔진용 태그를 붙여 src/data/catalog.js 로 저장
const fs = require('fs');
const SRC = process.argv[2];
let s = fs.readFileSync(SRC, 'utf8').replace(/process\.env\.PUBLIC_URL/g, "''").replace(/export default weatherData;?/, '');
const wd = eval(s + ';weatherData');

// 음식: W 따뜻한 음식(쌀쌀할 때) / C 시원한 음식(더울 때) / N 상관없음, R = 비 오는 날 특화
const FOOD = {
  sf1:'C',sf2:'C',sf3:'N',sf4:'N',sf5:'C',sf6:'C',sf7:'N',sf8:'N',sf9:'C',sf10:'C',sf11:'C',sf12:'C',
  cof1:'N',cof2:'N',cof3:'W',cof4:'W',cof5:'W',cof6:'N',cof7:'W',cof8:'W',cof9:'N',cof10:'N',cof11:'W',cof12:'N',
  rf1:'NR',rf2:'WR',rf3:'NR',rf4:'W',rf5:'W',rf6:'WR',rf7:'N',rf8:'W',rf9:'N',rf10:'W',rf11:'W',rf12:'W',
  snof1:'W',snof2:'W',snof3:'W',snof4:'W',snof5:'W',snof6:'W',snof7:'W',snof8:'W',snof9:'N',snof10:'W',snof11:'W',snof12:'W',
  pcf1:'N',pcf2:'C',pcf3:'N',pcf4:'N',pcf5:'N',pcf6:'C',pcf7:'N',pcf8:'N',pcf9:'N',pcf10:'C',pcf11:'C',pcf12:'N',
  stf1:'NR',stf2:'W',stf3:'W',stf4:'W',stf5:'W',stf6:'W',stf7:'W',stf8:'W',stf9:'N',stf10:'NR',stf11:'W',stf12:'W',
  duf1:'W',duf2:'W',duf3:'W',duf4:'W',duf5:'W',duf6:'W',duf7:'N',duf8:'C',duf9:'W',duf10:'W',duf11:'W',duf12:'W',
};
// 활동: I 실내 / O 야외 / OW 따뜻할 때만 야외 / OS 눈 와야 함 / OC 추울 때 야외
const ACT = {
  sa1:'O',sa2:'OW',sa3:'O',sa4:'O',sa5:'O',sa6:'OW',sa7:'OW',sa8:'O',sa9:'OW',sa10:'O',sa11:'O',sa12:'OW',
  snoa1:'OS',snoa2:'OC',snoa3:'OS',snoa4:'I',snoa5:'OS',snoa6:'IC',snoa7:'I',snoa8:'OC',snoa9:'I',snoa10:'OC',snoa11:'I',snoa12:'OS',
  pca1:'O',pca2:'I',pca3:'OW',pca4:'O',pca5:'O',pca6:'O',pca7:'O',pca8:'I',pca9:'I',pca10:'O',pca11:'O',pca12:'I',
};
// 옷: 테마별 적정 기온 범위
const LOOK = { sunny:[23,40], 'partly-cloudy':[14,23], dusty:[12,22], cloudy:[6,17], rainy:[9,20], stormy:[8,20], snowy:[-20,7] };

const img = (cat, t, id) => `img/${cat}/${t}/${id}.jpg`;
const out = { looks: [], foods: [], acts: [], music: {} };
for (const [t, v] of Object.entries(wd)) {
  for (const i of v.ootd) out.looks.push({ id:i.id, theme:t, title:i.title, brand:i.brand, items:i.keywords, url:i.shopUrl, img:img('ootd',t,i.id), range:LOOK[t], rain:['rainy','stormy'].includes(t) });
  for (const i of v.food) {
    const tag = FOOD[i.id] || 'N';
    out.foods.push({ id:i.id, theme:t, title:i.title, area:i.area||null, items:(i.keywords||[]).slice(0,3), url:i.shopUrl||null, img:img('food',t,i.id), temp:tag[0], rain:tag.includes('R') });
  }
  for (const i of v.activity) {
    const tag = ACT[i.id] || 'I';
    out.acts.push({ id:i.id, theme:t, title:i.title, area:i.area||null, items:(i.keywords||[]).slice(0,3), meta:i.meta||null, url:i.shopUrl||null, img:img('activity',t,i.id), place:tag });
  }
  out.music[t] = v.music.map(m => ({ title:m.title, artist:m.artist, genre:m.genre||'', link:m.link }));
}
fs.writeFileSync('src/data/catalog.js', '// scripts/build-catalog.cjs 로 생성\nexport default ' + JSON.stringify(out, null, 0).replace(/\},\{/g, '},\n{') + ';\n');
console.log(out.looks.length, out.foods.length, out.acts.length, Object.values(out.music).flat().length);
