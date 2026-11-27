// Игровое поле: логика хода, анимации и отрисовка на canvas.
import { DX, DY, TYPES, generateLevel, buildOcc, probePath, reshuffleDirections, mulberry32 } from './levels.js';
import { sprite } from './sprites.js';
import { sfx, voiceOf } from './audio.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeOutBack = t => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);

export class Game {
  constructor(canvas, levelNum, opts) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.opts = opts; // { hearts, hooks, vibro }
    this.hooks = opts.hooks;
    this.levelNum = levelNum;
    this.level = generateLevel(levelNum);
    this.level.animals.forEach((a, i) => {
      const t = TYPES[a.type];
      a.id = i;
      a.gone = false;
      a.sleep = t.taps > 1;
      a.busy = false;
      a.anim = null;
      a.rot = a.dir * Math.PI / 2;
      const c = centerOf(a);
      a.cx = c.x; a.cy = c.y;
      a.alpha = 1; a.scale = 1; a.lift = 0;
      a.appear = 0;
    });
    this.occ = buildOcc(this.level.w, this.level.h, this.level.animals);
    this.maxHearts = opts.hearts;
    this.hearts = opts.hearts;
    this.mistakes = 0;
    this.particles = [];
    this.floaters = [];
    this.combo = 0;
    this.comboCoins = 0;
    this.lastExit = 0;
    this.hint = null;
    this.removeMode = false;
    this.locked = false;
    this.finished = false;
    this.pendingLose = false;
    this.time = 0;
    this.startTime = performance.now();
    this.raf = 0;
    this.onPointer = this.onPointer.bind(this);
    this.loop = this.loop.bind(this);
    canvas.addEventListener('pointerdown', this.onPointer);
    this.resize();
    if (window.ResizeObserver) {
      let pending = 0;
      this.ro = new ResizeObserver(() => {
        cancelAnimationFrame(pending);
        pending = requestAnimationFrame(() => {
          const r = canvas.getBoundingClientRect();
          if (!this.destroyed && (Math.abs(r.width - this.W) > 0.5 || Math.abs(r.height - this.H) > 0.5)) this.resize();
        });
      });
      this.ro.observe(canvas);
    }
  }

  get total() { return this.level.animals.length; }
  get left() { return this.level.animals.filter(a => !a.gone).length; }

  start() {
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
    this.emitState();
  }

  destroy() {
    this.destroyed = true;
    clearTimeout(this.winTimer);
    if (this.ro) this.ro.disconnect();
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('pointerdown', this.onPointer);
  }

  emitState() {
    this.hooks.onState({ hearts: this.hearts, maxHearts: this.maxHearts, left: this.left, total: this.total });
  }

  // ---------- раскладка ----------
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const rect = this.canvas.getBoundingClientRect();
    const W = Math.max(50, rect.width), H = Math.max(50, rect.height);
    this.dpr = dpr; this.W = W; this.H = H;
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    const { w, h } = this.level;
    const s = Math.floor(Math.min((W - 16) / (w + 0.9), (H - 16) / (h + 0.9), 96));
    this.s = s;
    this.bx = Math.round((W - w * s) / 2);
    this.by = Math.round((H - h * s) / 2);
    this.spriteSize = Math.round(s * dpr);
    this.bg = this.renderBackground();
  }

  renderBackground() {
    const { W, H, dpr, s, bx, by } = this;
    const { w, h, hay } = this.level;
    const c = document.createElement('canvas');
    c.width = this.canvas.width; c.height = this.canvas.height;
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    // луг вокруг загона
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#a8dc82'); grd.addColorStop(1, '#8ccc6a');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    const rng = mulberry32(this.levelNum * 31 + 7);
    for (let i = 0; i < (W * H) / 900; i++) {
      const x = rng() * W, y = rng() * H;
      if (x > bx - s * 0.4 && x < bx + w * s + s * 0.4 && y > by - s * 0.4 && y < by + h * s + s * 0.4) continue;
      const r = rng();
      if (r < 0.08) {
        g.fillStyle = ['#fff6c9', '#ffd1dc', '#ffffff', '#ffe27a'][Math.floor(rng() * 4)];
        for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.256) * 2.6, y + Math.sin(k * 1.256) * 2.6, 2.2, 0, TAU); g.fill(); }
        g.fillStyle = '#f2b33d'; g.beginPath(); g.arc(x, y, 1.8, 0, TAU); g.fill();
      } else {
        g.strokeStyle = 'rgba(70,140,50,0.35)'; g.lineWidth = 1.4; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x - 4, y - 5); g.moveTo(x, y); g.lineTo(x, y - 7); g.moveTo(x + 3, y); g.lineTo(x + 4.5, y - 5); g.stroke();
      }
    }
    // земля загона
    const pad = s * 0.16;
    g.fillStyle = 'rgba(60,110,40,0.25)';
    g.beginPath(); g.roundRect(bx - pad + 3, by - pad + 5, w * s + pad * 2, h * s + pad * 2, s * 0.3); g.fill();
    g.fillStyle = '#6fb552';
    g.beginPath(); g.roundRect(bx - pad, by - pad, w * s + pad * 2, h * s + pad * 2, s * 0.3); g.fill();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      g.fillStyle = (x + y) % 2 ? '#79bf5a' : '#83c963';
      g.beginPath(); g.roundRect(bx + x * s + 1.5, by + y * s + 1.5, s - 3, s - 3, s * 0.18); g.fill();
    }
    // забор
    const fx = bx - pad, fy = by - pad, fw = w * s + pad * 2, fh = h * s + pad * 2;
    g.lineCap = 'round';
    for (const [off, col, lw] of [[0, '#8a5a35', s * 0.11], [0, '#c48a55', s * 0.065]]) {
      g.strokeStyle = col; g.lineWidth = lw;
      g.beginPath(); g.roundRect(fx + off, fy + off, fw, fh, s * 0.3); g.stroke();
    }
    const post = (x, y) => {
      const r = s * 0.11;
      g.fillStyle = '#7a4c2c'; g.beginPath(); g.roundRect(x - r, y - r + 2, r * 2, r * 2, r * 0.5); g.fill();
      g.fillStyle = '#d39a62'; g.beginPath(); g.roundRect(x - r, y - r, r * 2, r * 2, r * 0.5); g.fill();
      g.fillStyle = '#e8b886'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.3, 0, TAU); g.fill();
    };
    for (let x = 0; x <= w; x++) { post(bx + x * s, fy); post(bx + x * s, fy + fh); }
    for (let y = 1; y < h; y++) { post(fx, by + y * s); post(fx + fw, by + y * s); }
    // стога
    const hs = sprite('hay', this.spriteSize);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!hay[y * w + x]) continue;
      g.drawImage(hs.canvas, bx + (x + 0.5) * s - hs.ox / dpr, by + (y + 0.5) * s - hs.oy / dpr, hs.canvas.width / dpr, hs.canvas.height / dpr);
    }
    return c;
  }

  // ---------- ввод ----------
  onPointer(e) {
    e.preventDefault();
    if (this.finished || this.locked) return;
    const rect = this.canvas.getBoundingClientRect();
    const px = e.clientX - rect.left, py = e.clientY - rect.top;
    const fx = (px - this.bx) / this.s, fy = (py - this.by) / this.s;
    let x = Math.floor(fx), y = Math.floor(fy);
    const { w, h } = this.level;
    // небольшой допуск у самого края поля
    if (x === -1 && fx > -0.25) x = 0;
    if (y === -1 && fy > -0.25) y = 0;
    if (x === w && fx < w + 0.25) x = w - 1;
    if (y === h && fy < h + 0.25) y = h - 1;
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const id = this.occ[y * w + x];
    if (id < 0) return;
    this.tapAnimal(id);
  }

  tapAnimal(id) {
    const a = this.level.animals[id];
    if (a.gone || a.busy) return;
    if (this.removeMode) { this.removeAnimal(a); return; }
    if (this.hint && this.hint.id === id) this.hint = null;
    if (a.sleep) {
      a.sleep = false;
      a.anim = { kind: 'wake', t: 0 };
      sfx.wake();
      this.floater(a.cx, a.cy - 0.6, '!', '#ffffff');
      return;
    }
    const res = probePath(this.level, this.occ, id);
    const t = TYPES[a.type];
    if (res.free) {
      a.gone = true;
      a.busy = true;
      for (let k = 0; k < this.occ.length; k++) if (this.occ[k] === id) this.occ[k] = -1;
      a.anim = { kind: 'exit', t: 0, sx: a.cx, sy: a.cy, dist: res.steps + t.len + 1.6, fadeFrom: res.steps + t.len - 0.2 };
      voiceOf(a.type)();
      const now = performance.now();
      this.combo = now - this.lastExit < 1400 ? this.combo + 1 : 1;
      this.lastExit = now;
      if (this.combo >= 3) {
        this.comboCoins += 1;
        sfx.combo(this.combo);
        this.floater(a.cx, a.cy - 0.5, `Комбо ×${this.combo}`, '#ffe066', 1.1);
      }
      this.dust(a.cx, a.cy, 5);
      this.emitState();
    } else {
      a.busy = true;
      a.anim = { kind: 'bump', t: 0, sx: a.cx, sy: a.cy, dist: res.steps + 0.3, blocker: res.blocker, hit: false };
      this.hearts = Math.max(0, this.hearts - 1);
      this.mistakes++;
      this.combo = 0;
      if (this.hearts === 0) { this.locked = true; this.pendingLose = true; }
      this.emitState();
    }
  }

  removeAnimal(a) {
    // сначала оплата: если не хватило — просто выходим из режима
    if (!this.hooks.onRemoveRequest()) { this.removeMode = false; return; }
    a.gone = true;
    a.busy = true;
    for (let k = 0; k < this.occ.length; k++) if (this.occ[k] === a.id) this.occ[k] = -1;
    a.anim = { kind: 'poof', t: 0 };
    sfx.poof();
    this.dust(a.cx, a.cy, 14, '#ffffff');
    this.removeMode = false;
    this.emitState();
  }

  // ---------- бустеры ----------
  showHint() {
    const free = [];
    const { animals } = this.level;
    animals.forEach((a, i) => {
      if (a.gone) return;
      if (probePath(this.level, this.occ, i).free) free.push(i);
    });
    if (!free.length) return false;
    // выбираем того, кто освобождает больше других
    const blockedBy = new Map();
    animals.forEach((a, i) => {
      if (a.gone) return;
      const r = probePath(this.level, this.occ, i);
      if (!r.free && r.blocker.kind === 'animal') blockedBy.set(r.blocker.id, (blockedBy.get(r.blocker.id) || 0) + 1);
    });
    free.sort((p, q) => (blockedBy.get(q) || 0) - (blockedBy.get(p) || 0));
    this.hint = { id: free[0], t: 0 };
    sfx.hint();
    return true;
  }

  shuffle() {
    const res = reshuffleDirections(this.level);
    if (!res) return false;
    res.forEach((v, i) => {
      const a = this.level.animals[i];
      a.x = v.x; a.y = v.y;
      const from = a.rot;
      let to = v.dir * Math.PI / 2;
      while (to - from > Math.PI) to -= TAU;
      while (to - from < -Math.PI) to += TAU;
      if (Math.abs(to - from) < 0.01 && TYPES[a.type].len === 1) to += TAU; // всё равно крутнётся
      a.dir = v.dir;
      a.lift = 0;
      a.anim = { kind: 'spin', t: 0, from, to };
      a.busy = true;
    });
    this.occ = buildOcc(this.level.w, this.level.h, this.level.animals);
    this.hint = null;
    sfx.shuffle();
    return true;
  }

  setRemoveMode(v) { this.removeMode = v; }

  // бустеры нельзя применять, пока кто-то врезается или поле закрыто
  canUseBooster() {
    if (this.locked || this.finished) return false;
    return !this.level.animals.some(a => !a.gone && a.anim && (a.anim.kind === 'bump' || a.anim.kind === 'spin'));
  }

  continueWithHeart() {
    this.hearts = 1;
    this.locked = false;
    this.pendingLose = false;
    this.emitState();
  }

  // ---------- эффекты ----------
  dust(cx, cy, n, color = 'rgba(255,255,255,0.85)') {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = 0.6 + Math.random() * 1.6;
      this.particles.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 0.4 + Math.random() * 0.35, r: 0.06 + Math.random() * 0.08, color });
    }
  }

  floater(cx, cy, text, color, scale = 1) {
    this.floaters.push({ x: cx, y: cy, text, color, life: 0, max: 1.1, scale });
  }

  // ---------- цикл ----------
  loop(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    this.update(dt);
    this.draw();
    this.raf = requestAnimationFrame(this.loop);
  }

  update(dt) {
    const { animals } = this.level;
    let exiting = 0;
    for (const a of animals) {
      a.appear = Math.min(1, a.appear + dt * 3.2);
      const an = a.anim;
      if (!an) continue;
      an.t += dt;
      const t = TYPES[a.type];
      if (an.kind === 'exit') {
        exiting++;
        const sp = t.speed;
        const d = Math.min(an.dist, sp * an.t * an.t / (an.t + 0.12));
        a.cx = an.sx + DX[a.dir] * d;
        a.cy = an.sy + DY[a.dir] * d;
        a.alpha = clamp(1 - (d - an.fadeFrom) / 1.2, 0, 1);
        a.lift = t.jumpsHay ? this.hopOverHay(a) : 0;
        if (Math.floor(d * 2) !== an.stepTick) { an.stepTick = Math.floor(d * 2); if (Math.random() < 0.5) this.particles.push({ x: a.cx - DX[a.dir] * 0.3, y: a.cy - DY[a.dir] * 0.3, vx: 0, vy: 0, life: 0, max: 0.35, r: 0.07, color: 'rgba(255,255,255,0.6)' }); }
        if (d >= an.dist) { a.anim = null; a.done = true; }
      } else if (an.kind === 'bump') {
        const sp = t.speed * 0.9;
        const tOut = Math.max(0.09, an.dist / sp);
        let d;
        if (an.t < tOut) d = an.dist * (an.t / tOut);
        else {
          if (!an.hit) {
            an.hit = true;
            sfx.bump();
            if (this.opts.vibro && navigator.vibrate) navigator.vibrate(50);
            const b = an.blocker;
            if (b.kind === 'animal') {
              const ba = animals[b.id];
              if (!ba.anim) ba.anim = { kind: 'shake', t: 0 };
            }
            this.floater(b.x + 0.5, b.y + 0.2, '✕', '#ff5a4e', 1.2);
            this.dust(a.cx + DX[a.dir] * 0.45, a.cy + DY[a.dir] * 0.45, 6, 'rgba(255,240,200,0.9)');
            this.hooks.onMistake();
          }
          const back = (an.t - tOut) / 0.22;
          d = an.dist * (1 - easeOutBack(clamp(back, 0, 1)));
          if (back >= 1) {
            d = 0; a.anim = null; a.busy = false;
            if (this.pendingLose && !this.finished) { this.pendingLose = false; this.hooks.onLose(); }
          }
        }
        a.cx = an.sx + DX[a.dir] * d;
        a.cy = an.sy + DY[a.dir] * d;
      } else if (an.kind === 'shake') {
        if (an.t > 0.35) a.anim = null;
      } else if (an.kind === 'wake') {
        a.lift = Math.sin(clamp(an.t / 0.3, 0, 1) * Math.PI) * 0.25;
        if (an.t > 0.3) { a.anim = null; a.lift = 0; }
      } else if (an.kind === 'poof') {
        a.scale = Math.max(0, 1 - an.t / 0.3);
        a.rot += dt * 12;
        if (an.t > 0.3) { a.anim = null; a.done = true; }
      } else if (an.kind === 'spin') {
        const k = clamp(an.t / 0.45, 0, 1);
        a.rot = an.from + (an.to - an.from) * (1 - Math.pow(1 - k, 3));
        if (k >= 1) {
          a.rot = a.dir * Math.PI / 2; a.anim = null; a.busy = false;
          const c = centerOf(a); a.cx = c.x; a.cy = c.y;
        }
      }
    }
    for (const p of this.particles) { p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9; }
    this.particles = this.particles.filter(p => p.life < p.max);
    for (const f of this.floaters) { f.life += dt; f.y -= dt * 0.8; }
    this.floaters = this.floaters.filter(f => f.life < f.max);
    if (this.hint) { this.hint.t += dt; if (this.hint.t > 4 || animals[this.hint.id].gone) this.hint = null; }

    if (!this.finished && animals.every(a => a.gone) && exiting === 0 && animals.every(a => !a.anim)) {
      this.finished = true;
      this.winTimer = setTimeout(() => { if (!this.destroyed) this.hooks.onWin({ mistakes: this.mistakes, comboCoins: this.comboCoins }); }, 250);
    }
  }

  hopOverHay(a) {
    const { w, h, hay } = this.level;
    let lift = 0;
    const hx = a.cx - 0.5, hy = a.cy - 0.5;
    const rx = Math.round(hx), ry = Math.round(hy);
    for (const [x, y] of [[rx, ry], [rx + DX[a.dir], ry + DY[a.dir]], [rx - DX[a.dir], ry - DY[a.dir]]]) {
      if (x < 0 || y < 0 || x >= w || y >= h || !hay[y * w + x]) continue;
      const d = Math.hypot(hx - x, hy - y);
      if (d < 0.75) lift = Math.max(lift, Math.cos((d / 0.75) * Math.PI / 2) * 0.45);
    }
    return lift;
  }

  draw() {
    const { ctx, dpr, s, bx, by } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.bg, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const animals = this.level.animals.filter(a => !a.done);
    // движущиеся — поверх остальных
    animals.sort((p, q) => (p.anim && p.anim.kind === 'exit' ? 1 : 0) - (q.anim && q.anim.kind === 'exit' ? 1 : 0) || p.cy - q.cy);

    // подсказка: подсветка пути
    if (this.hint) {
      const a = this.level.animals[this.hint.id];
      const pulse = 0.5 + 0.5 * Math.sin(this.hint.t * 7);
      ctx.fillStyle = `rgba(255,236,120,${0.22 + pulse * 0.2})`;
      const t = TYPES[a.type];
      const cxp = bx + a.cx * s, cyp = by + a.cy * s;
      ctx.save();
      ctx.translate(cxp, cyp); ctx.rotate(a.dir * Math.PI / 2);
      const hw = s * 0.5, hh = s * t.len / 2;
      ctx.fillStyle = `rgba(255,236,120,${0.35 + pulse * 0.25})`;
      ctx.beginPath(); ctx.roundRect(-hw + 2, -hh + 2, hw * 2 - 4, hh * 2 - 4, s * 0.22); ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${0.7 + pulse * 0.3})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(-hw - 2 - pulse * 3, -hh - 2 - pulse * 3, hw * 2 + 4 + pulse * 6, hh * 2 + 4 + pulse * 6, s * 0.26); ctx.stroke();
      // стрелка-«уходи сюда» перед головой
      ctx.fillStyle = `rgba(255,255,255,${0.6 + pulse * 0.4})`;
      const ay = -hh - s * 0.18 - pulse * s * 0.12;
      ctx.beginPath(); ctx.moveTo(0, ay - s * 0.16); ctx.lineTo(s * 0.14, ay); ctx.lineTo(-s * 0.14, ay); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = `rgba(255,236,120,${0.22 + pulse * 0.2})`;
      let x = a.x + DX[a.dir], y = a.y + DY[a.dir];
      while (x >= 0 && y >= 0 && x < this.level.w && y < this.level.h) {
        ctx.beginPath(); ctx.roundRect(bx + x * s + 4, by + y * s + 4, s - 8, s - 8, s * 0.2); ctx.fill();
        x += DX[a.dir]; y += DY[a.dir];
      }
    }

    for (const a of animals) {
      const t = TYPES[a.type];
      const sp = sprite(a.type, this.spriteSize, a.sleep ? 'sleep' : '');
      let px = bx + a.cx * s, py = by + a.cy * s;
      let rot = a.rot;
      let scale = a.scale * (0.6 + 0.4 * easeOutBack(a.appear));
      const an = a.anim;
      if (an && an.kind === 'shake') px += Math.sin(an.t * 60) * s * 0.06 * (1 - an.t / 0.35);
      if (an && an.kind === 'exit') {
        const bob = Math.abs(Math.sin(an.t * t.speed * 1.6));
        scale *= 1 + bob * 0.05;
        rot += Math.sin(an.t * t.speed * 1.6) * 0.06;
      } else if (!an && !a.sleep) {
        scale *= 1 + Math.sin(this.time * 2.4 + a.id * 1.7) * 0.018;
      }
      scale *= 1 + a.lift;
      if (this.hint && this.hint.id === a.id) scale *= 1.06 + Math.sin(this.hint.t * 7) * 0.04;
      ctx.save();
      ctx.globalAlpha = a.alpha;
      ctx.translate(px, py - a.lift * s * 0.6);
      ctx.rotate(rot);
      ctx.scale(scale, scale);
      const pivot = (t.len - 1) / 2 * s;
      ctx.drawImage(sp.canvas, -sp.ox / dpr, -sp.oy / dpr - pivot, sp.canvas.width / dpr, sp.canvas.height / dpr);
      ctx.restore();
      if (this.removeMode && !a.gone) {
        ctx.strokeStyle = `rgba(255,255,255,${0.55 + Math.sin(this.time * 6) * 0.3})`;
        ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.arc(px, py, s * (0.42 + (t.len - 1) * 0.45), 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
      }
      if (a.sleep && !a.gone) {
        const k = (this.time * 0.8 + a.id * 0.37) % 1;
        ctx.globalAlpha = Math.sin(k * Math.PI);
        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${Math.round(s * (0.22 + k * 0.12))}px Nunito, system-ui, sans-serif`;
        ctx.fillText('z', px + s * (0.18 + k * 0.15), py - s * (0.25 + k * 0.35));
        ctx.globalAlpha = 1;
      }
    }

    for (const p of this.particles) {
      const k = 1 - p.life / p.max;
      ctx.globalAlpha = k;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(bx + p.x * s, by + p.y * s, p.r * s * (0.6 + 0.6 * (1 - k)), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const f of this.floaters) {
      const k = f.life / f.max;
      ctx.globalAlpha = 1 - k * k;
      ctx.font = `900 ${Math.round(Math.max(14, s * 0.32) * f.scale)}px Nunito, system-ui, sans-serif`;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(40,30,50,0.55)';
      ctx.strokeText(f.text, bx + f.x * s, by + f.y * s);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, bx + f.x * s, by + f.y * s);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
  }
}

function centerOf(a) {
  const len = TYPES[a.type].len;
  return { x: a.x + 0.5 - DX[a.dir] * (len - 1) / 2, y: a.y + 0.5 - DY[a.dir] * (len - 1) / 2 };
}
