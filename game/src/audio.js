// Sound, synthesised and nothing else: a WebAudio engine hum whose pitch follows the
// player's speed, a filtered-noise skid while drifting, and short beeps for the countdown
// and each lap. Everything is guarded, so a browser with no audio (or a screenshot run)
// plays the same game in silence, and nothing is fetched over the network.

export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineGain = null;
  let skidSource = null;
  let skidGain = null;
  let skidFilter = null;
  let ready = false;

  function ensure() {
    if (ready) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      context = new AC();
      engineOsc = context.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      const engineFilter = context.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 700;
      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(context.destination);
      engineOsc.start();

      const length = context.sampleRate;
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      skidSource = context.createBufferSource();
      skidSource.buffer = buffer;
      skidSource.loop = true;
      skidFilter = context.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 900;
      skidGain = context.createGain();
      skidGain.gain.value = 0;
      skidSource.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(context.destination);
      skidSource.start();
      ready = true;
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, seconds, when) {
    if (!ready) return;
    try {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = context.currentTime + (when || 0);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start(t);
      osc.stop(t + seconds + 0.05);
    } catch {
      // A beep that cannot sound is dropped; the race goes on.
    }
  }

  return {
    /** Call from a user gesture (start, key press): browsers only allow audio after one. */
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    /** Each frame: the hum follows speed, the skid follows the drift. */
    update(speed, drifting, racing) {
      if (!ready) return;
      try {
        const target = racing ? 0.045 + Math.min(0.05, Math.abs(speed) * 0.00009) : 0;
        engineGain.gain.setTargetAtTime(target, context.currentTime, 0.08);
        engineOsc.frequency.setTargetAtTime(55 + Math.abs(speed) * 0.22, context.currentTime, 0.08);
        skidGain.gain.setTargetAtTime(drifting && racing ? 0.05 : 0, context.currentTime, 0.05);
      } catch {
        // Audio state is never allowed to stop the game.
      }
    },
    countdownLight(index) {
      beep(440, 0.14, 0);
    },
    go() {
      beep(880, 0.35, 0);
    },
    lap() {
      beep(660, 0.12, 0);
      beep(990, 0.18, 0.12);
    },
    boost() {
      beep(520, 0.1, 0);
      beep(780, 0.14, 0.08);
    },
  };
}
