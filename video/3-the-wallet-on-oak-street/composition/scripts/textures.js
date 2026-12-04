import * as THREE from 'three';

/**
 * Procedural CanvasTextures for Video 3 ("The Wallet on Oak Street")
 * Hero Props: Daniel Mercer's 11-year-old License, Marcus's Real License,
 * Oak & Fourth Market Thermal Receipt, Smartphone UI screens, $20 Bill, and Street Signs.
 */

export function createContactShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
  grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.35)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMouthTextureSet() {
  function makeMouth(mode) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 64);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (mode === 'open') {
      ctx.fillStyle = '#3b1014';
      ctx.beginPath();
      ctx.ellipse(64, 34, 22, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d1d5db';
      ctx.fillRect(48, 23, 32, 5);
    } else if (mode === 'round') {
      ctx.fillStyle = '#3b1014';
      ctx.beginPath();
      ctx.ellipse(64, 34, 12, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (mode === 'parted') {
      ctx.fillStyle = '#2d0c10';
      ctx.beginPath();
      ctx.ellipse(64, 35, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (mode === 'frown') {
      ctx.strokeStyle = '#3b1818';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(42, 38);
      ctx.quadraticCurveTo(64, 28, 86, 38);
      ctx.stroke();
    } else if (mode === 'tense') {
      ctx.strokeStyle = '#3b1818';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(40, 34);
      ctx.lineTo(88, 34);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#3b1818';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(42, 35);
      ctx.quadraticCurveTo(64, 36, 86, 34);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  return {
    smile: makeMouth('smile'),
    open: makeMouth('open'),
    round: makeMouth('round'),
    parted: makeMouth('parted'),
    frown: makeMouth('frown'),
    tense: makeMouth('tense'),
  };
}

function drawMarcusPortrait(ctx, x, y, w, h, hoodieMode = true) {
  // Neutral DMV grey-blue backdrop
  ctx.fillStyle = hoodieMode ? '#c8c4b4' : '#cbd5e1';
  ctx.fillRect(x, y, w, h);

  // Shoulders / garment
  ctx.fillStyle = hoodieMode ? '#3b3f46' : '#1e3a5f'; // Faded charcoal hoodie vs collared work shirt
  ctx.fillRect(x + w * 0.1, y + h * 0.72, w * 0.8, h * 0.28);

  if (hoodieMode) {
    // Frayed charcoal hoodie collar + loose threads on left side
    ctx.strokeStyle = '#25282e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x + w * 0.5, y + h * 0.72, w * 0.22, 0.1, Math.PI - 0.1);
    ctx.stroke();
    // Frayed threads on left neckline
    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.30, y + h * 0.75);
    ctx.lineTo(x + w * 0.25, y + h * 0.83);
    ctx.moveTo(x + w * 0.33, y + h * 0.78);
    ctx.lineTo(x + w * 0.29, y + h * 0.86);
    ctx.stroke();
  } else {
    // White undershirt V + collar
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.36, y + h * 0.72);
    ctx.lineTo(x + w * 0.5, y + h * 0.88);
    ctx.lineTo(x + w * 0.64, y + h * 0.72);
    ctx.closePath();
    ctx.fill();
  }

  // Neck
  ctx.fillStyle = '#d4a688';
  ctx.fillRect(x + w * 0.4, y + h * 0.60, w * 0.2, h * 0.15);

  // Face
  ctx.fillStyle = '#dfB395';
  ctx.beginPath();
  ctx.roundRect(x + w * 0.28, y + h * 0.24, w * 0.44, h * 0.42, 16);
  ctx.fill();

  // Dark brown hair
  ctx.fillStyle = '#241710';
  ctx.fillRect(x + w * 0.26, y + h * 0.14, w * 0.48, h * 0.16);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.28, y + h * 0.25);
  ctx.lineTo(x + w * 0.42, y + h * 0.33);
  ctx.lineTo(x + w * 0.54, y + h * 0.24);
  ctx.fill();

  // Tired dark eyes + hollows
  ctx.fillStyle = 'rgba(40, 28, 30, 0.28)';
  ctx.fillRect(x + w * 0.34, y + h * 0.44, w * 0.11, 5);
  ctx.fillRect(x + w * 0.55, y + h * 0.44, w * 0.11, 5);

  ctx.fillStyle = '#18181b';
  ctx.fillRect(x + w * 0.36, y + h * 0.39, 9, 8);
  ctx.fillRect(x + w * 0.56, y + h * 0.39, 9, 8);

  // Brows
  ctx.fillStyle = '#241710';
  ctx.fillRect(x + w * 0.33, y + h * 0.34, 16, 4);
  ctx.fillRect(x + w * 0.54, y + h * 0.34, 16, 4);

  // Thin pale diagonal scar above left eyebrow
  ctx.strokeStyle = '#fae8dc';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.31, y + h * 0.28);
  ctx.lineTo(x + w * 0.41, y + h * 0.34);
  ctx.stroke();

  // Nose & Mouth
  ctx.fillStyle = '#c49374';
  ctx.fillRect(x + w * 0.48, y + h * 0.43, 5, 14);
  ctx.fillStyle = '#7c433e';
  ctx.fillRect(x + w * 0.42, y + h * 0.58, 22, 4);
}

/**
 * 11-year-old yellowed driver's license for DANIEL MERCER with Marcus's face in charcoal hoodie,
 * curling bottom-right laminate corner, and retired gold-to-green DMV hologram.
 */
export function createDanielLicenseTexture(hologramShift = 0, { portrait = true, hoodie = true, name = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  // Yellowed aged plastic background
  const grad = ctx.createLinearGradient(0, 0, 512, 320);
  grad.addColorStop(0, '#e8dfb8');
  grad.addColorStop(0.65, '#d8cc9c');
  grad.addColorStop(1, '#c4b57d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 320);

  // Vintage header bar
  ctx.fillStyle = '#293548';
  ctx.fillRect(0, 0, 512, 48);
  ctx.fillStyle = '#e6d8a2';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('STATE DRIVER LICENSE  •  CLASS D', 18, 31);

  // Portrait (Marcus in faded charcoal hoodie)
  if (portrait) {
    drawMarcusPortrait(ctx, 20, 64, 152, 194, hoodie);
    // Keep the collar obscured until Marcus recognizes it.
    if (!hoodie) {
      ctx.fillStyle = '#313843';
      ctx.fillRect(20, 213, 152, 45);
    }
  } else {
    ctx.fillStyle = '#827e70';
    ctx.fillRect(20, 64, 152, 194);
  }

  // Name & details
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 27px monospace';
  if (name) ctx.fillText('DANIEL MERCER', 190, 92);

  ctx.fillStyle = '#475569';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('DL NO: D491-2084-1109', 190, 122);
  ctx.fillText('DOB: 04/18/1989   AGE: 26', 190, 146);
  ctx.fillText('ISSUED: 11 YRS AGO', 190, 174);
  ctx.fillText('ADDR: 418 OAK ST APT 2B', 190, 200);
  ctx.fillText('HGT: 5-11  EYES: BRN', 190, 226);

  // Signature line
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(190, 266);
  ctx.bezierCurveTo(215, 248, 240, 276, 275, 256);
  ctx.bezierCurveTo(295, 248, 315, 268, 345, 260);
  ctx.stroke();

  // Retired gold-to-green DMV hologram in top-right corner
  const holoX = 438;
  const holoY = 92;
  const shift = Math.max(0, Math.min(1, hologramShift));
  const holoGrad = ctx.createRadialGradient(holoX, holoY, 4, holoX, holoY, 44);
  if (shift < 0.5) {
    holoGrad.addColorStop(0, 'rgba(250, 204, 21, 0.95)');
    holoGrad.addColorStop(0.55, 'rgba(217, 119, 6, 0.72)');
    holoGrad.addColorStop(1, 'rgba(180, 83, 9, 0.18)');
  } else {
    holoGrad.addColorStop(0, 'rgba(52, 211, 153, 0.96)');
    holoGrad.addColorStop(0.55, 'rgba(5, 150, 105, 0.78)');
    holoGrad.addColorStop(1, 'rgba(6, 95, 70, 0.22)');
  }
  ctx.fillStyle = holoGrad;
  ctx.beginPath();
  ctx.arc(holoX, holoY, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = shift < 0.5 ? '#d97706' : '#059669';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(holoX, holoY, 26, 0, Math.PI * 2);
  ctx.strokeStyle = shift < 0.5 ? 'rgba(254, 240, 138, 0.85)' : 'rgba(167, 243, 208, 0.88)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = shift < 0.5 ? '#451a03' : '#022c22';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('DMV', holoX - 12, holoY + 4);

  // Micro-scratches & age wear
  ctx.strokeStyle = 'rgba(120, 100, 60, 0.22)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 18; i++) {
    const sx = (i * 73) % 480;
    const sy = (i * 47) % 300;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 24, sy + (i % 2 === 0 ? 6 : -5));
    ctx.stroke();
  }

  // Curling bottom-right laminate corner
  ctx.fillStyle = '#9ca3af';
  ctx.beginPath();
  ctx.moveTo(458, 320);
  ctx.lineTo(512, 266);
  ctx.lineTo(512, 320);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f3e9c6';
  ctx.beginPath();
  ctx.moveTo(458, 320);
  ctx.lineTo(474, 278);
  ctx.lineTo(512, 266);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Marcus's real modern blue-silver state driver's license (Scene 49 & 100).
 */
export function createMarcusLicenseTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 512, 320);
  grad.addColorStop(0, '#dbeafe');
  grad.addColorStop(0.5, '#e2e8f0');
  grad.addColorStop(1, '#bfdbfe');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 320);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 48);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('STATE DRIVER LICENSE  •  REAL ID', 18, 31);

  drawMarcusPortrait(ctx, 20, 64, 152, 194, false);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('MARCUS VANCE', 190, 92);

  ctx.fillStyle = '#334155';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('DL NO: M882-4190-7731', 190, 122);
  ctx.fillText('DOB: 09/12/2000   AGE: 26', 190, 146);
  ctx.fillText('ISSUED: CURRENT', 190, 174);
  ctx.fillText('ADDR: 418 OAK ST APT 2B', 190, 200);
  ctx.fillText('HGT: 5-11  EYES: BRN', 190, 226);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Crisp white thermal receipt from Oak & Fourth Market.
 */
export function createReceiptTexture({ date = false, time = false, debit = false, holder = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');

  // Warm off-white thermal paper (prevents bloom blowout under overhead tungsten)
  ctx.fillStyle = '#e8e3d5';
  ctx.fillRect(0, 0, 384, 640);

  // Subtle thermal paper serrated top edge
  ctx.fillStyle = '#c5bfb0';
  for (let x = 0; x < 384; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 8, 8);
    ctx.lineTo(x + 16, 0);
    ctx.fill();
  }

  ctx.fillStyle = '#090d16';
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('OAK & FOURTH MARKET', 192, 54);
  ctx.font = 'bold 14px monospace';
  ctx.fillText('402 OAK ST.  •  OPEN 24 HRS', 192, 80);

  ctx.fillStyle = '#161b24';
  ctx.font = 'bold 22px monospace';
  if (date) ctx.fillText(time ? 'NEXT TUESDAY · 11:20 PM' : 'NEXT TUESDAY', 192, 122);

  ctx.strokeStyle = '#475569';
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(24, 148);
  ctx.lineTo(360, 148);
  ctx.stroke();

  ctx.fillStyle = '#090d16';
  ctx.font = 'bold 19px monospace';
  const items = [
    ['1x BLACK COFFEE (MED)', '$2.50', 192],
    ['1x AA BATTERIES (4PK)', '$6.99', 234],
    ['1x PREPAID SIM CARD', '$15.00', 276],
  ];
  for (const [label, price, y] of items) {
    ctx.textAlign = 'left';
    ctx.fillText(label, 24, y);
    ctx.textAlign = 'right';
    ctx.fillText(price, 360, y);
  }

  ctx.beginPath();
  ctx.moveTo(24, 310);
  ctx.lineTo(360, 310);
  ctx.stroke();

  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('TOTAL:', 24, 354);
  ctx.textAlign = 'right';
  ctx.fillText('$24.49', 360, 354);

  ctx.beginPath();
  ctx.moveTo(24, 384);
  ctx.lineTo(360, 384);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = 'bold 22px monospace';
  if (debit) ctx.fillText('DEBIT CARD: ••••4912', 24, 432);
  if (holder) ctx.fillText('CARDHOLDER: MERCER, D.', 24, 467);

  ctx.setLineDash([]);
  // Barcode
  ctx.fillStyle = '#090d16';
  for (let i = 0; i < 44; i++) {
    const bw = (i % 3 === 0 ? 4 : i % 2 === 0 ? 2 : 5);
    ctx.fillRect(62 + i * 6, 515, bw, 68);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Smartphone UI textures: 'search', 'article', 'incoming', 'ended', 'off'.
 */
export function createPhoneTexture(mode) {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 680;
  const ctx = canvas.getContext('2d');

  if (mode === 'off') {
    ctx.fillStyle = '#07090f';
    ctx.fillRect(0, 0, 360, 680);
  } else if (mode === 'query' || mode === 'search') {
    ctx.fillStyle = '#e5ebf2';
    ctx.fillRect(0, 0, 360, 680);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 360, 44);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('11:35 PM', 18, 28);
    // Search bar
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.roundRect(20, 74, 320, 52, 26);
    ctx.fill();
    ctx.fillStyle = '#090d16';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Daniel Mercer', 44, 107);
    if (mode === 'search') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(20, 156, 320, 192);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.strokeRect(20, 156, 320, 192);
      ctx.fillStyle = '#1e40af';
      ctx.font = 'bold 29px sans-serif';
      ctx.fillText('Daniel Mercer, 26', 34, 205);
      ctx.fillText('reported missing', 34, 242);
      ctx.fillStyle = '#334155';
      ctx.font = 'bold 19px monospace';
      ctx.fillText('ARCHIVE · 10 YEARS AGO', 34, 288);
    }
  } else if (mode === 'article') {
    ctx.fillStyle = '#e5ebf2';
    ctx.fillRect(0, 0, 360, 680);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 360, 72);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 18px serif';
    ctx.fillText('OAK CITY CHRONICLE • ARCHIVE', 20, 44);

    ctx.fillStyle = '#090d16';
    ctx.font = 'bold 29px sans-serif';
    ctx.fillText('Daniel Mercer, 26', 20, 106);
    ctx.fillText('reported missing', 20, 138);
    ctx.fillStyle = '#b91c1c';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('CASE STATUS: OPEN / COLD (10 YRS)', 20, 160);

    // Grainy archival photo of REAL Daniel Mercer (dirty-blonde, broad nose, light eyes, grey crewneck)
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(20, 178, 320, 210);
    ctx.fillStyle = '#cbd5e1'; // grey crewneck
    ctx.fillRect(95, 320, 170, 68);
    ctx.fillStyle = '#e5c1a1'; // face
    ctx.fillRect(130, 224, 100, 104);
    ctx.fillStyle = '#b5945b'; // messy dirty-blonde hair
    ctx.fillRect(122, 198, 116, 36);
    ctx.fillStyle = '#93c5fd'; // light grey-blue eyes
    ctx.fillRect(148, 260, 14, 10);
    ctx.fillRect(198, 260, 14, 10);
    ctx.fillStyle = '#c49876'; // broad nose
    ctx.fillRect(172, 268, 16, 22);
    ctx.fillStyle = '#7f5547';
    ctx.fillRect(162, 302, 36, 6);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('Last seen at 11:24 PM walking alone', 20, 422);
    ctx.fillText('near the Fourth Street laundromat', 20, 446);
    ctx.fillText('on Oak Street before a localized', 20, 470);
    ctx.fillText('power brownout hit the block.', 20, 494);
    ctx.fillText('No witnesses. No security footage.', 20, 534);
    ctx.fillText('No body.', 20, 558);
  } else if (mode === 'incoming' || mode === 'ringing') {
    const g = ctx.createLinearGradient(0, 0, 0, 680);
    g.addColorStop(0, '#0f172a');
    g.addColorStop(1, '#020617');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 360, 680);

    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'center';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('INCOMING CALL', 180, 76);

    // Empty grey silhouette avatar
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(180, 166, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(180, 152, 20, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(mode === 'incoming' ? 'Daniel Mercer' : 'Incoming call', 180, 272);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '16px monospace';
    if (mode === 'incoming') ctx.fillText('NUMBER UNAVAILABLE', 180, 308);

    // Decline / Accept buttons placed cleanly above lower caption zone
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(96, 475, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(264, 475, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('DECLINE', 96, 532);
    ctx.fillText('ACCEPT', 264, 532);
  } else if (mode === 'ended') {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 360, 680);
    ctx.fillStyle = '#fca5a5';
    ctx.textAlign = 'center';
    ctx.font = 'bold 46px monospace';
    ctx.fillText('CALL ENDED', 180, 152);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '34px monospace';
    ctx.fillText('01:02', 180, 220);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTwentyDollarTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 140;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#a3b899';
  ctx.fillRect(0, 0, 256, 140);
  ctx.strokeStyle = '#3f573a';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 236, 120);
  ctx.fillStyle = '#2f452b';
  ctx.font = 'bold 42px serif';
  ctx.fillText('$20', 24, 58);
  ctx.fillText('$20', 166, 114);
  ctx.beginPath();
  ctx.arc(128, 70, 32, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSignTexture(text, bg = '#0f172a', fg = '#38bdf8') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(text, 256, 76);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBatteryPackTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 320);
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 256, 92);
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('VOLT-MAX', 128, 46);
  ctx.font = 'bold 20px monospace';
  ctx.fillText('AA BATTERIES • 4PK', 128, 76);
  // 4 battery cells
  for (let i = 0; i < 4; i++) {
    const bx = 26 + i * 54;
    ctx.fillStyle = '#b45309';
    ctx.fillRect(bx, 122, 40, 52);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx, 174, 40, 112);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('AA', bx + 20, 236);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSimCardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0c4a6e';
  ctx.fillRect(0, 0, 256, 320);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 0, 256, 86);
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('PREPAID SIM', 128, 42);
  ctx.font = 'bold 16px monospace';
  ctx.fillText('NO CONTRACT • $15.00', 128, 70);
  // Gold SIM chip
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.roundRect(78, 130, 100, 130, 10);
  ctx.fill();
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 3;
  ctx.strokeRect(94, 152, 68, 86);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPosScreenTexture(future = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 288;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 384, 288);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 0, 384, 48);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(future ? 'OAK & FOURTH POS · 11:20 PM' : 'OAK & FOURTH POS', 16, 30);
  if (!future) {
    ctx.font = 'bold 25px monospace';
    ctx.fillText('REGISTER READY', 20, 141);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }
  ctx.fillStyle = '#94a3b8';
  ctx.font = '16px monospace';
  ctx.fillText('1x BLACK COFFEE        $2.50', 20, 88);
  ctx.fillText('1x AA BATTERIES 4PK    $6.99', 20, 118);
  ctx.fillText('1x PREPAID SIM CARD   $15.00', 20, 148);
  ctx.fillStyle = '#22c55e';
  ctx.font = 'bold 34px monospace';
  ctx.fillText('TOTAL: $24.49', 20, 212);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('APPROVED • DEBIT ****4912', 20, 254);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDustSpriteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
  g.addColorStop(0.45, 'rgba(254, 240, 138, 0.35)');
  g.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
