import { clamp, lerp, easeInOutCubic, easeOutCubic, smoothstep } from './math.js';

/**
 * Shot-list camera director supporting explicit holds, hard cuts,
 * snappy whip-pan/crash-zooms, slow drifts, FOV changes, Dutch tilt, and deterministic micro-shakes.
 */
export function evaluateCameraShots(shots, t, camera, shakes = []) {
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

  const curTargetDrift = cur.targetDrift ?? [0, 0, 0];
  const prevTargetDrift = prev.targetDrift ?? [0, 0, 0];
  const tx = lerp(
    prev.target[0] + prevTargetDrift[0] * clamp(prevHold / 8, 0, 1),
    cur.target[0] + curTargetDrift[0] * driftU,
    k
  );
  const ty = lerp(
    prev.target[1] + prevTargetDrift[1] * clamp(prevHold / 8, 0, 1),
    cur.target[1] + curTargetDrift[1] * driftU,
    k
  );
  const tz = lerp(
    prev.target[2] + prevTargetDrift[2] * clamp(prevHold / 8, 0, 1),
    cur.target[2] + curTargetDrift[2] * driftU,
    k
  );

  const fov = lerp(prev.fov ?? 40, cur.fov ?? 40, k);
  const roll = lerp(prev.roll ?? 0, cur.roll ?? 0, k);

  // Subtle deterministic neo-noir handheld float
  let shakeX = Math.sin(t * 1.15) * 0.012;
  let shakeY = Math.cos(t * 0.9) * 0.009;

  for (let i = 0; i < shakes.length; i++) {
    const s = shakes[i];
    if (t >= s.start && t <= s.end) {
      const env = 1 - smoothstep(s.start, s.end, t);
      const amp = s.amp ?? 0.06;
      const freq = s.freq ?? 55;
      shakeX += Math.sin(t * freq) * amp * env;
      shakeY += Math.cos(t * (freq * 1.13)) * amp * 0.85 * env;
    }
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
