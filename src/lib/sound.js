// Kiçik səs effektləri — Web Audio ilə sintez olunur, heç bir fayl yüklənmir
let ctx = null;
let enabled = true;

export const setSoundEnabled = (on) => {
  enabled = on;
};

function audio() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

// Taxta "tık" səsi: süzgəcdən keçmiş qısa küy
function knock(c, t, freq, dur, gain) {
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const src = c.createBufferSource();
  src.buffer = buf;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq;
  bp.Q.value = 4;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(bp).connect(g).connect(c.destination);
  src.start(t);
}

function tone(c, t, freq, dur, gain = 0.12, type = 'triangle') {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

// force: ayarlarda səsi yoxlamaq üçün — səs hələ yadda saxlanmayıbsa belə çalınır
export function playSound(name, { force = false } = {}) {
  if (!enabled && !force) return;
  try {
    const c = audio();
    if (!c) return;
    const t = c.currentTime + 0.01;
    switch (name) {
      case 'select':
        knock(c, t, 2200, 0.03, 0.25);
        break;
      case 'move':
        knock(c, t, 1100, 0.08, 0.9);
        break;
      case 'capture':
        knock(c, t, 650, 0.1, 1.2);
        knock(c, t + 0.05, 1500, 0.05, 0.6);
        break;
      case 'king':
        tone(c, t, 660, 0.16);
        tone(c, t + 0.1, 990, 0.28);
        break;
      case 'win':
        [523, 659, 784, 1047].forEach((f, i) => tone(c, t + i * 0.11, f, 0.3, 0.14));
        break;
      case 'lose':
        [440, 370, 294].forEach((f, i) => tone(c, t + i * 0.16, f, 0.35, 0.12, 'sine'));
        break;
      case 'draw':
        tone(c, t, 523, 0.25, 0.1, 'sine');
        tone(c, t + 0.18, 523, 0.3, 0.1, 'sine');
        break;
      case 'start': // onlayn rəqib tapıldı
        tone(c, t, 523, 0.14, 0.12);
        tone(c, t + 0.09, 784, 0.24, 0.12);
        break;
      case 'notify': // heç-heçə və ya revanş təklifi
        tone(c, t, 880, 0.2, 0.08, 'sine');
        break;
      default:
        break;
    }
  } catch {
    /* səs mümkün deyil */
  }
}
