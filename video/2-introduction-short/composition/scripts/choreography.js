import * as THREE from 'three';
import {
  clamp,
  lerp,
  smoothstep,
  popWindow,
  getWordSpeechState,
  getTalkEnvelope,
} from './math.js';
import { SPEECH_WINDOWS, WORD_TIMINGS } from './speech-data.js';
import {
  createNeutralPose,
  lerpPose,
  applyPose,
  applyWalkCycle,
  applyTalkingGesture,
  applyLookAt,
  setArm,
} from './pose-blender.js';
import { evaluateCameraShots } from './camera-director.js';

// Shot-list camera director timed to narration-labs.mp3 (320.29s)
const CAM_SHOTS = [
  { start: 0.0,  pos: [0.0, 3.6, 9.8],    target: [0.0, 1.2, 0.0],   fov: 40, trans: 'cut' },
  { start: 0.5,  pos: [0.0, 1.95, 5.1],   target: [0.0, 1.22, 0.0],  fov: 40, trans: 'whip', transDur: 0.45 },
  { start: 3.28, pos: [0.22, 1.72, 3.35], target: [0.22, 1.48, 0.0], fov: 36, roll: -0.025, trans: 'whip', transDur: 0.32 }, // "my name is Dave," medium close-up + hero tilt
  { start: 4.48, pos: [0.0, 2.08, 6.2],   target: [0.0, 1.28, 0.0],  fov: 42, roll: 0, trans: 'ease', transDur: 0.75 }, // "and welcome to Unwritten Stories." hero wide pull-back
  { start: 7.20, pos: [0.55, 1.82, 4.4],  target: [0.0, 1.25, 0.0],  fov: 38, roll: 0, trans: 'ease', transDur: 0.55 }, // "And yes, this is technically me."
  { start: 13.20, pos: [1.55, 1.12, 3.65], target: [0.55, 1.18, 0.0], fov: 35, trans: 'whip', transDur: 0.30 }, // "Better posture," low-angle 3/4 side-profile
  { start: 14.40, pos: [0.35, 1.72, 2.55], target: [0.42, 1.66, 0.0], fov: 30, trans: 'cut' }, // "probably better hair," tight head-and-shoulders
  { start: 15.92, pos: [-0.35, 1.85, 4.45], target: [0.75, 1.24, 0.0], fov: 38, trans: 'whip', transDur: 0.35, drift: [0.22, 0.02, -0.15] }, // "survive without 8h sleep"
  { start: 19.52, pos: [0.45, 1.58, 3.85], target: [0.62, 1.32, 0.0], fov: 34, roll: 0.04, trans: 'cut', drift: [-0.08, -0.02, -0.45] }, // "Unfortunately, the guy behind..." deadpan Dutch tilt
  { start: 24.48, pos: [-0.15, 1.92, 4.15], target: [0.15, 1.22, 0.1], fov: 39, roll: 0, trans: 'ease', transDur: 0.85 }, // "A little bit about myself." ease to Geek Desk
  { start: 26.00, pos: [-0.25, 1.92, 4.15], target: [0.05, 1.22, 0.12], fov: 38, trans: 'ease', transDur: 0.50 }, // "computer geek" 3/4 desk push-in
  { start: 28.30, pos: [-1.45, 1.88, 2.95], target: [-0.15, 1.38, 0.15], fov: 35, trans: 'ease', transDur: 1.8, drift: [0.45, -0.10, -0.55] }, // Over-the-shoulder hypnotic push-in
  { start: 32.30, pos: [0.55, 1.15, 3.65], target: [-0.45, 1.38, 0.15], fov: 36, roll: -0.04, trans: 'cut' }, // "why something isn't working" Dutch low-angle
  { start: 36.50, pos: [0.25, 1.62, 2.75], target: [-0.25, 1.15, 0.18], fov: 32, roll: 0, trans: 'ease', transDur: 0.55 }, // Tight push-in poking one key
  { start: 38.56, pos: [0.2, 2.05, 4.35],  target: [-0.15, 1.24, 0.15], fov: 40, trans: 'whip', transDur: 0.30 }, // "works" green burst whip-out
  { start: 40.00, pos: [0.42, 1.68, 2.75], target: [-0.52, 1.48, 0.15], fov: 31, trans: 'cut' }, // "no idea why" deadpan front close-up
  { start: 42.80, pos: [0.45, 2.15, 5.45], target: [-0.65, 1.28, 0.05], fov: 42, trans: 'whip', transDur: 0.40, drift: [0.25, 0.04, -0.15] }, // 5-screen command center + #br-yt
  { start: 49.76, pos: [0.68, 1.66, 2.75], target: [-0.58, 1.52, 0.15], fov: 29, trans: 'cut' }, // "Very healthy decision" deadpan between monitors
  { start: 52.32, pos: [0.25, 2.05, 4.85], target: [-0.2, 1.25, 0.1],   fov: 38, trans: 'ease', transDur: 0.55 }, // "Instead of talking about tech" pull-back
  { start: 58.10, pos: [0.0, 1.85, 4.35],  target: [0.0, 1.32, 0.0],   fov: 34, trans: 'ease', transDur: 1.4, drift: [0.0, -0.05, -0.95] }, // "I wanted to tell stories." warm dolly push-in
  { start: 60.5, pos: [1.5, 1.95, 5.2],  target: [0.0, 1.4, -0.5],  fov: 40, roll: 0.03, trans: 'cut' },      // Mystery Door
  { start: 68.2, pos: [0.55, 1.65, 4.1], target: [0.0, 1.38, -0.7], fov: 35, roll: 0.045, trans: 'whip', transDur: 0.35 }, // Door opens!
  { start: 78.0, pos: [-2.2, 2.2, 5.3],  target: [0.1, 1.2, 0.2],   fov: 40, trans: 'cut', drift: [0.5, -0.1, -0.3] }, // Noir Streetlamp
  { start: 81.5, pos: [0.95, 0.52, 1.55],target: [0.4, 0.08, 0.7],  fov: 32, trans: 'cut' }, // Low insert on wallet on ground
  { start: 87.7, pos: [-0.8, 1.85, 4.5], target: [0.65, 1.15, 0.3], fov: 38, trans: 'cut' }, // Dave + Missing notice on "missing"
  { start: 92.2, pos: [0.02, 1.52, 1.32],target: [0.24, 1.06, 0.66],fov: 32, trans: 'cut' }, // Over-the-shoulder wallet open & ID portrait
  { start: 96.2, pos: [-0.95, 1.72, 3.3],target: [-0.25, 1.32, 0.0],fov: 35, trans: 'cut' }, // Hard cut to Dave's shocked reaction
  { start: 106.0,pos: [0.0, 2.1, 5.4],   target: [0.0, 1.2, 0.0],   fov: 40, trans: 'ease', transDur: 0.7 },
  { start: 112.4,pos: [0.6, 1.65, 4.2],  target: [0.0, 1.45, -1.2], fov: 38, trans: 'cut' }, // "Mysteries" (Door)
  { start: 113.38,pos: [-1.4, 2.2, 5.2], target: [0.0, 0.9, 0.3],   fov: 40, trans: 'cut' }, // "survival stories" (Camp)
  { start: 114.66,pos: [1.15, 1.58, 1.75], target: [-0.08, 1.48, -0.35], fov: 35, roll: 0.06, trans: 'cut', drift: [-0.12, 0.0, -0.25] }, // "psychological thrillers" (Uncanny Mirror)
  { start: 116.42,pos: [0.0, 1.65, 3.8], target: [0.0, 1.15, 0.0],  fov: 38, trans: 'cut' }, // "emotional stories" (Two friends parting)
  { start: 117.94,pos: [0.15, 1.55, 3.6],target: [0.05, 1.15, 0.0],   fov: 38, trans: 'cut' }, // "unexpected endings" (Plot-Twist Flip)
  { start: 119.80,pos: [-0.1, 1.62, 3.65],target: [0.05, 1.18, 0.0], fov: 36, trans: 'cut' }, // "questionable life decisions" (DO NOT PRESS Button)
  { start: 123.7,pos: [-1.8, 2.65, 6.8], target: [0.0, 1.05, 0.0],  fov: 42, trans: 'cut', drift: [0.6, -0.15, -0.3] }, // Apocalypse Camp
  { start: 139.0,pos: [0.1, 2.2, 5.9],   target: [0.2, 1.15, 0.0],  fov: 40, trans: 'ease', transDur: 0.7 },
  { start: 156.8,pos: [1.65, 1.55, 4.25],target: [1.65, 1.22, 0.35],fov: 35, trans: 'whip', transDur: 0.35 }, // Crash zoom on Kevin!
  { start: 163.5,pos: [0.0, 2.2, 5.6],   target: [0.0, 1.2, 0.0],   fov: 40, trans: 'cut' },
  { start: 165.46,pos: [0.0, 1.65, 3.8], target: [0.0, 1.15, 0.0],  fov: 38, trans: 'cut' }, // "emotional" (Two friends parting)
  { start: 167.38,pos: [0.15, 1.55, 3.6],target: [0.2, 1.0, 0.0],   fov: 38, trans: 'cut' }, // "funny" (Confident reach miss)
  { start: 169.06,pos: [0.0, 1.85, 4.2], target: [0.0, 1.25, 0.0],  fov: 38, trans: 'cut' }, // Return to Dave ("staring at your screen")
  { start: 178.0,pos: [-1.4, 2.1, 5.1], target: [-0.85, 1.1, 0.0], fov: 40, trans: 'cut' },                  // Dave in right third for Code-to-Rig split
  { start: 194.8,pos: [0.45, 1.28, 4.35],target: [0.22, 0.8, 0.0],  fov: 38, trans: 'whip', transDur: 0.35 }, // Knee closeup!
  { start: 205.5,pos: [0.0, 1.95, 5.0],  target: [0.0, 1.2, 0.0],   fov: 40, trans: 'ease', transDur: 0.6 },  // Back to talking
  { start: 218.5,pos: [0.0, 1.75, 4.7],  target: [0.0, 1.05, 0.0],  fov: 38, trans: 'whip', transDur: 0.35 }, // Knees fixed!
  { start: 226.0,pos: [0.0, 2.15, 5.6],  target: [0.0, 1.2, 0.0],   fov: 40, trans: 'ease', transDur: 0.7 },
  { start: 248.5,pos: [-0.8, 2.1, 5.4],  target: [0.6, 1.05, -0.6], fov: 40, trans: 'cut' },                  // Chair wide
  { start: 252.5,pos: [1.85, 1.55, 1.85],target: [1.8, 0.75, -1.7], fov: 35, trans: 'whip', transDur: 0.35 }, // Chair whip-zoom!
  { start: 260.2,pos: [1.65, 1.45, 1.55],target: [1.8, 0.85, -1.7], fov: 30, roll: 0.04, trans: 'ease', transDur: 0.9 }, // Spooky dolly-zoom ("maybe it isn't just a chair")
  { start: 266.50,pos: [-0.45, 1.88, 4.35],target: [0.45, 1.25, 0.0], fov: 38, trans: 'ease', transDur: 0.40, drift: [0.18, 0.02, -0.25] }, // "I'm learning, experimenting"
  { start: 268.40,pos: [-0.15, 1.72, 3.35],target: [0.12, 1.38, 0.0], fov: 33, roll: -0.03, trans: 'whip', transDur: 0.30 }, // "questionable creative decisions"
  { start: 273.50,pos: [0.15, 1.98, 5.15], target: [0.0, 1.18, 0.1],  fov: 40, roll: 0, trans: 'ease', transDur: 0.50 }, // "part of that journey"
  { start: 277.18,pos: [-0.25, 1.72, 3.65],target: [0.28, 1.32, 0.0], fov: 35, trans: 'cut' }, // "a good mystery"
  { start: 279.26,pos: [0.35, 1.75, 3.55], target: [0.22, 1.35, 0.0], fov: 35, roll: 0.04, trans: 'whip', transDur: 0.25 }, // "unexpected plot twist"
  { start: 281.18,pos: [-0.32, 1.72, 3.75],target: [0.72, 1.32, 0.0], fov: 34, roll: 0, trans: 'ease', transDur: 0.45 }, // "forget about your own problems"
  { start: 284.20,pos: [-0.45, 2.05, 5.45],target: [0.65, 1.25, -0.35],fov: 42, trans: 'cut' }, // "significantly worse ones" chaotic wide
  { start: 288.0,pos: [-0.4, 1.85, 5.0], target: [0.25, 1.28, 0.2], fov: 40, trans: 'ease', transDur: 0.65 }, // Subscribe
  { start: 294.2,pos: [0.15, 1.58, 3.8], target: [0.2, 1.35, 0.65], fov: 38, trans: 'whip', transDur: 0.3 },  // Invisible wall bonk!
  { start: 308.0,pos: [-0.2, 1.95, 5.2], target: [0.85, 1.25, 0.0], fov: 40, trans: 'ease', transDur: 0.7 }, // Dave in left third for End-Screen Outro
  { start: 318.5,pos: [-0.2, 2.3, 6.2],  target: [0.85, 1.25, 0.0], fov: 42, trans: 'ease', transDur: 1.0 }, // Hero pull-back
];

// Unified keyframed pose-segment boundaries so EVERY sub-beat blends smoothly (0.32s)
const POSE_SEGMENTS = [
  0.0,   // 0: Hero drop
  1.0,   // 1: Clean hero wave ("Hey, what's up?" / "So, first things first,")
  3.28,  // 2: Gesture to self ("my name is Dave,") -> arms wide ("and welcome to Unwritten Stories.")
  7.20,  // 3: Shrug ("And yes,") + scan reaction ("technically")
  9.76,  // 4: Proud posture puff ("me.")
  12.2,  // 5: Better posture -> hair flip -> swat 8h sleep
  19.52, // 6: Guy behind character slump -> sip mug -> perk up for desk
  26.0,  // 7: Push glasses up -> rapid typing & squinting
  32.3,  // 8: Both hands on head despair -> poke one key
  38.56, // 9: Green burst -> hands off keyboard "no idea why"
  42.8,  // 10: 5-screen typing -> sarcastic thumbs-up -> sweep desk -> tell stories
  58.0,  // 11: Mystery door yelling
  68.0,  // 12: Door opens recoil
  78.0,  // 13: Noir walk in
  82.0,  // 14: Noir inspect wallet
  94.1,  // 15: Noir ID shock recoil
  106.0, // 16: Genre & camp talking
  156.5, // 17: Point at Kevin
  163.5, // 18: Moods & code talking
  194.5, // 19: Broken-knees patrol
  205.5, // 20: Code talking
  218.0, // 21: Fixed-knees walk
  226.0, // 22: Theories & chair intro talking
  252.5, // 23: Quick glance at chair
  257.0, // 24: Face viewer
  260.2, // 25: Suspicious chair side-eye
  265.2, // 26: Wrap-up talking
  288.0, // 27: Outro wave
  294.2, // 28: Invisible wall bonk
  299.6, // 29: Outro wave
  319.2, // 30: Final hero jump
];

function getSegmentIndex(t) {
  let idx = 0;
  for (let i = 0; i < POSE_SEGMENTS.length; i++) {
    if (t >= POSE_SEGMENTS[i]) idx = i;
    else break;
  }
  return idx;
}

function computeDaveSegmentPose(segIdx, t, talkEnv) {
  const p = createNeutralPose();

  switch (segIdx) {
    case 0: {
      const fall = clamp(t / 0.45, 0, 1);
      p.rootY = (1 - fall * fall) * 5.0;
      if (t >= 0.45 && t < 0.85) {
        const sq = Math.sin(((t - 0.45) / 0.4) * Math.PI);
        p.scaleX = 1 + sq * 0.32;
        p.scaleY = 1 - sq * 0.28;
        p.scaleZ = 1 + sq * 0.32;
        p.legLHipX = -0.5 * sq;
        p.legLKneeX = 0.9 * sq;
        p.legRHipX = -0.5 * sq;
        p.legRKneeX = 0.9 * sq;
      }
      return p;
    }
    case 1: {
      // 1.0 - 3.28s: Clean hero wave as 3D storybook & artifacts launch behind Dave
      p.pelvisY = 0.92 + Math.abs(Math.sin(t * 4.2)) * 0.03;
      const waveOsc = Math.sin(t * 10.0) * 0.28;
      setArm(p, 'R', { lift: 2.05, out: 0.88 + waveOsc, elbow: 0.35 });
      setArm(p, 'L', { lift: 0.24 + talkEnv * 0.16, out: 0.28, elbow: 0.35 });
      p.browLY = 0.132;
      p.browRY = 0.132;
      return p;
    }
    case 2: {
      // 3.28 - 4.48s: Gesture toward self on "my name is Dave,"
      // 4.48 - 7.20s: Open both arms wide on "and welcome to Unwritten Stories."
      applyTalkingGesture(p, t, talkEnv);
      const wideBlend = smoothstep(4.42, 4.76, t);
      const selfArmR = { lift: 1.05, out: 0.25, sweep: 0.55, elbow: 1.15 };
      const wideArmR = { lift: 1.48, out: 1.18, sweep: -0.15, elbow: 0.22 };
      const selfArmL = { lift: 0.25, out: 0.24, sweep: 0.0, elbow: 0.45 };
      const wideArmL = { lift: 1.48, out: 1.18, sweep: -0.15, elbow: 0.22 };
      setArm(p, 'R', {
        lift: lerp(selfArmR.lift, wideArmR.lift, wideBlend),
        out: lerp(selfArmR.out, wideArmR.out, wideBlend),
        sweep: lerp(selfArmR.sweep, wideArmR.sweep, wideBlend),
        elbow: lerp(selfArmR.elbow, wideArmR.elbow, wideBlend),
      });
      setArm(p, 'L', {
        lift: lerp(selfArmL.lift, wideArmL.lift, wideBlend),
        out: lerp(selfArmL.out, wideArmL.out, wideBlend),
        sweep: lerp(selfArmL.sweep, wideArmL.sweep, wideBlend),
        elbow: lerp(selfArmL.elbow, wideArmL.elbow, wideBlend),
      });
      p.torsoRotX = lerp(-0.04, -0.10, wideBlend);
      p.browLY = 0.13;
      p.browRY = 0.13;
      return p;
    }
    case 3: {
      // 7.20 - 8.96s: Shrug at camera on "And yes,"
      // 8.96 - 9.76s: Hold slight surprised shrug during 3D wireframe scan
      applyTalkingGesture(p, t, talkEnv);
      const shrug = smoothstep(7.25, 7.60, t);
      setArm(p, 'R', { lift: 0.85 * shrug + 0.25, out: 0.72 * shrug + 0.2, elbow: 1.05 });
      setArm(p, 'L', { lift: 0.85 * shrug + 0.25, out: 0.72 * shrug + 0.2, elbow: 1.05 });
      p.headRotZ = 0.08 * shrug;
      if (t >= 8.96) {
        p.browLZ = 0.16;
        p.browRZ = -0.10;
      }
      return p;
    }
    case 4: {
      // 9.76s+: Proud posture-puff pose on "me."
      applyTalkingGesture(p, t, talkEnv);
      p.torsoRotX = -0.18;
      p.pelvisY = 0.97;
      p.browLY = 0.135;
      p.browRY = 0.135;
      return p;
    }
    case 5: {
      // 12.20-13.35: Slight slouch -> 13.35-14.40: Snap ramrod-straight + mini hop + hands on hips + chin lift
      // 14.40-15.92: Shampoo hair flip -> 15.92-19.52: Energetic bounce + swat 8h clock at 18.0-19.2s
      applyTalkingGesture(p, t, talkEnv);
      if (t < 13.35) {
        const droop = smoothstep(12.2, 13.1, t);
        p.torsoRotX = 0.16 * droop;
        p.headRotX = 0.12 * droop;
      } else if (t < 14.40) {
        const snap = smoothstep(13.35, 13.52, t);
        const hop = t < 13.68 ? Math.sin(((t - 13.35) / 0.33) * Math.PI) * 0.18 : 0;
        p.rootY = hop;
        p.torsoRotX = lerp(0.16, -0.07, snap);
        p.headRotX = -0.10 * snap;
        p.pelvisY = 0.96;
        // Hands-on-hips superhero stance
        setArm(p, 'R', { lift: 0.55, out: 0.72, sweep: -0.25, elbow: 1.38 });
        setArm(p, 'L', { lift: 0.55, out: 0.72, sweep: -0.25, elbow: 1.38 });
        p.browLY = 0.135;
        p.browRY = 0.135;
      } else if (t < 15.92) {
        // Shampoo-commercial hair flip
        const flip = t < 15.35 ? Math.sin(((t - 14.40) / 0.95) * Math.PI) : 0;
        p.headRotY = Math.sin((t - 14.40) * 5.2) * 0.38 * flip;
        p.headRotZ = -0.24 * flip;
        p.headRotX = -0.12 * flip;
        p.browLY = 0.14;
        p.browRY = 0.14;
      } else {
        // 15.92 - 19.52s: Wide-awake energetic bounce + casual swat of 8h clock (18.0-19.2s)
        p.pelvisY = 0.92 + Math.abs(Math.sin(t * 7.5)) * 0.045;
        if (t >= 18.0 && t < 19.2) {
          const swat = Math.sin(((t - 18.0) / 1.2) * Math.PI);
          setArm(p, 'R', { lift: 1.35 * swat + 0.3, out: 0.3 + 1.15 * swat, sweep: 0.65 - 1.45 * swat, elbow: 0.45 });
        }
      }
      return p;
    }
    case 6: {
      // 19.52 - 24.48s: Full comedic deflation + thumb gesture + defeated mug sip
      // 24.48 - 26.00s: Snap back awake, tuck mug, perk-up shoulder roll, step toward typing position
      if (t < 24.48) {
        applyTalkingGesture(p, t, talkEnv);
        p.torsoRotX = 0.26;
        p.headRotX = 0.16;
        p.lidDroop = 0.72;
        p.browLZ = 0.2;
        p.browRZ = -0.2;
        if (t >= 20.0 && t < 22.2) {
          // Lazily thumb over shoulder / at camera with left hand; right holds mug
          setArm(p, 'L', { lift: 1.05, out: 0.48, sweep: -0.35, elbow: 1.35 });
          setArm(p, 'R', { lift: 0.82, out: 0.24, sweep: 0.35, elbow: 1.15 });
        } else if (t >= 22.2) {
          // Slow defeated sip from coffee mug
          const sip = smoothstep(22.2, 22.9, t) * (1 - smoothstep(23.8, 24.4, t));
          setArm(p, 'R', { lift: lerp(0.82, 1.48, sip), out: 0.2, sweep: lerp(0.35, 0.72, sip), elbow: lerp(1.15, 1.62, sip) });
          p.headRotX = 0.16 - 0.14 * sip;
        }
      } else {
        const wake = smoothstep(24.48, 24.85, t);
        const step = smoothstep(25.1, 25.95, t);
        const roll = t < 25.35 ? Math.sin(((t - 24.48) / 0.87) * Math.PI) : 0;
        p.torsoRotX = lerp(0.26, 0.04, wake);
        p.lidDroop = lerp(0.72, 0.0, wake);
        p.pelvisY = 0.92 + roll * 0.04;
        p.rootX = lerp(0, -0.68, step);
        p.rootZ = lerp(0, 0.15, step);
        p.rootRotY = lerp(0, 1.22, step);
        setArm(p, 'R', { lift: 0.35 + roll * 0.35, out: 0.32 + roll * 0.2, elbow: 0.55 });
        setArm(p, 'L', { lift: 0.35 + roll * 0.35, out: 0.32 + roll * 0.2, elbow: 0.55 });
      }
      return p;
    }
    case 7: {
      // 26.00-28.30: Push glasses up with right hand -> 28.30-32.30: Rapid typing + lean closer + squint
      p.rootX = -0.68;
      p.rootZ = 0.15;
      p.rootRotY = 1.22;
      if (t >= 26.35 && t < 27.45) {
        const push = Math.sin(((t - 26.35) / 1.1) * Math.PI);
        setArm(p, 'R', { lift: 1.55 * push + 0.35, out: 0.18, sweep: 0.55 * push, elbow: 1.55 * push + 0.4 });
        setArm(p, 'L', { lift: 0.65, out: 0.22, elbow: 0.6 });
      } else {
        const lean = smoothstep(28.30, 32.0, t);
        p.torsoRotX = 0.08 + 0.22 * lean;
        p.headRotX = 0.06 + 0.12 * lean;
        p.lidDroop = 0.36 * lean;
        const speed = t >= 28.3 ? 32 : 22;
        const typing = Math.sin(t * speed);
        setArm(p, 'L', { lift: 1.05, out: 0.2, elbow: 0.78 - typing * 0.24 });
        setArm(p, 'R', { lift: 1.05, out: 0.2, elbow: 0.78 + typing * 0.24 });
      }
      return p;
    }
    case 8: {
      // 32.30-35.34: Both hands on head in comedic despair -> 35.34-38.56: Cautiously poke one key
      p.rootX = -0.68;
      p.rootZ = 0.15;
      p.rootRotY = 1.22;
      if (t < 35.4) {
        p.torsoRotX = 0.26 + Math.abs(Math.sin(t * 7)) * 0.08;
        p.headRotX = 0.18;
        p.browLZ = 0.25;
        p.browRZ = -0.25;
        setArm(p, 'R', { lift: 2.08, out: 0.44, sweep: 0.15, elbow: 1.65 });
        setArm(p, 'L', { lift: 2.08, out: 0.44, sweep: 0.15, elbow: 1.65 });
      } else {
        const poke = smoothstep(35.8, 37.2, t);
        p.torsoRotX = lerp(0.18, -0.06, poke);
        setArm(p, 'R', { lift: 1.08, out: 0.1, sweep: 0.42 * poke, elbow: 0.18 });
        setArm(p, 'L', { lift: 0.35, out: 0.32, elbow: 0.7 });
      }
      return p;
    }
    case 9: {
      // 38.56-40.00: Green burst hands up -> 40.00-42.80: Lift hands away like a bomb + shrug
      p.rootX = -0.68;
      p.rootZ = 0.15;
      p.rootRotY = 1.22;
      if (t < 40.0) {
        setArm(p, 'L', { lift: 2.35, out: 0.48, elbow: 0.3 });
        setArm(p, 'R', { lift: 2.35, out: 0.48, elbow: 0.3 });
        p.pelvisY = 0.92 + Math.abs(Math.sin(t * 8)) * 0.1;
        p.headRotY = -0.65;
        p.browLY = 0.135;
        p.browRY = 0.135;
      } else {
        const backOff = smoothstep(40.0, 40.6, t);
        p.torsoRotX = -0.14 * backOff;
        p.headRotZ = Math.sin(t * 2.5) * 0.08;
        p.rootRotY = lerp(1.22, 0.35, backOff);
        setArm(p, 'L', { lift: 1.35, out: 0.65, sweep: -0.25, elbow: 1.15 });
        setArm(p, 'R', { lift: 1.35, out: 0.65, sweep: -0.25, elbow: 1.15 });
      }
      return p;
    }
    case 10: {
      // 42.80-49.76: Fast typing -> 49.76-52.32: Sarcastic thumbs-up -> 52.32-58.10: Sweep desk -> 58.10+: Tell stories
      if (t < 49.76) {
        p.rootX = -0.68;
        p.rootZ = 0.15;
        p.rootRotY = 1.22;
        const typing = Math.sin(t * 34);
        setArm(p, 'L', { lift: 1.05, out: 0.2, elbow: 0.78 - typing * 0.24 });
        setArm(p, 'R', { lift: 1.05, out: 0.2, elbow: 0.78 + typing * 0.24 });
      } else if (t < 52.32) {
        p.rootX = -0.68;
        p.rootZ = 0.15;
        p.rootRotY = lerp(1.22, 0.18, smoothstep(49.76, 50.2, t));
        p.lidDroop = 0.56;
        p.browLZ = 0.22;
        p.browRZ = -0.05;
        setArm(p, 'R', { lift: 1.18, out: 0.35, sweep: 0.52, elbow: 1.05 });
        setArm(p, 'L', { lift: 0.24, out: 0.22, elbow: 0.4 });
      } else if (t < 58.10) {
        p.rootX = lerp(-0.68, 0, smoothstep(55.8, 57.6, t));
        p.rootZ = lerp(0.15, 0, smoothstep(55.8, 57.6, t));
        p.rootRotY = lerp(0.85, 0, smoothstep(55.0, 57.0, t));
        if (t >= 54.85 && t < 56.35) {
          const sw = (t - 54.85) / 1.5;
          setArm(p, 'R', { lift: 1.35, out: 1.15 * Math.sin(sw * Math.PI), sweep: lerp(0.95, -1.25, sw), elbow: 0.28 });
          setArm(p, 'L', { lift: 0.3, out: 0.3, elbow: 0.5 });
        } else {
          applyTalkingGesture(p, t, talkEnv);
        }
      } else {
        applyTalkingGesture(p, t, talkEnv);
        setArm(p, 'R', { lift: 1.12, out: 0.38, sweep: 0.48, elbow: 0.75 });
      }
      return p;
    }
    case 11: {
      p.rootX = -0.95;
      p.rootZ = 0.55;
      p.rootRotY = 0.45;
      setArm(p, 'L', { lift: 1.95, out: 0.48, elbow: 0.35 });
      setArm(p, 'R', { lift: 1.95, out: 0.48, elbow: 0.35 });
      p.headRotY = Math.sin(t * 7) * 0.18;
      p.browLZ = 0.22;
      p.browRZ = -0.22;
      return p;
    }
    case 12: {
      p.rootX = -0.95;
      p.rootZ = 0.55;
      p.rootRotY = 0.45;
      p.torsoRotX = -0.22;
      setArm(p, 'L', { lift: 1.3, out: 0.52, elbow: 0.4 });
      setArm(p, 'R', { lift: 1.3, out: 0.52, elbow: 0.4 });
      p.browLY = 0.135;
      p.browRY = 0.135;
      return p;
    }
    case 13: {
      p.rootX = -1.5 + (t - 78.0) * 0.45;
      p.rootZ = 0.4;
      p.rootRotY = 1.2;
      applyWalkCycle(p, t, 6.2, false);
      return p;
    }
    case 14: {
      p.rootX = 0.25;
      p.rootZ = 0.4;
      p.rootRotY = 0.3;
      p.torsoRotX = 0.34;
      setArm(p, 'R', { lift: 1.05, out: 0.28, elbow: 0.75 });
      setArm(p, 'L', { lift: 0.2, out: 0.24, elbow: 0.35 });
      p.browLZ = 0.18;
      return p;
    }
    case 15: {
      const recoil = smoothstep(94.1, 94.8, t);
      p.rootX = -0.45 * recoil;
      p.rootZ = 0.25 - 0.35 * recoil;
      p.rootRotY = 0.35 * recoil;
      p.torsoRotX = -0.22 * recoil;
      setArm(p, 'L', { lift: 1.75 * recoil, out: 0.5, elbow: 0.4 });
      setArm(p, 'R', { lift: 1.75 * recoil, out: 0.5, elbow: 0.4 });
      p.browLY = 0.14;
      p.browRY = 0.14;
      return p;
    }
    case 16: {
      p.rootX = -0.65;
      p.rootZ = 0.35;
      p.rootRotY = 0.28 + Math.sin(t * 1.2) * 0.12;
      applyTalkingGesture(p, t, talkEnv);
      return p;
    }
    case 17: {
      p.rootX = -0.65;
      p.rootZ = 0.35;
      p.rootRotY = 1.05;
      setArm(p, 'R', { lift: 1.55, out: 0.28, elbow: 0.08 });
      setArm(p, 'L', { lift: 0.28, out: 0.26, elbow: 0.35 });
      p.browLZ = 0.22;
      p.browRZ = -0.22;
      return p;
    }
    case 18:
    case 20:
    case 22:
    case 24:
    case 26: {
      // 265.20 - 288.00s: Wrap-up Lab -> Glitch Gag -> Journey Steps -> Callbacks -> Popcorn & Chaos
      if (t < 268.40) {
        applyTalkingGesture(p, t, talkEnv);
        if (t >= 266.50) {
          const poke = Math.sin((t - 266.50) * 6);
          setArm(p, 'R', { lift: 1.35 + poke * 0.12, out: 0.58, sweep: 0.25, elbow: 0.45 });
        }
      } else if (t < 273.50) {
        applyTalkingGesture(p, t, talkEnv);
        if (t >= 269.50 && t < 272.20) {
          p.headRotX = -0.22;
          p.browLZ = 0.22;
          p.browRZ = -0.14;
        }
        if (t >= 272.10 && t < 272.75) {
          const smack = Math.sin(((t - 272.10) / 0.65) * Math.PI);
          setArm(p, 'R', { lift: 1.48 * smack + 0.3, out: 0.68 * smack + 0.2, sweep: 0.35, elbow: 0.32 });
        }
      } else if (t < 277.18) {
        const walkP = clamp((t - 273.50) / 3.2, 0, 1);
        p.rootZ = lerp(-0.35, 0.45, walkP);
        if (walkP < 0.85) {
          applyWalkCycle(p, t, 5.8, false);
        } else {
          applyTalkingGesture(p, t, talkEnv);
        }
        setArm(p, 'R', { lift: 1.15, out: 0.45, sweep: 0.35, elbow: 0.55 });
      } else if (t < 279.26) {
        applyTalkingGesture(p, t, talkEnv);
        p.torsoRotX = 0.14;
        p.headRotY = -0.15;
        setArm(p, 'R', { lift: 1.25, out: 0.52, elbow: 0.45 });
      } else if (t < 281.18) {
        applyTalkingGesture(p, t, talkEnv);
        const snap = t >= 279.26 && t < 280.10 ? Math.sin(((t - 279.26) / 0.84) * Math.PI) : 0;
        setArm(p, 'R', { lift: 1.55 * snap + 0.35, out: 0.65 * snap + 0.25, elbow: 0.85 });
      } else if (t < 284.20) {
        applyTalkingGesture(p, t, talkEnv);
        p.torsoRotX = -0.12;
        setArm(p, 'R', { lift: 0.92, out: 0.28, sweep: 0.45, elbow: 1.25 });
      } else {
        p.rootX = -0.95;
        p.rootZ = 1.05;
        p.rootRotY = 0.25;
        p.headRotX = Math.sin(t * 4.2) * 0.08;
        setArm(p, 'R', { lift: 0.95, out: 0.26, sweep: 0.45, elbow: 1.25 });
        const munch = Math.abs(Math.sin(t * 3.8));
        setArm(p, 'L', { lift: 0.85 + munch * 0.55, out: 0.2, sweep: 0.55, elbow: 1.15 + munch * 0.4 });
      }
      return p;
    }
    case 19: {
      // Broken-knees patrol with smooth turn (zero 1-frame 180° snap!)
      p.rootX = Math.sin(t * 1.15) * 1.15;
      p.rootRotY = Math.tanh(Math.cos(t * 1.15) * 3.5) * 1.25;
      applyWalkCycle(p, t, 6.8, true);
      return p;
    }
    case 21: {
      p.rootX = Math.sin((t - 218.0) * 1.1) * 0.65;
      p.rootRotY = 0.2;
      applyWalkCycle(p, t, 6.2, false);
      p.browLY = 0.13;
      p.browRY = 0.13;
      return p;
    }
    case 23: {
      applyTalkingGesture(p, t, talkEnv);
      p.rootRotY = 1.95;
      p.headRotY = -0.25;
      p.browLZ = 0.2;
      return p;
    }
    case 25: {
      applyTalkingGesture(p, t, talkEnv);
      p.rootRotY = 0.35;
      p.headRotY = 0.45;
      p.browLZ = 0.22;
      p.browRZ = -0.15;
      return p;
    }
    case 27:
    case 29: {
      p.pelvisY = 0.92 + Math.abs(Math.sin(t * 4.5)) * 0.035;
      setArm(p, 'R', { lift: 2.05, out: 0.85 + Math.sin(t * 9) * 0.25, elbow: 0.35 });
      setArm(p, 'L', { lift: 0.3 + talkEnv * 0.25, out: 0.28, elbow: 0.35 });
      return p;
    }
    case 28: {
      const bonk = Math.sin(clamp((t - 294.2) / 0.55, 0, 1) * Math.PI);
      p.rootZ = 0.78;
      p.scaleX = 1 + bonk * 0.2;
      p.scaleY = 1 - bonk * 0.15;
      p.scaleZ = 0.75;
      setArm(p, 'L', { lift: 1.55, out: 0.35, elbow: 0.05 });
      setArm(p, 'R', { lift: 1.55, out: 0.35, elbow: 0.05 });
      p.browLY = 0.135;
      p.browRY = 0.135;
      return p;
    }
    default: {
      const j = clamp((t - 319.2) / 0.9, 0, 1);
      p.rootY = Math.sin(j * Math.PI) * 1.1;
      setArm(p, 'L', { lift: 2.55, out: 0.45, elbow: 0.2 });
      setArm(p, 'R', { lift: 2.55, out: 0.45, elbow: 0.2 });
      p.legLKneeX = 0.7;
      p.legRKneeX = 0.7;
      return p;
    }
  }
}

const _cA = new THREE.Color();
const _cB = new THREE.Color();

const BEAT_PALETTES = [
  { start: 0.0,   rim: 0x38bdf8, bg: 0x0b1120, key: 0xfff7ed },
  { start: 60.5,  rim: 0xef4444, bg: 0x160918, key: 0xfecaca },
  { start: 78.0,  rim: 0xfbbf24, bg: 0x090d16, key: 0xfde68a },
  { start: 124.0, rim: 0xf97316, bg: 0x180e0a, key: 0xfdba74 },
  { start: 163.5, rim: 0x38bdf8, bg: 0x0b1120, key: 0xfff7ed },
  { start: 178.0, rim: 0x22d3ee, bg: 0x061523, key: 0xe0f2fe },
  { start: 226.0, rim: 0x38bdf8, bg: 0x0b1120, key: 0xfff7ed },
  { start: 248.5, rim: 0xa855f7, bg: 0x120b24, key: 0xe9d5ff },
  { start: 266.5, rim: 0x38bdf8, bg: 0x0b1120, key: 0xfff7ed },
];

export function updateSceneAtTime(t, { dave, world, camera, lights, scene }) {
  // 1. Shot-list Camera Director
  evaluateCameraShots(CAM_SHOTS, t, camera);
  // Micro-shake on error pops (32.5s, 33.3s, 34.1s) and twist-flip punch-in at 118.6s
  for (const et of [32.5, 33.3, 34.1]) {
    if (t >= et && t < et + 0.22) {
      const sp = (t - et) / 0.22;
      const amp = (1 - sp) * 0.055;
      camera.position.x += Math.sin(sp * 36) * amp;
      camera.position.y += Math.cos(sp * 42) * amp * 0.7;
    }
  }
  if (t >= 284.20 && t < 288.12) {
    camera.position.x += Math.sin(t * 17) * 0.035;
    camera.position.y += Math.cos(t * 21) * 0.025;
  }
  if (t >= 118.60 && t < 119.80) {
    const punch = smoothstep(118.60, 118.85, t);
    camera.fov = lerp(38, 33, punch);
    camera.position.z = lerp(3.6, 3.05, punch);
    camera.updateProjectionMatrix();
    if (t < 118.85) {
      const sp = (t - 118.60) / 0.25;
      const amp = (1 - sp) * 0.075;
      camera.position.x += Math.sin(sp * 44) * amp;
      camera.position.y += Math.cos(sp * 38) * amp * 0.8;
    }
  }

  // 2. Orbiting pebbles + star/dust field
  for (const p of world.pebbles) {
    const a = p.userData.angle + t * p.userData.speed;
    p.position.x = Math.cos(a) * p.userData.dist;
    p.position.z = Math.sin(a) * p.userData.dist;
    p.position.y = p.userData.baseY + Math.sin(t * 1.6 + p.userData.angle) * 0.18;
    p.rotation.x = t * 0.5 + p.userData.angle;
    p.rotation.y = t * 0.7;
  }
  if (world.dustField) {
    world.dustField.rotation.y = t * 0.015;
  }
  if (world.studioGroup) {
    world.studioGroup.visible = t < 26.0 || t >= 266.5;
  }

  // 3. Word-accurate multi-shape mouth, double-blink, pupil look, and hair tuft
  const { energy: speech, shape, stressed } = getWordSpeechState(WORD_TIMINGS, t);
  if (dave.mouthTextures) {
    let mKey = 'smile';
    if ((t >= 94.1 && t <= 98.0) || (t >= 68.0 && t <= 71.5)) mKey = 'shock';
    else if ((t >= 30.8 && t <= 38.0) || (t >= 19.5 && t <= 25.5)) mKey = 'worried';
    else if (t >= 218.0 && t <= 225.5) mKey = 'smug';
    else if (speech > 0.12) mKey = shape === 3 ? 'round' : shape === 2 ? 'open' : 'smile';
    if (dave.mouth.material.map !== dave.mouthTextures[mKey]) {
      dave.mouth.material.map = dave.mouthTextures[mKey];
    }
    dave.mouth.scale.set(1 + speech * 0.16, 1 + speech * 0.25, 1);
  } else {
    dave.mouth.scale.set(1.0 + speech * 0.22, 1.0 + speech * 2.7, 1);
  }

  // Double-blink every 3.8s
  const blinkPhase = t % 3.8;
  const isBlinking = (blinkPhase > 3.42 && blinkPhase < 3.54) || (blinkPhase > 3.62 && blinkPhase < 3.74);
  const blinkScale = isBlinking ? 0.12 : 1.0;
  dave.eyeL.scale.y = blinkScale;
  dave.eyeR.scale.y = blinkScale;

  // Hair tuft bounce (springy 1.0 -> 1.35 -> 1.0 on "probably better hair," 14.40-15.92s)
  const hairBoost = t >= 14.40 && t < 15.92 ? Math.sin(((t - 14.40) / 1.52) * Math.PI) * 0.35 : 0;
  dave.hairTuft.rotation.x = 0.7 + Math.sin(t * 5.2) * 0.06 + speech * 0.07 - hairBoost * 0.35;
  dave.hairTuft.scale.setScalar(1 + hairBoost);

  // 3D-first Opening Choreography (0.00 - 10.32s)
  if (world.openingGroup) {
    world.openingGroup.visible = t < 10.5;
    if (world.openingGroup.visible) {
      // 0.00 - 1.60s: Spotlight cone snaps on + floor ripple + landing shockwave + 12 dust cubes
      if (world.bootSpotCone) {
        const spotOn = t >= 0.08 && t < 2.3;
        world.bootSpotCone.visible = spotOn;
        if (spotOn) {
          const spotFade = (1 - smoothstep(1.6, 2.3, t)) * smoothstep(0.08, 0.18, t);
          world.bootSpotCone.material.opacity = 0.22 * spotFade;
        }
      }
      if (world.shockRing) {
        const inBoot = t >= 0.08 && t < 0.44;
        const inDrop = t >= 0.45 && t < 1.35;
        world.shockRing.visible = inBoot || inDrop;
        if (inBoot) {
          const p = (t - 0.08) / 0.36;
          world.shockRing.scale.setScalar(0.3 + p * 2.2);
          world.shockRing.material.opacity = 0.7 * (1 - p);
        } else if (inDrop) {
          const p = (t - 0.45) / 0.90;
          world.shockRing.scale.setScalar(0.4 + p * 3.4);
          world.shockRing.material.opacity = 0.92 * (1 - p);
        }
      }
      if (world.dustCubes) {
        const dustActive = t >= 0.45 && t < 1.45;
        const dt = t - 0.45;
        for (const cube of world.dustCubes) {
          cube.visible = dustActive;
          if (dustActive) {
            const { angle, speed, up, spin } = cube.userData;
            const r = speed * dt;
            const y = Math.max(0.04, up * dt - 4.2 * dt * dt);
            cube.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
            cube.rotation.set(dt * spin, dt * spin * 1.3, 0);
            cube.scale.setScalar(Math.max(0.01, 1 - dt * 0.95));
          }
        }
      }

      // 1.60 - 7.20s: Stylized 3D hardcover book rises behind Dave, opens, then flattens at 4.48s
      if (world.storyBook) {
        const bookVis = t >= 1.55 && t < 7.20;
        world.storyBook.visible = bookVis;
        if (bookVis) {
          const rise = smoothstep(1.55, 2.05, t) * (1 - smoothstep(6.75, 7.20, t));
          world.storyBook.position.set(0, -1.2 + rise * 2.75 + Math.sin(t * 2.2) * 0.04, -1.25);
          world.storyBook.scale.setScalar(0.95 * rise);
          const openAmt = smoothstep(1.85, 2.25, t) * 0.95 + smoothstep(4.45, 4.80, t) * 0.45;
          world.bookLeft.rotation.y = openAmt;
          world.bookRight.rotation.y = -openAmt;
          world.storyBook.rotation.x = smoothstep(4.45, 4.85, t) * 0.55;
        }
      }

      // 2.08 / 2.48 / 2.80s: 3 Orbiting Story Artifacts (freeze-frame slowdown on 3.28-4.48s)
      const orbitPhase =
        t < 3.28
          ? t * 2.6
          : t < 4.48
            ? 3.28 * 2.6 + (t - 3.28) * 0.25
            : 3.28 * 2.6 + 1.2 * 0.25 + (t - 4.48) * 3.8;
      const artExit = 1 - smoothstep(4.48, 4.88, t);
      const artifacts = [
        [world.miniDoor, 2.08, 0.0],
        [world.miniWallet, 2.48, (Math.PI * 2) / 3],
        [world.miniZombie, 2.80, (Math.PI * 4) / 3],
      ];
      for (const [art, startT, offsetAng] of artifacts) {
        if (!art) continue;
        const vis = t >= startT && t < 4.90;
        art.visible = vis;
        if (vis) {
          const pop = smoothstep(startT, startT + 0.24, t) * artExit;
          const ang = orbitPhase + offsetAng;
          const rad = lerp(0.2, 1.28, smoothstep(startT, startT + 0.32, t));
          art.position.set(Math.cos(ang) * rad, 1.35 + Math.sin(ang * 2) * 0.14, Math.sin(ang) * rad);
          art.rotation.y = -ang + t * 0.8;
          art.scale.setScalar(Math.max(0.001, pop));
        }
      }

      // 3.28 - 4.48s: Diegetic 3D Name Plaque ("DAVE") swings out beside shoulder
      if (world.daveNamePlaque) {
        const nameVis = t >= 3.28 && t < 4.65;
        world.daveNamePlaque.visible = nameVis;
        if (nameVis) {
          const inP = smoothstep(3.28, 3.55, t);
          const outP = 1 - smoothstep(4.45, 4.65, t);
          const spring = Math.sin(inP * Math.PI * 0.72) * 1.08;
          world.daveNamePlaque.scale.setScalar(Math.max(0.001, Math.min(1.22, spring * 1.15) * outP));
          world.daveNamePlaque.rotation.y = -0.35 + (1 - inP) * 1.1;
          world.daveNamePlaque.position.set(0.92, 1.54 + Math.sin(t * 3.0) * 0.02, 0.48);
        }
      }

      // 4.48 - 7.20s: 8 Flying glowing paper pages + 3D ink-ribbon arc ("Unwritten Stories")
      if (world.flyingPages) {
        const pagesVis = t >= 4.48 && t < 7.20;
        for (const pg of world.flyingPages) {
          pg.visible = pagesVis;
          if (pagesVis) {
            const dt = t - 4.48 - pg.userData.idx * 0.12;
            if (dt < 0) {
              pg.visible = false;
            } else {
              const fade = 1 - smoothstep(6.75, 7.20, t);
              pg.position.set(
                pg.userData.ox * smoothstep(0, 1.2, dt) + Math.sin(dt * 3 + pg.userData.idx) * 0.18,
                1.35 + dt * 1.15,
                pg.userData.oz - 0.5
              );
              pg.rotation.set(dt * 1.6, dt * 1.2 + pg.userData.idx, Math.sin(dt * 4) * 0.35);
              pg.scale.setScalar(Math.max(0.001, smoothstep(0, 0.25, dt) * fade));
            }
          }
        }
      }
      if (world.inkRibbon) {
        const ribVis = t >= 5.44 && t < 7.20;
        world.inkRibbon.visible = ribVis;
        if (ribVis) {
          const sweep = smoothstep(5.44, 6.24, t);
          const fade = 1 - smoothstep(6.85, 7.20, t);
          world.inkRibbon.scale.setScalar(Math.max(0.001, sweep * fade));
          world.inkRibbon.rotation.z = -0.4 + sweep * 0.45;
        }
      }

      // 8.96 - 9.76s: 3D Wireframe "Built in Code" Scan Box + Laser Plane + rig: dave.js tag
      if (world.codeScanGroup) {
        const scanVis = t >= 8.96 && t < 9.92;
        world.codeScanGroup.visible = scanVis;
        if (scanVis) {
          const popIn = smoothstep(8.96, 9.08, t);
          const popOut = 1 - smoothstep(9.76, 9.92, t);
          world.codeScanGroup.scale.setScalar(Math.max(0.001, popIn * popOut));
          if (world.scanPlane) {
            const sweepP = clamp((t - 8.96) / 0.80, 0, 1);
            world.scanPlane.position.y = 0.08 + sweepP * 1.95;
          }
          if (world.wireClone) {
            world.wireClone.visible = t >= 9.05 && t <= 9.55;
          }
          const axis = world.codeScanGroup.children[1];
          if (axis) axis.rotation.y = t * 3.5;
        }
      }
    }
  }

  // 4. World Props Visibility & Beat Choreography (varied entrances + Easter egg chair)
  // Beat 1: Desk (26.0 - 58.0s) rises up from floor panels, swept off-stage at 55.0s
  const deskRise = t >= 26.0 && t < 57.5 ? smoothstep(26.0, 26.6, t) * (1 - smoothstep(56.2, 57.5, t)) : 0;
  const deskSweep = t >= 55.0 && t < 57.6 ? smoothstep(55.0, 56.6, t) : 0;
  world.deskGroup.visible = deskRise > 0.001 && deskSweep < 0.99;
  world.deskGroup.scale.setScalar(1);
  world.deskGroup.position.set(0.62 + deskSweep * 5.8, -1.6 * (1 - deskRise), 0.15 - deskSweep * 2.5);
  world.deskGroup.rotation.y = -1.22 + deskSweep * 0.65;

  if (world.glassesGlint) {
    const gOn = t >= 26.45 && t < 27.35;
    world.glassesGlint.visible = gOn;
    if (gOn) {
      const gp = (t - 26.45) / 0.90;
      world.glassesGlint.position.x = lerp(-0.22, 0.22, gp);
    }
  }

  if (world.deskGroup.visible) {
    const isErr = t >= 32.3 && t < 38.56;
    const isWorks = t >= 38.56;
    const tex = isWorks
      ? world.screenTextures.pass
      : isErr && Math.sin(t * 14) > -0.3
      ? world.screenTextures.error
      : world.screenTextures.code;
    world.screenMatL.map = tex;
    world.screenMatL.emissiveMap = tex;
    world.screenMatR.map = tex;
    world.screenMatR.emissiveMap = tex;
    if (world.deskLight) {
      world.deskLight.color.setHex(isWorks ? 0x22c55e : isErr ? 0xef4444 : 0x38bdf8);
      const errPulse = isErr ? 1.8 + Math.sin(t * 18) * 0.65 : 2.0;
      world.deskLight.intensity = deskRise * errPulse * smoothstep(26.2, 27.0, t);
    }
    if (world.deskClock && world.dcHandPivot) {
      const cOn = t >= 28.30 && t < 32.30;
      world.deskClock.visible = cOn;
      if (cOn) {
        const cp = (t - 28.30) / 4.0;
        world.dcHandPivot.rotation.z = -cp * Math.PI * 4;
      }
    }
    if (world.deskMugs) {
      const mugTimes = [29.2, 30.3, 31.4];
      for (let i = 0; i < world.deskMugs.length; i++) {
        const m = world.deskMugs[i];
        const mOn = t >= mugTimes[i];
        m.visible = mOn;
        if (mOn) m.scale.setScalar(smoothstep(mugTimes[i], mugTimes[i] + 0.18, t));
      }
    }
    if (world.errPopups) {
      const errTimes = [32.5, 33.3, 34.1];
      for (let i = 0; i < world.errPopups.length; i++) {
        const ep = world.errPopups[i];
        const epOn = t >= errTimes[i] && t < 38.56;
        ep.visible = epOn;
        if (epOn) ep.scale.setScalar(smoothstep(errTimes[i], errTimes[i] + 0.16, t));
      }
    }
    if (world.kbSmoke) {
      const smOn = t >= 32.30 && t < 36.50;
      for (const sm of world.kbSmoke) {
        sm.visible = smOn;
        if (smOn) {
          const ph = ((t * 0.9 + sm.userData.idx * 0.2) % 1);
          sm.position.set((sm.userData.idx - 2) * 0.1, 0.96 + ph * 0.45, 0.18);
          sm.rotation.set(ph * 3, ph * 2, 0);
          sm.scale.setScalar(Math.sin(ph * Math.PI) * 1.1);
        }
      }
    }
    if (world.greenSparkles) {
      const gsOn = t >= 38.56 && t < 40.10;
      for (const gs of world.greenSparkles) {
        gs.visible = gsOn;
        if (gsOn) {
          const dt = t - 38.56;
          const r = 0.2 + dt * 1.15;
          gs.position.set(Math.cos(gs.userData.ang) * r, 1.35 + dt * 1.1, Math.sin(gs.userData.ang) * r * 0.6);
          gs.rotation.set(dt * 6, dt * 5, 0);
          gs.scale.setScalar(Math.max(0.001, 1 - dt * 0.65));
        }
      }
    }
    if (world.monitor3) {
      const m3On = t >= 44.5;
      world.monitor3.visible = m3On;
      if (m3On) world.monitor3.scale.setScalar(0.88 * smoothstep(44.5, 44.8, t));
    }
    if (world.monitor4 && world.monitor5) {
      const wOn = t >= 47.0;
      world.monitor4.visible = wOn;
      world.monitor5.visible = wOn;
      if (wOn) {
        const ws = 0.86 * smoothstep(47.0, 47.3, t);
        world.monitor4.scale.setScalar(ws);
        world.monitor5.scale.setScalar(ws);
      }
    }
    for (let i = 0; i < world.codeCubes.length; i++) {
      const c = world.codeCubes[i];
      const a = t * 2.4 + (i / 6) * Math.PI * 2;
      c.position.set(Math.cos(a) * 1.35, 1.55 + Math.sin(t * 3 + i) * 0.25, Math.sin(a) * 0.75);
      c.rotation.set(t * 2, t * 3, 0);
      c.material.color.setHex(isWorks ? 0x4ade80 : 0xef4444);
      c.material.emissive.setHex(isWorks ? 0x22c55e : 0xef4444);
    }
  }

  // 58.10 - 60.33s: Warm storytelling spotlight + 3D storybook in Dave's hand
  if (world.storySpotCone) {
    world.storySpotCone.visible = t >= 58.10 && t < 60.40;
    if (world.storySpotCone.visible) {
      world.storySpotCone.material.opacity = 0.18 * smoothstep(58.10, 58.60, t);
    }
  }
  if (world.handBook) {
    const hbOn = t >= 58.10 && t < 60.40;
    world.handBook.visible = hbOn;
    if (hbOn) {
      const pop = smoothstep(58.10, 58.55, t);
      world.handBook.position.set(0.32, 1.18 + Math.sin(t * 3) * 0.03, 0.42);
      world.handBook.rotation.set(-0.25, -0.35, 0.15);
      world.handBook.scale.setScalar(Math.max(0.001, pop));
    }
  }

  // Beat 2: Mystery Door (60.5 - 77.5s, and reused for "Mysteries" 112.40 - 113.38s)
  const isGenreDoor = t >= 112.40 && t < 113.38;
  const doorDrop = isGenreDoor ? 1 : (t >= 60.5 && t < 77.5 ? smoothstep(60.5, 61.0, t) * (1 - smoothstep(77.0, 77.5, t)) : 0);
  world.doorGroup.visible = doorDrop > 0.001;
  world.doorGroup.scale.setScalar(1);
  world.doorGroup.position.set(0, 3.6 * (1 - doorDrop), -1.35);
  if (world.doorGroup.visible) {
    const openT = isGenreDoor ? 0.8 : smoothstep(68.0, 69.4, t);
    world.doorPivot.rotation.y = -openT * 1.65;
    world.glowPlaneMat.emissiveIntensity = 1.2 + openT * 2.5;
    if (world.doorShaft) world.doorShaft.material.opacity = openT * 0.16;
    if (world.doorLight) world.doorLight.intensity = openT * 3.2;
    if (world.doorEyes) {
      const showEyes = openT > 0.35;
      world.doorEyes[0].visible = showEyes;
      world.doorEyes[1].visible = showEyes;
    }
  }

  // Beat 3: Noir Streetlamp, Low Wallet Insert (81.5-88s) & Over-the-Shoulder Open Wallet (92.2-96.2s)
  const noirS = popWindow(t, 78.0, 106.0, 0.4, 0.35);
  world.noirGroup.visible = noirS > 0.001;
  world.noirGroup.scale.setScalar(noirS);
  if (world.noirGroup.visible) {
    world.wallet.visible = t < 88.5;
    if (world.openWallet) {
      const showOpen = t >= 92.2 && t < 96.2;
      world.openWallet.visible = showOpen;
      if (showOpen) {
        const openFlap = smoothstep(93.8, 94.2, t);
        world.walletFlapPivot.rotation.y = -openFlap * 2.4;
        world.idInsert.position.y = 0.02 + openFlap * 0.08;
      }
    }
    if (world.rainDrops) {
      for (const rd of world.rainDrops) {
        const yCycle = (t * 2.8 + rd.userData.offset) % 1;
        rd.position.set(rd.userData.x, 4.2 - yCycle * 4.4, rd.userData.z);
      }
    }
  }

  // Beat 4: Apocalypse Camp (reused for "survival stories" 113.38-114.66s, main 123.70-163.5s)
  const isGenreCamp = t >= 113.38 && t < 114.66;
  const zombS = isGenreCamp ? 1 : popWindow(t, 123.7, 163.5, 0.35, 0.4);
  world.zombGroup.visible = zombS > 0.001;
  world.zombGroup.scale.setScalar(zombS);
  if (world.zombGroup.visible) {
    world.fireFlames.forEach((f, idx) => {
      f.scale.y = 0.85 + Math.sin(t * 14 + idx * 2.1) * 0.28;
    });
    if (world.fireEmbers) {
      world.fireEmbers.forEach((em) => {
        const cycle = (t * 0.9 + em.userData.idx * 0.13) % 1;
        em.position.set(em.userData.ox + Math.sin(t * 4 + em.userData.idx) * 0.08, 0.25 + cycle * 1.6, em.userData.oz);
        em.scale.setScalar(1 - cycle * 0.7);
      });
    }
    if (world.fireLight) {
      world.fireLight.intensity = 2.2 + Math.sin(t * 16) * 0.45;
    }
    // Articulated zombies shambling slowly toward camp (keep right zombie clear of Kevin!)
    const shambleProg = smoothstep(124.0, 162.0, t) * 0.55;
    const zBase = [[-2.5, 1.2], [2.95, 1.55], [0.2, -2.7]];
    world.zombies.forEach((z, idx) => {
      const lurch = Math.sin(t * 3.2 + idx * 1.7);
      z.root.position.set(
        idx === 1 ? zBase[idx][0] : zBase[idx][0] * (1 - shambleProg * 0.45),
        0,
        idx === 1 ? zBase[idx][1] - shambleProg * 0.25 : zBase[idx][1] * (1 - shambleProg * 0.45)
      );
      z.body.rotation.z = lurch * 0.14;
      z.body.position.y = 0.88 + Math.abs(lurch) * 0.06;
      z.legL.hip.rotation.x = lurch * 0.38;
      z.legL.knee.rotation.x = Math.max(0, -lurch * 0.5);
      z.legR.hip.rotation.x = -lurch * 0.38;
      z.legR.knee.rotation.x = Math.max(0, lurch * 0.5);
      z.armL.shoulder.rotation.x = -1.35 + Math.sin(t * 4 + idx) * 0.2;
      z.armL.elbow.rotation.x = -0.35;
      z.armR.shoulder.rotation.x = -1.25 - Math.sin(t * 4 + idx) * 0.2;
      z.armR.elbow.rotation.x = -0.35;
    });
    // Kevin with shifty eye darts + diegetic 3D pointer arrow!
    const kevS = popWindow(t, 138.8, 163.4, 0.35, 0.25);
    world.kevin.root.visible = kevS > 0.001;
    world.kevin.root.scale.setScalar(kevS);
    if (world.kevinArrow) {
      world.kevinArrow.visible = t >= 156.8 && t <= 163.2;
      world.kevinArrow.position.y = 2.02 + Math.sin(t * 8.0) * 0.06;
      world.kevinArrow.rotation.y = t * 2.5;
    }
    if (world.kevin.root.visible) {
      world.kevin.head.rotation.y = Math.sin(t * 2.1) * 0.22;
      world.kevin.browL.rotation.z = -0.25;
      world.kevin.browR.rotation.z = 0.25;
      world.kevin.armL.shoulder.rotation.set(-0.6, 0, -0.28);
      world.kevin.armR.shoulder.rotation.set(-0.6, 0, 0.28);
      const dart = Math.sin(t * 4.8) * 0.014;
      if (world.kevin.pupilL) world.kevin.pupilL.position.x = dart;
      if (world.kevin.pupilR) world.kevin.pupilR.position.x = dart;
    }
    if (world.survivors) {
      world.survivors.forEach((sv, idx) => {
        sv.root.visible = true;
        sv.pelvis.position.y = 0.92 + Math.sin(t * 2.5 + idx) * 0.015;
        sv.head.rotation.y = Math.sin(t * 1.4 + idx * 2) * 0.2;
      });
    }
  }

  // Beat 5: Code Grid & Knee Gizmos (parented to dave.legL/R.knee!)
  const gridS = popWindow(t, 178.0, 226.0, 0.35, 0.35);
  world.codeGridGroup.visible = gridS > 0.001;
  world.codeGridGroup.scale.setScalar(gridS);
  const showRings = t >= 194.5 && t <= 205.5;
  world.kneeRingL.visible = showRings;
  world.kneeRingR.visible = showRings;
  if (world.kneeCallout) {
    world.kneeCallout.visible = showRings;
  }
  if (showRings) {
    world.kneeRingL.rotation.x = t * 4;
    world.kneeRingR.rotation.x = -t * 4;
  }

  // Beat 6: The Ordinary Chair (+ Background Easter Egg during Beats 1 & 2!)
  const isChairEgg = (t >= 26.0 && t < 58.0) || (t >= 60.5 && t < 77.5);
  const chairS = popWindow(t, 248.5, 266.5, 0.4, 0.3);
  world.chairGroup.visible = isChairEgg || chairS > 0.001;
  world.chairGroup.scale.setScalar(isChairEgg ? 1 : chairS);
  if (world.chairGroup.visible) {
    const spooky = isChairEgg ? 0 : smoothstep(260.2, 262.0, t);
    world.chairPivot.position.y = spooky * (0.28 + Math.sin(t * 4) * 0.06);
    world.chairPivot.rotation.y = -0.45 + spooky * Math.sin(t * 1.8) * 0.35;
    world.chairAura.material.opacity = spooky * 0.72;
    if (world.chairLight) world.chairLight.intensity = spooky * 3.5;
  }

  // Beat 7: Outro Invisible Wall & Subscribe Plaque (288.0 - 322.0s)
  const outroS = popWindow(t, 288.0, 322.0, 0.35, 0.1);
  world.outroGroup.visible = outroS > 0.001;
  world.outroGroup.scale.setScalar(outroS);
  if (world.outroGroup.visible) {
    world.subPlaque.visible = t < 307.5;
    world.subPlaque.position.y = 1.58 + Math.sin(t * 2.6) * 0.08;
    world.subPlaque.rotation.y = Math.sin(t * 1.5) * 0.22;
    const wallHit = popWindow(t, 293.8, 300.2, 0.2, 0.3);
    world.glassWall.visible = wallHit > 0.01;
    world.glassWall.scale.setScalar(wallHit);
  }

  // Genre & Mood 3D Vignettes (hard-cut opaque shots)
  if (world.vignetteMirror) {
    const showMirror = t >= 114.66 && t < 116.42;
    world.vignetteMirror.visible = showMirror;
    if (showMirror && world.mirrorReal && world.mirrorRefl) {
      const turn = smoothstep(115.10, 115.55, t);
      world.mirrorReal.head.rotation.y = turn * 0.88;
      world.mirrorReal.torso.rotation.y = turn * 0.22;
      if (world.mirrorReal.mouthTextures) {
        world.mirrorReal.mouth.material.map = world.mirrorReal.mouthTextures[t >= 115.10 ? 'worried' : 'smile'];
      }
      world.mirrorRefl.head.rotation.y = 0;
      world.mirrorRefl.torso.rotation.y = 0;
    }
  }
  if (world.vignetteParting) {
    const showPart = (t >= 116.42 && t < 117.94) || (t >= 165.46 && t < 167.38);
    world.vignetteParting.visible = showPart;
    if (showPart) {
      const baseT = t < 130 ? 116.42 : 165.46;
      const u = smoothstep(baseT, baseT + 1.2, t);
      world.friendL.root.position.x = -0.42 - u * 0.55;
      world.friendR.root.position.x = 0.42 + u * 0.55;
    }
  }
  if (world.vignetteTwistFlip) {
    const showTwist = t >= 117.94 && t < 119.80;
    world.vignetteTwistFlip.visible = showTwist;
    if (showTwist) {
      const flip = smoothstep(118.60, 118.88, t);
      world.twistFlipPivot.rotation.x = flip * Math.PI;
      if (world.portalLight) world.portalLight.intensity = flip * 3.2;
      if (world.twistChar) {
        const shocked = t >= 118.62;
        world.twistChar.torso.rotation.x = shocked ? -0.18 * flip : 0;
        world.twistChar.armL.shoulder.rotation.set(shocked ? -1.4 : -0.3, 0, shocked ? -0.55 : -0.15);
        world.twistChar.armR.shoulder.rotation.set(shocked ? -1.4 : -0.3, 0, shocked ? 0.55 : 0.15);
        if (world.twistChar.mouthTextures) {
          world.twistChar.mouth.material.map = world.twistChar.mouthTextures[shocked ? 'shock' : 'smile'];
        }
      }
    }
  }
  if (world.vignetteButton) {
    const showBtn = t >= 119.80 && t < 123.70;
    world.vignetteButton.visible = showBtn;
    if (showBtn && world.btnChar) {
      const slamP = smoothstep(121.30, 121.55, t);
      const recoilP = smoothstep(122.00, 122.45, t);
      const pressed = t >= 121.45 && t < 122.25;
      if (world.btnCap) world.btnCap.position.y = pressed ? 0.85 : 0.94;
      if (world.btnAlarmLight) {
        world.btnAlarmLight.intensity = t >= 122.00 && Math.floor(t * 10) % 2 === 0 ? 4.5 : 0.4;
      }
      if (world.btnSmoke) {
        const smOn = t >= 122.00;
        for (const sm of world.btnSmoke) {
          sm.visible = smOn;
          if (smOn) {
            const dt = (t - 122.00) / 1.70;
            const r = 0.15 + dt * 1.1;
            sm.position.set(0.55 + Math.cos(sm.userData.ang) * r, 0.96 + dt * 0.95, Math.sin(sm.userData.ang) * r * 0.6);
            sm.rotation.set(dt * 4, dt * 3, 0);
            sm.scale.setScalar(Math.max(0.01, (1 - dt) * 1.4));
          }
        }
      }
      if (t < 121.30) {
        // Read sign, glance left/right, shrug
        const glance = t >= 120.2 && t < 120.9 ? Math.sin((t - 120.2) * 8.5) * 0.55 : 0;
        const shrug = t >= 120.85 ? smoothstep(120.85, 121.15, t) : 0;
        world.btnChar.root.position.set(-0.55, 0, 0.12);
        world.btnChar.torso.rotation.x = 0.08;
        world.btnChar.head.rotation.y = glance;
        world.btnChar.armL.shoulder.rotation.set(-0.9 * shrug, 0, -0.45 * shrug);
        world.btnChar.armR.shoulder.rotation.set(-0.9 * shrug, 0, 0.45 * shrug);
        if (world.btnChar.mouthTextures) world.btnChar.mouth.material.map = world.btnChar.mouthTextures.smile;
      } else if (t < 122.00) {
        // Enthusiastically slam button
        world.btnChar.root.position.set(-0.55 + slamP * 0.25, 0, 0.12);
        world.btnChar.torso.rotation.x = 0.36 * slamP;
        world.btnChar.head.rotation.y = 0;
        world.btnChar.armR.shoulder.rotation.set(-1.65 * slamP, 0, 0.2);
        world.btnChar.armL.shoulder.rotation.set(-0.3, 0, -0.2);
        if (world.btnChar.mouthTextures) world.btnChar.mouth.material.map = world.btnChar.mouthTextures.open;
      } else {
        // Recoil backward in shock
        world.btnChar.root.position.set(-0.30 - recoilP * 0.55, 0, 0.12);
        world.btnChar.torso.rotation.x = -0.26 * recoilP;
        world.btnChar.armL.shoulder.rotation.set(-1.5, 0, -0.55);
        world.btnChar.armR.shoulder.rotation.set(-1.5, 0, 0.55);
        if (world.btnChar.mouthTextures) world.btnChar.mouth.material.map = world.btnChar.mouthTextures.shock;
      }
    }
  }
  if (world.vignetteMiss) {
    const showMiss = t >= 167.38 && t < 169.06;
    world.vignetteMiss.visible = showMiss;
    if (showMiss) {
      const baseT = 167.38;
      const lunge = smoothstep(baseT, baseT + 0.6, t);
      world.reacher.root.position.x = -0.45 + lunge * 0.75;
      world.reacher.torso.rotation.x = 0.45 * lunge;
      world.reacher.armR.shoulder.rotation.set(-1.6, 0, 0.25);
      world.targetOrb.position.y = 1.05 + lunge * 0.45;
    }
  }

  // 10. Wrap-Up & Chaos Act 3D Props (266.50 - 288.12s)
  const isPinkGlitch = t >= 269.50 && t < 272.25;
  if (dave.hoodieMat) {
    dave.hoodieMat.color.setHex(isPinkGlitch ? 0xec4899 : 0x2563eb);
  }
  if (world.partyHat) {
    world.partyHat.visible = isPinkGlitch;
  }
  if (world.popcornBucket) {
    world.popcornBucket.visible = t >= 281.18 && t < 288.12;
  }
  if (world.wrapupActGroup) {
    const showWrap = t >= 266.50 && t < 288.12;
    world.wrapupActGroup.visible = showWrap;
    if (showWrap) {
      if (world.holoGroup) {
        const hOn = t >= 266.50 && t < 268.40;
        world.holoGroup.visible = hOn;
        if (hOn) {
          const isSolid = Math.floor(t * 3.5) % 2 === 1;
          if (world.holoTorso && world.holoHead) {
            const mat = isSolid ? world.holoSolidMat : world.holoWireMat;
            world.holoTorso.material = mat;
            world.holoHead.material = mat;
          }
          if (world.holoGear) world.holoGear.rotation.z = t * 4.5;
          world.holoGroup.position.y = 1.05 + Math.sin(t * 4) * 0.05;
        }
      }
      if (world.glitchChair) {
        const gcOn = t >= 271.00 && t < 272.25;
        world.glitchChair.visible = gcOn;
        if (gcOn) {
          world.glitchChair.rotation.y = t * 5.5;
          world.glitchChair.position.y = 1.55 + Math.sin(t * 6) * 0.08;
        }
      }
      if (world.ctrlZButton) {
        const czOn = t >= 271.00 && t < 272.55;
        world.ctrlZButton.visible = czOn;
        if (czOn) {
          const smacked = t >= 272.20 ? 0.85 : 1.0;
          world.ctrlZButton.scale.setScalar(smoothstep(271.00, 271.22, t) * smacked);
        }
      }
      if (world.journeySteps) {
        const jOn = t >= 273.50 && t < 277.18;
        const stepTimes = [273.60, 274.30, 275.00, 275.70];
        for (let i = 0; i < world.journeySteps.length; i++) {
          const st = world.journeySteps[i];
          st.visible = jOn && t >= stepTimes[i];
          if (st.visible) {
            st.scale.setScalar(smoothstep(stepTimes[i], stepTimes[i] + 0.22, t));
          }
        }
      }
      if (world.callbackMystery) {
        const cmOn = t >= 277.18 && t < 279.26;
        world.callbackMystery.visible = cmOn;
        if (cmOn) {
          world.callbackMystery.scale.setScalar(smoothstep(277.18, 277.38, t));
          world.callbackMystery.rotation.y = -0.25 + Math.sin(t * 3) * 0.08;
        }
      }
      if (world.twistPlaquePivot) {
        const tpOn = t >= 279.26 && t < 281.18;
        world.twistPlaquePivot.visible = tpOn;
        if (tpOn) {
          const flip = smoothstep(279.35, 279.68, t);
          world.twistPlaquePivot.rotation.y = flip * Math.PI;
        }
      }
      if (world.chaosGroup) {
        const chOn = t >= 284.20 && t < 288.12;
        world.chaosGroup.visible = chOn;
        if (chOn) {
          const ang = (t - 284.20) * 2.2;
          const rad = 1.95;
          const placeRunner = (rig, aOffset, isZomb) => {
            const a = ang + aOffset;
            rig.root.position.set(0.55 + Math.cos(a) * rad, 0, -1.1 + Math.sin(a) * rad * 0.75);
            rig.root.rotation.y = -a;
            const stride = Math.sin(t * 14 + aOffset);
            rig.legL.hip.rotation.x = stride * 0.7;
            rig.legR.hip.rotation.x = -stride * 0.7;
            if (isZomb) {
              rig.armL.shoulder.rotation.x = -1.45;
              rig.armR.shoulder.rotation.x = -1.45;
            } else {
              rig.armL.shoulder.rotation.set(-2.3, 0, -0.35);
              rig.armR.shoulder.rotation.set(-2.3, 0, 0.35);
            }
          };
          placeRunner(world.chaosRunner, 0, false);
          placeRunner(world.chaosZ1, -0.85, true);
          placeRunner(world.chaosZ2, -1.65, true);
          if (world.chaosChair) {
            world.chaosChair.position.set(0.55 + Math.cos(-ang * 1.3) * 1.25, 1.55 + Math.sin(t * 4) * 0.18, -1.1 + Math.sin(-ang * 1.3) * 0.85);
            world.chaosChair.rotation.set(t * 1.5, t * 2.2, 0);
          }
        }
      }
    }
  }

  // Hide Dave during standalone genre/mood cutaways so he never flashes between cuts
  const hideDave = (t >= 112.40 && t < 123.70) || (t >= 165.46 && t < 169.06);
  dave.root.visible = !hideDave;

  // 5. Dave Character Choreography with 0.32s Unified Pose-Segment Blending (zero 1-frame snaps)
  const talkEnv = getTalkEnvelope(SPEECH_WINDOWS, t);
  const segIdx = getSegmentIndex(t);
  let finalPose = computeDaveSegmentPose(segIdx, t, talkEnv);
  if (segIdx > 0) {
    const segStart = POSE_SEGMENTS[segIdx];
    const blendDur = 0.32;
    if (t - segStart < blendDur) {
      const prevPose = computeDaveSegmentPose(segIdx - 1, t, talkEnv);
      finalPose = lerpPose(prevPose, finalPose, (t - segStart) / blendDur);
    }
  }
  // Subtle head-nod accent on stressed words
  if (stressed && speech > 0.2) {
    finalPose.headPivotRotX += 0.09 * speech;
  }

  // Eye-contact & head-tracking (lookAtTarget)
  if ((t >= 26.0 && t < 38.56) || (t >= 42.8 && t < 49.76)) {
    applyLookAt(dave, finalPose, 0.62, 1.32, 0.15, 0.7); // Look at monitors
  } else if (t >= 40.0 && t < 42.8) {
    applyLookAt(dave, finalPose, 0.62, 1.32, 0.15, 0.45); // Side-eye screens on "no idea why"
  } else if (t >= 60.5 && t < 75.0) {
    applyLookAt(dave, finalPose, 0.0, 1.48, -1.35, 0.45); // Glance toward mystery door
  } else if (t >= 83.0 && t < 94.1) {
    applyLookAt(dave, finalPose, 0.35, 0.75, 0.65, 0.5); // Look at wallet in hand
  } else if (t >= 156.8 && t < 163.4) {
    applyLookAt(dave, finalPose, 1.75, 1.35, 0.35, 0.75); // Look at Kevin
  } else {
    applyLookAt(dave, finalPose, camera.position.x, camera.position.y, camera.position.z, 0.4); // Eye contact with viewer
  }

  applyPose(dave, finalPose);

  // 13.20 - 26.16s Stats Beat 3D Props
  if (world.statsActGroup) {
    world.statsActGroup.visible = t >= 13.20 && t <= 24.60;
    if (world.statsActGroup.visible) {
      if (world.postureLine) {
        const pOn = t >= 13.35 && t < 14.30;
        world.postureLine.visible = pOn;
        if (pOn) {
          const pulse = Math.sin(((t - 13.35) / 0.95) * Math.PI);
          world.postureLine.scale.set(1, Math.max(0.01, pulse), 1);
          world.postureLine.material.opacity = 0.9 * pulse;
        }
      }
      if (world.hairSparkles) {
        const spOn = t >= 14.40 && t < 15.92;
        for (const sp of world.hairSparkles) {
          sp.visible = spOn;
          if (spOn) {
            const { idx, ang } = sp.userData;
            const a = ang + t * 3.8;
            sp.position.set(Math.cos(a) * 0.34, 2.08 + Math.sin(t * 6 + idx) * 0.08, Math.sin(a) * 0.28);
            sp.rotation.set(t * 5, t * 4, 0);
            const tw = 0.65 + 0.45 * Math.sin(t * 14 + idx * 2.1);
            sp.scale.setScalar(tw);
          }
        }
      }
      if (world.sleepClock) {
        const clkOn = t >= 17.50 && t < 19.35;
        world.sleepClock.visible = clkOn;
        if (clkOn) {
          if (t < 18.05) {
            const pop = smoothstep(17.50, 17.75, t);
            world.sleepClock.position.set(0.58, 1.42 + Math.sin(t * 5) * 0.04, 0.35);
            world.sleepClock.rotation.set(0, -0.25, Math.sin(t * 18) * 0.08);
            world.sleepClock.scale.setScalar(Math.max(0.001, pop));
          } else {
            const swatP = (t - 18.05) / 1.30;
            world.sleepClock.position.set(0.58 + swatP * 3.8, 1.42 + swatP * 1.6 - swatP * swatP * 1.2, 0.35 - swatP * 1.2);
            world.sleepClock.rotation.set(swatP * 9, swatP * 12, swatP * 7);
            world.sleepClock.scale.setScalar(Math.max(0.001, 1 - swatP));
          }
        }
      }
      if (world.battery100) {
        const bOn = t >= 15.92 && t < 19.50;
        world.battery100.visible = bOn;
        if (bOn) {
          const pulse = 1 + Math.sin(t * 6) * 0.07;
          world.battery100.scale.setScalar(pulse * smoothstep(15.92, 16.2, t) * (1 - smoothstep(19.25, 19.50, t)));
        }
      }
      if (world.sleepCone) {
        world.sleepCone.visible = t >= 19.52 && t < 24.48;
      }
      if (world.steamCubes) {
        const stOn = t >= 19.52 && t < 24.48;
        for (const sc of world.steamCubes) {
          sc.visible = stOn;
          if (stOn) {
            const phase = ((t * 0.85 + sc.userData.idx * 0.25) % 1);
            sc.position.set(0.24 + Math.sin(phase * 6 + sc.userData.idx) * 0.06, 1.15 + phase * 0.55, 0.38);
            sc.rotation.set(phase * 3, phase * 2, 0);
            sc.scale.setScalar(Math.sin(phase * Math.PI) * 0.9);
          }
        }
      }
      if (world.batteryLow) {
        const lowOn = t >= 22.00 && t < 24.48;
        world.batteryLow.visible = lowOn && Math.floor(t * 4.5) % 2 === 0;
        if (world.batteryLow.visible) {
          world.batteryLow.position.set(0, 2.48 + Math.sin(t * 3) * 0.04, 0.05);
        }
      }
    }
  }

  // Held props in Dave's right handPropSlot
  if (dave.heldProps) {
    if (dave.heldProps.mug) dave.heldProps.mug.visible = t >= 19.52 && t < 24.55;
    if (dave.heldProps.flashlight) dave.heldProps.flashlight.visible = t >= 62.0 && t < 75.0;
    if (dave.heldProps.wallet) dave.heldProps.wallet.visible = t >= 88.5 && t < 92.2;
  }

  // Hoodie drawstrings damped pendulum sway
  if (dave.stringL && dave.stringR) {
    const sway = Math.sin(t * 3.8) * 0.08 + (finalPose.torsoRotZ || 0) * 0.6;
    dave.stringL.rotation.z = sway;
    dave.stringR.rotation.z = sway * 0.9 + 0.03;
    dave.stringL.rotation.x = Math.abs(Math.sin(t * 2.1)) * 0.06 + (finalPose.torsoRotX || 0) * 0.4;
    dave.stringR.rotation.x = dave.stringL.rotation.x;
  }

  // 6. Smooth Atmospheric Lighting & Rim Color Transitions (~0.8s lerp per beat)
  let pIdx = 0;
  for (let i = 0; i < BEAT_PALETTES.length; i++) {
    if (t >= BEAT_PALETTES[i].start) pIdx = i;
    else break;
  }
  const curPal = BEAT_PALETTES[pIdx];
  const prevPal = pIdx > 0 ? BEAT_PALETTES[pIdx - 1] : curPal;
  const palAlpha = pIdx > 0 ? smoothstep(curPal.start, curPal.start + 0.8, t) : 1;

  _cA.setHex(prevPal.rim).lerp(_cB.setHex(curPal.rim), palAlpha);
  world.rimMat.color.copy(_cA);
  world.rimMat.emissive.copy(_cA);
  lights.rim.color.copy(_cA);

  _cA.setHex(prevPal.key).lerp(_cB.setHex(curPal.key), palAlpha);
  if (t >= 19.52 && t < 24.80) {
    const sleepy = smoothstep(19.52, 19.72, t) * (1 - smoothstep(24.48, 24.80, t));
    _cA.lerp(_cB.setHex(0x93c5fd), 0.55 * sleepy);
    lights.key.intensity = lerp(1.85, 0.72, sleepy);
    lights.hemi.intensity = lerp(1.05, 0.55, sleepy);
    lights.rim.intensity = lerp(1.35, 0.85, sleepy);
    if (lights.charRim) lights.charRim.intensity = lerp(0.9, 0.45, sleepy);
  } else if (t >= 13.20 && t < 14.40) {
    lights.key.intensity = 1.85;
    lights.hemi.intensity = 1.05;
    lights.rim.intensity = 2.35;
    if (lights.charRim) lights.charRim.intensity = 1.65;
  } else if (t >= 58.10 && t < 60.45) {
    const warm = smoothstep(58.10, 59.20, t);
    _cA.lerp(_cB.setHex(0xfbbf24), 0.65 * warm);
    lights.key.intensity = lerp(1.85, 2.05, warm);
    lights.hemi.intensity = 1.05;
    lights.rim.intensity = lerp(1.35, 1.95, warm);
    if (lights.charRim) lights.charRim.intensity = 1.1;
  } else if (t >= 273.50 && t < 277.18) {
    const swell = Math.sin(((t - 273.50) / 3.68) * Math.PI);
    _cA.lerp(_cB.setHex(0xfde047), 0.35 * swell);
    lights.key.intensity = 1.85 + 0.25 * swell;
    lights.hemi.intensity = 1.05;
    lights.rim.intensity = 1.35 + 0.9 * swell;
    if (lights.charRim) lights.charRim.intensity = 0.9 + 0.55 * swell;
  } else {
    lights.key.intensity = 1.85;
    lights.hemi.intensity = 1.05;
    lights.rim.intensity = 1.35;
    if (lights.charRim) lights.charRim.intensity = 0.9;
  }
  lights.key.color.copy(_cA);

  _cA.setHex(prevPal.bg).lerp(_cB.setHex(curPal.bg), palAlpha);
  scene.background.copy(_cA);
  scene.fog.color.copy(_cA);

  // Per-act floor surface tint
  const floorHex =
    t >= 78.0 && t < 106.0 ? 0x1e293b :
    t >= 124.0 && t < 163.5 ? 0x3b2a1e :
    t >= 178.0 && t < 226.0 ? 0x0f2942 :
    0x334155;
  world.topMat.color.setHex(floorHex);
}
