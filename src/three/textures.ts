import * as THREE from 'three';

export interface ProceduralTextures {
  stoneAlbedo: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  grassAlbedo: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  particleSprite: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const anisotropy = Math.max(1, Math.min(maxAnisotropy, 8));

  // 1. Stone Paver Albedo + Radial Bump Map
  const stoneSize = 512;
  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = stoneSize;
  stoneCanvas.height = stoneSize;
  const sCtx = stoneCanvas.getContext('2d')!;

  sCtx.fillStyle = '#dde5e9';
  sCtx.fillRect(0, 0, stoneSize, stoneSize);

  // Subtle mineral speckles
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * stoneSize;
    const y = Math.random() * stoneSize;
    const r = 0.6 + Math.random() * 1.8;
    const shade = 200 + Math.floor(Math.random() * 44);
    sCtx.fillStyle = `rgba(${shade}, ${shade + 4}, ${shade + 6}, 0.28)`;
    sCtx.beginPath();
    sCtx.arc(x, y, r, 0, Math.PI * 2);
    sCtx.fill();
  }

  // Concentric & radial paver seams
  const cx = stoneSize / 2;
  const cy = stoneSize / 2;
  sCtx.strokeStyle = 'rgba(100, 116, 139, 0.24)';
  sCtx.lineWidth = 2;
  for (const radius of [72, 136, 200, 246]) {
    sCtx.beginPath();
    sCtx.arc(cx, cy, radius, 0, Math.PI * 2);
    sCtx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    sCtx.beginPath();
    sCtx.moveTo(cx + Math.cos(angle) * 72, cy + Math.sin(angle) * 72);
    sCtx.lineTo(cx + Math.cos(angle) * 250, cy + Math.sin(angle) * 250);
    sCtx.stroke();
  }

  const stoneAlbedo = new THREE.CanvasTexture(stoneCanvas);
  stoneAlbedo.colorSpace = THREE.SRGBColorSpace;
  stoneAlbedo.anisotropy = anisotropy;

  // Linear stone bump map
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = stoneSize;
  bumpCanvas.height = stoneSize;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#d4d4d4';
  bCtx.fillRect(0, 0, stoneSize, stoneSize);
  for (let i = 0; i < 3500; i++) {
    const x = Math.random() * stoneSize;
    const y = Math.random() * stoneSize;
    const v = 170 + Math.floor(Math.random() * 75);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(x, y, 2, 2);
  }
  bCtx.strokeStyle = '#555555';
  bCtx.lineWidth = 3;
  for (const radius of [72, 136, 200, 246]) {
    bCtx.beginPath();
    bCtx.arc(cx, cy, radius, 0, Math.PI * 2);
    bCtx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    bCtx.beginPath();
    bCtx.moveTo(cx + Math.cos(angle) * 72, cy + Math.sin(angle) * 72);
    bCtx.lineTo(cx + Math.cos(angle) * 250, cy + Math.sin(angle) * 250);
    bCtx.stroke();
  }
  const stoneBump = new THREE.CanvasTexture(bumpCanvas);
  stoneBump.anisotropy = anisotropy;

  // 2. Organic Park Terrain Albedo
  const grassSize = 256;
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = grassSize;
  grassCanvas.height = grassSize;
  const gCtx = grassCanvas.getContext('2d')!;
  gCtx.fillStyle = '#dce8df';
  gCtx.fillRect(0, 0, grassSize, grassSize);
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * grassSize;
    const y = Math.random() * grassSize;
    const w = 1 + Math.random() * 2.5;
    const h = 2 + Math.random() * 4;
    const shade = Math.random() > 0.5 ? 'rgba(130, 175, 148, 0.28)' : 'rgba(240, 248, 242, 0.24)';
    gCtx.fillStyle = shade;
    gCtx.fillRect(x, y, w, h);
  }
  const grassAlbedo = new THREE.CanvasTexture(grassCanvas);
  grassAlbedo.colorSpace = THREE.SRGBColorSpace;
  grassAlbedo.wrapS = THREE.RepeatWrapping;
  grassAlbedo.wrapT = THREE.RepeatWrapping;
  grassAlbedo.repeat.set(10, 10);
  grassAlbedo.anisotropy = anisotropy;

  // 3. Fabric Weave Bump Map
  const fabSize = 128;
  const fabCanvas = document.createElement('canvas');
  fabCanvas.width = fabSize;
  fabCanvas.height = fabSize;
  const fCtx = fabCanvas.getContext('2d')!;
  fCtx.fillStyle = '#808080';
  fCtx.fillRect(0, 0, fabSize, fabSize);
  for (let y = 0; y < fabSize; y += 4) {
    for (let x = 0; x < fabSize; x += 4) {
      const lum = (x + y) % 8 === 0 ? 156 : 108;
      fCtx.fillStyle = `rgb(${lum},${lum},${lum})`;
      fCtx.fillRect(x, y, 2, 2);
    }
  }
  const fabricBump = new THREE.CanvasTexture(fabCanvas);
  fabricBump.wrapS = THREE.RepeatWrapping;
  fabricBump.wrapT = THREE.RepeatWrapping;
  fabricBump.repeat.set(6, 6);

  // 4. Soft Radial Contact Shadow Texture
  const shSize = 128;
  const shCanvas = document.createElement('canvas');
  shCanvas.width = shSize;
  shCanvas.height = shSize;
  const shCtx = shCanvas.getContext('2d')!;
  const grad = shCtx.createRadialGradient(shSize / 2, shSize / 2, 4, shSize / 2, shSize / 2, shSize / 2);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.52)');
  grad.addColorStop(0.45, 'rgba(15, 23, 42, 0.22)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, shSize, shSize);
  const contactShadow = new THREE.CanvasTexture(shCanvas);

  // 5. Soft Particle Sprite
  const pSize = 64;
  const pCanvas = document.createElement('canvas');
  pCanvas.width = pSize;
  pCanvas.height = pSize;
  const pCtx = pCanvas.getContext('2d')!;
  const pGrad = pCtx.createRadialGradient(pSize / 2, pSize / 2, 1, pSize / 2, pSize / 2, pSize / 2);
  pGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  pGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.75)');
  pGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  pCtx.fillStyle = pGrad;
  pCtx.fillRect(0, 0, pSize, pSize);
  const particleSprite = new THREE.CanvasTexture(pCanvas);

  return {
    stoneAlbedo,
    stoneBump,
    grassAlbedo,
    fabricBump,
    contactShadow,
    particleSprite,
    dispose: () => {
      stoneAlbedo.dispose();
      stoneBump.dispose();
      grassAlbedo.dispose();
      fabricBump.dispose();
      contactShadow.dispose();
      particleSprite.dispose();
    },
  };
}
