import { clamp, smoothstep, popWindow, getWordSpeechState, getTalkEnvelope } from './math.js';
import { SPEECH_WINDOWS, WORD_TIMINGS } from './speech-data.js';
import { createNeutralPose, lerpPose, applyPose, applyWalkCycle, applyTalkingGesture, applyLookAt, setArm } from './pose-blender.js';
import { evaluateCameraShots } from './camera-director.js';
import { evaluateManifestPose } from './story-manifest.js';

const CAM_SHOTS = [
  { start: 0.0,   pos: [0.0, 3.6, 9.8],   target: [0.0, 1.2, 0.0],   fov: 40, trans: 'cut' },
  { start: 0.5,   pos: [0.0, 1.95, 5.1],  target: [0.0, 1.22, 0.0],  fov: 40, trans: 'whip', transDur: 0.45 },
  { start: 28.0,  pos: [-0.1, 1.95, 3.9], target: [0.0, 1.18, 0.15], fov: 39, trans: 'ease', transDur: 0.7 },
  { start: 82.0,  pos: [1.5, 1.95, 5.2],  target: [0.0, 1.4, -0.5],  fov: 40, roll: 0.03, trans: 'cut' },
  { start: 105.0, pos: [-2.2, 2.2, 5.3],  target: [0.1, 1.2, 0.2],   fov: 40, trans: 'cut' },
  { start: 122.0, pos: [1.2, 1.68, 3.6],  target: [0.25, 1.35, 0.5], fov: 34, trans: 'whip', transDur: 0.35 },
  { start: 175.0, pos: [-1.8, 2.65, 6.8], target: [0.0, 1.05, 0.0],  fov: 42, trans: 'cut' },
  { start: 215.5, pos: [1.65, 1.55, 4.25],target: [1.65, 1.22, 0.35],fov: 35, trans: 'whip', transDur: 0.35 },
  { start: 295.0, pos: [0.45, 1.28, 4.35],target: [0.22, 0.8, 0.0],  fov: 38, trans: 'whip', transDur: 0.35 },
  { start: 340.0, pos: [0.0, 1.75, 4.7],  target: [0.0, 1.05, 0.0],  fov: 38, trans: 'whip', transDur: 0.35 },
  { start: 420.0, pos: [1.85, 1.55, 1.85],target: [1.8, 0.75, -1.7], fov: 35, trans: 'whip', transDur: 0.35 },
  { start: 510.0, pos: [-0.2, 1.95, 5.2], target: [0.85, 1.25, 0.0], fov: 40, trans: 'ease', transDur: 0.7 },
];

const MANIFEST_SEGMENTS = [
  { start: 0.0, pose: (t) => {
    const p = createNeutralPose();
    const fall = clamp(t / 0.45, 0, 1);
    p.rootY = (1 - fall * fall) * 5.0;
    return p;
  }},
  { start: 1.0, pose: (t, env) => {
    const p = createNeutralPose();
    setArm(p, 'R', { lift: 2.05, out: 0.85 + Math.sin(t * 10) * 0.25, elbow: 0.35 });
    setArm(p, 'L', { lift: 0.25 + env * 0.2, out: 0.28, elbow: 0.35 });
    return p;
  }},
  { start: 7.0, pose: (t, env) => {
    const p = createNeutralPose();
    applyTalkingGesture(p, t, env);
    return p;
  }},
  { start: 28.0, pose: (t) => {
    const p = createNeutralPose();
    p.rootX = -0.68; p.rootZ = 0.15; p.rootRotY = 1.22;
    const typing = Math.sin(t * 24);
    setArm(p, 'L', { lift: 1.05, out: 0.2, elbow: 0.78 - typing * 0.22 });
    setArm(p, 'R', { lift: 1.05, out: 0.2, elbow: 0.78 + typing * 0.22 });
    return p;
  }},
  { start: 82.0, pose: (t, env) => {
    const p = createNeutralPose();
    p.rootX = -0.95; p.rootZ = 0.55; p.rootRotY = 0.45;
    applyTalkingGesture(p, t, env);
    return p;
  }},
  { start: 215.5, pose: () => {
    const p = createNeutralPose();
    p.rootX = -0.65; p.rootZ = 0.35; p.rootRotY = 1.05;
    setArm(p, 'R', { lift: 1.55, out: 0.28, elbow: 0.08 });
    return p;
  }},
  { start: 295.0, pose: (t) => {
    const p = createNeutralPose();
    p.rootX = Math.sin(t * 1.15) * 1.15;
    p.rootRotY = Math.tanh(Math.cos(t * 1.15) * 3.5) * 1.25;
    applyWalkCycle(p, t, 6.8, true);
    return p;
  }},
  { start: 340.0, pose: (t) => {
    const p = createNeutralPose();
    p.rootX = Math.sin((t - 340.0) * 1.1) * 0.65;
    p.rootRotY = 0.2;
    applyWalkCycle(p, t, 6.2, false);
    return p;
  }},
  { start: 355.0, pose: (t, env) => {
    const p = createNeutralPose();
    applyTalkingGesture(p, t, env);
    return p;
  }},
];

export function updateSceneAtTime(t, { dave, world, camera }) {
  evaluateCameraShots(CAM_SHOTS, t, camera);
  const { energy: speech, shape, stressed } = getWordSpeechState(WORD_TIMINGS, t);
  if (dave.mouthTextures) {
    const mKey = speech > 0.12 ? (shape === 3 ? 'round' : shape === 2 ? 'open' : 'smile') : 'smile';
    if (dave.mouth.material.map !== dave.mouthTextures[mKey]) dave.mouth.material.map = dave.mouthTextures[mKey];
    dave.mouth.scale.set(1 + speech * 0.16, 1 + speech * 0.25, 1);
  }
  if (world.deskGroup) world.deskGroup.visible = t >= 28 && t < 75;
  if (world.doorGroup) world.doorGroup.visible = t >= 82 && t < 105;
  if (world.noirGroup) world.noirGroup.visible = t >= 105 && t < 145;
  if (world.zombGroup) world.zombGroup.visible = t >= 175 && t < 235;
  if (world.codeGridGroup) world.codeGridGroup.visible = t >= 295 && t < 355;
  if (world.chairGroup) world.chairGroup.visible = t >= 420 && t < 445;
  if (world.outroGroup) world.outroGroup.visible = t >= 510;

  const talkEnv = getTalkEnvelope(SPEECH_WINDOWS, t);
  const p = evaluateManifestPose(MANIFEST_SEGMENTS, t, talkEnv, lerpPose);
  if (stressed && speech > 0.2) p.headPivotRotX += 0.09 * speech;
  applyLookAt(dave, p, camera.position.x, camera.position.y, camera.position.z, 0.4);
  applyPose(dave, p);
}
