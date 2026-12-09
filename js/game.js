// タイガークエスト 本体（入力・画面・地図・メニュー・戦闘・セーブ）
(() => {
'use strict';
const cv = document.getElementById('scr'), cx = cv.getContext('2d');
const W = 960, H = 640, TS = 64;
const FONT = "'DotGothic16','Hiragino Sans','Yu Gothic',sans-serif";
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pad3 = n => String(n).padStart(3, '0');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const VERSION = 'v0.2';
const snd = window.SND || { unlock() {}, bgm() {}, sfx() {}, jingle() {}, stop() {}, set() {}, settings: { bgm: 6, sfx: 7, mute: false } };

// ================= 画像 =================
const IMG = {};
function img(p) { if (!IMG[p]) { const i = new Image(); i.src = 'img/' + p + '.webp'; IMG[p] = i; } return IMG[p]; }
const ok = i => i && i.complete && i.naturalWidth > 0;
function preload(list, onp) {
  let n = 0; return Promise.all(list.map(p => new Promise(r => { const i = img(p); const d = () => { n++; onp && onp(n / list.length); r(); };
    if (i.complete) d(); else { i.onload = d; i.onerror = d; } })));
}
function drawImg(i, x, y, w, h, flip, alpha) {
  if (!ok(i)) return; cx.save(); if (alpha != null) cx.globalAlpha = alpha;
  if (flip) { cx.translate(x + w, y); cx.scale(-1, 1); cx.drawImage(i, 0, 0, w, h); } else cx.drawImage(i, x, y, w, h);
  cx.restore();
}
function fitH(i, h, maxW) { if (!ok(i)) return [h * 0.6, h]; let w = i.naturalWidth * h / i.naturalHeight; if (maxW && w > maxW) { h = h * maxW / w; w = maxW; } return [w, h]; }

// ================= 画面の大きさ =================
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
if (isTouch) document.body.classList.add('touch');
function resize() {
  const pad = isTouch ? 200 : 0;
  const aw = innerWidth - 16, ah = innerHeight - pad - 16;
  const s = Math.max(0.2, Math.min(aw / W, ah / H));
  cv.style.width = Math.floor(W * s) + 'px'; cv.style.height = Math.floor(H * s) + 'px';
}
addEventListener('resize', resize); resize();

// ================= 入力（キーボード・画面ボタン・コントローラー）=================
const held = { up: 0, down: 0, left: 0, right: 0, a: 0, b: 0, y: 0 };
const KEYMAP = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right',
  z: 'a', Enter: 'a', ' ': 'a', x: 'b', Escape: 'b', Backspace: 'b', c: 'y', m: 'y', Shift: 'y' };
const rep = {};
function down(k) { snd.unlock(); if (!held[k]) { held[k] = 1; press(k); rep[k] = performance.now() + 340; } }
function up(k) { held[k] = 0; delete rep[k]; }
addEventListener('keydown', e => { if (ovOpen || window.__tqModal) return; const k = KEYMAP[e.key] || KEYMAP[e.key.toLowerCase && e.key.toLowerCase()]; if (k) { e.preventDefault(); if (!e.repeat) down(k); } });
addEventListener('keyup', e => { const k = KEYMAP[e.key] || KEYMAP[e.key.toLowerCase && e.key.toLowerCase()]; if (k) up(k); });
document.querySelectorAll('#pad button').forEach(b => {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); down(k); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, () => up(k)));
});
cv.addEventListener('pointerdown', () => { snd.unlock(); if (!ui.length && scene === 'title') press('a'); });
const padPrev = {};
function pollPad() {
  const gps = navigator.getGamepads ? navigator.getGamepads() : [];
  const now = {};
  for (const gp of gps) { if (!gp) continue;
    const bt = i => gp.buttons[i] && gp.buttons[i].pressed;
    const ax = gp.axes || [];
    now.a = now.a || bt(0); now.b = now.b || bt(1); now.y = now.y || bt(3) || bt(2) || bt(9);
    now.up = now.up || bt(12) || ax[1] < -0.5; now.down = now.down || bt(13) || ax[1] > 0.5;
    now.left = now.left || bt(14) || ax[0] < -0.5; now.right = now.right || bt(15) || ax[0] > 0.5;
  }
  for (const k of ['up', 'down', 'left', 'right', 'a', 'b', 'y']) {
    if (now[k] && !padPrev[k]) down(k); else if (!now[k] && padPrev[k]) up(k);
    padPrev[k] = !!now[k];
  }
}
function repeatKeys(t) {
  if (!ui.length) return;
  for (const k of ['up', 'down', 'left', 'right']) if (held[k] && rep[k] && t > rep[k]) { rep[k] = t + 110; press(k); }
}

// ================= 文字入力の窓（HTML）=================
const ov = document.getElementById('ov'), ovbox = document.getElementById('ovbox');
let ovOpen = false;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function askName(title, def, sug) {
  return new Promise(res => {
    ovOpen = true; ov.style.display = 'flex';
    ovbox.innerHTML = `<p>${esc(title)}（6文字まで）</p><input id="nm" maxlength="6" value="${esc(def)}" autocomplete="off">
      <div class="sug">${sug.map(s => `<button data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div>
      <div class="row"><button id="nok">けってい</button></div>`;
    const inp = ovbox.querySelector('#nm');
    ovbox.querySelectorAll('.sug button').forEach(b => b.onclick = () => { inp.value = b.dataset.s; });
    const done = () => { const v = inp.value.trim().slice(0, 6) || def; ov.style.display = 'none'; ovOpen = false; for (const k in held) up(k); res(v); };
    ovbox.querySelector('#nok').onclick = done;
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); done(); } e.stopPropagation(); });
    setTimeout(() => inp.focus(), 50);
  });
}
function dataBox(text) {
  return new Promise(res => {
    ovOpen = true; ov.style.display = 'flex';
    ovbox.innerHTML = `<p>冒険の記録を 文字にしたものです。べつの機械に うつすときは「コピー」して、うつした先で 下の欄に はりつけて「よみこむ」を おしてください。</p>
      <textarea id="tx">${esc(text)}</textarea><div class="row"><button id="cp">コピー</button><button id="ld">よみこむ</button><button id="cl">とじる</button></div><p id="st" style="margin-top:10px"></p>`;
    const tx = ovbox.querySelector('#tx'), st = ovbox.querySelector('#st');
    const close = v => { ov.style.display = 'none'; ovOpen = false; for (const k in held) up(k); res(v); };
    ovbox.querySelector('#cp').onclick = () => { tx.select(); navigator.clipboard && navigator.clipboard.writeText(tx.value).then(() => st.textContent = 'コピーしました。', () => st.textContent = '文字を えらんで コピーしてください。'); };
    ovbox.querySelector('#ld').onclick = () => { try { const d = JSON.parse(tx.value); if (!d || !d.slots) throw 0; close(d); } catch (e) { st.textContent = '読みこめませんでした。文字が 全部 はりつけられているか たしかめてください。'; } };
    ovbox.querySelector('#cl').onclick = () => close(null);
  });
}

// ================= 窓と文字 =================
function win(x, y, w, h) {
  cx.fillStyle = 'rgba(0,0,0,0.9)'; rr(x, y, w, h, 10); cx.fill();
  cx.strokeStyle = '#fff'; cx.lineWidth = 4; rr(x + 3, y + 3, w - 6, h - 6, 8); cx.stroke();
}
function rr(x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); }
function txt(s, x, y, size = 28, col = '#fff', align = 'left') { cx.font = `${size}px ${FONT}`; cx.fillStyle = col; cx.textAlign = align; cx.textBaseline = 'top'; cx.fillText(s, x, y); }
function wrap(s, maxw, size = 28) {
  cx.font = `${size}px ${FONT}`; const out = [];
  for (const para of String(s).split('\n')) { let line = '';
    for (const ch of para) { if (cx.measureText(line + ch).width > maxw) { out.push(line); line = ch; } else line += ch; }
    out.push(line); }
  return out;
}

// ================= 画面の部品（約束で待つ形）=================
const ui = [];
let panels = []; // 窓の後ろに出す補助の窓（所持金など）
function push(w) { ui.push(w); return w; }
function pop(w) { const i = ui.indexOf(w); if (i >= 0) ui.splice(i, 1); }
function press(k) {
  if (ovOpen || window.__tqModal) return;
  if (ui.length) { ui[ui.length - 1].key(k); return; }
  if (scene === 'map' && !busy) mapKey(k);
  else if (scene === 'title' && !busy) titleKey(k);
}
// 会話：ページごとに A で進む。auto はミリ秒で自動送り（戦闘用）
function say(lines, o = {}) {
  if (!Array.isArray(lines)) lines = [lines];
  return new Promise(res => {
    const box = { x: 20, y: H - 200, w: W - 40, h: 180 };
    const pages = []; const all = [];
    for (const l of lines) all.push(...wrap(l, box.w - 60));
    for (let i = 0; i < all.length; i += 3) pages.push(all.slice(i, i + 3));
    let p = 0, t0 = performance.now(), timer = null;
    const w = { draw() { win(box.x, box.y, box.w, box.h); (pages[p] || []).forEach((l, i) => txt(l, box.x + 30, box.y + 26 + i * 44));
        if (!o.auto && Math.floor(performance.now() / 400) % 2) txt('▼', box.x + box.w - 50, box.y + box.h - 44, 24); },
      key(k) { if (k === 'a' || k === 'b') next(); } };
    const next = () => { if (performance.now() - t0 < 120) return; clearTimeout(timer); p++; t0 = performance.now();
      if (p >= pages.length) { if (!o.keep) pop(w); res(w); } else arm(); };
    const arm = () => { if (o.auto) timer = setTimeout(next, o.auto); };
    push(w); arm();
  });
}
// 選択肢：items は文字か {t, dis, r(右側の文字)}。戻り値は番号、B は -1
function choose(items, o = {}) {
  items = items.map(i => typeof i === 'string' ? { t: i } : i);
  return new Promise(res => {
    const cols = o.cols || 1, lh = o.lh || 48;
    const rows = Math.ceil(items.length / cols);
    const maxRows = o.maxRows || 9;
    const w0 = o.w || Math.min(W - 40, Math.max(220, ...items.map(i => { cx.font = `28px ${FONT}`; return cx.measureText(i.t).width + (i.r ? cx.measureText(i.r).width + 40 : 0); })) * cols + 90);
    const visRows = Math.min(rows, maxRows);
    const h0 = visRows * lh + 40 + (o.title ? 50 : 0);
    const x0 = o.x != null ? o.x : 20, y0 = o.y != null ? Math.min(o.y, H - h0 - 10) : 20;
    let i = clamp(o.start || 0, 0, items.length - 1), top = 0;
    const w = {
      draw() { win(x0, y0, w0, h0); let yy = y0 + 20;
        if (o.title) { txt(o.title, x0 + w0 / 2, yy, 26, '#ffd27a', 'center'); yy += 50; }
        const cw = (w0 - 40) / cols; const r0 = Math.floor(i / cols);
        if (r0 < top) top = r0; if (r0 >= top + visRows) top = r0 - visRows + 1;
        items.forEach((it, k) => { const r = Math.floor(k / cols), c = k % cols; if (r < top || r >= top + visRows) return;
          const xx = x0 + 20 + c * cw, ry = yy + (r - top) * lh;
          if (k === i && Math.floor(performance.now() / 300) % 3) txt('▶', xx, ry + 4, 24);
          txt(it.t, xx + 34, ry, 28, it.dis ? '#777' : '#fff');
          if (it.r) txt(it.r, xx + cw - 14, ry, 28, it.dis ? '#777' : '#fff', 'right'); });
        if (top > 0) txt('▲', x0 + w0 - 40, y0 + (o.title ? 60 : 8), 18); if (top + visRows < rows) txt('▼', x0 + w0 - 40, y0 + h0 - 30, 18);
        o.extra && o.extra(i); },
      key(k) {
        const i0 = i;
        if (k === 'up') i = (i - cols + items.length) % items.length;
        else if (k === 'down') i = (i + cols) % items.length;
        else if (k === 'left' && cols > 1) i = (i - 1 + items.length) % items.length;
        else if (k === 'right' && cols > 1) i = (i + 1) % items.length;
        else if (k === 'a') { if (items[i].dis && !o.allowDis) { snd.sfx('cancel'); return; } snd.sfx('ok'); if (!o.keep) pop(w); res(i); }
        else if (k === 'b' && o.cancel !== false) { snd.sfx('cancel'); pop(w); res(-1); }
        if (i !== i0) snd.sfx('cursor');
        o.onMove && o.onMove(i);
      } };
    w.close = () => pop(w);
    push(w);
  });
}
const yesno = (o = {}) => choose(['はい', 'いいえ'], Object.assign({ x: W - 260, y: H - 330 }, o)).then(i => i === 0);
// 好きな絵を描いて A/B を待つ窓
function showPanel(draw) { return new Promise(res => { const w = { draw, key(k) { if (k === 'a' || k === 'b') { pop(w); res(); } } }; push(w); }); }
let fade = 0;
async function fadeOut() { for (let i = 1; i <= 10; i++) { fade = i / 10; await sleep(30); } }
async function fadeIn() { for (let i = 9; i >= 0; i--) { fade = i / 10; await sleep(30); } }

// ================= 冒険の状態 =================
let G = null, scene = 'load', busy = 0;
function newChar(name, job, sex) {
  const c = { name, job, sex, lv: 1, exp: 0, hp: 1, mp: 0, eq: { w: 'ひのきのぼう', a: 'ぬののふく', s: null, h: null }, st: {}, seed: rnd(0, 999) };
  const s = stats(c); c.hp = s.maxhp; c.mp = s.maxmp; return c;
}
function stats(c) {
  const J = TQ.JOBS[c.job], L = c.lv - 1, v = k => 1 + (((c.seed * (k + 3) * 7919) % 100) - 50) / 600;
  const [hp, mp, str, agi, vit, int] = J.base.map((b, k) => Math.round(b + J.grow[k] * L * v(k)));
  const iv = n => n && TQ.ITEMS[n] ? TQ.ITEMS[n].v : 0;
  return { maxhp: hp, maxmp: mp, str, agi, vit, int, atk: str + iv(c.eq.w), def: Math.round(vit / 2) + iv(c.eq.a) + iv(c.eq.s) + iv(c.eq.h) };
}
function spellsOf(c) {
  return TQ_SPELLS.filter(s => s.l.some(([j, k, n]) => j === c.job && (k === 'l' ? c.lv >= n : (G.protect || 0) >= n)))
    .sort((a, b) => lvOf(a, c) - lvOf(b, c));
}
function lvOf(s, c) { const l = s.l.find(x => x[0] === c.job); return l ? (l[1] === 'l' ? l[2] : 100 + l[2]) : 999; }
const hero = () => G.party[0];
const alive = () => G.party.filter(c => c.hp > 0);
const imgOf = (c, view) => `party/${pad3(TQ.JOBS[c.job].img[c.sex === 'f' ? 1 : 0])}_${view}`;
function give(name, n = 1) { G.bag[name] = (G.bag[name] || 0) + n; }
function take(name, n = 1) { G.bag[name] = (G.bag[name] || 0) - n; if (G.bag[name] <= 0) delete G.bag[name]; }
function healAll() { for (const c of G.party) { const s = stats(c); if (c.hp > 0) { c.hp = s.maxhp; c.mp = s.maxmp; } } }

// ================= セーブ（クラウド→だめならこの機械）=================
const store = {
  db: null, uid: null, tried: false,
  async init() {
    if (this.tried) return; this.tried = true;
    try {
      const timeout = new Promise(r => setTimeout(() => r(null), 8000));
      const db = await Promise.race([window.claude && claude.use ? claude.use('db') : null, timeout]);
      const user = db ? await Promise.race([claude.use('user'), timeout]) : null;
      const uid = user ? await Promise.race([user.id(), timeout]) : null;
      if (db && uid) { this.db = db; this.uid = uid; }
    } catch (e) { this.db = null; }
  },
  key: i => 'tq_save_' + i,
  async get(i) {
    await this.init();
    if (this.db) { try { const s = await this.db.collection('data/users/' + this.uid).doc('slot' + i).get(); if (s.exists) return JSON.parse(s.data().json); } catch (e) {} }
    try { const v = localStorage.getItem(this.key(i)); return v ? JSON.parse(v) : null; } catch (e) { return null; }
  },
  async set(i, d) {
    await this.init(); const json = JSON.stringify(d); let okc = false;
    if (this.db) { try { await this.db.collection('data/users/' + this.uid).doc('slot' + i).set({ json, ts: Date.now() }); okc = true; } catch (e) {} }
    try { localStorage.setItem(this.key(i), json); okc = true; } catch (e) {}
    return okc;
  }
};
const summary = d => d ? `${d.party[0].name} Lv${d.party[0].lv} ${TQ.MAPS[d.map] ? TQ.MAPS[d.map].name : ''}` : '── なし ──';
async function slotList() { const out = []; for (let i = 1; i <= 3; i++) out.push(await store.get(i)); return out; }

// ================= 地図 =================
let M = null, npcs = [], P = { x: 0, y: 0, dir: 'down', mx: 0, my: 0, t: 1 }, trail = [], steps = 0, banner = null;
const BLOCK = 'TH~^|WB';
function tileAt(x, y) { const r = M.tiles[y]; return r ? (r[x] || 'T') : 'T'; }
function npcAt(x, y) { return npcs.find(n => !n.hidden && n.x === x && n.y === y); }
function passable(x, y) { if (x < 0 || y < 0 || y >= M.tiles.length || x >= M.tiles[0].length) return false; return !BLOCK.includes(tileAt(x, y)) && !npcAt(x, y); }
function loadMap(id, x, y, dir) {
  G.map = id; M = TQ.MAPS[id]; P.x = x; P.y = y; P.dir = dir || P.dir; P.t = 1; trail = [];
  npcs = (M.npcs || []).map(d => ({ d, x: d.x, y: d.y, dir: d.dir || 'down', ox: d.x, oy: d.y, t: 1, fx: d.x, fy: d.y, next: performance.now() + rnd(800, 2500), hidden: d.hideIf && G.flags[d.hideIf] }));
  if (M.town) G.visited[id] = { x, y };
  banner = { t: performance.now(), s: M.name };
  snd.bgm(mapMusic());
}
const mapMusic = () => (M && M.music) || (M && M.town ? 'town' : 'field');
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
function mapKey(k) {
  if (k === 'a') act(); else if (k === 'y') run(mainMenu);
}
function run(fn) { busy++; Promise.resolve().then(fn).catch(e => { console.error(e); window.showError && window.showError(e); }).finally(() => busy--); }
const api = {
  say, choose, yesno, give: (n, k) => give(n, k), flag: f => G.flags[f], setFlag: f => { G.flags[f] = 1; },
  hero: () => hero(), healAll, church: () => church(), tavern: () => tavern(), inn: p => inn(p), shop: (n, l) => shop(n, l),
  boss: async no => { const r = await battle([bossUnit(no)], { boss: true }); if (r === 'win') npcs.forEach(n => { if (n.d.hideIf && G.flags[n.d.hideIf]) n.hidden = true; }); return r; },
};
function act() {
  const [dx, dy] = DIRS[P.dir]; let tx = P.x + dx, ty = P.y + dy;
  let n = npcAt(tx, ty);
  if (!n && tileAt(tx, ty) === '|') n = npcAt(tx + dx, ty + dy);
  if (n) { const back = { up: 'down', down: 'up', left: 'right', right: 'left' }[P.dir]; if (!n.d.big) n.dir = back;
    run(async () => { await n.d.talk(api); n.dir = n.d.dir || 'down'; npcs.forEach(q => { q.hidden = !!(q.d.hideIf && G.flags[q.d.hideIf]); }); }); return; }
  if (tileAt(tx, ty) === 'B') run(() => openChest(tx, ty));
}
async function openChest(x, y) {
  const key = G.map + ':' + x + ',' + y;
  if (G.opened[key]) { await say('からっぽだ。'); return; }
  const c = (M.chests || {})[x + ',' + y]; G.opened[key] = 1;
  if (!c) { await say('からっぽだ。'); return; }
  if (c.gold) { G.gold += c.gold; await say(`たからばこを あけた！\n${c.gold}ゴールドを 手に入れた！`); }
  else { give(c.item, c.n || 1); await say(`たからばこを あけた！\n${c.item}${c.n > 1 ? 'を ' + c.n + 'こ' : 'を'} 手に入れた！`); }
}
function updateMap(dt, t) {
  // 主人公の移動
  if (P.t < 1) { P.t = Math.min(1, P.t + dt / 150); if (P.t >= 1) arrive(); }
  else if (!ui.length && !busy) {
    for (const k of ['up', 'down', 'left', 'right']) if (held[k]) {
      P.dir = k; const [dx, dy] = DIRS[k], nx = P.x + dx, ny = P.y + dy;
      if (passable(nx, ny) || exitTile(nx, ny)) { trail.unshift({ x: P.x, y: P.y, dir: k }); trail.length = 4; P.fx = P.x; P.fy = P.y; P.x = nx; P.y = ny; P.t = 0; }
      break;
    }
  }
  // 村の人の歩き回り
  for (const n of npcs) {
    if (n.t < 1) { n.t = Math.min(1, n.t + dt / 260); continue; }
    if (!n.d.wander || n.hidden || ui.length || busy || t < n.next) continue;
    n.next = t + rnd(1200, 3200);
    const k = pick(Object.keys(DIRS)), [dx, dy] = DIRS[k], nx = n.x + dx, ny = n.y + dy;
    n.dir = k;
    if (Math.abs(nx - n.ox) > 3 || Math.abs(ny - n.oy) > 3) continue;
    if (!passable(nx, ny) || (nx === P.x && ny === P.y) || 'dE'.includes(tileAt(nx, ny))) continue;
    n.fx = n.x; n.fy = n.y; n.x = nx; n.y = ny; n.t = 0;
  }
}
function exitTile(x, y) { return tileAt(x, y) === 'E' && M.exits; }
function arrive() {
  const c = tileAt(P.x, P.y);
  if (c === 'E' && M.exits) { const e = M.exits; return run(() => warp(e.to, e.x, e.y, e.dir)); }
  if (M.places && M.places[c]) { const e = M.places[c]; return run(() => warp(e.to, e.x, e.y, e.dir)); }
  if (c === 'X' && M.exitTo) { const e = M.exitTo; return run(() => warp(e.to, e.x, e.y, e.dir)); }
  if (M.encounter) {
    steps++;
    let rate = M.encounter.rate * (c === 'F' ? 0.7 : 1) * (G.ward > 0 ? 2.5 : 1);
    if (G.ward > 0) G.ward--;
    if (steps > 3 && Math.random() < 1 / rate) { steps = 0; run(randomBattle); }
  }
}
async function warp(to, x, y, dir) { snd.sfx('door'); await fadeOut(); loadMap(to, x, y, dir); await fadeIn(); }

// ---- 地面の絵（その場で描いて取っておく）----
const TILEC = {};
function tileCanvas(ch, ax, ay) {
  const v = (ax * 7 + ay * 13) % 3, key = ch + v;
  if (TILEC[key]) return TILEC[key];
  const c = document.createElement('canvas'); c.width = c.height = TS; const g = c.getContext('2d');
  const R = (seed => () => (seed = (seed * 9301 + 49297) % 233280) / 233280)(ch.charCodeAt(0) * 31 + v * 7);
  const fill = col => { g.fillStyle = col; g.fillRect(0, 0, TS, TS); };
  const dots = (col, n, s = 3) => { g.fillStyle = col; for (let i = 0; i < n; i++) g.fillRect(R() * TS, R() * TS, s, s); };
  const grassBase = (a, b) => { fill(a); dots(b, 14, 3); g.fillStyle = b; for (let i = 0; i < 6; i++) { const x = R() * TS, y = R() * TS; g.fillRect(x, y, 2, 8); g.fillRect(x + 3, y + 2, 2, 6); } };
  switch (ch) {
    case '.': grassBase('#4f9d3a', '#3f8a2e'); break;
    case ',': grassBase('#5fae47', '#4c9a38'); break;
    case '*': grassBase('#5fae47', '#4c9a38'); for (let i = 0; i < 5; i++) { g.fillStyle = pick(['#ff6b8a', '#ffd23f', '#fff']); const x = 8 + R() * 48, y = 8 + R() * 48; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); g.fillStyle = '#c47'; g.fillRect(x - 1, y - 1, 2, 2); } break;
    case ':': case 'E': fill('#d8b878'); dots('#c4a060', 20, 4); dots('#e8cc90', 10, 3); break;
    case 's': fill('#e6d39a'); dots('#d1bb7f', 20, 3); break;
    case 'T': case 'F': grassBase(ch === 'F' ? '#3e8a2f' : '#5fae47', '#357a26');
      const tree = (x, y, r) => { g.fillStyle = '#6b4423'; g.fillRect(x - 4, y, 8, r * 0.9); g.fillStyle = '#1f5f1f'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#2f7f2a'; g.beginPath(); g.arc(x - r * 0.25, y - r * 0.3, r * 0.6, 0, 7); g.fill(); g.fillStyle = '#000'; g.lineWidth = 2; g.strokeStyle = '#123'; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };
      if (ch === 'T') tree(32, 28, 24); else { tree(18, 22, 15); tree(46, 30, 16); tree(26, 46, 13); } break;
    case '~': fill('#2b6fd6'); g.strokeStyle = '#7fb4ff'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { const y = 14 + i * 18 + v * 3; g.beginPath(); g.moveTo(8 + i * 6, y); g.quadraticCurveTo(20 + i * 6, y - 6, 32 + i * 6, y); g.stroke(); } break;
    case '^': grassBase('#4f9d3a', '#3f8a2e'); g.fillStyle = '#8a7a6a'; g.beginPath(); g.moveTo(2, 60); g.lineTo(32, 6); g.lineTo(62, 60); g.fill(); g.fillStyle = '#6a5a4a'; g.beginPath(); g.moveTo(32, 6); g.lineTo(62, 60); g.lineTo(36, 60); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(32, 6); g.lineTo(42, 24); g.lineTo(32, 20); g.lineTo(24, 22); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 2; g.beginPath(); g.moveTo(2, 60); g.lineTo(32, 6); g.lineTo(62, 60); g.stroke(); break;
    case 'H': fill('#9c6b45'); g.fillStyle = '#7d5435'; for (let y = 0; y < TS; y += 16) { g.fillRect(0, y, TS, 2); for (let x = (y / 16) % 2 * 16; x < TS; x += 32) g.fillRect(x, y, 2, 16); } g.strokeStyle = '#4a2f1c'; g.lineWidth = 3; g.strokeRect(1, 1, TS - 2, TS - 2); break;
    case 'f': case 'd': fill('#c89a62'); g.fillStyle = '#b3854f'; for (let y = 0; y < TS; y += 16) g.fillRect(0, y, TS, 2); if (ch === 'd') { g.fillStyle = '#7a4d28'; g.fillRect(8, 0, 48, 10); } break;
    case 'r': fill('#c89a62'); g.fillStyle = '#b8283a'; g.fillRect(0, 0, TS, TS); g.fillStyle = '#e0b040'; g.fillRect(0, 0, 4, TS); g.fillRect(TS - 4, 0, 4, TS); break;
    case '|': fill('#c89a62'); g.fillStyle = '#8a5a30'; g.fillRect(0, 14, TS, 40); g.fillStyle = '#a8743f'; g.fillRect(0, 14, TS, 10); g.strokeStyle = '#4a2f1c'; g.lineWidth = 2; g.strokeRect(0, 14, TS, 40); break;
    case '=': fill('#2b6fd6'); g.fillStyle = '#a06a3a'; g.fillRect(0, 6, TS, 52); g.fillStyle = '#7a4d28'; for (let x = 0; x < TS; x += 12) g.fillRect(x, 6, 2, 52); break;
    case 'V': grassBase('#4f9d3a', '#3f8a2e'); [[16, 30], [44, 26], [30, 46]].forEach(([x, y]) => { g.fillStyle = '#e8e0d0'; g.fillRect(x - 10, y - 4, 20, 14); g.fillStyle = '#c0392b'; g.beginPath(); g.moveTo(x - 13, y - 3); g.lineTo(x, y - 15); g.lineTo(x + 13, y - 3); g.fill(); g.fillStyle = '#5a3a20'; g.fillRect(x - 3, y + 3, 6, 7); }); break;
    case 'c': grassBase('#4f9d3a', '#3f8a2e'); g.fillStyle = '#7a6a5a'; g.beginPath(); g.arc(32, 44, 28, Math.PI, 0); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(32, 50, 14, Math.PI, 0); g.fill(); g.fillRect(18, 50, 28, 12); break;
    case 'W': fill('#3b3530'); dots('#2a2521', 12, 6); dots('#4a433c', 10, 5); break;
    case 'g': case 'X': fill('#6b5d50'); dots('#5d5045', 16, 4); dots('#7a6b5c', 8, 3); if (ch === 'X') { g.fillStyle = '#f0e0a0'; g.globalAlpha = 0.5; g.fillRect(0, 0, TS, TS); g.globalAlpha = 1; } break;
    case 'B': fill('#6b5d50'); g.fillStyle = '#8a5a2a'; g.fillRect(12, 22, 40, 30); g.fillStyle = '#b07a3a'; g.fillRect(12, 16, 40, 12); g.fillStyle = '#e0c040'; g.fillRect(28, 28, 8, 10); g.strokeStyle = '#3a2410'; g.lineWidth = 2; g.strokeRect(12, 16, 40, 36); break;
    default: fill('#000');
  }
  TILEC[key] = c; return c;
}
function lerp(a, b, t) { return a + (b - a) * t; }
function drawMap(t) {
  const px = lerp(P.fx ?? P.x, P.x, P.t) * TS, py = lerp(P.fy ?? P.y, P.y, P.t) * TS;
  const camx = px - W / 2 + TS / 2, camy = py - H / 2 + TS / 2;
  cx.fillStyle = M.dark ? '#111' : '#1f5f1f'; cx.fillRect(0, 0, W, H);
  const x0 = Math.floor(camx / TS) - 1, y0 = Math.floor(camy / TS) - 1;
  const outside = M.town ? 'T' : (M.dark ? 'W' : '^');
  for (let y = y0; y < y0 + H / TS + 3; y++) for (let x = x0; x < x0 + W / TS + 3; x++) {
    let ch = (y < 0 || x < 0 || y >= M.tiles.length || x >= M.tiles[0].length) ? outside : tileAt(x, y);
    if (ch === 'B' && G.opened[G.map + ':' + x + ',' + y]) ch = 'g';
    cx.drawImage(tileCanvas(ch, x, y), Math.round(x * TS - camx), Math.round(y * TS - camy));
  }
  // 人を y の順に
  const actors = [];
  npcs.forEach(n => { if (!n.hidden) actors.push({ x: lerp(n.fx, n.x, n.t), y: lerp(n.fy, n.y, n.t), dir: n.dir, img: n.d.img, big: n.d.big, mov: n.t < 1 }); });
  const mov = P.t < 1;
  G.party.forEach((c, i) => {
    if (i === 0) actors.push({ x: px / TS, y: py / TS, dir: P.dir, c, mov });
    else { const a = trail[i - 1], b = trail[i - 2] || { x: P.x, y: P.y }; if (!a) return; actors.push({ x: lerp(a.x, b.x, P.t >= 1 ? 0 : P.t) , y: lerp(a.y, b.y, P.t >= 1 ? 0 : P.t), dir: (trail[i - 2] || P).dir || P.dir, c, mov, dead: c.hp <= 0 }); }
  });
  // 後ろの仲間は「その前の位置」から「次の位置」へ動く
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) {
    const view = a.dir === 'up' ? 'back' : (a.dir === 'down' ? 'front' : 'side');
    let p;
    if (a.c) p = imgOf(a.c, view); else if (a.big) p = a.img; else p = `${a.img}_${view}`;
    const im = img(p); const h = a.big ? TS * 2.6 : TS * 1.42;
    const [w, hh] = fitH(im, h, a.big ? TS * 3.2 : TS * 1.5);
    const bob = a.mov ? Math.abs(Math.sin(t / 70)) * 4 : 0;
    const sx = a.x * TS - camx + TS / 2 - w / 2, sy = a.y * TS - camy + TS - hh + 2 - bob;
    cx.fillStyle = 'rgba(0,0,0,0.25)'; cx.beginPath(); cx.ellipse(a.x * TS - camx + TS / 2, a.y * TS - camy + TS - 4, w * 0.32, 7, 0, 0, 7); cx.fill();
    drawImg(im, sx, sy, w, hh, a.dir === 'left', a.dead ? 0.4 : null);
  }
  if (M.dark) { const gr = cx.createRadialGradient(W / 2 + TS / 2, H / 2 + TS / 2, 120, W / 2, H / 2, 420); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.85)'); cx.fillStyle = gr; cx.fillRect(0, 0, W, H); }
  if (banner && t - banner.t < 2200) { const a = Math.min(1, (2200 - (t - banner.t)) / 400); cx.globalAlpha = a; win(W / 2 - 180, 30, 360, 70); txt(banner.s, W / 2, 50, 30, '#fff', 'center'); cx.globalAlpha = 1; }
}

// ================= 状態の窓 =================
function partyBar(y = 12, hi = -1) {
  const n = G.party.length, w = Math.min(230, (W - 40) / n - 10), tot = n * (w + 10) - 10, x0 = (W - tot) / 2;
  G.party.forEach((c, i) => { const s = stats(c), x = x0 + i * (w + 10);
    win(x, y, w, 150); if (i === hi) { cx.strokeStyle = '#ffd27a'; cx.lineWidth = 4; rr(x + 3, y + 3, w - 6, 144, 8); cx.stroke(); }
    const col = c.hp <= 0 ? '#ff5050' : (c.hp < s.maxhp / 4 ? '#ffb040' : '#fff');
    txt(c.name, x + 18, y + 16, 26, col); txt(`H ${c.hp}`, x + 18, y + 52, 24, col); txt(`M ${c.mp}`, x + 18, y + 82, 24, col); txt(`Lv:${c.lv}`, x + 18, y + 112, 22, col);
    if (c.st.sleep) txt('ねむり', x + w - 16, y + 112, 20, '#9cf', 'right'); });
}
function goldPanel() { win(W - 230, 20, 210, 70); txt(`${G.gold} G`, W - 46, 40, 28, '#ffd27a', 'right'); }

// ================= メニュー =================
async function pickMember(title, filter) {
  const i = await choose(G.party.map(c => ({ t: c.name, r: c.job, dis: filter ? !filter(c) : false })), { x: 260, y: 20, title });
  return i < 0 ? null : G.party[i];
}
async function mainMenu() {
  panels = [() => partyBar(H - 170), goldPanel];
  try { for (;;) {
    const i = await choose(['つよさ', 'じゅもん', 'どうぐ', 'そうび', 'さくせん', 'せってい'], { x: 20, y: 20, w: 220 });
    if (i < 0) break;
    if (i === 0) await statusMenu();
    if (i === 1) await spellMenu();
    if (i === 2) await itemMenu();
    if (i === 3) await equipMenu();
    if (G._close) { G._close = false; break; }
    if (i === 5) { await soundSettings(); continue; }
    if (i === 4) await say(['いまは みんな「ガンガンいこうぜ」で たたかう。', '（さくせんの えらびかたは このあと 足していく予定です）']);
  } } finally { panels = []; }
}
async function statusMenu() {
  const c = await pickMember('だれの つよさ？'); if (!c) return;
  const s = stats(c), next = TQ.expFor(c.lv + 1) - c.exp;
  await showPanel(() => { win(40, 20, W - 80, 420); const im = img(imgOf(c, 'front')); const [w, h] = fitH(im, 360, 260); drawImg(im, 80, 50, w, h);
    const L = [['なまえ', c.name], ['しょくぎょう', c.job + (c.sex === 'f' ? '（女）' : '（男）')], ['レベル', c.lv], ['HP', `${c.hp} / ${s.maxhp}`], ['MP', `${c.mp} / ${s.maxmp}`],
      ['ちから', s.str], ['すばやさ', s.agi], ['たいりょく', s.vit], ['かしこさ', s.int], ['こうげき力', s.atk], ['しゅび力', s.def], ['つぎのレベルまで', Math.max(0, next)]];
    L.forEach(([a, b], k) => { const col = k < 6 ? 0 : 1, row = k < 6 ? k : k - 6; txt(a, 360 + col * 280, 50 + row * 60, 24, '#ffd27a'); txt(String(b), 360 + col * 280, 76 + row * 60, 26); });
    const eqs = ['w', 'a', 's', 'h'].map(k => c.eq[k] || '──').join('  ');
    txt('そうび: ' + eqs, 80, 410, 22); });
}
async function spellMenu() {
  const c = await pickMember('だれの じゅもん？'); if (!c) return;
  const list = spellsOf(c);
  if (!list.length) { await say(`${c.name}は まだ じゅもんも とくぎも おぼえていない。`); return; }
  for (;;) {
    const fx = list.map(s => TQ.fxOf(s));
    const i = await choose(list.map((s, k) => ({ t: s.n, r: s.mp < 0 ? 'ぜんぶ' : String(s.mp), dis: !['heal', 'rev', 'cure', 'field'].includes(fx[k].t) || c.hp <= 0 || c.mp < Math.max(0, s.mp) })), { x: 260, y: 20, maxRows: 8, cols: 1, title: `${c.name}  MP ${c.mp}`,
      extra: k => { win(560, 100, 380, 130); wrap(list[k].d, 320, 24).slice(0, 3).forEach((l, j) => txt(l, 590, 120 + j * 32, 24)); } });
    if (i < 0) return;
    await useSpellField(c, list[i], fx[i]);
    if (G._close) return;
  }
}
async function useSpellField(c, s, f) {
  if (f.t === 'field') {
    if (f.f === 'warp') { const towns = Object.keys(G.visited); const k = await choose(towns.map(t => TQ.MAPS[t].name), { x: 300, y: 120, title: 'どこへ？' }); if (k < 0) return; c.mp -= s.mp; await say(`${c.name}は ${s.n}を となえた！`); const v = G.visited[towns[k]]; const m = TQ.MAPS[towns[k]]; await warp(towns[k], m.exits ? 1 : v.x, m.exits ? 11 : v.y, 'right'); G._close = true; return; }
    if (f.f === 'exit') { if (!M.exitTo) { await say('ここでは つかえない。'); return; } c.mp -= s.mp; await say(`${c.name}は ${s.n}を となえた！`); const e = M.exitTo; await warp(e.to, e.x, e.y, e.dir); G._close = true; return; }
    if (f.f === 'ward') { c.mp -= Math.max(0, s.mp); G.ward = 120; await say(`${c.name}は ${s.n}を つかった！\nしばらく 弱い魔物が よってこなくなった。`); return; }
    if (f.f === 'dig') { c.mp -= Math.max(0, s.mp); const g = rnd(0, 3) ? rnd(1, 20) : 0; G.gold += g; await say(g ? `${c.name}は あなを ほった！\n${g}ゴールドを みつけた！` : `${c.name}は あなを ほった！\nしかし なにも みつからなかった。`); return; }
    await say(`${c.name}は ${s.n}を つかった！\nしかし ここでは とくに なにも おこらなかった。`); return;
  }
  const tgt = f.a === 'party' || f.a === 'self' ? null : await pickMember('だれに？', f.t === 'rev' ? x => x.hp <= 0 : x => x.hp > 0);
  if (!tgt && !(f.a === 'party' || f.a === 'self')) return;
  c.mp -= Math.max(0, s.mp);
  const msgs = applySupport(c, s.n, f, f.a === 'party' ? G.party.filter(x => x.hp > 0) : [f.a === 'self' ? c : tgt]);
  await say([`${c.name}は ${s.n}を となえた！`, ...msgs]);
}
function applySupport(c, name, f, targets) {
  const out = []; if (['heal', 'rev', 'cure'].includes(f.t)) snd.sfx('heal');
  for (const t of targets) { const s = stats(t);
    if (f.t === 'heal') { if (t.hp <= 0) continue; const v = rnd(f.v[0], f.v[1]); const before = t.hp; t.hp = Math.min(s.maxhp, t.hp + v); out.push(`${t.name}の キズが ${t.hp - before}ポイント かいふくした！`); }
    else if (f.t === 'rev') { if (t.hp > 0) { out.push(`${t.name}は いきている。`); continue; } if (Math.random() < (f.v === 1 ? 1 : f.v + 0.3)) { t.hp = f.v === 1 ? s.maxhp : Math.max(1, Math.floor(s.maxhp * (f.v === 0.3 ? 0 : 0.5))) ; out.push(`${t.name}は いきかえった！`); } else out.push(`しかし ${t.name}は いきかえらなかった……`); }
    else if (f.t === 'cure') { t.st = {}; out.push(`${t.name}の からだが かるくなった！`); }
  }
  return out.length ? out : ['しかし なにも おこらなかった。'];
}
async function itemMenu() {
  for (;;) {
    const names = Object.keys(G.bag);
    if (!names.length) { await say('どうぐを なにも もっていない。'); return; }
    const i = await choose(names.map(n => ({ t: n, r: '×' + G.bag[n] })), { x: 260, y: 20, title: 'どうぐ', maxRows: 8 });
    if (i < 0) return;
    const n = names[i], it = TQ.ITEMS[n];
    if (it.k !== 'i') { await say(`${n}は「そうび」で みにつけられる。`); continue; }
    if (it.use === 'warp') { const towns = Object.keys(G.visited); const k = towns.length > 1 ? await choose(towns.map(t => TQ.MAPS[t].name), { x: 300, y: 120, title: 'どこへ？' }) : 0; if (k < 0) continue; take(n); await say(`${n}を 空に なげた！`); await warp(towns[k], 1, 11, 'right'); G._close = true; return; }
    const c = await pickMember('だれに つかう？', x => x.hp > 0); if (!c) continue;
    take(n);
    if (it.use === 'heal') { snd.sfx('heal'); const s = stats(c), b = c.hp; c.hp = Math.min(s.maxhp, c.hp + rnd(it.v[0], it.v[1])); await say(`${c.name}は ${n}を つかった！\nキズが ${c.hp - b}ポイント かいふくした！`); }
    else { c.st = {}; await say(`${c.name}は ${n}を つかった！\nどくが きえた！`); }
  }
}
// 音の設定：上下で えらぶ、左右で 大きさ、A で切りかえ・もどる
function soundSettings() {
  return new Promise(res => {
    const S = snd.settings; let i = 0;
    const rows = () => [['BGMの 音量', S.bgm], ['効果音の 音量', S.sfx], ['音', S.mute ? 'なし' : 'あり'], ['もどる', '']];
    const x0 = 200, y0 = 120, w0 = 560, h0 = 300;
    const w = { draw() { win(x0, y0, w0, h0); txt('せってい', x0 + w0 / 2, y0 + 20, 26, '#ffd27a', 'center');
        rows().forEach(([a, v], k) => { const yy = y0 + 70 + k * 52; if (k === i) txt('▶', x0 + 24, yy + 4, 24); txt(a, x0 + 58, yy, 28);
          if (typeof v === 'number') { for (let b = 0; b < 10; b++) { cx.fillStyle = b < v ? '#ffd27a' : '#444'; cx.fillRect(x0 + 300 + b * 22, yy + 6, 16, 22); } }
          else if (v) txt(v, x0 + w0 - 40, yy, 28, '#fff', 'right'); });
        txt('左右で 音量を かえる', x0 + w0 / 2, y0 + h0 - 40, 20, '#aaa', 'center'); },
      key(k) {
        if (k === 'up') { i = (i + 3) % 4; snd.sfx('cursor'); }
        else if (k === 'down') { i = (i + 1) % 4; snd.sfx('cursor'); }
        else if ((k === 'left' || k === 'right') && i < 2) { const key = i === 0 ? 'bgm' : 'sfx'; snd.set(key, clamp(S[key] + (k === 'right' ? 1 : -1), 0, 10)); snd.sfx('cursor'); }
        else if ((k === 'a' || k === 'left' || k === 'right') && i === 2) { snd.set('mute', !S.mute); snd.sfx('ok'); }
        else if ((k === 'a' && i === 3) || k === 'b') { snd.sfx('cancel'); pop(w); res(); }
      } };
    push(w);
  });
}
const SLOT = { w: 'ぶき', a: 'よろい', s: 'たて', h: 'かぶと' };
async function equipMenu() {
  const c = await pickMember('だれの そうび？'); if (!c) return;
  for (;;) {
    const ks = Object.keys(SLOT);
    const i = await choose(ks.map(k => ({ t: SLOT[k], r: c.eq[k] || '──' })), { x: 260, y: 20, w: 520, title: `${c.name}の そうび`, extra: () => { const s = stats(c); win(20, H - 110, W - 40, 90); txt(`こうげき力 ${s.atk}   しゅび力 ${s.def}`, 50, H - 80, 26); } });
    if (i < 0) return;
    const k = ks[i]; const opts = Object.keys(G.bag).filter(n => TQ.ITEMS[n].k === k);
    const j = await choose([...opts.map(n => ({ t: n, r: (k === 'w' ? '攻+' : '守+') + TQ.ITEMS[n].v })), { t: 'はずす' }], { x: 300, y: 80, title: SLOT[k] });
    if (j < 0) continue;
    if (c.eq[k]) give(c.eq[k]);
    if (j < opts.length) { take(opts[j]); c.eq[k] = opts[j]; } else c.eq[k] = null;
  }
}

// ================= 店・宿屋・教会・酒場 =================
async function shop(name, list) {
  panels = [goldPanel];
  try {
    await say(`いらっしゃい！ ここは ${name}だ。`, { keep: false });
    for (;;) {
      const m = await choose(['かう', 'うる', 'やめる'], { x: 20, y: 20, w: 220 });
      if (m < 0 || m === 2) break;
      if (m === 0) {
        const i = await choose(list.map(n => ({ t: n, r: TQ.ITEMS[n].p + 'G' })), { x: 260, y: 20, title: 'なにを かう？', maxRows: 8,
          extra: k => { const it = TQ.ITEMS[list[k]]; win(20, H - 110, W - 40, 90); txt(it.k === 'i' ? (it.use === 'heal' ? 'HPを 少し かいふくする' : it.use === 'cure' ? 'どくを なおす' : '行ったことのある 村へ もどる') : `${SLOT[it.k]}  ${it.k === 'w' ? 'こうげき力' : 'しゅび力'} +${it.v}`, 50, H - 80, 26); } });
        if (i < 0) continue;
        const n = list[i], it = TQ.ITEMS[n];
        if (G.gold < it.p) { await say('おかねが たりないようだね。'); continue; }
        G.gold -= it.p; give(n);
        if (it.k !== 'i') { await say(`${n}だね。いま そうびして いくかい？`); if (await yesno()) { const c = await pickMember('だれが そうびする？'); if (c) { if (c.eq[it.k]) give(c.eq[it.k]); take(n); c.eq[it.k] = n; await say(`${c.name}は ${n}を そうびした！`); } } }
        else await say(`${n}だね。まいど ありがとう！`);
      } else {
        const names = Object.keys(G.bag);
        if (!names.length) { await say('うるものが ないようだね。'); continue; }
        const i = await choose(names.map(n => ({ t: n, r: Math.floor(TQ.ITEMS[n].p / 2) + 'G' })), { x: 260, y: 20, title: 'なにを うる？', maxRows: 8 });
        if (i < 0) continue;
        const n = names[i], pr = Math.floor(TQ.ITEMS[n].p / 2);
        await say(`${n}なら ${pr}ゴールドで かいとろう。いいかね？`); if (await yesno()) { take(n); G.gold += pr; }
      }
    }
    await say('また きてくれよな！');
  } finally { panels = []; }
}
async function inn(per) {
  const cost = per * G.party.length;
  panels = [goldPanel];
  try {
    await say(`旅人の 宿屋へ ようこそ。ひとばん ${cost}ゴールドですが おとまりに なりますか？`);
    if (!(await yesno())) { await say('またの おこしを おまちしています。'); return; }
    if (G.gold < cost) { await say('おかねが たりないようですね……'); return; }
    G.gold -= cost; await say('では ごゆっくり おやすみください。'); snd.stop(); await fadeOut(); snd.jingle('levelup'); healAll(); await sleep(500); await fadeIn();
    snd.bgm(mapMusic()); await say('おはようございます。ゆうべは よく おやすみに なれましたか？\nいってらっしゃいませ。');
  } finally { panels = []; }
}
async function church() {
  panels = [goldPanel];
  try {
    await say('教会へ ようこそ。かみの みちびきを もとめる ものよ。');
    for (;;) {
      const i = await choose(['冒険の記録をつける', 'いきかえらせる', 'どくを なおす', 'やめる'], { x: 20, y: 20, w: 360 });
      if (i < 0 || i === 3) break;
      if (i === 0) {
        const sl = await slotList();
        const k = await choose(sl.map((d, j) => `${j + 1}: ${summary(d)}`), { x: 20, y: 120, title: 'どこに 記録する？', w: 640 });
        if (k < 0) continue;
        if (sl[k]) { await say('すでに 記録が あります。うわがき しても よいですか？'); if (!(await yesno())) continue; }
        const ok2 = await store.set(k + 1, snapshot());
        await say(ok2 ? ['冒険の記録を つけました。', store.db ? '（この記録は iPhoneでも Macでも 読みこめます）' : '（この記録は この機械の中に のこります）'] : '記録に しっぱいしました。もう一度 ためしてください。');
      }
      if (i === 1) {
        const dead = G.party.filter(c => c.hp <= 0);
        if (!dead.length) { await say('いきかえらせる ひとは いないようです。'); continue; }
        const k = await choose(dead.map(c => ({ t: c.name, r: c.lv * 10 + 'G' })), { x: 300, y: 120, title: 'だれを？' }); if (k < 0) continue;
        const c = dead[k], cost = c.lv * 10;
        if (G.gold < cost) { await say('おかねが たりないようです。'); continue; }
        G.gold -= cost; c.hp = stats(c).maxhp; await say(`かみよ…… ${c.name}に もう一度 いのちを！\n${c.name}は いきかえった！`);
      }
      if (i === 2) { G.party.forEach(c => c.st = {}); await say('どくを はらいました。'); }
    }
    await say('あなたに かみの ごかごが ありますように。');
  } finally { panels = []; }
}
async function tavern() {
  await say('ここは 旅人たちが 仲間を もとめて 集まる 酒場です。');
  for (;;) {
    const i = await choose(['仲間を つくる', '仲間に いれる', '仲間を はずす', 'やめる'], { x: 20, y: 20, w: 300 });
    if (i < 0 || i === 3) break;
    if (i === 0) {
      if (G.roster.length >= 20) { await say('もう これいじょう 登録できません。'); continue; }
      const j = await choose(TQ.TAVERN_JOBS.map(n => ({ t: n })), { x: 340, y: 20, title: 'どの しょくぎょう？', maxRows: 9,
        extra: k => { const J = TQ.JOBS[TQ.TAVERN_JOBS[k]]; const im = img(`party/${pad3(J.img[0])}_front`), im2 = img(`party/${pad3(J.img[1])}_front`); const [w, h] = fitH(im, 300, 200), [w2, h2] = fitH(im2, 300, 200); drawImg(im, 640, 60, w, h); drawImg(im2, 790, 60, w2, h2); } });
      if (j < 0) continue;
      const job = TQ.TAVERN_JOBS[j];
      const sx = await choose(['男', '女'], { x: 340, y: 120, title: 'せいべつは？', extra: k => { const im = img(`party/${pad3(TQ.JOBS[job].img[k])}_front`); const [w, h] = fitH(im, 360, 260); drawImg(im, 640, 60, w, h); } });
      if (sx < 0) continue;
      const pool = TQ.NAMES[sx ? 'f' : 'm'];
      const nm = await askName('なまえを つけてください', pick(pool), [...pool].sort(() => Math.random() - 0.5).slice(0, 6));
      const c = newChar(nm, job, sx ? 'f' : 'm'); G.roster.push(c);
      await say(`${job}の ${nm}を 登録しました。「仲間に いれる」で つれていけます。`);
    }
    if (i === 1) {
      if (!G.roster.length) { await say('登録している 人が いません。'); continue; }
      if (G.party.length >= 4) { await say('もう 4人 そろっています。'); continue; }
      const k = await choose(G.roster.map(c => ({ t: c.name, r: `${c.job} Lv${c.lv}` })), { x: 340, y: 20, title: 'だれを いれる？', maxRows: 8 });
      if (k < 0) continue;
      const c = G.roster.splice(k, 1)[0]; G.party.push(c); await say(`${c.name}が 仲間に くわわった！`);
    }
    if (i === 2) {
      if (G.party.length < 2) { await say('はずせる 仲間が いません。'); continue; }
      const k = await choose(G.party.slice(1).map(c => ({ t: c.name, r: c.job })), { x: 340, y: 20, title: 'だれを はずす？' });
      if (k < 0) continue;
      const c = G.party.splice(k + 1, 1)[0]; G.roster.push(c); await say(`${c.name}は 酒場で まっています。`);
    }
  }
  await say('またの おこしを おまちしています。');
}

// ================= 戦闘 =================
let BT = null;
function unitFromNo(no) { const m = TQ.monster(no); return Object.assign(m, { max: m.hp, b: { atk: 1, def: 1, agi: 1 }, st: {} }); }
function bossUnit(no) { const d = TQ.BOSS[no], b = TQ_BOSSDEF.find(x => x.no === no);
  return { no, name: d.name || b.name, img: 'bosses/' + pad3(no), hp: d.hp, max: d.hp, atk: d.atk, def: d.def, agi: d.agi, exp: d.exp, gold: d.gold, moves: d.moves, boss: true, b: { atk: 1, def: 1, agi: 1 }, st: {} }; }
async function randomBattle() {
  const list = M.encounter.list; const kinds = rnd(1, Math.min(2, list.length)); const en = [];
  for (let k = 0; k < kinds; k++) { const no = pick(list), n = rnd(1, k ? 2 : 3); for (let j = 0; j < n && en.length < 4; j++) en.push(unitFromNo(no)); }
  await battle(en);
}
function labelEnemies(en) {
  const cnt = {}; en.forEach(e => cnt[e.no] = (cnt[e.no] || 0) + 1); const seen = {};
  en.forEach(e => { if (cnt[e.no] > 1) { seen[e.no] = (seen[e.no] || 0) + 1; e.label = e.name + 'ABCD'[seen[e.no] - 1]; } else e.label = e.name; });
}
function layoutEnemies() {
  const live = BT.en; const hs = live.map(e => e.boss ? 330 : 210);
  const sizes = live.map((e, i) => fitH(img(e.img), hs[i], e.boss ? 520 : 230));
  const gap = 20, tot = sizes.reduce((a, s) => a + s[0], 0) + gap * (sizes.length - 1); let x = (W - tot) / 2;
  live.forEach((e, i) => { e.dx = x; e.dw = sizes[i][0]; e.dh = sizes[i][1]; e.dy = 430 - sizes[i][1]; x += sizes[i][0] + gap; });
}
function drawBattle(t) {
  const gr = cx.createLinearGradient(0, 0, 0, H);
  if (M.dark) { gr.addColorStop(0, '#0d0a08'); gr.addColorStop(1, '#2a2018'); } else { gr.addColorStop(0, '#0e1a3a'); gr.addColorStop(0.55, '#24406a'); gr.addColorStop(0.56, '#2f5a2a'); gr.addColorStop(1, '#1b3a18'); }
  cx.fillStyle = gr; cx.fillRect(0, 0, W, H);
  cx.save(); if (BT.shake > t) cx.translate(rnd(-8, 8), rnd(-6, 6));
  for (const e of BT.en) {
    if (e.gone) continue;
    let a = 1; if (e.dying) { a = Math.max(0, 1 - (t - e.dying) / 400); if (a <= 0) { e.gone = true; continue; } }
    if (e.flash > t && Math.floor(t / 60) % 2) continue;
    drawImg(img(e.img), e.dx, e.dy, e.dw, e.dh, false, a);
    if (BT.target === e) txt('▼', e.dx + e.dw / 2, e.dy - 34, 28, '#ffd27a', 'center');
  }
  cx.restore();
  partyBar(12, BT.cur);
}
function physDmg(atk, def) { const base = (atk - def / 2) / 2; if (base < 1) return rnd(0, 1); return Math.max(1, Math.round(base * (0.875 + Math.random() * 0.25))); }
async function battle(en, o = {}) {
  labelEnemies(en);
  BT = { en, cur: -1, shake: 0, target: null }; layoutEnemies();
  const prevScene = scene; scene = 'battle'; panels = [];
  snd.bgm(o.boss ? 'boss' : 'battle');
  const msg = (s, ms = 700) => say(s, { auto: ms });
  for (const c of G.party) c.b = { atk: 1, def: 1, agi: 1, guard: 1, eva: 0 };
  try {
    const names = [...new Set(en.map(e => e.name))];
    await msg(o.boss ? `${en[0].name}が おそいかかってきた！` : names.map(n => `${n}が あらわれた！`), 900);
    let fled = false;
    for (let turn = 0; ; turn++) {
      // ---- コマンド ----
      const plan = [];
      for (let i = 0; i < G.party.length; i++) {
        const c = G.party[i]; if (c.hp <= 0 || c.st.sleep) { plan[i] = null; continue; }
        BT.cur = i;
        const cmd = await battleCommand(c, i, o);
        if (cmd === 'back') { i = Math.max(-1, i - 2); while (i >= 0 && (G.party[i + 1] && (G.party[i + 1].hp <= 0))) i--; continue; }
        if (cmd && cmd.type === 'run') { plan.length = 0; plan.run = true; break; }
        plan[i] = cmd;
      }
      BT.cur = -1;
      if (plan.run) {
        if (o.boss) { await msg('しかし にげられなかった！'); }
        else if (Math.random() < 0.6) { snd.sfx('run'); await msg(`${hero().name}たちは にげだした！`); fled = true; break; }
        else await msg('しかし まわりこまれてしまった！');
      }
      // ---- 順番 ----
      const acts = [];
      G.party.forEach((c, i) => { if (plan[i]) acts.push({ who: c, side: 'p', cmd: plan[i], sp: stats(c).agi * c.b.agi * (0.5 + Math.random() * 0.5) }); });
      BT.en.forEach(e => { if (!e.dead) acts.push({ who: e, side: 'e', sp: e.agi * e.b.agi * (0.5 + Math.random() * 0.5) }); });
      acts.sort((a, b) => b.sp - a.sp);
      for (const a of acts) {
        if (a.who.hp <= 0 || a.who.dead) continue;
        if (a.who.st.sleep) { if (Math.random() < 0.4) { a.who.st.sleep = 0; await msg(`${a.who.label || a.who.name}は 目を さました！`); } else { await msg(`${a.who.label || a.who.name}は ねむっている。`); continue; } }
        if (a.side === 'p') await doPlayer(a.who, a.cmd, msg); else await doEnemy(a.who, msg);
        if (BT.en.every(e => e.dead)) break;
        if (G.party.every(c => c.hp <= 0)) break;
      }
      G.party.forEach(c => { c.b.guard = 1; if (c.st.sleep && Math.random() < 0.3) c.st.sleep = 0; });
      if (BT.en.every(e => e.dead)) { await victory(msg); return 'win'; }
      if (G.party.every(c => c.hp <= 0)) { await defeat(); return 'lose'; }
    }
    return fled ? 'run' : 'win';
  } finally { for (const c of G.party) { delete c.b; c.st.sleep = 0; } BT = null; scene = prevScene === 'battle' ? 'map' : prevScene; panels = []; if (scene === 'map' && M) snd.bgm(mapMusic()); }
}
async function battleCommand(c, i, o) {
  for (;;) {
    const items = ['たたかう', 'じゅもん', 'どうぐ', 'ぼうぎょ', 'にげる'];
    const k = await choose(items.map((t, j) => ({ t, dis: j === 4 && i !== 0 })), { x: 20, y: H - 290, w: 260, title: c.name });
    if (k < 0) { if (i > 0) return 'back'; continue; }
    if (k === 0) { const t = await pickEnemy(); if (t) return { type: 'attack', t }; }
    if (k === 1) { const r = await pickSpell(c); if (r) return r; }
    if (k === 2) { const r = await pickBattleItem(c); if (r) return r; }
    if (k === 3) return { type: 'guard' };
    if (k === 4) return { type: 'run' };
  }
}
async function pickEnemy() {
  const live = BT.en.filter(e => !e.dead);
  const r = await choose(live.map(e => e.label), { x: 300, y: H - 290, w: 360, title: 'だれを？', onMove: j => BT.target = live[j] });
  BT.target = null; return r < 0 ? null : live[r];
}
// 対象のまとまり：同じ種類の敵を1つのグループにする
function groupOf(e) { return BT.en.filter(x => !x.dead && x.no === e.no); }
async function pickSpell(c) {
  const list = spellsOf(c); if (!list.length) { await say(`${c.name}は じゅもんを おぼえていない。`, { auto: 900 }); return null; }
  const fx = list.map(s => TQ.fxOf(s));
  const i = await choose(list.map((s, k) => ({ t: s.n, r: s.mp < 0 ? 'ぜんぶ' : String(s.mp), dis: fx[k].t === 'field' || fx[k].t === 'none' || c.mp < Math.max(0, s.mp) })), { x: 300, y: 180, maxRows: 7, title: `MP ${c.mp}`,
    extra: k => { win(20, H - 100, W - 40, 84); txt(list[k].d, 50, H - 74, 24); } });
  if (i < 0) return null;
  const s = list[i], f = fx[i];
  let t = null;
  if (['one', 'group'].includes(f.a)) { t = await pickEnemy(); if (!t) return null; }
  else if (f.a === 'ally') { t = await pickMember('だれに？', f.t === 'rev' ? x => x.hp <= 0 : x => x.hp > 0); if (!t) return null; }
  return { type: 'spell', s, f, t };
}
async function pickBattleItem(c) {
  const names = Object.keys(G.bag).filter(n => TQ.ITEMS[n].k === 'i' && TQ.ITEMS[n].use !== 'warp');
  if (!names.length) { await say('つかえる どうぐが ない。', { auto: 900 }); return null; }
  const i = await choose(names.map(n => ({ t: n, r: '×' + G.bag[n] })), { x: 300, y: 180, title: 'どうぐ' }); if (i < 0) return null;
  const t = await pickMember('だれに？', x => x.hp > 0); if (!t) return null;
  return { type: 'item', n: names[i], t };
}
function liveTarget(t) { if (t && !t.dead) return t; return BT.en.find(e => !e.dead); }
async function hitEnemy(e, dmg, msg) {
  e.hp -= dmg; e.flash = performance.now() + 360; if (dmg > 0) snd.sfx('hit');
  await msg(dmg > 0 ? `${e.label}に ${dmg}ポイントの ダメージ！` : `ミス！ ${e.label}に ダメージを あたえられない！`);
  if (e.hp <= 0) { e.dead = true; e.dying = performance.now(); snd.sfx('defeat'); await msg(`${e.label}を たおした！`); }
}
async function doPlayer(c, cmd, msg) {
  const s = stats(c);
  if (cmd.type === 'guard') { c.b.guard = 0.5; await msg(`${c.name}は みを まもっている。`, 500); return; }
  if (cmd.type === 'item') { const it = TQ.ITEMS[cmd.n]; if (!G.bag[cmd.n]) { await msg('しかし どうぐが なかった！'); return; } take(cmd.n);
    await msg(`${c.name}は ${cmd.n}を つかった！`);
    if (it.use === 'heal') { snd.sfx('heal'); const t = cmd.t.hp > 0 ? cmd.t : c; const b = t.hp; t.hp = Math.min(stats(t).maxhp, t.hp + rnd(it.v[0], it.v[1])); await msg(`${t.name}の キズが ${t.hp - b}ポイント かいふくした！`); }
    else { cmd.t.st = {}; await msg('どくが きえた！'); } return; }
  if (cmd.type === 'attack') {
    const e = liveTarget(cmd.t); if (!e) return;
    snd.sfx('attack'); await msg(`${c.name}の こうげき！`, 500);
    const crit = Math.random() < 1 / 32;
    if (crit) { await msg('かいしんの いちげき！', 500); return hitEnemy(e, Math.round(s.atk * c.b.atk * (0.95 + Math.random() * 0.1)), msg); }
    return hitEnemy(e, physDmg(s.atk * c.b.atk, e.def * e.b.def), msg);
  }
  if (cmd.type === 'spell') {
    const sp = cmd.s, f = cmd.f, cost = sp.mp < 0 ? c.mp : sp.mp;
    if (c.mp < cost) { await msg(`${c.name}は ${sp.n}を となえようとした！\nしかし MPが たりない！`); return; }
    c.mp -= cost;
    snd.sfx(sp.t === '呪文' ? 'spell' : 'attack'); await msg(`${c.name}は ${sp.n}を ${sp.t === '呪文' ? 'となえた' : 'はなった'}！`, 600);
    const tg = () => { if (f.a === 'one') { const e = liveTarget(cmd.t); return e ? [e] : []; } if (f.a === 'group') { const e = liveTarget(cmd.t); return e ? groupOf(e) : []; } return BT.en.filter(e => !e.dead); };
    if (f.t === 'dmg') { for (const e of tg()) await hitEnemy(e, rnd(f.v[0], f.v[1]), msg); return; }
    if (f.t === 'hit') { for (const e of tg()) await hitEnemy(e, physDmg(s.atk * c.b.atk * f.m, e.def * e.b.def), msg); return; }
    if (f.t === 'debuff') { for (const e of tg()) { if (f.hit) await hitEnemy(e, physDmg(s.atk * c.b.atk, e.def * e.b.def), msg); if (!e.dead) { e.b[f.s] *= f.m; await msg(`${e.label}の ${f.s === 'def' ? 'しゅび力' : f.s === 'atk' ? 'こうげき力' : 'すばやさ'}が さがった！`); } } return; }
    if (f.t === 'sleep') { for (const e of tg()) { if (f.hit) await hitEnemy(e, physDmg(s.atk * c.b.atk, e.def * e.b.def), msg); if (e.dead) continue; if (!e.boss && Math.random() < f.c) { e.st.sleep = 1; await msg(`${e.label}を ねむらせた！`); } else await msg(`${e.label}には きかなかった！`); } return; }
    if (f.t === 'death') { for (const e of tg()) { if (f.hit) await hitEnemy(e, physDmg(s.atk * c.b.atk, e.def * e.b.def), msg); if (e.dead) continue; if (!e.boss && Math.random() < f.c) { e.hp = 0; e.dead = true; e.dying = performance.now(); if (f.noexp) e.noexp = true; await msg(f.noexp ? `${e.label}は どこかへ きえさった！` : `${e.label}を たおした！`); } else await msg(`${e.label}には きかなかった！`); } return; }
    if (f.t === 'drain') { const e = liveTarget(cmd.t); const v = rnd(2, 8); c.mp = Math.min(s.maxmp, c.mp + v); await msg(`${e.label}から MPを ${v} すいとった！`); return; }
    if (f.t === 'buff') { const ts = f.a === 'party' ? alive() : [f.a === 'self' ? c : (cmd.t && cmd.t.hp > 0 ? cmd.t : c)];
      for (const t of ts) { if (f.s === 'guard') t.b.guard = f.m; else if (f.s === 'eva') t.b.eva = f.m; else t.b[f.s] = Math.min(4, t.b[f.s] * f.m); await msg(`${t.name}の ${{ atk: 'こうげき力', def: 'しゅび力', agi: 'すばやさ', guard: 'まもり', eva: 'みのこなし' }[f.s]}が あがった！`); } return; }
    if (['heal', 'rev', 'cure'].includes(f.t)) { const ts = f.a === 'party' ? (f.t === 'heal' ? alive() : G.party) : [f.a === 'self' ? c : cmd.t]; for (const m of applySupport(c, sp.n, f, ts)) await msg(m); return; }
    await msg('しかし なにも おこらなかった。');
  }
}
async function doEnemy(e, msg) {
  const targets = alive(); if (!targets.length) return;
  let t = pick(targets), mv = 'attack';
  if (e.moves) { const tot = e.moves.reduce((a, m) => a + m[1], 0); let r = Math.random() * tot; for (const m of e.moves) { if ((r -= m[1]) < 0) { mv = m[0]; break; } } }
  if (mv === 'call') { if (BT.en.filter(x => !x.dead).length < 3) { const n = unitFromNo(19); BT.en.push(n); labelEnemies(BT.en); layoutEnemies(); await msg(`${e.label}は なかまを よんだ！\n${n.name}が あらわれた！`); return; } mv = 'attack'; }
  await msg(mv === 'big' ? `${e.label}は ${t.name}に のしかかってきた！` : `${e.label}の こうげき！`, 550);
  const ts = stats(t);
  if (t.b.eva && Math.random() < t.b.eva) { await msg(`${t.name}は ひらりと みをかわした！`); return; }
  let d = physDmg(e.atk * e.b.atk * (mv === 'big' ? 1.6 : 1), ts.def * t.b.def);
  d = Math.round(d * t.b.guard);
  BT.shake = performance.now() + 250; if (d > 0) snd.sfx('damage');
  t.hp = Math.max(0, t.hp - d);
  await msg(d > 0 ? `${t.name}は ${d}ポイントの ダメージを うけた！` : `${t.name}は ダメージを うけない！`);
  if (t.hp <= 0) await msg(`${t.name}は しんでしまった！`);
}
async function victory(msg) {
  const got = BT.en.filter(e => !e.noexp);
  const exp = got.reduce((a, e) => a + e.exp, 0), gold = got.reduce((a, e) => a + e.gold, 0);
  const live = alive(), each = live.length ? Math.ceil(exp / live.length) : 0;
  G.gold += gold; snd.jingle('victory');
  await say([`まものたちを やっつけた！`, `それぞれ ${each}ポイントの けいけんちを かくとく！`, `${gold}ゴールドを 手に入れた！`]);
  for (const c of live) {
    c.exp += each;
    while (c.lv < 99 && c.exp >= TQ.expFor(c.lv + 1)) {
      const before = stats(c), oldSp = spellsOf(c).map(s => s.n);
      c.lv++; const after = stats(c);
      c.hp += after.maxhp - before.maxhp; c.mp += after.maxmp - before.maxmp;
      const lines = [`${c.name}は レベル${c.lv}に あがった！`];
      [['ちから', 'str'], ['すばやさ', 'agi'], ['たいりょく', 'vit'], ['かしこさ', 'int'], ['さいだいHP', 'maxhp'], ['さいだいMP', 'maxmp']].forEach(([n, k]) => { if (after[k] > before[k]) lines.push(`${n}が ${after[k] - before[k]}ポイント あがった！`); });
      spellsOf(c).filter(s => !oldSp.includes(s.n)).forEach(s => lines.push(`${s.n}を おぼえた！`));
      snd.jingle('levelup'); await say(lines);
    }
  }
}
async function defeat() {
  snd.stop();
  await say([`${hero().name}たちは ぜんめつした……`]);
  await fadeOut();
  G.gold = Math.floor(G.gold / 2);
  hero().hp = stats(hero()).maxhp;
  BT = null; scene = 'map';
  loadMap('village', 21, 6, 'up');
  await fadeIn();
  await say(['おお 勇者よ！ しんでしまうとは なさけない……', 'そなたに もう一度 機会を あたえよう。（もちきんが 半分に なった）']);
}

// ================= 記録の出し入れ =================
function snapshot() { return { v: 1, party: G.party, roster: G.roster, gold: G.gold, bag: G.bag, flags: G.flags, visited: G.visited, opened: G.opened, protect: G.protect || 0, map: G.map, x: P.x, y: P.y, dir: P.dir, ts: Date.now() }; }
function restore(d) { G = { party: d.party, roster: d.roster || [], gold: d.gold, bag: d.bag || {}, flags: d.flags || {}, visited: d.visited || {}, opened: d.opened || {}, protect: d.protect || 0, ward: 0 }; for (const c of [...G.party, ...G.roster]) c.st = c.st || {}; loadMap(d.map, d.x, d.y, d.dir); }

// ================= タイトル =================
let titleBusy = false;
function titleKey(k) { if (k === 'a' && !titleBusy) { titleBusy = true; run(async () => { try { await titleMenu(); } finally { titleBusy = false; } }); } }
async function titleMenu() {
  for (;;) {
    const i = await choose(['つづきから', 'はじめから', '記録を うつす（書き出し・読みこみ）', 'せってい（音）'], { x: W / 2 - 300, y: 250, w: 600 });
    if (i < 0) return;
    if (i === 0) {
      const sl = await slotList();
      const k = await choose(sl.map((d, j) => ({ t: `${j + 1}: ${summary(d)}`, dis: !d })), { x: W / 2 - 330, y: 300, w: 660, title: 'どの 記録で あそぶ？' });
      if (k < 0) continue;
      restore(sl[k]); await fadeOut(); scene = 'map'; await fadeIn(); await say(`${hero().name}の 冒険の つづきを はじめます。`); return;
    }
    if (i === 1) {
      const sx = await choose(['男の子', '女の子'], { x: W / 2 - 160, y: 330, w: 320, title: '勇者は？' }); if (sx < 0) continue;
      const nm = await askName('勇者の なまえを つけてください', sx ? 'ミコト' : 'タケル', sx ? ['ミコト', 'サクラ', 'アカネ', 'ヒナタ'] : ['タケル', 'ハヤト', 'コウ', 'レン']);
      const h = newChar(nm, '勇者', sx ? 'f' : 'm');
      G = { party: [h], roster: [], gold: 120, bag: {}, flags: {}, visited: {}, opened: {}, protect: 0, ward: 0 };
      const st = TQ.SCN[0].start; loadMap(st.map, st.x, st.y, st.dir);
      await fadeOut(); scene = 'map'; await fadeIn();
      await say([`${nm}……`, `${nm}…… おきなさい。`, 'おかあさんに 話しかけて みましょう。（Aボタンで 話す）']);
      return;
    }
    if (i === 3) { await soundSettings(); continue; }
    if (i === 2) {
      const sl = await slotList();
      const d = await dataBox(JSON.stringify({ slots: sl }));
      if (d && d.slots) { for (let j = 0; j < 3; j++) if (d.slots[j]) await store.set(j + 1, d.slots[j]); await say('記録を 読みこみました。「つづきから」で あそべます。'); }
    }
  }
}
function drawTitle(t) {
  const gr = cx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#060818'); gr.addColorStop(1, '#1d2a5c'); cx.fillStyle = gr; cx.fillRect(0, 0, W, H);
  for (let i = 0; i < 60; i++) { const x = (i * 157) % W, y = (i * 89) % 300; cx.fillStyle = `rgba(255,255,255,${0.3 + 0.5 * Math.abs(Math.sin(t / 900 + i))})`; cx.fillRect(x, y, 2, 2); }
  cx.fillStyle = '#16204a'; cx.beginPath(); cx.ellipse(W / 2, H + 40, W * 0.7, 200, 0, 0, 7); cx.fill();
  const tg = img('special/135'); const [tw, th] = fitH(tg, 290, 400); drawImg(tg, W - tw - 20, H - th - 60, tw, th, false, 0.95);
  const hr = img('party/001_front'); const [hw, hh] = fitH(hr, 320, 240); drawImg(hr, 50, H - hh - 50, hw, hh);
  cx.save(); cx.shadowColor = '#f08a24'; cx.shadowBlur = 24; txt('タイガークエスト', W / 2, 60, 76, '#fff', 'center'); cx.restore();
  txt('TIGER QUEST', W / 2, 160, 34, '#f0a040', 'center');
  if (!ui.length && Math.floor(t / 500) % 2) txt(isTouch ? 'Aボタンを おしてください' : 'Zキー か Enter を おしてください', W / 2, 300, 28, '#fff', 'center');
  txt('by Urushihara  ' + VERSION, W - 20, H - 40, 20, '#99a', 'right');
}

window.__TQ = { get G() { return G; }, battle: (...a) => run(() => battle(...a)), unit: n => unitFromNo(n), boss: n => bossUnit(n), warp: (...a) => run(() => warp(...a)), get scene() { return scene; }, get idle() { return scene === 'map' && !busy && !ui.length; } };
// ================= ループ =================
let last = performance.now();
function frame(t) {
  const dt = Math.min(50, t - last); last = t;
  pollPad(); repeatKeys(t);
  if (scene === 'map' && G) updateMap(dt, t);
  cx.clearRect(0, 0, W, H);
  if (scene === 'title') drawTitle(t);
  else if (scene === 'battle' && BT) drawBattle(t);
  else if (G && M) drawMap(t);
  for (const p of panels) p();
  for (const w of ui) w.draw();
  if (fade > 0) { cx.fillStyle = `rgba(0,0,0,${fade})`; cx.fillRect(0, 0, W, H); }
  requestAnimationFrame(frame);
}

// ================= はじめ =================
(async () => {
  const lp = document.getElementById('lp');
  const need = [];
  for (const j in TQ.JOBS) TQ.JOBS[j].img.forEach(n => ['front', 'side', 'back'].forEach(v => need.push(`party/${pad3(n)}_${v}`)));
  for (const s of TQ.SCN) for (const id in s.maps) (s.maps[id].npcs || []).forEach(n => { if (n.big) need.push(n.img); else ['front', 'side', 'back'].forEach(v => need.push(`${n.img}_${v}`)); });
  TQ.monstersOfRegion(1).forEach(n => need.push('monsters/' + pad3(n)));
  need.push('special/135');
  await Promise.race([Promise.all([preload(need, p => lp.textContent = Math.round(p * 100)), document.fonts ? document.fonts.load(`28px ${FONT}`) : null]), sleep(15000)]);
  document.getElementById('load').style.display = 'none';
  TQ_MON.forEach(m => img('monsters/' + pad3(m.no)));
  scene = 'title'; store.init();
  requestAnimationFrame(frame);
})();
})();
