// All sound is synthesized with WebAudio: no audio files, no network. A tiny helper plays
// short tones; each game sound is a few of them layered.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx === null) {
      try {
        const AC = window.AudioContext ?? window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, start, duration, type, volume, slideTo) {
    if (muted) return;
    const audio = ensure();
    if (audio === null) return;
    const t0 = audio.currentTime + start;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + duration);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(audio.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    /** Soft footstep tick. */
    step() {
      tone(140, 0, 0.05, 'triangle', 0.03);
    },
    /** Two-note firefly chime, pitch rising with the combo. */
    pickup(combo) {
      const base = 660 + Math.min(combo, 12) * 24;
      tone(base, 0, 0.12, 'sine', 0.09);
      tone(base * 1.5, 0.06, 0.16, 'sine', 0.07);
    },
    /** Dull thud for bumping a hedge. */
    bump() {
      tone(90, 0, 0.09, 'square', 0.04, 60);
    },
    /** Low buzz for a wisp sting, with a time-penalty sting. */
    sting() {
      tone(220, 0, 0.28, 'sawtooth', 0.06, 110);
      tone(440, 0.05, 0.2, 'sine', 0.05, 330);
    },
    /** Rising arpeggio for clearing a level. */
    levelWin() {
      [523, 659, 784, 1047].forEach((freq, i) => tone(freq, i * 0.09, 0.22, 'sine', 0.09));
    },
    /** Longer fanfare for finishing the whole maze. */
    gameWin() {
      [523, 659, 784, 1047, 784, 1047, 1319].forEach((freq, i) => tone(freq, i * 0.11, 0.3, 'sine', 0.09));
    },
    /** Soft chime when the keeper reaches the gate. */
    gate() {
      tone(880, 0, 0.4, 'sine', 0.06, 1175);
    },
  };
}
