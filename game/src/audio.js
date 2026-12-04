// CHAINFALL — audio.js
// One job: synthesized sound effects. A lazily created WebAudio context, no
// audio files, no network. Every game event maps to one short synth phrase
// (spec section 9). Mute silences everything without touching game state.

export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    bombTickClock: 0,
  };
  return audio;
}

function ensureCtx(audio) {
  if (audio.muted) return null;
  try {
    if (!audio.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audio.ctx = new AC();
    }
    if (audio.ctx.state === 'suspended') void audio.ctx.resume();
    return audio.ctx;
  } catch {
    return null;
  }
}

function tone(ctx, freq, startAt, dur, type, vol, slideTo) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, startAt);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), startAt + dur);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(vol || 0.12, startAt + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + dur + 0.05);
}

// event: 'accept' | 'reject' | 'chainUp' | 'bombTick' | 'break' | 'click' | 'win'
export function playEvent(audio, event) {
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  const now = ctx.currentTime + 0.01;
  switch (event) {
    case 'accept':
      tone(ctx, 660, now, 0.075, 'sine', 0.12);
      tone(ctx, 880, now + 0.11, 0.075, 'sine', 0.12);
      break;
    case 'reject':
      tone(ctx, 110, now, 0.12, 'sawtooth', 0.10);
      break;
    case 'chainUp':
      [523, 659, 784, 1047].forEach((f, i) => tone(ctx, f, now + i * 0.09, 0.07, 'sine', 0.11));
      break;
    case 'bombTick':
      tone(ctx, 900, now, 0.035, 'triangle', 0.10);
      break;
    case 'break':
      tone(ctx, 392, now, 0.26, 'sawtooth', 0.10, 196);
      break;
    case 'click':
      tone(ctx, 440, now, 0.04, 'sine', 0.08);
      break;
    case 'win':
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone(ctx, f, now + i * 0.1, 0.12, 'sine', 0.11));
      break;
    default:
      break;
  }
}

export function setMuted(audio, muted) {
  audio.muted = !!muted;
  if (audio.ctx && audio.muted) {
    try { void audio.ctx.suspend(); } catch { /* ignore */ }
  } else if (audio.ctx && !audio.muted) {
    try { void audio.ctx.resume(); } catch { /* ignore */ }
  }
}
