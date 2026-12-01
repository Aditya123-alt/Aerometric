import * as THREE from 'three';
import type { CharacterMaterialSet } from './materials';

export interface CharacterRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  hairFlow: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  leftEyelid: THREE.Mesh;
  rightEyelid: THREE.Mesh;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  mouthSmile: THREE.Mesh;
  mouthFrown: THREE.Mesh;
  mouthCough: THREE.Mesh;
  maskGroup: THREE.Group;
  raycastProxy: THREE.Mesh;
  dispose: () => void;
}

export function buildProceduralCharacter(materials: CharacterMaterialSet): CharacterRig {
  const geometries: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(geo: T): T => {
    geometries.push(geo);
    return geo;
  };

  const enableShadows = (obj: THREE.Object3D) => {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  };

  // Root anchored at bottom-center (y = 0 sits flush on ground)
  const root = new THREE.Group();
  root.name = 'AtmosphericCharacter';

  // Soft radial contact shadow directly beneath feet
  const shadowGeo = track(new THREE.PlaneGeometry(1.15, 1.15));
  const contactShadow = new THREE.Mesh(shadowGeo, materials.contactShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.008;
  contactShadow.renderOrder = 1;
  root.add(contactShadow);

  // Pelvis sits at hip height (0.78 m)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.78, 0);
  root.add(pelvis);

  // Sculpted Flared Pleated Skirt (Lathe + 14 radial pleat ridges)
  const skirtGroup = new THREE.Group();
  skirtGroup.position.set(0, 0.06, 0);
  pelvis.add(skirtGroup);

  const skirtProfile = [
    new THREE.Vector2(0.145, 0.02),
    new THREE.Vector2(0.155, 0.0),
    new THREE.Vector2(0.21, -0.14),
    new THREE.Vector2(0.255, -0.28),
    new THREE.Vector2(0.275, -0.34),
    new THREE.Vector2(0.16, -0.34),
  ];
  const skirtGeo = track(new THREE.LatheGeometry(skirtProfile, 28));
  const skirtMesh = new THREE.Mesh(skirtGeo, materials.skirt);
  skirtMesh.scale.set(1.06, 1, 0.9);
  skirtGroup.add(skirtMesh);

  const pleatGeo = track(new THREE.BoxGeometry(0.02, 0.31, 0.036));
  const pleatCount = 14;
  for (let i = 0; i < pleatCount; i++) {
    const angle = (i / pleatCount) * Math.PI * 2;
    const pleat = new THREE.Mesh(pleatGeo, materials.skirt);
    const radius = 0.215;
    pleat.position.set(Math.sin(angle) * radius * 1.05, -0.17, Math.cos(angle) * radius * 0.9);
    pleat.rotation.y = angle;
    pleat.rotation.x = -0.27;
    skirtGroup.add(pleat);
  }

  // Legs helper (bare skin legs + pink crew socks + purple/white sneakers)
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.095, -0.06, 0);
    pelvis.add(hip);

    const thighGeo = track(new THREE.CapsuleGeometry(0.052, 0.23, 8, 14));
    const thigh = new THREE.Mesh(thighGeo, materials.skin);
    thigh.position.y = -0.15;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.32, 0);
    hip.add(knee);

    // Lower bare leg
    const shinGeo = track(new THREE.CapsuleGeometry(0.044, 0.17, 8, 14));
    const shin = new THREE.Mesh(shinGeo, materials.skin);
    shin.position.y = -0.11;
    knee.add(shin);

    // Pink crew sock
    const sockGeo = track(new THREE.CylinderGeometry(0.048, 0.045, 0.13, 16));
    const sock = new THREE.Mesh(sockGeo, materials.socks);
    sock.position.y = -0.255;
    knee.add(sock);

    const sockCuffGeo = track(new THREE.TorusGeometry(0.047, 0.008, 8, 16));
    const sockCuff = new THREE.Mesh(sockCuffGeo, materials.socks);
    sockCuff.rotation.x = Math.PI / 2;
    sockCuff.position.y = -0.19;
    knee.add(sockCuff);

    // Purple & White Sneaker at ankle (world y = 0 flush)
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.365, 0.03);
    knee.add(shoeGroup);

    const soleGeo = track(new THREE.BoxGeometry(0.118, 0.036, 0.225));
    const sole = new THREE.Mesh(soleGeo, materials.shoeSole);
    sole.position.set(0, -0.017, 0.014);
    shoeGroup.add(sole);

    const upperGeo = track(new THREE.CapsuleGeometry(0.052, 0.105, 6, 14));
    const upper = new THREE.Mesh(upperGeo, materials.shoeUpper);
    upper.rotation.x = Math.PI / 2;
    upper.scale.set(1.04, 1, 0.78);
    upper.position.set(0, 0.016, 0.01);
    shoeGroup.add(upper);

    // White sneaker toe cap + diagonal side stripes
    const toeGeo = track(new THREE.SphereGeometry(0.048, 12, 10));
    const toeCap = new THREE.Mesh(toeGeo, materials.shoeStripe);
    toeCap.scale.set(1.02, 0.68, 0.9);
    toeCap.position.set(0, 0.008, 0.078);
    shoeGroup.add(toeCap);

    const stripeGeo = track(new THREE.BoxGeometry(0.108, 0.012, 0.045));
    const stripe = new THREE.Mesh(stripeGeo, materials.shoeStripe);
    stripe.position.set(0, 0.022, 0.02);
    stripe.rotation.x = 0.35;
    shoeGroup.add(stripe);

    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Sculpted Lathe Torso (coral-pink crew-neck t-shirt)
  const torso = new THREE.Group();
  torso.position.set(0, 0.05, 0);
  pelvis.add(torso);

  const torsoProfile = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.158, 0.01),
    new THREE.Vector2(0.155, 0.12),
    new THREE.Vector2(0.165, 0.26),
    new THREE.Vector2(0.175, 0.4),
    new THREE.Vector2(0.145, 0.47),
    new THREE.Vector2(0.085, 0.5),
    new THREE.Vector2(0.01, 0.5),
  ];
  const torsoGeo = track(new THREE.LatheGeometry(torsoProfile, 24));
  const torsoMesh = new THREE.Mesh(torsoGeo, materials.shirt);
  torsoMesh.scale.set(1.06, 1, 0.74);
  torso.add(torsoMesh);

  // Crew neckline trim
  const collarGeo = track(new THREE.TorusGeometry(0.095, 0.016, 10, 24));
  const collar = new THREE.Mesh(collarGeo, materials.shirtTrim);
  collar.rotation.x = Math.PI / 2 + 0.14;
  collar.position.set(0, 0.495, 0.012);
  torso.add(collar);

  // Short-Sleeve Arms helper
  const buildArm = (side: -1 | 1, hasWatch: boolean) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.195, 0.43, 0);
    torso.add(shoulder);

    // Short coral-pink t-shirt sleeve
    const sleeveCapGeo = track(new THREE.SphereGeometry(0.064, 16, 14));
    const sleeveCap = new THREE.Mesh(sleeveCapGeo, materials.shirt);
    shoulder.add(sleeveCap);

    const sleeveGeo = track(new THREE.CylinderGeometry(0.056, 0.062, 0.14, 16));
    const sleeve = new THREE.Mesh(sleeveGeo, materials.shirt);
    sleeve.position.y = -0.07;
    shoulder.add(sleeve);

    // Bare upper arm skin
    const upperArmGeo = track(new THREE.CapsuleGeometry(0.04, 0.13, 8, 12));
    const upperArm = new THREE.Mesh(upperArmGeo, materials.skin);
    upperArm.position.y = -0.17;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.255, 0);
    shoulder.add(elbow);

    const forearmGeo = track(new THREE.CapsuleGeometry(0.036, 0.17, 8, 12));
    const forearm = new THREE.Mesh(forearmGeo, materials.skin);
    forearm.position.y = -0.105;
    elbow.add(forearm);

    // AQI Smartwatch on right wrist
    if (hasWatch) {
      const watchBandGeo = track(new THREE.CylinderGeometry(0.042, 0.042, 0.026, 18));
      const watchBand = new THREE.Mesh(watchBandGeo, materials.watchBezel);
      watchBand.position.y = -0.205;
      elbow.add(watchBand);

      const watchDialGeo = track(new THREE.CylinderGeometry(0.02, 0.02, 0.014, 16));
      const watchDial = new THREE.Mesh(watchDialGeo, materials.watchLed);
      watchDial.rotation.x = Math.PI / 2;
      watchDial.position.set(0, -0.205, 0.038);
      elbow.add(watchDial);
    }

    // Stylized hand (palm + thumb + finger cluster)
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.235, 0);
    elbow.add(handGroup);

    const palmGeo = track(new THREE.SphereGeometry(0.042, 14, 12));
    const palm = new THREE.Mesh(palmGeo, materials.skin);
    palm.scale.set(0.86, 1.15, 0.62);
    handGroup.add(palm);

    const thumbGeo = track(new THREE.CapsuleGeometry(0.013, 0.028, 6, 8));
    const thumb = new THREE.Mesh(thumbGeo, materials.skin);
    thumb.position.set(-side * 0.03, 0.01, 0.016);
    thumb.rotation.z = side * 0.58;
    handGroup.add(thumb);

    return { shoulder, elbow };
  };

  const leftArm = buildArm(-1, false);
  const rightArm = buildArm(1, true);

  // Neck & Charming Expressive Head (matching illustrated proportions)
  const neck = new THREE.Group();
  neck.position.set(0, 0.5, 0);
  torso.add(neck);

  const neckGeo = track(new THREE.CylinderGeometry(0.048, 0.056, 0.09, 16));
  const neckMesh = new THREE.Mesh(neckGeo, materials.skin);
  neckMesh.position.y = 0.04;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.23, 0.01);
  neck.add(head);

  // Rounded cute head cranium
  const headGeo = track(new THREE.SphereGeometry(0.195, 28, 24));
  const headMesh = new THREE.Mesh(headGeo, materials.skin);
  headMesh.scale.set(1.03, 0.98, 0.96);
  head.add(headMesh);

  // Cute button nose
  const noseGeo = track(new THREE.SphereGeometry(0.018, 12, 10));
  const nose = new THREE.Mesh(noseGeo, materials.skin);
  nose.position.set(0, -0.015, 0.188);
  head.add(nose);

  // Soft rosy cheeks (matching attached photo)
  const blushGeo = track(new THREE.SphereGeometry(0.038, 14, 12));
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(blushGeo, materials.cheekBlush);
    cheek.scale.set(1.15, 0.85, 0.35);
    cheek.position.set(side * 0.095, -0.042, 0.155);
    cheek.rotation.y = side * 0.42;
    head.add(cheek);
  }

  // Ears
  const earGeo = track(new THREE.SphereGeometry(0.036, 12, 10));
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, materials.skin);
    ear.scale.set(0.55, 1, 0.72);
    ear.position.set(side * 0.192, -0.015, -0.005);
    head.add(ear);
  }

  // Multi-Part Flowing Dark Hair (matching sweeping side-parted silhouette)
  const hairCrownGeo = track(
    new THREE.SphereGeometry(0.208, 26, 22, 0, Math.PI * 2, 0, Math.PI * 0.62),
  );
  const hairCrown = new THREE.Mesh(hairCrownGeo, materials.hair);
  hairCrown.position.set(0, 0.025, -0.015);
  hairCrown.rotation.x = -0.22;
  head.add(hairCrown);

  // Center-parted front sweeping bangs (left & right curtain locks)
  const bangGeo = track(new THREE.CapsuleGeometry(0.048, 0.155, 8, 12));
  const leftBang = new THREE.Mesh(bangGeo, materials.hair);
  leftBang.position.set(-0.088, 0.105, 0.145);
  leftBang.rotation.z = -0.56;
  leftBang.rotation.x = 0.25;
  leftBang.scale.set(1.1, 1, 0.68);
  head.add(leftBang);

  const rightBang = new THREE.Mesh(bangGeo, materials.hair);
  rightBang.position.set(0.088, 0.105, 0.145);
  rightBang.rotation.z = 0.56;
  rightBang.rotation.x = 0.25;
  rightBang.scale.set(1.1, 1, 0.68);
  head.add(rightBang);

  // Flowing back hair & left-swept breezy tail group (animates gently in breeze)
  const hairFlow = new THREE.Group();
  hairFlow.position.set(-0.04, 0.04, -0.06);
  head.add(hairFlow);

  const backCurtainGeo = track(new THREE.CapsuleGeometry(0.145, 0.28, 10, 16));
  const backCurtain = new THREE.Mesh(backCurtainGeo, materials.hair);
  backCurtain.position.set(-0.04, -0.08, -0.055);
  backCurtain.rotation.z = -0.35;
  backCurtain.scale.set(1.25, 1, 0.62);
  hairFlow.add(backCurtain);

  const sweepWaveGeo = track(new THREE.ConeGeometry(0.155, 0.36, 18));
  const sweepWave = new THREE.Mesh(sweepWaveGeo, materials.hair);
  sweepWave.position.set(-0.22, -0.1, -0.045);
  sweepWave.rotation.z = -1.18;
  sweepWave.scale.set(0.85, 1, 0.55);
  hairFlow.add(sweepWave);

  // Big Expressive Eyes + Catchlights + Eyelids + Brows
  const eyeScleraGeo = track(new THREE.SphereGeometry(0.039, 16, 14));
  const eyeIrisGeo = track(new THREE.SphereGeometry(0.029, 14, 12));
  const eyeHighlightGeo = track(new THREE.SphereGeometry(0.009, 10, 10));
  const eyelidGeo = track(
    new THREE.SphereGeometry(0.042, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
  );
  const browGeo = track(new THREE.CapsuleGeometry(0.0085, 0.046, 6, 8));

  const buildEye = (side: -1 | 1) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.068, 0.015, 0.165);
    head.add(eyeGroup);

    const sclera = new THREE.Mesh(eyeScleraGeo, materials.eyeWhite);
    sclera.scale.set(1.02, 1.1, 0.58);
    eyeGroup.add(sclera);

    const iris = new THREE.Mesh(eyeIrisGeo, materials.eyeIris);
    iris.position.set(0, 0, 0.015);
    iris.scale.set(1, 1.06, 0.52);
    eyeGroup.add(iris);

    // Bright anime/illustration catchlight sparkle
    const catchlight = new THREE.Mesh(eyeHighlightGeo, materials.eyeWhite);
    catchlight.position.set(-0.009, 0.011, 0.029);
    eyeGroup.add(catchlight);

    const eyelid = new THREE.Mesh(eyelidGeo, materials.skin);
    eyelid.scale.set(1.06, 1.12, 0.68);
    eyelid.rotation.x = -0.78;
    eyeGroup.add(eyelid);

    const brow = new THREE.Mesh(browGeo, materials.brow);
    brow.rotation.z = Math.PI / 2;
    brow.position.set(side * 0.068, 0.078, 0.168);
    head.add(brow);

    return { eyelid, brow };
  };

  const leftEye = buildEye(-1);
  const rightEye = buildEye(1);

  // Expressive Mouth variations (smile arc, frown arc, cough 'O')
  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.036, -0.064, 0.172),
    new THREE.Vector3(0, -0.08, 0.184),
    new THREE.Vector3(0.036, -0.064, 0.172),
  ]);
  const mouthSmileGeo = track(new THREE.TubeGeometry(smileCurve, 16, 0.007, 8, false));
  const mouthSmile = new THREE.Mesh(mouthSmileGeo, materials.mouth);
  head.add(mouthSmile);

  const frownCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.032, -0.082, 0.172),
    new THREE.Vector3(0, -0.064, 0.184),
    new THREE.Vector3(0.032, -0.082, 0.172),
  ]);
  const mouthFrownGeo = track(new THREE.TubeGeometry(frownCurve, 16, 0.007, 8, false));
  const mouthFrown = new THREE.Mesh(mouthFrownGeo, materials.mouth);
  mouthFrown.visible = false;
  head.add(mouthFrown);

  const mouthCoughGeo = track(new THREE.TorusGeometry(0.017, 0.006, 10, 18));
  const mouthCough = new THREE.Mesh(mouthCoughGeo, materials.mouth);
  mouthCough.position.set(0, -0.072, 0.178);
  mouthCough.visible = false;
  head.add(mouthCough);

  // Protective N95/FFP2 Mask Assembly (animates in when AQI > 100 or toggled)
  const maskGroup = new THREE.Group();
  maskGroup.position.set(0, -0.052, 0.152);
  head.add(maskGroup);

  const maskCupGeo = track(
    new THREE.SphereGeometry(0.105, 18, 14, -Math.PI * 0.35, Math.PI * 0.7, Math.PI * 0.25, Math.PI * 0.52),
  );
  const maskCup = new THREE.Mesh(maskCupGeo, materials.maskFabric);
  maskCup.rotation.y = -Math.PI / 2;
  maskCup.scale.set(0.98, 1.04, 1.06);
  maskCup.position.set(0, 0, -0.036);
  maskGroup.add(maskCup);

  const noseClipGeo = track(new THREE.BoxGeometry(0.044, 0.008, 0.012));
  const noseClip = new THREE.Mesh(noseClipGeo, materials.maskClip);
  noseClip.position.set(0, 0.045, 0.058);
  maskGroup.add(noseClip);

  const strapGeo = track(new THREE.TorusGeometry(0.098, 0.004, 6, 18, Math.PI * 0.72));
  for (const side of [-1, 1]) {
    const strap = new THREE.Mesh(strapGeo, materials.maskClip);
    strap.rotation.y = side * (Math.PI / 2);
    strap.rotation.z = Math.PI * 0.15;
    strap.position.set(side * 0.07, 0.012, -0.07);
    maskGroup.add(strap);
  }
  maskGroup.scale.setScalar(0.001);
  maskGroup.visible = false;

  enableShadows(root);
  contactShadow.castShadow = false;
  contactShadow.receiveShadow = false;

  // Dedicated raycast proxy box on layer 1 for crisp pointer clicks
  const proxyGeo = track(new THREE.BoxGeometry(0.8, 1.75, 0.55));
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const raycastProxy = new THREE.Mesh(proxyGeo, proxyMat);
  raycastProxy.position.set(0, 0.88, 0);
  raycastProxy.layers.set(1);
  root.add(raycastProxy);

  return {
    root,
    pelvis,
    torso,
    neck,
    head,
    hairFlow,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    leftEyelid: leftEye.eyelid,
    rightEyelid: rightEye.eyelid,
    leftBrow: leftEye.brow,
    rightBrow: rightEye.brow,
    mouthSmile,
    mouthFrown,
    mouthCough,
    maskGroup,
    raycastProxy,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      proxyMat.dispose();
    },
  };
}
