// Генерация уровней и правила движения.
// Направления: 0 — вверх, 1 — вправо, 2 — вниз, 3 — влево.
export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];

export const TYPES = {
  sheep:   { len: 1, speed: 11, taps: 1, name: 'Овечка' },
  cow:     { len: 2, speed: 8,  taps: 1, name: 'Корова' },
  chicken: { len: 1, speed: 19, taps: 1, name: 'Курочка' },
  goat:    { len: 1, speed: 12, taps: 1, name: 'Козочка', jumpsHay: true },
  pig:     { len: 1, speed: 9,  taps: 2, name: 'Хрюша', mudProof: true },
  duck:    { len: 1, speed: 10, taps: 1, name: 'Уточка', turns: true },
};

// Подсказки при первом появлении новой механики (ключ — механика).
export const INTRO = {
  sheep: { art: 'sheep', title: 'Выведи всех из загона', text: 'Нажми на животное — оно пойдёт туда, куда смотрит. Если впереди кто-то стоит, оно дойдёт до него и остановится. Лишние ходы отнимают звёзды.' },
  slide: { art: 'sheep', title: 'Новое правило', text: 'Теперь животное, которому кто-то мешает, не теряет сердечко, а проходит вперёд до соседа и останавливается там. Каждый такой лишний ход отнимает звезду. Застрял — жми «Отменить».' },
  cow: { art: 'cow', title: 'Корова', text: 'Корова длинная и занимает две клетки. Она перекрывает сразу несколько дорожек.' },
  chicken: { art: 'chicken', title: 'Курочка', text: 'Курочка бегает очень быстро. Правила те же: путь должен быть свободен.' },
  hay: { art: 'hay', title: 'Стог сена', text: 'Стог никуда не уходит. Через него не пройти — ищи другой порядок.' },
  duck: { art: 'duck', title: 'Уточка', text: 'Если дорожка закрыта, уточка никуда не идёт, а поворачивается направо. Так её можно развернуть туда, где свободно, но каждый поворот — лишний ход.' },
  goat: { art: 'goat', title: 'Козочка', text: 'Козочка перепрыгивает стога сена. Животных перепрыгнуть она не может.' },
  pig: { art: 'pig', title: 'Хрюша', text: 'Хрюша спит. Первое нажатие её будит, второе — отправляет в путь.' },
  wolf: { art: 'wolf', title: 'Волк!', text: 'Волк бегает по тропинке туда-сюда. Выпускай животных, когда его нет на пути: если врезаться в волка, животное испугается, убежит назад, а ты потеряешь сердечко.' },
  daily: { art: 'duck', title: 'Испытание дня', text: 'Одно поле на весь день, сложнее обычного. Пройди его, сделав не больше трёх лишних ходов. Попыток сколько угодно, а за каждый день подряд награда растёт.' },
  mud: { art: 'mud', title: 'Лужа', text: 'Кто наступит в лужу, тот застрянет — нажми на него ещё раз, чтобы шёл дальше. Это не ошибка. А хрюше грязь нипочём!' },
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
  let wolves = 0;
  if (n >= 18) wolves = n >= 34 && n % 3 === 0 ? 2 : (n < 30 && n % 4 === 1 ? 0 : 1);
  return {
    w, h, fill,
    cow: n >= 4 ? Math.min(0.12 + (n - 4) * 0.01, 0.3) : 0,
    chicken: n >= 6 ? 0.12 : 0,
    duck: n >= 10 ? 0.07 : 0,
    goat: n >= 12 ? 0.1 : 0,
    pig: n >= 16 ? 0.08 : 0,
    hay: n >= 8 ? Math.min(1 + Math.floor((n - 8) / 4), 7) : 0,
    mud: n >= 24 ? Math.min(1 + Math.floor((n - 24) / 5), 5) : 0,
    wolves,
    wolfSpeed: Math.min(1.5 + Math.max(0, n - 18) * 0.03, 2.8),
    greed: n <= 3 ? 1 : Math.min(2 + Math.floor(n / 6), 10),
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
// Лужа останавливает животное в себе (blocker.kind === 'mud', steps включает клетку лужи),
// если не передан passMud. dir можно подменить (для уточки).
export function probePath(level, occ, i, passMud = false, dir = null) {
  const a = level.animals[i];
  const { w, h, hay, mud } = level;
  const t = TYPES[a.type];
  const jumps = !!t.jumpsHay;
  const stopsInMud = !passMud && !t.mudProof && mud;
  const d = dir === null ? a.dir : dir;
  let x = a.x, y = a.y, steps = 0;
  if (dir !== null && dir !== a.dir && t.len > 1) return { free: false, steps: 0, blocker: null };
  for (;;) {
    x += DX[d]; y += DY[d];
    if (x < 0 || y < 0 || x >= w || y >= h) return { free: true, steps, blocker: null };
    const k = y * w + x;
    if (occ[k] >= 0 && occ[k] !== i) return { free: false, steps, blocker: { kind: 'animal', id: occ[k], x, y } };
    if (hay[k] && !jumps) return { free: false, steps, blocker: { kind: 'hay', x, y } };
    steps++;
    if (stopsInMud && mud[k]) return { free: false, steps, blocker: { kind: 'mud', x, y } };
  }
}

// Жадная проверка решаемости (удаление животного никогда не мешает другим,
// поэтому жадный алгоритм полный). Возвращает число "волн" или -1.
// Может ли животное уйти прямо сейчас (лужи не мешают — это лишь лишний тап;
// уточку можно развернуть в любую свободную сторону).
export function canLeave(level, occ, i) {
  const a = level.animals[i];
  if (probePath(level, occ, i, true).free) return true;
  if (TYPES[a.type].turns) return [0, 1, 2, 3].some(d => probePath(level, occ, i, true, d).free);
  return false;
}

export function solveWaves(level, removedMask) {
  const animals = level.animals.map((a, i) => ({ ...a, gone: a.gone || (removedMask && removedMask[i]) }));
  const lv = { ...level, animals };
  let left = animals.filter(a => !a.gone).length;
  let waves = 0;
  while (left > 0) {
    const occ = buildOcc(lv.w, lv.h, animals);
    const free = [];
    animals.forEach((a, i) => { if (!a.gone && canLeave(lv, occ, i)) free.push(i); });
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
  for (const t of ['cow', 'chicken', 'duck', 'goat', 'pig']) {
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
  const mud = new Uint8Array(w * h);
  const lane = new Uint8Array(w * h);
  // тропинки волков: первая — строка, вторая — столбец
  const wolves = [];
  for (let i = 0; i < p.wolves; i++) {
    const axis = i === 0 ? 'row' : 'col';
    const len = axis === 'row' ? w : h;
    const idx = 1 + Math.floor(rng() * ((axis === 'row' ? h : w) - 2));
    for (let c = 0; c < len; c++) lane[axis === 'row' ? idx * w + c : c * w + idx] = 1;
    wolves.push({ axis, idx, start: Math.floor(rng() * len), dir: rng() < 0.5 ? 1 : -1, speed: p.wolfSpeed * (0.9 + rng() * 0.2) });
  }
  const interior = () => [1 + Math.floor(rng() * (w - 2)), 1 + Math.floor(rng() * (h - 2))];
  let left = p.hay, guard = 0;
  while (left > 0 && guard++ < 200) {
    const [x, y] = interior(), k = y * w + x;
    if (hay[k] || lane[k]) continue;
    hay[k] = 1; left--;
  }
  left = p.mud || 0; guard = 0;
  while (left > 0 && guard++ < 200) {
    const [x, y] = interior(), k = y * w + x;
    if (hay[k] || lane[k] || mud[k]) continue;
    mud[k] = 1; left--;
  }
  const freeCells = w * h - hay.reduce((s, v) => s + v, 0) - lane.reduce((s, v) => s + v, 0) - mud.reduce((s, v) => s + v, 0);
  const target = Math.round(freeCells * p.fill);
  const animals = [];
  const paths = []; // клетки пути каждого поставленного животного
  const blocked = []; // перекрыт ли путь кем-то из поставленных позже
  let used = 0, fails = 0;
  const empty = (x, y) => x >= 0 && y >= 0 && x < w && y < h && occ[y * w + x] < 0 && !hay[y * w + x] && !lane[y * w + x] && !mud[y * w + x];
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
      let px = x + DX[d], py = y + DY[d], crossesHay = false, muds = 0, crossesLane = false;
      const path = new Set();
      while (px >= 0 && py >= 0 && px < w && py < h) {
        const k = py * w + px;
        if (occ[k] >= 0) { ok = false; break; }
        if (hay[k]) { if (t.jumpsHay) crossesHay = true; else { ok = false; break; } }
        if (mud[k] && !t.mudProof) muds++;
        if (lane[k]) crossesLane = true;
        path.add(k);
        px += DX[d]; py += DY[d];
      }
      if (!ok) continue;
      // Козочка интереснее, когда ей действительно есть что перепрыгнуть; лужи и волки — тоже.
      const val = path.size + (crossesHay ? 3 : 0) + Math.min(muds, 1) * 2 + (crossesLane ? 1 : 0) + rng() * 2.5;
      if (!best || val > best.val) best = { d, path, val, muds };
    }
    if (!best) { fails++; continue; }
    const a = { type, x, y, dir: best.d, muds: best.muds };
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
  return { w, h, hay, mud, wolves, animals };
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
  return { w, h, hay: new Uint8Array(w * h), mud: new Uint8Array(w * h), wolves: [], animals };
}

// Сколько вариантов хода в среднем у игрока: выводим животных по одному и считаем,
// скольким сейчас можно уйти (уточка, смотрящая в стену, считается вариантом только если других нет).
// -1 — уровень не решается.
export function branching(lv) {
  const { w, h, animals } = lv;
  const occ = buildOcc(w, h, animals.map(a => ({ ...a, gone: false })));
  const gone = new Uint8Array(animals.length);
  let left = animals.length, total = 0, steps = 0, start = -1;
  while (left) {
    let strict = 0, pick = -1, flex = -1;
    for (let i = 0; i < animals.length; i++) {
      if (gone[i]) continue;
      if (probePath(lv, occ, i, true).free) { strict++; if (pick < 0) pick = i; }
      else if (flex < 0 && TYPES[animals[i].type].turns && canLeave(lv, occ, i)) flex = i;
    }
    if (pick < 0) pick = flex;
    if (pick < 0) return -1;
    total += Math.max(strict, 1); steps++;
    if (start < 0) start = strict;
    gone[pick] = 1; left--;
    for (let k = 0; k < occ.length; k++) if (occ[k] === pick) occ[k] = -1;
  }
  // начальная развилка заметнее всего — учитываем её отдельно
  return total / steps + start * 0.25;
}

// Усложнение: разворачиваем животных так, чтобы они сильнее перекрывали друг друга,
// пока уровень остаётся решаемым и вариантов хода не меньше floor.
function tighten(lv, rng, passes, floor) {
  let best = branching(lv);
  if (best < 0) return lv;
  for (let pass = 0; pass < passes && best > floor; pass++) {
    let improved = false;
    for (const i of shuffled(lv.animals.map((_, k) => k), rng)) {
      const a = lv.animals[i];
      const t = TYPES[a.type];
      const old = { x: a.x, y: a.y, dir: a.dir };
      const opts = t.len === 1
        ? [0, 1, 2, 3].filter(d => d !== a.dir).map(d => ({ x: a.x, y: a.y, dir: d }))
        : [{ x: a.x - DX[a.dir] * (t.len - 1), y: a.y - DY[a.dir] * (t.len - 1), dir: (a.dir + 2) % 4 }];
      let bestOpt = null;
      for (const o of shuffled(opts, rng)) {
        Object.assign(a, o);
        const sc = branching(lv);
        if (sc >= 0 && sc < best - 1e-9 && (!bestOpt || sc < bestOpt.sc)) bestOpt = { ...o, sc };
      }
      if (bestOpt) { Object.assign(a, { x: bestOpt.x, y: bestOpt.y, dir: bestOpt.dir }); best = bestOpt.sc; improved = true; }
      else Object.assign(a, old);
      if (best <= floor) break;
    }
    if (!improved) break;
  }
  return lv;
}

// Насколько сильно сжимать уровень: до 12-го — как есть, дальше всё теснее.
function tightness(n) {
  if (n < 12) return null;
  if (n < 20) return { passes: 2, floor: 9.5 - (n - 12) * 0.25 };
  return { passes: 6, floor: Math.max(3.2, 5.6 - (n - 20) * 0.12) };
}

function bestOf(p, rng, tries = 10) {
  let best, bestScore = -Infinity;
  for (let i = 0; i < tries; i++) {
    const lv = tryGenerate(p, rng);
    const s = scoreLevel(lv);
    if (s > bestScore) { bestScore = s; best = lv; }
  }
  return best;
}

// Минимум ходов: по тапу на каждого (хрюше — два) плюс по тапу на каждую лужу на пути.
function finish(lv, number) {
  lv.number = number;
  const { w, h, mud } = lv;
  for (const a of lv.animals) {
    a.muds = 0;
    if (TYPES[a.type].mudProof) continue;
    let x = a.x + DX[a.dir], y = a.y + DY[a.dir];
    while (x >= 0 && y >= 0 && x < w && y < h) { if (mud[y * w + x]) a.muds++; x += DX[a.dir]; y += DY[a.dir]; }
  }
  lv.par = lv.animals.reduce((s, a) => s + TYPES[a.type].taps + (a.muds || 0), 0);
  return lv;
}

const cache = new Map();
export function generateLevel(n) {
  if (cache.has(n)) return clone(cache.get(n));
  const rng = mulberry32(n * 7919 + 1337);
  const best = n === 1 ? firstLevel() : bestOf(difficulty(n), rng);
  const tt = tightness(n);
  if (tt) tighten(best, rng, tt.passes, tt.floor);
  finish(best, n);
  cache.set(n, best);
  return clone(best);
}

// Испытание дня: одно поле на всех в этот день, сложнее обычного и обязательно с волком и лужами.
export function generateDaily(dateKey, n) {
  const key = `daily-${dateKey}`;
  if (cache.has(key)) return clone(cache.get(key));
  let seed = 2166136261;
  for (const ch of dateKey) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  const p = difficulty(n);
  p.wolves = Math.max(1, p.wolves);
  p.wolfSpeed = Math.max(p.wolfSpeed, 2);
  p.mud = Math.max(2, p.mud);
  p.duck = Math.max(0.08, p.duck);
  p.goat = Math.max(0.08, p.goat);
  p.pig = Math.max(0.06, p.pig);
  p.hay = Math.max(3, p.hay);
  p.fill = Math.min(0.9, p.fill + 0.03);
  const rng = mulberry32(seed >>> 0);
  const best = bestOf(p, rng);
  tighten(best, rng, 6, 3.4);
  finish(best, n);
  best.seed = (seed >>> 0) % 100000;
  cache.set(key, best);
  return clone(best);
}

function clone(lv) {
  return { ...lv, hay: lv.hay.slice(), mud: lv.mud.slice(), wolves: lv.wolves.map(w => ({ ...w })), animals: lv.animals.map(a => ({ ...a })) };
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
