// Оформления загона (покупаются в лавке на ферме). Цвета читает game.js при отрисовке поля.
// barn — крыша сарая [светлый скат, тёмный скат, отделка]; ambient — кто летает над полем.
import { state } from './store.js';

export const THEMES = {
  classic: {
    name: 'Летний луг', icon: '🌿', cost: 0,
    barn: ['#d9503f', '#b23a2e', '#f7efe2'], ambient: 'butterfly',
    meadow: ['#a8dc82', '#8ccc6a'], board: '#6fb552', tiles: ['#83c963', '#79bf5a'], shadow: 'rgba(60,110,40,0.25)',
    grass: 'rgba(70,140,50,0.35)', flowers: ['#fff6c9', '#ffd1dc', '#ffffff', '#ffe27a'], flowerMid: '#f2b33d',
    fence: ['#8a5a35', '#c48a55'], post: ['#7a4c2c', '#d39a62', '#e8b886'], lane: 'rgba(214,176,112,0.55)', mud: ['#7a5435', '#94683f'],
  },
  spring: {
    name: 'Цветущий сад', icon: '🌸', cost: 700,
    barn: ['#e8708a', '#c4506c', '#fff4f7'], ambient: 'petal',
    meadow: ['#c4ec9e', '#a6dc84'], board: '#86c86a', tiles: ['#a3da84', '#98d27a'], shadow: 'rgba(70,120,50,0.22)',
    grass: 'rgba(80,150,60,0.3)', flowers: ['#ffc2d9', '#ffe0ec', '#ffffff', '#f7a6c8'], flowerMid: '#ff7fae',
    fence: ['#8f5d6a', '#d99aa8'], post: ['#7c4a58', '#e3a9b6', '#f6d0d9'], lane: 'rgba(232,190,170,0.6)', mud: ['#7a5435', '#94683f'],
  },
  autumn: {
    name: 'Золотая осень', icon: '🍁', cost: 1000,
    barn: ['#b5532f', '#8e3d21', '#f3e1c2'], ambient: 'leaf',
    meadow: ['#e9c46a', '#d9a648'], board: '#b9923f', tiles: ['#cfae55', '#c5a24b'], shadow: 'rgba(110,70,20,0.25)',
    grass: 'rgba(150,90,30,0.35)', flowers: ['#e76f51', '#f4a261', '#c0392b', '#ffd27a'], flowerMid: '#8a4b1f',
    fence: ['#6e3f22', '#a86a3c'], post: ['#5c331b', '#b97b48', '#d9a36f'], lane: 'rgba(150,100,50,0.45)', mud: ['#5e3d22', '#7a5230'],
  },
  winter: {
    name: 'Зимняя сказка', icon: '❄️', cost: 1500,
    barn: ['#c8473a', '#a1352b', '#ffffff'], ambient: 'snow', snowRoof: true,
    meadow: ['#eef6fb', '#d6e8f3'], board: '#9fc0d6', tiles: ['#c6dcea', '#bad3e4'], shadow: 'rgba(60,90,120,0.22)',
    grass: 'rgba(120,160,190,0.4)', flowers: ['#ffffff', '#e3f2ff', '#cfe8ff', '#ffffff'], flowerMid: '#9cc7e8',
    fence: ['#5b6f84', '#8fa6bd'], post: ['#4a5c70', '#a9bfd4', '#dbe8f3'], lane: 'rgba(255,255,255,0.65)', mud: ['#5d6f80', '#7d92a6'],
  },
  night: {
    name: 'Звёздная ночь', icon: '🌙', cost: 2200,
    barn: ['#7c3a3f', '#5c2a2f', '#cfc6e6'], ambient: 'firefly', lantern: true,
    meadow: ['#2c4a5e', '#1e3446'], board: '#2f5a4f', tiles: ['#3f6f5f', '#386656'], shadow: 'rgba(0,10,20,0.4)',
    grass: 'rgba(120,180,160,0.25)', flowers: ['#fff7a8', '#ffe066', '#fffbe0', '#d6f5ff'], flowerMid: '#fff3b0',
    fence: ['#2b2a3a', '#5d5677'], post: ['#24233a', '#6e6890', '#a29cc4'], lane: 'rgba(120,110,150,0.45)', mud: ['#1e2a2a', '#33403d'],
  },
  candy: {
    name: 'Карамельная', icon: '🍭', cost: 3000,
    barn: ['#9be3d0', '#6cc7b1', '#ffffff'], ambient: 'butterfly',
    meadow: ['#ffd6ec', '#f8bde0'], board: '#c99be0', tiles: ['#e3c4f2', '#d8b5ea'], shadow: 'rgba(120,60,120,0.22)',
    grass: 'rgba(200,110,170,0.35)', flowers: ['#ffffff', '#9be7ff', '#fff59d', '#b9f6ca'], flowerMid: '#ff6fae',
    fence: ['#a0477a', '#ff8cc6'], post: ['#8a3a68', '#ffb3da', '#ffe0f0'], lane: 'rgba(255,255,255,0.55)', mud: ['#7b4a6e', '#9a6489'],
  },
};

export function currentTheme() {
  const k = state.themes && state.themes.current;
  return THEMES[k] || THEMES.classic;
}
