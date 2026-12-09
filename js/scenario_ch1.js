// ===== 第1章：はじまりの村と北のほら穴 =====
// シナリオの足し方：このファイルをまねて scenario_ch2.js などを作り、index.html の
// <script src="js/scenario_ch1.js"> の下に1行足すだけ。maps に地図と人を書く。
//  地図の文字  ,草  .野原  :道  T木  F森  ~水  ^山  H壁  f床  r赤いじゅうたん  |カウンター  d入口
//             *花  V村  c洞窟  W岩  g洞窟の床  X洞窟の出口  B宝箱  =橋  s砂  E村の出口
//  人         {id, img:'npc/168'のような絵, x, y, dir, wander:歩き回る, talk: async(api)=>{...}}
(function(){
const T = TQ;

// ---- はじまりの村（28×24）----
function village(){
  const W=28,H=24, g=[...Array(H)].map(()=>Array(W).fill(','));
  for(let x=0;x<W;x++){g[0][x]='T';g[H-1][x]='T';}
  for(let y=0;y<H;y++){g[y][0]='T';g[y][W-1]='T';}
  for(let x=1;x<W-1;x++) g[11][x]=':';
  for(let y=1;y<H-1;y++) g[y][13]=':';
  g[11][0]='E';
  const bld=(x,y,w,h,dx,fl='f')=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)g[j][i]=(j===y||j===y+h-1||i===x||i===x+w-1)?'H':fl; g[y+h-1][dx]='d';};
  bld(2,2,8,6,5);
  bld(18,2,8,8,21); for(let y=3;y<9;y++){g[y][21]='r';g[y][22]='r';} for(let x=19;x<25;x++) g[4][x]='|'; g[4][21]='|';
  bld(2,14,10,7,6); for(let x=3;x<11;x++) g[16][x]='|';
  bld(14,15,6,6,16); for(let x=15;x<19;x++) g[17][x]='|';
  bld(22,10,5,5,24); for(let x=23;x<26;x++) g[12][x]='|';
  bld(21,16,6,5,23); for(let x=22;x<26;x++) g[18][x]='|';
  [[3,9],[4,9],[10,3],[11,3],[15,4],[16,4],[8,22],[9,22],[17,9],[17,10]].forEach(([x,y])=>{if(g[y][x]===',')g[y][x]='*';});
  [[1,1],[11,1],[26,1],[1,22],[26,22]].forEach(([x,y])=>g[y][x]='T');
  return g.map(r=>r.join(''));
}

// ---- フィールド（50×40）----
function field(){
  const W=50,H=40; let seed=7; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const n=[...Array(H)].map(()=>[...Array(W)].map(()=>rnd()));
  const sm=(x,y)=>{let s=0,c=0;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const yy=y+j,xx=x+i;if(yy>=0&&yy<H&&xx>=0&&xx<W){s+=n[yy][xx];c++;}}return s/c;};
  const g=[...Array(H)].map((_,y)=>[...Array(W)].map((_,x)=>{const v=sm(x,y);const e=Math.min(x,y,W-1-x,H-1-y);
    if(e<2) return '^'; if(e<3) return v>0.5?'^':'F'; if(v>0.6) return '^'; if(v>0.54) return 'F'; if(v<0.38) return '~'; return '.';}));
  for(let y=0;y<H;y++){g[y][26]='~';g[y][27]='~';}
  const clr=(x,y)=>{if(g[y][x]!=='=')g[y][x]=(g[y][x]==='~'?'=':'.');};
  for(let x=12;x<=31;x++){clr(x,22);clr(x,23);}
  for(let y=10;y<=23;y++){clr(30,y);clr(31,y);}
  for(let x=30;x<=38;x++){clr(x,10);clr(x,11);}
  for(let j=19;j<26;j++)for(let i=9;i<16;i++) if(g[j][i]!=='=') g[j][i]=(g[j][i]==='~'||g[j][i]==='^')?'.':g[j][i];
  g[22][12]='V'; g[10][38]='c'; g[9][38]='^'; g[9][37]='^'; g[9][39]='^';
  return g.map(r=>r.join(''));
}

// ---- 北のほら穴（22×16）----
const CAVE=[
'WWWWWWWWWWWWWWWWWWWWWW',
'W....WWWWWWWW........W',
'W.B..WWWWWWWW........W',
'W....WWWWWWWW....WWWWW',
'WW.WWWWWWWWWWWW..WWWWW',
'WW.WWW.........W.WWWWW',
'WW.WWW.WWWWWWW.W.WWWWW',
'WW.....WWW...W.W.....W',
'WWWWWW.WWW.B.W.WBWWW.W',
'WWWWWW.WWW...W.......W',
'W......WWWWW.WWWWWWWWW',
'W.WWWWWWWWWW.WWWWWWWWW',
'W.W..........WWWWWWWWW',
'W.W.WWWWWWWWWWWWWWWWWW',
'W...WWWWWWWWWWWWWWWWWW',
'WXWWWWWWWWWWWWWWWWWWWW'];

const R1=T.monstersOfRegion(1), R2=T.monstersOfRegion(2).slice(0,12);

T.addScenario({ id:'ch1', start:{map:'village', x:5, y:5, dir:'down'},
 maps:{
  village:{name:'はじまりの村', town:true, tiles:village(), exits:{to:'field',x:13,y:22,dir:'right'},
   npcs:[
    {id:'mom', img:'npc/198', x:4,y:4, dir:'down', talk:async a=>{
      if(!a.flag('started')){ a.setFlag('started');
        await a.say([`おはよう、${a.hero().name}。`, 'きょうは あなたが 旅に出る日ね。', 'あなたの ひたいの 虎の紋章は 虎の勇者の しるし。', 'ひとりでは あぶないわ。村の 酒場で 仲間を 集めてから 出かけなさい。']);
        a.give('やくそう',2); await a.say('やくそうを 2つ もらった！');
      } else await a.say(['いってらっしゃい。','つかれたら いつでも 帰っておいで。']);
      a.healAll(); }},
    {id:'priest', img:'npc/147', x:21,y:3, dir:'down', talk:a=>a.church()},
    {id:'tavern', img:'npc/139', x:5,y:15, dir:'down', talk:a=>a.tavern()},
    {id:'master', img:'npc/187', x:8,y:15, dir:'down', talk:a=>a.say(['ここは 旅人が 集まる 酒場だ。','仲間を 作るなら となりの 受付に 話しかけな。'])},
    {id:'inn', img:'npc/168', x:16,y:16, dir:'down', talk:a=>a.inn(4)},
    {id:'weapon', img:'npc/140', x:24,y:11, dir:'down', talk:a=>a.shop('武器と防具の店',['ひのきのぼう','こんぼう','どうのつるぎ','ぬののふく','たびびとのふく','かわのよろい','かわのたて','かわのぼうし'])},
    {id:'item', img:'npc/141', x:23,y:17, dir:'down', talk:a=>a.shop('道具屋',['やくそう','どくけしそう','キメラのつばさ'])},
    {id:'elder', img:'npc/138', x:11,y:6, dir:'down', wander:true, talk:a=>a.say(['わしは この村の 村長じゃ。','黒い虎の魔王 ザンガが 世界を守る 白虎さまを 封印してしまった。','北の ほら穴には ガマおうという 魔物が 住みついておる。','まずは そやつを 倒して 力を つけるのじゃ。'])},
    {id:'girl', img:'npc/142', x:16,y:8, dir:'down', wander:true, talk:a=>a.say('村を 出て 西へ行くと 広い 野原よ。川の 橋を わたると 北に ほら穴が あるの。')},
    {id:'boy', img:'npc/143', x:9,y:12, dir:'down', wander:true, talk:a=>a.say('Yボタンで メニューが 開くんだって。つよさや じゅもんが 見られるよ！')},
    {id:'farmer', img:'npc/159', x:10,y:21, dir:'down', talk:a=>a.say('教会の 神父さまに 話せば 冒険の 記録を つけてくれるよ。')},
    {id:'dog', img:'npc/161', x:18,y:12, dir:'down', wander:true, talk:a=>a.say('ワンワン！')},
    {id:'cat', img:'npc/162', x:3,y:10, dir:'down', wander:true, talk:a=>a.say('ニャーン。')},
   ]},
  field:{name:'野原', tiles:field(), encounter:{rate:22, list:R1}, places:{V:{to:'village',x:1,y:11,dir:'right'}, c:{to:'cave',x:1,y:14,dir:'up'}}},
  cave:{name:'北のほら穴', dark:true, tiles:CAVE.map(r=>r.replace(/\./g,'g')), encounter:{rate:16, list:[...R1,...R2]}, exitTo:{to:'field',x:38,y:11,dir:'down'},
   chests:{'2,2':{item:'やくそう',n:3}, '16,8':{gold:120}, '11,8':{item:'どうのつるぎ',n:1}},
   npcs:[
    {id:'gama', img:'bosses/123', x:17,y:1, dir:'down', big:true, hideIf:'gama', talk:async a=>{
      await a.say(['ゲコゲコ…… この ほら穴は わしの すみかじゃ。','虎の 紋章を もつ 小僧め、ここで ひねりつぶして くれるわ！']);
      const r=await a.boss(123);
      if(r==='win'){ a.setFlag('gama');
        await a.say(['ガマおうを たおした！','ほら穴の おくから あたたかい 風が ふいてくる……','どこからか 声が きこえる。「虎の勇者よ…… わたしは 白虎……」','「ザンガの 封印を とくには 4つの 宝玉が 必要です……」','── 第1章 おわり ──','（続きの シナリオは あとから 足していけます）']); }
    }},
   ]},
 }});
})();
