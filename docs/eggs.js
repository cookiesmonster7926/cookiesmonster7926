// 彩蛋。睡著時一直點牠：打嗝 → 夢到餅乾 → 睜一隻眼 → 起床再烤一塊；醒著摸牠會開心；
// 放著不理會偷吃一口；點名字或打 cookie 會下餅乾雨；再烤一塊有八分之一是金色的；半夜的第一句話不一樣。
const ACTS = { burp: 1200, dream: 3200, eye: 2400, pat: 620 };
const HEART = [' ## ## ', '#######', '#######', ' ##### ', '  ###  ', '   #   '];
const GOLD = ramp([112, 66, 0], [255, 218, 70]);
const say = (s) => { $('say').textContent = `$ ${s}`; };
let floats = [], seenAt = performance.now(), sneaked = false, typed = '';

const act = (name) => { if (!calm.matches) dino.act = { name, t: 0, ms: ACTS[name] }; wake(); };
const napBox = () => { const D = DATA.dino, s = dino.s; return { x: dino.x + (D.feet[0] - D.nap.feet) * s, y: dino.y + dino.h - D.nap.h * s, w: D.nap.w * s, h: D.nap.h * s }; };

function onDino(x, y) {
  const b = dino.mode === 'sleep' ? napBox() : { x: dino.x, y: dino.y, w: dino.w, h: dino.h };
  return x > b.x + b.w * .04 && x < b.x + b.w * .96 && y > b.y + b.h * .15 && y < b.y + b.h;
}

function poke(x, y) {                                      // 點到恐龍或名字就回傳 true，不當成餵牠
  if (dino.mode === 'sleep' && state === 'done' && onDino(x, y)) {
    if (dino.act) return true;                             // 上一個反應還沒演完
    const n = dino.pokes = (dino.pokes ?? 0) + 1, b = napBox(), D = DATA.dino.nap;
    if (n === 1) {
      act('burp'); say('*burp* ...still asleep');
      const mx = b.x + D.mouth[0] * dino.s, my = b.y + D.mouth[1] * dino.s;
      if (!calm.matches) {
        for (let i = 0; i < 16; i++) bits.push({ x: mx, y: my, l: .6 + Math.random() * .4, t: '~', a: -Math.random() * 120, vx: (Math.random() - .35) * 190, vy: -120 - Math.random() * 190 });
        floats.push({ kind: 'text', text: 'burp!', x: mx + 26 * dino.s, y: my - 40 * dino.s, t: 0, ms: 1100 });
      }
    } else if (n === 2) { act('dream'); say('zzz... dreaming about the next cookie'); }
    else if (n === 3) { act('eye'); say('one eye opens. "five more minutes"'); }
    else { bake(); say('"fine. one more cookie"'); }
    return true;
  }
  if (dino.mode === 'home' && onDino(x, y)) {
    if (dino.act) return true;
    const n = dino.pats = (dino.pats ?? 0) + 1;
    act('pat'); say(n % 5 ? 'it likes that' : 'ok ok, that is enough. cookie?');
    if (!calm.matches) for (let i = 0; i < (n % 5 ? 1 : 5); i++) floats.push({ kind: 'heart', x: dino.x + dino.w * (.35 + Math.random() * .3), y: dino.y + dino.h * .1, t: -i * 110, ms: 1100, dx: (Math.random() - .5) * 60 });
    return true;
  }
  const s0 = slots[0], in_ = s0 && y > Math.min(...slots.map((s) => s.y)) && y < Math.max(...slots.map((s) => s.y + ch)) && x > Math.min(...slots.map((s) => s.x)) && x < Math.max(...slots.map((s) => s.x + cw));
  if (in_) rain();
  return !!in_;
}

function rain() {
  if (floats.some((f) => f.kind === 'cookie')) return;     // 一場下完再下一場
  say('cookie cookie cookie cookie');
  if (!calm.matches) for (let i = 0; i < 46; i++) floats.push({ kind: 'cookie', x: Math.random() * W, y: -40, r: 12 + Math.random() * 20, t: -Math.random() * 1700, ms: 4000, vy: 60 + Math.random() * 140 });
  wake();
}

function miniCookie(x, y, r) {
  const n = 6, q = r / n;
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const l = level(i / n, j / n); if (l) { g.fillStyle = crust[Math.round(Math.min(1, l) * L)][0]; g.fillRect(x + i * q - q / 2, y + j * q - q / 2, q + .4, q + .4); } }
}

function drawFloats(dt) {                                  // 飄起來的愛心、字，和掉下來的餅乾
  floats = floats.filter((f) => {
    f.t += dt;
    if (f.t < 0) return true;
    const k = f.t / f.ms, s = f.t / 1000;
    if (f.kind === 'cookie') { const y = f.y + f.vy * s + 420 * s * s; miniCookie(f.x, y, f.r); return y < H + f.r; }
    if (k >= 1) return false;
    g.save(); g.globalAlpha = Math.min(1, (1 - k) * 2.2);
    if (f.kind === 'heart') {
      const q = dino.h / 62, x = f.x + f.dx * k, y = f.y - dino.h * .34 * k;
      g.fillStyle = C.name; HEART.forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') g.fillRect(x + (i - 3.5) * q, y + j * q, q + .3, q + .3); }));
    } else {
      g.fillStyle = C.say; g.textAlign = 'left'; g.font = `700 ${Math.max(16, 40 * dino.s)}px ui-monospace,Menlo,Consolas,monospace`;
      g.fillText(f.text, f.x, f.y - 26 * k);
    }
    g.restore(); return true;
  });
  return floats.length > 0;
}

const belly = () => (dino.act?.name === 'burp' ? 1 + .16 * Math.exp(-dino.act.t / 260) * Math.sin(dino.act.t / 48) : 1);

function dream(ox, oy) {                                   // 夢到的餅乾；ox, oy 是頭上面那一點
  const k = Math.min(1, dino.act.t / 300, (dino.act.ms - dino.act.t) / 250), s = dino.s;
  g.fillStyle = C.ink; g.globalAlpha = Math.max(0, k) * .94;
  for (const [x, y, r] of [[4, 6, 5], [14, -10, 8], [34, -44, 25], [64, -56, 30], [92, -42, 24], [62, -30, 26]]) { g.beginPath(); g.arc(ox + x * s, oy + y * s, r * s * (.7 + .3 * k), 0, 7); g.fill(); }
  miniCookie(ox + 63 * s, oy + (-43 + 3 * Math.sin(dino.act.t / 260)) * s, 23 * s);
  g.globalAlpha = 1;
}

function squint(cell, x, y, q) {                           // 睜一隻眼，看你在哪
  const t = dino.act.t, open = Math.max(0, Math.min(1, t / 260, (dino.act.ms - t) / 220)), b = napBox();
  const a = mouse ? Math.atan2(mouse.y - b.y - y - b.h, mouse.x - b.x - x) : Math.sin(t / 420) > 0 ? -2.4 : -.7, rows = Math.round(5 * open);
  for (let j = -rows; j <= rows; j++) {
    const w = [11, 11, 10, 9, 7, 4][Math.abs(j)];
    g.fillStyle = '#f2fff7'; cell(x, y + j * q, w, 1.08);
    if (Math.abs(j) < 4) { g.fillStyle = '#06180f'; cell(x + Math.cos(a) * q * 2, y + j * q + Math.sin(a) * q * 1.2, [5, 5, 4, 3][Math.abs(j)], 1.08); }
  }
}

for (const e of ['pointerdown', 'pointermove', 'keydown']) addEventListener(e, () => { seenAt = performance.now(); });
addEventListener('keydown', (e) => { if (e.key.length === 1 && (typed = (typed + e.key.toLowerCase()).slice(-6)) === 'cookie') { typed = ''; rain(); } });
setInterval(() => {                                        // 沒人理牠，偷吃一口；一塊餅乾只偷一次
  if (calm.matches || document.hidden || sneaked || state !== 'eat' || dino.mode !== 'home' || performance.now() - seenAt < 20000) return;
  sneaked = dino.sneak = true; feed(null);
}, 500);

const hour = new Date().getHours();
if (hour < 5) say(`it's ${hour || 12} am. the monster is up too`);
