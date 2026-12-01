import * as THREE from 'three';
import type { CharacterRig } from './characterBuilder';
import type { CharacterMaterialSet } from './materials';

export type ReactionMoodKey = 'good' | 'moderate' | 'sensitive' | 'unhealthy' | 'hazardous';

export interface ReactionProfile {
  key: ReactionMoodKey;
  title: string;
  reactionLabel: string;
  caption: string;
  skyHex: number;
  fogDensity: number;
  beaconHex: number;
  foliagePrimaryHex: number;
  foliageSecondaryHex: number;
  terrainHex: number;
  particleHex: number;
  particleOpacity: number;
  particleSize: number;
  particleSpeed: number;
  turbulence: number;
  defaultMaskOn: boolean;
}

export const REACTION_PROFILES: Record<ReactionMoodKey, ReactionProfile> = {
  good: {
    key: 'good',
    title: 'Crisp & Energized',
    reactionLabel: 'Breathing easy',
    caption: 'Deep steady breaths, relaxed shoulders, and an energetic outdoor stance.',
    skyHex: 0xdcf0e8,
    fogDensity: 0.016,
    beaconHex: 0x0d9488,
    foliagePrimaryHex: 0x15803d,
    foliageSecondaryHex: 0x22c55e,
    terrainHex: 0xa2d0b1,
    particleHex: 0xffffff,
    particleOpacity: 0.55,
    particleSize: 0.65,
    particleSpeed: 0.25,
    turbulence: 0.15,
    defaultMaskOn: false,
  },
  moderate: {
    key: 'moderate',
    title: 'Watchful & Cautious',
    reactionLabel: 'Checking air watch',
    caption: 'Occasionally checks wrist monitor and senses mild airborne particulates.',
    skyHex: 0xefe9d8,
    fogDensity: 0.025,
    beaconHex: 0xd97706,
    foliagePrimaryHex: 0x4d7c0f,
    foliageSecondaryHex: 0x84cc16,
    terrainHex: 0xbfca9d,
    particleHex: 0xfde68a,
    particleOpacity: 0.68,
    particleSize: 0.9,
    particleSpeed: 0.4,
    turbulence: 0.35,
    defaultMaskOn: false,
  },
  sensitive: {
    key: 'sensitive',
    title: 'Guarded & Masked',
    reactionLabel: 'Wearing N95 respirator',
    caption: 'Equips N95 filtration mask, keeps posture guarded, and limits exertion.',
    skyHex: 0xf0e1d4,
    fogDensity: 0.036,
    beaconHex: 0xea580c,
    foliagePrimaryHex: 0x717138,
    foliageSecondaryHex: 0xa38b47,
    terrainHex: 0xc8b99d,
    particleHex: 0xfdba74,
    particleOpacity: 0.78,
    particleSize: 1.1,
    particleSpeed: 0.55,
    turbulence: 0.55,
    defaultMaskOn: true,
  },
  unhealthy: {
    key: 'unhealthy',
    title: 'Strained & Coughing',
    reactionLabel: 'Coughing · Mask sealed',
    caption: 'Hunched shoulders, periodic coughing into arm, and visible respiratory fatigue.',
    skyHex: 0xebdae0,
    fogDensity: 0.048,
    beaconHex: 0xe11d48,
    foliagePrimaryHex: 0x6b5d4d,
    foliageSecondaryHex: 0x8a7965,
    terrainHex: 0xbdaea6,
    particleHex: 0xfda4af,
    particleOpacity: 0.85,
    particleSize: 1.35,
    particleSpeed: 0.7,
    turbulence: 0.8,
    defaultMaskOn: true,
  },
  hazardous: {
    key: 'hazardous',
    title: 'Distressed & Shielding',
    reactionLabel: 'Shielding from dense smog',
    caption: 'Deep protective crouch, shielding eyes from heavy particulate haze.',
    skyHex: 0xe0d1d8,
    fogDensity: 0.064,
    beaconHex: 0x9f1239,
    foliagePrimaryHex: 0x575049,
    foliageSecondaryHex: 0x70675f,
    terrainHex: 0xa89b99,
    particleHex: 0x9f1239,
    particleOpacity: 0.9,
    particleSize: 1.6,
    particleSpeed: 0.9,
    turbulence: 1.0,
    defaultMaskOn: true,
  },
};

export function mapUsAqiToMoodKey(usAqi: number): ReactionMoodKey {
  if (usAqi <= 50) return 'good';
  if (usAqi <= 100) return 'moderate';
  if (usAqi <= 150) return 'sensitive';
  if (usAqi <= 200) return 'unhealthy';
  return 'hazardous';
}

// Pre-allocated scratch Color objects (zero GC inside tick)
const _targetColor = new THREE.Color();

export function updateEnvironmentMoodVisuals(
  dt: number,
  scene: THREE.Scene,
  materials: CharacterMaterialSet,
  profile: ReactionProfile,
) {
  const k = 4.2;
  const alpha = 1 - Math.exp(-k * dt);

  if (scene.background instanceof THREE.Color) {
    _targetColor.setHex(profile.skyHex);
    scene.background.lerp(_targetColor, alpha);
  }
  if (scene.fog instanceof THREE.FogExp2) {
    _targetColor.setHex(profile.skyHex);
    scene.fog.color.lerp(_targetColor, alpha);
    scene.fog.density = THREE.MathUtils.damp(scene.fog.density, profile.fogDensity, k, dt);
  }

  _targetColor.setHex(profile.beaconHex);
  materials.sensorBeacon.color.lerp(_targetColor, alpha);
  materials.sensorBeacon.emissive.lerp(_targetColor, alpha);
  materials.watchLed.color.lerp(_targetColor, alpha);
  materials.watchLed.emissive.lerp(_targetColor, alpha);

  _targetColor.setHex(profile.foliagePrimaryHex);
  materials.foliagePrimary.color.lerp(_targetColor, alpha);

  _targetColor.setHex(profile.foliageSecondaryHex);
  materials.foliageSecondary.color.lerp(_targetColor, alpha);

  _targetColor.setHex(profile.terrainHex);
  materials.terrainGrass.color.lerp(_targetColor, alpha);

  _targetColor.setHex(profile.particleHex);
  materials.particleMat.color.lerp(_targetColor, alpha);
  materials.particleMat.emissive.lerp(_targetColor, alpha);
  materials.particleMat.opacity = THREE.MathUtils.damp(
    materials.particleMat.opacity,
    profile.particleOpacity,
    k,
    dt,
  );
}

export function updateCharacterReaction(
  dt: number,
  elapsed: number,
  rig: CharacterRig,
  mood: ReactionMoodKey,
  greetingRemaining: number,
  maskEnabled: boolean,
) {
  const isGreeting = greetingRemaining > 0;
  const dampSpeed = 7.5;

  // Natural eye blink pulse every ~3.8 seconds
  const blinkCycle = elapsed % 3.8;
  const isBlinking = blinkCycle > 3.62;

  // Cough pulse for sensitive/unhealthy/hazardous moods
  const coughPeriod = mood === 'hazardous' ? 2.4 : mood === 'unhealthy' ? 3.2 : 4.5;
  const coughPhase = (elapsed % coughPeriod) / coughPeriod;
  const coughImpulse =
    !isGreeting && (mood === 'unhealthy' || mood === 'hazardous' || (mood === 'sensitive' && coughPhase < 0.22))
      ? Math.max(0, Math.sin(Math.min(coughPhase * 4.5, 1) * Math.PI))
      : 0;

  // Target joint angles (0.78m pelvis height keeps sneakers flush at y = 0)
  let pelvisY = 0.78;
  let torsoRotX = 0;
  let torsoRotY = 0;
  let torsoRotZ = 0;
  let headRotX = 0;
  let headRotY = 0;
  let headRotZ = 0;

  let lShoulderX = 0.06;
  let lShoulderZ = 0.24;
  let lElbowX = -0.22;

  let rShoulderX = 0.06;
  let rShoulderZ = -0.24;
  let rElbowX = -0.22;

  let lHipX = 0;
  let lKneeX = 0;
  let rHipX = 0;
  let rKneeX = 0;

  let eyelidClosed = isBlinking ? 0.15 : -0.78;
  let browTilt = 0;
  let browY = 0.078;
  let showSmile = true;
  let showFrown = false;
  let showCoughMouth = false;

  if (isGreeting) {
    // Cheerful welcoming wave!
    const bounce = Math.abs(Math.sin(elapsed * 5.2)) * 0.026;
    pelvisY = 0.78 + bounce;
    torsoRotX = -0.04;
    torsoRotY = Math.sin(elapsed * 2.5) * 0.08;
    headRotX = -0.06 + Math.sin(elapsed * 5.2) * 0.04;
    headRotY = Math.sin(elapsed * 2.5) * 0.12;
    headRotZ = -0.08;

    // Right arm raised high and waving side-to-side
    rShoulderX = -0.25;
    rShoulderZ = -2.42 + Math.sin(elapsed * 9.5) * 0.32;
    rElbowX = -0.55 - Math.sin(elapsed * 9.5) * 0.22;

    // Left arm relaxed friendly pose
    lShoulderX = 0.1;
    lShoulderZ = 0.28;
    lElbowX = -0.35;

    eyelidClosed = isBlinking ? 0.15 : -0.84;
    browY = 0.086;
    browTilt = 0.08;
    showSmile = true;
    showFrown = false;
    showCoughMouth = false;
  } else if (mood === 'good') {
    // Energized deep breathing, happy sway & joyful posture
    const breath = Math.sin(elapsed * 1.9);
    pelvisY = 0.78 + breath * 0.014;
    torsoRotX = -0.03 + breath * 0.025;
    torsoRotY = Math.sin(elapsed * 0.7) * 0.08;
    headRotX = -0.04 + Math.sin(elapsed * 1.1) * 0.03;
    headRotY = Math.sin(elapsed * 0.65) * 0.16;

    lShoulderX = 0.04 + Math.sin(elapsed * 1.4) * 0.08;
    lShoulderZ = 0.26;
    lElbowX = -0.26;

    rShoulderX = 0.04 - Math.sin(elapsed * 1.4) * 0.08;
    rShoulderZ = -0.26;
    rElbowX = -0.26;

    browY = 0.082;
    browTilt = 0.06;
    showSmile = true;
  } else if (mood === 'moderate') {
    // Watchful stance, occasionally glancing at smartwatch on right wrist
    const watchCheck = Math.max(0, Math.sin(elapsed * 0.75));
    pelvisY = 0.775 + Math.sin(elapsed * 2.2) * 0.008;
    torsoRotX = 0.04;
    torsoRotY = -0.08 * watchCheck;
    headRotX = 0.08 + 0.14 * watchCheck;
    headRotY = -0.18 * watchCheck + Math.sin(elapsed * 0.9) * 0.08;

    rShoulderX = -0.45 * watchCheck + 0.06;
    rShoulderZ = -0.22 + 0.12 * watchCheck;
    rElbowX = -0.32 - 0.95 * watchCheck;

    lShoulderX = 0.08;
    lShoulderZ = 0.2;
    lElbowX = -0.22;

    eyelidClosed = isBlinking ? 0.15 : -0.66;
    browY = 0.075;
    browTilt = -0.05;
    showSmile = false;
    showFrown = false;
  } else if (mood === 'sensitive') {
    // Guarded posture + N95 mask + periodic gentle cough
    pelvisY = 0.768;
    torsoRotX = 0.09 + coughImpulse * 0.14;
    headRotX = 0.1 + coughImpulse * 0.16;
    headRotY = Math.sin(elapsed * 0.8) * 0.1;

    lShoulderX = 0.12;
    lShoulderZ = 0.16;
    lElbowX = -0.35;

    rShoulderX = -0.35 - coughImpulse * 0.65;
    rShoulderZ = -0.18 + coughImpulse * 0.28;
    rElbowX = -0.8 - coughImpulse * 0.85;

    eyelidClosed = isBlinking ? 0.15 : -0.58;
    browY = 0.071;
    browTilt = -0.14;
    showSmile = false;
    showFrown = true;
    showCoughMouth = coughImpulse > 0.35;
  } else if (mood === 'unhealthy') {
    // Fatigued slouch, visible coughing fits, hand to mask/chest
    const breath = Math.sin(elapsed * 3.8);
    pelvisY = 0.748 + breath * 0.01;
    torsoRotX = 0.16 + coughImpulse * 0.24;
    torsoRotZ = Math.sin(elapsed * 2.1) * 0.03;
    headRotX = 0.15 + coughImpulse * 0.22;
    headRotY = Math.sin(elapsed * 1.4) * 0.09;

    lShoulderX = -0.15;
    lShoulderZ = 0.12;
    lElbowX = -0.65;

    rShoulderX = -0.55 - coughImpulse * 0.72;
    rShoulderZ = -0.14 + coughImpulse * 0.35;
    rElbowX = -1.05 - coughImpulse * 0.75;

    lHipX = -0.08;
    lKneeX = 0.16;
    rHipX = -0.05;
    rKneeX = 0.1;

    eyelidClosed = isBlinking ? 0.15 : -0.46;
    browY = 0.068;
    browTilt = -0.22;
    showSmile = false;
    showFrown = true;
    showCoughMouth = coughImpulse > 0.25;
  } else {
    // Hazardous: deep crouch, shielding eyes/face with left hand while clutching chest
    const tremor = Math.sin(elapsed * 5.6);
    pelvisY = 0.715 + tremor * 0.012;
    torsoRotX = 0.26 + coughImpulse * 0.22;
    torsoRotY = 0.12;
    headRotX = 0.22 + coughImpulse * 0.18;
    headRotY = Math.sin(elapsed * 2.2) * 0.12;

    // Left arm raised shielding brow/eyes from smog
    lShoulderX = -1.15;
    lShoulderZ = 0.28;
    lElbowX = -1.45;

    // Right arm clutching chest / coughing
    rShoulderX = -0.65 - coughImpulse * 0.45;
    rShoulderZ = 0.28;
    rElbowX = -1.35 - coughImpulse * 0.4;

    lHipX = -0.18;
    lKneeX = 0.34;
    rHipX = -0.14;
    rKneeX = 0.28;

    eyelidClosed = isBlinking ? 0.15 : -0.34;
    browY = 0.065;
    browTilt = -0.28;
    showSmile = false;
    showFrown = true;
    showCoughMouth = true;
  }

  // Apply damped kinematics (smooth 60fps weight & momentum)
  rig.pelvis.position.y = THREE.MathUtils.damp(rig.pelvis.position.y, pelvisY, dampSpeed, dt);
  rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, torsoRotX, dampSpeed, dt);
  rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, torsoRotY, dampSpeed, dt);
  rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, torsoRotZ, dampSpeed, dt);

  rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, headRotX, dampSpeed, dt);
  rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, headRotY, dampSpeed, dt);
  rig.head.rotation.z = THREE.MathUtils.damp(rig.head.rotation.z, headRotZ, dampSpeed, dt);

  // Flowing hair gentle breeze sway
  const hairWaveAmp = mood === 'good' || isGreeting ? 0.08 : 0.045;
  rig.hairFlow.rotation.z = THREE.MathUtils.damp(
    rig.hairFlow.rotation.z,
    Math.sin(elapsed * 2.3) * hairWaveAmp,
    6,
    dt,
  );
  rig.hairFlow.rotation.y = THREE.MathUtils.damp(
    rig.hairFlow.rotation.y,
    Math.cos(elapsed * 1.7) * 0.06,
    6,
    dt,
  );

  rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, lShoulderX, dampSpeed, dt);
  rig.leftShoulder.rotation.z = THREE.MathUtils.damp(rig.leftShoulder.rotation.z, lShoulderZ, dampSpeed, dt);
  rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, lElbowX, dampSpeed, dt);

  rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, rShoulderX, dampSpeed, dt);
  rig.rightShoulder.rotation.z = THREE.MathUtils.damp(rig.rightShoulder.rotation.z, rShoulderZ, dampSpeed, dt);
  rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, rElbowX, dampSpeed, dt);

  rig.leftHip.rotation.x = THREE.MathUtils.damp(rig.leftHip.rotation.x, lHipX, dampSpeed, dt);
  rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, lKneeX, dampSpeed, dt);
  rig.rightHip.rotation.x = THREE.MathUtils.damp(rig.rightHip.rotation.x, rHipX, dampSpeed, dt);
  rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, rKneeX, dampSpeed, dt);

  // Facial expressions
  rig.leftEyelid.rotation.x = THREE.MathUtils.damp(rig.leftEyelid.rotation.x, eyelidClosed, 18, dt);
  rig.rightEyelid.rotation.x = THREE.MathUtils.damp(rig.rightEyelid.rotation.x, eyelidClosed, 18, dt);

  rig.leftBrow.position.y = THREE.MathUtils.damp(rig.leftBrow.position.y, browY, 10, dt);
  rig.rightBrow.position.y = THREE.MathUtils.damp(rig.rightBrow.position.y, browY, 10, dt);
  rig.leftBrow.rotation.z = THREE.MathUtils.damp(rig.leftBrow.rotation.z, Math.PI / 2 - browTilt, 10, dt);
  rig.rightBrow.rotation.z = THREE.MathUtils.damp(rig.rightBrow.rotation.z, Math.PI / 2 + browTilt, 10, dt);

  rig.mouthSmile.visible = showSmile && !showCoughMouth;
  rig.mouthFrown.visible = showFrown && !showCoughMouth;
  rig.mouthCough.visible = showCoughMouth;

  // Smooth N95 Mask equip/unequip
  const targetMaskScale = maskEnabled ? 1 : 0.001;
  const nextMaskScale = THREE.MathUtils.damp(rig.maskGroup.scale.x, targetMaskScale, 9, dt);
  rig.maskGroup.scale.setScalar(nextMaskScale);
  rig.maskGroup.visible = nextMaskScale > 0.04;
}
