import * as THREE from 'three';
import { createDaveRig, createZombieRig } from './dave-rig.js';
import { seededRandom } from './math.js';
import { createScreenTexture, createIdCardTexture, createContactShadowTexture, createCalloutTexture } from './textures.js';

function flatMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.65,
    metalness: opts.metalness ?? 0.08,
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

export function createWorldDiorama(scene, dave = null) {
  const world = {};
  const shadowTex = createContactShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.75,
  });
  function addContactShadow(parent, radius = 0.55, x = 0, z = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), shadowMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.015, z);
    parent.add(m);
    return m;
  }

  if (dave) {
    addContactShadow(dave.root, 0.52);
    // Cyan wireframe scanline ring for "technically me" (8.96-9.8s)
    const scanRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.025, 6, 24),
      flatMat(0x22d3ee, { emissive: 0x22d3ee, emissiveIntensity: 2.2 })
    );
    scanRing.rotation.x = Math.PI / 2;
    scanRing.visible = false;
    dave.root.add(scanRing);
    world.scanRing = scanRing;
  }

  // 1. Floating Diorama Island (lighter slate for figure-ground contrast against dark pants)
  const island = new THREE.Group();
  scene.add(island);

  const topMat = flatMat(0x334155, { roughness: 0.78 });
  const rimMat = flatMat(0x38bdf8, {
    roughness: 0.35,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.55,
  });
  const rockMat = flatMat(0x0f172a, { roughness: 0.9 });

  const platform = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(6.2, 5.5, 0.52, 8), topMat));
  platform.position.y = -0.26;
  island.add(platform);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(5.95, 0.07, 5, 8), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.rotation.z = Math.PI / 8;
  rim.position.y = -0.02;
  island.add(rim);

  const underRock = new THREE.Mesh(new THREE.ConeGeometry(5.4, 2.3, 8), rockMat);
  underRock.rotation.x = Math.PI;
  underRock.position.y = -1.65;
  island.add(underRock);

  // Orbiting low-poly rocks
  const pebbles = [];
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const dist = 6.9 + seededRandom(i * 3.1) * 1.8;
    const size = 0.14 + seededRandom(i * 7.7) * 0.22;
    const p = new THREE.Mesh(new THREE.DodecahedronGeometry(size, 0), rockMat);
    p.userData = { angle, dist, baseY: -0.6 + seededRandom(i * 5.3) * 1.4, speed: 0.12 + seededRandom(i) * 0.15 };
    p.position.set(Math.cos(angle) * dist, p.userData.baseY, Math.sin(angle) * dist);
    island.add(p);
    pebbles.push(p);
  }
  world.island = island;
  world.topMat = topMat;
  world.rimMat = rimMat;
  world.pebbles = pebbles;

  // 1b. Ambient star / dust particle field (replaces flat empty void)
  const dustCount = 240;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const a = seededRandom(i * 11.1) * Math.PI * 2;
    const r = 7.5 + seededRandom(i * 17.3) * 14.0;
    dustPos[i * 3] = Math.cos(a) * r;
    dustPos[i * 3 + 1] = -2.0 + seededRandom(i * 23.7) * 10.5;
    dustPos[i * 3 + 2] = Math.sin(a) * r - 2.0;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0x93c5fd,
    size: 0.085,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const dustField = new THREE.Points(dustGeo, dustMat);
  scene.add(dustField);
  world.dustField = dustField;
  world.dustMat = dustMat;

  // 1c. Studio backdrop rings (Intro/Outro) + Per-Act Stage Floor Pads
  const studioGroup = new THREE.Group();
  scene.add(studioGroup);
  const studioRingGeo = new THREE.TorusGeometry(4.4, 0.04, 6, 32);
  const studioRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.22 });
  const studioRing = new THREE.Mesh(studioRingGeo, studioRingMat);
  studioRing.position.set(0, 2.2, -3.8);
  const studioRug = new THREE.Mesh(
    new THREE.CircleGeometry(2.6, 24),
    flatMat(0x1e3a8a, { roughness: 0.85 })
  );
  studioRug.rotation.x = -Math.PI / 2;
  studioRug.position.y = 0.008;
  studioGroup.add(studioRing, studioRug);
  world.studioGroup = studioGroup;

  // 2. Geek Desk + Dual Monitors + Error Cubes (Beat 1)
  const deskGroup = new THREE.Group();
  scene.add(deskGroup);
  const deskWood = flatMat(0x475569, { roughness: 0.6 });
  const deskTop = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 1.05), deskWood));
  deskTop.position.set(0, 0.85, 0);
  deskGroup.add(deskTop);
  for (const sx of [-0.98, 0.98]) {
    for (const sz of [-0.4, 0.4]) {
      const leg = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.85, 0.09), flatMat(0x0f172a)));
      leg.position.set(sx, 0.425, sz);
      deskGroup.add(leg);
    }
  }
  const monitorFrameMat = flatMat(0x0f172a);
  const texCode = createScreenTexture('code');
  const texError = createScreenTexture('error');
  const texPass = createScreenTexture('pass');
  const screenMatL = new THREE.MeshStandardMaterial({
    map: texCode,
    emissive: 0xffffff,
    emissiveMap: texCode,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  const screenMatR = new THREE.MeshStandardMaterial({
    map: texCode,
    emissive: 0xffffff,
    emissiveMap: texCode,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });

  function makeMonitor(x, rotY, sMat) {
    const g = new THREE.Group();
    g.position.set(x, 1.32, -0.25);
    g.rotation.y = rotY;
    const frame = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.58, 0.06), monitorFrameMat));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.48), sMat);
    screen.position.z = 0.032;
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.25, 0.08), monitorFrameMat);
    stand.position.y = -0.35;
    g.add(frame, screen, stand);
    return g;
  }
  deskGroup.add(makeMonitor(-0.52, 0.22, screenMatL));
  deskGroup.add(makeMonitor(0.52, -0.22, screenMatR));

  const keyboard = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.04, 0.22), flatMat(0xe2e8f0));
  keyboard.position.set(0, 0.92, 0.18);
  deskGroup.add(keyboard);
  addContactShadow(deskGroup, 1.35, 0, 0);

  // Local screen glow light onto Dave's face
  const deskLight = new THREE.PointLight(0x38bdf8, 1.8, 5.0);
  deskLight.position.set(0, 1.45, 0.45);
  deskGroup.add(deskLight);

  // Floating error / success cubes
  const codeCubes = [];
  const cubeMatErr = flatMat(0xef4444, { emissive: 0xef4444, emissiveIntensity: 0.8 });
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), cubeMatErr.clone());
    c.userData = { idx: i };
    deskGroup.add(c);
    codeCubes.push(c);
  }
  world.deskGroup = deskGroup;
  world.screenMatL = screenMatL;
  world.screenMatR = screenMatR;
  world.screenTextures = { code: texCode, error: texError, pass: texPass };
  world.deskLight = deskLight;
  world.codeCubes = codeCubes;

  // 3. Mystery Door (Beat 2)
  const doorGroup = new THREE.Group();
  scene.add(doorGroup);
  const frameMat = flatMat(0x1f2937);
  const doorMat = flatMat(0x991b1b, { roughness: 0.55 });
  const glowPlaneMat = flatMat(0xfef08a, { emissive: 0xfde047, emissiveIntensity: 2.0 });

  const frameL = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.1, 0.3), frameMat));
  frameL.position.set(-0.85, 1.55, 0);
  const frameR = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.1, 0.3), frameMat));
  frameR.position.set(0.85, 1.55, 0);
  const frameTop = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.24, 0.32), frameMat));
  frameTop.position.set(0, 3.05, 0);
  const glowPortal = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 2.85), glowPlaneMat);
  glowPortal.position.set(0, 1.48, -0.05);
  doorGroup.add(frameL, frameR, frameTop, glowPortal);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.74, 0, 0.02);
  const doorLeaf = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.86, 0.14), doorMat));
  doorLeaf.position.set(0.74, 1.43, 0);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), flatMat(0xfbbf24, { metalness: 0.6 }));
  knob.position.set(1.32, 1.35, 0.11);
  doorPivot.add(doorLeaf, knob);
  doorGroup.add(doorPivot);

  // Volumetric light shaft + floor spill + eerie eyes inside doorway
  const doorShaft = new THREE.Mesh(
    new THREE.ConeGeometry(1.6, 3.6, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false })
  );
  doorShaft.rotation.x = Math.PI / 2;
  doorShaft.position.set(0, 1.35, 1.75);
  doorGroup.add(doorShaft);

  const doorLight = new THREE.PointLight(0xfde047, 0.0, 6.5);
  doorLight.position.set(0, 1.6, 0.4);
  doorGroup.add(doorLight);

  const doorEyeMat = flatMat(0xef4444, { emissive: 0xef4444, emissiveIntensity: 2.2 });
  const doorEyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.02), doorEyeMat);
  doorEyeL.position.set(-0.14, 1.85, -0.02);
  const doorEyeR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.02), doorEyeMat);
  doorEyeR.position.set(0.14, 1.85, -0.02);
  doorGroup.add(doorEyeL, doorEyeR);

  world.doorGroup = doorGroup;
  world.doorPivot = doorPivot;
  world.glowPlaneMat = glowPlaneMat;
  world.doorShaft = doorShaft;
  world.doorLight = doorLight;
  world.doorEyes = [doorEyeL, doorEyeR];

  // 4. Noir Streetlamp + Missing Wallet + Hologram ID (Beat 3)
  const noirGroup = new THREE.Group();
  scene.add(noirGroup);
  const poleMat = flatMat(0x334155, { metalness: 0.4 });
  const pole = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.6, 6), poleMat));
  pole.position.set(-1.6, 1.8, -0.8);
  const arm = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.08), poleMat));
  arm.position.set(-1.2, 3.55, -0.8);
  const bulb = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.18, 0),
    flatMat(0xfef08a, { emissive: 0xfbbf24, emissiveIntensity: 2.2 })
  );
  bulb.position.set(-0.82, 3.4, -0.8);
  const lightCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.45, 3.4, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
  );
  lightCone.position.set(-0.82, 1.7, -0.8);
  const lampLight = new THREE.PointLight(0xfbbf24, 2.2, 6.5);
  lampLight.position.set(-0.82, 3.2, -0.8);
  noirGroup.add(pole, arm, bulb, lightCone, lampLight);

  // Distant Noir city building silhouettes + falling rain streaks
  const cityMat = flatMat(0x0f172a, { roughness: 0.95 });
  for (const [bx, bz, bw, bh] of [[-6.5, -6.5, 1.4, 5.2], [-4.2, -7.5, 1.8, 6.8], [3.8, -7.2, 1.6, 5.8], [6.2, -6.0, 1.5, 4.4]]) {
    const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 1.2), cityMat);
    bldg.position.set(bx, bh / 2 - 1.5, bz);
    noirGroup.add(bldg);
  }
  const rainDrops = [];
  const rainMat = new THREE.MeshBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.35 });
  const rainGeo = new THREE.BoxGeometry(0.015, 0.35, 0.015);
  for (let i = 0; i < 36; i++) {
    const rd = new THREE.Mesh(rainGeo, rainMat);
    rd.userData = {
      x: (seededRandom(i * 9.1) - 0.5) * 9.0,
      z: (seededRandom(i * 5.7) - 0.5) * 7.0,
      offset: seededRandom(i * 13.3),
    };
    noirGroup.add(rd);
    rainDrops.push(rd);
  }
  world.rainDrops = rainDrops;

  const wallet = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.22), flatMat(0x78350f)));
  wallet.position.set(0.4, 0.035, 0.7);
  noirGroup.add(wallet);

  const idCard = new THREE.Group();
  idCard.position.set(0.78, 1.48, 0.72);
  const idTex = createIdCardTexture();
  const cardFrontMat = new THREE.MeshStandardMaterial({
    map: idTex,
    emissive: 0xffffff,
    emissiveMap: idTex,
    emissiveIntensity: 0.55,
    roughness: 0.25,
  });
  const cardBg = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.74, 0.04), flatMat(0x0c4a6e));
  const cardFace = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.70), cardFrontMat);
  cardFace.position.z = 0.022;
  idCard.add(cardBg, cardFace);
  noirGroup.add(idCard);

  world.noirGroup = noirGroup;
  world.wallet = wallet;
  world.idCard = idCard;

  // 5. Apocalypse Camp + Zombies + Kevin (Beat 4)
  const zombGroup = new THREE.Group();
  scene.add(zombGroup);
  const crateMat = flatMat(0x92400e);
  for (const [cx, cz, s] of [[-2.2, -1.6, 0.7], [-1.6, -2.0, 0.55], [2.4, -1.4, 0.65]]) {
    const crate = addShadow(new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crateMat));
    crate.position.set(cx, s / 2, cz);
    zombGroup.add(crate);
  }
  // Campfire + logs/stones + embers + local PointLight
  const logMat = flatMat(0x78350f, { roughness: 0.9 });
  const stoneMat = flatMat(0x475569, { roughness: 0.95 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const stone = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), stoneMat));
    stone.position.set(Math.cos(a) * 0.42, 0.06, 0.4 + Math.sin(a) * 0.42);
    zombGroup.add(stone);
  }
  const log1 = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.65, 6), logMat));
  log1.rotation.z = Math.PI / 2;
  log1.rotation.y = 0.5;
  log1.position.set(0, 0.06, 0.4);
  const log2 = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.65, 6), logMat));
  log2.rotation.z = Math.PI / 2;
  log2.rotation.y = -0.6;
  log2.position.set(0, 0.06, 0.4);
  zombGroup.add(log1, log2);

  const fireFlames = [];
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(
      new THREE.ConeGeometry(0.22 - i * 0.04, 0.55 + i * 0.1, 5),
      flatMat(i === 0 ? 0xf97316 : 0xfacc15, { emissive: i === 0 ? 0xea580c : 0xfacc15, emissiveIntensity: 1.5 })
    );
    f.position.set((i - 1) * 0.08, 0.28, 0.4);
    zombGroup.add(f);
    fireFlames.push(f);
  }
  const fireEmbers = [];
  const emberMat = flatMat(0xfb923c, { emissive: 0xf97316, emissiveIntensity: 2.0 });
  for (let i = 0; i < 10; i++) {
    const em = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.04), emberMat);
    em.userData = { idx: i, ox: (seededRandom(i * 4.1) - 0.5) * 0.35, oz: 0.4 + (seededRandom(i * 6.7) - 0.5) * 0.35 };
    zombGroup.add(em);
    fireEmbers.push(em);
  }
  const fireLight = new THREE.PointLight(0xf97316, 2.5, 7.0);
  fireLight.position.set(0, 0.85, 0.4);
  zombGroup.add(fireLight);

  // Dead tree silhouettes in background
  const deadTreeMat = flatMat(0x1c1917, { roughness: 0.95 });
  for (const [tx, tz, th] of [[-5.2, -5.8, 3.8], [5.4, -5.2, 4.2]]) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, th, 5), deadTreeMat);
    trunk.position.set(tx, th / 2 - 0.6, tz);
    zombGroup.add(trunk);
  }

  // 3 Ration cans
  const canMat = flatMat(0xef4444, { metalness: 0.35 });
  for (let i = 0; i < 3; i++) {
    const can = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.18, 8), canMat));
    can.position.set(-0.3 + i * 0.3, 0.09, 1.05);
    zombGroup.add(can);
  }
  // 3 Zombies
  const zombies = [];
  const zPositions = [[-2.5, 1.2], [2.6, 0.9], [0.2, -2.7]];
  for (let i = 0; i < 3; i++) {
    const z = createZombieRig(i === 1 ? 0x3f6212 : 0x65a30d);
    z.root.position.set(zPositions[i][0], 0, zPositions[i][1]);
    z.root.lookAt(0, 0, 0);
    addContactShadow(z.root, 0.5);
    zombGroup.add(z.root);
    zombies.push(z);
  }
  // Kevin (shifty friend in yellow hoodie, spiky hair, no glasses)
  const kevin = createDaveRig({
    hoodie: 0xeab308,
    hoodieDark: 0xca8a04,
    shoeAccent: 0xfacc15,
    hair: 0x7c2d12,
    hairStyle: 'spiky',
    glasses: false,
  });
  kevin.root.position.set(1.75, 0, 0.35);
  kevin.root.rotation.y = -0.9;
  addContactShadow(kevin.root, 0.5);
  zombGroup.add(kevin.root);

  // Diegetic 3D pointer arrow above Kevin's head
  const kevinArrow = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.32, 4),
    flatMat(0xfacc15, { emissive: 0xeab308, emissiveIntensity: 1.4 })
  );
  kevinArrow.rotation.x = Math.PI;
  kevinArrow.position.set(1.75, 2.32, 0.35);
  zombGroup.add(kevinArrow);

  // 2 additional survivors so 4 survivors surround 3 ration cans
  const survivorA = createDaveRig({
    hoodie: 0x10b981,
    hoodieDark: 0x059669,
    shoeAccent: 0x6ee7b7,
    hair: 0x0f172a,
    hairStyle: 'spiky',
    glasses: false,
  });
  survivorA.root.position.set(-1.65, 0, -0.55);
  survivorA.root.rotation.y = 0.85;
  addContactShadow(survivorA.root, 0.5);
  zombGroup.add(survivorA.root);

  const survivorB = createDaveRig({
    hoodie: 0xec4899,
    hoodieDark: 0xdb2777,
    shoeAccent: 0xf9a8d4,
    hair: 0x451a03,
    glasses: false,
  });
  survivorB.root.position.set(0.55, 0, -0.95);
  survivorB.root.rotation.y = -0.25;
  addContactShadow(survivorB.root, 0.5);
  zombGroup.add(survivorB.root);

  world.zombGroup = zombGroup;
  world.fireFlames = fireFlames;
  world.fireEmbers = fireEmbers;
  world.fireLight = fireLight;
  world.zombies = zombies;
  world.kevin = kevin;
  world.kevinArrow = kevinArrow;
  world.survivors = [survivorA, survivorB];

  // 6. Code Grid + Joint Gizmos (Beat 5)
  const codeGridGroup = new THREE.Group();
  scene.add(codeGridGroup);
  const gridHelper = new THREE.GridHelper(11, 16, 0x22d3ee, 0x0e7490);
  gridHelper.position.y = 0.02;
  codeGridGroup.add(gridHelper);

  // Floating wireframe code planes in background
  const wfMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4, wireframe: true, transparent: true, opacity: 0.25 });
  for (const [px, py, pz, ry] of [[-3.8, 2.2, -3.5, 0.3], [3.9, 2.5, -3.2, -0.35]]) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4, 4, 3), wfMat);
    plane.position.set(px, py, pz);
    plane.rotation.y = ry;
    codeGridGroup.add(plane);
  }

  const ringMat = flatMat(0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 1.5 });
  const kneeRingL = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 5, 12), ringMat);
  const kneeRingR = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 5, 12), ringMat);
  if (dave) {
    dave.legL.knee.add(kneeRingL);
    dave.legR.knee.add(kneeRingR);
  } else {
    codeGridGroup.add(kneeRingL, kneeRingR);
  }

  // Diegetic 3D knee angle readout callout
  const kneeCalloutTex = createCalloutTexture('knee.rot.x = -0.95 // BUG', '#22d3ee');
  const kneeCallout = new THREE.Mesh(
    new THREE.PlaneGeometry(1.25, 0.32),
    new THREE.MeshBasicMaterial({ map: kneeCalloutTex, transparent: true, side: THREE.DoubleSide })
  );
  kneeCallout.position.set(0.85, 0.56, 0.25);
  codeGridGroup.add(kneeCallout);

  world.codeGridGroup = codeGridGroup;
  world.kneeRingL = kneeRingL;
  world.kneeRingR = kneeRingR;
  world.kneeCallout = kneeCallout;

  // 7. The Ordinary Chair (Beat 6)
  const chairGroup = new THREE.Group();
  scene.add(chairGroup);
  const chairMat = flatMat(0x92400e, { roughness: 0.7 });
  const chairPivot = new THREE.Group();
  chairPivot.position.set(1.8, 0, -1.7);
  chairPivot.rotation.y = -0.45;
  addContactShadow(chairPivot, 0.52);
  chairGroup.add(chairPivot);

  const seat = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.62), chairMat));
  seat.position.y = 0.52;
  const back = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.08), chairMat));
  back.position.set(0, 0.9, -0.27);
  chairPivot.add(seat, back);
  for (const sx of [-0.25, 0.25]) {
    for (const sz of [-0.25, 0.25]) {
      const cl = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.52, 0.07), chairMat));
      cl.position.set(sx, 0.26, sz);
      chairPivot.add(cl);
    }
  }
  const chairAura = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.92, 16),
    new THREE.MeshBasicMaterial({ color: 0xa855f7, side: THREE.DoubleSide, transparent: true, opacity: 0.0 })
  );
  chairAura.rotation.x = -Math.PI / 2;
  chairAura.position.set(1.8, 0.03, -1.7);
  chairGroup.add(chairAura);

  const chairLight = new THREE.PointLight(0xa855f7, 0.0, 4.5);
  chairLight.position.set(1.8, 0.25, -1.7);
  chairGroup.add(chairLight);

  world.chairGroup = chairGroup;
  world.chairPivot = chairPivot;
  world.chairMat = chairMat;
  world.chairAura = chairAura;
  world.chairLight = chairLight;

  // 8. Outro Invisible Wall (subdivided grid + glass + handprints) + Subscribe Plaque (Beat 7)
  const outroGroup = new THREE.Group();
  scene.add(outroGroup);
  const glassWall = new THREE.Group();
  glassWall.position.set(0, 1.3, 1.15);
  const glassGrid = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 2.4, 16, 12),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.32,
      wireframe: true,
    })
  );
  const glassPane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 2.4),
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const printMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  const handPrintL = new THREE.Mesh(new THREE.CircleGeometry(0.11, 8), printMat);
  handPrintL.position.set(-0.35, 0.05, 0.02);
  const handPrintR = new THREE.Mesh(new THREE.CircleGeometry(0.11, 8), printMat);
  handPrintR.position.set(0.35, 0.05, 0.02);
  glassWall.add(glassGrid, glassPane, handPrintL, handPrintR);
  outroGroup.add(glassWall);

  const subPlaque = new THREE.Group();
  subPlaque.position.set(1.22, 1.58, 0.25);
  const subBox = addShadow(
    new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.55, 0.16),
      flatMat(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 0.55 })
    )
  );
  const playTri = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.24, 3),
    flatMat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.5 })
  );
  playTri.rotation.z = -Math.PI / 2;
  playTri.position.z = 0.11;
  subPlaque.add(subBox, playTri);
  outroGroup.add(subPlaque);

  world.outroGroup = outroGroup;
  world.glassWall = glassWall;
  world.subPlaque = subPlaque;

  return world;
}
