// Сохранение прогресса в localStorage и вся экономика фермы.
const KEY = 'tesny-zagon.v1';

export const CROPS = {
  wheat:   { name: 'Пшеница', icon: '🌾', cost: 10,  time: 60,   yield: 21 },
  carrot:  { name: 'Морковь', icon: '🥕', cost: 25,  time: 180,  yield: 55 },
  corn:    { name: 'Кукуруза', icon: '🌽', cost: 50,  time: 480,  yield: 120 },
  pumpkin: { name: 'Тыква',   icon: '🎃', cost: 100, time: 1200, yield: 255 },
};

// Постройки улучшаются до 3-го уровня. levels[i] — описание эффекта на уровне i+1.
export const MAX_BLEVEL = 3;
export const BUILDINGS = {
  coop: { name: 'Курятник', icon: '🐔', cost: 210,
    levels: ['+1 🪙 каждые 30 с, копится до 60', '+1 🪙 каждые 20 с, копится до 120', '+1 🪙 каждые 12 с, копится до 200'] },
  well: { name: 'Колодец', icon: '🪣', cost: 310,
    levels: ['Урожай растёт на 30% быстрее', 'Урожай растёт на 45% быстрее', 'Урожай растёт на 60% быстрее'] },
  barn: { name: 'Амбар', icon: '🛖', cost: 420,
    levels: ['Бустер за каждый 3‑й уровень', 'Бустер за каждый 2‑й уровень', 'Бустер за каждый уровень'] },
  hive: { name: 'Пасека', icon: '🐝', cost: 630,
    levels: ['4 сердца на уровень вместо 3', '5 сердец на уровень', '6 сердец на уровень'] },
  mill: { name: 'Мельница', icon: '🌬️', cost: 840,
    levels: ['+25% монет за уровни', '+40% монет за уровни', '+60% монет за уровни'] },
};
const COOP_EVERY = [0, 30, 20, 12];   // секунд на одно яйцо
const COOP_CAP = [0, 60, 120, 200];
const WELL_SPEEDUP = [0, 0.3, 0.45, 0.6];
const BARN_EVERY = [0, 3, 2, 1];
const HIVE_HEARTS = [3, 4, 5, 6];
const MILL_BONUS = [0, 0.25, 0.4, 0.6];

export const PLOT_PRICES = [0, 0, 0, 85, 170, 280, 420, 590, 780];

export const BOOSTERS = {
  hint:    { name: 'Подсказка', icon: '💡', price: 20 },
  undo:    { name: 'Отменить', icon: '↩️', price: 15 },
  shuffle: { name: 'Перемешать', icon: '🔀', price: 40 },
  remove:  { name: 'Убрать', icon: '🧺', price: 60 },
};

// Украшения двора. Серия «Редкие» не продаётся — только из сундука.
export const DECOR_SERIES = {
  flowers: { name: 'Цветник', icon: '🌷' },
  yard:    { name: 'Двор', icon: '🌳' },
  friends: { name: 'Друзья фермы', icon: '🐈' },
  party:   { name: 'Праздник', icon: '🎈' },
  rare:    { name: 'Редкие', icon: '✨', chestOnly: true },
};
export const DECOR = {
  tulip:     { series: 'flowers', name: 'Тюльпаны',    icon: '🌷', price: 100 },
  daisy:     { series: 'flowers', name: 'Ромашки',     icon: '🌼', price: 140 },
  sunflower: { series: 'flowers', name: 'Подсолнух',   icon: '🌻', price: 220 },
  rose:      { series: 'flowers', name: 'Розы',        icon: '🌹', price: 360 },
  sakura:    { series: 'flowers', name: 'Вишня в цвету', icon: '🌸', price: 600 },
  logs:      { series: 'yard', name: 'Поленница',  icon: '🪵', price: 120 },
  sign:      { series: 'yard', name: 'Указатель',  icon: '🪧', price: 180 },
  oak:       { series: 'yard', name: 'Дуб',        icon: '🌳', price: 300 },
  fountain:  { series: 'yard', name: 'Фонтан',     icon: '⛲', price: 1200 },
  tractor:   { series: 'yard', name: 'Трактор',    icon: '🚜', price: 1800 },
  duck:      { series: 'friends', name: 'Утка',     icon: '🦆', price: 250 },
  cat:       { series: 'friends', name: 'Кот',      icon: '🐈', price: 350 },
  dog:       { series: 'friends', name: 'Пёс',      icon: '🐕', price: 450 },
  rabbit:    { series: 'friends', name: 'Кролик',   icon: '🐇', price: 550 },
  goat:      { series: 'friends', name: 'Козочка',  icon: '🐐', price: 800 },
  balloons:  { series: 'party', name: 'Шарики',          icon: '🎈', price: 150 },
  kite:      { series: 'party', name: 'Воздушный змей',  icon: '🪁', price: 250 },
  tent:      { series: 'party', name: 'Шатёр',           icon: '🎪', price: 1400 },
  carousel:  { series: 'party', name: 'Карусель',        icon: '🎠', price: 2000 },
  wheel:     { series: 'party', name: 'Колесо обозрения', icon: '🎡', price: 2500 },
  unicorn:   { series: 'rare', name: 'Единорог', icon: '🦄', price: 0 },
  peacock:   { series: 'rare', name: 'Павлин',   icon: '🦚', price: 0 },
  flamingo:  { series: 'rare', name: 'Фламинго', icon: '🦩', price: 0 },
  rainbow:   { series: 'rare', name: 'Радуга',   icon: '🌈', price: 0 },
};
export const SERIES_BONUS = 0.05;

export const CHEST_PRICE = 250;

export const PACKS = [
  { id: 'hint5',  items: { hint: 5 },    price: 90,  name: 'Подсказки' },
  { id: 'undo5',  items: { undo: 5 },    price: 60,  name: 'Отмены' },
  { id: 'shuf3',  items: { shuffle: 3 }, price: 100, name: 'Перемешивания' },
  { id: 'rem2',   items: { remove: 2 },  price: 100, name: 'Корзинки' },
  { id: 'farmer', items: { hint: 2, undo: 2, shuffle: 1, remove: 1 }, price: 140, name: 'Набор фермера' },
];

// «Слава фермы» — бесконечная прокачка.
export const FAME_BONUS = 0.03;
const FAME_TITLES = ['Новичок', 'Хозяин', 'Фермер', 'Мастер', 'Легенда'];
function roman(n) {
  const R = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  for (const [v, r] of R) while (n >= v) { out += r; n -= v; }
  return out;
}

function fresh() {
  return {
    level: 1,
    coins: 30,
    stars: {},
    boosters: { hint: 2, undo: 3, shuffle: 1, remove: 1 },
    seenIntro: {},
    settings: { sound: true, vibro: true },
    daily: { lastDone: '', streak: 0 },
    themes: { owned: { classic: true }, current: 'classic' },
    farm: {
      plots: PLOT_PRICES.map((p, i) => ({ unlocked: i < 3, crop: null, plantedAt: 0 })),
      buildings: {},
      coopCollectedAt: 0,
      decor: {},
      fame: 0,
    },
  };
}

export let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const s = JSON.parse(raw);
    const f = fresh();
    const sf = s.farm || {};
    const st = s.themes || {};
    const farm = {
      ...f.farm, ...sf,
      plots: (sf.plots && sf.plots.length === f.farm.plots.length) ? sf.plots : f.farm.plots,
      buildings: {},
      decor: { ...sf.decor },
      fame: Math.max(0, Math.floor(Number(sf.fame) || 0)),
    };
    // раньше постройка хранилась как true — теперь это уровень 0..3
    for (const [k, v] of Object.entries(sf.buildings || {})) {
      if (!BUILDINGS[k]) continue;
      const lvl = v === true ? 1 : Math.max(0, Math.min(MAX_BLEVEL, Math.floor(Number(v) || 0)));
      if (lvl) farm.buildings[k] = lvl;
    }
    const owned = { ...f.themes.owned, ...st.owned };
    return {
      ...f, ...s,
      boosters: { ...f.boosters, ...s.boosters },
      settings: { ...f.settings, ...s.settings },
      daily: { ...f.daily, ...s.daily },
      themes: { owned, current: owned[st.current] ? st.current : 'classic' },
      farm,
    };
  } catch {
    return fresh();
  }
}

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* приватный режим */ }
}

export function resetProgress() {
  state = fresh();
  save();
  return state;
}

export function totalStars() {
  return Object.values(state.stars).reduce((s, v) => s + v, 0);
}

// ---- постройки ----
export function bLevel(key) {
  const v = state.farm.buildings[key];
  return v === true ? 1 : Math.max(0, Math.min(MAX_BLEVEL, v | 0));
}
export function has(key) { return bLevel(key) > 0; }

// Цена следующего уровня постройки (0 — уже максимум).
export function buildingCost(key) {
  const lvl = bLevel(key), base = BUILDINGS[key].cost;
  if (lvl >= MAX_BLEVEL) return 0;
  return lvl === 0 ? base : lvl === 1 ? base * 2 : base * 4;
}

export function coopEvery() { return COOP_EVERY[bLevel('coop')] * 1000; }
export function coopCap() { return COOP_CAP[bLevel('coop')]; }
export function wellSpeedup() { return WELL_SPEEDUP[bLevel('well')]; }
export function barnEvery() { return BARN_EVERY[bLevel('barn')]; }
export function heartsCount() { return HIVE_HEARTS[bLevel('hive')]; }

// ---- украшения ----
export function hasDecor(key) { return !!state.farm.decor[key]; }
export function seriesItems(series) { return Object.keys(DECOR).filter(k => DECOR[k].series === series); }
export function seriesDone(series) { return seriesItems(series).every(hasDecor); }
export function fullSeriesCount() { return Object.keys(DECOR_SERIES).filter(seriesDone).length; }
export function decorCount() { return Object.keys(DECOR).filter(hasDecor).length; }

// ---- слава ----
export function fameLevel() { return state.farm.fame || 0; }
// Цена следующей ступени: первая стоит 1500, дальше каждая дороже в 1.35 раза.
export function fameCost(k = fameLevel()) { return Math.round(1500 * Math.pow(1.35, k)); }
export function fameTitle(n = fameLevel()) {
  if (n <= 0) return '';
  if (n <= FAME_TITLES.length) return FAME_TITLES[n - 1];
  const r = n - FAME_TITLES.length + 1; // 6 → «Легенда II»
  return `Легенда ${n < 4000 ? roman(r) : r}`;
}

// Множитель монет за прохождение уровня.
export function coinMultiplier() {
  return 1 + MILL_BONUS[bLevel('mill')] + SERIES_BONUS * fullSeriesCount() + FAME_BONUS * fameLevel();
}
