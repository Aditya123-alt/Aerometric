import * as THREE from 'three';
import type { ProceduralTextures } from './textures';

export interface CharacterMaterialSet {
  skin: THREE.MeshStandardMaterial;
  cheekBlush: THREE.MeshStandardMaterial;
  hair: THREE.MeshStandardMaterial;
  shirt: THREE.MeshStandardMaterial;
  shirtTrim: THREE.MeshStandardMaterial;
  skirt: THREE.MeshStandardMaterial;
  socks: THREE.MeshStandardMaterial;
  shoeUpper: THREE.MeshStandardMaterial;
  shoeStripe: THREE.MeshStandardMaterial;
  shoeSole: THREE.MeshStandardMaterial;
  eyeWhite: THREE.MeshStandardMaterial;
  eyeIris: THREE.MeshStandardMaterial;
  eyePupil: THREE.MeshStandardMaterial;
  mouth: THREE.MeshStandardMaterial;
  brow: THREE.MeshStandardMaterial;
  maskFabric: THREE.MeshStandardMaterial;
  maskClip: THREE.MeshStandardMaterial;
  watchBezel: THREE.MeshPhysicalMaterial;
  watchLed: THREE.MeshStandardMaterial;
  plinthStone: THREE.MeshStandardMaterial;
  plinthMetal: THREE.MeshPhysicalMaterial;
  terrainGrass: THREE.MeshStandardMaterial;
  trunkBark: THREE.MeshStandardMaterial;
  foliagePrimary: THREE.MeshStandardMaterial;
  foliageSecondary: THREE.MeshStandardMaterial;
  sensorMetal: THREE.MeshPhysicalMaterial;
  sensorGlass: THREE.MeshPhysicalMaterial;
  sensorBeacon: THREE.MeshStandardMaterial;
  contactShadowMat: THREE.MeshBasicMaterial;
  particleMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createSceneMaterials(
  textures: ProceduralTextures,
  isSoftwareGl: boolean,
): CharacterMaterialSet {
  const skin = new THREE.MeshStandardMaterial({
    color: 0xf6be98,
    roughness: 0.62,
    metalness: 0.02,
  });

  const cheekBlush = new THREE.MeshStandardMaterial({
    color: 0xf08580,
    roughness: 0.74,
    metalness: 0.0,
    transparent: true,
    opacity: 0.55,
  });

  const hair = new THREE.MeshStandardMaterial({
    color: 0x1c1718,
    roughness: 0.44,
    metalness: 0.08,
  });

  const shirt = new THREE.MeshStandardMaterial({
    color: 0xec6885,
    roughness: 0.86,
    metalness: 0.02,
    bumpMap: textures.fabricBump,
    bumpScale: 0.012,
  });

  const shirtTrim = new THREE.MeshStandardMaterial({
    color: 0xd44b6a,
    roughness: 0.78,
    metalness: 0.04,
  });

  const skirt = new THREE.MeshStandardMaterial({
    color: 0x3e2559,
    roughness: 0.88,
    metalness: 0.03,
    bumpMap: textures.fabricBump,
    bumpScale: 0.014,
  });

  const socks = new THREE.MeshStandardMaterial({
    color: 0xee7b93,
    roughness: 0.88,
    metalness: 0.0,
  });

  const shoeUpper = new THREE.MeshStandardMaterial({
    color: 0x4b2f6e,
    roughness: 0.54,
    metalness: 0.05,
  });

  const shoeStripe = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.48,
    metalness: 0.02,
  });

  const shoeSole = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.9,
    metalness: 0.0,
  });

  const eyeWhite = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.22,
    metalness: 0.0,
  });

  const eyeIris = new THREE.MeshStandardMaterial({
    color: 0x1f191b,
    roughness: 0.16,
    metalness: 0.06,
  });

  const eyePupil = new THREE.MeshStandardMaterial({
    color: 0x090809,
    roughness: 0.1,
    metalness: 0.1,
  });

  const mouth = new THREE.MeshStandardMaterial({
    color: 0x8f3f48,
    roughness: 0.55,
    metalness: 0.0,
  });

  const brow = new THREE.MeshStandardMaterial({
    color: 0x1c1718,
    roughness: 0.65,
    metalness: 0.03,
  });

  const maskFabric = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.84,
    metalness: 0.02,
    bumpMap: textures.fabricBump,
    bumpScale: 0.008,
  });

  const maskClip = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.22,
    metalness: 0.9,
  });

  const watchBezel = new THREE.MeshPhysicalMaterial({
    color: 0x1e293b,
    roughness: 0.18,
    metalness: 0.9,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });

  const watchLed = new THREE.MeshStandardMaterial({
    color: 0x0d9488,
    emissive: 0x0d9488,
    emissiveIntensity: 1.4,
    roughness: 0.3,
    metalness: 0.1,
  });

  const plinthStone = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.025,
    roughness: 0.78,
    metalness: 0.04,
  });

  const plinthMetal = new THREE.MeshPhysicalMaterial({
    color: 0x94a3b8,
    roughness: 0.22,
    metalness: 0.92,
    anisotropy: 0.8,
    anisotropyRotation: 0.35,
  });

  const terrainGrass = new THREE.MeshStandardMaterial({
    color: 0x9ec9ad,
    map: textures.grassAlbedo,
    roughness: 0.94,
    metalness: 0.0,
  });

  const trunkBark = new THREE.MeshStandardMaterial({
    color: 0x6b4f3b,
    roughness: 0.92,
    metalness: 0.0,
  });

  const foliagePrimary = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.76,
    metalness: 0.02,
  });

  const foliageSecondary = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    roughness: 0.68,
    metalness: 0.02,
  });

  const sensorMetal = new THREE.MeshPhysicalMaterial({
    color: 0x334155,
    roughness: 0.24,
    metalness: 0.88,
    clearcoat: 0.4,
  });

  const sensorGlass = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.08,
    metalness: 0.0,
    transmission: isSoftwareGl ? 0 : 0.9,
    transparent: true,
    opacity: isSoftwareGl ? 0.38 : 1,
    ior: 1.52,
    thickness: 0.6,
    depthWrite: false,
  });

  const sensorBeacon = new THREE.MeshStandardMaterial({
    color: 0x0d9488,
    emissive: 0x0d9488,
    emissiveIntensity: 1.5,
    roughness: 0.28,
    metalness: 0.1,
  });

  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });

  const particleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.45,
    roughness: 0.5,
    metalness: 0.0,
    transparent: true,
    opacity: 0.72,
  });

  const all = [
    skin,
    cheekBlush,
    hair,
    shirt,
    shirtTrim,
    skirt,
    socks,
    shoeUpper,
    shoeStripe,
    shoeSole,
    eyeWhite,
    eyeIris,
    eyePupil,
    mouth,
    brow,
    maskFabric,
    maskClip,
    watchBezel,
    watchLed,
    plinthStone,
    plinthMetal,
    terrainGrass,
    trunkBark,
    foliagePrimary,
    foliageSecondary,
    sensorMetal,
    sensorGlass,
    sensorBeacon,
    contactShadowMat,
    particleMat,
  ];

  return {
    skin,
    cheekBlush,
    hair,
    shirt,
    shirtTrim,
    skirt,
    socks,
    shoeUpper,
    shoeStripe,
    shoeSole,
    eyeWhite,
    eyeIris,
    eyePupil,
    mouth,
    brow,
    maskFabric,
    maskClip,
    watchBezel,
    watchLed,
    plinthStone,
    plinthMetal,
    terrainGrass,
    trunkBark,
    foliagePrimary,
    foliageSecondary,
    sensorMetal,
    sensorGlass,
    sensorBeacon,
    contactShadowMat,
    particleMat,
    dispose: () => {
      all.forEach((mat) => mat.dispose());
    },
  };
}
