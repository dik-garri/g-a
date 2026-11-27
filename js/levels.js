// Генерация уровней и правила движения.
// Направления: 0 — вверх, 1 — вправо, 2 — вниз, 3 — влево.
export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];

export const TYPES = {
  sheep:   { len: 1, speed: 11, taps: 1, name: 'Овечка' },
  cow:     { len: 2, speed: 8,  taps: 1, name: 'Корова' },
  chicken: { len: 1, speed: 19, taps: 1, name: 'Курочка' },
  goat:    { len: 1, speed: 12, taps: 1, name: 'Козочка', jumpsHay: true },
  pig:     { len: 1, speed: 9,  taps: 2, name: 'Хрюша' },
};

// Подсказки при первом появлении новой механики.
export const INTRO = {
  1: { title: 'Выведи всех из загона', text: 'Нажми на животное — оно пойдёт туда, куда смотрит. Сначала выпускай тех, у кого путь свободен.' },
  4: { title: 'Корова', text: 'Корова длинная и занимает две клетки. Она перекрывает сразу несколько дорожек.' },
  6: { title: 'Курочка', text: 'Курочка бегает очень быстро. Правила те же: путь должен быть свободен.' },
  8: { title: 'Стог сена', text: 'Стог никуда не уходит. Через него не пройти — ищи другой порядок.' },
  12: { title: 'Козочка', text: 'Козочка перепрыгивает стога сена. Животных перепрыгнуть она не может.' },
  16: { title: 'Хрюша', text: 'Хрюша спит. Первое нажатие её будит, второе — отправляет в путь.' },
};

export function mulberry32(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function cellsOf(a) {
  const len = TYPES[a.type].len;
  const out = [];
  for (let i = 0; i < len; i++) out.push([a.x - DX[a.dir] * i, a.y - DY[a.dir] * i]);
  return out;
}

export function difficulty(n) {
  const w = Math.min(4 + Math.floor((n - 1) / 3), 9);
  const h = Math.min(w + 1 + Math.floor(n / 12), 12);
  let fill = Math.min(0.52 + n * 0.012, 0.86);
  if (n % 10 === 0) fill = Math.min(fill + 0.06, 0.9);
  return {
    w, h, fill,
    cow: n >= 4 ? Math.min(0.12 + (n - 4) * 0.01, 0.3) : 0,
    chicken: n >= 6 ? 0.12 : 0,
    goat: n >= 12 ? 0.1 : 0,
    pig: n >= 16 ? 0.08 : 0,
    hay: n >= 8 ? Math.min(1 + Math.floor((n - 8) / 4), 7) : 0,
    greed: n <= 3 ? 1 : Math.min(2 + Math.floor(n / 6), 8),
  };
}

// Сетка занятости: индекс животного или -1.
export function buildOcc(w, h, animals) {
  const occ = new Int32Array(w * h).fill(-1);
  animals.forEach((a, i) => {
    if (a.gone) return;
    for (const [x, y] of cellsOf(a)) occ[y * w + x] = i;
  });
  return occ;
}

// Проверка пути: { free, steps, blocker } — steps = сколько клеток можно пройти до препятствия.
export function probePath(level, occ, i) {
  const a = level.animals[i];
  const { w, h, hay } = level;
  const jumps = !!TYPES[a.type].jumpsHay;
  let x = a.x, y = a.y, steps = 0;
  for (;;) {
    x += DX[a.dir]; y += DY[a.dir];
    if (x < 0 || y < 0 || x >= w || y >= h) return { free: true, steps, blocker: null };
    const k = y * w + x;
    if (occ[k] >= 0 && occ[k] !== i) return { free: false, steps, blocker: { kind: 'animal', id: occ[k], x, y } };
    if (hay[k] && !jumps) return { free: false, steps, blocker: { kind: 'hay', x, y } };
    steps++;
  }
}

// Жадная проверка решаемости (удаление животного никогда не мешает другим,
// поэтому жадный алгоритм полный). Возвращает число "волн" или -1.
export function solveWaves(level, removedMask) {
  const animals = level.animals.map((a, i) => ({ ...a, gone: a.gone || (removedMask && removedMask[i]) }));
  const lv = { ...level, animals };
  let left = animals.filter(a => !a.gone).length;
  let waves = 0;
  while (left > 0) {
    const occ = buildOcc(lv.w, lv.h, animals);
    const free = [];
    animals.forEach((a, i) => { if (!a.gone && probePath(lv, occ, i).free) free.push(i); });
    if (!free.length) return -1;
    free.forEach(i => { animals[i].gone = true; });
    left -= free.length;
    waves++;
  }
  return waves;
}

function pickType(p, rng) {
  const r = rng();
  let acc = 0;
  for (const t of ['cow', 'chicken', 'goat', 'pig']) {
    acc += p[t];
    if (r < acc) return t;
  }
  return 'sheep';
}

function shuffled(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Обратное построение: каждое новое животное ставится так, чтобы его путь был
// свободен от уже поставленных (они уходят позже). Решаемость гарантирована.
function tryGenerate(p, rng) {
  const { w, h } = p;
  const occ = new Int32Array(w * h).fill(-1);
  const hay = new Uint8Array(w * h);
  let hayLeft = p.hay, guard = 0;
  while (hayLeft > 0 && guard++ < 200) {
    const x = 1 + Math.floor(rng() * (w - 2));
    const y = 1 + Math.floor(rng() * (h - 2));
    if (hay[y * w + x]) continue;
    hay[y * w + x] = 1; hayLeft--;
  }
  const hayCount = hay.reduce((s, v) => s + v, 0);
  const target = Math.round((w * h - hayCount) * p.fill);
  const animals = [];
  const paths = []; // клетки пути каждого поставленного животного
  const blocked = []; // перекрыт ли путь кем-то из поставленных позже
  let used = 0, fails = 0;
  const empty = (x, y) => x >= 0 && y >= 0 && x < w && y < h && occ[y * w + x] < 0 && !hay[y * w + x];
  // насколько клетка перекрывает пути ещё свободных животных
  const coverScore = (x, y) => {
    let s = 0;
    for (let i = 0; i < paths.length; i++) if (paths[i].has(y * w + x)) s += blocked[i] ? 1 : 4;
    return s;
  };
  while (used < target && fails < 600) {
    let bx = -1, by = -1, bs = -1;
    for (let c = 0; c < p.greed; c++) {
      const x = Math.floor(rng() * w), y = Math.floor(rng() * h);
      if (!empty(x, y)) continue;
      const s = coverScore(x, y) + rng();
      if (s > bs) { bs = s; bx = x; by = y; }
    }
    if (bx < 0) { fails++; continue; }
    const x = bx, y = by;
    let type = pickType(p, rng);
    if (type === 'cow' && used + 2 > target) type = 'sheep';
    const t = TYPES[type];
    let best = null;
    for (const d of shuffled([0, 1, 2, 3], rng)) {
      let ok = true;
      for (let i = 1; i < t.len; i++) {
        if (!empty(x - DX[d] * i, y - DY[d] * i)) { ok = false; break; }
      }
      if (!ok) continue;
      let px = x + DX[d], py = y + DY[d], crossesHay = false;
      const path = new Set();
      while (px >= 0 && py >= 0 && px < w && py < h) {
        const k = py * w + px;
        if (occ[k] >= 0) { ok = false; break; }
        if (hay[k]) { if (t.jumpsHay) crossesHay = true; else { ok = false; break; } }
        path.add(k);
        px += DX[d]; py += DY[d];
      }
      if (!ok) continue;
      // Козочка интереснее, когда ей действительно есть что перепрыгнуть.
      const val = path.size + (crossesHay ? 3 : 0) + rng() * 2.5;
      if (!best || val > best.val) best = { d, path, val };
    }
    if (!best) { fails++; continue; }
    const a = { type, x, y, dir: best.d };
    const id = animals.length;
    animals.push(a);
    for (const [cx, cy] of cellsOf(a)) {
      occ[cy * w + cx] = id;
      for (let i = 0; i < paths.length; i++) if (paths[i].has(cy * w + cx)) blocked[i] = true;
    }
    paths.push(best.path);
    blocked.push(false);
    used += t.len;
  }
  return { w, h, hay, animals };
}

function scoreLevel(lv) {
  const waves = solveWaves(lv);
  if (waves < 0) return -Infinity;
  const occ = buildOcc(lv.w, lv.h, lv.animals);
  let free = 0;
  lv.animals.forEach((a, i) => { if (probePath(lv, occ, i).free) free++; });
  const cells = lv.animals.reduce((s, a) => s + TYPES[a.type].len, 0);
  return cells * 1.2 + waves * 3 - (free / Math.max(1, lv.animals.length)) * 12;
}

function firstLevel() {
  const w = 3, h = 5;
  const animals = [
    { type: 'sheep', x: 1, y: 1, dir: 0 },
    { type: 'sheep', x: 1, y: 2, dir: 0 },
    { type: 'sheep', x: 1, y: 3, dir: 0 },
    { type: 'sheep', x: 0, y: 2, dir: 1 },
    { type: 'sheep', x: 2, y: 3, dir: 3 },
  ];
  return { w, h, hay: new Uint8Array(w * h), animals };
}

const cache = new Map();
export function generateLevel(n) {
  if (cache.has(n)) return clone(cache.get(n));
  let best;
  if (n === 1) best = firstLevel();
  else {
    const p = difficulty(n);
    const rng = mulberry32(n * 7919 + 1337);
    let bestScore = -Infinity;
    for (let i = 0; i < 10; i++) {
      const lv = tryGenerate(p, rng);
      const s = scoreLevel(lv);
      if (s > bestScore) { bestScore = s; best = lv; }
    }
  }
  best.number = n;
  cache.set(n, best);
  return clone(best);
}

function clone(lv) {
  return { ...lv, hay: lv.hay.slice(), animals: lv.animals.map(a => ({ ...a })) };
}

// Бустер «Перемешать»: новые направления для оставшихся животных с гарантией решаемости.
// Прямой жадный проход: выбираем животное, которому можно дать свободное направление,
// «убираем» его и повторяем. Полученный порядок — гарантированное решение.
export function reshuffleDirections(level, rng = Math.random) {
  const { w, h, hay } = level;
  const alive = level.animals.map((a, i) => i).filter(i => !level.animals[i].gone);
  let fallback = null;
  for (let attempt = 0; attempt < 60; attempt++) {
    const occ = buildOcc(w, h, level.animals);
    const left = new Set(alive);
    const result = new Map();
    let stuck = false;
    while (left.size) {
      const cands = [];
      for (const i of left) {
        const a = level.animals[i];
        const t = TYPES[a.type];
        const cells = cellsOf(a);
        const opts = t.len === 1 ? [0, 1, 2, 3] : [a.dir, (a.dir + 2) % 4];
        for (const d of opts) {
          let hx = a.x, hy = a.y;
          if (t.len > 1 && d !== a.dir) [hx, hy] = cells[cells.length - 1];
          let px = hx + DX[d], py = hy + DY[d], ok = true;
          while (px >= 0 && py >= 0 && px < w && py < h) {
            const k = py * w + px;
            if ((occ[k] >= 0 && occ[k] !== i) || (hay[k] && !t.jumpsHay)) { ok = false; break; }
            px += DX[d]; py += DY[d];
          }
          if (ok) cands.push({ i, d, x: hx, y: hy });
        }
      }
      if (!cands.length) { stuck = true; break; }
      const c = cands[Math.floor(rng() * cands.length)];
      result.set(c.i, { dir: c.d, x: c.x, y: c.y });
      for (const [cx, cy] of cellsOf(level.animals[c.i])) occ[cy * w + cx] = -1;
      left.delete(c.i);
    }
    if (stuck) continue;
    // игрок платит за бустер — пусть хоть кто-то развернётся
    let changed = 0;
    result.forEach((v, i) => { if (v.dir !== level.animals[i].dir) changed++; });
    if (!changed && alive.length > 1 && attempt < 59) { fallback = result; continue; }
    return result;
  }
  return fallback;
}
