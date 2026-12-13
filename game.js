'use strict';
// 塩の星レイド — ゲーム本体。絵・音・ステージはすべてこのファイルの中で作っている（外の素材は使っていない）
const W = 192, H = 256;          // 画面の大きさ（ドット）
const LEN = 4096, MH = LEN + H;  // 1 周の長さと、地図の高さ（つなぎ目用に 1 画面分足す）
const CY = 3740;                 // 塩の城塞（ボス）の位置

const I18N = {
  ja: {
    docTitle: '塩の星レイド — SALT STAR RAID',
    topName: '塩の星レイド',
    btnLang: 'EN',
    sndOn: '音 ON', sndOff: '音 OFF',
    pause: '一時停止', resume: '再開',
    bomb: 'ボム',
    ctrlHint: '指でなぞって移動<br>さわっている間ショット',
    lnkGames: '← ゲーム一覧へ',
    titleHtml: (isT, hiVal) =>
      `<h1>塩の星レイド</h1><div class="en">SALT STAR RAID</div>
      <p>白い塩におおわれた惑星。地下の城塞が、空へ機械の群れを放ちはじめた。<br>小型機「ツバメ号」で塩原を飛び、城塞の核をこわせ。</p>
      <p>空の敵は <b>ショット</b>、地上の砲台は <b>ボム</b>（前の照準に落ちる）。<br>塩原のどこかに眠る <b>石碑</b> は、ボムを当てると姿をあらわす。</p>
      <p class="keys">${isT ? '指でなぞって移動／さわっている間ショット／右下のボタンでボム（2 本目の指でも）'
        : '矢印キー or WASD で移動／Z・スペースでショット／X でボム／P で一時停止'}</p>
      ${hiVal ? `<p class="keys">HI SCORE ${hiVal}</p>` : ''}
      <p class="tap">${isT ? 'タップしてスタート' : 'Enter かクリックでスタート'}</p>`,
    pauseHtml: isT => `<h1>一時停止</h1><p class="tap">${isT ? 'タップで再開' : 'P か Enter で再開'}</p>`,
    overHtml: (sc, hiVal, lp, found, total) =>
      `<h1>GAME OVER</h1><p class="score">SCORE ${sc}</p><p>HI SCORE ${hiVal}　／　${lp} 周目</p>
      <p class="keys">見つけた石碑: ${found} / ${total}（この周）</p>
      <p class="tap">タップ / Enter でもう一度</p>`,
  },
  en: {
    docTitle: 'SALT STAR RAID — Retro Vertical Shooter',
    topName: 'SALT STAR RAID',
    btnLang: 'JP',
    sndOn: 'SFX ON', sndOff: 'SFX OFF',
    pause: 'Pause', resume: 'Resume',
    bomb: 'BOMB',
    ctrlHint: 'Drag to move<br>Auto-shot while touching',
    lnkGames: '← Co:Creation Game Lab',
    titleHtml: (isT, hiVal) =>
      `<h1>SALT STAR RAID</h1><div class="en">RETRO VERTICAL SHOOTER</div>
      <p>Across a planet blanketed in white salt, an underground fortress unleashes mechanical swarms.<br>Pilot the Tsubame fighter and destroy the Salt Citadel core!</p>
      <p>Shoot air enemies with <b>Shot</b>, and bomb ground turrets with <b>Bomb</b> (aims at the reticle ahead).<br>Drop bombs on hidden <b>Monoliths</b> in the salt flats for bonus points.</p>
      <p class="keys">${isT ? 'Drag to move / Touch to shoot / BOMB button (or 2nd finger)'
        : 'Arrows or WASD: Move / Z or Space: Shot / X: Bomb / P: Pause'}</p>
      ${hiVal ? `<p class="keys">HI SCORE ${hiVal}</p>` : ''}
      <p class="tap">${isT ? 'Tap to Start' : 'Press Enter or Click to Start'}</p>`,
    pauseHtml: isT => `<h1>PAUSED</h1><p class="tap">${isT ? 'Tap to Resume' : 'Press P or Enter to Resume'}</p>`,
    overHtml: (sc, hiVal, lp, found, total) =>
      `<h1>GAME OVER</h1><p class="score">SCORE ${sc}</p><p>HI SCORE ${hiVal} / LOOP ${lp}</p>
      <p class="keys">Monoliths Found: ${found} / ${total} (This Loop)</p>
      <p class="tap">Tap or Press Enter to Retry</p>`,
  }
};
const qLang = new URLSearchParams(location.search).get('lang');
let lang = (qLang === 'en' || qLang === 'ja') ? qLang
  : (localStorage.getItem('ssrLang') || (location.hostname.includes('itch') || !(navigator.language || '').toLowerCase().startsWith('ja') ? 'en' : 'ja'));
const L = () => I18N[lang];
const cv = document.getElementById('game'), ctx = cv.getContext('2d');
cv.width = W; cv.height = H; ctx.imageSmoothingEnabled = false;
const stage = document.getElementById('stage'), ov = document.getElementById('overlay');

function rng(seed) {
  return function () {
    seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ---------- ドット絵 ----------
const PAL = {
  w: '#f4f1ea', t: '#2fb8a8', d: '#17606a', o: '#ff9a3c', y: '#ffe066', r: '#e8455a', m: '#c04ac8', p: '#6a2a8a',
  c: '#5ee0ff', b: '#2a5bd0', k: '#1a1424', g: '#6a7088', l: '#a8b0c8', n: '#3a3f52', e: '#3dff9a', q: '#106040', h: '#ffffff'
};
function sprite(rows, pal = PAL) {
  const h = rows.length, w = Math.max(...rows.map(r => r.length));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const col = pal[r[x]]; if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } } });
  return c;
}
function silhouette(src, col) {
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const g = c.getContext('2d'); g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
  return c;
}
// 自機「ツバメ号」: 前に細く、後ろに 2 枚の尾翼がある機体
const SHIP_BODY = [
  '.......w.......',
  '......wtw......',
  '......wtw......',
  '.....wtotw.....',
  '.....wtotw.....',
  '....wttottw....',
  '.d..wtttttw..d.',
  '.dt.wtttttw.td.',
  '.dtwwtttttwwtd.',
  'dttttttdttttttd',
  'dtttwwtdtwwtttd',
  '.ddd.wtdtw.ddd.',
  '.....wd.dw.....'];
const SHIP = [sprite([...SHIP_BODY, '.....y...y.....', '.....o...o.....']), sprite([...SHIP_BODY, '.....o...o.....', '...............'])];
let SHIP_SH = silhouette(SHIP[1], 'rgba(20,10,30,0.32)');
(() => {
  const img = new Image();
  img.onload = () => {
    const makeFrame = (bright) => {
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0);
      if (bright) { g.fillStyle = '#ffe066'; g.fillRect(9, img.height - 2, 2, 2); g.fillRect(13, img.height - 2, 2, 2); }
      return c;
    };
    SHIP[0] = makeFrame(true);
    SHIP[1] = makeFrame(false);
    SHIP_SH = silhouette(SHIP[1], 'rgba(20,10,30,0.32)');
  };
  img.src = 'assets/frames/tsubame_00.png?v=2';
})();
const MINI = sprite(['..w..', '.wtw.', 'wtttw', 'd.t.d']);
// 空の敵
const SKIM = [sprite(['m.........m', 'mm.......mm', '.mm.....mm.', '.mpm.w.mpm.', '..mpmwmpm..', '..mppkppm..', '...mpppm...', '....mmm....', '.....r.....']),
  sprite(['...........', 'm.........m', 'mm.......mm', '.mpm.w.mpm.', '..mpmwmpm..', '..mppkppm..', '...mpppm...', '....mmm....', '.....y.....'])];
const RING_ROWS = ['...ccccc...', '..cbbbbbc..', '.cb.....bc.', 'cb..www..bc', 'cb.w...w.bc', 'cb.w.k.w.bc', 'cb.w...w.bc', 'cb..www..bc', '.cb.....bc.', '..cbbbbbc..', '...ccccc...'];
const RING = [sprite(RING_ROWS), sprite(RING_ROWS, { ...PAL, c: PAL.b, b: PAL.c })];
const DIVER = sprite(['r.......r', 'rr.....rr', 'rwr...rwr', '.rwr.rwr.', '.rrryrrr.', '..rryrr..', '..rrrrr..', '...rrr...', '...rkr...', '....r....', '....r....']);
// 地上
const MONO = sprite(['..nnnnn..', '.nkkkkkn.', '.nkekekn.', '.nkkkkkn.', '.nkeeekn.', '.nkkkkkn.', '.nkkekkn.', '.nkeeekn.', '.nkkekkn.', '.nkkkkkn.', '.nkekekn.', '.nkkkkkn.', 'nnnnnnnnn', 'qqqqqqqqq']);
const CRAWL = sprite(['nnnnnnnnnnnnn', 'nlnlnlnlnlnln', '..ooooooooo..', '..oyyyyyyyo..', '..oyykkkyyo..', '..oyyyyyyyo..', '..ooooooooo..', 'nlnlnlnlnlnln', 'nnnnnnnnnnnnn']);
const TURRET = (() => {
  const rows = [];
  for (let y = 0; y < 15; y++) {
    let s = '';
    for (let x = 0; x < 15; x++) {
      const r = Math.hypot(x - 7, y - 7);
      s += r > 7.4 ? '.' : r > 6.3 ? 'n' : r > 4.6 ? ((x + y) % 4 === 0 ? 'n' : 'g') : r > 3.2 ? 'l' : 'k';
    }
    rows.push(s);
  }
  return sprite(rows);
})();

// ---------- 文字（3x5 のドット文字） ----------
const FONT = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001',
  '5': '111100111001111', '6': '111100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001111',
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100',
  G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101110011', R: '110101110101101',
  S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111', '-': '000000111000000', ':': '000010000010000', '!': '010010010000010', '+': '000010111010000'
};
function text(s, x, y, col = '#fff') {
  s = String(s).toUpperCase();
  for (const pass of [0, 1]) {
    ctx.fillStyle = pass ? col : '#000';
    for (let i = 0; i < s.length; i++) {
      const f = FONT[s[i]]; if (!f) continue;
      for (let p = 0; p < 15; p++) if (f[p] === '1') ctx.fillRect(x + i * 4 + p % 3 + (pass ? 0 : 1), y + (p / 3 | 0) + (pass ? 0 : 1), 1, 1);
    }
  }
}
const textW = s => String(s).length * 4 - 1;
function disc(g, col, cx, cy, r) { g.fillStyle = col; for (let dy = -r; dy <= r; dy++) { const hw = Math.floor(Math.sqrt(r * r - dy * dy)); g.fillRect((cx - hw) | 0, (cy + dy) | 0, hw * 2 + 1, 1); } }

// ---------- ステージ（塩の惑星の地面） ----------
// 白い塩原 → 塩水の運河と古い石畳 → 紫の結晶の林 → 道とパイプの荒れ地 → 赤い塩湖 → 城塞の鉄板 → 塩の城塞
const SECT = [[0, 'flat'], [480, 'canal'], [1120, 'crystal'], [1800, 'waste'], [2620, 'lake'], [3320, 'fort'], [3930, 'flat']];
const BASE = { flat: [230, 216, 204], canal: [206, 190, 176], crystal: [198, 188, 212], waste: [214, 190, 154], lake: [236, 204, 206], fort: [158, 156, 172] };
const sectAt = w => { let s = 'flat'; for (const [a, n] of SECT) if (w >= a) s = n; return s; };
const CANALS = [600, 800, 980], ROADS = [1950, 2250, 2450];
const TURRETS = [[40, 300], [150, 360], [96, 440], [30, 540], [160, 540], [96, 700], [50, 890], [150, 890], [100, 1060],
  [40, 1200], [150, 1260], [96, 1380], [30, 1480], [164, 1520], [80, 1640], [130, 1720],
  [60, 2010], [140, 2110], [30, 2330], [170, 2360], [96, 2540],
  [56, 2700], [136, 2820], [96, 2980], [40, 3120], [160, 3200],
  [40, 3380], [150, 3400], [70, 3480], [126, 3520], [96, 3600]];
const MONOS = [[150, 200], [24, 740], [120, 1440], [48, 2180], [170, 2920], [96, 3450]];

function genMap() {
  const c = document.createElement('canvas'); c.width = W; c.height = MH;
  const g = c.getContext('2d');
  const R = rng(20261213);
  const img = g.createImageData(W, MH), d = img.data;
  for (let w = 0; w < LEN; w++) {
    const row = MH - 1 - w;
    for (let x = 0; x < W; x++) {
      const b = BASE[sectAt(w + (R() - 0.5) * 44)], n = R();
      const k = n < 0.07 ? 0.9 : n > 0.986 ? 1.07 : 1, i = (row * W + x) * 4;
      d[i] = Math.min(255, b[0] * k); d[i + 1] = Math.min(255, b[1] * k); d[i + 2] = Math.min(255, b[2] * k); d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const px = (col, x, w) => { g.fillStyle = col; g.fillRect(x | 0, (MH - 1 - w) | 0, 1, 1); };
  const rect = (col, x, w, wd, ht) => { g.fillStyle = col; g.fillRect(x | 0, (MH - w - ht) | 0, wd | 0, ht | 0); };
  const dW = (col, x, w, r) => disc(g, col, x, MH - 1 - w, r);
  // 塩のひび
  const crack = (w0, w1, col, n) => {
    for (let i = 0; i < n; i++) {
      let x = R() * W, w = w0 + R() * (w1 - w0), a = R() * 6.28; const L = 12 + R() * 30;
      for (let s = 0; s < L; s++) { px(col, x, w); a += (R() - 0.5) * 0.9; x += Math.cos(a); w += Math.sin(a); }
    }
  };
  crack(0, 480, '#c8b2a2', 70); crack(3930, LEN, '#c8b2a2', 22); crack(1800, 2620, '#b89a74', 50);
  // 塩の小山（白い盛り上がり）
  for (let i = 0; i < 26; i++) { const x = R() * W, w = R() * 460; dW('#d6c4b4', x + 1, w - 1, 4); dW('#f4ece4', x, w, 3); }
  // 古い石畳
  for (let i = 0; i < 26; i++) {
    const x = R() * 172, w = 500 + R() * 600, wd = 10 + R() * 20 | 0, ht = 8 + R() * 16 | 0;
    rect('#8c8696', x, w, wd, ht); rect('#a29cae', x + 1, w + 1, wd - 2, ht - 2); px('#6a6474', x + 2, w + ht - 3); px('#6a6474', x + wd - 3, w + ht - 3);
  }
  // 運河（縦 1 本と横 3 本）と石の橋
  rect('#8a8494', 132, 600, 14, 380); rect('#1e3a5a', 134, 600, 10, 380);
  for (const cw of CANALS) {
    rect('#8a8494', 0, cw - 10, W, 20); rect('#1e3a5a', 0, cw - 8, W, 16);
    for (let x = 0; x < W; x += 2) if (R() < 0.35) px('#3b6a94', x, cw - 6 + R() * 12);
    for (let b = 0; b < 2; b++) {
      const bx = (b ? 100 : 12) + R() * 60 | 0;
      rect('#6e6878', bx, cw - 11, 18, 22); rect('#9a94a6', bx + 1, cw - 11, 16, 22);
      for (let y = 0; y < 22; y += 4) rect('#7d7788', bx + 1, cw - 11 + y, 16, 1);
    }
  }
  // 紫の結晶の林
  for (let i = 0; i < 80; i++) {
    const cx = R() * W | 0, cw = 1130 + R() * 660, n = 2 + R() * 3 | 0;
    for (let j = 0; j < n; j++) {
      const x = cx + (R() - 0.5) * 14 | 0, w = cw + (R() - 0.5) * 8, hgt = 6 + R() * 13 | 0, wd = 2 + R() * 3 | 0;
      rect('#a497b4', x - wd + 2, w - 2, wd * 2 + 2, 3);
      for (let y = 0; y < hgt; y++) {
        const hw = Math.max(1, Math.round(wd * (1 - y / hgt)));
        rect('#8a5cc6', x - hw, w + y, hw * 2, 1); rect('#d8b8ff', x - hw, w + y, Math.max(1, hw - 1), 1);
      }
      px('#ffffff', x - 1, w + hgt - 1);
    }
  }
  // 荒れ地: パイプと道
  for (const p0 of [24, 92, 160]) {
    const w0 = 1820 + R() * 150, w1 = w0 + 420 + R() * 220;
    rect('#5c6478', p0, w0, 5, w1 - w0); rect('#8a93aa', p0 + 1, w0, 1, w1 - w0);
    for (let w = w0; w < w1; w += 24) rect('#3c4252', p0 - 1, w, 7, 3);
  }
  for (const rw of ROADS) {
    rect('#8c7a6a', 0, rw - 6, W, 12); rect('#6e5e50', 0, rw - 6, W, 1); rect('#6e5e50', 0, rw + 5, W, 1);
    for (let x = 0; x < W; x += 10) rect('#e0d0a8', x, rw, 5, 1);
  }
  // 赤い塩湖と小島
  const blobs = [];
  for (let i = 0; i < 10; i++) blobs.push([R() * W, 2670 + R() * 600, 16 + R() * 26 | 0]);
  blobs.forEach(([x, w, r]) => dW('#f4bcc6', x, w, r + 3));
  blobs.forEach(([x, w, r]) => dW('#c86e88', x, w, r));
  for (let i = 0; i < 140; i++) { const [x, w, r] = blobs[i % blobs.length]; const a = R() * 6.28, rr = R() * r * 0.85; px('#e094a8', x + Math.cos(a) * rr, w + Math.sin(a) * rr); }
  TURRETS.filter(([, w]) => w > 2620 && w < 3320).forEach(([x, w]) => { dW('#f4bcc6', x, w, 12); dW('#ead0d0', x, w, 10); });
  // 城塞の鉄板
  for (let w = 3330; w < 3910; w += 24) for (let x = 0; x < W; x += 24) if (R() < 0.75) {
    rect('#626678', x + 1, w + 1, 22, 22); rect('#767a8e', x + 2, w + 2, 20, 20);
    if (R() < 0.3) rect('#e8455a', x + 11, w + 11, 2, 2);
  }
  rect('#4a4e5c', 0, CY - 7, W, 14); for (let x = 0; x < W; x += 8) rect('#d8b040', x, CY - 1, 4, 2);
  dW('#3e4250', 96, CY, 54); dW('#565b6c', 96, CY, 49);
  for (let a = 0; a < 16; a++) px('#d8b040', 96 + Math.cos(a / 16 * 6.283) * 40, CY + Math.sin(a / 16 * 6.283) * 40);
  // つなぎ目: 最初の 1 画面分を最後の上に写す
  g.drawImage(c, 0, MH - H, W, H, 0, 0, W, H);
  return c;
}
const MAP = genMap();

// ---------- 音（Web Audio でその場で作るチップチューン） ----------
let ac = null, silentEl = null, master = null, pulse = null, noiseBuf = null;
let soundOn = localStorage.getItem('ssr-sound') !== 'off';
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
function silentWav() {
  const n = 800, b = new Uint8Array(44 + n), v = new DataView(b.buffer);
  const s = (o, t) => { for (let i = 0; i < t.length; i++) b[o + i] = t.charCodeAt(i); };
  s(0, 'RIFF'); v.setUint32(4, 36 + n, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true);
  v.setUint16(32, 1, true); v.setUint16(34, 8, true); s(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44);
  let bin = ''; b.forEach(x => bin += String.fromCharCode(x));
  return 'data:audio/wav;base64,' + btoa(bin);
}
function audio() {
  if (!ac) {
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = soundOn ? 0.55 : 0; master.connect(ac.destination);
      // 25% のパルス波（ファミコン風の細い音）
      const N = 32, re = new Float32Array(N), im = new Float32Array(N);
      for (let n = 1; n < N; n++) re[n] = 2 / (n * Math.PI) * Math.sin(n * Math.PI * 0.25);
      pulse = ac.createPeriodicWave(re, im);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
  }
  if (ac && ac.state !== 'running') ac.resume().catch(() => {});
  if (!silentEl) {
    try {
      silentEl = new Audio(silentWav()); silentEl.loop = true; silentEl.setAttribute('playsinline', '');
      const pr = silentEl.play(); if (pr) pr.catch(() => { silentEl = null; });
    } catch (e) { silentEl = null; }
  }
}
['touchend', 'click', 'keydown', 'pointerdown'].forEach(ev => document.addEventListener(ev, audio, true));
const mf = m => 440 * Math.pow(2, (m - 69) / 12);
function voice(type, freq, t, dur, vol, slideTo) {
  if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain();
  if (type === 'pulse') o.setPeriodicWave(pulse); else o.type = type;
  o.frequency.setValueAtTime(freq, t); if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(t, dur, vol, ftype = 'highpass', f0 = 1000, f1 = 0) {
  if (!ac) return;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = ftype; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
const now = () => ac ? ac.currentTime : 0;
const SFX = {
  shot: () => voice('pulse', 1320, now(), 0.05, 0.05, 520),
  drop: () => voice('triangle', 1400, now(), 0.42, 0.10, 260),
  boom: () => { noise(now(), 0.35, 0.35, 'lowpass', 3000, 160); voice('square', 110, now(), 0.18, 0.06, 40); },
  pop: () => noise(now(), 0.14, 0.22, 'bandpass', 2400, 500),
  reveal: () => [72, 76, 79, 84, 88].forEach((m, i) => voice('pulse', mf(m), now() + i * 0.06, 0.12, 0.08)),
  die: () => { noise(now(), 0.9, 0.4, 'lowpass', 2500, 80); voice('square', 440, now(), 0.8, 0.07, 55); },
  extend: () => [79, 83, 86, 91, 86, 91].forEach((m, i) => voice('pulse', mf(m), now() + i * 0.07, 0.1, 0.08)),
  core: () => { voice('square', 200, now(), 0.12, 0.08, 90); noise(now(), 0.15, 0.2, 'lowpass', 1500, 200); }
};

// BGM（オリジナル曲）。1 文字ずつ 16 分音符。「-」はのばす、「.」は休み
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = tok => { const m = /^([A-G])([#b]?)(\d)$/.exec(tok); return m ? 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) : 0; };
const parse = s => s.trim().split(/\s+/).map(t => t === '-' ? -1 : t === '.' ? 0 : midi(t));
function octBass(roots) { const a = []; roots.forEach(r => { for (let i = 0; i < 8; i++) a.push(r + (i % 2 ? 12 : 0), -1); }); return a; }
const SONG_MAIN = {
  bpm: 138,
  lead: parse(`A4 - D5 - F5 - E5 D5 E5 - A4 - . . C5 D5
    F5 - - - D5 - Bb4 - C5 - D5 - F5 - G5 -
    E5 - G5 - E5 - C5 - D5 E5 G5 - A5 - G5 E5
    A5 - - - - - E5 - C5 - - - B4 - - -
    D6 - A5 - F5 - A5 - D6 - E6 - F6 - E6 D6
    C6 - Bb5 - A5 - F5 - G5 - A5 - Bb5 - A5 G5
    G5 - D5 - G5 - Bb5 - A5 - G5 - F5 - E5 -
    E5 - - - C#5 - - - A4 - - - . . . .`),
  bass: octBass([38, 34, 36, 33, 38, 34, 31, 33]),
  drum: 'k.h.s.h.k.h.s.hh'
};
const SONG_BOSS = {
  bpm: 152,
  lead: parse(`E5 . E5 . G5 . E5 . Bb5 - A5 - G5 - F5 -
    E5 . E5 . G5 . E5 . D6 - C6 - B5 - Bb5 -`),
  bass: (() => { const a = []; [40, 41].forEach(r => { for (let i = 0; i < 16; i++) a.push(r + (i % 4 === 2 ? 12 : 0)); }); return a; })(),
  drum: 'k.hkskh.k.hkskhs'
};
SONG_MAIN.len = SONG_MAIN.lead.length; SONG_BOSS.len = SONG_BOSS.lead.length;
let song = SONG_MAIN, songStep = 0, nextT = 0;
function setSong(s) { if (song === s) return; song = s; songStep = 0; nextT = now() + 0.05; }
function noteLen(arr, i) { let n = 1; while (arr[(i + n) % arr.length] === -1 && n < 16) n++; return n; }
function playStep(i, t, sp) {
  const l = song.lead[i], b = song.bass[i % song.bass.length], dr = song.drum[i % 16];
  if (l > 0) voice('pulse', mf(l), t, noteLen(song.lead, i) * sp * 0.92, 0.045);
  if (b > 0) voice('triangle', mf(b), t, noteLen(song.bass, i) * sp * 0.9, 0.11);
  if (dr === 'k') voice('sine', 150, t, 0.11, 0.22, 40);
  if (dr === 's') noise(t, 0.09, 0.12, 'highpass', 1500);
  if (dr === 'h') noise(t, 0.025, 0.05, 'highpass', 7000);
}
setInterval(() => {
  if (!ac || ac.state !== 'running' || !soundOn || state !== 'play' || paused) { nextT = 0; return; }
  const sp = 60 / song.bpm / 4;
  if (nextT < ac.currentTime) nextT = ac.currentTime + 0.03;
  while (nextT < ac.currentTime + 0.12) { playStep(songStep, nextT, sp); songStep = (songStep + 1) % song.len; nextT += sp; }
}, 25);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (state === 'play' && !paused) setPause(true); if (ac) ac.suspend(); if (silentEl) silentEl.pause(); }
  else { if (ac) ac.resume(); if (silentEl) silentEl.play().catch(() => {}); }
});

// ---------- ゲームの状態 ----------
let state = 'title', paused = false, frame = 0;
let camY = 0, loop = 1, score = 0, hi = +localStorage.getItem('ssr-hi') || 0, lives = 2, nextExtend = 20000;
const P = { x: 96, y: 220, alive: true, inv: 0, respawn: 0, cd: 0 };
let shots = [], foes = [], ebul = [], grounds = [], waves = [], bombs = [], fx = [], pops = [];
let waveIdx = 0, halt = null, bossPassed = false, core = null, banner = null;
const camI = () => Math.floor(camY);
const sy = wy => H - (wy - camI());
const fireMul = () => 1 + 0.3 * (loop - 1);
const bspd = () => 1.25 * (1 + 0.1 * (loop - 1));

function buildLoop() {
  grounds = []; waves = []; waveIdx = 0; halt = null; bossPassed = false;
  TURRETS.forEach(([x, wy], i) => grounds.push({ k: 'turret', x, wy, alive: true, cd: 50 + (i * 37) % 90, ang: Math.PI / 2 }));
  MONOS.forEach(([x, wy], i) => grounds.push({ k: 'mono', x, wy, alive: true, found: false, tw: i * 23, glow: 0 }));
  ROADS.forEach((wy, i) => { for (let j = 0; j < 2; j++) grounds.push({ k: 'crawler', x: 30 + j * 100 + i * 14, wy, vx: j ? -0.35 : 0.35, alive: true, cd: 100 + j * 60 }); });
  core = { k: 'core', x: 96, wy: CY, hp: 3 + loop, alive: true, cd: 140, flash: 0 };
  grounds.push(core);
  [[-34, -26], [34, -26], [-34, 26], [34, 26]].forEach(([dx, dw], i) => grounds.push({ k: 'turret', boss: true, x: 96 + dx, wy: CY + dw, alive: true, cd: 60 + i * 25, ang: Math.PI / 2 }));
  const K = ['vee', 'ring', 'dive', 'vee', 'swarm', 'ring', 'dive', 'vee'];
  let i = 0;
  for (let w = 150; w < CY - 190; w += 112, i++) {
    let k = K[i % K.length]; if (k === 'swarm' && loop === 1 && w < 1100) k = 'ring';
    waves.push({ wy: w, k, side: i % 2 ? 1 : -1, cx: 50 + (i * 53) % 92 });
  }
}

function addScore(n, x, y) {
  score += n; if (x !== undefined) pops.push({ x, y, t: 0, s: String(n) });
  if (score >= nextExtend) { lives++; nextExtend += nextExtend === 20000 ? 40000 : 60000; SFX.extend(); banner = { s: '1UP!', t: 90 }; }
}

// ---------- 空の敵 ----------
function spawnWave(wv) {
  const L = loop;
  if (wv.k === 'vee') {
    [[-32, -24], [-16, -12], [0, 0], [16, -12], [32, -24]].forEach(([dx, dy], i) =>
      foes.push({ k: 'skim', x: wv.cx + 20 + dx, y: -12 + dy, t: 0, i, hp: 1, dir: dx < 0 ? -1 : dx > 0 ? 1 : wv.side, fireAt: 40 + i * 9 }));
  } else if (wv.k === 'ring') {
    for (let i = 0; i < 6; i++) foes.push({ k: 'ring', x: -40, y: -40, t: -i * 14, i, hp: 1, side: wv.side, baseY: 34 + (wv.cx % 30) });
  } else if (wv.k === 'dive') {
    const n = L > 1 ? 4 : 3;
    for (let i = 0; i < n; i++) foes.push({ k: 'dive', x: 30 + i * (132 / (n - 1)), y: -14 - i * 6, t: -i * 8, i, hp: 2, vx: 0, vy: 0 });
  } else if (wv.k === 'swarm') {
    for (let i = 0; i < 8; i++) foes.push({ k: 'skim', swarm: true, x: 20 + i * 21, y: -12 - (i % 2) * 14, t: 0, i, hp: 1, dir: 0, fireAt: 999 });
  }
}
function aim(x, y, spd, off = 0) {
  const a = Math.atan2(P.y - y, P.x - x) + off;
  ebul.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd });
}
function updateFoe(f) {
  f.t++;
  if (f.k === 'skim') {
    if (f.swarm) { f.y += 0.95; f.x += Math.sin(f.t * 0.07 + f.i) * 1.3; if (P.alive && Math.random() < 0.003 * fireMul()) aim(f.x, f.y, bspd()); }
    else if (f.t < 58) f.y += 1.35;
    else { f.vx = (f.vx || 0) + 0.06 * f.dir; f.x += f.vx; f.y += Math.max(0.2, 1.35 - (f.t - 58) * 0.04); }
    if (f.t === f.fireAt && P.alive && Math.random() < 0.45 * fireMul()) aim(f.x, f.y, bspd());
  } else if (f.k === 'ring') {
    if (f.t < 0) return;
    f.x = 96 - f.side * 118 + f.side * f.t * 1.45;
    f.y = f.baseY + Math.sin(f.t * 0.045) * 34 + f.t * 0.12;
    if (f.t === 70 && f.i % 2 === 0 && P.alive && Math.random() < 0.6 * fireMul()) aim(f.x, f.y, bspd());
    if (f.t > 200) f.dead = true;
  } else if (f.k === 'dive') {
    if (f.t < 0) return;
    if (f.t < 50) f.y += (44 + f.i * 8 - f.y) * 0.07;
    else if (f.t < 82) f.x += Math.sin(f.t * 0.3) * 0.5;
    else if (f.t === 82) {
      const a = Math.atan2(P.y - f.y, P.x - f.x), s = 2.6 + 0.3 * (loop - 1);
      f.vx = Math.cos(a) * s; f.vy = Math.max(1.2, Math.sin(a) * s);
      if (loop > 1 && P.alive) aim(f.x, f.y, bspd());
    } else { f.x += f.vx; f.y += f.vy; }
  }
  if (f.t > 30 && (f.y > H + 16 || f.x < -24 || f.x > W + 24)) f.dead = true;
}
const FOE_SCORE = { skim: 100, ring: 150, dive: 200 };
function killFoe(f) { f.dead = true; addScore(FOE_SCORE[f.k], f.x, f.y); fx.push({ x: f.x, y: f.y, t: 0, big: false }); SFX.pop(); }

// ---------- 地上 ----------
function updateGround(g) {
  const y = sy(g.wy);
  if (y < -30 || y > H + 30) return;
  if (g.k === 'crawler' && g.alive) { g.x += g.vx; if (g.x < 10 || g.x > W - 10) g.vx *= -1; }
  if (!g.alive || !P.alive) return;
  if (g.k === 'turret') {
    g.ang = Math.atan2(P.y - y, P.x - g.x);
    if (--g.cd <= 0 && y > 6 && y < H - 36) {
      if (g.boss) { [-0.25, 0, 0.25].forEach(o => aim(g.x, y, bspd() * 0.9, o)); g.cd = (110 + Math.random() * 40) / fireMul(); }
      else { aim(g.x, y, bspd()); g.cd = (150 + Math.random() * 80) / fireMul(); }
    }
  } else if (g.k === 'crawler' && loop > 1) {
    if (--g.cd <= 0 && y > 6 && y < H - 40) { aim(g.x, y, bspd()); g.cd = 200 / fireMul(); }
  } else if (g.k === 'core' && halt) {
    if (--g.cd <= 0) {
      const n = 8 + 2 * (loop - 1), off = (frame * 0.05) % 1;
      for (let i = 0; i < n; i++) { const a = (i + off) / n * Math.PI * 2; ebul.push({ x: g.x, y, vx: Math.cos(a) * bspd() * 0.8, vy: Math.sin(a) * bspd() * 0.8 }); }
      g.cd = 170 / fireMul();
    }
  }
}
function groundBoom(x, wy, big) { fx.push({ x, wy, t: 0, big }); SFX.boom(); }
function bombLand(b) {
  groundBoom(b.tx, b.tw, false);
  for (const g of grounds) {
    if (!g.alive) continue;
    const d = Math.hypot(g.x - b.tx, g.wy - b.tw);
    if (g.k === 'mono') {
      if (!g.found && d < 10) { g.found = true; g.glow = 90; addScore(5000, g.x, sy(g.wy) - 12); SFX.reveal(); banner = { s: 'MONOLITH +5000', t: 80 }; }
    } else if (g.k === 'turret' && d < 10) {
      g.alive = false; groundBoom(g.x, g.wy, false); addScore(g.boss ? 800 : 400, g.x, sy(g.wy));
    } else if (g.k === 'crawler' && d < 10) {
      g.alive = false; groundBoom(g.x, g.wy, false); addScore(300, g.x, sy(g.wy));
    } else if (g.k === 'core' && d < 13) {
      g.hp--; g.flash = 12; SFX.core();
      if (g.hp <= 0) {
        g.alive = false; addScore(10000 * loop, g.x, sy(g.wy) - 14);
        grounds.forEach(o => { if (o.boss && o.alive) { o.alive = false; addScore(800, o.x, sy(o.wy)); } });
        for (let i = 0; i < 9; i++) fx.push({ x: 96 + (Math.random() - 0.5) * 70, wy: CY + (Math.random() - 0.5) * 60, t: -i * 6, big: true });
        groundBoom(96, CY, true); banner = { s: 'CITADEL DOWN', t: 120 };
      }
    }
  }
}
function dropBomb() {
  if (bombs.length || !P.alive) return;
  const tY = P.y - 58;
  bombs.push({ x0: P.x, y0: P.y - 4, tx: P.x, tw: camI() + (H - tY), t: 0, T: 26 });
  SFX.drop();
}
function sightLocked() {
  const tw = camI() + (H - (P.y - 58));
  return grounds.some(g => g.alive && g.k !== 'mono' && Math.hypot(g.x - P.x, g.wy - tw) < 10);
}

// ---------- 自機 ----------
function playerHit() {
  if (!P.alive || P.inv > 0) return;
  P.alive = false; P.respawn = 110;
  fx.push({ x: P.x, y: P.y, t: 0, big: true }); SFX.die();
  if (typeof gtag === 'function') gtag('event', 'ssr_ship_lost', { loop });
}
function startGame() {
  state = 'play'; paused = false; camY = 0; loop = 1; score = 0; lives = 2; nextExtend = 20000;
  Object.assign(P, { x: 96, y: 220, alive: true, inv: 90, respawn: 0, cd: 0 });
  shots = []; foes = []; ebul = []; bombs = []; fx = []; pops = [];
  buildLoop(); setSong(SONG_MAIN); songStep = 0; banner = { s: 'READY', t: 90 };
  hideOverlay();
  if (typeof gtag === 'function') gtag('event', 'ssr_game_start');
}
function gameOver() {
  state = 'over';
  if (score > hi) { hi = score; localStorage.setItem('ssr-hi', hi); }
  showOverlay(L().overHtml(score, hi, loop, grounds.filter(g => g.k === 'mono' && g.found).length, MONOS.length));
  if (typeof gtag === 'function') gtag('event', 'ssr_game_over', { score, loop });
}

// ---------- 1 コマ進める ----------
const keys = {}; let bombReq = false;
const touch = { id: null, lx: 0, ly: 0, dx: 0, dy: 0, firing: false, taps: 0 };
function step() {
  frame++;
  if (state !== 'play') { camY = (camY + 0.4) % LEN; return; }
  // スクロールと城塞
  if (!halt && !bossPassed && core.alive && camY >= CY - 150) { halt = { t: 0 }; setSong(SONG_BOSS); banner = { s: 'WARNING  SALT CITADEL', t: 120 }; }
  if (halt) {
    halt.t++;
    if (halt.t % 230 === 100) spawnWave({ k: 'dive' });
    if (!core.alive || halt.t > 60 * 36) {
      if (core.alive) banner = { s: 'CITADEL ESCAPED', t: 100 };
      halt = null; bossPassed = true; setSong(SONG_MAIN);
    }
  } else camY += 0.5;
  if (camY >= LEN) { camY -= LEN; loop++; buildLoop(); banner = { s: 'LOOP ' + loop, t: 120 }; }
  while (waveIdx < waves.length && camY >= waves[waveIdx].wy) spawnWave(waves[waveIdx++]);

  // 自機
  if (P.alive) {
    let dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (dx && dy) { dx *= 0.707; dy *= 0.707; }
    P.x = clamp(P.x + dx * 1.8 + touch.dx, 8, W - 8); P.y = clamp(P.y + dy * 1.8 + touch.dy, 70, H - 10);
    if (P.cd > 0) P.cd--;
    if ((keys.shot || touch.firing || touch.taps > 0) && P.cd === 0 && shots.length < 10) {
      shots.push({ x: P.x - 3, y: P.y - 6 }, { x: P.x + 3, y: P.y - 6 }); P.cd = 7; SFX.shot();
      if (touch.taps > 0) touch.taps--;
    }
    if (bombReq) dropBomb();
    if (P.inv > 0) P.inv--;
  } else if (--P.respawn <= 0) {
    if (lives > 0) { lives--; Object.assign(P, { x: 96, y: 220, alive: true, inv: 150 }); ebul = []; }
    else { gameOver(); return; }
  }
  touch.dx = touch.dy = 0; bombReq = false;

  // 弾と敵
  shots.forEach(s => { s.y -= 5; });
  shots = shots.filter(s => s.y > -6);
  foes.forEach(updateFoe);
  for (const s of shots) for (const f of foes) {
    if (!f.dead && f.t >= 0 && Math.abs(s.x - f.x) < 6 && Math.abs(s.y - f.y) < 6) { s.y = -99; if (--f.hp <= 0) killFoe(f); else f.flash = 4; break; }
  }
  shots = shots.filter(s => s.y > -6);
  ebul.forEach(b => { b.x += b.vx; b.y += b.vy; });
  ebul = ebul.filter(b => b.x > -4 && b.x < W + 4 && b.y > -4 && b.y < H + 4);
  if (P.alive && P.inv === 0) {
    for (const b of ebul) if (Math.abs(b.x - P.x) < 2.5 && Math.abs(b.y - P.y) < 3) { playerHit(); break; }
    for (const f of foes) if (!f.dead && f.t >= 0 && Math.abs(f.x - P.x) < 7 && Math.abs(f.y - P.y) < 7) { killFoe(f); playerHit(); break; }
  }
  foes = foes.filter(f => !f.dead);
  grounds.forEach(updateGround);
  grounds.forEach(g => { if (g.flash) g.flash--; if (g.glow) g.glow--; });
  bombs.forEach(b => { if (++b.t >= b.T) { bombLand(b); b.done = true; } });
  bombs = bombs.filter(b => !b.done);
  fx.forEach(e => e.t++); fx = fx.filter(e => e.t < (e.big ? 34 : 22));
  pops.forEach(p => p.t++); pops = pops.filter(p => p.t < 40);
  if (banner && --banner.t <= 0) banner = null;
}

// ---------- 描く ----------
function drawExplosion(x, y, t, big) {
  if (t < 0) return;
  const m = big ? 34 : 22, k = t / m, r = (big ? 16 : 9) * Math.sin(Math.min(1, k * 1.6) * Math.PI / 2);
  const cols = ['#ffffff', '#ffe066', '#ff9a3c', '#e8455a', '#5a2a3a'];
  disc(ctx, cols[Math.min(4, (k * 5) | 0)], x, y, Math.max(1, r | 0));
  if (k < 0.6) disc(ctx, cols[Math.min(4, (k * 5 | 0) + 0)] === '#ffffff' ? '#ffe066' : '#ffffff', x, y, Math.max(0, (r * 0.45) | 0));
  ctx.fillStyle = '#ffe066';
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + x, rr = r + 3 + k * 6; if (k < 0.8) ctx.fillRect((x + Math.cos(a) * rr) | 0, (y + Math.sin(a) * rr) | 0, 1, 1); }
}
function drawCitadel() {
  const y = sy(CY); if (y < -70 || y > H + 70) return;
  ctx.fillStyle = '#8a93aa';
  for (let a = 0; a < 48; a++) {
    const t = a / 48 * Math.PI * 2;
    ctx.fillRect((96 + Math.cos(t) * 44 - 2) | 0, (y + Math.sin(t) * 38 - 2) | 0, 4, 4);
  }
  ctx.fillStyle = '#2e3240'; ctx.fillRect(84, y - 4, 24, 8); ctx.fillRect(92, y - 34, 8, 68);
  if (core.alive) {
    const pulse = (frame >> 3) & 1, fl = core.flash > 0 && (core.flash & 2);
    disc(ctx, '#3a2a40', 96, y, 13);
    disc(ctx, fl ? '#ffffff' : pulse ? '#ff4a7a' : '#d02a5a', 96, y, 9);
    disc(ctx, fl ? '#ffffff' : '#ffd447', 96, y, 4);
    ctx.fillStyle = '#5ee0ff';
    for (let i = 0; i < 4; i++) { const a = frame * 0.04 + i * Math.PI / 2; ctx.fillRect((96 + Math.cos(a) * 11) | 0, (y + Math.sin(a) * 11) | 0, 2, 2); }
    for (let i = 0; i < core.hp; i++) { ctx.fillStyle = '#ff4a7a'; ctx.fillRect(96 - core.hp * 2 + i * 4, y + 16, 3, 2); }
  } else {
    disc(ctx, '#2a2630', 96, y, 12);
    ctx.fillStyle = (frame >> 2) & 1 ? '#ff9a3c' : '#8a3a2a'; ctx.fillRect(93, y - 2, 2, 2); ctx.fillRect(99, y + 3, 2, 1); ctx.fillRect(97, y - 6, 1, 2);
  }
}
function drawGround(g) {
  const y = sy(g.wy); if (y < -20 || y > H + 20) return;
  if (g.k === 'core') return;
  if (g.k === 'mono') {
    if (g.found) {
      if (g.glow && (g.glow >> 2) & 1) disc(ctx, '#3dff9a', g.x, y - 3, 10);
      ctx.drawImage(MONO, (g.x - 4) | 0, (y - 10) | 0);
    } else if ((frame + g.tw) % 100 < 5) {
      ctx.fillStyle = '#ffffff'; ctx.fillRect((g.x + ((frame / 100 | 0) % 3) * 2 - 2) | 0, y | 0, 1, 1);
    }
    return;
  }
  if (!g.alive) {
    disc(ctx, '#3a3036', g.x, y, 6); ctx.fillStyle = '#5a4a50'; ctx.fillRect(g.x - 3, y - 1, 2, 1); ctx.fillRect(g.x + 2, y + 2, 1, 1);
    return;
  }
  if (g.k === 'turret') {
    ctx.drawImage(TURRET, g.x - 7, y - 7);
    ctx.fillStyle = g.boss ? '#ff9a3c' : '#d0d6e6';
    for (let r = 2; r < 9; r++) ctx.fillRect((g.x + Math.cos(g.ang) * r) | 0, (y + Math.sin(g.ang) * r) | 0, 2, 2);
    ctx.fillStyle = g.boss ? '#ff4a7a' : '#e8455a'; ctx.fillRect(g.x - 1, y - 1, 2, 2);
  } else if (g.k === 'crawler') {
    ctx.drawImage(CRAWL, (g.x - 6) | 0, (y - 4) | 0);
  }
}
function drawSight() {
  if (!P.alive) return;
  const x = P.x | 0, y = (P.y - 58) | 0, lock = sightLocked();
  ctx.fillStyle = lock ? ((frame >> 2) & 1 ? '#ff3050' : '#ffe066') : '#5ee0ff';
  const s = lock ? 5 : 6;
  for (const [ox, oy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.fillRect(x + ox * s - (ox > 0 ? 2 : 0), y + oy * s, 3, 1);
    ctx.fillRect(x + ox * s, y + oy * s - (oy > 0 ? 2 : 0), 1, 3);
  }
  ctx.fillRect(x, y, 1, 1);
}
function draw() {
  ctx.drawImage(MAP, 0, MH - camI() - H, W, H, 0, 0, W, H);
  drawCitadel();
  grounds.forEach(drawGround);
  fx.forEach(e => { if (e.wy !== undefined) drawExplosion(e.x, sy(e.wy), e.t, e.big); });
  if (state === 'play') {
    drawSight();
    bombs.forEach(b => {
      const k = b.t / b.T, x = b.x0 + (b.tx - b.x0) * k, y = b.y0 + (sy(b.tw) - b.y0) * k, r = Math.round(2.6 - k * 1.8);
      disc(ctx, '#2a2630', x, y, r + 1); disc(ctx, (b.t >> 1) & 1 ? '#ffe066' : '#ff9a3c', x, y, r);
    });
    if (P.alive && !(P.inv && (P.inv >> 2) & 1)) ctx.drawImage(SHIP_SH, (P.x - SHIP_SH.width / 2 + 10) | 0, (P.y - SHIP_SH.height / 2 + 16) | 0);
    ctx.fillStyle = '#ffe066';
    shots.forEach(s => ctx.fillRect(s.x | 0, s.y | 0, 1, 5));
    ctx.fillStyle = '#ffffff';
    shots.forEach(s => ctx.fillRect(s.x | 0, s.y | 0, 1, 2));
  }
  foes.forEach(f => {
    if (f.t < 0) return;
    let img = f.k === 'skim' ? SKIM[(f.t >> 3) & 1] : f.k === 'ring' ? RING[(f.t >> 2) & 1] : DIVER;
    if (f.flash) { f.flash--; img = silhouette(img, '#ffffff'); }
    ctx.drawImage(img, (f.x - img.width / 2) | 0, (f.y - img.height / 2) | 0);
  });
  if (state === 'play' && P.alive && !(P.inv && (P.inv >> 2) & 1)) { const sImg = SHIP[(frame >> 2) & 1]; ctx.drawImage(sImg, (P.x - sImg.width / 2) | 0, (P.y - sImg.height / 2) | 0); }
  ebul.forEach(b => { ctx.fillStyle = (frame >> 2) & 1 ? '#ffffff' : '#ff6ab0'; ctx.fillRect((b.x - 1) | 0, (b.y - 1) | 0, 3, 3); ctx.fillStyle = '#ff2a7a'; ctx.fillRect(b.x | 0, b.y | 0, 1, 1); });
  fx.forEach(e => { if (e.wy === undefined) drawExplosion(e.x, e.y, e.t, e.big); });
  pops.forEach(p => text(p.s, (p.x - textW(p.s) / 2) | 0, (p.y - p.t * 0.4 - 8) | 0, '#ffe066'));
  // 上と下の表示
  if (state !== 'title') {
    text('SCORE', 3, 3, '#ff9a3c'); text(String(score).padStart(7, '0'), 25, 3);
    text('HI', 108, 3, '#ff9a3c'); text(String(Math.max(hi, score)).padStart(7, '0'), 118, 3);
    for (let i = 0; i < Math.min(lives, 6); i++) ctx.drawImage(MINI, 3 + i * 7, H - 8);
    text('LOOP ' + loop, W - 3 - textW('LOOP ' + loop), H - 8, '#5ee0ff');
    if (banner && ((banner.t >> 3) & 1 || banner.t > 60)) text(banner.s, ((W - textW(banner.s)) / 2) | 0, 108, '#ffffff');
  }
}

// ---------- 画面の外枠（HTML） ----------
function showOverlay(html) { ov.innerHTML = html; ov.classList.add('show'); }
function hideOverlay() { ov.classList.remove('show'); ov.innerHTML = ''; }
const isTouch = matchMedia('(pointer:coarse)').matches;
function titleScreen() {
  showOverlay(L().titleHtml(isTouch, hi));
}
function setPause(v) {
  if (state !== 'play') return;
  paused = v;
  document.getElementById('btnPause').textContent = v ? L().resume : L().pause;
  if (v) showOverlay(L().pauseHtml(isTouch)); else hideOverlay();
}
ov.addEventListener('click', () => {
  if (state === 'play' && paused) setPause(false); else if (state !== 'play') startGame();
});
document.getElementById('btnPause').addEventListener('click', e => { e.currentTarget.blur(); setPause(!paused); });
const btnSnd = document.getElementById('btnSnd');
function refreshSnd() { btnSnd.textContent = soundOn ? L().sndOn : L().sndOff; btnSnd.classList.toggle('off', !soundOn); if (master) master.gain.value = soundOn ? 0.55 : 0; }
btnSnd.addEventListener('click', e => { soundOn = !soundOn; localStorage.setItem('ssr-sound', soundOn ? 'on' : 'off'); refreshSnd(); e.currentTarget.blur(); });
function applyLang() {
  const t = L();
  document.documentElement.lang = lang;
  document.title = t.docTitle;
  document.getElementById('topName').textContent = t.topName;
  document.getElementById('btnLang').textContent = t.btnLang;
  document.getElementById('btnPause').textContent = paused ? t.resume : t.pause;
  document.getElementById('btnBomb').textContent = t.bomb;
  document.getElementById('ctrlHint').innerHTML = t.ctrlHint;
  document.getElementById('lnkGames').textContent = t.lnkGames;
  refreshSnd();
  if (state === 'title') titleScreen();
  else if (state === 'play' && paused) showOverlay(t.pauseHtml(isTouch));
  else if (state === 'over') showOverlay(t.overHtml(score, hi, loop, grounds.filter(g => g.k === 'mono' && g.found).length, MONOS.length));
}
document.getElementById('btnLang').addEventListener('click', e => {
  lang = lang === 'ja' ? 'en' : 'ja';
  localStorage.setItem('ssrLang', lang);
  applyLang();
  e.currentTarget.blur();
});
applyLang();

// キーボード
const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', KeyZ: 'shot', KeyJ: 'shot', Space: 'shot' };
addEventListener('keydown', e => {
  const k = KEYMAP[e.code];
  if (k || e.code === 'KeyX' || e.code === 'KeyK' || e.code === 'Enter') e.preventDefault();
  if (state !== 'play') { if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyZ') startGame(); return; }
  if (e.code === 'KeyP' || e.code === 'Escape' || (paused && e.code === 'Enter')) { setPause(!paused); return; }
  if (e.code === 'KeyM') { btnSnd.click(); return; }
  if (k) keys[k] = true;
  if ((e.code === 'KeyX' || e.code === 'KeyK') && !e.repeat) bombReq = true;
});
addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) keys[k] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

// タッチ（指でなぞると、指が動いた分だけ自機が動く。さわっている間はショット）
let scaleNow = 1;
stage.addEventListener('pointerdown', e => {
  if (state !== 'play' || paused || e.target === ov || ov.contains(e.target)) return;
  e.preventDefault();
  if (touch.id === null) {
    touch.id = e.pointerId; touch.lx = e.clientX; touch.ly = e.clientY; touch.firing = true; touch.taps = 2;
    try { stage.setPointerCapture(e.pointerId); } catch (err) {}
  } else bombReq = true;
});
stage.addEventListener('pointermove', e => {
  if (e.pointerId !== touch.id) return;
  e.preventDefault();
  const k = 1.2 / scaleNow;
  touch.dx += (e.clientX - touch.lx) * k; touch.dy += (e.clientY - touch.ly) * k;
  touch.lx = e.clientX; touch.ly = e.clientY;
});
const endTouch = e => { if (e.pointerId === touch.id) { touch.id = null; touch.firing = false; } };
stage.addEventListener('pointerup', endTouch); stage.addEventListener('pointercancel', endTouch);
const btnBomb = document.getElementById('btnBomb');
btnBomb.addEventListener('pointerdown', e => { e.preventDefault(); bombReq = true; btnBomb.classList.add('on'); });
['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => btnBomb.addEventListener(ev, () => btnBomb.classList.remove('on')));
document.addEventListener('contextmenu', e => e.preventDefault());

// 画面の大きさに合わせる
function fit() {
  const r = stage.getBoundingClientRect();
  scaleNow = Math.max(0.5, Math.min(r.width / W, r.height / H));
  cv.style.width = Math.floor(W * scaleNow) + 'px'; cv.style.height = Math.floor(H * scaleNow) + 'px';
}
addEventListener('resize', fit); fit();

// ---------- 動かす（1 秒に 60 コマで進める） ----------
buildLoop();
titleScreen();
let last = performance.now(), acc = 0;
function tick(t) {
  acc += Math.min(100, t - last); last = t;
  while (acc >= 1000 / 60) { if (!paused) step(); acc -= 1000 / 60; }
  draw();
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
