import * as THREE from 'three';
import { createMouthTextureSet } from './textures.js';

function flatMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.68,
    metalness: opts.metalness ?? 0.06,
    flatShading: true,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  });
}

function addShadow(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds articulated 3D Marcus (26) rig (and Doppelgänger/Caller variant)
 * compatible with pose-blender.js, with wardrobe switching ('coat' | 'thermal' | 'hoodie').
 */
export function createMarcusRig(opts = {}) {
  const isDoppelganger = Boolean(opts.isDoppelganger);
  const skinMat = flatMat(0xdfb395, { roughness: 0.70 });
  const coatMat = flatMat(0x1b2230, { roughness: 0.42 }); // damp waterproof commuter coat
  const coatDarkMat = flatMat(0x111722, { roughness: 0.48 });
  const thermalMat = flatMat(0x2f3a2b, { roughness: 0.82 }); // dark olive thermal
  const thermalDarkMat = flatMat(0x242e21, { roughness: 0.85 });
  const hoodieMat = flatMat(0x3b3f46, { roughness: 0.85 }); // faded charcoal hoodie
  const jeansMat = flatMat(0x1c222e, { roughness: 0.82 });
  const hairMat = flatMat(0x241710, { roughness: 0.45 }); // damp dark-brown hair
  const bootMat = flatMat(0x14161a, { roughness: 0.52 });
  const bootSoleMat = flatMat(0x090a0d, { roughness: 0.7 });
  const eyeWhiteMat = flatMat(0xcbd5e1, { roughness: 0.6, emissive: 0x000000, emissiveIntensity: 0.0 });
  const pupilMat = flatMat(0x0f141e, { roughness: 0.25 });
  const hollowMat = flatMat(0x8c685c, { roughness: 0.82, transparent: true, opacity: 0.62 });
  const scarMat = flatMat(0xf8e5d6, { roughness: 0.55, emissive: 0xdab9a2, emissiveIntensity: 0.16 });

  // Dynamic torso/arm materials that swap cleanly when coat is removed
  const torsoMat = coatMat.clone();
  const sleeveUpperMat = coatMat.clone();
  const sleeveForeMat = coatDarkMat.clone();
  const footMat = bootMat.clone();

  const root = new THREE.Group();
  const bodyScale = new THREE.Group();
  root.add(bodyScale);

  // Pelvis (leaner build than Dave)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.92, 0);
  bodyScale.add(pelvis);

  const hipMesh = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.19, 0.24), jeansMat));
  pelvis.add(hipMesh);

  // Commuter coat lower skirt/hem (visible in 'coat' / 'hoodie' modes)
  const coatHem = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.29, 0.34, 7), coatMat));
  coatHem.scale.set(1.06, 1, 0.74);
  coatHem.position.y = -0.02;
  pelvis.add(coatHem);

  // Torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.1, 0);
  pelvis.add(torso);

  const chestMesh = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.19, 0.58, 7), torsoMat));
  chestMesh.position.y = 0.29;
  chestMesh.scale.set(1.06, 1, 0.70);
  torso.add(chestMesh);

  // Upturned commuter coat collar
  const collarUp = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.14, 8, 1, true, Math.PI * 0.2, Math.PI * 1.6), coatDarkMat));
  collarUp.material.side = THREE.DoubleSide;
  collarUp.position.set(0, 0.59, -0.02);
  torso.add(collarUp);

  // Thermal / Hoodie neckline (visible when coat is off)
  const thermalCollar = addShadow(new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.032, 5, 8), thermalDarkMat));
  thermalCollar.rotation.x = Math.PI / 2;
  thermalCollar.position.set(0, 0.56, 0.0);
  thermalCollar.visible = false;
  torso.add(thermalCollar);

  // Neck + Head
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.62, 0);
  torso.add(headPivot);

  const neck = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.092, 0.12, 6), skinMat));
  neck.position.y = 0.04;
  headPivot.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.28, 0);
  headPivot.add(head);

  const skull = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.265, 0), skinMat));
  skull.scale.set(0.96, 1.14, 0.94);
  head.add(skull);

  const nose = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.095, 4), skinMat));
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.01, 0.255);
  head.add(nose);

  const earGeo = new THREE.BoxGeometry(0.055, 0.105, 0.075);
  const leftEar = addShadow(new THREE.Mesh(earGeo, skinMat));
  leftEar.position.set(-0.25, 0.0, 0);
  const rightEar = addShadow(new THREE.Mesh(earGeo, skinMat));
  rightEar.position.set(0.25, 0.0, 0);
  head.add(leftEar, rightEar);

  // Eyes + tired under-eye hollows
  const eyeL = new THREE.Group();
  eyeL.position.set(-0.088, 0.04, 0.215);
  const eyeR = new THREE.Group();
  eyeR.position.set(0.088, 0.04, 0.215);

  const scleraGeo = new THREE.BoxGeometry(0.062, 0.042, 0.028);
  const pupilGeo = new THREE.BoxGeometry(0.032, 0.034, 0.032);
  const lidGeo = new THREE.BoxGeometry(0.068, 0.048, 0.036);
  const hollowGeo = new THREE.BoxGeometry(0.064, 0.018, 0.02);

  const scleraL = new THREE.Mesh(scleraGeo, eyeWhiteMat);
  const pupilL = new THREE.Mesh(pupilGeo, pupilMat);
  pupilL.position.z = 0.008;
  const lidL = new THREE.Mesh(lidGeo, skinMat);
  lidL.position.set(0, 0.024, 0.01);
  lidL.scale.y = 0.01;
  const hollowL = new THREE.Mesh(hollowGeo, hollowMat);
  hollowL.position.set(0, -0.029, 0.004);
  eyeL.add(scleraL, pupilL, lidL, hollowL);

  const scleraR = new THREE.Mesh(scleraGeo, eyeWhiteMat);
  const pupilR = new THREE.Mesh(pupilGeo, pupilMat);
  pupilR.position.z = 0.008;
  const lidR = new THREE.Mesh(lidGeo, skinMat);
  lidR.position.set(0, 0.024, 0.01);
  lidR.scale.y = 0.01;
  const hollowR = new THREE.Mesh(hollowGeo, hollowMat);
  hollowR.position.set(0, -0.029, 0.004);
  eyeR.add(scleraR, pupilR, lidR, hollowR);
  head.add(eyeL, eyeR);

  // Eyebrows
  const browGeo = new THREE.BoxGeometry(0.088, 0.020, 0.03);
  const browL = new THREE.Mesh(browGeo, hairMat);
  browL.position.set(-0.088, 0.098, 0.242);
  const browR = new THREE.Mesh(browGeo, hairMat);
  browR.position.set(0.088, 0.098, 0.242);
  head.add(browL, browR);

  // Thin pale diagonal scar above Marcus's left eyebrow (key continuity marker!)
  const scar = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.014, 0.020), scarMat);
  scar.position.set(-0.092, 0.138, 0.260);
  scar.rotation.z = 0.42;
  head.add(scar);

  // Mouth
  const mouthTextures = createMouthTextureSet();
  const mouthMatPlane = new THREE.MeshBasicMaterial({
    map: mouthTextures.smile,
    transparent: true,
    depthWrite: false,
  });
  const mouth = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.075), mouthMatPlane);
  mouth.position.set(0, -0.105, 0.248);
  head.add(mouth);

  // Damp dark-brown hair + slight forehead strands
  const hairCrown = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), hairMat));
  hairCrown.position.set(0, 0.138, -0.045);
  hairCrown.scale.set(1.02, 0.68, 1.0);
  head.add(hairCrown);

  const strand1 = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 4), hairMat));
  strand1.position.set(0.06, 0.20, 0.21);
  strand1.rotation.set(0.85, 0.1, -0.25);
  const strand2 = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 4), hairMat));
  strand2.position.set(-0.01, 0.20, 0.215);
  strand2.rotation.set(0.95, -0.1, 0.2);
  head.add(strand1, strand2);

  // Articulated Arms
  function buildArm(side) {
    const sign = side === 'L' ? -1 : 1;
    const bridge = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.074, 0.13, 6), sleeveUpperMat));
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(sign * 0.26, 0.50, 0);
    torso.add(bridge);

    const shoulder = new THREE.Group();
    shoulder.position.set(sign * 0.32, 0.50, 0);
    torso.add(shoulder);

    const shoulderCap = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.095, 0), sleeveUpperMat));
    shoulder.add(shoulderCap);

    const upperArm = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.28, 6), sleeveUpperMat));
    upperArm.position.y = -0.14;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.28, 0);
    shoulder.add(elbow);

    const forearm = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.048, 0.25, 6), sleeveForeMat));
    forearm.position.y = -0.125;
    elbow.add(forearm);

    const hand = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.062, 0), skinMat));
    hand.position.set(0, -0.28, 0.01);
    const thumb = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.05, 0.028), skinMat));
    thumb.position.set(-sign * 0.05, -0.26, 0.038);
    thumb.rotation.z = sign * 0.45;
    elbow.add(hand, thumb);

    const handPropSlot = new THREE.Group();
    handPropSlot.position.set(0, -0.29, 0.065);
    elbow.add(handPropSlot);

    return { shoulder, elbow, hand, handPropSlot };
  }

  const armL = buildArm('L');
  const armR = buildArm('R');

  // Articulated Legs
  function buildLeg(side) {
    const sign = side === 'L' ? -1 : 1;
    const hip = new THREE.Group();
    hip.position.set(sign * 0.13, -0.05, 0);
    pelvis.add(hip);

    const thigh = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.07, 0.42, 6), jeansMat));
    thigh.position.y = -0.21;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    const shin = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.054, 0.39, 6), jeansMat));
    shin.position.y = -0.195;
    knee.add(shin);

    const foot = new THREE.Group();
    foot.position.set(0, -0.39, 0.04);
    knee.add(foot);

    const shoeUpper = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.11, 0.26), footMat));
    shoeUpper.position.set(0, -0.035, 0.03);
    const sole = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.032, 0.27), bootSoleMat));
    sole.position.set(0, -0.095, 0.03);
    foot.add(shoeUpper, sole);

    return { hip, knee, foot };
  }

  const legL = buildLeg('L');
  const legR = buildLeg('R');

  function setWardrobe(mode) {
    if (mode === 'thermal') {
      coatHem.visible = false;
      collarUp.visible = false;
      thermalCollar.visible = true;
      torsoMat.color.setHex(0x2f3a2b);
      torsoMat.roughness = 0.85;
      sleeveUpperMat.color.setHex(0x2f3a2b);
      sleeveForeMat.color.setHex(0x242e21);
      footMat.color.setHex(0x111827); // black socks indoors
      hairMat.roughness = 0.65;
    } else if (mode === 'hoodie') {
      coatHem.visible = true;
      collarUp.visible = true;
      thermalCollar.visible = true;
      torsoMat.color.setHex(0x1b2230);
      sleeveUpperMat.color.setHex(0x1b2230);
      sleeveForeMat.color.setHex(0x3b3f46); // faded charcoal hoodie peeking at cuffs/collar
      footMat.color.setHex(0x14161a);
      hairMat.roughness = 0.38;
    } else {
      // 'coat' (default Act I & Doppelgänger)
      coatHem.visible = true;
      collarUp.visible = true;
      thermalCollar.visible = false;
      torsoMat.color.setHex(0x1b2230);
      torsoMat.roughness = 0.42;
      sleeveUpperMat.color.setHex(0x1b2230);
      sleeveForeMat.color.setHex(0x111722);
      footMat.color.setHex(0x14161a); // scuffed black boots
      hairMat.roughness = 0.35;
    }
  }

  if (isDoppelganger) {
    setWardrobe('coat');
  }

  return {
    root,
    bodyScale,
    pelvis,
    torso,
    headPivot,
    head,
    armL,
    armR,
    legL,
    legR,
    browL,
    browR,
    lidL,
    lidR,
    pupilL,
    pupilR,
    mouth,
    mouthTextures,
    scar,
    setWardrobe,
  };
}
