// All sound is synthesized with plain WebAudio oscillators — no audio files,
// no network. The context is created on the first user gesture, so loading
// the page never makes a sound, and every call is safe before that.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function unlock() {
    if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
  }

  /** One oscillator note: frequency slides from `from` to `to` over `seconds`. */
  function tone(from, to, seconds, kind, when = 0, loud = 1) {
    if (!ensure() || muted) return;
    try {
      const start = context.currentTime + when;
      const voice = context.createOscillator();
      const gain = context.createGain();
      voice.type = kind;
      voice.frequency.setValueAtTime(from, start);
      voice.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.5 * loud, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      voice.connect(gain);
      gain.connect(master);
      voice.start(start);
      voice.stop(start + seconds + 0.05);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  return {
    unlock,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** Two quick descending clucks. */
    gobble() {
      tone(620, 300, 0.09, 'square', 0, 0.7);
      tone(540, 260, 0.11, 'square', 0.1, 0.7);
    },
    pickup() {
      tone(880, 1320, 0.1, 'sine', 0, 0.9);
    },
    feather() {
      tone(660, 990, 0.12, 'sine', 0, 0.9);
      tone(990, 1480, 0.14, 'sine', 0.1, 0.9);
    },
    hit() {
      tone(180, 55, 0.28, 'sawtooth', 0, 1);
    },
    stumble() {
      tone(320, 140, 0.16, 'triangle', 0, 0.8);
    },
    dash() {
      tone(300, 900, 0.16, 'sine', 0, 0.6);
    },
    throwKnife() {
      tone(900, 320, 0.18, 'sawtooth', 0, 0.35);
    },
    win() {
      [523, 659, 784, 1047].forEach((note, index) => tone(note, note, 0.22, 'triangle', index * 0.13, 0.9));
    },
    lose() {
      [392, 330, 262, 196].forEach((note, index) => tone(note, note * 0.94, 0.26, 'sawtooth', index * 0.16, 0.6));
    },
  };
}
