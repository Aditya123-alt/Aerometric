import * as THREE from 'three';
import type { CharacterMaterialSet } from './materials';

export interface ParticleState {
  x: number;
  y: number;
  z: number;
  speed: number;
  phase: number;
  scale: number;
}

export interface EnvironmentRig {
  group: THREE.Group;
  trees: THREE.Group[];
  sensorBeaconMesh: THREE.Mesh;
  particlesMesh: THREE.InstancedMesh;
  particleStates: ParticleState[];
  updateParticles: (
    dt: number,
    elapsed: number,
    turbulence: number,
    sizeMultiplier: number,
    driftSpeed: number,
  ) => void;
  dispose: () => void;
}

// Pre-allocated scratch helpers outside render loop (zero GC)
const _dummyMatrix = new THREE.Matrix4();
const _dummyPos = new THREE.Vector3();
const _dummyQuat = new THREE.Quaternion();
const _dummyScale = new THREE.Vector3();
const _dummyEuler = new THREE.Euler();

export function buildEnvironmentStage(materials: CharacterMaterialSet): EnvironmentRig {
  const geometries: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(geo: T): T => {
    geometries.push(geo);
    return geo;
  };

  const group = new THREE.Group();
  group.name = 'ObservatoryTerrace';

  // 1. Undulating Natural Park Terrain extending smoothly to horizon fog (no boxed walls)
  const terrainGeo = track(new THREE.PlaneGeometry(96, 96, 56, 56));
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const dist = Math.hypot(x, z);
    // Keep center flat under the terrace plinth, gently roll outer hills
    const hillBlend = THREE.MathUtils.smoothstep(dist, 4.2, 16);
    const hills =
      (Math.sin(x * 0.14) * Math.cos(z * 0.12) * 1.15 +
        Math.sin((x + z) * 0.08) * 0.8 +
        0.25) *
      hillBlend;
    posAttr.setY(i, -0.14 + hills);
  }
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(terrainGeo, materials.terrainGrass);
  terrain.receiveShadow = true;
  group.add(terrain);

  // 2. Sculpted Multi-Part Stone & Brushed Metal Observatory Terrace Plinth (top flush at y = 0)
  const plinthGroup = new THREE.Group();
  group.add(plinthGroup);

  const plinthProfile = [
    new THREE.Vector2(0.0, -0.18),
    new THREE.Vector2(2.75, -0.18),
    new THREE.Vector2(2.68, -0.05),
    new THREE.Vector2(2.58, 0.0),
    new THREE.Vector2(0.0, 0.0),
  ];
  const plinthGeo = track(new THREE.LatheGeometry(plinthProfile, 48));
  const plinthMesh = new THREE.Mesh(plinthGeo, materials.plinthStone);
  plinthMesh.receiveShadow = true;
  plinthGroup.add(plinthMesh);

  // Brushed anisotropic metallic rim ring
  const rimGeo = track(new THREE.TorusGeometry(2.61, 0.036, 12, 64));
  const rimMesh = new THREE.Mesh(rimGeo, materials.plinthMetal);
  rimMesh.rotation.x = Math.PI / 2;
  rimMesh.position.y = -0.015;
  rimMesh.receiveShadow = true;
  plinthGroup.add(rimMesh);

  // Subtle recessed inner compass ring (offset in Y to prevent Z-fighting)
  const compassGeo = track(new THREE.RingGeometry(1.18, 1.22, 48));
  const compassMat = materials.plinthMetal;
  const compass = new THREE.Mesh(compassGeo, compassMat);
  compass.rotation.x = -Math.PI / 2;
  compass.position.y = 0.004;
  plinthGroup.add(compass);

  // 3. Composite Botanical Trees (4-6 part THREE.Group each, grounded on terrain)
  const trees: THREE.Group[] = [];
  const treeSpecs = [
    { x: -3.2, z: -2.4, scale: 1.05, rot: 0.4 },
    { x: 3.4, z: -2.9, scale: 0.92, rot: 1.7 },
    { x: -4.1, z: 1.9, scale: 0.85, rot: 2.6 },
    { x: 4.3, z: 1.4, scale: 1.12, rot: 4.1 },
  ];

  const trunkProfile = [
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.13, 0.3),
    new THREE.Vector2(0.1, 1.0),
    new THREE.Vector2(0.06, 1.55),
    new THREE.Vector2(0.01, 1.65),
  ];
  const trunkGeo = track(new THREE.LatheGeometry(trunkProfile, 14));
  const crownMainGeo = track(new THREE.IcosahedronGeometry(0.72, 1));
  const crownSideGeo = track(new THREE.IcosahedronGeometry(0.52, 1));
  const treeShadowGeo = track(new THREE.PlaneGeometry(2.2, 2.2));

  for (const spec of treeSpecs) {
    const treeGroup = new THREE.Group();
    treeGroup.position.set(spec.x, -0.14, spec.z);
    treeGroup.rotation.y = spec.rot;
    treeGroup.scale.setScalar(spec.scale);

    const shadowPlane = new THREE.Mesh(treeShadowGeo, materials.contactShadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.02;
    treeGroup.add(shadowPlane);

    const trunk = new THREE.Mesh(trunkGeo, materials.trunkBark);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    treeGroup.add(trunk);

    const crown1 = new THREE.Mesh(crownMainGeo, materials.foliagePrimary);
    crown1.position.set(0, 1.85, 0);
    crown1.castShadow = true;
    crown1.receiveShadow = true;
    treeGroup.add(crown1);

    const crown2 = new THREE.Mesh(crownSideGeo, materials.foliageSecondary);
    crown2.position.set(0.38, 1.55, 0.22);
    crown2.castShadow = true;
    treeGroup.add(crown2);

    const crown3 = new THREE.Mesh(crownSideGeo, materials.foliageSecondary);
    crown3.position.set(-0.36, 1.6, -0.2);
    crown3.castShadow = true;
    treeGroup.add(crown3);

    const crown4 = new THREE.Mesh(crownSideGeo, materials.foliagePrimary);
    crown4.position.set(0.05, 2.25, -0.08);
    crown4.scale.setScalar(0.82);
    crown4.castShadow = true;
    treeGroup.add(crown4);

    group.add(treeGroup);
    trees.push(treeGroup);
  }

  // 4. Composite Air Quality Monitoring Totem (5-part procedural instrument next to character)
  const totemGroup = new THREE.Group();
  totemGroup.position.set(-1.32, 0.0, -0.52);
  group.add(totemGroup);

  const totemShadowGeo = track(new THREE.PlaneGeometry(0.65, 0.65));
  const totemShadow = new THREE.Mesh(totemShadowGeo, materials.contactShadowMat);
  totemShadow.rotation.x = -Math.PI / 2;
  totemShadow.position.y = 0.008;
  totemGroup.add(totemShadow);

  const baseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.2, 0.0),
    new THREE.Vector2(0.18, 0.08),
    new THREE.Vector2(0.09, 0.14),
    new THREE.Vector2(0.075, 0.92),
    new THREE.Vector2(0.11, 0.96),
    new THREE.Vector2(0.0, 0.96),
  ];
  const baseGeo = track(new THREE.LatheGeometry(baseProfile, 24));
  const totemBase = new THREE.Mesh(baseGeo, materials.sensorMetal);
  totemBase.castShadow = true;
  totemBase.receiveShadow = true;
  totemGroup.add(totemBase);

  const sensorBeaconGeo = track(new THREE.CylinderGeometry(0.068, 0.068, 0.18, 20));
  const sensorBeaconMesh = new THREE.Mesh(sensorBeaconGeo, materials.sensorBeacon);
  sensorBeaconMesh.position.y = 1.07;
  totemGroup.add(sensorBeaconMesh);

  const domeGeo = track(new THREE.CylinderGeometry(0.095, 0.095, 0.24, 24));
  const glassHousing = new THREE.Mesh(domeGeo, materials.sensorGlass);
  glassHousing.position.y = 1.08;
  glassHousing.renderOrder = 3;
  totemGroup.add(glassHousing);

  const capGeo = track(new THREE.ConeGeometry(0.115, 0.09, 24));
  const capMesh = new THREE.Mesh(capGeo, materials.sensorMetal);
  capMesh.position.y = 1.245;
  capMesh.castShadow = true;
  totemGroup.add(capMesh);

  // 5. InstancedMesh Airborne Particulate Field (64 instances, zero-GC animation)
  const particleCount = 64;
  const particleGeo = track(new THREE.IcosahedronGeometry(0.024, 0));
  const particlesMesh = new THREE.InstancedMesh(particleGeo, materials.particleMat, particleCount);
  particlesMesh.frustumCulled = false;

  const particleStates: ParticleState[] = [];
  for (let i = 0; i < particleCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 0.55 + Math.random() * 4.2;
    particleStates.push({
      x: Math.cos(angle) * radius,
      y: 0.25 + Math.random() * 2.4,
      z: Math.sin(angle) * radius,
      speed: 0.4 + Math.random() * 0.9,
      phase: Math.random() * Math.PI * 2,
      scale: 0.55 + Math.random() * 0.95,
    });
  }

  const updateParticles = (
    dt: number,
    elapsed: number,
    turbulence: number,
    sizeMultiplier: number,
    driftSpeed: number,
  ) => {
    for (let i = 0; i < particleCount; i++) {
      const p = particleStates[i];
      p.x += dt * driftSpeed * p.speed;
      if (p.x > 4.6) p.x = -4.6;

      const bobY = p.y + Math.sin(elapsed * (0.9 + turbulence * 0.8) + p.phase) * (0.08 + turbulence * 0.14);
      const swayZ = p.z + Math.cos(elapsed * 0.7 + p.phase) * (0.06 + turbulence * 0.12);

      _dummyPos.set(p.x, bobY, swayZ);
      _dummyEuler.set(elapsed * p.speed, elapsed * 0.6 + p.phase, 0);
      _dummyQuat.setFromEuler(_dummyEuler);
      _dummyScale.setScalar(p.scale * sizeMultiplier);
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      particlesMesh.setMatrixAt(i, _dummyMatrix);
    }
    particlesMesh.instanceMatrix.needsUpdate = true;
  };

  // Initialize particle matrices once and compute bounding sphere
  updateParticles(0, 0, 0.2, 0.85, 0.2);
  particlesMesh.computeBoundingSphere();
  group.add(particlesMesh);

  return {
    group,
    trees,
    sensorBeaconMesh,
    particlesMesh,
    particleStates,
    updateParticles,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
    },
  };
}
