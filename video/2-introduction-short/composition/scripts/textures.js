import * as THREE from 'three';

/**
 * Procedural CanvasTextures for monitors, ID card, and glass handprints.
 */
export function createScreenTexture(mode) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  if (mode === 'error') {
    ctx.fillStyle = '#1f0709';
    ctx.fillRect(0, 0, 512, 320);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, 512, 46);
    ctx.fillStyle = '#fef2f2';
    ctx.font = 'bold 24px monospace';
    ctx.fillText('✖ BUILD FAILED — 14 ERRORS', 18, 31);
    ctx.fillStyle = '#fca5a5';
    ctx.font = '16px monospace';
    const lines = [
      'TypeError: Cannot read knees of undefined',
      '  at walkCycle (dave-rig.js:219:14)',
      '  at updateSceneAtTime (choreography.js:317)',
      'ERR_WHY_NO_WORK: expected 0, got NaN',
      'Warning: sleep_hours < 8 (critical)',
    ];
    lines.forEach((ln, i) => ctx.fillText(ln, 20, 86 + i * 34));
  } else if (mode === 'pass') {
    ctx.fillStyle = '#052e16';
    ctx.fillRect(0, 0, 512, 320);
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(0, 0, 512, 54);
    ctx.fillStyle = '#f0fdf4';
    ctx.font = 'bold 26px monospace';
    ctx.fillText('✓ BUILD PASSED (0.42s)', 18, 36);
    ctx.fillStyle = '#86efac';
    ctx.font = 'bold 34px monospace';
    ctx.fillText('IT WORKS?!', 140, 165);
    ctx.font = '18px monospace';
    ctx.fillStyle = '#bbf7d0';
    ctx.fillText('0 errors • 0 warnings • Ship it!', 84, 215);
  } else {
    ctx.fillStyle = '#082f49';
    ctx.fillRect(0, 0, 512, 320);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(0, 0, 512, 36);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('unwritten-stories / dave-rig.js', 16, 24);
    ctx.font = '16px monospace';
    const codeLines = [
      ['#38bdf8', 'export function updateDave(t) {'],
      ['#bae6fd', '  const knees = solveIK(pelvis, foot);'],
      ['#7dd3fc', '  if (!knees) throw "WHY_NO_WORK";'],
      ['#bae6fd', '  applyPose(dave, lerpPose(a, b, u));'],
      ['#38bdf8', '}'],
      ['#94a3b8', '// TODO: figure out why this works'],
    ];
    codeLines.forEach(([col, txt], i) => {
      ctx.fillStyle = col;
      ctx.fillText(txt, 20, 76 + i * 34);
    });
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createIdCardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  // Card background
  const grad = ctx.createLinearGradient(0, 0, 512, 320);
  grad.addColorStop(0, '#0c4a6e');
  grad.addColorStop(1, '#0284c7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 320);

  // Header strip
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 54);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('STATE IDENTIFICATION • UNWRITTEN', 20, 35);

  // Mugshot box
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(24, 74, 150, 190);
  // Stylized Dave mugshot
  ctx.fillStyle = '#2563eb'; // hoodie
  ctx.fillRect(38, 206, 122, 58);
  ctx.fillStyle = '#f4c29f'; // face
  ctx.fillRect(58, 114, 82, 92);
  ctx.fillStyle = '#2b1d14'; // hair
  ctx.fillRect(54, 92, 90, 32);
  ctx.fillRect(88, 78, 36, 22);
  ctx.fillStyle = '#111827'; // glasses
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 4;
  ctx.strokeRect(64, 140, 28, 20);
  ctx.strokeRect(104, 140, 28, 20);
  ctx.fillRect(92, 147, 12, 4);
  ctx.fillStyle = '#0f172a'; // eyes
  ctx.fillRect(74, 147, 8, 8);
  ctx.fillRect(114, 147, 8, 8);
  ctx.fillStyle = '#7f1d1d'; // mouth
  ctx.fillRect(86, 178, 26, 7);

  // Text details
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px monospace';
  ctx.fillText('NAME: DAVE', 196, 118);

  ctx.fillStyle = '#bae6fd';
  ctx.font = '20px monospace';
  ctx.fillText('STATUS: UNKNOWN', 196, 158);
  ctx.fillText('EYES: TIRED   HAIR: OK', 196, 188);

  // Red MISSING stamp
  ctx.save();
  ctx.translate(340, 250);
  ctx.rotate(-0.08);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(-132, -26, 264, 48);
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 3;
  ctx.strokeRect(-132, -26, 264, 48);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('MISSING: 10 YEARS', 0, 9);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.58)');
  grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.24)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export function createCalloutTexture(label, accent = '#22d3ee') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.fillRect(4, 4, 504, 120);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 120);
  ctx.fillStyle = accent;
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, 256, 76);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural multi-shape mouth textures: smile, open, round, shock, worried, smug.
 */
export function createMouthTextureSet() {
  const shapes = {};
  for (const mode of ['smile', 'open', 'round', 'shock', 'worried', 'smug']) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 128, 64);

    if (mode === 'smile') {
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(64, 22, 34, 0.25, Math.PI - 0.25);
      ctx.stroke();
    } else if (mode === 'open') {
      ctx.fillStyle = '#450a0a';
      ctx.beginPath();
      ctx.ellipse(64, 32, 36, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(36, 14, 56, 10);
      ctx.fillStyle = '#f87171';
      ctx.beginPath();
      ctx.ellipse(64, 46, 20, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (mode === 'round') {
      ctx.fillStyle = '#450a0a';
      ctx.beginPath();
      ctx.ellipse(64, 32, 20, 22, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (mode === 'shock') {
      ctx.fillStyle = '#450a0a';
      ctx.beginPath();
      ctx.ellipse(64, 32, 26, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 4;
      ctx.stroke();
    } else if (mode === 'worried') {
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(28, 42);
      ctx.quadraticCurveTo(64, 22, 100, 42);
      ctx.stroke();
    } else {
      // smug
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(32, 36);
      ctx.quadraticCurveTo(74, 40, 102, 22);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    shapes[mode] = tex;
  }
  return shapes;
}
