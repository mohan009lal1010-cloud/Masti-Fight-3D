import * as THREE from 'three';
import { ArenaId } from '../../types/game';
import { createArenaFloorTexture } from './textures';

export interface ArenaBuildResult {
  group: THREE.Group;
  dispose: () => void;
}

export function buildArenaEnvironment(
  arenaId: ArenaId,
  maxAnisotropy: number,
): ArenaBuildResult {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Floor texture & main ground
  const floorTex = track(createArenaFloorTexture(arenaId, maxAnisotropy));
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: arenaId === 'office' ? 0.35 : 0.78,
      metalness: arenaId === 'office' ? 0.12 : 0.02,
    }),
  );

  // Extended terrain so outdoor arenas never look like floating rectangles
  const groundSize = arenaId === 'indian_home' || arenaId === 'office' ? 32 : 90;
  if (arenaId !== 'indian_home' && arenaId !== 'office') {
    floorTex.repeat.set(14, 14);
  }
  const ground = new THREE.Mesh(
    track(new THREE.PlaneGeometry(groundSize, groundSize)),
    floorMat,
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Subtle playable arena ring boundary (radius 10.5m)
  const ringMat = track(
    new THREE.MeshStandardMaterial({
      color:
        arenaId === 'indian_home'
          ? '#EA580C'
          : arenaId === 'garden'
            ? '#FEF08A'
            : arenaId === 'playground'
              ? '#FFFFFF'
              : arenaId === 'office'
                ? '#3B82F6'
                : '#F43F5E',
      roughness: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const arenaRing = new THREE.Mesh(
    track(new THREE.RingGeometry(10.35, 10.7, 48)),
    ringMat,
  );
  arenaRing.rotation.x = -Math.PI / 2;
  arenaRing.position.y = 0.02;
  arenaRing.receiveShadow = true;
  group.add(arenaRing);

  // Helper for trees / shrubs / pillars
  const woodMat = track(new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.85 }));
  const leafMat = track(new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.82 }));
  const stoneMat = track(new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.7 }));

  if (arenaId === 'indian_home') {
    // Cozy Indian living room & courtyard backdrop
    const wallMat = track(new THREE.MeshStandardMaterial({ color: '#FDE68A', roughness: 0.85 }));
    const trimMat = track(new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.6 }));
    const rugMat = track(new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.92 }));
    const cushionMat = track(new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.78 }));

    // Center woven darri/rug (offset >= 0.02 on Y)
    const rug = new THREE.Mesh(track(new THREE.BoxGeometry(11, 0.05, 8)), rugMat);
    rug.position.y = 0.025;
    rug.receiveShadow = true;
    group.add(rug);

    // Back wall with archways (at z = -14)
    const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(32, 7.5, 0.8)), wallMat);
    backWall.position.set(0, 3.75, -14);
    backWall.receiveShadow = true;
    group.add(backWall);

    // Side walls
    [-16, 16].forEach((x) => {
      const sideWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.8, 7.5, 32)), wallMat);
      sideWall.position.set(x, 3.75, 0);
      group.add(sideWall);
    });

    // Decorative wooden sofa & table along perimeter
    const sofaBase = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 0.9, 1.8)), woodMat);
    sofaBase.position.set(0, 0.45, -12.4);
    sofaBase.castShadow = true;
    const sofaBack = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 1.4, 0.45)), cushionMat);
    sofaBack.position.set(0, 1.15, -13.1);
    const sofaSeat = new THREE.Mesh(track(new THREE.BoxGeometry(5.2, 0.3, 1.5)), cushionMat);
    sofaSeat.position.set(0, 1.0, -12.35);
    group.add(sofaBase, sofaBack, sofaSeat);

    // Decorative terracotta pots & indoor plants in corners
    const potMat = track(new THREE.MeshStandardMaterial({ color: '#C2410C', roughness: 0.7 }));
    [
      [-12, -12],
      [12, -12],
      [-12, 11],
      [12, 11],
    ].forEach(([px, pz]) => {
      const pot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.6, 0.4, 1.1, 12)), potMat);
      pot.position.set(px, 0.55, pz);
      pot.castShadow = true;
      const plant = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.9, 0)), leafMat);
      plant.position.set(px, 1.55, pz);
      plant.castShadow = true;
      const pillar = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 6.5, 1.1)), trimMat);
      pillar.position.set(px * 1.18, 3.25, pz * 1.12);
      group.add(pot, plant, pillar);
    });
  } else if (arenaId === 'garden') {
    // Beautiful Garden — lush trees, flower bushes, park bench, central water fountain ring
    const flowerPink = track(new THREE.MeshStandardMaterial({ color: '#EC4899', roughness: 0.65 }));
    const flowerYellow = track(new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.65 }));
    const waterMat = track(
      new THREE.MeshStandardMaterial({ color: '#38BDF8', roughness: 0.15, metalness: 0.2 }),
    );

    // Outer tree perimeter (natural outdoor boundary)
    const treeCount = 16;
    for (let i = 0; i < treeCount; i++) {
      const angle = (i / treeCount) * Math.PI * 2;
      const radius = 15 + (i % 3) * 3.5;
      const tx = Math.cos(angle) * radius;
      const tz = Math.sin(angle) * radius;

      const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.35, 0.48, 3.4, 8)), woodMat);
      trunk.position.set(tx, 1.7, tz);
      trunk.castShadow = true;

      const canopy = new THREE.Mesh(
        track(new THREE.DodecahedronGeometry(1.8 + (i % 2) * 0.4, 1)),
        leafMat,
      );
      canopy.position.set(tx, 4.1, tz);
      canopy.castShadow = true;
      group.add(trunk, canopy);

      // Flower bushes closer to arena ring
      const bx = Math.cos(angle + 0.18) * 12.2;
      const bz = Math.sin(angle + 0.18) * 12.2;
      const bush = new THREE.Mesh(track(new THREE.SphereGeometry(0.8, 10, 8)), leafMat);
      bush.position.set(bx, 0.5, bz);
      const blossom = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.28, 8, 8)),
        i % 2 === 0 ? flowerPink : flowerYellow,
      );
      blossom.position.set(bx, 1.15, bz);
      group.add(bush, blossom);
    }

    // Romantic garden archways on north & south
    [-12.5, 12.5].forEach((z) => {
      const arch = new THREE.Mesh(track(new THREE.TorusGeometry(3.4, 0.28, 8, 20, Math.PI)), stoneMat);
      arch.position.set(0, 2.2, z);
      const colL = new THREE.Mesh(track(new THREE.CylinderGeometry(0.3, 0.35, 2.4, 10)), stoneMat);
      colL.position.set(-3.4, 1.2, z);
      const colR = colL.clone();
      colR.position.set(3.4, 1.2, z);
      group.add(arch, colL, colR);
    });

    // Decorative corner fountain basin
    const basin = new THREE.Mesh(track(new THREE.CylinderGeometry(2.1, 2.3, 0.65, 18)), stoneMat);
    basin.position.set(-12.5, 0.32, -8);
    const water = new THREE.Mesh(track(new THREE.CylinderGeometry(1.8, 1.8, 0.1, 18)), waterMat);
    water.position.set(-12.5, 0.66, -8);
    group.add(basin, water);
  } else if (arenaId === 'playground') {
    // Neighborhood Playground — slide, swing frame, hedges, colorful cones
    const redMat = track(new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.45 }));
    const blueMat = track(new THREE.MeshStandardMaterial({ color: '#2563EB', roughness: 0.45 }));
    const yellowMat = track(new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.45 }));

    // Swing frame on left perimeter
    const swingFrame = new THREE.Group();
    swingFrame.position.set(-13.2, 0, -4);
    const bar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.14, 5.2, 8)), redMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.y = 4.2;
    swingFrame.add(bar);
    [-2.4, 2.4].forEach((z) => {
      const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.18, 4.5, 8)), blueMat);
      leg.position.set(0, 2.1, z);
      swingFrame.add(leg);
    });
    group.add(swingFrame);

    // Colorful slide on right perimeter
    const slideLadder = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 3.4, 1.2)), yellowMat);
    slideLadder.position.set(13.2, 1.7, -5);
    const slideChute = new THREE.Mesh(track(new THREE.BoxGeometry(1.2, 0.25, 4.2)), redMat);
    slideChute.position.set(13.2, 1.6, -2.5);
    slideChute.rotation.x = 0.65;
    group.add(slideLadder, slideChute);

    // Perimeter hedges & neighborhood trees
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2;
      const px = Math.cos(angle) * 16.5;
      const pz = Math.sin(angle) * 16.5;
      const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.42, 3.0, 8)), woodMat);
      trunk.position.set(px, 1.5, pz);
      const leaves = new THREE.Mesh(track(new THREE.SphereGeometry(1.7, 10, 8)), leafMat);
      leaves.position.set(px, 3.7, pz);
      group.add(trunk, leaves);
    }
  } else if (arenaId === 'office') {
    // Modern Office — glass partitions, conference desks, office chairs, potted plants
    const wallMat = track(new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.7 }));
    const glassMat = track(
      new THREE.MeshStandardMaterial({
        color: '#93C5FD',
        transparent: true,
        opacity: 0.35,
        roughness: 0.15,
        metalness: 0.2,
      }),
    );
    const deskMat = track(new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.4, metalness: 0.3 }));
    const screenMat = track(
      new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#0284C7', emissiveIntensity: 0.4 }),
    );

    const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(32, 8, 0.6)), wallMat);
    backWall.position.set(0, 4, -14.5);
    group.add(backWall);

    // Glass partition windows along back
    const glassPanel = new THREE.Mesh(track(new THREE.BoxGeometry(24, 4.5, 0.15)), glassMat);
    glassPanel.position.set(0, 3.2, -13.8);
    group.add(glassPanel);

    // Office desks & monitors around perimeter
    [
      [-10.5, -11.5],
      [10.5, -11.5],
      [-12.5, 5],
      [12.5, 5],
    ].forEach(([dx, dz]) => {
      const desk = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 1.0, 1.6)), deskMat);
      desk.position.set(dx, 0.5, dz);
      desk.castShadow = true;
      const monitor = new THREE.Mesh(track(new THREE.BoxGeometry(1.2, 0.75, 0.1)), screenMat);
      monitor.position.set(dx, 1.45, dz);
      group.add(desk, monitor);
    });

    // Potted office plants
    [
      [-13, -12],
      [13, -12],
      [0, -12.5],
    ].forEach(([px, pz]) => {
      const planter = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.45, 1.0, 12)), stoneMat);
      planter.position.set(px, 0.5, pz);
      const foliage = new THREE.Mesh(track(new THREE.ConeGeometry(0.85, 2.1, 8)), leafMat);
      foliage.position.set(px, 1.9, pz);
      group.add(planter, foliage);
    });
  } else {
    // Fun Playground Arena — Giant toy blocks, hoop, colorful towers
    const blockColors = ['#EF4444', '#FACC15', '#22C55E', '#A855F7', '#F97316'];
    const blockMats = blockColors.map((c) =>
      track(new THREE.MeshStandardMaterial({ color: c, roughness: 0.48, metalness: 0.08 })),
    );

    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const dist = 13.5 + (i % 2) * 2.2;
      const bx = Math.cos(angle) * dist;
      const bz = Math.sin(angle) * dist;
      const h = 2.0 + (i % 3) * 1.4;
      const block = new THREE.Mesh(
        track(new THREE.BoxGeometry(2.2, h, 2.2)),
        blockMats[i % blockMats.length],
      );
      block.position.set(bx, h / 2, bz);
      block.rotation.y = angle;
      block.castShadow = true;
      block.receiveShadow = true;
      group.add(block);

      // Toy stud on top
      const stud = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.65, 0.65, 0.35, 12)),
        blockMats[(i + 1) % blockMats.length],
      );
      stud.position.set(bx, h + 0.17, bz);
      group.add(stud);
    }
  }

  return {
    group,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
