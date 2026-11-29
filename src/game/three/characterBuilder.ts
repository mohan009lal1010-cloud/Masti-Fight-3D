import * as THREE from 'three';
import { CharacterProfile } from '../../types/game';

export interface FighterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  shieldMesh: THREE.Mesh;
  contactShadow: THREE.Mesh;
  propeller?: THREE.Group;
}

export function buildCartoonFighter(
  profile: CharacterProfile,
  shadowTexture: THREE.Texture,
): FighterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const { colors, accessory, scale } = profile;

  // Grounded radial contact shadow (prevents floating appearance)
  const shadowGeo = new THREE.PlaneGeometry(1.7, 1.7);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  // Materials with clear roughness/metalness contrast
  const skinMat = new THREE.MeshStandardMaterial({
    color: colors.skin,
    roughness: 0.68,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: colors.hair,
    roughness: 0.85,
    metalness: 0.05,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: colors.shirt,
    roughness: 0.82,
    metalness: 0.04,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: colors.pants,
    roughness: 0.88,
    metalness: 0.02,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: colors.accent,
    roughness: 0.45,
    metalness: 0.18,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: colors.shoes,
    roughness: 0.35,
    metalness: 0.12,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: '#E2E8F0',
    roughness: 0.22,
    metalness: 0.88,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.3,
    metalness: 0.0,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: '#0F172A',
    roughness: 0.35,
    metalness: 0.1,
  });

  // --- LEGS (Pivoted at hip y = 0.92) ---
  const createLeg = (xOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.92, 0);

    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.17, 0.42, 6, 12),
      pantsMat,
    );
    thigh.position.y = -0.34;
    thigh.castShadow = true;
    legPivot.add(thigh);

    // Chunky cartoon shoe
    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.2, 0.5),
      shoeMat,
    );
    shoe.position.set(0, -0.82, 0.09);
    shoe.castShadow = true;
    legPivot.add(shoe);

    // Shoe sole trim
    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.06, 0.52),
      whiteMat,
    );
    sole.position.set(0, -0.89, 0.09);
    legPivot.add(sole);

    return legPivot;
  };

  const leftLegPivot = createLeg(-0.22);
  const rightLegPivot = createLeg(0.22);
  bodyPivot.add(leftLegPivot, rightLegPivot);

  // --- TORSO GROUP (Pivoted at waist y = 0.95) ---
  const torso = new THREE.Group();
  torso.position.y = 0.95;
  bodyPivot.add(torso);

  // Pelvis / Belt
  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.33, 0.24, 14),
    pantsMat,
  );
  pelvis.position.y = 0.08;
  pelvis.castShadow = true;
  torso.add(pelvis);

  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.365, 0.365, 0.08, 14),
    accentMat,
  );
  belt.position.y = 0.17;
  torso.add(belt);

  // Chest / Shirt (bold cartoon barrel silhouette)
  const chest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.35, 0.72, 16),
    shirtMat,
  );
  chest.position.y = 0.54;
  chest.castShadow = true;
  torso.add(chest);

  // Collar / Neck
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.15, 0.18, 10),
    skinMat,
  );
  neck.position.y = 0.94;
  torso.add(neck);

  // --- ARMS (Pivoted at shoulders y = 0.80 inside torso) ---
  const createArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.5, 0.8, 0);

    const shoulder = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 12, 10),
      shirtMat,
    );
    shoulder.castShadow = true;
    armPivot.add(shoulder);

    const upperArm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.11, 0.38, 6, 10),
      shirtMat,
    );
    upperArm.position.y = -0.24;
    upperArm.castShadow = true;
    armPivot.add(upperArm);

    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.1, 0.25, 6, 10),
      skinMat,
    );
    forearm.position.set(0, -0.52, 0.08);
    forearm.rotation.x = -0.35;
    forearm.castShadow = true;
    armPivot.add(forearm);

    // Oversized cartoon fist for readable fighting punches!
    const fist = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 12),
      skinMat,
    );
    fist.position.set(0, -0.7, 0.18);
    fist.castShadow = true;
    armPivot.add(fist);

    // Wristband / Glove accent
    const wrist = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10),
      accentMat,
    );
    wrist.position.set(0, -0.6, 0.14);
    wrist.rotation.x = -0.35;
    armPivot.add(wrist);

    return armPivot;
  };

  const leftArmPivot = createArm(-1);
  const rightArmPivot = createArm(1);
  torso.add(leftArmPivot, rightArmPivot);

  // --- HEAD GROUP (Expressive Cartoon Face) ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.05, 0);
  torso.add(headGroup);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 18, 16),
    skinMat,
  );
  head.position.y = 0.28;
  head.scale.set(1.04, 1.08, 0.98);
  head.castShadow = true;
  headGroup.add(head);

  // Ears
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 8, 8),
      skinMat,
    );
    ear.position.set(side * 0.36, 0.26, 0);
    headGroup.add(ear);
  });

  // Big Expressive Cartoon Eyes
  [-1, 1].forEach((side) => {
    const sclera = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 10, 10),
      whiteMat,
    );
    sclera.scale.set(0.9, 1.15, 0.6);
    sclera.position.set(side * 0.13, 0.33, 0.31);
    headGroup.add(sclera);

    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 8, 8),
      darkMat,
    );
    pupil.position.set(side * 0.13, 0.33, 0.355);
    headGroup.add(pupil);

    // Eyebrow
    const brow = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.038, 0.04),
      hairMat,
    );
    brow.position.set(side * 0.13, 0.44, 0.33);
    brow.rotation.z = side * -0.14;
    headGroup.add(brow);
  });

  // Cartoon Nose
  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 8, 8),
    skinMat,
  );
  nose.position.set(0, 0.24, 0.36);
  headGroup.add(nose);

  // Grin / Mouth
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.045, 0.04),
    darkMat,
  );
  mouth.position.set(0, 0.13, 0.335);
  headGroup.add(mouth);

  // Hair Crown Base
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.375, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
  );
  hairCap.position.y = 0.31;
  hairCap.rotation.x = -0.18;
  headGroup.add(hairCap);

  // --- CHARACTER-SPECIFIC OUTFIT & ACCESSORIES ---
  let propeller: THREE.Group | undefined;

  if (accessory === 'mustache_glasses') {
    // Husband: natural brown irises and eye highlights
    const irisMat = new THREE.MeshStandardMaterial({
      color: '#713F12',
      roughness: 0.3,
    });

    const eyeShineMat = new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
    });

    [-1, 1].forEach((side) => {
      const iris = new THREE.Mesh(
        new THREE.SphereGeometry(0.027, 12, 10),
        irisMat,
      );
      iris.position.set(side * 0.13, 0.33, 0.393);
      headGroup.add(iris);

      const shine = new THREE.Mesh(
        new THREE.SphereGeometry(0.009, 8, 8),
        eyeShineMat,
      );
      shine.position.set(side * 0.13 - 0.008, 0.343, 0.417);
      headGroup.add(shine);

      // Natural-looking hair sideburns
      const sideburn = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.045, 0.13, 4, 8),
        hairMat,
      );
      sideburn.position.set(side * 0.335, 0.22, 0.08);
      sideburn.rotation.z = side * -0.12;
      headGroup.add(sideburn);
    });

    // Husband: side-swept front hairstyle
    const frontHair = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 14, 12),
      hairMat,
    );
    frontHair.scale.set(1.35, 0.55, 0.8);
    frontHair.position.set(-0.10, 0.55, 0.24);
    frontHair.rotation.z = -0.28;
    frontHair.castShadow = true;
    headGroup.add(frontHair);

    const hairLock = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 12, 10),
      hairMat,
    );
    hairLock.scale.set(1.2, 0.55, 0.8);
    hairLock.position.set(0.08, 0.57, 0.25);
    hairLock.rotation.z = 0.18;
    headGroup.add(hairLock);

    // Handlebar mustache
    [-1, 1].forEach((side) => {
      const stache = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.032, 0.1, 4, 8),
        hairMat,
      );
      stache.rotation.z = side * 1.15;
      stache.position.set(side * 0.075, 0.185, 0.36);
      headGroup.add(stache);
    });
    // Round spectacles
    [-1, 1].forEach((side) => {
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.095, 0.014, 8, 16),
        metalMat,
      );
      rim.position.set(side * 0.13, 0.33, 0.37);
      headGroup.add(rim);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.015, 0.015), metalMat);
    bridge.position.set(0, 0.33, 0.37);
    headGroup.add(bridge);
    // Vest stripe
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.66, 0.45), accentMat);
    vest.position.set(0, 0.54, -0.02);

    torso.add(vest);

    // Husband shirt details: collar, buttons and chest pocket
    const shirtButtonMat = new THREE.MeshStandardMaterial({
      color: '#F8FAFC',
      roughness: 0.35,
      metalness: 0.05,
    });

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.025, 8, 20),
      whiteMat,
    );
    collar.position.set(0, 0.89, 0.015);
    collar.rotation.x = Math.PI / 2;
    torso.add(collar);

    // Four small shirt buttons
    for (let i = 0; i < 4; i++) {
      const button = new THREE.Mesh(
        new THREE.SphereGeometry(0.025, 8, 8),
        shirtButtonMat,
      );
      button.position.set(0, 0.38 + i * 0.12, 0.395);
      button.scale.set(1, 1, 0.4);
      torso.add(button);
    }

    // Front shirt pocket and its flap
    const pocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.16, 0.025),
      shirtMat,
    );
    pocket.position.set(0.22, 0.62, 0.345);
    torso.add(pocket);

    const pocketFlap = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.035, 0.03),
      accentMat,
    );
    pocketFlap.position.set(0.22, 0.70, 0.36);
    torso.add(pocketFlap);

  } else if (accessory === 'belan_bun') {
    // Hair bun + flower gajra
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), hairMat);
    bun.position.set(0, 0.58, -0.25);
    headGroup.add(bun);
    const gajra = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.035, 8, 14),
      whiteMat,
    );
    gajra.position.set(0, 0.56, -0.22);
    gajra.rotation.x = Math.PI / 3;
    headGroup.add(gajra);
    // Bindi
    const bindi = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), accentMat);
    bindi.position.set(0, 0.41, 0.355);
    headGroup.add(bindi);
    // Saree diagonal drape
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.8, 0.48), accentMat);
    sash.position.set(0.04, 0.52, 0.02);
    sash.rotation.z = 0.45;
    torso.add(sash);
    // Comedic Rolling Pin (Belan) in right hand!
    const woodMat = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.55 });
    const belan = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.72, 10),
      woodMat,
    );
    belan.rotation.x = Math.PI / 2;
    belan.position.set(0, -0.7, 0.34);
    belan.castShadow = true;
    rightArmPivot.add(belan);
  } else if (accessory === 'cap_shades') {
    // Backwards baseball cap
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      accentMat,
    );
    capDome.position.y = 0.35;
    headGroup.add(capDome);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.32), accentMat);
    brim.position.set(0, 0.42, -0.34);
    brim.rotation.x = -0.15;
    headGroup.add(brim);
    // Cool dark shades
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.1), darkMat);
    shades.position.set(0, 0.33, 0.36);
    headGroup.add(shades);
  } else if (accessory === 'scarf_ponytail') {
    // High ponytail
    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.55, 10),
      hairMat,
    );
    tail.position.set(0, 0.44, -0.38);
    tail.rotation.x = -0.75;
    headGroup.add(tail);
    // Stylish neck scarf
    const scarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.08, 8, 16),
      accentMat,
    );
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.92;
    torso.add(scarf);
  } else if (accessory === 'headband_spiky') {
    // Headband + spikes
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.365, 0.045, 8, 18),
      accentMat,
    );
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.44;
    headGroup.add(band);
    for (let i = -2; i <= 2; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 6), hairMat);
      spike.position.set(i * 0.11, 0.66, 0.06);
      spike.rotation.z = -i * 0.18;
      headGroup.add(spike);
    }
  } else if (accessory === 'pigtails_ribbon') {
    [-1, 1].forEach((side) => {
      const pig = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), hairMat);
      pig.position.set(side * 0.42, 0.42, -0.08);
      headGroup.add(pig);
      const bow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.06), accentMat);
      bow.position.set(side * 0.36, 0.52, -0.05);
      headGroup.add(bow);
    });
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.48, 0.34, 14),
      pantsMat,
    );
    skirt.position.y = 0.15;
    torso.add(skirt);
  } else if (accessory === 'tie_briefcase') {
    // Stern boss tie + golden wristwatch
    const tie = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.45, 4), accentMat);
    tie.rotation.z = Math.PI;
    tie.position.set(0, 0.56, 0.41);
    torso.add(tie);
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.26, 0.12, 12),
      whiteMat,
    );
    collar.position.y = 0.88;
    torso.add(collar);
    // Gold watch on left wrist
    const watch = new THREE.Mesh(
      new THREE.TorusGeometry(0.12, 0.028, 8, 12),
      new THREE.MeshStandardMaterial({ color: '#FACC15', metalness: 0.9, roughness: 0.2 }),
    );
    watch.position.set(0, -0.58, 0.13);
    watch.rotation.x = Math.PI / 2;
    leftArmPivot.add(watch);
  } else if (accessory === 'crooked_tie_id') {
    // Crooked tie + ID lanyard
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.05), accentMat);
    tie.position.set(0.05, 0.58, 0.4);
    tie.rotation.z = 0.22;
    torso.add(tie);
    const idCard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.03), whiteMat);
    idCard.position.set(-0.2, 0.54, 0.38);
    torso.add(idCard);
  } else if (accessory === 'propeller_backpack') {
    // Bright cap + spinning propeller
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      accentMat,
    );
    cap.position.y = 0.36;
    headGroup.add(cap);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.28), shoeMat);
    brim.position.set(0, 0.42, 0.3);
    headGroup.add(brim);

    propeller = new THREE.Group();
    propeller.position.set(0, 0.76, 0);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.025, 0.07), whiteMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.45), accentMat);
    propeller.add(blade1, blade2);
    headGroup.add(propeller);

    // Colorful backpack
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.56, 0.28), accentMat);
    pack.position.set(0, 0.56, -0.42);
    pack.castShadow = true;
    torso.add(pack);
  }

  // --- BLOCK SHIELD DOME (visible when blocking) ---
  const shieldGeo = new THREE.SphereGeometry(1.15, 16, 12);
  const shieldMat = new THREE.MeshStandardMaterial({
    color: '#38BDF8',
    transparent: true,
    opacity: 0.28,
    roughness: 0.15,
    metalness: 0.1,
    depthWrite: false,
  });
  const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
  shieldMesh.position.set(0, 1.2, 0.2);
  shieldMesh.visible = false;
  bodyPivot.add(shieldMesh);

  root.scale.setScalar(scale * 1.12); // BIG visible cartoon scale!

  return {
    root,
    bodyPivot,
    torso,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    shieldMesh,
    contactShadow,
    propeller,
  };
}
