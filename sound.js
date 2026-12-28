'use strict';

const Sound = (() => {
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];
  const BASS = [130.81, 196, 220, 196, 174.61, 196, 146.83, 196];
  let audio = null, beat = 0;
  let muted = false;
  try { muted = localStorage.getItem('muted') === '1'; } catch {}

  function unlock() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audio = audio || new Ctx();
    if (audio.state !== 'running') audio.resume();
  }

  function tone(freq, { at = 0, dur = .15, vol = .18, type = 'sine', to } = {}) {
    if (!audio || muted) return;
    const t = audio.currentTime + at;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + .012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + dur + .02);
  }

  const melody = (notes, gap, opts) => notes.forEach((f, i) => tone(f, { ...opts, at: i * gap }));

  return {
    unlock,
    click: () => tone(880, { dur: .08, to: 1320 }),
    start: () => melody([523.25, 659.25, 783.99], .07, { dur: .14 }),
    turn: () => tone(420, { dur: .07, vol: .09, type: 'triangle', to: 620 }),
    eat(n) {
      const f = SCALE[(n - 1) % SCALE.length];
      tone(f, { dur: .16 });
      tone(f * 2, { at: .05, dur: .22, vol: .08 });
    },
    level: () => melody([659.25, 783.99, 1046.5, 1318.51], .075, { dur: .2, vol: .14, type: 'triangle' }),
    pulse() {
      if (beat++ % 2) return;
      tone(BASS[(beat >> 1) % BASS.length], { dur: .18, vol: .1 });
    },
    lose: () => melody([392, 329.63, 261.63, 196], .14, { dur: .28, type: 'triangle' }),
    win() {
      melody([523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51], .11, { dur: .24, type: 'triangle' });
      melody([261.63, 329.63, 392], .22, { dur: .5, vol: .1 });
    },
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      try { localStorage.setItem('muted', muted ? '1' : '0'); } catch {}
      return muted;
    },
  };
})();
