// Cogs & Cats — effects and sound. Card slide/flip/snap animations run on the same
// canvas the renderer paints (fx holds a list of live animations the renderer draws last),
// and WebAudio beeps give each action weight. No assets: every sound is synthesised.

let audioContext = null;

function ctx() {
  if (audioContext === null) {
    try {
      audioContext = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      audioContext = null;
    }
  }
  return audioContext;
}

/** A short synthesised blip: a tone with a quick decay envelope. */
export function blip(freq, duration = 0.12, type = 'triangle', gain = 0.08) {
  const ac = ctx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(gain, ac.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + duration);
  osc.connect(amp).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + duration);
}

export const SOUND = {
  deal: () => blip(320, 0.08, 'square', 0.05),
  play: () => blip(440, 0.12),
  snap: () => { blip(520, 0.07, 'square'); setTimeout(() => blip(780, 0.1), 60); },
  combo: () => { blip(523, 0.09); setTimeout(() => blip(659, 0.09), 70); setTimeout(() => blip(880, 0.14), 140); },
  score: () => blip(660, 0.18, 'sine', 0.1),
  win: () => [0, 120, 240, 420].forEach((ms, i) => setTimeout(() => blip([523, 659, 784, 1046][i], 0.22, 'triangle', 0.1), ms)),
  loss: () => [0, 160, 340].forEach((ms, i) => setTimeout(() => blip([392, 311, 233][i], 0.3, 'sawtooth', 0.07), ms)),
};

/**
 * Live animations. Each fx: { kind, x, y, t, dur, draw(g, fx) } — t advances with the
 * game loop's dt; the renderer draws them after the table. `done` flags removal.
 */
export function createFx() {
  const live = [];

  function update(dt) {
    for (const fx of live) {
      fx.t += dt;
      if (fx.t >= fx.dur) fx.done = true;
    }
    for (let i = live.length - 1; i >= 0; i -= 1) if (live[i].done) live.splice(i, 1);
  }

  /** A card sliding from a hand into a lane, then snapping down. */
  function slideCard(from, to, draw) {
    live.push({ kind: 'slide', from, to, t: 0, dur: 0.35, draw, done: false });
    SOUND.play();
  }

  /** A "+2 COMBO" flare over a lane. */
  function comboFlare(x, y, text) {
    live.push({ kind: 'flare', x, y, t: 0, dur: 0.9, text, done: false });
    SOUND.combo();
  }

  /** A "POINT!" pop on the lane that scored. */
  function scorePop(x, y, text) {
    live.push({ kind: 'flare', x, y, t: 0, dur: 1.0, text, done: false });
    SOUND.score();
  }

  /** Confetti burst for the win screen. */
  function confetti(width, height) {
    for (let i = 0; i < 60; i += 1) {
      live.push({
        kind: 'confetti',
        x: Math.random() * width, y: -20 - Math.random() * height * 0.5,
        vx: (Math.random() - 0.5) * 60, vy: 120 + Math.random() * 160,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 6,
        colour: ['#f2b23c', '#5aa7e8', '#57c46b', '#ef7fb2'][i % 4],
        t: 0, dur: 2.5 + Math.random(), done: false,
      });
    }
    SOUND.win();
  }

  function clear() { live.length = 0; }

  return { live, update, slideCard, comboFlare, scorePop, confetti, clear };
}
