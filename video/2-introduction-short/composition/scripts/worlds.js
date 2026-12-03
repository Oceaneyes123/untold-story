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
    if (dave.glasses) {
      const glassesGlint = new THREE.Mesh(
        new THREE.PlaneGeometry(0.05, 0.14),
        new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
      );
      glassesGlint.rotation.z = 0.45;
      glassesGlint.position.set(-0.22, 0, 0.04);
      glassesGlint.visible = false;
      dave.glasses.add(glassesGlint);
      world.glassesGlint = glassesGlint;
    }
  }

  // 0. Opening 0-10.32s 3D Boot, Storybook, Artifacts, Plaques & Code Scan Box
  const openingGroup = new THREE.Group();
  scene.add(openingGroup);

  const bootSpotCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.65, 4.4, 18, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false })
  );
  bootSpotCone.position.set(0, 2.2, 0);
  openingGroup.add(bootSpotCone);

  const shockRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.0 });
  const shockRing = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.52, 28), shockRingMat);
  shockRing.rotation.x = -Math.PI / 2;
  shockRing.position.y = 0.025;
  openingGroup.add(shockRing);

  const dustCubes = [];
  const dustCubeMat = flatMat(0x7dd3fc, { emissive: 0x38bdf8, emissiveIntensity: 1.4 });
  for (let i = 0; i < 12; i++) {
    const dc = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), dustCubeMat);
    const a = (i / 12) * Math.PI * 2;
    dc.userData = { angle: a, speed: 1.4 + seededRandom(i * 7.1) * 1.2 };
    dc.visible = false;
    openingGroup.add(dc);
    dustCubes.push(dc);
  }

  // Stylized 3D Hardcover Storybook (1.60 - 7.20s)
  const storyBook = new THREE.Group();
  storyBook.position.set(0, 1.15, -1.25);
  const bookSpine = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.16), flatMat(0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 1.2 })));
  const bookLeft = new THREE.Group();
  const coverL = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.32, 0.06), flatMat(0x1e3a8a)));
  coverL.position.set(-0.44, 0, 0);
  const pageL = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.24, 0.05), flatMat(0xfef3c7, { emissive: 0xfde68a, emissiveIntensity: 0.45 }));
  pageL.position.set(-0.42, 0, 0.045);
  bookLeft.add(coverL, pageL);

  const bookRight = new THREE.Group();
  const coverR = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.32, 0.06), flatMat(0x1e3a8a)));
  coverR.position.set(0.44, 0, 0);
  const pageR = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.24, 0.05), flatMat(0xfef3c7, { emissive: 0xfde68a, emissiveIntensity: 0.45 }));
  pageR.position.set(0.42, 0, 0.045);
  const bookmark = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.02), flatMat(0xfacc15, { emissive: 0xeab308, emissiveIntensity: 0.8 }));
  bookmark.position.set(0.28, -0.75, 0.05);
  bookRight.add(coverR, pageR, bookmark);
  storyBook.add(bookSpine, bookLeft, bookRight);
  storyBook.visible = false;
  openingGroup.add(storyBook);

  // 3 Orbiting Story Artifacts: (1) mini Mystery Door, (2) mini Wallet, (3) mini Zombie head
  const miniDoor = new THREE.Group();
  const mdFrame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, 0.06), flatMat(0x991b1b));
  const mdGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.38), flatMat(0xfef08a, { emissive: 0xfde047, emissiveIntensity: 2.0 }));
  mdGlow.position.z = 0.035;
  miniDoor.add(mdFrame, mdGlow);
  miniDoor.visible = false;

  const miniWallet = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.2), flatMat(0x92400e));
  miniWallet.visible = false;

  const miniZombie = new THREE.Group();
  const mzHead = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.24), flatMat(0x84cc16));
  const mzEyeL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.03), flatMat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 2.0 }));
  mzEyeL.position.set(-0.06, 0.03, 0.125);
  const mzEyeR = mzEyeL.clone();
  mzEyeR.position.x = 0.06;
  miniZombie.add(mzHead, mzEyeL, mzEyeR);
  miniZombie.visible = false;
  openingGroup.add(miniDoor, miniWallet, miniZombie);

  // Diegetic 3D Name Plaque ("DAVE")
  const namePlaqueTex = createCalloutTexture('DAVE', '#38bdf8');
  const daveNamePlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 0.34),
    new THREE.MeshBasicMaterial({ map: namePlaqueTex, transparent: true, side: THREE.DoubleSide })
  );
  daveNamePlaque.position.set(0.82, 1.48, 0.25);
  daveNamePlaque.visible = false;
  openingGroup.add(daveNamePlaque);

  // 8 Flying glowing paper pages + 3D ink-ribbon arc (4.48 - 7.20s)
  const flyingPages = [];
  const flyPageMat = flatMat(0xfef3c7, { emissive: 0xfde68a, emissiveIntensity: 0.75 });
  for (let i = 0; i < 8; i++) {
    const pg = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.38), flyPageMat);
    pg.userData = { idx: i, ox: (seededRandom(i * 4.9) - 0.5) * 2.4, oz: -0.8 + (seededRandom(i * 8.3) - 0.5) * 1.4 };
    pg.visible = false;
    openingGroup.add(pg);
    flyingPages.push(pg);
  }
  const inkRibbon = new THREE.Mesh(
    new THREE.TorusGeometry(2.1, 0.055, 6, 32, Math.PI),
    flatMat(0x38bdf8, { emissive: 0x22d3ee, emissiveIntensity: 1.8 })
  );
  inkRibbon.position.set(0, 1.25, -0.9);
  inkRibbon.visible = false;
  openingGroup.add(inkRibbon);

  // 3D Wireframe "Built in Code" Scan Box + Laser Plane + rig: dave.js tag (8.96 - 10.30s)
  const codeScanGroup = new THREE.Group();
  const codeBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 2.05, 0.85),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, wireframe: true, transparent: true, opacity: 0.75 })
  );
  codeBox.position.y = 1.02;
  const axisGizmo = new THREE.AxesHelper(0.65);
  axisGizmo.position.set(0.6, 2.05, 0.45);
  const scanPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.05),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })
  );
  scanPlane.rotation.x = Math.PI / 2;
  const rigTagTex = createCalloutTexture('rig: dave.js', '#22d3ee');
  const rigTagPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.24),
    new THREE.MeshBasicMaterial({ map: rigTagTex, transparent: true, side: THREE.DoubleSide })
  );
  rigTagPlaque.position.set(-0.78, 1.88, 0.35);
  // Dedicated cyan wireframe body clone (avoids mutating MeshStandardMaterial.wireframe at runtime)
  const wireClone = new THREE.Group();
  const wireCloneMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, wireframe: true, transparent: true, opacity: 0.72 });
  const wcTorso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.32), wireCloneMat);
  wcTorso.position.y = 1.18;
  const wcHead = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), wireCloneMat);
  wcHead.position.y = 1.82;
  wireClone.add(wcTorso, wcHead);
  wireClone.visible = false;
  codeScanGroup.add(codeBox, axisGizmo, scanPlane, rigTagPlaque, wireClone);
  codeScanGroup.visible = false;
  openingGroup.add(codeScanGroup);

  world.openingGroup = openingGroup;
  world.bootSpotCone = bootSpotCone;
  world.shockRing = shockRing;
  world.dustCubes = dustCubes;
  world.storyBook = storyBook;
  world.bookLeft = bookLeft;
  world.bookRight = bookRight;
  world.miniDoor = miniDoor;
  world.miniWallet = miniWallet;
  world.miniZombie = miniZombie;
  world.daveNamePlaque = daveNamePlaque;
  world.flyingPages = flyingPages;
  world.inkRibbon = inkRibbon;
  world.codeScanGroup = codeScanGroup;
  world.scanPlane = scanPlane;
  world.wireClone = wireClone;

  // 0b. 13.20 - 26.16s Stats Beat 3D Props (posture line, hair sparkles, 8h clock, 100% & 12% batteries, steam, sleepy cone)
  const statsActGroup = new THREE.Group();
  scene.add(statsActGroup);

  const postureLine = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 1.55, 0.055),
    flatMat(0x22d3ee, { emissive: 0x38bdf8, emissiveIntensity: 2.0, transparent: true, opacity: 0.9 })
  );
  postureLine.position.set(0, 1.05, -0.34);
  postureLine.visible = false;
  statsActGroup.add(postureLine);

  const hairSparkles = [];
  const sparkleMat = flatMat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 2.2 });
  for (let i = 0; i < 3; i++) {
    const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), sparkleMat);
    sp.userData = { idx: i, ang: (i * Math.PI * 2) / 3 };
    sp.visible = false;
    statsActGroup.add(sp);
    hairSparkles.push(sp);
  }

  // Floating 3D 8h Alarm Clock (pops in at 17.5s, swatted away 18.0-19.2s)
  const sleepClock = new THREE.Group();
  const clkBody = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 14), flatMat(0xef4444));
  clkBody.rotation.x = Math.PI / 2;
  const clkFace = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.11, 14), flatMat(0xf8fafc, { emissive: 0xe2e8f0, emissiveIntensity: 0.5 }));
  clkFace.rotation.x = Math.PI / 2;
  const clkBellL = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), flatMat(0xfacc15));
  clkBellL.position.set(-0.16, 0.2, 0);
  const clkBellR = clkBellL.clone();
  clkBellR.position.x = 0.16;
  const clkBadgeTex = createCalloutTexture('8h', '#38bdf8');
  const clkBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.16),
    new THREE.MeshBasicMaterial({ map: clkBadgeTex, transparent: true, side: THREE.DoubleSide })
  );
  clkBadge.position.set(0, 0, 0.07);
  sleepClock.add(clkBody, clkFace, clkBellL, clkBellR, clkBadge);
  sleepClock.visible = false;
  statsActGroup.add(sleepClock);

  // Green 3D 100% Battery (15.92 - 19.50s)
  const battery100 = new THREE.Group();
  const b100Frame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.78, 0.14), flatMat(0x1e293b));
  const b100Cap = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.12), flatMat(0x94a3b8));
  b100Cap.position.y = 0.42;
  const b100Fill = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.64, 0.16), flatMat(0x4ade80, { emissive: 0x22c55e, emissiveIntensity: 1.6 }));
  battery100.add(b100Frame, b100Cap, b100Fill);
  battery100.position.set(-0.85, 1.55, -0.75);
  battery100.visible = false;
  statsActGroup.add(battery100);

  // Sleepy cool overhead spotlight cone + 3D mug steam cubes + blinking red 12% low-battery icon (19.52 - 24.48s)
  const sleepCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.55, 4.2, 18, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
  );
  sleepCone.position.set(0, 2.1, 0);
  sleepCone.visible = false;
  statsActGroup.add(sleepCone);

  const steamCubes = [];
  const steamMat = flatMat(0xe2e8f0, { transparent: true, opacity: 0.7 });
  for (let i = 0; i < 4; i++) {
    const sc = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.055), steamMat);
    sc.userData = { idx: i };
    sc.visible = false;
    statsActGroup.add(sc);
    steamCubes.push(sc);
  }

  const batteryLow = new THREE.Group();
  const bLowFrame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.52, 0.1), flatMat(0x1e293b));
  const bLowCap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.09), flatMat(0x94a3b8));
  bLowCap.position.y = 0.28;
  const bLowFill = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.12), flatMat(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 2.0 }));
  bLowFill.position.y = -0.16;
  batteryLow.add(bLowFrame, bLowCap, bLowFill);
  batteryLow.position.set(0, 2.52, 0.05);
  batteryLow.visible = false;
  statsActGroup.add(batteryLow);

  world.statsActGroup = statsActGroup;
  world.postureLine = postureLine;
  world.hairSparkles = hairSparkles;
  world.sleepClock = sleepClock;
  world.battery100 = battery100;
  world.sleepCone = sleepCone;
  world.steamCubes = steamCubes;
  world.batteryLow = batteryLow;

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

  // Additional 26 - 60.33s Desk Escalation & Storytelling Props
  // 3rd (YouTube) + 4th & 5th wing monitors
  const ytTex = createCalloutTexture('▶ YT TIMELINE', '#ef4444');
  const screenMatYT = new THREE.MeshStandardMaterial({
    map: ytTex,
    emissive: 0xef4444,
    emissiveMap: ytTex,
    emissiveIntensity: 0.95,
    roughness: 0.25,
  });
  const monitor3 = makeMonitor(0, 0, screenMatYT);
  monitor3.position.set(0, 1.92, -0.32);
  monitor3.scale.setScalar(0.88);
  monitor3.visible = false;

  const monitor4 = makeMonitor(-1.18, 0.65, screenMatL);
  monitor4.position.set(-1.18, 1.32, 0.05);
  monitor4.scale.setScalar(0.86);
  monitor4.visible = false;

  const monitor5 = makeMonitor(1.18, -0.65, screenMatR);
  monitor5.position.set(1.18, 1.32, 0.05);
  monitor5.scale.setScalar(0.86);
  monitor5.visible = false;
  deskGroup.add(monitor3, monitor4, monitor5);

  // Time-lapse spinning clock + 3 multiplying coffee mugs
  const deskClock = new THREE.Group();
  const dcFace = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 16), flatMat(0xf8fafc, { emissive: 0x38bdf8, emissiveIntensity: 0.35 }));
  dcFace.rotation.x = Math.PI / 2;
  const dcRim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 6, 18), flatMat(0x38bdf8, { emissive: 0x22d3ee, emissiveIntensity: 1.2 }));
  const dcHandPivot = new THREE.Group();
  const dcHand = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.2, 0.02), flatMat(0x0f172a));
  dcHand.position.y = 0.09;
  dcHandPivot.position.z = 0.04;
  dcHandPivot.add(dcHand);
  deskClock.add(dcFace, dcRim, dcHandPivot);
  deskClock.position.set(-0.95, 1.95, -0.65);
  deskClock.visible = false;
  deskGroup.add(deskClock);

  const deskMugs = [];
  const mugOffsets = [[0.88, 0.96, 0.22], [0.74, 0.96, 0.32], [0.96, 0.96, 0.08]];
  for (const [mx, my, mz] of mugOffsets) {
    const m = new THREE.Group();
    const mb = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.11, 8), flatMat(0xf8fafc));
    const mc = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 8), flatMat(0x451a03));
    mc.position.y = 0.05;
    m.add(mb, mc);
    m.position.set(mx, my, mz);
    m.visible = false;
    deskGroup.add(m);
    deskMugs.push(m);
  }

  // 3 Red Warning Pop-ups (!) + 5 Keyboard Smoke Cubes + Green Success Sparkles
  const errPopups = [];
  const errTex = createCalloutTexture('! ERROR', '#ef4444');
  const errMat = new THREE.MeshBasicMaterial({ map: errTex, transparent: true, side: THREE.DoubleSide });
  const errPos = [[-0.55, 1.85, 0.35], [0.55, 1.92, 0.32], [0.0, 2.15, 0.25]];
  for (let i = 0; i < 3; i++) {
    const ep = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.26), errMat);
    ep.position.set(...errPos[i]);
    ep.visible = false;
    deskGroup.add(ep);
    errPopups.push(ep);
  }

  const kbSmoke = [];
  const kbSmokeMat = flatMat(0x94a3b8, { transparent: true, opacity: 0.72 });
  for (let i = 0; i < 5; i++) {
    const sm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), kbSmokeMat);
    sm.userData = { idx: i };
    sm.visible = false;
    deskGroup.add(sm);
    kbSmoke.push(sm);
  }

  const greenSparkles = [];
  const gSparkMat = flatMat(0x4ade80, { emissive: 0x22c55e, emissiveIntensity: 2.0 });
  for (let i = 0; i < 8; i++) {
    const gs = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), gSparkMat);
    gs.userData = { idx: i, ang: (i / 8) * Math.PI * 2 };
    gs.visible = false;
    deskGroup.add(gs);
    greenSparkles.push(gs);
  }

  // 58.1 - 60.33s: Warm storytelling spotlight + floating 3D storybook in Dave's hand
  const storySpotCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.5, 4.2, 18, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
  );
  storySpotCone.position.set(0, 2.1, 0);
  storySpotCone.visible = false;
  scene.add(storySpotCone);

  const handBook = new THREE.Group();
  const hbCover = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.08), flatMat(0x1e3a8a, { emissive: 0xf59e0b, emissiveIntensity: 0.45 }));
  const hbPages = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.06), flatMat(0xfef3c7, { emissive: 0xfde68a, emissiveIntensity: 0.9 }));
  hbPages.position.z = 0.02;
  handBook.add(hbCover, hbPages);
  handBook.visible = false;
  scene.add(handBook);

  world.monitor3 = monitor3;
  world.monitor4 = monitor4;
  world.monitor5 = monitor5;
  world.deskClock = deskClock;
  world.dcHandPivot = dcHandPivot;
  world.deskMugs = deskMugs;
  world.errPopups = errPopups;
  world.kbSmoke = kbSmoke;
  world.greenSparkles = greenSparkles;
  world.storySpotCone = storySpotCone;
  world.handBook = handBook;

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

  const wallet = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.28), flatMat(0x78350f)));
  wallet.position.set(0.4, 0.045, 0.7);
  noirGroup.add(wallet);

  // Over-the-shoulder openable wallet + ID portrait insert (92.2 - 96.2s)
  const openWallet = new THREE.Group();
  openWallet.position.set(0.24, 1.06, 0.66);
  openWallet.rotation.set(-0.55, 0.15, 0);
  const leatherMat = flatMat(0x78350f, { roughness: 0.7 });
  const walletBack = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.025), leatherMat));
  const walletFlapPivot = new THREE.Group();
  walletFlapPivot.position.set(-0.18, 0, 0.015);
  const walletFlap = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.02), flatMat(0x92400e)));
  walletFlap.position.set(0.18, 0, 0);
  walletFlapPivot.add(walletFlap);

  const idTex = createIdCardTexture();
  const cardFrontMat = new THREE.MeshStandardMaterial({
    map: idTex,
    emissive: 0xffffff,
    emissiveMap: idTex,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });
  const idInsert = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.21), cardFrontMat);
  idInsert.position.set(0.02, 0.02, 0.025);
  openWallet.add(walletBack, walletFlapPivot, idInsert);
  openWallet.visible = false;
  noirGroup.add(openWallet);

  world.noirGroup = noirGroup;
  world.wallet = wallet;
  world.openWallet = openWallet;
  world.walletFlapPivot = walletFlapPivot;
  world.idInsert = idInsert;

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

  // 9. Genre & Mood 3D Vignettes (114.66-123.70s & 165.46-169.06s)
  // 9a. Uncanny Mirror Reflection ("psychological thrillers" 114.66 - 116.42s)
  const vignetteMirror = new THREE.Group();
  vignetteMirror.visible = false;
  scene.add(vignetteMirror);
  const mirrorFrameMat = flatMat(0x1e1b4b);
  const mirrorFrame = new THREE.Group();
  const mfL = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 0.16), mirrorFrameMat));
  mfL.position.set(-0.56, 1.15, -0.34);
  const mfR = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 0.16), mirrorFrameMat));
  mfR.position.set(0.56, 1.15, -0.34);
  const mfTop = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.16, 0.16), mirrorFrameMat));
  mfTop.position.set(0, 2.22, -0.34);
  const mfBot = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.14, 0.16), mirrorFrameMat));
  mfBot.position.set(0, 0.07, -0.34);
  mirrorFrame.add(mfL, mfR, mfTop, mfBot);
  const mirrorGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.98, 2.02),
    new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
  );
  mirrorGlass.position.set(0, 1.15, -0.30);
  const mirrorReal = createDaveRig({ hoodie: 0x2563eb, hoodieDark: 0x1d4ed8, glasses: false });
  mirrorReal.root.position.set(-0.24, 0, 0.42);
  mirrorReal.root.rotation.y = Math.PI;
  const mirrorRefl = createDaveRig({ hoodie: 0x1e3a8a, hoodieDark: 0x0f172a, glasses: false });
  mirrorRefl.root.position.set(0.08, 0, -0.88);
  mirrorRefl.root.rotation.y = 0.15;
  // Glowing eerie eyes for the frozen reflection
  const reflEyeMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const reflEyeL = new THREE.Mesh(new THREE.PlaneGeometry(0.065, 0.045), reflEyeMat);
  reflEyeL.position.set(-0.085, 0.04, 0.235);
  const reflEyeR = reflEyeL.clone();
  reflEyeR.position.x = 0.085;
  mirrorRefl.head.add(reflEyeL, reflEyeR);
  if (mirrorRefl.mouthTextures?.smug) {
    mirrorRefl.mouth.material.map = mirrorRefl.mouthTextures.smug;
  }
  const mirrorLightViolet = new THREE.PointLight(0xa855f7, 2.6, 5.5);
  mirrorLightViolet.position.set(-1.1, 1.9, 0.6);
  const mirrorLightCrimson = new THREE.PointLight(0xe11d48, 2.4, 5.0);
  mirrorLightCrimson.position.set(1.1, 1.6, -0.2);
  vignetteMirror.add(mirrorFrame, mirrorGlass, mirrorReal.root, mirrorRefl.root, mirrorLightViolet, mirrorLightCrimson);
  world.vignetteMirror = vignetteMirror;
  world.mirrorReal = mirrorReal;
  world.mirrorRefl = mirrorRefl;

  // 9a-2. Plot-Twist Flip ("unexpected endings" 117.94 - 119.80s)
  const vignetteTwistFlip = new THREE.Group();
  vignetteTwistFlip.visible = false;
  scene.add(vignetteTwistFlip);
  const twistChar = createDaveRig({ hoodie: 0x10b981, hoodieDark: 0x059669, glasses: false });
  twistChar.root.position.set(-0.65, 0, 0.15);
  twistChar.root.rotation.y = 0.85;
  addContactShadow(twistChar.root, 0.48);

  const twistPedBase = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.65, 8), flatMat(0x334155)));
  twistPedBase.position.set(0.62, 0.325, 0);
  const twistFlipPivot = new THREE.Group();
  twistFlipPivot.position.set(0.62, 0.72, 0);
  // Top side: Golden trophy + glowing green THE END plaque
  const trophyCup = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.09, 0.28, 10), flatMat(0xfacc15, { emissive: 0xeab308, emissiveIntensity: 0.9 }));
  trophyCup.position.y = 0.22;
  const trophyBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.24), flatMat(0xca8a04));
  trophyBase.position.y = 0.04;
  const endTex = createCalloutTexture('THE END', '#4ade80');
  const endPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.26),
    new THREE.MeshBasicMaterial({ map: endTex, transparent: true, side: THREE.DoubleSide })
  );
  endPlaque.position.set(0, 0.56, 0.04);
  // Bottom side (flips to top at 118.6s): Glowing red danger portal
  const portalRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.34, 0.065, 8, 20),
    flatMat(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 2.2 })
  );
  portalRing.position.set(0, -0.35, 0);
  const portalCore = new THREE.Mesh(
    new THREE.CircleGeometry(0.28, 16),
    new THREE.MeshBasicMaterial({ color: 0x450a0a, side: THREE.DoubleSide })
  );
  portalCore.position.set(0, -0.35, 0);
  const portalLight = new THREE.PointLight(0xef4444, 0, 4.5);
  portalLight.position.set(0, -0.35, 0.3);
  twistFlipPivot.add(trophyCup, trophyBase, endPlaque, portalRing, portalCore, portalLight);
  vignetteTwistFlip.add(twistChar.root, twistPedBase, twistFlipPivot);
  world.vignetteTwistFlip = vignetteTwistFlip;
  world.twistChar = twistChar;
  world.twistFlipPivot = twistFlipPivot;
  world.portalLight = portalLight;

  // 9a-3. The "DO NOT PRESS" Button Gag ("fictional people making questionable life decisions" 119.80 - 123.70s)
  const vignetteButton = new THREE.Group();
  vignetteButton.visible = false;
  scene.add(vignetteButton);
  const btnPedTex = (() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#1e293b';
    g.fillRect(0, 0, 512, 512);
    // Yellow & black hazard stripes at top and bottom
    g.fillStyle = '#facc15';
    g.fillRect(0, 0, 512, 64);
    g.fillRect(0, 448, 512, 64);
    g.fillStyle = '#0f172a';
    for (let x = -64; x < 576; x += 64) {
      g.beginPath();
      g.moveTo(x, 0); g.lineTo(x + 32, 0); g.lineTo(x - 16, 64); g.lineTo(x - 48, 64);
      g.fill();
      g.beginPath();
      g.moveTo(x, 448); g.lineTo(x + 32, 448); g.lineTo(x - 16, 512); g.lineTo(x - 48, 512);
      g.fill();
    }
    g.fillStyle = '#ef4444';
    g.fillRect(36, 130, 440, 250);
    g.fillStyle = '#ffffff';
    g.font = '900 72px Outfit, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('DO NOT', 256, 215);
    g.fillText('PRESS', 256, 305);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  const btnPedestal = addShadow(new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.86, 0.76),
    new THREE.MeshStandardMaterial({ map: btnPedTex, roughness: 0.5 })
  ));
  btnPedestal.position.set(0.55, 0.43, 0);
  const btnCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.27, 0.16, 16),
    flatMat(0xef4444, { emissive: 0xdc2626, emissiveIntensity: 1.8 })
  );
  btnCap.position.set(0.55, 0.94, 0);
  const btnAlarmLight = new THREE.PointLight(0xef4444, 0, 6.0);
  btnAlarmLight.position.set(0.55, 1.8, 0.6);
  const btnSmoke = [];
  const btnSmokeMat = flatMat(0x94a3b8, { transparent: true, opacity: 0.8 });
  for (let i = 0; i < 6; i++) {
    const sm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), btnSmokeMat);
    sm.userData = { idx: i, ang: (i / 6) * Math.PI * 2 };
    sm.visible = false;
    vignetteButton.add(sm);
    btnSmoke.push(sm);
  }
  const btnChar = createDaveRig({ hoodie: 0xf59e0b, hoodieDark: 0xd97706, glasses: false });
  btnChar.root.position.set(-0.55, 0, 0.12);
  btnChar.root.rotation.y = 1.25;
  addContactShadow(btnChar.root, 0.48);
  vignetteButton.add(btnPedestal, btnCap, btnAlarmLight, btnChar.root);
  world.vignetteButton = vignetteButton;
  world.btnCap = btnCap;
  world.btnAlarmLight = btnAlarmLight;
  world.btnSmoke = btnSmoke;
  world.btnChar = btnChar;

  // 9b. Two friends parting across a doorway ("emotional stories")
  const vignetteParting = new THREE.Group();
  vignetteParting.visible = false;
  scene.add(vignetteParting);
  const partDoorL = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 0.24), frameMat));
  partDoorL.position.set(-0.75, 1.3, 0);
  const partDoorR = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 0.24), frameMat));
  partDoorR.position.set(0.75, 1.3, 0);
  const partTop = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.2, 0.26), frameMat));
  partTop.position.set(0, 2.55, 0);
  const friendL = createDaveRig({ hoodie: 0x2563eb, hoodieDark: 0x1d4ed8, glasses: false });
  friendL.root.position.set(-0.42, 0, 0.35);
  friendL.root.rotation.y = -0.8;
  const friendR = createDaveRig({ hoodie: 0xe11d48, hoodieDark: 0xbe123c, hair: 0x0f172a, glasses: false });
  friendR.root.position.set(0.42, 0, -0.35);
  friendR.root.rotation.y = 2.3;
  addContactShadow(friendL.root, 0.48);
  addContactShadow(friendR.root, 0.48);
  vignetteParting.add(partDoorL, partDoorR, partTop, friendL.root, friendR.root);
  world.vignetteParting = vignetteParting;
  world.friendL = friendL;
  world.friendR = friendR;

  // 9c. Confident reach that misses its target ("unexpected endings / funny")
  const vignetteMiss = new THREE.Group();
  vignetteMiss.visible = false;
  scene.add(vignetteMiss);
  const ped = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.85, 8), flatMat(0x475569)));
  ped.position.set(0.85, 0.425, 0);
  const targetOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    flatMat(0xfacc15, { emissive: 0xeab308, emissiveIntensity: 1.6 })
  );
  targetOrb.position.set(0.85, 1.05, 0);
  const reacher = createDaveRig({ hoodie: 0x10b981, hoodieDark: 0x059669, glasses: false });
  reacher.root.position.set(-0.45, 0, 0.15);
  reacher.root.rotation.y = 1.45;
  addContactShadow(reacher.root, 0.48);
  vignetteMiss.add(ped, targetOrb, reacher.root);
  world.vignetteMiss = vignetteMiss;
  world.reacher = reacher;
  world.targetOrb = targetOrb;

  // 10. Wrap-Up & Chaos Act 3D Props (266.50 - 288.12s)
  const wrapupActGroup = new THREE.Group();
  wrapupActGroup.visible = false;
  scene.add(wrapupActGroup);

  // 266.50 - 268.40s: Hologram character + spinning cyan gear + v0.1 // LAB tag
  const holoGroup = new THREE.Group();
  const holoWireMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, wireframe: true, transparent: true, opacity: 0.78 });
  const holoSolidMat = flatMat(0x22d3ee, { emissive: 0x06b6d4, emissiveIntensity: 0.9, transparent: true, opacity: 0.85 });
  const holoTorso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.18), holoWireMat);
  holoTorso.position.y = 0.25;
  const holoHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), holoWireMat);
  holoHead.position.y = 0.62;
  const holoGear = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 6, 12), flatMat(0x38bdf8, { emissive: 0x22d3ee, emissiveIntensity: 1.5 }));
  holoGear.position.set(0.38, 0.48, 0);
  const labTagTex = createCalloutTexture('v0.1 // LAB', '#22d3ee');
  const labTag = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 0.24),
    new THREE.MeshBasicMaterial({ map: labTagTex, transparent: true, side: THREE.DoubleSide })
  );
  labTag.position.set(0.15, 0.95, 0);
  holoGroup.add(holoTorso, holoHead, holoGear, labTag);
  holoGroup.position.set(0.78, 1.05, 0.25);
  holoGroup.visible = false;
  wrapupActGroup.add(holoGroup);

  // 269.50 - 272.20s: Oversized 3D cone party hat on Dave's head + upside-down floating chair + CTRL+Z button
  if (dave && dave.head) {
    const partyHat = new THREE.Group();
    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 10), flatMat(0xec4899, { emissive: 0xdb2777, emissiveIntensity: 0.6 }));
    hatCone.position.y = 0.25;
    const hatPom = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), flatMat(0xfacc15, { emissive: 0xeab308, emissiveIntensity: 1.2 }));
    hatPom.position.y = 0.52;
    partyHat.add(hatCone, hatPom);
    partyHat.position.set(0, 0.24, 0);
    partyHat.rotation.z = -0.18;
    partyHat.visible = false;
    dave.head.add(partyHat);
    world.partyHat = partyHat;
  }
  if (dave && dave.armR?.handPropSlot) {
    const popcornBucket = new THREE.Group();
    const pbBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.22, 10), flatMat(0xef4444));
    const pbStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.113, 0.088, 0.08, 10), flatMat(0xf8fafc));
    const pbTop = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09, 0), flatMat(0xfef08a, { emissive: 0xfacc15, emissiveIntensity: 0.4 }));
    pbTop.position.y = 0.13;
    popcornBucket.add(pbBody, pbStripe, pbTop);
    popcornBucket.position.set(0, 0.02, 0.06);
    popcornBucket.visible = false;
    dave.armR.handPropSlot.add(popcornBucket);
    world.popcornBucket = popcornBucket;
  }

  const glitchChair = new THREE.Group();
  const gcSeat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.48), flatMat(0xa855f7, { emissive: 0x7e22ce, emissiveIntensity: 0.8 }));
  const gcBack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.52, 0.06), flatMat(0xa855f7, { emissive: 0x7e22ce, emissiveIntensity: 0.8 }));
  gcBack.position.set(0, 0.28, -0.21);
  glitchChair.add(gcSeat, gcBack);
  glitchChair.rotation.x = Math.PI;
  glitchChair.position.set(-0.75, 1.55, -0.85);
  glitchChair.visible = false;
  wrapupActGroup.add(glitchChair);

  const ctrlZTex = createCalloutTexture('CTRL+Z', '#38bdf8');
  const ctrlZButton = new THREE.Group();
  const czKey = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.14), flatMat(0x0f172a, { emissive: 0x22d3ee, emissiveIntensity: 0.7 }));
  const czFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.52, 0.18),
    new THREE.MeshBasicMaterial({ map: ctrlZTex, transparent: true, side: THREE.DoubleSide })
  );
  czFace.position.z = 0.08;
  ctrlZButton.add(czKey, czFace);
  ctrlZButton.position.set(0.68, 1.32, 0.35);
  ctrlZButton.visible = false;
  wrapupActGroup.add(ctrlZButton);

  // 273.50 - 277.16s: Stepping-stone timeline path (EP 01 -> EP 02 -> EP 03 -> ???)
  const journeySteps = [];
  const stepLabels = ['EP 01', 'EP 02', 'EP 03', '???'];
  for (let i = 0; i < 4; i++) {
    const st = new THREE.Group();
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.06, 12), flatMat(0x22d3ee, { emissive: 0x38bdf8, emissiveIntensity: 1.5 }));
    const lblTex = createCalloutTexture(stepLabels[i], i === 3 ? '#facc15' : '#38bdf8');
    const lbl = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.22),
      new THREE.MeshBasicMaterial({ map: lblTex, transparent: true, side: THREE.DoubleSide })
    );
    lbl.position.set(0, 0.28, 0);
    st.add(pad, lbl);
    st.position.set(-0.55 + i * 0.42, 0.04, -0.6 + i * 0.62);
    st.visible = false;
    wrapupActGroup.add(st);
    journeySteps.push(st);
  }

  // 277.18 - 281.16s: Callback Mystery Door + Magnifying Glass & 180° flipping NORMAL -> TWIST! plaque
  const callbackMystery = new THREE.Group();
  const cmDoor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.64, 0.08), flatMat(0x991b1b));
  const cmGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.5), flatMat(0xfef08a, { emissive: 0xfde047, emissiveIntensity: 1.8 }));
  cmGlow.position.z = 0.045;
  const cmMagRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 6, 14), flatMat(0x38bdf8, { emissive: 0x22d3ee, emissiveIntensity: 1.2 }));
  cmMagRing.position.set(-0.28, 0.12, 0.14);
  const cmMagHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6), flatMat(0x94a3b8));
  cmMagHandle.position.set(-0.38, -0.02, 0.14);
  cmMagHandle.rotation.z = 0.7;
  callbackMystery.add(cmDoor, cmGlow, cmMagRing, cmMagHandle);
  callbackMystery.position.set(0.75, 1.38, 0.25);
  callbackMystery.visible = false;
  wrapupActGroup.add(callbackMystery);

  const twistPlaquePivot = new THREE.Group();
  const tpFrontTex = createCalloutTexture('NORMAL', '#4ade80');
  const tpBackTex = createCalloutTexture('TWIST!', '#ef4444');
  const tpFront = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 0.36),
    new THREE.MeshBasicMaterial({ map: tpFrontTex, transparent: true, side: THREE.FrontSide })
  );
  tpFront.position.z = 0.02;
  const tpBack = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 0.36),
    new THREE.MeshBasicMaterial({ map: tpBackTex, transparent: true, side: THREE.FrontSide })
  );
  tpBack.rotation.y = Math.PI;
  tpBack.position.z = -0.02;
  twistPlaquePivot.add(tpFront, tpBack);
  twistPlaquePivot.position.set(0.68, 1.48, 0.32);
  twistPlaquePivot.visible = false;
  wrapupActGroup.add(twistPlaquePivot);

  // 284.20 - 288.12s: Background Chaos (Kevin chased by 2 zombies + levitating purple chair)
  const chaosGroup = new THREE.Group();
  const chaosRunner = createDaveRig({ hoodie: 0xeab308, hoodieDark: 0xca8a04, glasses: false });
  const chaosZ1 = createZombieRig();
  const chaosZ2 = createZombieRig();
  const chaosChair = new THREE.Group();
  const ccSeat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.45), flatMat(0xa855f7, { emissive: 0x7e22ce, emissiveIntensity: 1.0 }));
  const ccBack = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.48, 0.06), flatMat(0xa855f7, { emissive: 0x7e22ce, emissiveIntensity: 1.0 }));
  ccBack.position.set(0, 0.26, -0.2);
  chaosChair.add(ccSeat, ccBack);
  chaosGroup.add(chaosRunner.root, chaosZ1.root, chaosZ2.root, chaosChair);
  chaosGroup.visible = false;
  wrapupActGroup.add(chaosGroup);

  world.wrapupActGroup = wrapupActGroup;
  world.holoGroup = holoGroup;
  world.holoTorso = holoTorso;
  world.holoHead = holoHead;
  world.holoGear = holoGear;
  world.holoWireMat = holoWireMat;
  world.holoSolidMat = holoSolidMat;
  world.glitchChair = glitchChair;
  world.ctrlZButton = ctrlZButton;
  world.journeySteps = journeySteps;
  world.callbackMystery = callbackMystery;
  world.twistPlaquePivot = twistPlaquePivot;
  world.chaosGroup = chaosGroup;
  world.chaosRunner = chaosRunner;
  world.chaosZ1 = chaosZ1;
  world.chaosZ2 = chaosZ2;
  world.chaosChair = chaosChair;

  return world;
}
