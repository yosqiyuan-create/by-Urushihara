// タイガークエスト 音（音声ファイルを使わず、その場で合成して鳴らす）
// 曲は「音名:長さ（8分音符いくつ分）」で書く。-は休み。曲を足すときは SONGS に足す
(function(){
const SND = window.SND = {};
let ac = null, master, music, sfxBus, cur = null, timer = null;
const KEY = 'tq_audio';
const S = Object.assign({ bgm: 6, sfx: 7, mute: false }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
SND.settings = S;
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
function apply() {
  if (!ac) return;
  const t = ac.currentTime;
  master.gain.setTargetAtTime(S.mute ? 0 : 1, t, 0.02);
  music.gain.setTargetAtTime(S.bgm / 10 * 0.32, t, 0.02);
  sfxBus.gain.setTargetAtTime(S.sfx / 10 * 0.5, t, 0.02);
}
SND.set = (k, v) => { S[k] = v; save(); apply(); };

// ブラウザは「最初に押したとき」まで音を出せないので、そこで準備する
SND.unlock = function () {
  try {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ac = new AC();
      master = ac.createGain(); master.connect(ac.destination);
      music = ac.createGain(); music.connect(master);
      sfxBus = ac.createGain(); sfxBus.connect(master);
      apply();
      if (want) { const w = want; want = null; SND.bgm(w); }
    }
    if (ac.state === 'suspended') ac.resume();
  } catch (e) {}
};

// ---- 音の高さ ----
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function freq(n) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(n); if (!m) return 0;
  const k = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12;
  return 440 * Math.pow(2, (k - 69) / 12);
}
const parse = s => s.trim().split(/\s+/).map(t => { const [n, l] = t.split(':'); return [n, +(l || 1)]; });
const rep = (n, k) => Array(k).fill(n + ':1').join(' ');

// ---- 楽器 ----
function tone(dest, f, t, d, type, vol, a = 0.01, r = 0.08) {
  if (!f) return;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a);
  g.gain.setValueAtTime(vol, Math.max(t + a, t + d - r)); g.gain.linearRampToValueAtTime(0, t + d);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + d + 0.02);
}
let noiseBuf = null;
function noise(dest, t, d, vol, hp) {
  if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate); const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; }
  const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
  s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = hp || 1000;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + d + 0.02);
}
function kick(dest, t, vol = 0.9) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16); o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.2); }

// ---- 曲（すべてこのゲームのための作曲）----
const SONGS = {
  field: { bpm: 132, lead: 'square', leadVol: 0.16, bass: 'triangle', bassVol: 0.32, drum: 'march',
    melody: 'C5:2 E5:1 G5:1 C6:3 B5:1 A5:2 G5:2 E5:2 G5:2 F5:2 A5:1 C6:1 F6:2 E6:1 D6:1 C6:4 G5:4 ' +
            'A5:2 C6:1 A5:1 G5:2 E5:2 F5:2 E5:1 D5:1 C5:2 G4:2 A4:2 B4:2 C5:2 D5:2 C5:6 -:2 ' +
            'E5:2 G5:1 E5:1 D5:2 G4:2 F5:2 A5:1 F5:1 E5:2 C5:2 D5:2 E5:1 F5:1 G5:2 A5:2 G5:6 -:2 ' +
            'C6:2 B5:1 A5:1 G5:2 E5:2 F5:2 G5:1 A5:1 G5:2 C5:2 D5:2 G5:2 E5:2 D5:2 C5:6 -:2',
    bassline: 'C3:4 G2:4 F2:4 C3:4 F2:4 F2:4 C3:4 G2:4 F2:4 C3:4 F2:4 C3:4 F2:4 G2:4 C3:4 C3:4 ' +
              'C3:4 G2:4 F2:4 C3:4 D3:4 G2:4 G2:4 G2:4 A2:4 E2:4 F2:4 C3:4 G2:4 G2:4 C3:4 C3:4' },
  town: { bpm: 100, lead: 'triangle', leadVol: 0.28, bass: 'sine', bassVol: 0.3, drum: 'soft',
    melody: 'A4:2 C5:2 F5:3 E5:1 D5:2 C5:2 A4:4 Bb4:2 D5:2 G5:3 F5:1 E5:2 D5:2 C5:4 ' +
            'A4:2 C5:2 F5:3 G5:1 A5:2 G5:2 F5:2 D5:2 C5:2 E5:2 G5:2 E5:2 F5:6 -:2',
    bassline: 'F2:4 C3:4 Bb2:4 F2:4 G2:4 Bb2:4 C3:4 C2:4 F2:4 A2:4 D3:4 Bb2:4 C3:4 C3:4 F2:8' },
  battle: { bpm: 168, lead: 'square', leadVol: 0.15, bass: 'sawtooth', bassVol: 0.13, drum: 'rock',
    melody: 'A4:1 A4:1 E5:1 A4:1 C5:1 A4:1 E5:1 D5:1 C5:1 C5:1 G5:1 C5:1 E5:1 C5:1 G5:1 F5:1 F5:2 E5:2 D5:2 C5:2 B4:2 G#4:2 E4:4 ' +
            'A4:1 A4:1 E5:1 A4:1 C5:1 A4:1 F5:1 E5:1 D5:1 D5:1 A5:1 D5:1 F5:1 D5:1 A5:1 G5:1 E5:2 D5:2 C5:2 B4:2 A4:4 E5:4',
    bassline: [rep('A2', 8), rep('C3', 8), rep('F2', 8), rep('E2', 8), rep('A2', 8), rep('D3', 8), rep('E2', 8), rep('A2', 8)].join(' ') },
  boss: { bpm: 150, lead: 'square', leadVol: 0.16, bass: 'sawtooth', bassVol: 0.16, drum: 'heavy',
    melody: 'D5:3 C5:1 D5:2 F5:2 E5:3 D5:1 C#5:4 D5:3 F5:1 A5:2 Bb5:2 A5:6 -:2 ' +
            'Bb5:2 A5:2 G5:2 F5:2 E5:2 F5:2 G5:4 F5:2 E5:2 D5:2 C#5:2 D5:6 -:2',
    bassline: [rep('D2', 8), rep('A1', 8), rep('Bb1', 8), rep('A1', 8), rep('G1', 8), rep('C2', 8), rep('A1', 8), rep('D2', 8)].join(' ') },
};
const JINGLES = {
  victory: { bpm: 200, lead: 'square', vol: 0.2, notes: 'G4:1 C5:1 E5:1 G5:2 E5:1 G5:4 A5:1 G5:1 F5:1 E5:1 D5:1 E5:1 C5:6', bass: 'C3:6 C3:2 F2:4 G2:4 C3:6' },
  levelup: { bpm: 260, lead: 'square', vol: 0.18, notes: 'C5:1 E5:1 G5:1 C6:1 E5:1 G5:1 C6:1 E6:1 G6:6', bass: 'C3:4 E3:4 C3:6' },
};

// ---- 再生のしくみ（少し先まで予約して鳴らす）----
let want = null;
function drumHit(kind, step, t) {
  const beat = step % 8;
  if (kind === 'soft') { if (beat % 2 === 0) noise(music, t, 0.03, 0.08, 6000); return; }
  if (kind === 'march') { if (beat === 0 || beat === 4) kick(music, t, 0.5); if (beat === 2 || beat === 6) noise(music, t, 0.08, 0.25, 1500); return; }
  if (kind === 'rock') { if (beat === 0 || beat === 3 || beat === 4) kick(music, t, 0.7); if (beat === 2 || beat === 6) noise(music, t, 0.1, 0.35, 1200); noise(music, t, 0.03, 0.1, 7000); return; }
  if (kind === 'heavy') { if (beat % 2 === 0) kick(music, t, 0.8); if (beat === 2 || beat === 6) noise(music, t, 0.14, 0.4, 900); noise(music, t, 0.03, 0.08, 7000); }
}
SND.bgm = function (name) {
  if (!ac) { want = name; return; }
  if (cur && cur.name === name) return;
  stopMusic();
  if (!name || !SONGS[name]) return;
  const s = SONGS[name], e = 60 / s.bpm / 2;
  const tracks = [{ n: parse(s.melody), type: s.lead, vol: s.leadVol }, { n: parse(s.bassline), type: s.bass, vol: s.bassVol }];
  const total = tracks[0].n.reduce((a, x) => a + x[1], 0);
  const st = { name, t0: ac.currentTime + 0.1, idx: tracks.map(() => 0), next: tracks.map(() => ac.currentTime + 0.1), step: 0, drumNext: ac.currentTime + 0.1 };
  cur = st;
  timer = setInterval(() => {
    if (cur !== st) return;
    const ahead = ac.currentTime + 0.2;
    tracks.forEach((tr, k) => {
      while (st.next[k] < ahead) {
        const [n, l] = tr.n[st.idx[k]]; const d = l * e;
        if (n !== '-') tone(music, freq(n), st.next[k], d * 0.92, tr.type, tr.vol);
        st.next[k] += d; st.idx[k] = (st.idx[k] + 1) % tr.n.length;
      }
    });
    while (st.drumNext < ahead) { drumHit(s.drum, st.step % total, st.drumNext); st.drumNext += e; st.step++; }
  }, 40);
};
function stopMusic() { if (timer) clearInterval(timer); timer = null; cur = null; if (ac) { const old = music; music = ac.createGain(); music.connect(master); apply(); old.gain.setTargetAtTime(0, ac.currentTime, 0.05); setTimeout(() => old.disconnect(), 400); } }
SND.stop = () => { want = null; stopMusic(); };
SND.jingle = function (name) {
  if (!ac) return;
  stopMusic();
  const j = JINGLES[name], e = 60 / j.bpm / 2; let t = ac.currentTime + 0.05;
  for (const [n, l] of parse(j.notes)) { if (n !== '-') tone(sfxBus, freq(n), t, l * e * 0.95, j.lead, j.vol); t += l * e; }
  t = ac.currentTime + 0.05;
  for (const [n, l] of parse(j.bass)) { if (n !== '-') tone(sfxBus, freq(n), t, l * e * 0.95, 'triangle', 0.3); t += l * e; }
};

// ---- 効果音 ----
SND.sfx = function (name) {
  if (!ac) return; const t = ac.currentTime + 0.01, d = sfxBus;
  switch (name) {
    case 'cursor': tone(d, 1320, t, 0.035, 'square', 0.12, 0.002, 0.02); break;
    case 'ok': tone(d, 880, t, 0.05, 'square', 0.14, 0.002, 0.02); tone(d, 1320, t + 0.05, 0.07, 'square', 0.14, 0.002, 0.03); break;
    case 'cancel': tone(d, 660, t, 0.05, 'square', 0.12, 0.002, 0.02); tone(d, 440, t + 0.05, 0.06, 'square', 0.12, 0.002, 0.03); break;
    case 'attack': noise(d, t, 0.12, 0.6, 2500); tone(d, 220, t, 0.08, 'square', 0.18); break;
    case 'hit': noise(d, t, 0.18, 0.7, 800); tone(d, 160, t, 0.12, 'sawtooth', 0.2); break;
    case 'damage': { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.setValueAtTime(300, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.3); g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.32); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.35); noise(d, t, 0.25, 0.5, 400); break; }
    case 'spell': { for (let i = 0; i < 8; i++) tone(d, 500 * Math.pow(1.19, i), t + i * 0.035, 0.06, 'triangle', 0.2, 0.004, 0.03); break; }
    case 'heal': { ['C6', 'E6', 'G6', 'C7', 'E7'].forEach((n, i) => tone(d, freq(n), t + i * 0.06, 0.18, 'sine', 0.22, 0.005, 0.12)); break; }
    case 'defeat': { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.35); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.38); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.4); break; }
    case 'run': for (let i = 0; i < 4; i++) tone(d, 900 - i * 150, t + i * 0.05, 0.05, 'square', 0.12); break;
    case 'door': tone(d, 330, t, 0.08, 'triangle', 0.25); tone(d, 494, t + 0.08, 0.12, 'triangle', 0.25); break;
  }
};
})();
