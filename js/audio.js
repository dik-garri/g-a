// Синтезированные звуки (WebAudio) — без внешних файлов.
let ac = null;
let master = null;
let enabled = true;

export function setSoundEnabled(v) { enabled = v; }

export function unlockAudio() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = 0.55;
    master.connect(ac.destination);
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}

function voice({ freq = 440, to = null, type = 'sine', dur = 0.2, vol = 0.25, delay = 0, vib = 0, vibRate = 0, lp = 0, attack = 0.01 }) {
  if (!enabled || !ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  if (vib) {
    const lfo = ac.createOscillator();
    const lg = ac.createGain();
    lfo.frequency.value = vibRate; lg.gain.value = vib;
    lfo.connect(lg); lg.connect(osc.frequency);
    lfo.start(t0); lfo.stop(t0 + dur + 0.05);
  }
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  let node = osc;
  if (lp) {
    const f = ac.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = lp;
    osc.connect(f); node = f;
  }
  node.connect(g); g.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

const jitter = (v, p = 0.08) => v * (1 + (Math.random() * 2 - 1) * p);

export const sfx = {
  sheep() { voice({ freq: jitter(480), to: 430, type: 'sawtooth', dur: 0.38, vol: 0.13, vib: 45, vibRate: 28, lp: 1800, attack: 0.03 }); },
  goat() { voice({ freq: jitter(620), to: 560, type: 'sawtooth', dur: 0.3, vol: 0.12, vib: 70, vibRate: 34, lp: 2200, attack: 0.02 }); },
  cow() { voice({ freq: jitter(150), to: 115, type: 'sawtooth', dur: 0.6, vol: 0.18, lp: 700, attack: 0.08 }); },
  chicken() {
    voice({ freq: jitter(900), to: 700, type: 'square', dur: 0.07, vol: 0.06, lp: 2500 });
    voice({ freq: jitter(1000), to: 760, type: 'square', dur: 0.09, vol: 0.06, lp: 2500, delay: 0.09 });
  },
  pig() { voice({ freq: jitter(260), to: 150, type: 'sawtooth', dur: 0.22, vol: 0.14, vib: 60, vibRate: 40, lp: 900 }); },
  wake() { voice({ freq: 300, to: 600, type: 'triangle', dur: 0.18, vol: 0.12 }); },
  step() { voice({ freq: jitter(220, 0.2), to: 120, type: 'triangle', dur: 0.06, vol: 0.07 }); },
  bump() {
    voice({ freq: 130, to: 60, type: 'square', dur: 0.18, vol: 0.14, lp: 500 });
    voice({ freq: 90, to: 50, type: 'sine', dur: 0.25, vol: 0.2 });
  },
  combo(n) {
    const base = 520 * Math.pow(1.06, Math.min(n, 12));
    voice({ freq: base, type: 'triangle', dur: 0.12, vol: 0.07 });
    voice({ freq: base * 1.5, type: 'triangle', dur: 0.16, vol: 0.05, delay: 0.06 });
  },
  coin() {
    voice({ freq: 988, type: 'square', dur: 0.08, vol: 0.05, lp: 3000 });
    voice({ freq: 1319, type: 'square', dur: 0.18, vol: 0.05, lp: 3000, delay: 0.07 });
  },
  poof() { voice({ freq: 700, to: 120, type: 'sine', dur: 0.3, vol: 0.15 }); },
  shuffle() { for (let i = 0; i < 5; i++) voice({ freq: 400 + i * 120, type: 'triangle', dur: 0.08, vol: 0.06, delay: i * 0.05 }); },
  hint() { voice({ freq: 880, to: 1320, type: 'sine', dur: 0.25, vol: 0.08 }); },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => voice({ freq: f, type: 'triangle', dur: 0.3, vol: 0.12, delay: i * 0.12 }));
    voice({ freq: 1568, type: 'sine', dur: 0.6, vol: 0.06, delay: 0.5 });
  },
  lose() { [392, 330, 262].forEach((f, i) => voice({ freq: f, type: 'triangle', dur: 0.35, vol: 0.12, delay: i * 0.18 })); },
  click() { voice({ freq: 660, type: 'triangle', dur: 0.05, vol: 0.06 }); },
  duck() {
    voice({ freq: jitter(520), to: 380, type: 'square', dur: 0.09, vol: 0.07, lp: 1400 });
    voice({ freq: jitter(500), to: 360, type: 'square', dur: 0.11, vol: 0.07, lp: 1400, delay: 0.11 });
  },
  wolf() {
    voice({ freq: 110, to: 80, type: 'sawtooth', dur: 0.5, vol: 0.16, vib: 25, vibRate: 30, lp: 600 });
    voice({ freq: 420, to: 700, type: 'triangle', dur: 0.18, vol: 0.08, delay: 0.05 });
  },
  splash() {
    voice({ freq: 300, to: 90, type: 'sine', dur: 0.25, vol: 0.14 });
    voice({ freq: 900, to: 400, type: 'triangle', dur: 0.12, vol: 0.04, delay: 0.04 });
  },
  barn() { voice({ freq: jitter(260, 0.12), to: 170, type: 'triangle', dur: 0.08, vol: 0.045 }); },
  undo() { voice({ freq: 700, to: 420, type: 'triangle', dur: 0.16, vol: 0.08 }); },
  harvest() { [660, 880, 1100].forEach((f, i) => voice({ freq: f, type: 'triangle', dur: 0.12, vol: 0.07, delay: i * 0.06 })); },
};

export function voiceOf(type) {
  return sfx[type] || sfx.sheep;
}
