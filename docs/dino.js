// 小恐龍：你點哪裡，牠就撲過去咬哪裡；吃完就躺下睡著。座標是左上角；face = 1 面向左（原圖），-1 面向右。
// mode：home 站著等 → leap 撲 → chew 嚼 → back 走回去 → （吃完了）full 站不穩 → fall 往後倒 → sleep 睡
const dino = { x: 0, y: 0, face: 1, mode: 'home', t: 0, queue: [], blink: 0, belly: 0, art: null, img: {} };

const ease = (k) => k * k * (3 - 2 * k);
const mouthAt = (face) => [(face > 0 ? DATA.dino.mouth[0] : DATA.dino.w - DATA.dino.mouth[0]) * dino.s, DATA.dino.mouth[1] * dino.s];

function sprite(im, w, h, flip) {                          // 跟橫幅同一種畫法：綠底加 log 文字，再乘上明暗
  const cols = Math.round(w / 5), rows = Math.round(h / 5), t = document.createElement('canvas');
  t.width = cols; t.height = rows;
  const x = t.getContext('2d', { willReadFrequently: true });
  if (flip) { x.translate(cols, 0); x.scale(-1, 1); }
  x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, cols, rows);
  const p = x.getImageData(0, 0, cols, rows), d = p.data;
  const out = document.createElement('canvas'); out.width = Math.round(w * dino.s * dpr); out.height = Math.round(h * dino.s * dpr);
  const o = out.getContext('2d'), line = out.height / rows * 2;
  o.fillStyle = C.dino; o.fillRect(0, 0, out.width, out.height);
  o.fillStyle = C.dino_ink + '73'; o.font = `700 ${line * .92}px ui-monospace,Menlo,Consolas,monospace`;
  for (let i = 0; i < rows / 2; i++) o.fillText(Array.from({ length: 6 }, (_, k) => log[(i * 5 + k) % log.length].slice(0, 2).join(' ')).join(' ~ '), -((i * 17) % 40), (i + .82) * line);
  const layer = () => { const c = document.createElement('canvas'); c.width = cols; c.height = rows; c.getContext('2d').putImageData(p, 0, 0); return c; };
  const v = Array.from({ length: cols * rows }, (_, i) => d[i * 4] / 255);
  v.forEach((a, i) => d.set([255, 246, 216, a > .78 ? 128 : 0], i * 4));                    // 肚皮、牙齒、眼白染成奶油色；頭頂最亮是 .76，不能染到
  const cream = layer();
  v.forEach((a, i) => { const k = 255 * (.24 + .76 * a ** 1.15); d.set([k, k, k, a > .02 ? 255 : 0], i * 4); });
  const mask = layer(), lay = (mode, c) => { o.globalCompositeOperation = mode; o.drawImage(c, 0, 0, out.width, out.height); };
  o.imageSmoothingEnabled = false;
  lay('source-over', cream); lay('multiply', mask); lay('destination-in', mask);
  return out;
}

function placeDino(x, y, h) {                              // x, y 是牠休息的位置
  const D = DATA.dino, s = h / D.h;
  Object.assign(dino, { h, s, w: D.w * s, rest: { x, y }, x, y, face: 1, mode: 'home', t: 0, queue: [], belly: 0, act: null });
  dino.nap = { x: W / 2 - (D.feet[0] - D.nap.feet + D.nap.w / 2) * s, y };                      // 吃完走到這裡，躺下來剛好在正中間
  for (const k of ['shut', 'open', 'lid']) dino.img[k] = dino.art[k].map((im) => [sprite(im, D.w, D.h, false), sprite(im, D.w, D.h, true)]);
  dino.img.sleep = dino.art.sleep.map((im) => sprite(im, D.nap.w, D.nap.h, false));          // 身體、頭
}

function lieDown() { Object.assign(dino, dino.nap, { mode: 'sleep', t: 0, face: 1, belly: 2, queue: [], act: null, pokes: 0 }); }

function feed(at) {                                        // at 是點到的位置；null 是按鈕，輪到時再挑一口
  if (state !== 'eat' || dino.queue.length > 3) return;
  dino.queue.push(at);
  if (calm.matches) { const p = aim(); if (p) { land(p); eat(p.x, p.y); fill(); if (state !== 'eat') lieDown(); } }
  wake();
}

function fill() {                                          // 吃越多肚子越大
  const k = cells.filter((c) => !c.on).length / cells.length;
  dino.belly = k > .75 ? 2 : k > .35 ? 1 : 0;
}

function aim() {
  while (dino.queue.length) {
    const q = dino.queue.shift() ?? nextBite();
    if (q && edible(q.x, q.y)) return q;
  }
}

function land(p) {
  dino.face = p.x < cookie.x - cookie.r * .15 ? -1 : 1;    // 從近的那一邊撲過來，才不會擋住餅乾
  const [mx, my] = mouthAt(dino.face);
  dino.to = { x: p.x - mx, y: p.y - my, bite: p };
  if (calm.matches) { dino.x = dino.to.x; dino.y = dino.to.y; dino.last = p; }
}

function go(mode, ms, to) { Object.assign(dino, { mode, t: 0, ms, act: null, from: { x: dino.x, y: dino.y } }); if (to) dino.to = to; }

function wakeUp() {                                        // 新的餅乾烤好了
  dino.queue = []; dino.belly = 0;
  if (calm.matches) Object.assign(dino, dino.rest, { mode: 'home', face: 1 }); else go('back', 420, dino.rest);
}

function moveDino(dt) {                                    // 回傳還要不要每一格都畫
  const d = dino;
  if (calm.matches) return false;
  d.t += dt;
  const k = Math.min(1, d.t / (d.ms || 1));
  if (d.act && (d.act.t += dt) > d.act.ms) d.act = null;
  if (d.mode === 'sleep') return !!d.act;                   // 睡著時由下面的計時器慢慢畫，省電
  if (d.mode === 'leap' || d.mode === 'back') {
    d.x = d.from.x + (d.to.x - d.from.x) * ease(k);
    d.y = d.from.y + (d.to.y - d.from.y) * ease(k) - Math.sin(Math.PI * k) * d.h * (d.mode === 'leap' ? .22 : .3);
    if (k < 1) return true;
    if (d.mode === 'leap') { d.last = d.to.bite; go('chew', d.queue.length ? 130 : 620); d.away = d.w * .12 * d.face; eat(d.last.x, d.last.y); fill(); }
    else { Object.assign(d, d.to, { face: 1 }); if (d.to === d.nap) go('full', 1000); else go('home', 1); }
    return true;
  }
  if (d.mode === 'full') { if (k === 1) go('fall', 380); return true; }
  if (d.mode === 'fall') { if (k === 1) { lieDown(); shake = 7; } return true; }
  if (d.mode === 'chew') {
    d.x = d.from.x + d.away * Math.min(1, k * 2);
    d.y = d.from.y - Math.abs(Math.sin(d.t / 48)) * d.h * .025;
    if (k < 1) return true;
  }
  const p = aim();
  if (p) { land(p); go('leap', d.queue.length ? 170 : 260); return true; }
  if (d.mode === 'chew') { go('back', 420, state === 'eat' ? d.rest : d.nap); return true; }
  return d.blink > 0 || !!d.act;
}

function drawDino(dt) {
  const d = dino, D = DATA.dino, q = d.h / 50, flip = d.face < 0;
  const cell = (x, y, w, h) => g.fillRect(x - w * q / 2, y - h * q / 2, w * q, h * q);
  const cheek = (x, y) => { g.fillStyle = C.cheek + '99'; cell(x, y, 4, 1); cell(x, y, 2, 3); };
  const foot = [d.x + D.feet[0] * d.s, d.y + D.feet[1] * d.s];
  if (d.mode === 'sleep') {
    const w = D.nap.w * d.s, h = D.nap.h * d.s, still = calm.matches;
    g.save(); g.translate(foot[0] - D.nap.feet * d.s, d.y + d.h);
    const land = Math.min(1, d.t / 280);
    if (!still && land < 1) g.scale(1, land < .5 ? .8 + .52 * land : 1.06 - .12 * (land - .5));      // 落地彈一下
    g.save(); g.scale(1, still ? 1 : (1.025 - .025 * Math.cos(d.t / 290)) * belly());                         // 只有肚子一起一伏，頭不動
    g.drawImage(d.img.sleep[0], 0, -h, w, h); g.restore();
    g.drawImage(d.img.sleep[1], 0, -h, w, h); cheek(D.nap.blush[0] * d.s, D.nap.blush[1] * d.s - h);
    if (d.act?.name === 'eye') squint(cell, D.nap.eye[0] * d.s, D.nap.eye[1] * d.s - h, q);
    if (d.act?.name === 'dream') dream((D.nap.mouth[0] + 18) * d.s, -h + (D.nap.mouth[1] - 46) * d.s);
    if (!d.act) for (let i = 0; i < 3; i++) {
      const k = still ? .2 + i * .3 : (d.t / 2700 + i / 3) % 1;
      g.fillStyle = C.z; g.globalAlpha = Math.min(1, Math.min(1, k * 4) * (1 - k) * (still ? 1.4 : 1));
      g.font = `700 ${(26 + 22 * k) * d.s}px ui-monospace,Menlo,Consolas,monospace`;
      g.fillText('z', (D.nap.mouth[0] + 18 + 48 * k) * d.s, -h + (D.nap.mouth[1] - 46 - 76 * k) * d.s);
    }
    g.restore(); return;
  }
  d.blink = Math.max(0, d.blink - dt);
  const look = d.mode === 'leap' && d.t > d.ms * .25 ? 'open'
    : d.blink > 0 || d.act || d.mode === 'full' || d.mode === 'fall' || (d.mode === 'chew' && Math.floor(d.t / 110) % 2) ? 'lid' : 'shut';
  const fall = d.mode === 'fall' ? Math.min(1, d.t / d.ms) ** 2 : 0;
  const tilt = d.mode === 'full' ? Math.sin(d.t / 1000 * Math.PI * 3) * .1 : fall * D.nap.lean * Math.PI / 180;
  const hop = d.act ? Math.abs(Math.sin(d.act.t / d.act.ms * Math.PI * 2)) * d.h * .07 : 0;     // 被摸了，開心跳兩下
  g.save(); g.translate(foot[0], foot[1] - hop - fall * D.nap.lift * d.s);                       // 轉的同時抬高，背才不會陷進地裡
  g.rotate(tilt); g.translate(-foot[0], -foot[1]);
  const spot = ([x, y]) => [d.x + (flip ? D.w - x : x) * d.s, d.y + y * d.s];
  g.drawImage(d.img[look][d.belly][+flip], d.x, d.y, d.w, d.h);
  cheek(...spot(D.blush));
  if (look !== 'lid') {
    const [ex, ey] = spot(D.eye), t = d.mode === 'leap' ? d.to.bite : mouse ?? cookie;          // 眼睛跟著游標，沒有游標就盯著餅乾
    const a = Math.atan2(t.y - ey, t.x - ex), px = ex + Math.cos(a) * q * 1.3, py = ey + Math.sin(a) * q * 1.6;
    g.fillStyle = '#06180f';
    for (let j = -4; j <= 4; j++) cell(px, py + j * q, [3, 5, 6, 6.6, 6.6, 6.6, 6, 5, 3][j + 4], 1.08);
    g.fillStyle = '#f2fff7'; cell(px - q * 1.3, py - q * 2, 2.2, 2.4); cell(px + q * 1.3, py + q * 2, 1.2, 1.2);
  }
  g.restore();
}

setInterval(() => { if (!calm.matches && !document.hidden && dino.mode === 'home' && !raf) { dino.blink = 150; wake(); } }, 3400);
setInterval(() => { if (!calm.matches && !document.hidden && dino.mode === 'sleep' && !raf) { last = performance.now() - 40; wake(); } }, 40);
