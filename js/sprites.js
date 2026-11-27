// Рисованные животные. Каждый спрайт рисуется «мордой вверх» в единицах клетки
// (клетка = 1), с центром головы в (0,0). Длинные животные тянутся вниз (+y).
import { TYPES } from './levels.js';

const C = {
  ink: '#2b2433',
  wool: '#ffffff',
  woolShade: '#e6dfd3',
  sheepFace: '#3a3036',
  pink: '#f6a5b4',
  pinkDeep: '#e57f95',
  cowSpot: '#2f2a2d',
  horn: '#f3e3bf',
  goat: '#d9c4a2',
  goatDeep: '#b79c74',
  hen: '#fffaf0',
  comb: '#e8473d',
  beak: '#f2a93b',
  hay: '#f0c75e',
  hayDeep: '#c9952f',
};

function ellipse(ctx, x, y, rx, ry, fill, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}

function shadow(ctx, cx, cy, rx, ry) {
  ellipse(ctx, cx, cy + 0.02, rx + 0.04, ry + 0.04, 'rgba(30,60,20,0.2)');
}

function eyes(ctx, y, dx, r = 0.045, closed = false) {
  for (const s of [-1, 1]) {
    if (closed) {
      ctx.beginPath();
      ctx.moveTo(s * dx - r, y);
      ctx.quadraticCurveTo(s * dx, y + r * 0.9, s * dx + r, y);
      ctx.strokeStyle = C.ink; ctx.lineWidth = 0.025; ctx.lineCap = 'round'; ctx.stroke();
    } else {
      ellipse(ctx, s * dx, y, r, r, '#fff');
      ellipse(ctx, s * dx, y - r * 0.25, r * 0.6, r * 0.6, C.ink);
      ellipse(ctx, s * dx - r * 0.2, y - r * 0.5, r * 0.22, r * 0.22, '#fff');
    }
  }
}

function arrowMark(ctx, y, color = 'rgba(70,50,40,0.38)') {
  ctx.beginPath();
  ctx.moveTo(0, y - 0.09);
  ctx.lineTo(0.08, y + 0.02);
  ctx.lineTo(0.035, y + 0.02);
  ctx.lineTo(0.035, y + 0.09);
  ctx.lineTo(-0.035, y + 0.09);
  ctx.lineTo(-0.035, y + 0.02);
  ctx.lineTo(-0.08, y + 0.02);
  ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
}

function drawSheep(ctx) {
  shadow(ctx, 0, 0.06, 0.38, 0.38);
  // ножки-копытца, выглядывающие из шерсти
  for (const [x, y] of [[-0.2, -0.12], [0.2, -0.12], [-0.2, 0.3], [0.2, 0.3]]) ellipse(ctx, x, y, 0.055, 0.06, C.sheepFace);
  const g = ctx.createRadialGradient(-0.1, -0.02, 0.05, 0, 0.08, 0.42);
  g.addColorStop(0, C.wool); g.addColorStop(1, C.woolShade);
  const puffs = [[0, 0.08, 0.27]];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    puffs.push([Math.cos(a) * 0.21, 0.08 + Math.sin(a) * 0.22, 0.13]);
  }
  ctx.fillStyle = g;
  ctx.strokeStyle = '#d4ccbf'; ctx.lineWidth = 0.025;
  for (const [x, y, r] of puffs) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); }
  for (const [x, y, r] of puffs) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  arrowMark(ctx, 0.14);
  // уши
  ellipse(ctx, -0.17, -0.26, 0.09, 0.045, C.sheepFace, -0.5);
  ellipse(ctx, 0.17, -0.26, 0.09, 0.045, C.sheepFace, 0.5);
  ellipse(ctx, -0.17, -0.26, 0.05, 0.022, C.pink, -0.5);
  ellipse(ctx, 0.17, -0.26, 0.05, 0.022, C.pink, 0.5);
  // мордочка
  ellipse(ctx, 0, -0.3, 0.14, 0.16, C.sheepFace);
  for (const [x, y, r] of [[-0.06, -0.18, 0.06], [0.06, -0.18, 0.06], [0, -0.2, 0.065]]) ellipse(ctx, x, y, r, r, C.wool);
  eyes(ctx, -0.33, 0.06, 0.042);
  ellipse(ctx, -0.07, -0.4, 0.03, 0.018, C.pink);
  ellipse(ctx, 0.07, -0.4, 0.03, 0.018, C.pink);
}

function drawCow(ctx) {
  shadow(ctx, 0, 0.55, 0.38, 0.92);
  // тело
  ctx.beginPath();
  ctx.roundRect(-0.36, -0.12, 0.72, 1.5, 0.3);
  const g = ctx.createLinearGradient(-0.36, 0, 0.36, 0);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#ece6dd');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#d8d0c4'; ctx.lineWidth = 0.025; ctx.stroke();
  ctx.save();
  ctx.clip();
  ellipse(ctx, -0.2, 0.28, 0.17, 0.2, C.cowSpot, 0.4);
  ellipse(ctx, 0.24, 0.72, 0.16, 0.22, C.cowSpot, -0.3);
  ellipse(ctx, -0.12, 1.1, 0.14, 0.12, C.cowSpot, 0.2);
  ellipse(ctx, 0.18, 0.08, 0.08, 0.07, C.cowSpot);
  ctx.restore();
  // хвост
  ctx.beginPath(); ctx.moveTo(0, 1.36); ctx.quadraticCurveTo(0.08, 1.45, 0.02, 1.5);
  ctx.strokeStyle = C.cowSpot; ctx.lineWidth = 0.035; ctx.lineCap = 'round'; ctx.stroke();
  ellipse(ctx, 0.02, 1.5, 0.04, 0.05, C.cowSpot);
  arrowMark(ctx, 0.55, 'rgba(60,50,40,0.3)');
  // рога и уши
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 0.12, -0.24);
    ctx.quadraticCurveTo(s * 0.26, -0.26, s * 0.25, -0.38);
    ctx.strokeStyle = C.horn; ctx.lineWidth = 0.05; ctx.lineCap = 'round'; ctx.stroke();
    ellipse(ctx, s * 0.25, -0.16, 0.1, 0.05, '#efe7dc', s * 0.35);
    ellipse(ctx, s * 0.25, -0.16, 0.06, 0.025, C.pink, s * 0.35);
  }
  // голова
  ctx.beginPath(); ctx.roundRect(-0.17, -0.38, 0.34, 0.36, 0.14);
  ctx.fillStyle = '#fbf8f3'; ctx.fill(); ctx.strokeStyle = '#d8d0c4'; ctx.stroke();
  ellipse(ctx, 0.06, -0.22, 0.07, 0.06, C.cowSpot);
  ctx.beginPath(); ctx.roundRect(-0.15, -0.47, 0.3, 0.14, 0.07);
  ctx.fillStyle = C.pink; ctx.fill();
  ellipse(ctx, -0.06, -0.41, 0.025, 0.02, C.pinkDeep);
  ellipse(ctx, 0.06, -0.41, 0.025, 0.02, C.pinkDeep);
  eyes(ctx, -0.28, 0.085, 0.045);
}

function drawChicken(ctx) {
  shadow(ctx, 0, 0.06, 0.28, 0.3);
  // хвостовые перья
  for (const [x, r] of [[-0.08, 0.3], [0, 0], [0.08, -0.3]]) ellipse(ctx, x, 0.3, 0.06, 0.12, '#efe5d1', r);
  const g = ctx.createRadialGradient(-0.06, -0.02, 0.03, 0, 0.05, 0.3);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#efe5d1');
  ellipse(ctx, 0, 0.06, 0.24, 0.27, g);
  ellipse(ctx, -0.2, 0.08, 0.07, 0.15, '#e9ddc4', 0.15);
  ellipse(ctx, 0.2, 0.08, 0.07, 0.15, '#e9ddc4', -0.15);
  arrowMark(ctx, 0.1, 'rgba(110,80,40,0.3)');
  // голова
  ellipse(ctx, 0, -0.2, 0.13, 0.13, C.hen);
  for (const [x, y, r] of [[-0.04, -0.32, 0.04], [0.02, -0.34, 0.045], [0.06, -0.3, 0.035]]) ellipse(ctx, x, y, r, r, C.comb);
  ctx.beginPath(); ctx.moveTo(-0.045, -0.3); ctx.lineTo(0.045, -0.3); ctx.lineTo(0, -0.4); ctx.closePath();
  ctx.fillStyle = C.beak; ctx.fill();
  eyes(ctx, -0.22, 0.07, 0.035);
}

function drawGoat(ctx) {
  shadow(ctx, 0, 0.08, 0.33, 0.38);
  for (const [x, y] of [[-0.18, -0.1], [0.18, -0.1], [-0.18, 0.32], [0.18, 0.32]]) ellipse(ctx, x, y, 0.05, 0.06, '#6d5a45');
  const g = ctx.createRadialGradient(-0.08, 0, 0.05, 0, 0.1, 0.4);
  g.addColorStop(0, '#ead9bd'); g.addColorStop(1, C.goat);
  ctx.beginPath(); ctx.roundRect(-0.27, -0.12, 0.54, 0.56, 0.22);
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = C.goatDeep; ctx.lineWidth = 0.022; ctx.stroke();
  ellipse(ctx, 0, 0.1, 0.07, 0.2, '#c7ad86');
  arrowMark(ctx, 0.16, 'rgba(80,55,30,0.32)');
  // уши в стороны
  ellipse(ctx, -0.2, -0.22, 0.11, 0.04, C.goatDeep, -0.2);
  ellipse(ctx, 0.2, -0.22, 0.11, 0.04, C.goatDeep, 0.2);
  // голова
  ellipse(ctx, 0, -0.26, 0.13, 0.17, '#e3cfae');
  // рога назад
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 0.06, -0.24); ctx.quadraticCurveTo(s * 0.16, -0.12, s * 0.1, -0.04);
    ctx.strokeStyle = '#7a6750'; ctx.lineWidth = 0.045; ctx.lineCap = 'round'; ctx.stroke();
  }
  // бородка
  ctx.beginPath(); ctx.moveTo(-0.04, -0.4); ctx.lineTo(0.04, -0.4); ctx.lineTo(0, -0.5); ctx.closePath();
  ctx.fillStyle = '#f7f0e2'; ctx.fill();
  ellipse(ctx, 0, -0.38, 0.07, 0.04, '#d8a99a');
  eyes(ctx, -0.3, 0.065, 0.04);
}

function drawPig(ctx, sleeping) {
  shadow(ctx, 0, 0.07, 0.36, 0.38);
  for (const [x, y] of [[-0.2, -0.1], [0.2, -0.1], [-0.2, 0.3], [0.2, 0.3]]) ellipse(ctx, x, y, 0.055, 0.06, C.pinkDeep);
  const g = ctx.createRadialGradient(-0.1, -0.02, 0.05, 0, 0.08, 0.4);
  g.addColorStop(0, '#ffc6d0'); g.addColorStop(1, C.pink);
  ellipse(ctx, 0, 0.08, 0.31, 0.34, g);
  // хвостик-крючок
  ctx.beginPath(); ctx.arc(0.02, 0.44, 0.04, Math.PI, Math.PI * 2.6);
  ctx.strokeStyle = C.pinkDeep; ctx.lineWidth = 0.03; ctx.stroke();
  arrowMark(ctx, 0.14, 'rgba(150,60,80,0.35)');
  // уши
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 0.08, -0.3); ctx.lineTo(s * 0.24, -0.34); ctx.lineTo(s * 0.18, -0.18); ctx.closePath();
    ctx.fillStyle = C.pinkDeep; ctx.fill();
  }
  ellipse(ctx, 0, -0.24, 0.18, 0.16, '#ffb8c6');
  ellipse(ctx, 0, -0.37, 0.09, 0.06, C.pinkDeep);
  ellipse(ctx, -0.03, -0.37, 0.018, 0.025, '#9c4058');
  ellipse(ctx, 0.03, -0.37, 0.018, 0.025, '#9c4058');
  eyes(ctx, -0.24, 0.085, 0.038, sleeping);
}

export function drawHay(ctx) {
  shadow(ctx, 0, 0.02, 0.42, 0.4);
  ctx.beginPath(); ctx.roundRect(-0.4, -0.4, 0.8, 0.8, 0.14);
  const g = ctx.createLinearGradient(0, -0.4, 0, 0.4);
  g.addColorStop(0, '#f7da7d'); g.addColorStop(1, C.hay);
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = C.hayDeep; ctx.lineWidth = 0.03; ctx.stroke();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = 'rgba(170,120,30,0.45)'; ctx.lineWidth = 0.018;
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath(); ctx.moveTo(-0.4, i * 0.075); ctx.lineTo(0.4, i * 0.075 + 0.04); ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#a2552f';
  ctx.fillRect(-0.2, -0.4, 0.05, 0.8);
  ctx.fillRect(0.15, -0.4, 0.05, 0.8);
}


function drawDuck(ctx) {
  shadow(ctx, 0, 0.06, 0.3, 0.34);
  // лапки
  for (const s of [-1, 1]) ellipse(ctx, s * 0.12, 0.34, 0.07, 0.05, '#f28c28');
  // хвостик
  ctx.beginPath(); ctx.moveTo(-0.1, 0.32); ctx.lineTo(0.1, 0.32); ctx.lineTo(0, 0.46); ctx.closePath();
  ctx.fillStyle = '#ffe9a8'; ctx.fill();
  const g = ctx.createRadialGradient(-0.06, 0, 0.04, 0, 0.08, 0.34);
  g.addColorStop(0, '#fff7cf'); g.addColorStop(1, '#ffdf6e');
  ellipse(ctx, 0, 0.1, 0.26, 0.29, g);
  ctx.strokeStyle = '#e9bf3c'; ctx.lineWidth = 0.022; ctx.stroke();
  // крылышки
  ellipse(ctx, -0.21, 0.12, 0.07, 0.16, '#ffd24a', 0.18);
  ellipse(ctx, 0.21, 0.12, 0.07, 0.16, '#ffd24a', -0.18);
  arrowMark(ctx, 0.14, 'rgba(150,100,20,0.35)');
  // голова и широкий клюв
  ellipse(ctx, 0, -0.2, 0.15, 0.15, '#ffe680');
  ctx.beginPath(); ctx.roundRect(-0.09, -0.43, 0.18, 0.14, 0.06);
  ctx.fillStyle = '#ff9a2e'; ctx.fill();
  ellipse(ctx, 0, -0.33, 0.07, 0.02, '#e07812');
  eyes(ctx, -0.22, 0.075, 0.038);
  // хохолок
  ellipse(ctx, 0, -0.08, 0.03, 0.05, '#ffd24a');
}

function drawWolf(ctx) {
  shadow(ctx, 0, 0.1, 0.32, 0.44);
  for (const [x, y] of [[-0.19, -0.08], [0.19, -0.08], [-0.19, 0.32], [0.19, 0.32]]) ellipse(ctx, x, y, 0.06, 0.07, '#4b4f5c');
  // пушистый хвост
  ellipse(ctx, 0, 0.5, 0.1, 0.17, '#6e7484');
  ellipse(ctx, 0, 0.6, 0.06, 0.07, '#e9edf2');
  const g = ctx.createRadialGradient(-0.08, 0, 0.05, 0, 0.1, 0.42);
  g.addColorStop(0, '#a7adba'); g.addColorStop(1, '#7c8292');
  ctx.beginPath(); ctx.roundRect(-0.26, -0.14, 0.52, 0.62, 0.24);
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#5b6070'; ctx.lineWidth = 0.022; ctx.stroke();
  ellipse(ctx, 0, 0.16, 0.08, 0.22, '#9399a8');
  // уши торчком
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 0.06, -0.3); ctx.lineTo(s * 0.2, -0.42); ctx.lineTo(s * 0.2, -0.2); ctx.closePath();
    ctx.fillStyle = '#5f6474'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(s * 0.1, -0.3); ctx.lineTo(s * 0.18, -0.37); ctx.lineTo(s * 0.18, -0.25); ctx.closePath();
    ctx.fillStyle = '#d99aa6'; ctx.fill();
  }
  ellipse(ctx, 0, -0.24, 0.17, 0.15, '#9aa0ae');
  // вытянутая морда
  ctx.beginPath(); ctx.moveTo(-0.08, -0.3); ctx.quadraticCurveTo(0, -0.56, 0.08, -0.3); ctx.closePath();
  ctx.fillStyle = '#d8dce3'; ctx.fill();
  ellipse(ctx, 0, -0.47, 0.035, 0.028, C.ink);
  eyes(ctx, -0.26, 0.075, 0.036);
  // хмурые брови
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 0.03, -0.31); ctx.lineTo(s * 0.12, -0.33);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 0.025; ctx.lineCap = 'round'; ctx.stroke();
  }
}

const DRAW = { sheep: drawSheep, cow: drawCow, chicken: drawChicken, goat: drawGoat, pig: drawPig, duck: drawDuck, wolf: drawWolf };

const cache = new Map();
// Возвращает { canvas, ox, oy } — canvas и смещение точки (0,0) внутри него в пикселях.
export function sprite(type, size, variant = '') {
  const key = `${type}|${variant}|${size}`;
  let s = cache.get(key);
  if (s) return s;
  const len = TYPES[type] ? TYPES[type].len : 1;
  const pad = 0.12;
  const cw = Math.ceil(size * (1 + pad * 2));
  const ch = Math.ceil(size * (len + pad * 2));
  const canvas = document.createElement('canvas');
  canvas.width = cw; canvas.height = ch;
  const ctx = canvas.getContext('2d');
  const ox = size * (0.5 + pad), oy = size * (0.5 + pad);
  ctx.translate(ox, oy);
  ctx.scale(size, size);
  if (type === 'hay') drawHay(ctx);
  else DRAW[type](ctx, variant === 'sleep');
  s = { canvas, ox, oy };
  cache.set(key, s);
  return s;
}

export function clearSpriteCache() { cache.clear(); }
