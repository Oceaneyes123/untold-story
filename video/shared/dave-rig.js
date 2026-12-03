import * as THREE from 'three';
import { createMouthTextureSet } from './textures.js';

function flatMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.65,
    metalness: opts.metalness ?? 0.08,
    flatShading: true,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
  });
}

function addShadow(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds an articulated low-poly 3D Dave character with real knees, elbows,
 * glasses, expressive brows, blinking eyes, and animated mouth.
 */
export function createDaveRig(palette = {}) {
  const skinColor = palette.skin ?? 0xf4c29f;
  const hoodieColor = palette.hoodie ?? 0x2563eb;
  const hoodieDark = palette.hoodieDark ?? 0x1d4ed8;
  const pantsColor = palette.pants ?? 0x1e293b;
  const hairColor = palette.hair ?? 0x2b1d14;
  const shoeColor = palette.shoe ?? 0xf8fafc;
  const shoeAccent = palette.shoeAccent ?? 0x38bdf8;

  const skinMat = flatMat(skinColor, { roughness: 0.72 });
  const hoodieMat = flatMat(hoodieColor, { roughness: 0.75 });
  const hoodieTrimMat = flatMat(hoodieDark, { roughness: 0.75 });
  const pantsMat = flatMat(pantsColor, { roughness: 0.8 });
  const hairMat = flatMat(hairColor, { roughness: 0.7 });
  const shoeMat = flatMat(shoeColor, { roughness: 0.5 });
  const shoeTrimMat = flatMat(shoeAccent, { roughness: 0.4 });
  const glassesMat = flatMat(0x111827, { roughness: 0.35, metalness: 0.4 });
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    roughness: 0.15,
    metalness: 0.3,
    transparent: true,
    opacity: 0.28,
    flatShading: true,
  });
  const eyeWhiteMat = flatMat(0xffffff, { roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.12 });
  const pupilMat = flatMat(0x0f172a, { roughness: 0.2 });
  const mouthMat = flatMat(0x7f1d1d, { roughness: 0.5 });

  const root = new THREE.Group();
  const bodyScale = new THREE.Group(); // Squash & stretch pivot at feet (y=0)
  root.add(bodyScale);

  // Pelvis / Hips (center of gravity at y = 0.92)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.92, 0);
  bodyScale.add(pelvis);

  const hipMesh = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.2, 0.26), pantsMat));
  pelvis.add(hipMesh);

  // Torso (tapered lower waist for clear arm-to-waist negative space)
  const torso = new THREE.Group();
  torso.position.set(0, 0.1, 0);
  pelvis.add(torso);

  const chestMesh = addShadow(
    new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.21, 0.58, 7), hoodieMat)
  );
  chestMesh.position.y = 0.29;
  chestMesh.scale.set(1.08, 1, 0.72);
  torso.add(chestMesh);

  // Hoodie pocket & collar
  const pocket = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.06), hoodieTrimMat));
  pocket.position.set(0, 0.14, 0.19);
  torso.add(pocket);

  const collar = addShadow(new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.06, 5, 8), hoodieTrimMat));
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.57, -0.02);
  torso.add(collar);

  // Hoodie drawstrings (pendulum sway in choreography)
  const stringMat = flatMat(0xe2e8f0, { roughness: 0.5 });
  const stringGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.16, 4);
  stringGeo.translate(0, -0.08, 0);
  const stringL = new THREE.Mesh(stringGeo, stringMat);
  stringL.position.set(-0.07, 0.54, 0.18);
  const stringR = new THREE.Mesh(stringGeo, stringMat);
  stringR.position.set(0.07, 0.54, 0.18);
  torso.add(stringL, stringR);

  // Neck + Head
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.62, 0);
  torso.add(headPivot);

  const neck = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.12, 6), skinMat));
  neck.position.y = 0.04;
  headPivot.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.28, 0);
  headPivot.add(head);

  // Low-poly stylized head (slightly tapered octagon-box)
  const skull = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), skinMat));
  skull.scale.set(1.0, 1.12, 0.96);
  head.add(skull);

  // Nose
  const nose = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 4), skinMat));
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.01, 0.27);
  head.add(nose);

  // Ears
  const earGeo = new THREE.BoxGeometry(0.06, 0.11, 0.08);
  const leftEar = addShadow(new THREE.Mesh(earGeo, skinMat));
  leftEar.position.set(-0.27, 0.0, 0);
  const rightEar = addShadow(new THREE.Mesh(earGeo, skinMat));
  rightEar.position.set(0.27, 0.0, 0);
  head.add(leftEar, rightEar);

  // Eyes
  const eyeL = new THREE.Group();
  eyeL.position.set(-0.095, 0.04, 0.23);
  const eyeR = new THREE.Group();
  eyeR.position.set(0.095, 0.04, 0.23);

  const scleraGeo = new THREE.BoxGeometry(0.075, 0.075, 0.03);
  const pupilGeo = new THREE.BoxGeometry(0.038, 0.044, 0.035);
  const lidGeo = new THREE.BoxGeometry(0.08, 0.076, 0.038);
  const scleraL = new THREE.Mesh(scleraGeo, eyeWhiteMat);
  const pupilL = new THREE.Mesh(pupilGeo, pupilMat);
  pupilL.position.z = 0.008;
  const lidL = new THREE.Mesh(lidGeo, skinMat);
  lidL.position.set(0, 0.038, 0.01);
  lidL.scale.y = 0.01;
  eyeL.add(scleraL, pupilL, lidL);

  const scleraR = new THREE.Mesh(scleraGeo, eyeWhiteMat);
  const pupilR = new THREE.Mesh(pupilGeo, pupilMat);
  pupilR.position.z = 0.008;
  const lidR = new THREE.Mesh(lidGeo, skinMat);
  lidR.position.set(0, 0.038, 0.01);
  lidR.scale.y = 0.01;
  eyeR.add(scleraR, pupilR, lidR);
  head.add(eyeL, eyeR);

  // Eyebrows
  const browGeo = new THREE.BoxGeometry(0.095, 0.025, 0.03);
  const browL = new THREE.Mesh(browGeo, hairMat);
  browL.position.set(-0.095, 0.11, 0.25);
  const browR = new THREE.Mesh(browGeo, hairMat);
  browR.position.set(0.095, 0.11, 0.25);
  head.add(browL, browR);

  // Geek Glasses (hollow 4-bar frames so eyes, blinks, and pupils are clearly visible)
  const glasses = new THREE.Group();
  glasses.position.set(0, 0.04, 0.268);
  if (palette.glasses !== false) {
    const barW = 0.115;
    const barH = 0.095;
    const t = 0.016;
    const d = 0.022;
    const hBarGeo = new THREE.BoxGeometry(barW, t, d);
    const vBarGeo = new THREE.BoxGeometry(t, barH - t * 2, d);
    for (const cx of [-0.095, 0.095]) {
      const topBar = new THREE.Mesh(hBarGeo, glassesMat);
      topBar.position.set(cx, (barH - t) / 2, 0);
      const botBar = new THREE.Mesh(hBarGeo, glassesMat);
      botBar.position.set(cx, -(barH - t) / 2, 0);
      const outBar = new THREE.Mesh(vBarGeo, glassesMat);
      outBar.position.set(cx + (cx < 0 ? -1 : 1) * (barW - t) / 2, 0, 0);
      const inBar = new THREE.Mesh(vBarGeo, glassesMat);
      inBar.position.set(cx - (cx < 0 ? -1 : 1) * (barW - t) / 2, 0, 0);
      glasses.add(topBar, botBar, outBar, inBar);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.018, d), glassesMat);
    bridge.position.set(0, 0.01, 0);
    const templeGeo = new THREE.BoxGeometry(0.014, 0.016, 0.22);
    const templeL = new THREE.Mesh(templeGeo, glassesMat);
    templeL.position.set(-0.155, 0.02, -0.11);
    const templeR = new THREE.Mesh(templeGeo, glassesMat);
    templeR.position.set(0.155, 0.02, -0.11);
    const lensGeo = new THREE.PlaneGeometry(0.084, 0.064);
    const lensL = new THREE.Mesh(lensGeo, lensMat);
    lensL.position.set(-0.095, 0, 0.002);
    const lensR = new THREE.Mesh(lensGeo, lensMat);
    lensR.position.set(0.095, 0, 0.002);
    glasses.add(bridge, templeL, templeR, lensL, lensR);
  } else {
    glasses.visible = false;
  }
  head.add(glasses);

  // Multi-shape procedural Mouth
  const mouthTextures = createMouthTextureSet();
  const mouthMatPlane = new THREE.MeshBasicMaterial({
    map: mouthTextures.smile,
    transparent: true,
    depthWrite: false,
  });
  const mouth = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.08), mouthMatPlane);
  mouth.position.set(0, -0.11, 0.262);
  head.add(mouth);

  // Hair (main crown + style-specific tuft)
  const hairCrown = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.295, 0), hairMat));
  hairCrown.position.set(0, 0.11, -0.03);
  hairCrown.scale.set(1.04, 0.72, 1.02);
  head.add(hairCrown);

  let hairTuft;
  if (palette.hairStyle === 'spiky') {
    hairTuft = new THREE.Group();
    hairTuft.position.set(0, 0.26, 0.02);
    const spikeGeo = new THREE.ConeGeometry(0.075, 0.22, 4);
    for (const [sx, sz, rx, rz] of [
      [-0.1, 0.04, 0.2, 0.35],
      [0.0, 0.08, 0.35, 0.0],
      [0.11, 0.03, 0.2, -0.35],
      [-0.05, -0.06, -0.2, 0.2],
      [0.06, -0.05, -0.2, -0.2],
    ]) {
      const sp = addShadow(new THREE.Mesh(spikeGeo, hairMat));
      sp.position.set(sx, 0.06, sz);
      sp.rotation.set(rx, 0, rz);
      hairTuft.add(sp);
    }
    head.add(hairTuft);
  } else {
    hairTuft = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.24, 5), hairMat));
    hairTuft.position.set(0.05, 0.30, 0.14);
    hairTuft.rotation.set(0.7, 0.1, -0.35);
    head.add(hairTuft);
  }

  // Helper to build articulated Arm (shoulder -> upperArm -> elbow -> forearm -> hand)
  function buildArm(side) {
    const sign = side === 'L' ? -1 : 1;
    const bridge = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.08, 0.14, 6), hoodieMat));
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(sign * 0.28, 0.50, 0);
    torso.add(bridge);

    const shoulder = new THREE.Group();
    shoulder.position.set(sign * 0.34, 0.50, 0);
    torso.add(shoulder);

    const shoulderCap = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.105, 0), hoodieMat));
    shoulder.add(shoulderCap);

    const upperArm = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.28, 6), hoodieMat));
    upperArm.position.y = -0.14;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.28, 0);
    shoulder.add(elbow);

    const foreMat = side === 'R' ? hoodieTrimMat.clone() : hoodieTrimMat;
    const handMat = side === 'R' ? skinMat.clone() : skinMat;

    const forearm = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.25, 6), foreMat));
    forearm.position.y = -0.125;
    elbow.add(forearm);

    const cuff = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.064, 0.04, 6), side === 'R' ? foreMat : hoodieMat));
    cuff.position.y = -0.23;
    elbow.add(cuff);

    const hand = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.068, 0), handMat));
    hand.position.set(0, -0.28, 0.01);
    const thumb = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.055, 0.03), handMat));
    thumb.position.set(-sign * 0.055, -0.26, 0.04);
    thumb.rotation.z = sign * 0.45;
    elbow.add(hand, thumb);

    let handPropSlot = null;
    if (side === 'R') {
      handPropSlot = new THREE.Group();
      handPropSlot.position.set(0, -0.29, 0.07);
      elbow.add(handPropSlot);
    }

    return { shoulder, elbow, hand, handPropSlot, wireMats: side === 'R' ? [foreMat, handMat] : [] };
  }

  const armL = buildArm('L');
  const armR = buildArm('R');

  // Helper to build articulated Leg (hip -> thigh -> knee -> shin -> ankle/shoe)
  function buildLeg(side) {
    const sign = side === 'L' ? -1 : 1;
    const hip = new THREE.Group();
    hip.position.set(sign * 0.14, -0.05, 0);
    pelvis.add(hip);

    const thigh = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.42, 6), pantsMat));
    thigh.position.y = -0.21;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    const shin = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.39, 6), pantsMat));
    shin.position.y = -0.195;
    knee.add(shin);

    const foot = new THREE.Group();
    foot.position.set(0, -0.39, 0.04);
    knee.add(foot);

    const shoe = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.25), shoeMat));
    shoe.position.set(0, -0.02, 0.04);
    const sole = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.035, 0.26), shoeTrimMat));
    sole.position.set(0, -0.06, 0.04);
    foot.add(shoe, sole);

    return { hip, knee, foot };
  }

  const legL = buildLeg('L');
  const legR = buildLeg('R');

  // Held props in Dave's right handPropSlot (mug, flashlight, wallet)
  const heldProps = {};
  if (armR.handPropSlot) {
    const mug = new THREE.Group();
    const mugBody = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.06, 0.13, 8), flatMat(0xf8fafc)));
    const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 8), flatMat(0x451a03));
    coffee.position.y = 0.06;
    mug.add(mugBody, coffee);
    mug.visible = false;
    armR.handPropSlot.add(mug);
    heldProps.mug = mug;

    const flashlight = new THREE.Group();
    const flBody = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.22, 6), flatMat(0x334155, { metalness: 0.5 })));
    flBody.rotation.x = Math.PI / 2;
    const flBulb = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.04, 6), flatMat(0xfef08a, { emissive: 0xfde047, emissiveIntensity: 2.0 }));
    flBulb.rotation.x = Math.PI / 2;
    flBulb.position.z = 0.12;
    flashlight.add(flBody, flBulb);
    flashlight.visible = false;
    armR.handPropSlot.add(flashlight);
    heldProps.flashlight = flashlight;

    const heldWallet = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.13), flatMat(0x78350f)));
    heldWallet.visible = false;
    armR.handPropSlot.add(heldWallet);
    heldProps.wallet = heldWallet;
  }

  return {
    root,
    bodyScale,
    pelvis,
    torso,
    headPivot,
    head,
    eyeL,
    eyeR,
    pupilL,
    pupilR,
    lidL,
    lidR,
    browL,
    browR,
    mouth,
    mouthTextures,
    hairTuft,
    glasses,
    stringL,
    stringR,
    heldProps,
    armL,
    armR,
    legL,
    legR,
    hoodieMat,
  };
}

/**
 * Builds an articulated low-poly Zombie rig for the apocalypse beat.
 */
export function createZombieRig(shirtColor = 0x4d7c0f) {
  const skinMat = flatMat(0x84cc16, { roughness: 0.8 });
  const shirtMat = flatMat(shirtColor, { roughness: 0.85 });
  const pantsMat = flatMat(0x27272a, { roughness: 0.9 });
  const eyeMat = flatMat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 1.4 });
  const jawMat = flatMat(0x3f6212, { roughness: 0.8 });

  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.9;
  root.add(body);

  const torso = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.26), shirtMat));
  torso.position.y = 0.32;
  body.add(torso);

  const head = new THREE.Group();
  head.position.set(0, 0.84, 0.03);
  const skull = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.4, 0.36), skinMat));
  head.add(skull);
  const jaw = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.24), jawMat));
  jaw.position.set(0, -0.17, 0.08);
  head.add(jaw);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.04), eyeMat);
  eyeL.position.set(-0.08, 0.04, 0.18);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.04), eyeMat);
  eyeR.position.set(0.08, 0.04, 0.18);
  head.add(eyeL, eyeR);
  body.add(head);

  function buildZombieArm(side) {
    const sign = side === 'L' ? -1 : 1;
    const shoulder = new THREE.Group();
    shoulder.position.set(sign * 0.31, 0.56, 0.02);
    body.add(shoulder);
    const upper = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.12), shirtMat));
    upper.position.y = -0.13;
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.26, 0);
    shoulder.add(elbow);
    const fore = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.25, 0.10), skinMat));
    fore.position.y = -0.125;
    elbow.add(fore);
    return { shoulder, elbow };
  }

  const armL = buildZombieArm('L');
  const armR = buildZombieArm('R');

  function buildZombieLeg(side) {
    const sign = side === 'L' ? -1 : 1;
    const hip = new THREE.Group();
    hip.position.set(sign * 0.13, -0.02, 0);
    body.add(hip);
    const thigh = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.16), pantsMat));
    thigh.position.y = -0.22;
    hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.set(0, -0.44, 0);
    hip.add(knee);
    const shin = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.14), pantsMat));
    shin.position.y = -0.21;
    knee.add(shin);
    return { hip, knee };
  }

  const legL = buildZombieLeg('L');
  const legR = buildZombieLeg('R');

  return { root, body, head, armL, armR, legL, legR };
}
