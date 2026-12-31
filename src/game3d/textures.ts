import * as THREE from 'three';

function applyTextureDefaults(tex: THREE.CanvasTexture, maxAniso: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createMarbleFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0e0e12';
  ctx.fillRect(0, 0, size, size);

  // Checker obsidian & deep charcoal slate tiles
  const tiles = 4;
  const step = size / tiles;
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const dark = (x + y) % 2 === 0;
      ctx.fillStyle = dark ? '#0d0d11' : '#16161b';
      ctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);

      // Subtle gold grout accent
      ctx.strokeStyle = 'rgba(182, 146, 68, 0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x * step + 1, y * step + 1, step - 2, step - 2);
    }
  }

  // Organic pale marble veins
  ctx.save();
  for (let i = 0; i < 26; i++) {
    ctx.beginPath();
    let vx = Math.random() * size;
    let vy = Math.random() * size;
    ctx.moveTo(vx, vy);
    for (let s = 0; s < 6; s++) {
      vx += (Math.random() - 0.5) * 140;
      vy += Math.random() * 90;
      ctx.lineTo(vx, vy);
    }
    ctx.strokeStyle = i % 4 === 0 ? 'rgba(201, 162, 77, 0.08)' : 'rgba(240, 236, 224, 0.055)';
    ctx.lineWidth = 0.8 + Math.random() * 1.4;
    ctx.stroke();
  }
  ctx.restore();

  return applyTextureDefaults(new THREE.CanvasTexture(canvas), maxAniso, 6, 6);
}

export function createMahoganyTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#2a110e');
  grad.addColorStop(0.5, '#3b1913');
  grad.addColorStop(1, '#230d0a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Fine mahogany grain lines
  for (let y = 0; y < h; y += 2) {
    const alpha = 0.03 + Math.random() * 0.06;
    ctx.strokeStyle = y % 6 === 0 ? `rgba(18, 6, 4, ${alpha * 1.8})` : `rgba(125, 58, 36, ${alpha})`;
    ctx.lineWidth = 1 + Math.random() * 1.2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= w; x += 64) {
      const wave = Math.sin(x * 0.015 + y * 0.04) * 3;
      ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }

  return applyTextureDefaults(new THREE.CanvasTexture(canvas), maxAniso, 2, 2);
}

export function createRugTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3c1012';
  ctx.fillRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;

  // Concentric antique gold borders
  const rings = [245, 224, 212, 165, 118, 64];
  rings.forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = idx % 2 === 0 ? '#c9a24d' : 'rgba(20, 8, 9, 0.85)';
    ctx.lineWidth = idx === 1 ? 10 : idx === 3 ? 6 : 3;
    ctx.stroke();
  });

  // Ornate radial motif
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 68, cy + Math.sin(a) * 68);
    ctx.lineTo(cx + Math.cos(a) * 160, cy + Math.sin(a) * 160);
    ctx.strokeStyle = 'rgba(201, 162, 77, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Subtle fabric weave noise
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,215,170,0.04)';
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  return applyTextureDefaults(new THREE.CanvasTexture(canvas), maxAniso, 1, 1);
}

export function createStainedGlassTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#365a8a');
  grad.addColorStop(0.55, '#1d3252');
  grad.addColorStop(1, '#0c1322');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle diamond leaded panes
  ctx.strokeStyle = '#09090d';
  ctx.lineWidth = 4;
  for (let y = -h; y < h * 2; y += 44) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y + w);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w, y);
    ctx.lineTo(0, y + w);
    ctx.stroke();
  }

  // Top rose medallion
  ctx.beginPath();
  ctx.arc(w / 2, 92, 52, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(218, 185, 110, 0.35)';
  ctx.fill();
  ctx.strokeStyle = '#0b0b0f';
  ctx.lineWidth = 7;
  ctx.stroke();

  // Outer arch border
  ctx.strokeStyle = '#121218';
  ctx.lineWidth = 14;
  ctx.strokeRect(0, 0, w, h);

  return applyTextureDefaults(new THREE.CanvasTexture(canvas), maxAniso, 1, 1);
}

export function createNameplateTexture(
  name: string,
  seatNum: number,
  alive: boolean,
  isSpeaking: boolean,
  maxAniso: number,
): THREE.CanvasTexture {
  const w = 256;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = alive ? (isSpeaking ? '#2f2410' : '#121216') : '#180d0e';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = alive ? (isSpeaking ? '#e8c97a' : '#9c7d38') : '#632929';
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 3, w - 6, h - 6);

  ctx.fillStyle = alive ? '#c9a24d' : '#9e5353';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(seatNum).padStart(2, '0'), 14, h / 2);

  ctx.fillStyle = alive ? '#f4f0e7' : '#8f8484';
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  const shortName = name.length > 14 ? `${name.slice(0, 13)}…` : name;
  ctx.fillText(shortName, 52, h / 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}
