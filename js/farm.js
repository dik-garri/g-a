// Ферма: грядки, постройки с улучшениями, украшения двора и лавка.
import {
  state, save, CROPS, BUILDINGS, PLOT_PRICES, BOOSTERS, DECOR, DECOR_SERIES, SERIES_BONUS,
  PACKS, CHEST_PRICE, FAME_BONUS, MAX_BLEVEL,
  has, bLevel, buildingCost, coopEvery, coopCap, wellSpeedup,
  hasDecor, seriesItems, seriesDone, decorCount,
  fameLevel, fameCost, fameTitle, coinMultiplier,
} from './store.js';
import { THEMES } from './themes.js';
import { sfx } from './audio.js';

let ui = null; // { refreshCoins, toast, openModal, closeModal }
let timer = 0;
let tab = 'plots';

const $ = s => document.querySelector(s);

export function initFarm(api) {
  ui = api;
  document.querySelectorAll('.farm-tab').forEach(b => {
    b.onclick = () => { if (b.dataset.tab !== tab) { sfx.click(); switchTab(b.dataset.tab); } };
  });
  $('#buildings').addEventListener('click', onBuildingsClick);
  $('#decor').addEventListener('click', onDecorClick);
  $('#shop').addEventListener('click', onShopClick);
}

// ---------- эффекты построек ----------
export function growTime(cropKey) {
  return CROPS[cropKey].time * (1 - wellSpeedup()) * 1000;
}

export function eggsReady() {
  if (!has('coop')) return 0;
  return Math.min(coopCap(), Math.floor((Date.now() - state.farm.coopCollectedAt) / coopEvery()));
}

function ripeAny() {
  const now = Date.now();
  return state.farm.plots.some(p => p.unlocked && p.crop && now - p.plantedAt >= growTime(p.crop));
}

export function farmHasNews() {
  const anyEmpty = state.farm.plots.some(p => p.unlocked && !p.crop);
  return ripeAny() || eggsReady() >= 10 || (anyEmpty && state.coins >= CROPS.wheat.cost && state.level > 3);
}

// ---------- форматирование ----------
function fmt(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s < 60) return `${s} с`;
  const m = Math.floor(s / 60), r = s % 60;
  return r ? `${m} мин ${r} с` : `${m} мин`;
}
const num = n => n.toLocaleString('ru-RU');
const pct = x => Math.round(x * 100);
function need(price) { ui.toast(`Нужно ещё ${num(price - state.coins)} 🪙`); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

// ---------- экран ----------
export function openFarm() {
  render();
  clearInterval(timer);
  timer = setInterval(tick, 1000);
}

export function closeFarm() { clearInterval(timer); }

function render(fresh) {
  renderYard(fresh);
  renderBar();
  switchTab(tab, true);
}

function tick() {
  if (tab === 'plots') renderPlots();
  updateEggBtn();
  $('#farm .farm-tab[data-tab="plots"] .t-dot').hidden = tab === 'plots' || !ripeAny();
}

function switchTab(name, silent) {
  tab = name;
  document.querySelectorAll('.farm-tab').forEach(b => {
    const on = b.dataset.tab === name;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  document.querySelectorAll('.farm-panel').forEach(p => { p.hidden = p.dataset.panel !== name; });
  renderPanel();
  tick();
  if (!silent) {
    const sc = $('#farm .farm-scroll'), tabs = $('#farm .farm-tabs');
    if (sc.scrollTop > tabs.offsetTop) sc.scrollTop = tabs.offsetTop;
  }
}

function renderPanel() {
  if (tab === 'plots') renderPlots();
  else if (tab === 'buildings') renderBuildings();
  else if (tab === 'decor') renderDecor();
  else renderShop();
}

// ---------- двор ----------
const YARD_BUILDINGS = [['barn', 4], ['mill', 22], ['well', 41], ['coop', 59], ['hive', 77]];
// x — left в %, top/b — px от верха (небо) или от низа (земля), s — размер
const DECOR_POS = {
  kite: { x: 6, top: 36, s: 26 }, rainbow: { x: 44, top: 6, s: 38 }, balloons: { x: 68, top: 30, s: 26 },
  sakura: { x: 1, b: 86, s: 30 }, oak: { x: 11, b: 88, s: 34 }, logs: { x: 23, b: 88, s: 22 },
  sign: { x: 32, b: 88, s: 22 }, wheel: { x: 41, b: 86, s: 38 }, tent: { x: 55, b: 88, s: 30 },
  carousel: { x: 67, b: 88, s: 28 }, fountain: { x: 78, b: 88, s: 26 }, tractor: { x: 88, b: 88, s: 26 },
  tulip: { x: 1, b: 4, s: 22 }, cat: { x: 9, b: 4, s: 24 }, daisy: { x: 17, b: 4, s: 20 },
  dog: { x: 24, b: 4, s: 24 }, sunflower: { x: 32, b: 4, s: 24 }, unicorn: { x: 40, b: 4, s: 26 },
  rabbit: { x: 49, b: 4, s: 22 }, duck: { x: 56, b: 4, s: 22 }, rose: { x: 63, b: 4, s: 20 },
  peacock: { x: 70, b: 4, s: 26 }, goat: { x: 78, b: 4, s: 24 }, flamingo: { x: 86, b: 4, s: 24 },
};

function renderYard(fresh) {
  const built = Object.keys(BUILDINGS).filter(has).length;
  const total = Object.keys(DECOR).length;
  let html = `<div class="yard-label">🏠 ${built}/5 · 🌷 ${decorCount()}/${total}</div><div class="sun">☀️</div>`;
  for (const [k, d] of Object.entries(DECOR)) {
    const p = DECOR_POS[k];
    if (!p || !hasDecor(k)) continue;
    const y = p.top != null ? `top:${p.top}px` : `bottom:${p.b}px`;
    const z = p.top != null || p.b > 50 ? 1 : 3; // небо и дальний ряд — за постройками
    html += `<div class="yard-decor${k === fresh ? ' new' : ''}" style="left:${p.x}%;${y};font-size:${p.s}px;z-index:${z}">${d.icon}</div>`;
  }
  html += YARD_BUILDINGS.map(([k, left]) => {
    const lvl = bLevel(k);
    return `<div class="yard-item ${lvl ? '' : 'ghost'}" style="left:${left}%">${BUILDINGS[k].icon}${lvl > 1 ? `<b class="lv">${lvl}</b>` : ''}</div>`;
  }).join('');
  html += `<div class="yard-decor" style="left:93%;bottom:4px;font-size:26px;z-index:3">🐑</div>`;
  $('#farm-yard').innerHTML = html;
}

function renderBar() {
  const bonus = pct(coinMultiplier() - 1);
  const title = fameTitle();
  let html = `<div class="bar-chips">`;
  if (bonus > 0) html += `<span class="chip" title="Бонус к монетам за уровни">🪙 +${bonus}%</span>`;
  if (title) html += `<span class="chip">🏅 ${title}</span>`;
  html += `</div>`;
  if (has('coop')) html += `<button class="plank plank-sun egg-btn"></button>`;
  const bar = $('#farm-bar');
  bar.innerHTML = html;
  const egg = bar.querySelector('.egg-btn');
  if (egg) egg.onclick = collectEggs;
  updateEggBtn();
}

function updateEggBtn() {
  const egg = $('#farm-bar .egg-btn');
  if (!egg) return;
  const n = eggsReady();
  const txt = n > 0 ? `🥚 Собрать: +${n} 🪙` : '🐔 Курочки несутся…';
  if (egg.textContent !== txt) { egg.textContent = txt; egg.disabled = n === 0; }
}

function collectEggs() {
  const n = eggsReady();
  if (!n) return;
  state.coins += n;
  state.farm.coopCollectedAt = Date.now();
  save(); sfx.coin(); ui.refreshCoins(); ui.toast(`+${n} 🪙 за яйца`);
  updateEggBtn();
}

// ---------- грядки ----------
function renderPlots() {
  const wrap = $('#plots');
  const now = Date.now();
  // при ежесекундном обновлении не пересоздаём кнопки, если ничего не поменялось структурно
  const sig = state.farm.plots.map(p => `${p.unlocked}${p.crop}${p.crop && now - p.plantedAt >= growTime(p.crop)}`).join('|');
  if (wrap.dataset.sig !== sig) {
    wrap.dataset.sig = sig;
    wrap.innerHTML = '';
    state.farm.plots.forEach((p, i) => {
      const b = document.createElement('button');
      b.className = 'plot';
      b.dataset.i = i;
      b.onclick = () => onPlot(i);
      wrap.appendChild(b);
    });
  }
  [...wrap.children].forEach((b, i) => {
    const p = state.farm.plots[i];
    if (!p.unlocked) {
      b.className = 'plot locked';
      setHtml(b, `<span class="p-ico">🔒</span><span class="p-txt">${PLOT_PRICES[i]} 🪙</span>`);
    } else if (!p.crop) {
      b.className = 'plot';
      setHtml(b, `<span class="p-ico" style="opacity:.5">＋</span><span class="p-txt">Посадить</span>`);
    } else {
      const left = growTime(p.crop) - (now - p.plantedAt);
      const c = CROPS[p.crop];
      if (left <= 0) {
        b.className = 'plot ready';
        setHtml(b, `<span class="p-ico">${c.icon}</span>`);
      } else {
        const k = 1 - left / growTime(p.crop);
        b.className = 'plot growing';
        setHtml(b, `<span class="p-ico">${k < 0.35 ? '🌱' : c.icon}</span><span class="p-txt">${fmt(left)}</span><span class="bar"><i style="width:${Math.round(k * 100)}%"></i></span>`);
      }
    }
  });
}

function setHtml(el, html) {
  if (el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = html; }
}

function onPlot(i) {
  const p = state.farm.plots[i];
  sfx.click();
  if (!p.unlocked) {
    const price = PLOT_PRICES[i];
    if (state.coins < price) { ui.toast(`Нужно ${price} 🪙, чтобы расчистить грядку`); return; }
    ui.openModal(`<h2>Новая грядка</h2><p>Расчистить участок за ${price} 🪙?</p>
      <div class="stack"><button class="plank plank-green" data-act="yes">Расчистить</button><button class="link-btn" data-act="no">Не сейчас</button></div>`, act => {
      if (act === 'yes') {
        if (state.coins < price) { need(price); ui.closeModal(); return; }
        state.coins -= price; p.unlocked = true; save();
        ui.refreshCoins(); sfx.coin(); renderPlots();
      }
      ui.closeModal();
    });
    return;
  }
  if (!p.crop) {
    const list = Object.entries(CROPS).map(([k, c]) => `
      <button class="crop ${state.coins < c.cost ? 'cant' : ''}" data-act="${k}">
        <span class="c-ico">${c.icon}</span><span class="c-name">${c.name}</span>
        <span>Семена: ${c.cost} 🪙</span><span>Урожай: ${c.yield} 🪙</span><span>⏱ ${fmt(growTime(k))}</span>
      </button>`).join('');
    ui.openModal(`<h2>Что посадим?</h2><div class="crop-list">${list}</div><button class="link-btn" data-act="no">Закрыть</button>`, act => {
      if (CROPS[act]) {
        const c = CROPS[act];
        if (state.coins < c.cost) { ui.toast('Не хватает монет — пройди пару уровней'); return; }
        state.coins -= c.cost; p.crop = act; p.plantedAt = Date.now(); save();
        ui.refreshCoins(); sfx.harvest(); renderPlots();
      }
      ui.closeModal();
    });
    return;
  }
  const left = growTime(p.crop) - (Date.now() - p.plantedAt);
  if (left > 0) { ui.toast(`${CROPS[p.crop].name} созреет через ${fmt(left)}`); return; }
  const c = CROPS[p.crop];
  state.coins += c.yield; p.crop = null; p.plantedAt = 0; save();
  ui.refreshCoins(); sfx.harvest(); ui.toast(`${c.icon} Урожай собран: +${c.yield} 🪙`);
  renderPlots();
}

// ---------- постройки ----------
function stars(lvl) { return '★'.repeat(lvl) + '☆'.repeat(MAX_BLEVEL - lvl); }

function renderBuildings() {
  $('#buildings').innerHTML = Object.entries(BUILDINGS).map(([k, b]) => {
    const lvl = bLevel(k), cost = buildingCost(k);
    const now = lvl ? `<p class="b-now">${b.levels[lvl - 1]}</p>` : `<p class="b-now muted">Ещё не построено</p>`;
    const next = lvl < MAX_BLEVEL ? `<p class="b-next">${lvl ? `Ур. ${lvl + 1}: ` : ''}${b.levels[lvl]}</p>` : '';
    const btn = lvl >= MAX_BLEVEL
      ? '<div class="owned">✓ Максимум</div>'
      : `<button class="buy ${state.coins < cost ? 'cant' : ''}" data-b="${k}">${lvl ? 'Улучшить' : 'Построить'} · ${num(cost)} 🪙</button>`;
    return `<div class="building">
      <div class="bh"><span>${b.icon}</span>${b.name}</div>
      <div class="b-stars" aria-label="Уровень ${lvl} из ${MAX_BLEVEL}">${stars(lvl)}</div>
      ${now}${next}${btn}
    </div>`;
  }).join('');
}

function onBuildingsClick(e) {
  const btn = e.target.closest('.buy[data-b]');
  if (!btn) return;
  const k = btn.dataset.b, b = BUILDINGS[k];
  const lvl = bLevel(k), cost = buildingCost(k);
  if (!cost) return;
  if (state.coins < cost) { need(cost); return; }
  state.coins -= cost;
  state.farm.buildings[k] = lvl + 1;
  if (k === 'coop' && lvl === 0) state.farm.coopCollectedAt = Date.now();
  save(); sfx.harvest(); ui.refreshCoins();
  ui.toast(lvl ? `${b.icon} ${b.name}: теперь уровень ${lvl + 1}!` : `${b.icon} ${b.name}: постройка готова!`);
  render();
}

// ---------- украшения ----------
function renderDecor() {
  const total = Object.keys(DECOR).length;
  const done = Object.keys(DECOR_SERIES).filter(seriesDone).length;
  let html = `<div class="collect-head"><b>Коллекция: ${decorCount()}/${total}</b><span>Бонус серий: +${pct(SERIES_BONUS * done)}%</span></div>
    <p class="farm-note">Украшения появляются во дворе. Собери серию целиком — и за уровни будет на ${pct(SERIES_BONUS)}% больше монет.</p>`;
  for (const [sk, s] of Object.entries(DECOR_SERIES)) {
    const items = seriesItems(sk);
    const got = items.filter(hasDecor).length;
    const full = got === items.length;
    html += `<h3 class="decor-h"><span>${s.icon} ${s.name}</span><span class="cnt ${full ? 'full' : ''}">${full ? `✓ +${pct(SERIES_BONUS)}%` : `${got}/${items.length}`}</span></h3>`;
    if (s.chestOnly) html += `<p class="farm-note">Их не купить — они попадаются только в сундуке-сюрпризе в лавке.</p>`;
    html += `<div class="decor-grid">` + items.map(k => {
      const d = DECOR[k], own = hasDecor(k);
      if (s.chestOnly && !own) {
        return `<button class="decor-item secret" data-d="${k}"><span class="d-ico">❔</span><span class="d-name">Секрет</span><span class="d-price">🎁 Сундук</span></button>`;
      }
      const cls = own ? 'own' : state.coins < d.price ? 'cant' : '';
      const price = own ? '✓ Во дворе' : `${num(d.price)} 🪙`;
      return `<button class="decor-item ${cls}" data-d="${k}"><span class="d-ico">${d.icon}</span><span class="d-name">${d.name}</span><span class="d-price">${price}</span></button>`;
    }).join('') + `</div>`;
  }
  $('#decor').innerHTML = html;
}

function onDecorClick(e) {
  const btn = e.target.closest('[data-d]');
  if (!btn) return;
  const k = btn.dataset.d, d = DECOR[k];
  sfx.click();
  if (hasDecor(k)) { ui.toast(`${d.icon} ${d.name} уже во дворе`); return; }
  if (DECOR_SERIES[d.series].chestOnly) { ui.toast('🎁 Редкие украшения бывают только в сундуке'); return; }
  if (state.coins < d.price) { need(d.price); return; }
  state.coins -= d.price;
  state.farm.decor[k] = true;
  save(); sfx.harvest(); ui.refreshCoins();
  ui.toast(seriesDone(d.series)
    ? `Серия «${DECOR_SERIES[d.series].name}» собрана! +${pct(SERIES_BONUS)}% монет`
    : `${d.icon} ${d.name} теперь во дворе`);
  render(k);
}

// ---------- лавка ----------
function renderShop() {
  const fl = fameLevel(), fc = fameCost();
  const nextTitle = fameTitle(fl + 1);
  const mine = Object.entries(BOOSTERS).map(([k, b]) => `${b.icon} ${state.boosters[k] || 0}`).join(' · ');
  const rareLeft = Object.keys(DECOR).some(k => DECOR_SERIES[DECOR[k].series].chestOnly && !hasDecor(k));

  let html = `<div class="shop-card chest">
      <div class="sc-ico">🎁</div>
      <div class="sc-body"><b>Сундук-сюрприз</b>
        <p>Внутри бустеры${rareLeft ? ' или редкое украшение' : ''}. Открывай сколько хочешь!</p></div>
      <button class="buy ${state.coins < CHEST_PRICE ? 'cant' : ''}" data-shop="chest">Открыть · ${CHEST_PRICE} 🪙</button>
    </div>`;

  html += `<h3 class="decor-h"><span>🧰 Наборы бустеров</span></h3>
    <p class="farm-note">У тебя: ${mine}</p>
    <div class="pack-grid">` + PACKS.map(p => {
      const full = Object.entries(p.items).reduce((s, [k, n]) => s + BOOSTERS[k].price * n, 0);
      const icons = Object.entries(p.items).map(([k, n]) => `<span>${BOOSTERS[k].icon}${n > 1 ? `<small>×${n}</small>` : ''}</span>`).join(' ');
      return `<div class="pack">
        <div class="pk-ico">${icons}</div>
        <div class="pk-name">${p.name}</div>
        <button class="buy ${state.coins < p.price ? 'cant' : ''}" data-shop="pack" data-id="${p.id}"><s>${full}</s> ${p.price} 🪙</button>
      </div>`;
    }).join('') + `</div>`;

  html += `<h3 class="decor-h"><span>🎨 Оформление загона</span></h3>
    <p class="farm-note">Меняет цвета поля в игре.</p>
    <div class="theme-grid">` + Object.entries(THEMES).map(([k, t]) => {
      const own = !!state.themes.owned[k], cur = state.themes.current === k;
      const stripes = [t.meadow[0], t.board, t.tiles[0], t.tiles[1], t.meadow[1]]
        .map(c => `<i style="background:${c}"></i>`).join('');
      const btn = cur ? '<div class="owned">✓ Выбрано</div>'
        : own ? `<button class="buy pick" data-shop="theme" data-id="${k}">Выбрать</button>`
        : `<button class="buy ${state.coins < t.cost ? 'cant' : ''}" data-shop="theme" data-id="${k}">Купить · ${num(t.cost)} 🪙</button>`;
      return `<div class="theme-card ${cur ? 'cur' : ''}">
        <div class="theme-prev">${stripes}</div>
        <div class="theme-name">${t.icon} ${t.name}</div>
        ${btn}
      </div>`;
    }).join('') + `</div>`;

  html += `<h3 class="decor-h"><span>🏅 Слава фермы</span></h3>
    <div class="shop-card fame">
      <div class="sc-ico">${fl ? '🏅' : '🎖️'}</div>
      <div class="sc-body"><b>${fl ? `${fameTitle(fl)} · ступень ${fl}` : 'Пока без звания'}</b>
        <p>${fl ? `Слава даёт +${pct(FAME_BONUS * fl)}% монет за уровни.` : `Каждая ступень славы — +${pct(FAME_BONUS)}% монет за уровни.`}
        Дальше: «${nextTitle}», ещё +${pct(FAME_BONUS)}%.</p></div>
      <button class="buy ${state.coins < fc ? 'cant' : ''}" data-shop="fame">Прославиться · ${num(fc)} 🪙</button>
    </div>`;

  $('#shop').innerHTML = html;
}

function onShopClick(e) {
  const btn = e.target.closest('[data-shop]');
  if (!btn) return;
  const what = btn.dataset.shop, id = btn.dataset.id;
  if (what === 'chest') openChest();
  else if (what === 'pack') buyPack(PACKS.find(p => p.id === id));
  else if (what === 'theme') pickTheme(id);
  else if (what === 'fame') buyFame();
}

function spend(price) {
  if (state.coins < price) { need(price); return false; }
  state.coins -= price;
  return true;
}

function afterSpend() { save(); ui.refreshCoins(); }

function buyPack(p) {
  if (!p || !spend(p.price)) return;
  for (const [k, n] of Object.entries(p.items)) state.boosters[k] = (state.boosters[k] || 0) + n;
  afterSpend(); sfx.coin();
  ui.toast(`${p.name}: бустеры добавлены!`);
}

function pickTheme(k) {
  const t = THEMES[k];
  if (!t) return;
  if (!state.themes.owned[k]) {
    if (!spend(t.cost)) return;
    state.themes.owned[k] = true;
    sfx.harvest();
  } else sfx.click();
  state.themes.current = k;
  afterSpend();
  ui.toast(`${t.icon} Загон теперь в стиле «${t.name}»`);
}

function buyFame() {
  const price = fameCost();
  if (!spend(price)) return;
  state.farm.fame = fameLevel() + 1;
  afterSpend(); sfx.win();
  ui.toast(`🏅 Новое звание: ${fameTitle()}! +${pct(FAME_BONUS)}% монет`);
  renderBar();
}

// Сундук: редкое украшение (~25%, пока есть некупленные), иногда 3 «Отменить», иначе 2–4 случайных бустера.
function rollChest() {
  const rares = Object.keys(DECOR).filter(k => DECOR_SERIES[DECOR[k].series].chestOnly && !hasDecor(k));
  if (rares.length && Math.random() < 0.25) {
    const k = pick(rares);
    state.farm.decor[k] = true;
    return { decor: k };
  }
  const got = {};
  if (Math.random() < 0.15) got.undo = 3;
  else {
    const keys = Object.keys(BOOSTERS);
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) { const k = pick(keys); got[k] = (got[k] || 0) + 1; }
  }
  for (const [k, n] of Object.entries(got)) state.boosters[k] = (state.boosters[k] || 0) + n;
  return { boosters: got };
}

function openChest() {
  if (!spend(CHEST_PRICE)) return;
  const loot = rollChest();
  afterSpend(); sfx.win();
  let body;
  if (loot.decor) {
    const d = DECOR[loot.decor];
    const full = seriesDone(d.series);
    body = `<div class="loot"><div class="loot-item rare"><span>${d.icon}</span><b>${d.name}</b></div></div>
      <p>Редкое украшение! Оно уже во дворе.${full ? ` Серия «${DECOR_SERIES[d.series].name}» собрана: +${pct(SERIES_BONUS)}% монет!` : ''}</p>`;
    renderYard(loot.decor);
  } else {
    body = `<div class="loot">` + Object.entries(loot.boosters).map(([k, n]) =>
      `<div class="loot-item"><span>${BOOSTERS[k].icon}</span><b>${BOOSTERS[k].name}</b><small>×${n}</small></div>`).join('') +
      `</div><p>Бустеры уже в твоём запасе.</p>`;
  }
  ui.openModal(`<h2>Сундук открыт!</h2>${body}
    <div class="stack">
      <button class="plank plank-green" data-act="ok">Забрать</button>
      <button class="plank plank-sun" data-act="again">Ещё сундук · ${CHEST_PRICE} 🪙</button>
    </div>`, act => {
    if (act === 'again') {
      if (state.coins < CHEST_PRICE) { need(CHEST_PRICE); return; }
      openChest();
      return;
    }
    ui.closeModal();
  });
  renderBar();
  renderPanel();
}

export function refreshFarmAffordability() {
  if ($('#farm').hidden !== false) return;
  renderBar();
  if (tab !== 'plots') renderPanel();
}
