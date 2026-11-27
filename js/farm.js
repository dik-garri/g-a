// Ферма: грядки с реальным временем роста и постройки с бонусами.
import { state, save, CROPS, BUILDINGS, PLOT_PRICES, has } from './store.js';
import { sfx } from './audio.js';

let ui = null; // { refreshCoins, toast, openModal, closeModal }
let timer = 0;

export function initFarm(api) { ui = api; }

export function growTime(cropKey) {
  return CROPS[cropKey].time * (has('well') ? 0.7 : 1) * 1000;
}

export function eggsReady() {
  if (!has('coop')) return 0;
  return Math.min(60, Math.floor((Date.now() - state.farm.coopCollectedAt) / 30000));
}

export function farmHasNews() {
  const now = Date.now();
  const ripe = state.farm.plots.some(p => p.unlocked && p.crop && now - p.plantedAt >= growTime(p.crop));
  const anyEmpty = state.farm.plots.some(p => p.unlocked && !p.crop);
  return ripe || eggsReady() >= 10 || (anyEmpty && state.coins >= CROPS.wheat.cost && state.level > 3);
}

function fmt(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s < 60) return `${s} с`;
  const m = Math.floor(s / 60), r = s % 60;
  return r ? `${m} мин ${r} с` : `${m} мин`;
}

export function openFarm() {
  render();
  clearInterval(timer);
  timer = setInterval(renderPlots, 1000);
}

export function closeFarm() { clearInterval(timer); }

function render() {
  renderYard();
  renderPlots();
  renderBuildings();
}

function renderYard() {
  const yard = document.getElementById('farm-yard');
  const items = [
    ['barn', '🛖', 6], ['mill', '🌬️', 24], ['well', '🪣', 42], ['coop', '🐔', 58], ['hive', '🐝', 76],
  ];
  const eggs = eggsReady();
  yard.innerHTML = `<div class="yard-label">Ферма · построек ${Object.keys(state.farm.buildings).length}/5</div><div class="sun">☀️</div>` +
    items.map(([k, ico, left]) => `<div class="yard-item ${has(k) ? '' : 'ghost'}" style="left:${left}%">${ico}</div>`).join('') +
    `<div class="yard-item" style="left:88%;font-size:30px">🐑</div>`;
  if (has('coop')) {
    const b = document.createElement('button');
    b.className = 'plank plank-sun';
    b.style.cssText = 'position:absolute;right:10px;top:46px;width:auto;min-height:40px;font-size:15px;padding:4px 16px';
    b.textContent = eggs > 0 ? `Собрать яйца: +${eggs} 🪙` : 'Курочки несутся…';
    b.disabled = eggs === 0;
    b.onclick = () => {
      const n = eggsReady();
      if (!n) return;
      state.coins += n;
      state.farm.coopCollectedAt = Date.now();
      save(); sfx.coin(); ui.refreshCoins(); ui.toast(`+${n} 🪙 за яйца`);
      renderYard();
    };
    yard.appendChild(b);
  }
}

function renderPlots() {
  const wrap = document.getElementById('plots');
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
  const egg = document.querySelector('#farm-yard .plank');
  if (egg && has('coop')) {
    const n = eggsReady();
    const txt = n > 0 ? `Собрать яйца: +${n} 🪙` : 'Курочки несутся…';
    if (egg.textContent !== txt) { egg.textContent = txt; egg.disabled = n === 0; }
  }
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

function renderBuildings() {
  const wrap = document.getElementById('buildings');
  wrap.innerHTML = Object.entries(BUILDINGS).map(([k, b]) => `
    <div class="building">
      <div class="bh"><span>${b.icon}</span>${b.name}</div>
      <p>${b.text}</p>
      ${has(k) ? '<div class="owned">✓ Построено</div>' : `<button class="buy ${state.coins < b.cost ? 'cant' : ''}" data-b="${k}">Построить · ${b.cost} 🪙</button>`}
    </div>`).join('');
  wrap.querySelectorAll('.buy').forEach(btn => {
    btn.onclick = () => {
      const k = btn.dataset.b, b = BUILDINGS[k];
      if (state.coins < b.cost) { ui.toast(`Нужно ещё ${b.cost - state.coins} 🪙`); return; }
      state.coins -= b.cost;
      state.farm.buildings[k] = true;
      if (k === 'coop') state.farm.coopCollectedAt = Date.now();
      save(); sfx.harvest(); ui.refreshCoins();
      ui.toast(`${b.icon} ${b.name}: постройка готова!`);
      render();
    };
  });
}

export function refreshFarmAffordability() { if (document.getElementById('farm').hidden === false) renderBuildings(); }
