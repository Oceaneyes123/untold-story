import * as THREE from 'three';
import { seededRandom } from './math.js';
import { createMarcusRig } from './marcus-rig.js';
import {
  createContactShadowTexture,
  createDanielLicenseTexture,
  createMarcusLicenseTexture,
  createReceiptTexture,
  createPhoneTexture,
  createTwentyDollarTexture,
  createSignTexture,
  createDustSpriteTexture,
  createBatteryPackTexture,
  createSimCardTexture,
  createPosScreenTexture,
} from './textures.js';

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

export function createWorldDiorama(scene, marcus = null) {
  const world = {};
  const shadowTex = createContactShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  function addContactShadow(parent, radius = 0.5, x = 0, z = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), shadowMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.015, z);
    parent.add(m);
    return m;
  }

  if (marcus) {
    addContactShadow(marcus.root, 0.48);
  }

  // =========================================================================
  // 1. OAK STREET & 4TH STREET EXTERIOR SET
  // =========================================================================
  const extGroup = new THREE.Group();
  scene.add(extGroup);
  world.extGroup = extGroup;

  // Wet reflective asphalt road (two lanes running X: -22 to +26) + glowing puddle sheen
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0x111a2e,
    roughness: 0.12,
    metalness: 0.42,
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(54, 14), asphaltMat);
  road.rotation.x = -Math.PI / 2;
  road.receiveShadow = true;
  extGroup.add(road);

  const reflectionCanvas = document.createElement('canvas');
  reflectionCanvas.width = reflectionCanvas.height = 128;
  const reflectionContext = reflectionCanvas.getContext('2d');
  const reflectionFalloff = reflectionContext.createRadialGradient(64, 64, 0, 64, 64, 62);
  reflectionFalloff.addColorStop(0, '#fff');
  reflectionFalloff.addColorStop(0.45, '#777');
  reflectionFalloff.addColorStop(1, '#000');
  reflectionContext.fillStyle = reflectionFalloff;
  reflectionContext.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 44; i++) {
    reflectionContext.fillStyle = 'rgba(0,0,0,0.12)';
    reflectionContext.fillRect(0, seededRandom(i * 2.74) * 128, 128, 1 + i % 3);
  }
  const reflectionMask = new THREE.CanvasTexture(reflectionCanvas);
  const puddleMatAmber = new THREE.MeshBasicMaterial({ color: 0xf59e0b, alphaMap: reflectionMask, transparent: true, opacity: 0.31, depthWrite: false });
  const puddleMatCyan = new THREE.MeshBasicMaterial({ color: 0x22d3ee, alphaMap: reflectionMask, transparent: true, opacity: 0.24, depthWrite: false });
  world.streetReflections = { amber: puddleMatAmber, cyan: puddleMatCyan };
  for (const [px, pz, rx, mat] of [
    [-5.0, -1.6, 1.9, puddleMatCyan],
    [0.0, -2.4, 1.5, puddleMatAmber],
    [1.0, -1.4, 2.2, puddleMatAmber],
    [0.5, 3.6, 1.7, puddleMatAmber],
    [7.0, -1.5, 2.0, puddleMatAmber],
  ]) {
    const pud = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rx * 2), mat);
    pud.rotation.x = -Math.PI / 2;
    pud.scale.set(1.4, 0.7, 1);
    pud.position.set(px, 0.012, pz);
    extGroup.add(pud);
  }

  // Sidewalks (North z=-4.2, South z=+4.2)
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.25,
    metalness: 0.2,
  });
  const northWalk = new THREE.Mesh(new THREE.BoxGeometry(54, 0.14, 3.8), sidewalkMat);
  northWalk.position.set(0, 0.07, -4.4);
  northWalk.receiveShadow = true;
  const southWalk = new THREE.Mesh(new THREE.BoxGeometry(54, 0.14, 3.8), sidewalkMat);
  southWalk.position.set(0, 0.07, 4.4);
  southWalk.receiveShadow = true;
  extGroup.add(northWalk, southWalk);

  // Crosswalk stripes at Oak & 4th intersection (x = -7.5)
  const stripeMat = flatMat(0x64748b, { roughness: 0.35 });
  for (let i = -3; i <= 3; i++) {
    const st = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.42), stripeMat);
    st.rotation.x = -Math.PI / 2;
    st.position.set(-7.5, 0.01, i * 0.85);
    extGroup.add(st);
  }

  // Traffic signal at Oak & 4th (Scene 9)
  const sigPole = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.6, 6), flatMat(0x1e293b)));
  sigPole.position.set(-7.5, 2.3, -2.6);
  const sigArm = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 3.2), flatMat(0x1e293b)));
  sigArm.position.set(-7.5, 4.4, -1.0);
  const sigBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, 0.28), flatMat(0x0f172a));
  sigBox.position.set(-7.5, 4.1, 0.2);
  const sigAmberMat = flatMat(0xf59e0b, { emissive: 0xf59e0b, emissiveIntensity: 1.8 });
  const sigLight = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), sigAmberMat);
  sigLight.position.set(-7.35, 4.1, 0.2);
  extGroup.add(sigPole, sigArm, sigBox, sigLight);
  world.sigAmberMat = sigAmberMat;

  // Fourth Street Laundromat (North side, x = -4.2, z = -6.6)
  // Fourth Street Laundromat (North side, x = -4.2, recessed interior alcove behind glass)
  const brickMat = flatMat(0x271e24, { roughness: 0.88 });
  const darkBrickMat = flatMat(0x181822, { roughness: 0.9 });
  const laundro = addShadow(new THREE.Mesh(new THREE.BoxGeometry(5.6, 6.5, 2.4), brickMat));
  laundro.position.set(-4.2, 3.25, -7.85);
  const laundroLeftWall = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.6, 1.1), brickMat));
  laundroLeftWall.position.set(-6.7, 1.3, -6.15);
  const laundroRightWall = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.6, 1.1), brickMat));
  laundroRightWall.position.set(-1.7, 1.3, -6.15);
  const laundroTopWall = addShadow(new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.9, 1.1), brickMat));
  laundroTopWall.position.set(-4.2, 4.55, -6.15);
  extGroup.add(laundro, laundroLeftWall, laundroRightWall, laundroTopWall);

  // Flickering cyan vintage vending machine + washer silhouettes clearly visible behind plate glass
  const cyanMat = flatMat(0x22d3ee, { emissive: 0x22d3ee, emissiveIntensity: 2.2 });
  const vendFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.05, 0.72), flatMat(0x0f172a));
  vendFrame.position.set(-5.2, 1.15, -6.10);
  const vendBody = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.32, 0.08), cyanMat);
  vendBody.position.set(-5.2, 1.35, -5.73);
  const vendFlap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, 0.06), flatMat(0x020617));
  vendFlap.position.set(-5.2, 0.48, -5.72);
  // Shelf bars inside vending machine display
  for (let sy = 0.95; sy <= 1.75; sy += 0.26) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.03, 0.04), flatMat(0x0f172a));
    shelf.position.set(-5.2, sy, -5.68);
    extGroup.add(shelf);
  }
  extGroup.add(vendFrame, vendBody, vendFlap);
  for (let wx = -3.8; wx <= -2.4; wx += 0.68) {
    const washer = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.92, 0.55), flatMat(0x334155));
    washer.position.set(wx, 0.58, -6.22);
    const wDoor = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 10), flatMat(0x090d16));
    wDoor.rotation.x = Math.PI / 2;
    wDoor.position.set(wx, 0.62, -5.93);
    extGroup.add(washer, wDoor);
  }
  world.vendingMat = cyanMat;

  const laundroLight = new THREE.PointLight(0x22d3ee, 4.0, 9.5, 1.5);
  laundroLight.position.set(-4.9, 1.65, -4.7);
  extGroup.add(laundroLight);
  world.laundroLight = laundroLight;

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.16,
    roughness: 0.1,
    metalness: 0.4,
  });
  const laundroGlass = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.2), glassMat);
  laundroGlass.position.set(-4.2, 1.35, -5.58);
  const closedSign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.28),
    new THREE.MeshBasicMaterial({ map: createSignTexture('CLOSED', '#0f172a', '#ef4444') })
  );
  closedSign.position.set(-2.9, 1.55, -5.56);
  closedSign.rotation.z = -0.09;
  extGroup.add(laundroGlass, closedSign);

  const laundroSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 0.62),
    new THREE.MeshBasicMaterial({ map: createSignTexture('FOURTH STREET LAUNDROMAT', '#091521', '#22d3ee') })
  );
  laundroSign.position.set(-4.2, 2.74, -5.56);
  extGroup.add(laundroSign);

  // 4th Street Bus Stop (x = 0.0, z = -3.4)
  const benchMat = flatMat(0x47382b, { roughness: 0.85 });
  const concreteMat = flatMat(0x334155, { roughness: 0.85 });
  const benchBaseL = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.56), concreteMat));
  benchBaseL.position.set(-0.8, 0.35, -3.45);
  const benchBaseR = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.56), concreteMat));
  benchBaseR.position.set(0.8, 0.35, -3.45);
  const benchSeat = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.58), benchMat));
  benchSeat.position.set(0, 0.58, -3.45);
  const benchBack = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.45, 0.08), benchMat));
  benchBack.position.set(0, 0.85, -3.72);
  // Leaking metal awning
  const awningPoleL = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 6), concreteMat));
  awningPoleL.position.set(-1.15, 1.38, -3.8);
  const awningPoleR = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 6), concreteMat));
  awningPoleR.position.set(1.15, 1.38, -3.8);
  const awningRoof = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 1.3), flatMat(0x3b4252)));
  awningRoof.position.set(0, 2.6, -3.4);
  awningRoof.rotation.x = 0.12;
  // Bus stop sign, sidewalk trash bin, fire hydrant & parked car silhouettes
  const busStopPost = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.4, 6), flatMat(0x64748b)));
  busStopPost.position.set(-1.4, 1.34, -2.9);
  const busStopPlate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 0.04), flatMat(0x1d4ed8, { emissive: 0x1e40af, emissiveIntensity: 0.35 }));
  busStopPlate.position.set(-1.4, 2.45, -2.9);
  const trashBin = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.72, 8), flatMat(0x1f2937, { roughness: 0.7 })));
  trashBin.position.set(1.55, 0.50, -3.45);
  const hydrant = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.52, 8), flatMat(0x991b1b, { roughness: 0.5 })));
  hydrant.position.set(3.8, 0.40, -2.75);
  const parkedCarMat = flatMat(0x0f172a, { roughness: 0.35, metalness: 0.3 });
  for (const [cx, cz] of [[10.2, -1.9], [-13.2, 1.9]]) {
    const pCar = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.05, 1.55), parkedCarMat));
    pCar.position.set(cx, 0.56, cz);
    const pCabin = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.65, 1.35), parkedCarMat));
    pCabin.position.set(cx - 0.1, 1.32, cz);
    extGroup.add(pCar, pCabin);
  }
  extGroup.add(benchBaseL, benchBaseR, benchSeat, benchBack, awningPoleL, awningPoleR, awningRoof, busStopPost, busStopPlate, trashBin, hydrant);

  // Flanking apartment buildings (North side)
  for (let bx = 3.5; bx <= 14.5; bx += 5.5) {
    const bldg = addShadow(new THREE.Mesh(new THREE.BoxGeometry(5.0, 7.2, 3.0), darkBrickMat));
    bldg.position.set(bx, 3.6, -7.3);
    extGroup.add(bldg);
  }

  // Marcus's 3-story brick apartment building (East: x = 18.0, z = -7.2)
  const marcusBldg = addShadow(new THREE.Mesh(new THREE.BoxGeometry(6.2, 8.8, 3.4), brickMat));
  marcusBldg.position.set(18.0, 4.4, -7.3);
  const vestLight = new THREE.PointLight(0xfbbf24, 2.2, 7.5, 1.5);
  vestLight.position.set(18.0, 2.2, -5.2);
  const aptWin2F = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.2),
    flatMat(0xfde047, { emissive: 0xfde047, emissiveIntensity: 0.9 })
  );
  aptWin2F.position.set(18.0, 4.6, -5.58);
  extGroup.add(marcusBldg, vestLight, aptWin2F);

  // South Side across Oak Street: Dark shuttered awning + dented blue-grey curbside mailbox
  const southBldg = addShadow(new THREE.Mesh(new THREE.BoxGeometry(14.0, 6.8, 3.0), darkBrickMat));
  southBldg.position.set(1.0, 3.4, 7.3);
  const darkAwning = addShadow(new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.25, 1.6), flatMat(0x0f172a)));
  darkAwning.position.set(0.5, 2.65, 5.1);
  darkAwning.rotation.x = -0.18;
  const mailboxBody = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.95, 0.46), flatMat(0x475569, { metalness: 0.4 })));
  mailboxBody.position.set(2.1, 0.62, 3.1);
  const mailboxTop = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.46, 8, 1, false, 0, Math.PI), flatMat(0x475569, { metalness: 0.4 })));
  mailboxTop.rotation.z = Math.PI / 2;
  mailboxTop.position.set(2.1, 1.09, 3.1);
  extGroup.add(southBldg, darkAwning, mailboxBody, mailboxTop);

  // Streetlamps along Oak Street (every-other dead/buzzing amber; lx=1 lights bus stop)
  const streetLamps = [];
  const lampXs = [-11, -5, 1, 7, 13, 19];
  lampXs.forEach((lx, i) => {
    const alive = i % 2 === 0; // every other pole is dead (-5, 7, 19 dead; -11, 1, 13 alive)
    const pole = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 4.4, 6), flatMat(0x1e293b)));
    pole.position.set(lx, 2.2, -2.7);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.0), flatMat(0x1e293b));
    arm.position.set(lx, 4.35, -2.25);
    const bulbMat = flatMat(alive ? 0xfbbf24 : 0x1e293b, {
      emissive: alive ? 0xf59e0b : 0x000000,
      emissiveIntensity: alive ? 1.8 : 0,
    });
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.18), bulbMat);
    bulb.position.set(lx, 4.28, -1.85);
    extGroup.add(pole, arm, bulb);
    if (alive) {
      const pt = new THREE.PointLight(0xf59e0b, 4.2, 12.5, 1.5);
      pt.position.set(lx, 4.0, -1.85);
      extGroup.add(pt);
      streetLamps.push({ pt, bulbMat, baseIntensity: 4.2, idx: i });
    }
  });
  world.streetLamps = streetLamps;

  // Dedicated South-side rim light for mailbox, wet boots (S91) & doppelgänger face/scar (S101)
  const southRimLight = new THREE.PointLight(0x38bdf8, 2.4, 10.0, 1.4);
  southRimLight.position.set(-0.6, 2.1, 2.2);
  const southBootSpot = new THREE.PointLight(0xfbbf24, 3.6, 7.5, 1.3);
  southBootSpot.position.set(0.1, 1.15, 3.15);
  const benchSpot = new THREE.PointLight(0xfbbf24, 2.6, 8.0, 1.5);
  benchSpot.position.set(0.1, 2.1, -2.35);
  extGroup.add(southRimLight, southBootSpot, benchSpot);
  world.southRimLight = southRimLight;
  world.southBootSpot = southBootSpot;
  world.benchSpot = benchSpot;

  // Departing 11:10 City Bus (Scene 7 & Scene 84)
  const busGroup = new THREE.Group();
  const busBody = addShadow(new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.6, 2.2), flatMat(0x1e293b)));
  busBody.position.y = 1.45;
  const tailMat = flatMat(0xef4444, { emissive: 0xef4444, emissiveIntensity: 3.0 });
  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.35), tailMat);
  tailL.position.set(-3.41, 0.9, -0.75);
  const tailR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.35), tailMat);
  tailR.position.set(-3.41, 0.9, 0.75);
  busGroup.add(busBody, tailL, tailR);
  busGroup.visible = false;
  extGroup.add(busGroup);
  world.busGroup = busGroup;

  // Passing Car with Headlights (Scene 92)
  const carGroup = new THREE.Group();
  const carBody = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.15, 1.6), flatMat(0x0f172a)));
  carBody.position.y = 0.75;
  const headMat = flatMat(0xe0f2fe, { emissive: 0xe0f2fe, emissiveIntensity: 4.0 });
  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.26), headMat);
  hlL.position.set(1.71, 0.72, -0.52);
  const hlR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.26), headMat);
  hlR.position.set(1.71, 0.72, 0.52);
  const carSpot = new THREE.PointLight(0xe0f2fe, 6.0, 12, 1.4);
  carSpot.position.set(2.4, 0.8, 0);
  carGroup.add(carBody, hlL, hlR, carSpot);
  carGroup.visible = false;
  extGroup.add(carGroup);
  world.carGroup = carGroup;

  // Doppelgänger / Caller (Scenes 61, 84, 87, 91, 101)
  const doppelganger = createMarcusRig({ isDoppelganger: true });
  doppelganger.root.position.set(0.5, 0.14, 4.3);
  doppelganger.root.rotation.y = Math.PI;
  doppelganger.root.visible = false;
  extGroup.add(doppelganger.root);
  world.doppelganger = doppelganger;

  // Deterministic Rain Streaks (750 LineSegments — crisp thin silver rain streaks, never squares)
  const rainCount = 750;
  const rainPos = new Float32Array(rainCount * 6);
  const rainSeeds = [];
  for (let i = 0; i < rainCount; i++) {
    const rx = (seededRandom(i * 3.7) - 0.5) * 32;
    const ry = seededRandom(i * 7.1) * 11;
    const rz = (seededRandom(i * 11.3) - 0.5) * 14;
    const len = 0.34 + seededRandom(i * 2.3) * 0.22;
    rainSeeds.push([rx, ry, rz, 8.5 + seededRandom(i * 5.9) * 4.5, len]);
    rainPos[i * 6] = rx;
    rainPos[i * 6 + 1] = ry;
    rainPos[i * 6 + 2] = rz;
    rainPos[i * 6 + 3] = rx - 0.035;
    rainPos[i * 6 + 4] = ry + len;
    rainPos[i * 6 + 5] = rz;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  extGroup.add(rainLines);
  world.rainLines = rainLines;
  world.rainSeeds = rainSeeds;

  // =========================================================================
  // 2. MARCUS'S 2ND-FLOOR APARTMENT (OPEN-PLAN INTERIOR)
  // =========================================================================
  const aptGroup = new THREE.Group();
  aptGroup.visible = false;
  scene.add(aptGroup);
  world.aptGroup = aptGroup;

  // Hardwood floor
  const floorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(10.5, 8.5),
    new THREE.MeshStandardMaterial({ color: 0x2a1f18, roughness: 0.62, metalness: 0.05 })
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  aptGroup.add(floorMesh);

  // Walls (North z=-3.2, East x=4.2, South z=+3.4 with window cutout)
  const wallMat = flatMat(0x1f2430, { roughness: 0.85 });
  const northWall = new THREE.Mesh(new THREE.BoxGeometry(10.5, 4.2, 0.2), wallMat);
  northWall.position.set(0, 2.1, -3.2);
  northWall.receiveShadow = true;
  const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.2, 6.8), wallMat);
  eastWall.position.set(4.2, 2.1, 0.1);
  eastWall.receiveShadow = true;
  aptGroup.add(northWall, eastWall);

  // East Wall Entryway: Heavy dark-wood front door + brass deadbolt
  const doorMesh = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 1.05), flatMat(0x271911)));
  doorMesh.position.set(4.08, 1.125, 0.0);
  const brass = flatMat(0xd4a056, { metalness: 0.44, roughness: 0.36 });
  const deadboltMesh = new THREE.Group();
  const lockBody = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.053, 0.044, 12), brass);
  lockBody.rotation.z = Math.PI / 2;
  const lockLever = new THREE.Mesh(new THREE.BoxGeometry(0.023, 0.031, 0.081), brass);
  lockLever.position.x = -0.032;
  deadboltMesh.add(lockBody, lockLever);
  deadboltMesh.position.set(3.98, 1.18, -0.38);
  aptGroup.add(doorMesh, deadboltMesh);
  world.deadboltMesh = deadboltMesh;

  // Narrow wooden entry counter (left of door: x=3.5, z=-1.3) + ceramic tray, mail & keys
  const entryCounter = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.88, 1.1), flatMat(0x3e2a1d)));
  entryCounter.position.set(3.65, 0.44, -1.35);
  const keyTray = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.24), flatMat(0x475569));
  keyTray.position.set(3.62, 0.89, -1.3);
  const mailStack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.14), flatMat(0xe2e8f0));
  mailStack.position.set(3.62, 0.90, -1.65);
  mailStack.rotation.y = 0.15;
  const keysMesh = new THREE.Group();
  const keyMetal = flatMat(0xa0aec1, { metalness: 0.44, roughness: 0.35 });
  const keyRing = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0065, 6, 16), keyMetal);
  keyRing.rotation.x = -Math.PI / 2;
  keysMesh.add(keyRing);
  for (const angle of [-0.31, 0.25]) {
    const key = new THREE.Group();
    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.031, 0.011, 0.031), keyMetal);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.008, 0.068), keyMetal);
    blade.position.z = 0.035;
    key.add(bow, blade);
    key.rotation.y = angle;
    key.position.set(angle * 0.045, 0.004, 0.026);
    keysMesh.add(key);
  }
  keysMesh.position.set(3.62, 0.91, -1.3);
  keysMesh.visible = false;
  aptGroup.add(entryCounter, keyTray, mailStack, keysMesh);
  world.keysMesh = keysMesh;

  // Wooden chair (right of door: x=3.45, z=1.15) with Faded Charcoal Hoodie + Wet Coat
  const chairGroup = new THREE.Group();
  chairGroup.position.set(3.45, 0, 1.15);
  chairGroup.rotation.y = -0.35;
  const chairWood = flatMat(0x4a3222);
  const cSeat = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), chairWood));
  cSeat.position.y = 0.46;
  const cBack = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.56, 0.06), chairWood));
  cBack.position.set(0, 0.76, -0.22);
  for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) {
    const leg = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 0.05), chairWood));
    leg.position.set(lx, 0.23, lz);
    chairGroup.add(leg);
  }
  // Hoodie draped over the chair like an empty garment, with the hood folded forward.
  const hoodieOutline = new THREE.Shape();
  hoodieOutline.moveTo(-0.27, -0.15);
  hoodieOutline.lineTo(-0.24, 0.18);
  hoodieOutline.quadraticCurveTo(-0.17, 0.29, -0.11, 0.25);
  hoodieOutline.quadraticCurveTo(-0.08, 0.40, 0.06, 0.35);
  hoodieOutline.quadraticCurveTo(0.14, 0.33, 0.16, 0.23);
  hoodieOutline.lineTo(0.27, 0.18);
  hoodieOutline.lineTo(0.32, -0.11);
  hoodieOutline.lineTo(0.20, -0.15);
  hoodieOutline.lineTo(0.18, -0.04);
  hoodieOutline.lineTo(0.14, -0.22);
  hoodieOutline.lineTo(-0.14, -0.22);
  hoodieOutline.lineTo(-0.17, -0.05);
  hoodieOutline.lineTo(-0.20, -0.16);
  hoodieOutline.closePath();
  const hoodieFabric = flatMat(0x545a66, { roughness: 0.93 });
  hoodieFabric.side = THREE.DoubleSide;
  const chairHoodie = addShadow(new THREE.Mesh(new THREE.ExtrudeGeometry(hoodieOutline, {
    depth: 0.034, bevelSize: 0.013, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 7,
  }), hoodieFabric));
  chairHoodie.position.set(-0.09, 0.78, -0.29);
  chairHoodie.rotation.y = -0.28;
  const hoodSeam = new THREE.Shape();
  hoodSeam.moveTo(-0.10, 0.24);
  hoodSeam.quadraticCurveTo(-0.035, 0.13, 0.11, 0.24);
  hoodSeam.quadraticCurveTo(0.08, 0.16, 0.01, 0.14);
  hoodSeam.quadraticCurveTo(-0.07, 0.13, -0.10, 0.24);
  const seamFabric = flatMat(0x20232d, { roughness: 0.97 });
  seamFabric.side = THREE.DoubleSide;
  const frayedCollar = new THREE.Mesh(new THREE.ShapeGeometry(hoodSeam), seamFabric);
  frayedCollar.position.z = -0.015;
  chairHoodie.add(frayedCollar);
  const frayThreadMat = flatMat(0x9da1a8, { roughness: 0.9 });
  const fray1 = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.07, 0.012), frayThreadMat);
  fray1.position.set(-0.13, 0.973, -0.317);
  fray1.rotation.z = 0.45;
  const fray2 = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.055, 0.012), frayThreadMat);
  fray2.position.set(-0.10, 0.955, -0.318);
  fray2.rotation.z = 0.25;
  const chairHoodieGroup = new THREE.Group();
  chairHoodieGroup.add(chairHoodie, fray1, fray2);
  chairGroup.add(cSeat, cBack, chairHoodieGroup);
  world.chairHoodie = chairHoodieGroup;

  // Wet commuter coat draped over the hoodie from Scene 23 onward (leaves frayed collar visible!)
  const chairWetCoat = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.16), flatMat(0x1b2436, { roughness: 0.36 })));
  chairWetCoat.position.set(0.15, 0.68, -0.15);
  chairWetCoat.rotation.set(0.12, 0.09, -0.27);
  chairWetCoat.visible = false;
  chairGroup.add(chairWetCoat);
  aptGroup.add(chairGroup);
  world.chairWetCoat = chairWetCoat;

  // Subtle hallway spill light so chair, wet coat & frayed charcoal hoodie read clearly
  const chairLight = new THREE.PointLight(0xfde68a, 1.65, 4.8, 1.5);
  chairLight.position.set(2.45, 1.85, 0.75);
  aptGroup.add(chairLight);
  world.chairLight = chairLight;

  // Center/North Kitchen: Scuffed oak table (x=0, z=0) + Pendant Lamp + Fridge + Sink
  const oakTableTop = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 1.05), flatMat(0x6b472c, { roughness: 0.72 })));
  oakTableTop.position.set(0, 0.78, 0);
  aptGroup.add(oakTableTop);
  for (const [tx, tz] of [[-0.75, -0.42], [0.75, -0.42], [-0.75, 0.42], [0.75, 0.42]]) {
    const tLeg = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.08), flatMat(0x4d321e)));
    tLeg.position.set(tx, 0.39, tz);
    aptGroup.add(tLeg);
  }

  // Frosted Overhead Pendant Lamp
  const lampCord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.0, 6), flatMat(0x0f172a));
  lampCord.position.set(0, 3.25, 0);
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.24, 10, 1, true), flatMat(0xfef3c7, { emissive: 0xfde047, emissiveIntensity: 0.75 }));
  lampShade.material.side = THREE.DoubleSide;
  lampShade.position.set(0, 2.7, 0);
  const kitchenLight = new THREE.PointLight(0xfde047, 5.0, 10.5, 1.4);
  kitchenLight.position.set(0, 2.55, 0);
  kitchenLight.castShadow = false; // keyLight (2048x2048) handles crisp shadows without blocky PointLight texels
  aptGroup.add(lampCord, lampShade, kitchenLight);
  world.kitchenLight = kitchenLight;
  world.lampShadeMat = lampShade.material;

  // Off-white Refrigerator (North wall: x=-1.4, z=-2.55) + magnets + sink counter + microwave clock + table mug
  const fridge = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.15, 0.85), flatMat(0xd6d3c9, { roughness: 0.45 })));
  fridge.position.set(-1.4, 1.075, -2.55);
  const mag1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.02), flatMat(0xef4444));
  mag1.position.set(-1.55, 1.55, -2.11);
  const mag2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.015), flatMat(0xfef08a));
  mag2.position.set(-1.25, 1.42, -2.11);
  const sinkCounter = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.9, 0.75), flatMat(0x334155)));
  sinkCounter.position.set(0.5, 0.45, -2.65);
  const microwave = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.32, 0.38), flatMat(0x1e293b)));
  microwave.position.set(1.15, 1.06, -2.65);
  const clockCanvas = document.createElement('canvas');
  clockCanvas.width = 128;
  clockCanvas.height = 48;
  const clockCtx = clockCanvas.getContext('2d');
  const clockTex = new THREE.CanvasTexture(clockCanvas);
  clockTex.colorSpace = THREE.SRGBColorSpace;
  function updateClockText(txt) {
    if (world._lastClock === txt) return;
    world._lastClock = txt;
    clockCtx.fillStyle = '#090d16';
    clockCtx.fillRect(0, 0, 128, 48);
    clockCtx.fillStyle = '#ef4444';
    clockCtx.font = 'bold 34px monospace';
    clockCtx.textAlign = 'center';
    clockCtx.fillText(txt, 64, 35);
    clockTex.needsUpdate = true;
  }
  updateClockText('11:32');
  const mwClock = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.06), new THREE.MeshBasicMaterial({ map: clockTex }));
  mwClock.position.set(1.31, 1.08, -2.45);
  world.updateClockText = updateClockText;
  const dishRack = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.36), flatMat(0x94a3b8)));
  dishRack.position.set(-0.2, 0.97, -2.65);
  const tableMug = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.10, 10), flatMat(0xe2e8f0)));
  tableMug.position.set(-0.62, 0.87, 0.28);
  // Living room corner armchair & potted plant by the window (gives wide shots lived-in depth)
  const armchair = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 0.82), flatMat(0x283142, { roughness: 0.85 })));
  armchair.position.set(-3.1, 0.36, 1.65);
  armchair.rotation.y = 0.55;
  const plantPot = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.32, 8), flatMat(0x7c4a32)));
  plantPot.position.set(-3.1, 0.16, 2.8);
  const plantLeaves = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.55, 6), flatMat(0x2f4f38)));
  plantLeaves.position.set(-3.1, 0.52, 2.8);
  aptGroup.add(fridge, mag1, mag2, sinkCounter, microwave, mwClock, dishRack, tableMug, armchair, plantPot, plantLeaves);

  // South Wall Living Room Window with Venetian Blinds (z = +3.3)
  const winFrame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 0.16), flatMat(0x1e293b));
  winFrame.position.set(-1.5, 1.75, 3.3);
  const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.5), flatMat(0x0f172a, { emissive: 0x1e3a8a, emissiveIntensity: 0.35 }));
  winGlass.rotation.y = Math.PI;
  winGlass.position.set(-1.5, 1.75, 3.21);
  aptGroup.add(winFrame, winGlass);

  const blindsSlats = [];
  const slatMat = flatMat(0xe2e8f0, { roughness: 0.6 });
  for (let s = 0; s < 10; s++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.06, 0.04), slatMat);
    slat.position.set(-1.5, 1.15 + s * 0.13, 3.16);
    aptGroup.add(slat);
    blindsSlats.push(slat);
  }
  world.blindsSlats = blindsSlats;

  // Sweeping headlight beam across closed Venetian blinds (Scene 92)
  const windowSweepLight = new THREE.SpotLight(0xe0f2fe, 0, 10, Math.PI / 5, 0.45, 1.2);
  windowSweepLight.position.set(-3.2, 2.2, 4.2);
  windowSweepLight.target.position.set(0.0, 1.4, -0.5);
  aptGroup.add(windowSweepLight, windowSweepLight.target);
  world.windowSweepLight = windowSweepLight;

  // Subtle dust motes confined to a tight cone under the kitchen pendant lamp
  const dustCount = 65;
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeeds = [];
  for (let i = 0; i < dustCount; i++) {
    const a = seededRandom(i * 4.1) * Math.PI * 2;
    const r = seededRandom(i * 6.7) * 0.92;
    const dx = Math.cos(a) * r;
    const dy = 0.95 + seededRandom(i * 8.3) * 1.4;
    const dz = Math.sin(a) * r;
    dustSeeds.push([dx, dy, dz]);
    dustPos[i * 3] = dx;
    dustPos[i * 3 + 1] = dy;
    dustPos[i * 3 + 2] = dz;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustPoints = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      map: createDustSpriteTexture(),
      color: 0xfef3c7,
      size: 0.022,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  aptGroup.add(dustPoints);
  world.dustPoints = dustPoints;
  world.dustSeeds = dustSeeds;

  // =========================================================================
  // 3. OAK & FOURTH MARKET (PREMONITION / MEMORY SET)
  // =========================================================================
  const marketGroup = new THREE.Group();
  marketGroup.visible = false;
  scene.add(marketGroup);
  world.marketGroup = marketGroup;

  const mFloor = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), flatMat(0x1e293b, { roughness: 0.4 }));
  mFloor.rotation.x = -Math.PI / 2;
  const mCounter = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.95, 0.85), flatMat(0x334155)));
  mCounter.position.set(0, 0.475, -0.6);
  const posScreen = new THREE.MeshBasicMaterial({ map: createPosScreenTexture(), toneMapped: false });
  const posStand = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.36, 0.06),
    [
      flatMat(0x0f172a), flatMat(0x0f172a), flatMat(0x0f172a), flatMat(0x0f172a),
      posScreen,
      flatMat(0x0f172a),
    ]
  );
  posStand.position.set(0.65, 1.15, -0.55);
  posStand.rotation.x = -0.35;
  world.posScreen = posScreen;
  world.posTextures = { ready: posScreen.map, future: createPosScreenTexture(true) };
  const marketSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 0.66),
    new THREE.MeshBasicMaterial({ map: createSignTexture('OAK & FOURTH MARKET', '#0f172a', '#ef4444') })
  );
  marketSign.position.set(0, 2.25, -1.75);
  const marketLight = new THREE.PointLight(0xe0f2fe, 4.5, 10, 1.3);
  marketLight.position.set(0, 2.6, 0.5);
  // Textured Coffee cup, AA batteries pack, prepaid SIM card on counter
  const coffeeCup = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.048, 0.16, 12), flatMat(0xf8fafc));
  coffeeCup.position.set(-0.65, 1.03, -0.55);
  const coffeeSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.056, 0.075, 12), flatMat(0x78350f));
  coffeeSleeve.position.set(-0.65, 1.02, -0.55);
  const coffeeLid = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.02, 12), flatMat(0x1e293b));
  coffeeLid.position.set(-0.65, 1.12, -0.55);
  const aaPack = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.036, 0.19),
    new THREE.MeshStandardMaterial({ map: createBatteryPackTexture(), roughness: 0.45 })
  );
  aaPack.position.set(-0.25, 0.97, -0.55);
  const simPack = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.022, 0.18),
    new THREE.MeshStandardMaterial({ map: createSimCardTexture(), roughness: 0.45 })
  );
  simPack.position.set(0.12, 0.96, -0.55);
  const marketReceiptStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(0.12, 0.22),
    new THREE.MeshBasicMaterial({ map: createReceiptTexture(), toneMapped: false })
  );
  marketReceiptStrip.position.set(1.05, 1.08, -0.41);
  marketReceiptStrip.rotation.x = -0.2;
  world.marketReceiptStrip = marketReceiptStrip;
  const receiptPrinter = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.26), flatMat(0x1e293b)));
  receiptPrinter.position.set(1.05, 1.03, -0.55);
  const marketShelf = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.0, 0.45), flatMat(0x1f2937)));
  marketShelf.position.set(0, 1.0, -2.35);
  marketGroup.add(mFloor, mCounter, posStand, marketSign, marketLight, coffeeCup, coffeeSleeve, coffeeLid, aaPack, simPack, marketReceiptStrip, receiptPrinter, marketShelf);

  // =========================================================================
  // 4. HERO PROPS (WALLET, LICENSES, RECEIPT, $20 BILL, SMARTPHONE)
  // =========================================================================
  const propsGroup = new THREE.Group();
  scene.add(propsGroup);
  world.propsGroup = propsGroup;

  // Worn Brown Leather Wallet (with visible split spine seam)
  const walletMesh = new THREE.Group();
  const leatherCanvas = document.createElement('canvas');
  leatherCanvas.width = leatherCanvas.height = 128;
  const leather = leatherCanvas.getContext('2d');
  leather.fillStyle = '#714a35';
  leather.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2100; i++) {
    leather.fillStyle = i % 3 === 0 ? '#78503a' : '#67412e';
    leather.fillRect(seededRandom(i * 1.83) * 128, seededRandom(i * 3.73) * 128, 1 + i % 4, 1);
  }
  leather.strokeStyle = '#b18360';
  leather.setLineDash([3, 3]);
  leather.strokeRect(6, 6, 116, 116);
  const leatherTexture = new THREE.CanvasTexture(leatherCanvas);
  leatherTexture.colorSpace = THREE.SRGBColorSpace;
  const leatherMat = new THREE.MeshStandardMaterial({ map: leatherTexture, roughness: 0.72 });
  const splitSeamMat = flatMat(0x1f1209, { roughness: 0.9 });
  const wLeft = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.022, 0.13), leatherMat));
  wLeft.position.set(-0.09, 0, 0);
  const wRight = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.022, 0.13), leatherMat));
  wRight.position.set(0.09, 0, 0);
  const wSpineSplit = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.024, 0.132), splitSeamMat);
  walletMesh.add(wLeft, wRight, wSpineSplit);
  world.walletLeaf = wRight;
  propsGroup.add(walletMesh);
  world.walletMesh = walletMesh;

  // Crumpled Receipt (Scenes 27-64 before Marcus smooths it flat in Scene 65)
  const crumpledReceiptMesh = addShadow(
    new THREE.Mesh(new THREE.DodecahedronGeometry(0.045, 0), flatMat(0xe8e3d5, { roughness: 0.85 }))
  );
  crumpledReceiptMesh.scale.set(1.2, 0.42, 1.45);
  crumpledReceiptMesh.visible = false;
  propsGroup.add(crumpledReceiptMesh);
  world.crumpledReceiptMesh = crumpledReceiptMesh;

  // Daniel Mercer's 11-year-old License (with gold & green hologram textures)
  world.danielTextures = {
    blank: createDanielLicenseTexture(0, { portrait: false, name: false }),
    name: createDanielLicenseTexture(0, { portrait: false }),
    face: createDanielLicenseTexture(0, { hoodie: false, name: false }),
    namedFace: createDanielLicenseTexture(0, { hoodie: false }),
    seal: createDanielLicenseTexture(1, { hoodie: false }),
    full: createDanielLicenseTexture(),
  };
  const danielLicenseMat = new THREE.MeshStandardMaterial({
    map: world.danielTextures.blank,
    roughness: 0.86,
    metalness: 0.02,
  });
  const danielLicenseMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.15), danielLicenseMat);
  danielLicenseMesh.rotation.x = -Math.PI / 2;
  danielLicenseMesh.visible = false;
  propsGroup.add(danielLicenseMesh);
  world.danielLicenseMesh = danielLicenseMesh;

  // Marcus's Real License
  const marcusLicenseMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.15),
    new THREE.MeshStandardMaterial({ map: createMarcusLicenseTexture(), roughness: 0.25, metalness: 0.15 })
  );
  marcusLicenseMesh.rotation.x = -Math.PI / 2;
  marcusLicenseMesh.visible = false;
  propsGroup.add(marcusLicenseMesh);
  world.marcusLicenseMesh = marcusLicenseMesh;

  // Oak & Fourth Market Thermal Receipt
  world.receiptTextures = {
    goods: createReceiptTexture(),
    date: createReceiptTexture({ date: true }),
    time: createReceiptTexture({ date: true, time: true }),
    debit: createReceiptTexture({ date: true, time: true, debit: true }),
    full: createReceiptTexture({ date: true, time: true, debit: true, holder: true }),
  };
  const receiptMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.16, 0.27),
    new THREE.MeshStandardMaterial({ map: world.receiptTextures.goods, roughness: 0.91 })
  );
  receiptMesh.rotation.x = -Math.PI / 2;
  receiptMesh.visible = false;
  propsGroup.add(receiptMesh);
  world.receiptMesh = receiptMesh;

  // Folded $20 Bill
  const twentyMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.14, 0.08),
    new THREE.MeshStandardMaterial({ map: createTwentyDollarTexture(), roughness: 0.78 })
  );
  twentyMesh.rotation.x = -Math.PI / 2;
  twentyMesh.visible = false;
  propsGroup.add(twentyMesh);
  world.twentyMesh = twentyMesh;

  // Matte-Black Smartphone with swappable UI textures
  const phoneTextures = {
    off: createPhoneTexture('off'),
    query: createPhoneTexture('query'),
    search: createPhoneTexture('search'),
    article: createPhoneTexture('article'),
    ringing: createPhoneTexture('ringing'),
    incoming: createPhoneTexture('incoming'),
    ended: createPhoneTexture('ended'),
  };
  const phoneGroup = new THREE.Group();
  const phoneCase = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.016, 0.23), flatMat(0x111827, { roughness: 0.45 })));
  const phoneScreenMat = new THREE.MeshBasicMaterial({ map: phoneTextures.off });
  const phoneScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.108, 0.208), phoneScreenMat);
  phoneScreen.rotation.x = -Math.PI / 2;
  phoneScreen.position.y = 0.009;
  phoneGroup.add(phoneCase, phoneScreen);
  phoneGroup.visible = false;
  propsGroup.add(phoneGroup);
  world.phoneGroup = phoneGroup;
  world.phoneScreenMat = phoneScreenMat;
  world.phoneTextures = phoneTextures;

  // Hand-held wallet slot on Marcus's right hand
  if (marcus) {
    const handWallet = walletMesh.clone();
    handWallet.scale.set(0.9, 0.9, 0.9);
    handWallet.position.set(0.0, 0.01, 0.04);
    handWallet.rotation.set(0.45, 0.15, 0.2);
    handWallet.visible = false;
    marcus.armR.handPropSlot.add(handWallet);
    world.handWallet = handWallet;
  }

  return world;
}
