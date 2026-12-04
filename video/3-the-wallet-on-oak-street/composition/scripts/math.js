/**
 * Deterministic math, easing, and keyframe utilities for HyperFrames Three.js.
 * Zero Math.random() or wall-clock calls.
 */

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t) {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

export function easeInCubic(t) {
  const u = clamp(t, 0, 1);
  return u * u * u;
}

export function easeInOutCubic(t) {
  const u = clamp(t, 0, 1);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

export function easeOutBack(t, s = 1.70158) {
  const u = clamp(t, 0, 1) - 1;
  return 1 + (s + 1) * u * u * u + s * u * u;
}

export function easeOutElastic(t) {
  const u = clamp(t, 0, 1);
  if (u === 0 || u === 1) return u;
  const c4 = (2 * Math.PI) / 3;
  return Math.pow(2, -10 * u) * Math.sin((u * 10 - 0.75) * c4) + 1;
}

/** Deterministic hash in [0, 1) from integer or float seed */
export function seededRandom(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Windowed pop-in / pop-out scale helper:
 * Pops in with overshoot over [start, start + inDur], holds at 1, pops out over [end - outDur, end].
 */
export function popWindow(t, start, end, inDur = 0.35, outDur = 0.25) {
  if (t < start || t >= end) return 0;
  if (t < start + inDur) {
    return Math.max(0, easeOutBack((t - start) / inDur, 2.1));
  }
  if (t > end - outDur) {
    return Math.max(0, 1 - easeInCubic((t - (end - outDur)) / outDur));
  }
  return 1;
}

/**
 * Evaluate a piecewise-linear / eased track of [time, value] or [time, value, easeFn] keyframes.
 */
export function evalTrack(keys, t) {
  if (!keys.length) return 0;
  if (t <= keys[0][0]) return keys[0][1];
  const last = keys[keys.length - 1];
  if (t >= last[0]) return last[1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i];
    const [t1, v1, ease = easeInOutCubic] = keys[i + 1];
    if (t >= t0 && t <= t1) {
      const u = t1 === t0 ? 1 : (t - t0) / (t1 - t0);
      return lerp(v0, v1, ease(u));
    }
  }
  return last[1];
}

/**
 * Evaluate a 3-vector track of [time, [x,y,z], easeFn?]
 */
export function evalVec3Track(keys, t, out = [0, 0, 0]) {
  if (!keys.length) return out;
  if (t <= keys[0][0]) {
    out[0] = keys[0][1][0];
    out[1] = keys[0][1][1];
    out[2] = keys[0][1][2];
    return out;
  }
  const last = keys[keys.length - 1];
  if (t >= last[0]) {
    out[0] = last[1][0];
    out[1] = last[1][1];
    out[2] = last[1][2];
    return out;
  }
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i];
    const [t1, v1, ease = easeInOutCubic] = keys[i + 1];
    if (t >= t0 && t <= t1) {
      const k = ease(t1 === t0 ? 1 : (t - t0) / (t1 - t0));
      out[0] = lerp(v0[0], v1[0], k);
      out[1] = lerp(v0[1], v1[1], k);
      out[2] = lerp(v0[2], v1[2], k);
      return out;
    }
  }
  return out;
}

/**
 * Returns [0..1] speech activity for lip-flap & energetic head/hand micro-accents.
 */
export function getSpeechEnergy(windows, t) {
  // Binary search for efficiency
  let lo = 0;
  let hi = windows.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const [s, e] = windows[mid];
    if (t < s) {
      hi = mid - 1;
    } else if (t > e) {
      lo = mid + 1;
    } else {
      // Inside speech window: modulate deterministically at ~11 Hz syllable cadence
      const env = smoothstep(s, s + 0.05, t) * (1 - smoothstep(e - 0.05, e, t));
      const syllable = 0.5 + 0.5 * Math.sin(t * 28.0 + Math.sin(t * 11.3) * 1.4);
      return env * (0.35 + 0.65 * syllable);
    }
  }
  return 0;
}

/**
 * Smoothed talk-envelope over +-0.35s so arm gestures stay fluid across
 * tiny inter-word gaps and only relax smoothly during real pauses (> 0.6s).
 */
export function getTalkEnvelope(windows, t) {
  for (let i = 0; i < windows.length; i++) {
    const [s, e] = windows[i];
    if (t >= s - 0.35 && t <= e + 0.35) {
      const inEnv = smoothstep(s - 0.35, s + 0.1, t);
      const outEnv = 1 - smoothstep(e - 0.1, e + 0.35, t);
      return Math.min(inEnv, outEnv);
    }
  }
  return 0;
}

/**
 * Word-accurate speech state from WORD_TIMINGS: [start, end, shape, stressed].
 * Returns { energy, shape, stressed, wordIndex }.
 */
export function getWordSpeechState(wordTimings, t) {
  let lo = 0;
  let hi = wordTimings.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const [s, e, shape, stressed] = wordTimings[mid];
    if (t < s) {
      hi = mid - 1;
    } else if (t > e) {
      lo = mid + 1;
    } else {
      const dur = Math.max(0.06, e - s);
      const u = (t - s) / dur;
      const env = Math.sin(u * Math.PI);
      const syllable = 0.6 + 0.4 * Math.sin(t * 26.0 + mid * 1.7);
      return {
        energy: clamp(env * syllable * (stressed ? 1.25 : 0.95), 0, 1.25),
        shape,
        stressed: stressed === 1,
        wordIndex: mid,
      };
    }
  }
  return { energy: 0, shape: 0, stressed: false, wordIndex: -1 };
}
