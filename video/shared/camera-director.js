import { clamp, lerp, easeInOutCubic, easeOutBack, easeOutCubic, smoothstep } from './math.js';

/**
 * Shot-list camera director supporting explicit holds, hard cuts,
 * snappy 0.35s whip-pan/crash-zooms, slow drifts, FOV changes, Dutch tilt, and micro-shake.
 *
 * Each shot: {
 *   start: number,
 *   pos: [x, y, z],
 *   target: [x, y, z],
 *   fov?: number,          // default 40
 *   roll?: number,         // Dutch tilt in radians, default 0
 *   trans?: 'cut' | 'ease' | 'whip', // how to enter this shot
 *   transDur?: number,     // transition duration in seconds (default 0.35 for whip, 0.8 for ease)
 *   drift?: [dx, dy, dz],  // optional gentle camera push/drift during hold
 * }
 */
export function evaluateCameraShots(shots, t, camera) {
  if (!shots.length) return;

  let idx = 0;
  for (let i = 0; i < shots.length; i++) {
    if (t >= shots[i].start) idx = i;
    else break;
  }

  const cur = shots[idx];
  const prev = idx > 0 ? shots[idx - 1] : cur;

  const transType = cur.trans ?? 'ease';
  const transDur = cur.transDur ?? (transType === 'whip' ? 0.35 : transType === 'cut' ? 0 : 0.85);
  const elapsed = t - cur.start;

  let k = 1;
  if (transType !== 'cut' && transDur > 0 && elapsed < transDur) {
    const u = clamp(elapsed / transDur, 0, 1);
    k = transType === 'whip' ? easeOutCubic(u) : easeInOutCubic(u);
  }

  // Prev shot's end-of-hold drift
  const prevHold = Math.max(0, cur.start - prev.start);
  const prevDrift = prev.drift ?? [0, 0, 0];
  const p0 = [
    prev.pos[0] + prevDrift[0] * clamp(prevHold / 8, 0, 1),
    prev.pos[1] + prevDrift[1] * clamp(prevHold / 8, 0, 1),
    prev.pos[2] + prevDrift[2] * clamp(prevHold / 8, 0, 1),
  ];

  const curDrift = cur.drift ?? [0, 0, 0];
  const driftU = clamp(elapsed / 8, 0, 1);
  const p1 = [
    cur.pos[0] + curDrift[0] * driftU,
    cur.pos[1] + curDrift[1] * driftU,
    cur.pos[2] + curDrift[2] * driftU,
  ];

  const px = lerp(p0[0], p1[0], k);
  const py = lerp(p0[1], p1[1], k);
  const pz = lerp(p0[2], p1[2], k);

  const tx = lerp(prev.target[0], cur.target[0], k);
  const ty = lerp(prev.target[1], cur.target[1], k);
  const tz = lerp(prev.target[2], cur.target[2], k);

  const fov = lerp(prev.fov ?? 40, cur.fov ?? 40, k);
  const roll = lerp(prev.roll ?? 0, cur.roll ?? 0, k);

  // Subtle deterministic micro-handheld float
  let shakeX = Math.sin(t * 1.15) * 0.03;
  let shakeY = Math.cos(t * 0.9) * 0.02;

  // Impact micro-shakes: Dave's landing (0.45-0.80s) & Glass wall bonk (294.2-294.7s)
  if (t >= 0.45 && t <= 0.80) {
    const env = 1 - smoothstep(0.45, 0.80, t);
    shakeX += Math.sin(t * 58) * 0.09 * env;
    shakeY += Math.cos(t * 64) * 0.11 * env;
  }
  if (t >= 294.2 && t <= 294.75) {
    const env = 1 - smoothstep(294.2, 294.75, t);
    shakeX += Math.sin(t * 62) * 0.12 * env;
    shakeY += Math.cos(t * 54) * 0.08 * env;
  }

  camera.position.set(px + shakeX, py + shakeY, pz);
  camera.lookAt(tx, ty, tz);
  if (Math.abs(roll) > 0.0001) {
    camera.rotation.z += roll;
  }
  if (Math.abs(camera.fov - fov) > 0.05) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}
