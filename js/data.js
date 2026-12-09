// タイガークエスト 共通データ（職業・道具・呪文の効き目・モンスターの強さ）
// シナリオは js/scenario_*.js に分けて TQ.addScenario({...}) で登録する
(function(){
const TQ = window.TQ = window.TQ || {};

// ---- 職業 ----  base:[HP,MP,ちから,すばやさ,たいりょく,かしこさ] grow:1レベルごとの伸び  img:[男,女]
TQ.JOBS = {
  '勇者':   {base:[20,6,8,6,7,6],  grow:[6,2.5,2.2,1.8,1.6,1.5], img:[1,2]},
  '戦士':   {base:[24,0,10,4,9,2], grow:[7,0,2.8,1.2,2.2,0.5],   img:[3,4]},
  '武闘家': {base:[20,0,9,9,6,3],  grow:[6,0,2.4,2.8,1.4,0.8],   img:[5,6]},
  '魔法使い':{base:[13,10,4,6,4,9], grow:[3.5,3.5,0.8,1.6,0.9,2.8], img:[7,8]},
  '僧侶':   {base:[16,8,6,5,6,7],  grow:[4.5,3,1.4,1.4,1.4,2.2], img:[9,10]},
  '商人':   {base:[18,2,7,5,7,4],  grow:[5.5,0.6,2,1.4,1.8,1.2], img:[11,12]},
  '遊び人': {base:[15,2,5,8,5,3],  grow:[4.5,0.6,1.4,2.2,1.2,1],  img:[13,14]},
  '盗賊':   {base:[16,3,7,10,5,5], grow:[5,1,1.8,2.8,1.2,1.4],   img:[15,16]},
  '賢者':   {base:[15,9,6,6,6,9],  grow:[4.5,3.2,1.6,1.8,1.4,2.8], img:[17,18]},
  '魔物使い':{base:[18,3,8,7,6,5],  grow:[5.5,1,2.2,2,1.6,1.4],   img:[211,212]},
};
TQ.TAVERN_JOBS = ['戦士','武闘家','魔法使い','僧侶','商人','遊び人','盗賊','賢者','魔物使い'];
TQ.NAMES = {m:['アレン','ガイ','ロイ','ケン','ジン','トマ','リク','ダン','ソラ','ハヤテ'], f:['ミナ','リサ','ユキ','アヤ','ハナ','ルル','サラ','ノア','エマ','カエデ']};
TQ.expFor = lv => lv<=1 ? 0 : Math.round(10*Math.pow(lv-1,2.4));

// ---- 道具 ---- kind: w=ぶき a=よろい s=たて h=かぶと i=どうぐ
TQ.ITEMS = {
  'ひのきのぼう':{k:'w',v:2,p:10}, 'こんぼう':{k:'w',v:7,p:60}, 'どうのつるぎ':{k:'w',v:12,p:100}, 'せいなるナイフ':{k:'w',v:14,p:200}, 'くさりがま':{k:'w',v:18,p:320},
  'ぬののふく':{k:'a',v:4,p:10}, 'たびびとのふく':{k:'a',v:6,p:70}, 'かわのよろい':{k:'a',v:12,p:150},
  'かわのたて':{k:'s',v:4,p:90}, 'かわのぼうし':{k:'h',v:2,p:80},
  'やくそう':{k:'i',p:8,use:'heal',v:[30,40]}, 'どくけしそう':{k:'i',p:10,use:'cure'}, 'キメラのつばさ':{k:'i',p:25,use:'warp'},
};

// ---- 呪文の効き目 ---- t: dmg/heal/rev/cure/buff/debuff/death/field  a: one/group/all/self/ally/party
TQ.FX = {
  'メラ':{t:'dmg',a:'one',v:[10,14]}, 'メラミ':{t:'dmg',a:'one',v:[40,50]}, 'メラゾーマ':{t:'dmg',a:'one',v:[90,110]},
  'ギラ':{t:'dmg',a:'group',v:[12,18]}, 'ベギラマ':{t:'dmg',a:'group',v:[30,40]}, 'ベギラゴン':{t:'dmg',a:'group',v:[80,100]},
  'イオ':{t:'dmg',a:'all',v:[18,26]}, 'イオラ':{t:'dmg',a:'all',v:[45,55]}, 'イオナズン':{t:'dmg',a:'all',v:[90,110]},
  'ヒャド':{t:'dmg',a:'one',v:[25,33]}, 'ヒャダルコ':{t:'dmg',a:'group',v:[30,40]}, 'ヒャダイン':{t:'dmg',a:'all',v:[55,65]}, 'マヒャド':{t:'dmg',a:'all',v:[90,110]},
  'バギ':{t:'dmg',a:'group',v:[10,20]}, 'バギマ':{t:'dmg',a:'group',v:[30,45]}, 'バギクロス':{t:'dmg',a:'group',v:[75,95]},
  'デイン':{t:'dmg',a:'one',v:[40,55]}, 'ライデイン':{t:'dmg',a:'one',v:[70,90]}, 'ギガデイン':{t:'dmg',a:'all',v:[150,180]}, 'ドラゴラム':{t:'dmg',a:'all',v:[60,80]},
  'かえんのいき':{t:'dmg',a:'all',v:[12,20]}, 'かがやくいき':{t:'dmg',a:'all',v:[90,110]}, '岩石おとし':{t:'dmg',a:'all',v:[40,55]}, '石つぶて':{t:'dmg',a:'all',v:[8,14]},
  'ホイミ':{t:'heal',a:'ally',v:[30,40]}, 'ベホイミ':{t:'heal',a:'ally',v:[75,95]}, 'ベホイム':{t:'heal',a:'ally',v:[150,170]}, 'ベホマ':{t:'heal',a:'ally',v:[999,999]},
  'ベホマラー':{t:'heal',a:'party',v:[90,110]}, 'ベホマズン':{t:'heal',a:'party',v:[999,999]}, 'けづくろい':{t:'heal',a:'ally',v:[35,45]},
  'やすらぎの歌':{t:'heal',a:'party',v:[20,30]}, 'ハッスルダンス':{t:'heal',a:'party',v:[70,90]}, 'めいそう':{t:'heal',a:'self',v:[300,300]},
  'ザオ':{t:'rev',a:'ally',v:0.3}, 'ザオラル':{t:'rev',a:'ally',v:0.5}, 'ザオリク':{t:'rev',a:'ally',v:1},
  'キアリー':{t:'cure',a:'ally'}, 'キアリク':{t:'cure',a:'ally'}, 'ザメハ':{t:'cure',a:'party'}, 'ツッコミ':{t:'cure',a:'ally'}, 'マホリー':{t:'cure',a:'ally'}, 'シャナク':{t:'cure',a:'ally'},
  'スカラ':{t:'buff',a:'ally',s:'def',m:1.5}, 'スクルト':{t:'buff',a:'party',s:'def',m:1.25}, 'バイキルト':{t:'buff',a:'ally',s:'atk',m:2}, 'ピオリム':{t:'buff',a:'party',s:'agi',m:1.5},
  'おうえん':{t:'buff',a:'ally',s:'atk',m:1.5}, 'ちからため':{t:'buff',a:'self',s:'atk',m:2}, '大ぼうぎょ':{t:'buff',a:'self',s:'guard',m:0.1}, 'みかわしきゃく':{t:'buff',a:'self',s:'eva',m:0.5},
  'ルカニ':{t:'debuff',a:'one',s:'def',m:0.5}, 'ルカナン':{t:'debuff',a:'group',s:'def',m:0.75}, 'ボミオス':{t:'debuff',a:'group',s:'agi',m:0.5}, 'やいばくだき':{t:'debuff',a:'one',s:'atk',m:0.75,hit:1},
  'ラリホー':{t:'sleep',a:'group',c:0.6}, 'ねむりアタック':{t:'sleep',a:'one',c:0.35,hit:1}, 'メダパニ':{t:'sleep',a:'one',c:0.5}, 'やけつくいき':{t:'sleep',a:'all',c:0.35}, 'しびれアタック':{t:'sleep',a:'one',c:0.35,hit:1},
  'ザキ':{t:'death',a:'one',c:0.35}, 'ザラキ':{t:'death',a:'group',c:0.3}, 'ニフラム':{t:'death',a:'group',c:0.5,noexp:1}, 'バシルーラ':{t:'death',a:'one',c:0.6,noexp:1}, 'アサシンアタック':{t:'death',a:'one',c:0.15,hit:1}, 'きゅうしょ突き':{t:'death',a:'one',c:0.15,hit:1},
  'マホトラ':{t:'drain',a:'one'},
  'ルーラ':{t:'field',f:'warp'}, 'リレミト':{t:'field',f:'exit'}, 'トヘロス':{t:'field',f:'ward'}, 'しのびあし':{t:'field',f:'ward'}, 'あなほり':{t:'field',f:'dig'},
};
// 一覧にあって上に無い特技は、範囲に合わせた打撃として動く（単体は強め、全体は弱め）
TQ.fxOf = function(sp){
  if (TQ.FX[sp.n]) return TQ.FX[sp.n];
  if (sp.r==='移動') return {t:'field',f:'none'};
  if (sp.t==='特技'){
    if (sp.r==='自分') return {t:'buff',a:'self',s:'atk',m:1.5};
    const mp=Math.max(0,sp.mp);
    if (sp.r==='単体') return {t:'hit',a:'one',m:Math.min(3,1.25+mp*0.08)};
    if (sp.r==='グループ') return {t:'hit',a:'group',m:Math.min(2,0.8+mp*0.04)};
    return {t:'hit',a:'all',m:Math.min(1.6,0.7+mp*0.03)};
  }
  return {t:'none'};
};

// ---- モンスターの強さ（大陸と色違いから決める）----
TQ.monster = function(no){
  const m = TQ_MON.find(x=>x.no===no); if(!m) return null;
  const base={1:1,2:6,3:12,4:20,5:30}[m.r]||1;
  const lv = base + (m.v?2:0) + (m.k?3:0) + (m.r===1 ? no%2 : no%3);
  return {no, name:m.name, lv, img:'monsters/'+String(no).padStart(3,'0'),
    hp:Math.round(2+lv*3+lv*lv*0.2), atk:Math.round(2+lv*2.3), def:Math.round(lv*1.2), agi:Math.round(2+lv*1.8),
    exp:Math.round(1+lv*lv*0.9+lv), gold:Math.round(2+lv*2.2), r:m.r};
};
TQ.BOSS = {
  123:{name:'ガマおう', hp:150, atk:24, def:12, agi:9, exp:120, gold:200, moves:[['attack',5],['big',2],['call',1]]},
};
TQ.monstersOfRegion = r => TQ_MON.filter(m=>m.r===r).map(m=>m.no);

// ---- シナリオの登録 ----
TQ.MAPS = {}; TQ.SCN = [];
TQ.addScenario = function(s){ Object.assign(TQ.MAPS, s.maps||{}); TQ.SCN.push(s); };
})();
