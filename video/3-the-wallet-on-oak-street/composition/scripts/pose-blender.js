import { clamp, lerp, easeInOutCubic } from './math.js';

/**
 * Sign-safe arm helper: handles left/right mirroring automatically so
 * arms always abduct outward (never inward into the chest/waist).
 * In Three.js on a downward (-Y) limb:
 *   - Left arm (-X): negative Z abducts outward
 *   - Right arm (+X): positive Z abducts outward
 */
export function setArm(p, side, { lift = 0, out = 0.22, sweep = 0, elbow = 0.25 } = {}) {
  const s = side === 'L' ? -1 : 1;
  const safeOut = Math.max(0.18, out);
  if (side === 'L') {
    p.armLShoulderX = -lift;
    p.armLShoulderY = -sweep;
    p.armLShoulderZ = s * safeOut; // negative Z for Left
    p.armLElbowX = -elbow;
  } else {
    p.armRShoulderX = -lift;
    p.armRShoulderY = sweep;
    p.armRShoulderZ = s * safeOut; // positive Z for Right
    p.armRElbowX = -elbow;
  }
}

/**
 * Creates a clean neutral pose dictionary for Dave with outward arm clearance.
 */
export function createNeutralPose() {
  return {
    rootX: 0,
    rootY: 0,
    rootZ: 0,
    rootRotY: 0,
    scaleX: 1,
    scaleY: 1,
    scaleZ: 1,
    pelvisY: 0.92,
    pelvisRotX: 0,
    pelvisRotY: 0,
    pelvisRotZ: 0,
    torsoRotX: 0,
    torsoRotY: 0,
    torsoRotZ: 0,
    headPivotRotX: 0,
    headRotX: 0,
    headRotY: 0,
    headRotZ: 0,
    armLShoulderX: -0.08,
    armLShoulderY: 0,
    armLShoulderZ: -0.22,
    armLElbowX: -0.25,
    armRShoulderX: -0.08,
    armRShoulderY: 0,
    armRShoulderZ: 0.22,
    armRElbowX: -0.25,
    legLHipX: 0,
    legLHipZ: 0,
    legLKneeX: 0,
    legLFootX: 0,
    legRHipX: 0,
    legRHipZ: 0,
    legRKneeX: 0,
    legRFootX: 0,
    browLY: 0.11,
    browRY: 0.11,
    browLZ: 0,
    browRZ: 0,
    lidDroop: 0,
  };
}

/**
 * Deterministic pose-blending helper with eased alpha in [0, 1].
 */
export function lerpPose(poseA, poseB, t, easeFn = easeInOutCubic) {
  const k = easeFn(clamp(t, 0, 1));
  const out = {};
  for (const key of Object.keys(poseA)) {
    out[key] = lerp(poseA[key], poseB[key] ?? poseA[key], k);
  }
  return out;
}

/**
 * Applies a pose dictionary to a Dave rig.
 */
export function applyPose(dave, p) {
  dave.root.position.set(p.rootX, p.rootY, p.rootZ);
  dave.root.rotation.set(0, p.rootRotY, 0);
  dave.bodyScale.scale.set(p.scaleX, p.scaleY, p.scaleZ);
  dave.pelvis.position.set(0, p.pelvisY, 0);
  dave.pelvis.rotation.set(p.pelvisRotX, p.pelvisRotY, p.pelvisRotZ);
  dave.torso.rotation.set(p.torsoRotX, p.torsoRotY, p.torsoRotZ);
  dave.headPivot.rotation.set(p.headPivotRotX, 0, 0);
  dave.head.rotation.set(p.headRotX, p.headRotY, p.headRotZ);

  dave.armL.shoulder.rotation.set(p.armLShoulderX, p.armLShoulderY, p.armLShoulderZ);
  dave.armL.elbow.rotation.set(p.armLElbowX, 0, 0);
  dave.armR.shoulder.rotation.set(p.armRShoulderX, p.armRShoulderY, p.armRShoulderZ);
  dave.armR.elbow.rotation.set(p.armRElbowX, 0, 0);

  dave.legL.hip.rotation.set(p.legLHipX, 0, p.legLHipZ);
  dave.legL.knee.rotation.set(p.legLKneeX, 0, 0);
  dave.legL.foot.rotation.set(p.legLFootX, 0, 0);
  dave.legR.hip.rotation.set(p.legRHipX, 0, p.legRHipZ);
  dave.legR.knee.rotation.set(p.legRKneeX, 0, 0);
  dave.legR.foot.rotation.set(p.legRFootX, 0, 0);

  dave.browL.position.y = p.browLY;
  dave.browR.position.y = p.browRY;
  dave.browL.rotation.z = p.browLZ;
  dave.browR.rotation.z = p.browRZ;

  if (dave.lidL && dave.lidR) {
    const d = clamp(p.lidDroop, 0, 0.9);
    dave.lidL.scale.y = Math.max(0.01, d);
    dave.lidL.position.y = 0.024 - d * 0.022;
    dave.lidR.scale.y = Math.max(0.01, d);
    dave.lidR.position.y = 0.024 - d * 0.022;
  }
}

/**
 * 4-phase walk cycle with ankle roll, pelvis drop, hip sway, and sign-safe arms.
 */
export function applyWalkCycle(p, t, freq = 6.4, brokenKnees = false) {
  const phase = t * freq;
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const doubleFreq = Math.cos(phase * 2);

  if (brokenKnees) {
    p.pelvisY = 0.80 + doubleFreq * 0.045;
    p.pelvisRotZ = s * 0.14;
    p.pelvisRotY = c * 0.12;
    p.torsoRotZ = -s * 0.16;
    p.torsoRotX = 0.12 + Math.abs(s) * 0.08;

    p.legLHipX = s * 0.58;
    p.legLKneeX = -0.85 - Math.max(0, -s) * 0.45;
    p.legLFootX = c * 0.35;

    p.legRHipX = -s * 0.58;
    p.legRKneeX = -0.85 - Math.max(0, s) * 0.45;
    p.legRFootX = -c * 0.35;

    setArm(p, 'L', { lift: 0.45 + s * 0.3, out: 0.58 + Math.abs(c) * 0.16, elbow: 0.55 });
    setArm(p, 'R', { lift: 0.45 - s * 0.3, out: 0.58 + Math.abs(c) * 0.16, elbow: 0.55 });
  } else {
    p.pelvisY = 0.90 - doubleFreq * 0.04;
    p.pelvisRotZ = s * 0.06;
    p.pelvisRotY = -s * 0.08;
    p.torsoRotY = s * 0.07;
    p.torsoRotX = 0.04;

    p.legLHipX = s * 0.48;
    p.legLKneeX = Math.max(0, -c * 0.68) + (s < 0 ? 0.12 : 0);
    p.legLFootX = s > 0 ? -c * 0.28 : c * 0.22;

    p.legRHipX = -s * 0.48;
    p.legRKneeX = Math.max(0, c * 0.68) + (s > 0 ? 0.12 : 0);
    p.legRFootX = s < 0 ? c * 0.28 : -c * 0.22;

    setArm(p, 'L', { lift: s * 0.42, out: 0.24, elbow: 0.32 + Math.max(0, -s) * 0.25 });
    setArm(p, 'R', { lift: -s * 0.42, out: 0.24, elbow: 0.32 + Math.max(0, s) * 0.25 });
  }
}

function setSingleGesture(p, g, t, env) {
  const idx = ((g % 8) + 8) % 8;
  const arc = Math.sin(t * 2.6) * env;
  const stepHold = Math.floor((t * 1.4) % 3); // Stepped 0, 1, 2 hold

  if (idx === 0) {
    // 1. Dominant right-hand open-palm sweep, left hand relaxed near hip
    setArm(p, 'R', { lift: 0.72 * env, out: 0.36 + 0.14 * env, sweep: 0.28 * arc, elbow: 0.68 });
    setArm(p, 'L', { lift: 0.12, out: 0.24, sweep: 0, elbow: 0.35 });
  } else if (idx === 1) {
    // 2. Stepped finger-count (1 -> 2 -> 3 with crisp holds)
    setArm(p, 'R', { lift: (0.75 + stepHold * 0.12) * env, out: 0.32, sweep: 0.12 * stepHold, elbow: 0.95 - stepHold * 0.12 });
    setArm(p, 'L', { lift: 0.18, out: 0.24, sweep: -0.05, elbow: 0.45 });
  } else if (idx === 2) {
    // 3. "Weighing options" alternating palms
    setArm(p, 'L', { lift: (0.55 + arc * 0.18) * env, out: 0.42, sweep: 0.15, elbow: 0.85 });
    setArm(p, 'R', { lift: (0.55 - arc * 0.18) * env, out: 0.42, sweep: 0.15, elbow: 0.85 });
  } else if (idx === 3) {
    // 4. One-hand chin think + slight head tilt
    setArm(p, 'R', { lift: 0.92 * env, out: 0.28, sweep: -0.22, elbow: 1.18 });
    setArm(p, 'L', { lift: 0.15, out: 0.25, sweep: 0, elbow: 0.35 });
    p.headRotZ = 0.1 * env;
    p.browLZ = 0.14 * env;
  } else if (idx === 4) {
    // 5. Skeptical crossed/folded stance (clear of chest)
    setArm(p, 'L', { lift: 0.65 * env, out: 0.22, sweep: -0.35, elbow: 1.05 });
    setArm(p, 'R', { lift: 0.65 * env, out: 0.22, sweep: -0.35, elbow: 1.05 });
    p.torsoRotY = -0.08 * env;
  } else if (idx === 5) {
    // 6. Emphatic two-hand outward reveal (horizontal sweep along shoulderY)
    setArm(p, 'L', { lift: 0.68 * env, out: 0.48 + 0.18 * env, sweep: 0.35 * env, elbow: 0.45 });
    setArm(p, 'R', { lift: 0.68 * env, out: 0.48 + 0.18 * env, sweep: 0.35 * env, elbow: 0.45 });
  } else if (idx === 6) {
    // 7. Left-hand point & explain
    setArm(p, 'L', { lift: 0.95 * env, out: 0.35, sweep: 0.18 + 0.15 * arc, elbow: 0.38 });
    setArm(p, 'R', { lift: 0.14, out: 0.25, sweep: 0, elbow: 0.35 });
  } else {
    // 8. Conspiratorial lean-in
    p.torsoRotX = 0.12 * env;
    setArm(p, 'L', { lift: 0.62 * env, out: 0.32, sweep: 0.12, elbow: 0.85 });
    setArm(p, 'R', { lift: 0.62 * env, out: 0.32, sweep: 0.12, elbow: 0.85 });
  }
}

/**
 * Smoothly crossfaded talking gesture library (0.45s blend between consecutive gestures,
 * driven by smoothed talkEnv so arms never snap on inter-word gaps).
 */
export function applyTalkingGesture(p, t, talkEnv) {
  const breathe = Math.sin(t * 2.1);
  const shift = Math.sin(t * 0.85);
  p.pelvisY = 0.92 + breathe * 0.012 + talkEnv * 0.014;
  p.pelvisRotZ = shift * 0.03;
  p.torsoRotZ = -shift * 0.025;
  p.torsoRotY = Math.sin(t * 1.05) * 0.06;

  const segDur = 4.5;
  const gIdx = Math.floor(t / segDur);
  const segElapsed = t - gIdx * segDur;
  const blendDur = 0.45;

  if (segElapsed < blendDur && gIdx > 0) {
    const prevP = { ...p };
    const curP = { ...p };
    setSingleGesture(prevP, gIdx - 1, t, talkEnv);
    setSingleGesture(curP, gIdx, t, talkEnv);
    const blended = lerpPose(prevP, curP, segElapsed / blendDur);
    Object.assign(p, blended);
  } else {
    setSingleGesture(p, gIdx, t, talkEnv);
  }
}

/**
 * Deterministic head + pupil lookAt solver.
 */
export function applyLookAt(dave, p, tx, ty, tz, weight = 0.65) {
  const dx = tx - p.rootX;
  const dy = ty - (p.rootY + p.pelvisY + 0.9);
  const dz = tz - p.rootZ;
  const distXZ = Math.max(0.25, Math.hypot(dx, dz));
  const targetYaw = Math.atan2(dx, dz) - p.rootRotY;
  const wrappedYaw = Math.atan2(Math.sin(targetYaw), Math.cos(targetYaw));
  const yaw = clamp(wrappedYaw, -0.65, 0.65) * weight;
  const pitch = clamp(-Math.atan2(dy, distXZ), -0.35, 0.35) * weight;

  p.headRotY += yaw * 0.65;
  p.headRotX += pitch * 0.65;

  if (dave.pupilL && dave.pupilR) {
    const px = clamp(yaw * 0.025, -0.014, 0.014);
    const py = clamp(-pitch * 0.02, -0.01, 0.01);
    dave.pupilL.position.x = px;
    dave.pupilL.position.y = py;
    dave.pupilR.position.x = px;
    dave.pupilR.position.y = py;
  }
}
