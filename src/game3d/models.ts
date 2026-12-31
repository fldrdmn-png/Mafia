import * as THREE from 'three';
import type { RoomPlayerView } from '../../shared/types.ts';
import {
  createMahoganyTexture,
  createMarbleFloorTexture,
  createNameplateTexture,
  createRugTexture,
  createStainedGlassTexture,
} from './textures.ts';

export interface MansionAssets {
  floorMat: THREE.MeshStandardMaterial;
  rugMat: THREE.MeshStandardMaterial;
  mahoganyMat: THREE.MeshStandardMaterial;
  wallMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshPhysicalMaterial;
  velvetRedMat: THREE.MeshStandardMaterial;
  obsidianSuitMat: THREE.MeshStandardMaterial;
  ivoryShirtMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  stainedGlassMat: THREE.MeshStandardMaterial;
  flameMat: THREE.MeshBasicMaterial;
  disposables: Array<{ dispose: () => void }>;
}

export function createMansionAssets(maxAniso: number): MansionAssets {
  const marbleTex = createMarbleFloorTexture(maxAniso);
  const mahoganyTex = createMahoganyTexture(maxAniso);
  const rugTex = createRugTexture(maxAniso);
  const glassTex = createStainedGlassTexture(maxAniso);

  const floorMat = new THREE.MeshStandardMaterial({
    map: marbleTex,
    roughness: 0.24,
    metalness: 0.18,
  });
  const rugMat = new THREE.MeshStandardMaterial({
    map: rugTex,
    roughness: 0.92,
    metalness: 0.02,
  });
  const mahoganyMat = new THREE.MeshStandardMaterial({
    map: mahoganyTex,
    roughness: 0.34,
    metalness: 0.08,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x161418,
    roughness: 0.85,
    metalness: 0.04,
  });
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xc9a24d,
    roughness: 0.22,
    metalness: 0.92,
    clearcoat: 0.4,
  });
  const velvetRedMat = new THREE.MeshStandardMaterial({
    color: 0x4f1318,
    roughness: 0.88,
    metalness: 0.04,
  });
  const obsidianSuitMat = new THREE.MeshStandardMaterial({
    color: 0x121216,
    roughness: 0.72,
    metalness: 0.08,
  });
  const ivoryShirtMat = new THREE.MeshStandardMaterial({
    color: 0xe7e0d0,
    roughness: 0.65,
    metalness: 0.02,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc7a384,
    roughness: 0.62,
    metalness: 0.02,
  });
  const stainedGlassMat = new THREE.MeshStandardMaterial({
    map: glassTex,
    emissive: new THREE.Color(0x28456e),
    emissiveMap: glassTex,
    emissiveIntensity: 1.15,
    roughness: 0.18,
    metalness: 0.15,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffc96b,
  });

  return {
    floorMat,
    rugMat,
    mahoganyMat,
    wallMat,
    goldMat,
    velvetRedMat,
    obsidianSuitMat,
    ivoryShirtMat,
    skinMat,
    stainedGlassMat,
    flameMat,
    disposables: [
      marbleTex,
      mahoganyTex,
      rugTex,
      glassTex,
      floorMat,
      rugMat,
      mahoganyMat,
      wallMat,
      goldMat,
      velvetRedMat,
      obsidianSuitMat,
      ivoryShirtMat,
      skinMat,
      stainedGlassMat,
      flameMat,
    ],
  };
}

export function buildMansionHall(assets: MansionAssets): {
  group: THREE.Group;
  flames: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const flames: THREE.Mesh[] = [];

  // Marble floor
  const floorGeo = new THREE.CircleGeometry(18, 64);
  const floor = new THREE.Mesh(floorGeo, assets.floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Persian council rug (offset +0.025 to prevent Z-fighting)
  const rugGeo = new THREE.CylinderGeometry(7.8, 7.8, 0.03, 64);
  const rug = new THREE.Mesh(rugGeo, assets.rugMat);
  rug.position.y = 0.025;
  rug.receiveShadow = true;
  group.add(rug);

  // Octagonal hall enclosure walls
  const wallSides = 8;
  const wallRadius = 15.2;
  const wallHeight = 9.5;
  const wallWidth = 2 * wallRadius * Math.tan(Math.PI / wallSides) + 0.5;
  const wallGeo = new THREE.BoxGeometry(wallWidth, wallHeight, 0.45);
  const wainscotGeo = new THREE.BoxGeometry(wallWidth - 0.1, 2.3, 0.55);
  const corniceGeo = new THREE.BoxGeometry(wallWidth, 0.35, 0.72);

  for (let i = 0; i < wallSides; i++) {
    const angle = (i / wallSides) * Math.PI * 2;
    const panel = new THREE.Group();
    panel.position.set(Math.sin(angle) * wallRadius, 0, Math.cos(angle) * wallRadius);
    panel.rotation.y = angle + Math.PI;

    const wall = new THREE.Mesh(wallGeo, assets.wallMat);
    wall.position.y = wallHeight / 2;
    wall.receiveShadow = true;
    panel.add(wall);

    const wainscot = new THREE.Mesh(wainscotGeo, assets.mahoganyMat);
    wainscot.position.y = 1.15;
    panel.add(wainscot);

    const goldTrim = new THREE.Mesh(corniceGeo, assets.goldMat);
    goldTrim.position.y = 2.32;
    panel.add(goldTrim);

    // Arched stained glass moonlight windows on alternate walls
    if (i % 2 === 0) {
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 5.2, 0.2), assets.goldMat);
      winFrame.position.set(0, 5.4, 0.28);
      panel.add(winFrame);
      const winPane = new THREE.Mesh(new THREE.PlaneGeometry(2.95, 4.75), assets.stainedGlassMat);
      winPane.position.set(0, 5.4, 0.4);
      panel.add(winPane);
    }

    // Grand fluted corner column
    const colAngle = angle + Math.PI / wallSides;
    const colX = Math.sin(colAngle) * (wallRadius - 0.55);
    const colZ = Math.cos(colAngle) * (wallRadius - 0.55);
    const colGroup = new THREE.Group();
    colGroup.position.set(colX, 0, colZ);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.7, 0.95), assets.mahoganyMat);
    plinth.position.y = 0.35;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 8.2, 16), assets.wallMat);
    shaft.position.y = 4.8;
    const capital = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.45, 0.92), assets.goldMat);
    capital.position.y = 8.95;
    colGroup.add(plinth, shaft, capital);
    group.add(colGroup);

    group.add(panel);
  }

  // Grand overhead brass chandelier
  const chandelier = new THREE.Group();
  chandelier.position.y = 6.2;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 12), assets.goldMat);
  rod.position.y = 1.6;
  const ringMain = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.08, 12, 48), assets.goldMat);
  ringMain.rotation.x = Math.PI / 2;
  chandelier.add(rod, ringMain);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const cx = Math.cos(a) * 2.2;
    const cz = Math.sin(a) * 2.2;
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.25, 10), assets.goldMat);
    holder.position.set(cx, 0.12, cz);
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.32, 10), assets.ivoryShirtMat);
    wax.position.set(cx, 0.38, cz);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.15, 8), assets.flameMat);
    flame.position.set(cx, 0.61, cz);
    chandelier.add(holder, wax, flame);
    flames.push(flame);
  }
  group.add(chandelier);

  return { group, flames };
}

export function buildCouncilTable(
  assets: MansionAssets,
  tableRadius: number,
): { group: THREE.Group; flames: THREE.Mesh[] } {
  const group = new THREE.Group();
  const flames: THREE.Mesh[] = [];

  // Pedestal base
  const baseDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(tableRadius * 0.52, tableRadius * 0.62, 0.18, 40),
    assets.mahoganyMat,
  );
  baseDisc.position.y = 0.09;
  baseDisc.receiveShadow = true;
  baseDisc.castShadow = true;
  group.add(baseDisc);

  // Brass foot ring
  const footRing = new THREE.Mesh(
    new THREE.TorusGeometry(tableRadius * 0.58, 0.045, 12, 48),
    assets.goldMat,
  );
  footRing.rotation.x = Math.PI / 2;
  footRing.position.y = 0.18;
  group.add(footRing);

  // Central carved pedestal column
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(tableRadius * 0.24, tableRadius * 0.34, 0.92, 24),
    assets.mahoganyMat,
  );
  pedestal.position.y = 0.64;
  pedestal.castShadow = true;
  group.add(pedestal);

  // Grand tabletop
  const topSlab = new THREE.Mesh(
    new THREE.CylinderGeometry(tableRadius, tableRadius - 0.12, 0.16, 64),
    assets.mahoganyMat,
  );
  topSlab.position.y = 1.12;
  topSlab.receiveShadow = true;
  topSlab.castShadow = true;
  group.add(topSlab);

  // Outer antique gold beveled rim
  const rim = new THREE.Mesh(new THREE.TorusGeometry(tableRadius, 0.045, 14, 64), assets.goldMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.15;
  group.add(rim);

  // Inner velvet baize inlay
  const inlay = new THREE.Mesh(
    new THREE.CylinderGeometry(tableRadius * 0.72, tableRadius * 0.72, 0.025, 48),
    assets.velvetRedMat,
  );
  inlay.position.y = 1.21;
  inlay.receiveShadow = true;
  group.add(inlay);

  const innerGoldRing = new THREE.Mesh(
    new THREE.TorusGeometry(tableRadius * 0.72, 0.022, 10, 64),
    assets.goldMat,
  );
  innerGoldRing.rotation.x = Math.PI / 2;
  innerGoldRing.position.y = 1.225;
  group.add(innerGoldRing);

  // Centerpiece brass candelabra (composite 9 parts)
  const candela = new THREE.Group();
  candela.position.y = 1.225;
  const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.1, 20), assets.goldMat);
  cBase.position.y = 0.05;
  const cStem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.72, 14), assets.goldMat);
  cStem.position.y = 0.42;
  candela.add(cBase, cStem);

  const armOffsets = [
    [0, 0.85, 0],
    [0.32, 0.7, 0],
    [-0.32, 0.7, 0],
    [0, 0.7, 0.32],
    [0, 0.7, -0.32],
  ];
  armOffsets.forEach(([x, y, z], idx) => {
    if (idx > 0) {
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(Math.abs(x) > 0 ? 0.34 : 0.04, 0.04, Math.abs(z) > 0 ? 0.34 : 0.04),
        assets.goldMat,
      );
      arm.position.set(x * 0.5, y - 0.1, z * 0.5);
      candela.add(arm);
    }
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.06, 10), assets.goldMat);
    cup.position.set(x, y - 0.04, z);
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 10), assets.ivoryShirtMat);
    candle.position.set(x, y + 0.1, z);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.13, 8), assets.flameMat);
    flame.position.set(x, y + 0.28, z);
    candela.add(cup, candle, flame);
    flames.push(flame);
  });
  group.add(candela);

  return { group, flames };
}

export interface PlayerSeatRig {
  userId: string;
  group: THREE.Group;
  hitBox: THREE.Mesh;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  plateTex: THREE.CanvasTexture;
  torsoGroup: THREE.Group;
}

export function buildSeatedPlayer(
  assets: MansionAssets,
  player: RoomPlayerView,
  seatAngle: number,
  seatRadius: number,
  tableRadius: number,
  isSelected: boolean,
  isTargetable: boolean,
  maxAniso: number,
): PlayerSeatRig {
  const group = new THREE.Group();
  const x = Math.sin(seatAngle) * seatRadius;
  const z = Math.cos(seatAngle) * seatRadius;
  group.position.set(x, 0, z);
  group.rotation.y = seatAngle + Math.PI; // face table center

  // Velvet chair (4 legs + seat + tall gilded backrest)
  const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.1, 0.64), assets.velvetRedMat);
  chairSeat.position.set(0, 0.6, 0);
  chairSeat.castShadow = true;
  group.add(chairSeat);

  const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.92, 0.1), assets.velvetRedMat);
  chairBack.position.set(0, 1.08, -0.28);
  chairBack.castShadow = true;
  group.add(chairBack);

  const backTrim = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.96, 0.04), assets.goldMat);
  backTrim.position.set(0, 1.08, -0.32);
  group.add(backTrim);

  [
    [-0.28, -0.26],
    [0.28, -0.26],
    [-0.28, 0.26],
    [0.28, 0.26],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.025, 0.58, 8), assets.mahoganyMat);
    leg.position.set(lx, 0.29, lz);
    group.add(leg);
  });

  // Composite Art-Deco Noir figure (coat torso, lapels, shirt, head, fedora)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.65, 0);

  if (player.alive) {
    // Coat body
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.78, 12), assets.obsidianSuitMat);
    torso.position.set(0, 0.44, 0);
    torso.castShadow = true;
    torsoGroup.add(torso);

    // Broad shoulders
    const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.18, 0.26), assets.obsidianSuitMat);
    shoulders.position.set(0, 0.76, -0.02);
    shoulders.castShadow = true;
    torsoGroup.add(shoulders);

    // Ivory shirt V-front & crimson tie
    const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.05), assets.ivoryShirtMat);
    shirt.position.set(0, 0.66, 0.22);
    torsoGroup.add(shirt);

    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.28, 0.06), assets.velvetRedMat);
    tie.position.set(0, 0.62, 0.235);
    torsoGroup.add(tie);

    // Head
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 14), assets.skinMat);
    head.position.set(0, 1.04, 0.02);
    head.castShadow = true;
    torsoGroup.add(head);

    // Classic Fedora hat (brim + crown + gold band)
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.025, 20), assets.obsidianSuitMat);
    brim.position.set(0, 1.15, 0.02);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.16, 0.14, 16), assets.obsidianSuitMat);
    crown.position.set(0, 1.22, 0.02);
    const hatBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.158, 0.162, 0.025, 16),
      player.isSpeaking ? assets.goldMat : assets.velvetRedMat,
    );
    hatBand.position.set(0, 1.175, 0.02);
    torsoGroup.add(brim, crown, hatBand);
  } else {
    // Eliminated state: folded obsidian cloak over chair (clearly shows out without revealing secret role)
    const cloak = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.14, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x221012, roughness: 0.9, metalness: 0.05 }),
    );
    cloak.position.set(0, 0.09, 0.04);
    torsoGroup.add(cloak);
  }

  group.add(torsoGroup);

  // Brass nameplate perched cleanly on the edge of the table in front of seat
  const plateDist = seatRadius - tableRadius + 0.18;
  const plateTex = createNameplateTexture(
    player.displayName,
    player.seatIndex + 1,
    player.alive,
    player.isSpeaking,
    maxAniso,
  );
  const plateMat = new THREE.MeshBasicMaterial({ map: plateTex });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.24), plateMat);
  plate.position.set(0, 1.32, Math.max(0.55, plateDist));
  plate.rotation.x = -0.35;
  group.add(plate);

  // Selection / Speaker / Target floor ring
  const ringColor = isSelected
    ? 0xc93b3b
    : player.isSpeaking
      ? 0xe8c97a
      : isTargetable
        ? 0x9c7d38
        : 0x3b352a;
  const ringMat = new THREE.MeshBasicMaterial({
    color: ringColor,
    transparent: true,
    opacity: isSelected || player.isSpeaking ? 0.9 : isTargetable ? 0.48 : 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.64, 32), ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.045;
  group.add(ringMesh);

  // Dedicated invisible raycast hitbox on layer 1
  const hitBox = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.58, 2.0, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitBox.position.set(0, 1.0, 0);
  hitBox.layers.set(1);
  hitBox.userData = { userId: player.userId };
  group.add(hitBox);

  return {
    userId: player.userId,
    group,
    hitBox,
    ringMesh,
    ringMat,
    plateTex,
    torsoGroup,
  };
}
