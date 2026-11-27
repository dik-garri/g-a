// Сохранение прогресса в localStorage.
const KEY = 'tesny-zagon.v1';

export const CROPS = {
  wheat:   { name: 'Пшеница', icon: '🌾', cost: 10,  time: 60,   yield: 25 },
  carrot:  { name: 'Морковь', icon: '🥕', cost: 25,  time: 180,  yield: 65 },
  corn:    { name: 'Кукуруза', icon: '🌽', cost: 50,  time: 480,  yield: 140 },
  pumpkin: { name: 'Тыква',   icon: '🎃', cost: 100, time: 1200, yield: 300 },
};

export const BUILDINGS = {
  coop:   { name: 'Курятник', icon: '🐔', cost: 150, text: 'Несёт яйца: +1 монета каждые 30 секунд, копится до 60.' },
  well:   { name: 'Колодец',  icon: '🪣', cost: 220, text: 'Грядки поливаются сами: урожай растёт на 30% быстрее.' },
  barn:   { name: 'Амбар',    icon: '🛖', cost: 300, text: 'Каждый третий уровень приносит случайный бустер.' },
  hive:   { name: 'Пасека',   icon: '🐝', cost: 450, text: 'Мёд бодрит: на каждый уровень даётся 4 сердца вместо 3.' },
  mill:   { name: 'Мельница', icon: '🌬️', cost: 600, text: 'За прохождение уровней монет на 25% больше.' },
};

export const PLOT_PRICES = [0, 0, 0, 60, 120, 200, 300, 420, 560];

export const BOOSTERS = {
  hint:    { name: 'Подсказка', icon: '💡', price: 20 },
  shuffle: { name: 'Перемешать', icon: '🔀', price: 40 },
  remove:  { name: 'Убрать', icon: '🧺', price: 60 },
};

function fresh() {
  return {
    level: 1,
    coins: 30,
    stars: {},
    boosters: { hint: 2, shuffle: 1, remove: 1 },
    seenIntro: {},
    settings: { sound: true, vibro: true },
    farm: {
      plots: PLOT_PRICES.map((p, i) => ({ unlocked: i < 3, crop: null, plantedAt: 0 })),
      buildings: {},
      coopCollectedAt: 0,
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
    return {
      ...f, ...s,
      boosters: { ...f.boosters, ...s.boosters },
      settings: { ...f.settings, ...s.settings },
      farm: { ...f.farm, ...s.farm, plots: (s.farm && s.farm.plots && s.farm.plots.length === f.farm.plots.length) ? s.farm.plots : f.farm.plots },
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

export function has(building) { return !!state.farm.buildings[building]; }
