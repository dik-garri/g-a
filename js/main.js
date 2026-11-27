import { Game } from './game.js';
import { INTRO, TYPES, generateDaily } from './levels.js';
import { sprite, clearSpriteCache } from './sprites.js';
import { sfx, unlockAudio, setSoundEnabled } from './audio.js';
import { state, save, resetProgress, totalStars, BOOSTERS, heartsCount, coinMultiplier, barnEvery } from './store.js';
import { VERSION } from './version.js';
import { initFarm, openFarm, closeFarm, farmHasNews, refreshFarmAffordability } from './farm.js';

// Полифилл roundRect для старых Safari.
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    r = Math.min(typeof r === 'number' ? r : 0, w / 2, h / 2);
    this.moveTo(x + r, y);
    this.arcTo(x + w, y, x + w, y + h, r);
    this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r);
    this.arcTo(x, y, x + w, y, r);
    this.closePath();
  };
}

const $ = sel => document.querySelector(sel);
const screens = { home: $('#home'), play: $('#play'), farm: $('#farm') };
let game = null;
let waitingWorker = null; // новая версия, ожидающая включения
let currentLevel = 1;
let mode = 'level'; // 'level' | 'daily'
const DAILY_WASTE_LIMIT = 3;

setSoundEnabled(state.settings.sound);
if (!state.daily) state.daily = { lastDone: '', streak: 0 };
if (state.boosters.undo === undefined) state.boosters.undo = 3;

// ---------- общий UI ----------
function bind() {
  const vals = {
    coins: state.coins,
    stars: totalStars(),
    levelLabel: `Уровень ${state.level}`,
    hudLevel: mode === 'daily' ? 'Испытание дня' : `Уровень ${currentLevel}`,
    dailyLabel: dailyDone() ? '✓ Пройдено · завтра новое' : `Награда ${dailyReward()} 🪙 · серия ${state.daily.streak}`,
  };
  document.querySelectorAll('[data-bind]').forEach(el => {
    const v = vals[el.dataset.bind];
    if (v !== undefined && el.textContent !== String(v)) el.textContent = v;
  });
  $('#farm-dot').hidden = !farmHasNews();
  updateBoosterBadges();
}

function show(name) {
  for (const [k, el] of Object.entries(screens)) el.hidden = k !== name;
  if (name !== 'play' && game) { game.destroy(); game = null; }
  if (name === 'farm') openFarm(); else closeFarm();
  if (name === 'home') drawHomeArt();
  bind();
  applyUpdateIfSafe();
}

let toastTimer = 0;
function toast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.hidden = false;
  t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
}

let modalHandler = null;
function openModal(html, handler) {
  $('#modal-body').innerHTML = html;
  modalHandler = handler;
  $('#modal').hidden = false;
}
function closeModal() { $('#modal').hidden = true; modalHandler = null; setTimeout(applyUpdateIfSafe, 0); }
$('#modal').addEventListener('click', e => {
  const btn = e.target.closest('[data-act]');
  if (!btn || !modalHandler) return;
  sfx.click();
  modalHandler(btn.dataset.act, btn);
});

initFarm({ refreshCoins: () => { bind(); refreshFarmAffordability(); }, toast, openModal, closeModal });

// первое касание разблокирует звук (требование iOS)
['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach(ev =>
  window.addEventListener(ev, unlockAudio, { capture: true, passive: true }));

// ---------- главный экран ----------
function drawHomeArt() {
  const c = $('#home-art');
  const rect = c.getBoundingClientRect();
  if (!rect.width) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  c.width = Math.round(rect.width * dpr); c.height = Math.round(rect.height * dpr);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  const s = Math.min(rect.height * 0.62, rect.width / 6);
  const size = Math.round(s * dpr);
  const cast = [
    ['cow', 0.13, 0.62, -0.25, 1], ['sheep', 0.34, 0.5, 0.15, 1], ['pig', 0.52, 0.68, -0.1, 1],
    ['sheep', 0.68, 0.42, 0.35, 1], ['chicken', 0.84, 0.62, -0.4, 1], ['goat', 0.95, 0.35, 0.6, 1],
  ];
  for (const [type, fx, fy, rot] of cast) {
    const sp = sprite(type, size);
    const len = TYPES[type].len;
    g.save();
    g.translate(fx * rect.width, fy * rect.height);
    g.rotate(rot + (type === 'cow' ? -Math.PI / 2 : 0));
    const sc = type === 'cow' ? 0.8 : 1;
    g.scale(sc, sc);
    g.drawImage(sp.canvas, -sp.ox / dpr, -sp.oy / dpr - (len - 1) / 2 * s, sp.canvas.width / dpr, sp.canvas.height / dpr);
    g.restore();
  }
}

$('#btn-play').addEventListener('click', () => { sfx.click(); startLevel(state.level); });
$('#btn-farm').addEventListener('click', () => { sfx.click(); show('farm'); });
$('#btn-daily').addEventListener('click', () => {
  sfx.click();
  if (dailyDone()) { toast('Сегодняшнее испытание пройдено. Новое — завтра!'); return; }
  startLevel(dailyLevelNum(), true);
});
$('#btn-farm-back').addEventListener('click', () => { sfx.click(); show('home'); });
$('#btn-settings').addEventListener('click', () => { sfx.click(); openSettings(); });

function openSettings() {
  const row = (key, label) => `<div class="settings-row">${label}<button class="toggle" role="switch" aria-checked="${state.settings[key]}" data-act="t-${key}" aria-label="${label}"></button></div>`;
  openModal(`<h2>Настройки</h2>
    ${row('sound', 'Звуки')}
    ${row('vibro', 'Вибрация')}
    <div class="stack"><button class="plank plank-green" data-act="close">Готово</button></div>
    <button class="link-btn" data-act="reset">Сбросить прогресс</button>
    <div class="version">Версия ${VERSION === '__BUILD__' ? 'dev' : VERSION}</div>`, (act, btn) => {
    if (act.startsWith('t-')) {
      const k = act.slice(2);
      state.settings[k] = !state.settings[k];
      btn.setAttribute('aria-checked', state.settings[k]);
      if (k === 'sound') setSoundEnabled(state.settings.sound);
      save();
    } else if (act === 'reset') {
      openModal(`<h2>Начать заново?</h2><p>Уровни, монеты и ферма будут удалены без возможности восстановления.</p>
        <div class="stack"><button class="plank" data-act="yes">Удалить прогресс</button><button class="link-btn" data-act="no">Отмена</button></div>`, a => {
        if (a === 'yes') { resetProgress(); setSoundEnabled(true); toast('Прогресс сброшен'); }
        closeModal(); bind();
      });
    } else closeModal();
  });
}

// ---------- игра ----------
const heartsEl = $('#hearts');
let shownHearts = -1;

function renderHearts(h, max) {
  if (heartsEl.children.length !== max) {
    heartsEl.innerHTML = '';
    for (let i = 0; i < max; i++) {
      const s = document.createElement('span');
      s.addEventListener('animationend', () => s.classList.remove('pop'));
      heartsEl.appendChild(s);
    }
  }
  [...heartsEl.children].forEach((s, i) => {
    const lost = i >= h;
    const wasLost = s.classList.contains('lost');
    if (lost && !wasLost && shownHearts > i) s.classList.add('pop');
    if (!lost) s.classList.remove('pop');
    s.classList.toggle('lost', lost);
    s.textContent = lost ? '🤍' : '❤️';
  });
  shownHearts = h;
}

function startLevel(n, daily = false) {
  if (game) { game.destroy(); game = null; }
  mode = daily ? 'daily' : 'level';
  currentLevel = n;
  show('play');
  const canvas = $('#board');
  clearSpriteCache();
  shownHearts = -1;
  failShown = false;
  game = new Game(canvas, daily ? 'daily' : n, {
    level: daily ? generateDaily(todayKey(), dailyLevelNum()) : null,
    hearts: heartsCount(),
    vibro: state.settings.vibro,
    hooks: {
      onState(st) {
        renderHearts(st.hearts, st.maxHearts);
        const done = st.total - st.left;
        $('#progress-fill').style.width = `${(done / st.total) * 100}%`;
        const leftW = DAILY_WASTE_LIMIT - st.wasted;
        $('#progress-text').textContent = `Вышли ${done} из ${st.total}` + (mode === 'daily' ? ` · ошибок в запасе: ${Math.max(0, leftW)}` : '');
        $('#hud-stars').innerHTML = [0, 1, 2].map(i => `<span class="${i < st.stars ? '' : 'off'}">★</span>`).join('');
        if (mode === 'daily' && leftW < 0) dailyFail();
        updateBoosterBadges();
      },
      onMistake() {},
      onRemoveRequest() { const ok = !!spend('remove'); setRemoveUi(false); return ok; },
      onWin: onWin,
      onLose: onLose,
      onStuck: onStuck,
    },
  });
  game.start();
  if (VERSION === '__BUILD__') window.__game = game; // для отладки без сборки
  setRemoveUi(false);
  bind();
  showIntros(game.level);
}

// ---------- подсказки о новых механиках ----------
const OLD_INTRO = { 1: 'sheep', 4: 'cow', 6: 'chicken', 8: 'hay', 12: 'goat', 16: 'pig' };
for (const [n, k] of Object.entries(OLD_INTRO)) if (state.seenIntro[n]) state.seenIntro[k] = true;

function showIntros(level) {
  const seen = state.seenIntro;
  const list = [];
  if (!seen.sheep) { list.push('sheep'); seen.slide = true; }
  else if (!seen.slide) list.push('slide');
  if (mode === 'daily') list.push('daily');
  const types = new Set(level.animals.map(a => a.type));
  for (const k of ['cow', 'chicken', 'duck', 'goat', 'pig']) if (types.has(k)) list.push(k);
  if (level.hay.some(Boolean)) list.push('hay');
  if (level.mud.some(Boolean)) list.push('mud');
  if (level.wolves.length) list.push('wolf');
  const queue = list.filter(k => !seen[k] || k === 'sheep');
  const next = () => {
    const k = queue.shift();
    if (!k) return;
    showIntro(k, INTRO[k], next);
  };
  next();
}

function showIntro(key, intro, then) {
  openModal(`<canvas class="intro-art" id="intro-art"></canvas><h2>${intro.title}</h2><p>${intro.text}</p>
    <div class="stack"><button class="plank plank-green" data-act="ok">Понятно</button></div>`, () => {
    state.seenIntro[key] = true; save(); closeModal(); then();
  });
  const c = $('#intro-art');
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  c.width = 120 * dpr; c.height = 120 * dpr;
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  g.translate(60, 60);
  const type = intro.art;
  if (type === 'mud') {
    g.fillStyle = '#7a5435'; g.beginPath(); g.ellipse(0, 0, 44, 36, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#94683f'; g.beginPath(); g.ellipse(-6, -4, 28, 18, -0.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(-14, -14, 9, 4, -0.4, 0, Math.PI * 2); g.fill();
    return;
  }
  const len = TYPES[type] ? TYPES[type].len : 1;
  const s = len > 1 ? 56 : 84;
  const sp = sprite(type, Math.round(s * dpr), type === 'pig' ? 'sleep' : '');
  g.drawImage(sp.canvas, -sp.ox / dpr, -sp.oy / dpr - (len - 1) / 2 * s, sp.canvas.width / dpr, sp.canvas.height / dpr);
}

// ---------- испытание дня ----------
function dateKey(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function todayKey() { return dateKey(new Date()); }
function yesterdayKey() { const d = new Date(); d.setDate(d.getDate() - 1); return dateKey(d); }
function dailyDone() { return state.daily.lastDone === todayKey(); }
function dailyLevelNum() { return Math.max(22, Math.min(state.level + 4, 70)); }
function nextStreak() { return state.daily.lastDone === yesterdayKey() ? state.daily.streak + 1 : 1; }
function dailyReward() { return 60 + 15 * Math.min(nextStreak() - 1, 6); }

let failShown = false;
function dailyFail() {
  if (failShown || !game || game.finished) return;
  failShown = true;
  game.locked = true;
  sfx.lose();
  openModal(`<h2>Испытание не пройдено</h2>
    <p>Лишних ходов больше ${DAILY_WASTE_LIMIT}. Попробуй ещё раз — поле то же самое, попыток сколько угодно.</p>
    <div class="stack">
      <button class="plank plank-green" data-act="retry">Ещё раз</button>
      <button class="link-btn" data-act="home">В меню</button>
    </div>`, act => {
    closeModal();
    if (act === 'retry') startLevel(currentLevel, true); else show('home');
  });
}

function onDailyWin({ comboCoins }) {
  const streak = nextStreak();
  const coins = dailyReward() + comboCoins;
  state.daily = { lastDone: todayKey(), streak };
  state.coins += coins;
  const keys = Object.keys(BOOSTERS);
  const k = keys[Math.floor(Math.random() * keys.length)];
  state.boosters[k]++;
  save();
  sfx.win();
  setTimeout(() => sfx.coin(), 700);
  openModal(`<h2>Испытание дня пройдено!</h2>
    <div class="reward">🪙 +${coins}</div>
    <div class="reward-extra">Подарок: ${BOOSTERS[k].icon} ${BOOSTERS[k].name}<br>Серия: ${streak} ${plural(streak, 'день', 'дня', 'дней')} подряд${streak < 7 ? ' — завтра награда больше' : ''}</div>
    <div class="stack">
      <button class="plank plank-big" data-act="next">Играть дальше <span class="sub">Уровень ${state.level}</span></button>
      <button class="plank plank-green" data-act="farm">🌾 На ферму</button>
    </div>`, act => {
    closeModal();
    if (act === 'next') startLevel(state.level); else show('farm');
  });
  bind();
}

function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

function onStuck() {
  const undoLabel = state.boosters.undo > 0 ? `осталось ${state.boosters.undo}` : `${BOOSTERS.undo.price} 🪙`;
  openModal(`<h2>Тупик!</h2>
    <p>Больше никто не может сдвинуться. Отмени последний ход, перемешай направления или начни заново.</p>
    <div class="stack">
      <button class="plank plank-sun" data-act="undo">↩️ Отменить ход <span class="sub">${undoLabel}</span></button>
      <button class="plank plank-green" data-act="shuffle">🔀 Перемешать <span class="sub">${state.boosters.shuffle > 0 ? `осталось ${state.boosters.shuffle}` : `${BOOSTERS.shuffle.price} 🪙`}</span></button>
      <button class="plank" data-act="retry">Начать заново</button>
    </div>`, act => {
    closeModal();
    if (!game) return;
    if (act === 'retry') { startLevel(currentLevel, mode === 'daily'); return; }
    useBooster(act);
    if (game) setTimeout(() => { if (game) game.stuckShown = false; }, 600);
  });
}

function onWin({ stars, comboCoins }) {
  if (mode === 'daily') { onDailyWin({ comboCoins }); return; }
  const n = currentLevel;
  const base = Math.round((7 + n * 0.4 + stars * 3) * coinMultiplier());
  const total = base + comboCoins;
  state.coins += total;
  state.stars[n] = Math.max(state.stars[n] || 0, stars);
  if (n >= state.level) state.level = n + 1;
  let bonus = '';
  const every = barnEvery();
  if (every && n % every === 0) {
    const keys = Object.keys(BOOSTERS);
    const k = keys[Math.floor(Math.random() * keys.length)];
    state.boosters[k]++;
    bonus = `Амбар принёс: ${BOOSTERS[k].icon} ${BOOSTERS[k].name}`;
  }
  save();
  sfx.win();
  setTimeout(() => sfx.coin(), 700);
  const starHtml = [0, 1, 2].map(i => `<span class="${i < stars ? '' : 'off'}">⭐</span>`).join('');
  const hintStars = stars < 3 ? 'Пройди без лишних ходов — и получишь три звезды.' : '';
  const extra = [comboCoins ? `в том числе за комбо: +${comboCoins}` : '', bonus, hintStars].filter(Boolean).join('<br>');
  openModal(`<h2>Все на свободе!</h2>
    <div class="modal-stars">${starHtml}</div>
    <div class="reward">🪙 +${total}</div>
    ${extra ? `<div class="reward-extra">${extra}</div>` : ''}
    <div class="stack">
      <button class="plank plank-big" data-act="next">Дальше <span class="sub">Уровень ${n + 1}</span></button>
      <button class="plank plank-green" data-act="farm">🌾 На ферму</button>
    </div>`, act => {
    closeModal();
    if (act === 'next') startLevel(n + 1);
    else show('farm');
  });
  bind();
}

const CONTINUE_PRICE = 40;
function onLose() {
  sfx.lose();
  const can = state.coins >= CONTINUE_PRICE;
  openModal(`<h2>Сердечки кончились</h2>
    <p>Волк напугал слишком многих. Дождись, пока он уйдёт с дороги, и только тогда выпускай животное.</p>
    <div class="stack">
      <button class="plank plank-sun" data-act="continue" ${can ? '' : 'disabled'}>❤️ +1 сердце за ${CONTINUE_PRICE} 🪙</button>
      <button class="plank" data-act="retry">Начать уровень заново</button>
      <button class="link-btn" data-act="home">В меню</button>
    </div>`, act => {
    closeModal();
    if (act === 'continue' && state.coins >= CONTINUE_PRICE) {
      state.coins -= CONTINUE_PRICE; save(); bind();
      game.continueWithHeart();
    } else if (act === 'retry') startLevel(currentLevel, mode === 'daily');
    else show('home');
  });
}

$('#btn-back').addEventListener('click', () => { sfx.click(); show('home'); });
$('#btn-restart').addEventListener('click', () => {
  sfx.click();
  if (!game || game.finished) return;
  startLevel(currentLevel, mode === 'daily');
});

// ---------- бустеры ----------
function updateBoosterBadges() {
  document.querySelectorAll('[data-booster]').forEach(b => {
    const k = b.dataset.booster;
    const badge = b.querySelector('.b-badge');
    const cnt = state.boosters[k];
    badge.textContent = cnt > 0 ? cnt : `${BOOSTERS[k].price}🪙`;
    badge.classList.toggle('price', cnt <= 0);
    b.setAttribute('aria-disabled', cnt <= 0 && state.coins < BOOSTERS[k].price ? 'true' : 'false');
  });
}

function refund(k, src) {
  if (src === 'coins') state.coins += BOOSTERS[k].price; else state.boosters[k]++;
  save(); bind();
}

let bannerOwner = '';
function setBanner(text, owner) {
  const banner = $('#banner');
  if (!text) { if (bannerOwner === owner) { banner.hidden = true; bannerOwner = ''; } return; }
  if (bannerOwner === 'remove' && owner !== 'remove') return;
  banner.hidden = false; banner.textContent = text; bannerOwner = owner;
}

function setRemoveUi(on) {
  if (game) game.setRemoveMode(on);
  document.querySelector('[data-booster="remove"]').classList.toggle('active', on);
  setBanner(on ? 'Нажми на животное, которое нужно убрать из загона' : '', 'remove');
  if (!on && game) game.emitState();
}

// Списывает бустер (или монеты за него). Возвращает false, если не хватает.
function spend(k) {
  if (state.boosters[k] > 0) { state.boosters[k]--; save(); bind(); return 'item'; }
  const price = BOOSTERS[k].price;
  if (state.coins >= price) { state.coins -= price; save(); bind(); return 'coins'; }
  toast(`Нужно ${price} 🪙 — собери урожай на ферме`);
  return false;
}

function useBooster(k) {
  if (!game) return;
  if (game.removeMode) { setRemoveUi(false); if (k === 'remove') return; }
  if (!game.canUseBooster()) return;
  if (k === 'hint') {
    if (game.hint) return;
    const src = spend(k);
    if (!src) return;
    if (!game.showHint()) { refund(k, src); toast('Сейчас никого не вывести — отмени ход или перемешай'); }
  } else if (k === 'undo') {
    if (!game.canUndo()) { toast('Отменять пока нечего'); return; }
    const src = spend(k);
    if (!src) return;
    if (!game.undo()) refund(k, src);
  } else if (k === 'shuffle') {
    const src = spend(k);
    if (!src) return;
    if (!game.shuffle()) { refund(k, src); toast('Здесь нечего перемешивать'); }
  } else if (k === 'remove') {
    if (state.boosters.remove <= 0 && state.coins < BOOSTERS.remove.price) { toast(`Нужно ${BOOSTERS.remove.price} 🪙 — собери урожай на ферме`); return; }
    // списываем только когда игрок действительно кого-то уберёт
    setRemoveUi(true);
  }
}

document.querySelectorAll('[data-booster]').forEach(btn => {
  btn.addEventListener('click', () => { sfx.click(); useBooster(btn.dataset.booster); });
});

// ---------- размеры ----------
let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    clearSpriteCache();
    if (game) game.resize();
    if (!screens.home.hidden) drawHomeArt();
  }, 120);
});

document.addEventListener('visibilitychange', () => { if (!document.hidden) bind(); });
// запрет двойного тапа-зума в iOS
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
document.addEventListener('gesturestart', e => e.preventDefault());

setInterval(() => { if (!screens.home.hidden) $('#farm-dot').hidden = !farmHasNews(); }, 5000);

if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!screens.home.hidden) drawHomeArt(); });
show('home');

// ---------- автообновление ----------
// Новая версия скачивается service worker'ом в фоне целиком. Включаем её, когда игрок
// не посреди уровня: на главном экране или на ферме. Прогресс в localStorage не теряется.
function isSafeMoment() {
  if (!$('#modal').hidden) return false;
  if (!screens.play.hidden && game && !game.finished) return false;
  return screens.play.hidden;
}

function applyUpdateIfSafe() {
  if (!waitingWorker || !isSafeMoment()) return;
  toast('Загружаем новую версию игры…');
  waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  waitingWorker = null;
}

async function setupUpdates() {
  if (!('serviceWorker' in navigator) || VERSION === '__BUILD__') return; // исходники без сборки — без SW
  let controller = navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // при самой первой установке (контроллера ещё не было) перезагружать нечего
    const hadController = !!controller;
    controller = navigator.serviceWorker.controller;
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });
  let reg;
  try {
    reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
  } catch { return; }
  const track = w => {
    if (!w) return;
    const ready = () => { if (w.state === 'installed' && navigator.serviceWorker.controller) { waitingWorker = w; applyUpdateIfSafe(); } };
    w.addEventListener('statechange', ready);
    ready();
  };
  track(reg.waiting);
  track(reg.installing);
  reg.addEventListener('updatefound', () => track(reg.installing));
  const check = () => { if (navigator.onLine !== false) reg.update().catch(() => {}); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  window.addEventListener('online', check);
  setInterval(check, 30 * 60 * 1000);
}
setupUpdates();
