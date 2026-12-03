import { clamp, lerp, easeInOutCubic } from './math.js';

/**
 * Creates a clean neutral pose dictionary for Dave.
 * Every numeric field can be blended deterministically with lerpPose().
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
    armLShoulderX: 0,
    armLShoulderY: 0,
    armLShoulderZ: 0.16,
    armLElbowX: -0.2,
    armRShoulderX: 0,
    armRShoulderY: 0,
    armRShoulderZ: -0.16,
    armRElbowX: -0.2,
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
    dave.lidL.position.y = 0.038 - d * 0.036;
    dave.lidR.scale.y = Math.max(0.01, d);
    dave.lidR.position.y = 0.038 - d * 0.036;
  }
}

/**
 * 4-phase walk cycle (contact -> down -> passing -> up) with ankle roll,
 * pelvis drop, hip sway, and clear contrast between "broken knees" and "fixed knees".
 */
export function applyWalkCycle(p, t, freq = 6.4, brokenKnees = false) {
  const phase = t * freq;
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const doubleFreq = Math.cos(phase * 2);

  if (brokenKnees) {
    // Awkward hyper-bent / backward-snapping knees, waddling hips, flailing arms (clear of torso!)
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

    // Arms held out wide so they NEVER clip into torso
    p.armLShoulderX = -0.45 - s * 0.35;
    p.armLShoulderZ = 0.62 + Math.abs(c) * 0.18;
    p.armLElbowX = -0.55;
    p.armRShoulderX = -0.45 + s * 0.35;
    p.armRShoulderZ = -0.62 - Math.abs(c) * 0.18;
    p.armRElbowX = -0.55;
  } else {
    // Clean 4-phase walk: contact (heel strike), down (weight absorb), passing (knee lift), up (push-off)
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

    p.armLShoulderX = -s * 0.42;
    p.armLShoulderZ = 0.22;
    p.armLElbowX = -0.32 - Math.max(0, -s) * 0.25;

    p.armRShoulderX = s * 0.42;
    p.armRShoulderZ = -0.22;
    p.armRElbowX = -0.32 - Math.max(0, s) * 0.25;
  }
}

/**
 * Reusable library of 7 talking gestures cycled on phrase boundaries,
 * with subtle breathing + weight shift during pauses.
 */
export function applyTalkingGesture(p, t, speech, gestureIdx) {
  const breathe = Math.sin(t * 2.1);
  const shift = Math.sin(t * 0.9);
  p.pelvisY = 0.92 + breathe * 0.012 + speech * 0.018;
  p.pelvisRotZ = shift * 0.03;
  p.torsoRotZ = -shift * 0.025;
  p.torsoRotY = Math.sin(t * 1.1) * 0.06;

  if (speech < 0.05) {
    // Calm idle breathing during pauses
    p.armLShoulderX = -0.1 + breathe * 0.04;
    p.armLShoulderZ = 0.2;
    p.armLElbowX = -0.28;
    p.armRShoulderX = -0.1 - breathe * 0.04;
    p.armRShoulderZ = -0.2;
    p.armRElbowX = -0.28;
    return;
  }

  const g = ((gestureIdx % 7) + 7) % 7;
  const beat = Math.sin(t * 5.5) * speech;

  if (g === 0) {
    // Open-palm explain
    p.armLShoulderX = -0.65 - beat * 0.25;
    p.armLShoulderZ = 0.38;
    p.armLElbowX = -0.75;
    p.armRShoulderX = -0.55 + beat * 0.25;
    p.armRShoulderZ = -0.38;
    p.armRElbowX = -0.7;
  } else if (g === 1) {
    // Finger-count / rhythmic tap
    p.armRShoulderX = -0.85;
    p.armRShoulderZ = -0.28;
    p.armRElbowX = -0.9 - Math.abs(beat) * 0.35;
    p.armLShoulderX = -0.25;
    p.armLShoulderZ = 0.22;
    p.armLElbowX = -0.45;
  } else if (g === 2) {
    // Shrug
    p.armLShoulderX = -0.45;
    p.armLShoulderZ = 0.52 + speech * 0.12;
    p.armLElbowX = -1.05;
    p.armRShoulderX = -0.45;
    p.armRShoulderZ = -0.52 - speech * 0.12;
    p.armRElbowX = -1.05;
    p.headRotZ = 0.08;
  } else if (g === 3) {
    // Think / chin-rub (arm kept clear of torso)
    p.armRShoulderX = -0.95;
    p.armRShoulderZ = -0.34;
    p.armRElbowX = -1.15;
    p.armLShoulderX = -0.2;
    p.armLShoulderZ = 0.22;
    p.armLElbowX = -0.35;
    p.headRotY = 0.14;
    p.browLZ = 0.15;
  } else if (g === 4) {
    // Point-out / emphasize
    p.armLShoulderX = -1.05 - beat * 0.2;
    p.armLShoulderZ = 0.35;
    p.armLElbowX = -0.35;
    p.armRShoulderX = -0.25;
    p.armRShoulderZ = -0.22;
    p.armRElbowX = -0.4;
  } else if (g === 5) {
    // Lean-in conspiratorial whisper
    p.torsoRotX = 0.14;
    p.armLShoulderX = -0.7;
    p.armLShoulderZ = 0.32;
    p.armLElbowX = -0.85;
    p.armRShoulderX = -0.7;
    p.armRShoulderZ = -0.32;
    p.armRElbowX = -0.85;
  } else {
    // Chest-beat / self-reference
    p.armRShoulderX = -0.75;
    p.armRShoulderZ = -0.38;
    p.armRElbowX = -1.1;
    p.armLShoulderX = -0.45 + beat * 0.2;
    p.armLShoulderZ = 0.32;
    p.armLElbowX = -0.65;
  }
}

/**
 * Deterministic head + pupil lookAt solver (adds subtle tracking toward a world target).
 */
export function applyLookAt(dave, p, tx, ty, tz, weight = 0.65) {
  const dx = tx - p.rootX;
  const dy = ty - (p.rootY + p.pelvisY + 0.9);
  const dz = tz - p.rootZ;
  const distXZ = Math.max(0.25, Math.hypot(dx, dz));
  const targetYaw = Math.atan2(dx, dz) - p.rootRotY;
  // Normalize angle to [-PI, PI]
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
