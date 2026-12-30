import * as THREE from 'three';
import type { ForestPathData } from './path';
import { ZONE_BY_ID, ZONE_COUNT } from './types';

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface FloraPerchAnchors {
  trunks: THREE.Vector3[];
  reeds: THREE.Vector3[];
  flowers: THREE.Vector3[];
  branches: THREE.Vector3[];
}

interface ActiveSplash {
  active: boolean;
  age: number;
  duration: number;
  origin: THREE.Vector3;
  scale: number;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  vels: Float32Array; // 18 droplets * 3
}

/**
 * Pooled Water-Entry / Exit Splash & Bessel-Ripple System:
 * Renders velocity-stretched ballistic droplet crowns (LineSegments) + expanding surface rings
 * whenever frogs, diving kingfishers, skimming terns, or whales break a water surface!
 */
export class WaterSplashSystem {
  readonly root = new THREE.Group();
  private readonly poolSize = 6;
  private readonly dropsPerSplash = 42;
  private splashes: ActiveSplash[] = [];
  private dropGeo: THREE.BufferGeometry;
  private dropMat: THREE.LineBasicMaterial;
  private dropPos: Float32Array;
  private dropCol: Float32Array;
  private ringGeo: THREE.RingGeometry;
  private rng = createRng(5519);

  constructor() {
    const totalDrops = this.poolSize * this.dropsPerSplash;
    this.dropPos = new Float32Array(totalDrops * 6);
    this.dropCol = new Float32Array(totalDrops * 6);
    this.dropGeo = new THREE.BufferGeometry();
    this.dropGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.dropPos, 3),
    );
    this.dropGeo.setAttribute(
      'color',
      new THREE.BufferAttribute(this.dropCol, 3),
    );
    this.dropMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lines = new THREE.LineSegments(this.dropGeo, this.dropMat);
    lines.frustumCulled = false;
    this.root.add(lines);

    this.ringGeo = new THREE.RingGeometry(0.76, 1.0, 24);
    this.ringGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < this.poolSize; i++) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xa6e8ff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(this.ringGeo, ringMat);
      ringMesh.visible = false;
      ringMesh.frustumCulled = false;
      this.root.add(ringMesh);
      this.splashes.push({
        active: false,
        age: 0,
        duration: 1.4,
        origin: new THREE.Vector3(),
        scale: 1,
        ringMesh,
        ringMat,
        vels: new Float32Array(this.dropsPerSplash * 3),
      });
    }
  }

  spawnSplash(x: number, y: number, z: number, scale = 1.0) {
    let slot = this.splashes.find((s) => !s.active);
    if (!slot) {
      slot = this.splashes.reduce((a, b) => (a.age > b.age ? a : b));
    }
    slot.active = true;
    slot.age = 0;
    slot.duration = 1.15 + scale * 0.35;
    slot.origin.set(x, y + 0.04, z);
    slot.scale = scale;
    slot.ringMesh.position.set(x, y + 0.06, z);
    slot.ringMesh.visible = true;

    for (let d = 0; d < this.dropsPerSplash; d++) {
      const ang = (d / this.dropsPerSplash) * Math.PI * 2 + this.rng() * 0.35;
      const horiz = (0.9 + this.rng() * 1.4) * scale;
      const up = (2.6 + this.rng() * 2.4) * Math.sqrt(scale);
      slot.vels[d * 3] = Math.cos(ang) * horiz;
      slot.vels[d * 3 + 1] = up;
      slot.vels[d * 3 + 2] = Math.sin(ang) * horiz;
    }
  }

  update(delta: number) {
    let dirty = false;
    const posAttr = this.dropGeo.attributes.position as THREE.BufferAttribute;
    const colAttr = this.dropGeo.attributes.color as THREE.BufferAttribute;

    for (let sIdx = 0; sIdx < this.splashes.length; sIdx++) {
      const sp = this.splashes[sIdx];
      if (!sp.active) continue;
      dirty = true;
      sp.age += delta;
      const t = sp.age / sp.duration;
      if (t >= 1) {
        sp.active = false;
        sp.ringMesh.visible = false;
        const base = sIdx * this.dropsPerSplash * 6;
        this.dropPos.fill(0, base, base + this.dropsPerSplash * 6);
        this.dropCol.fill(0, base, base + this.dropsPerSplash * 6);
        continue;
      }

      // Expanding Bessel-damped concentric surface ripple ring
      const ringRadius = (0.32 + t * 3.6) * sp.scale;
      sp.ringMesh.scale.setScalar(ringRadius);
      sp.ringMat.opacity = (1 - t) * (1 - t) * 0.64;

      // Fine air-dragged ballistic spray droplets: x = (v0/k)(1-e^-kt), y = v0y*t - 0.5*g*t^2
      const g = 9.81;
      const dragK = 1.15;
      const dragFactor = (1 - Math.exp(-dragK * sp.age)) / dragK;
      const expDrag = Math.exp(-dragK * sp.age);
      const fade = Math.max(0, 1 - t * 1.18);
      for (let d = 0; d < this.dropsPerSplash; d++) {
        const vx = sp.vels[d * 3];
        const vy = sp.vels[d * 3 + 1];
        const vz = sp.vels[d * 3 + 2];
        const px = sp.origin.x + vx * dragFactor;
        const py = sp.origin.y + vy * sp.age - 0.5 * g * sp.age * sp.age;
        const pz = sp.origin.z + vz * dragFactor;
        const idx = (sIdx * this.dropsPerSplash + d) * 2;
        if (py < sp.origin.y - 0.1 || fade <= 0.01) {
          posAttr.setXYZ(idx, 0, -999, 0);
          posAttr.setXYZ(idx + 1, 0, -999, 0);
          colAttr.setXYZ(idx, 0, 0, 0);
          colAttr.setXYZ(idx + 1, 0, 0, 0);
        } else {
          const dtTail = 0.022;
          posAttr.setXYZ(idx, px, py, pz);
          posAttr.setXYZ(
            idx + 1,
            px - vx * expDrag * dtTail,
            py - (vy - g * sp.age) * dtTail,
            pz - vz * expDrag * dtTail,
          );
          const bright = 1.25 * fade;
          colAttr.setXYZ(idx, 0.82 * bright, 0.94 * bright, 1.0 * bright);
          colAttr.setXYZ(idx + 1, 0.42 * bright, 0.66 * bright, 0.82 * bright);
        }
      }
    }

    if (dirty) {
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    }
  }

  dispose() {
    this.dropGeo.dispose();
    this.dropMat.dispose();
    this.ringGeo.dispose();
    for (const sp of this.splashes) sp.ringMat.dispose();
  }
}

/**
 * Ecological Interactions & 6 New Biome-Appropriate Bird / Insect Systems:
 * - 18 Multi-morph perching dragonflies (reeds, lily pads & water-skim)
 * - 8 Trunk-clinging & 16Hz drumming woodpeckers + falling bark-chip dust
 * - 6 Diving kingfishers (branch perch -> vertical plunge dive -> splash crown)
 * - 5 Thermal-soaring canyon hawks / golden eagles
 * - 6 Flower-hovering iridescent hummingbirds (38Hz wing blur at blooms)
 * - 6 Wave-skimming coastal terns (low wave banking + spray kicks)
 * - 6 Crescent-winged dusk swallows / nightjars
 */
export class EcologicalInteractionsSystem {
  readonly root = new THREE.Group();
  readonly splashes = new WaterSplashSystem();
  private disposables: { dispose: () => void }[] = [];
  private rng = createRng(9127);

  // 18 Multi-morph dragonflies (Emerald Darner, Sapphire Skimmer, Amber Clubtail)
  private dragonflies: {
    group: THREE.Group;
    foreWings: THREE.Mesh;
    hindWings: THREE.Mesh;
    pos: THREE.Vector3;
    target: THREE.Vector3;
    perchPos: THREE.Vector3;
    waterY: number;
    state: 'hover' | 'perched' | 'skim';
    timer: number;
    phase: number;
  }[] = [];

  // 8 Trunk-clinging & drumming woodpeckers
  private woodpeckers: {
    group: THREE.Group;
    headPivot: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    trunks: THREE.Vector3[];
    trunkIdx: number;
    climbH: number;
    state: 'climb' | 'drum' | 'fly';
    timer: number;
    flyStart: THREE.Vector3;
    flyEnd: THREE.Vector3;
    flyT: number;
    phase: number;
  }[] = [];

  // Falling bark-chip dust burst pool for woodpecker drumming
  private chipGeo: THREE.BufferGeometry;
  private chipPos: Float32Array;
  private chipVel: Float32Array;
  private chipLife: Float32Array;
  private chipCursor = 0;

  // 6 Diving kingfishers
  private kingfishers: {
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    perch: THREE.Vector3;
    waterPos: THREE.Vector3;
    state: 'perched' | 'dive' | 'rise';
    timer: number;
    t: number;
    phase: number;
  }[] = [];

  // 5 Thermal-soaring canyon hawks / golden eagles
  private hawks: {
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    center: THREE.Vector3;
    radius: number;
    angle: number;
    speed: number;
    baseY: number;
    phase: number;
  }[] = [];

  // 6 Flower-hovering hummingbirds
  private hummingbirds: {
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    blooms: THREE.Vector3[];
    bloomIdx: number;
    pos: THREE.Vector3;
    state: 'feed' | 'dart';
    timer: number;
    phase: number;
  }[] = [];

  // 6 Wave-skimming coastal terns
  private terns: {
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    center: THREE.Vector3;
    waterY: number;
    angle: number;
    radius: number;
    speed: number;
    phase: number;
    skimmed: boolean;
  }[] = [];

  // 6 Dusk swallows / nightjars
  private swallows: {
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    center: THREE.Vector3;
    angle: number;
    radius: number;
    speed: number;
    phase: number;
  }[] = [];

  constructor(pathData: ForestPathData, anchors: FloraPerchAnchors) {
    this.root.add(this.splashes.root);

    const track = <T extends { dispose: () => void }>(item: T): T => {
      this.disposables.push(item);
      return item;
    };

    const zonePt = (
      id: keyof typeof ZONE_BY_ID,
      frac: number,
      lat = 0,
    ): THREE.Vector3 => {
      const t = (ZONE_BY_ID[id].progressStart + frac / ZONE_COUNT) % 1;
      const pt = pathData.curve.getPointAt(t);
      const tang = pathData.curve.getTangentAt(t).normalize();
      const rx = -tang.z;
      const rz = tang.x;
      const x = pt.x + rx * lat;
      const z = pt.z + rz * lat;
      return new THREE.Vector3(x, pathData.getTerrainHeight(x, z), z);
    };

    // Shared curved airfoil bird wing helper
    const makeWingGeo = (span: number, chord: number) => {
      const sh = new THREE.Shape();
      sh.moveTo(0, chord * 0.45);
      sh.quadraticCurveTo(span * 0.45, chord * 0.6, span, -chord * 0.15);
      sh.quadraticCurveTo(span * 0.55, -chord * 0.48, 0, -chord * 0.35);
      sh.closePath();
      const g = new THREE.ShapeGeometry(sh, 5);
      g.rotateX(-Math.PI / 2);
      return track(g);
    };

    // === 1. 18 MULTI-MORPH PERCHING DRAGONFLIES (5 Water Biomes) ===
    const dfWingShape = new THREE.Shape();
    dfWingShape.moveTo(-0.24, 0);
    dfWingShape.quadraticCurveTo(-0.12, 0.036, 0, 0.008);
    dfWingShape.quadraticCurveTo(0.12, 0.036, 0.24, 0);
    dfWingShape.quadraticCurveTo(0.12, -0.024, 0, -0.008);
    dfWingShape.quadraticCurveTo(-0.12, -0.024, -0.24, 0);
    const dfWingGeo = track(
      new THREE.ShapeGeometry(dfWingShape, 5).rotateX(-Math.PI / 2),
    );
    const dfBodyGeo = track(
      new THREE.CylinderGeometry(0.014, 0.008, 0.36, 5).rotateX(Math.PI * 0.5),
    );
    const morphColors = [
      { body: 0x2de2c4, wing: 0x9efcf0 }, // Emerald Darner
      { body: 0x3da8ff, wing: 0xb2e2ff }, // Sapphire Skimmer
      { body: 0xf4a838, wing: 0xffe29c }, // Amber Clubtail
    ];
    const dfWaterCenters = [
      pathData.bayouCenter,
      pathData.willowCenter,
      pathData.lagoonCenter,
      pathData.jungleRiverCenter,
      pathData.waterfallCenter,
      pathData.quarryCenter,
    ];
    for (let i = 0; i < 18; i++) {
      const morph = morphColors[i % morphColors.length];
      const bMat = track(
        new THREE.MeshStandardMaterial({
          color: morph.body,
          emissive: morph.body,
          emissiveIntensity: 0.45,
          roughness: 0.3,
        }),
      );
      const wMat = track(
        new THREE.MeshBasicMaterial({
          color: morph.wing,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
        }),
      );
      const g = new THREE.Group();
      const body = new THREE.Mesh(dfBodyGeo, bMat);
      // Bulbous compound-eye head + muscular thorax bulge
      const dfHead = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.024, 6, 5).scale(1.25, 0.95, 0.9)),
        bMat,
      );
      dfHead.position.set(0, 0.004, 0.17);
      const dfThorax = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.026, 6, 5).scale(0.85, 1.0, 1.35)),
        bMat,
      );
      dfThorax.position.set(0, 0.006, 0.11);
      const fw = new THREE.Mesh(dfWingGeo, wMat);
      fw.position.set(0, 0.015, 0.04);
      const hw = new THREE.Mesh(dfWingGeo, wMat);
      hw.position.set(0, 0.012, -0.02);
      hw.scale.set(0.88, 1, 0.92);
      g.add(body, dfHead, dfThorax, fw, hw);

      const wc = dfWaterCenters[i % dfWaterCenters.length];
      const reedAnchor =
        anchors.reeds.length > 0 && i < anchors.reeds.length
          ? anchors.reeds[i % anchors.reeds.length]
              .clone()
              .add(new THREE.Vector3(0, 1.35, 0))
          : new THREE.Vector3(
              wc.x + (this.rng() - 0.5) * 14,
              wc.y + 1.15,
              wc.z + (this.rng() - 0.5) * 14,
            );
      g.position.copy(reedAnchor);
      this.root.add(g);
      this.dragonflies.push({
        group: g,
        foreWings: fw,
        hindWings: hw,
        pos: reedAnchor.clone(),
        target: reedAnchor.clone(),
        perchPos: reedAnchor.clone(),
        waterY: wc.y,
        state: i % 2 === 0 ? 'perched' : 'hover',
        timer: 1.2 + this.rng() * 2.4,
        phase: this.rng() * Math.PI * 2,
      });
    }

    // === 2. 8 TRUNK-CLINGING & 16Hz DRUMMING WOODPECKERS + BARK-CHIP DUST ===
    const wpBodyGeo = track(
      new THREE.SphereGeometry(0.11, 7, 6).scale(0.72, 1.35, 0.72),
    );
    const wpHeadGeo = track(new THREE.SphereGeometry(0.075, 6, 6));
    const wpBeakGeo = track(
      new THREE.ConeGeometry(0.018, 0.14, 5).rotateX(Math.PI * 0.5),
    );
    const wpWingGeo = makeWingGeo(0.28, 0.12);
    const wpBodyMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd8dce0,
        emissive: 0x3a4046,
        emissiveIntensity: 0.35,
        roughness: 0.8,
      }),
    );
    const wpCrestMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xe6382c,
        emissive: 0x8a1a12,
        emissiveIntensity: 0.55,
      }),
    );
    const wpWingMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x262c32,
        emissive: 0x1a2228,
        emissiveIntensity: 0.3,
        side: THREE.DoubleSide,
      }),
    );

    const wpZones: (keyof typeof ZONE_BY_ID)[] = [
      'pines',
      'redwood',
      'birch',
      'bamboo',
    ];
    for (let i = 0; i < 8; i++) {
      const zId = wpZones[i % wpZones.length];
      const trunks: THREE.Vector3[] = [];
      for (let k = 0; k < 3; k++) {
        const idx = (i * 3 + k) % Math.max(1, anchors.trunks.length);
        if (anchors.trunks.length > 0 && k === 0 && i < anchors.trunks.length) {
          trunks.push(anchors.trunks[idx].clone());
        } else {
          trunks.push(
            zonePt(
              zId,
              0.15 + k * 0.3 + this.rng() * 0.1,
              (k % 2 === 0 ? 1 : -1) * (4.5 + this.rng() * 4.5),
            ),
          );
        }
      }
      const g = new THREE.Group();
      const body = new THREE.Mesh(wpBodyGeo, wpBodyMat);
      // Stiff wedge prop-tail braced against the tree bark
      const propTail = new THREE.Mesh(
        track(
          new THREE.ConeGeometry(0.055, 0.22, 4)
            .scale(1.0, 1.0, 0.25)
            .rotateX(Math.PI),
        ),
        wpWingMat,
      );
      propTail.position.set(0, -0.2, -0.03);
      propTail.rotation.x = 0.22;
      const headPivot = new THREE.Group();
      headPivot.position.set(0, 0.16, 0.02);
      const head = new THREE.Mesh(wpHeadGeo, wpCrestMat);
      const beak = new THREE.Mesh(wpBeakGeo, wpBodyMat);
      beak.position.set(0, 0, 0.09);
      headPivot.add(head, beak);
      const lw = new THREE.Mesh(wpWingGeo, wpWingMat);
      const rw = new THREE.Mesh(wpWingGeo, wpWingMat);
      rw.scale.x = -1;
      g.add(body, propTail, headPivot, lw, rw);
      g.position.set(trunks[0].x, trunks[0].y + 2.4, trunks[0].z);
      this.root.add(g);

      this.woodpeckers.push({
        group: g,
        headPivot,
        leftWing: lw,
        rightWing: rw,
        trunks,
        trunkIdx: 0,
        climbH: 2.2 + this.rng() * 2.5,
        state: 'drum',
        timer: 1.5 + this.rng() * 2.5,
        flyStart: trunks[0].clone(),
        flyEnd: trunks[1].clone(),
        flyT: 0,
        phase: this.rng() * Math.PI * 2,
      });
    }

    // Falling bark-chip dust motes (32 tiny streaks)
    const chipCount = 32;
    this.chipPos = new Float32Array(chipCount * 6);
    this.chipVel = new Float32Array(chipCount * 3);
    this.chipLife = new Float32Array(chipCount);
    this.chipGeo = track(new THREE.BufferGeometry());
    this.chipGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.chipPos, 3),
    );
    const chipMat = track(
      new THREE.LineBasicMaterial({
        color: 0xc29e76,
        transparent: true,
        opacity: 0.85,
      }),
    );
    const chipLines = new THREE.LineSegments(this.chipGeo, chipMat);
    chipLines.frustumCulled = false;
    this.root.add(chipLines);

    // === 3. 6 DIVING KINGFISHERS (Cobalt-Turquoise Plunge Divers!) ===
    const kfBodyGeo = track(
      new THREE.SphereGeometry(0.11, 7, 6).scale(0.8, 0.72, 1.55),
    );
    const kfWingGeo = makeWingGeo(0.32, 0.13);
    const kfMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x26b4e8,
        emissive: 0x165e88,
        emissiveIntensity: 0.55,
        side: THREE.DoubleSide,
      }),
    );
    const kfCrestGeo = track(
      new THREE.ConeGeometry(0.05, 0.12, 5).rotateX(-0.6),
    );
    const kfBillGeo = track(
      new THREE.ConeGeometry(0.018, 0.22, 5).rotateX(Math.PI * 0.5),
    );
    const kfTailGeo = track(
      new THREE.ConeGeometry(0.05, 0.14, 4)
        .scale(1, 0.25, 1)
        .rotateX(-Math.PI * 0.5),
    );
    const kfBreastMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd87a3c,
        emissive: 0x4e260c,
        emissiveIntensity: 0.35,
      }),
    );
    const kfWaterCenters = [
      pathData.bayouCenter,
      pathData.willowCenter,
      pathData.jungleRiverCenter,
      pathData.waterfallCenter,
      pathData.quarryCenter,
    ];
    for (let i = 0; i < 6; i++) {
      const wc = kfWaterCenters[i % kfWaterCenters.length];
      const ang = this.rng() * Math.PI * 2;
      const perch = new THREE.Vector3(
        wc.x + Math.cos(ang) * 7.5,
        wc.y + 4.4 + this.rng() * 1.8,
        wc.z + Math.sin(ang) * 7.5,
      );
      const waterPos = new THREE.Vector3(
        wc.x + Math.cos(ang + 0.35) * 3.8,
        wc.y,
        wc.z + Math.sin(ang + 0.35) * 3.8,
      );
      const g = new THREE.Group();
      const body = new THREE.Mesh(kfBodyGeo, kfMat);
      const breast = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.08, 6, 5).scale(0.85, 0.72, 1.15)),
        kfBreastMat,
      );
      breast.position.set(0, -0.035, 0.04);
      const crest = new THREE.Mesh(kfCrestGeo, kfMat);
      crest.position.set(0, 0.09, 0.1);
      const bill = new THREE.Mesh(kfBillGeo, kfBreastMat);
      bill.position.set(0, 0.04, 0.24);
      const tail = new THREE.Mesh(kfTailGeo, kfMat);
      tail.position.set(0, 0.01, -0.19);
      const lw = new THREE.Mesh(kfWingGeo, kfMat);
      const rw = new THREE.Mesh(kfWingGeo, kfMat);
      rw.scale.x = -1;
      g.add(body, breast, crest, bill, tail, lw, rw);
      g.position.copy(perch);
      this.root.add(g);
      this.kingfishers.push({
        group: g,
        leftWing: lw,
        rightWing: rw,
        perch,
        waterPos,
        state: 'perched',
        timer: 2.0 + this.rng() * 4.5,
        t: 0,
        phase: this.rng() * Math.PI * 2,
      });
    }

    // === 4. 5 THERMAL-SOARING CANYON HAWKS / GOLDEN EAGLES ===
    const hawkBodyGeo = track(
      new THREE.SphereGeometry(0.24, 8, 6).scale(0.65, 0.55, 2.3),
    );
    const hawkWingGeo = makeWingGeo(1.65, 0.44);
    const hawkMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xa87c54,
        emissive: 0x382618,
        emissiveIntensity: 0.36,
        side: THREE.DoubleSide,
      }),
    );
    const hawkTailGeo = track(
      new THREE.ConeGeometry(0.38, 0.56, 5)
        .scale(1, 0.12, 1)
        .rotateX(-Math.PI * 0.5),
    );
    const hawkHeadGeo = track(
      new THREE.ConeGeometry(0.1, 0.24, 5).rotateX(Math.PI * 0.5),
    );
    const hawkZones: (keyof typeof ZONE_BY_ID)[] = [
      'canyon',
      'peaks',
      'cloudsea',
      'clearing',
      'quarry',
    ];
    for (let i = 0; i < 5; i++) {
      const center = zonePt(hawkZones[i % hawkZones.length], 0.45, 0);
      const g = new THREE.Group();
      const body = new THREE.Mesh(hawkBodyGeo, hawkMat);
      const tail = new THREE.Mesh(hawkTailGeo, hawkMat);
      tail.position.set(0, 0.01, -0.68);
      const head = new THREE.Mesh(hawkHeadGeo, hawkMat);
      head.position.set(0, 0.03, 0.58);
      const lw = new THREE.Mesh(hawkWingGeo, hawkMat);
      const rw = new THREE.Mesh(hawkWingGeo, hawkMat);
      rw.scale.x = -1;
      g.add(body, tail, head, lw, rw);
      this.root.add(g);
      this.hawks.push({
        group: g,
        leftWing: lw,
        rightWing: rw,
        center,
        radius: 13 + this.rng() * 9,
        angle: this.rng() * Math.PI * 2,
        speed: 0.24 + this.rng() * 0.1,
        baseY: center.y + 14 + this.rng() * 8,
        phase: this.rng() * Math.PI * 2,
      });
    }

    // === 5. 6 FLOWER-HOVERING IRIDESCENT HUMMINGBIRDS ===
    const hbBodyGeo = track(
      new THREE.SphereGeometry(0.055, 6, 5).scale(0.75, 0.75, 1.8),
    );
    const hbWingGeo = makeWingGeo(0.14, 0.055);
    const hbMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x34f0a8,
        emissive: 0x168860,
        emissiveIntensity: 0.65,
        side: THREE.DoubleSide,
      }),
    );
    const hbBillGeo = track(
      new THREE.ConeGeometry(0.008, 0.14, 4).rotateX(Math.PI * 0.5),
    );
    const hbTailGeo = track(
      new THREE.ConeGeometry(0.04, 0.1, 4)
        .scale(1, 0.2, 1)
        .rotateX(-Math.PI * 0.5),
    );
    const hbRubyMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xff3b78,
        emissive: 0xa01848,
        emissiveIntensity: 0.75,
      }),
    );
    const hbZones: (keyof typeof ZONE_BY_ID)[] = [
      'jungleriver',
      'moor',
      'downs',
    ];
    for (let i = 0; i < 6; i++) {
      const zId = hbZones[i % hbZones.length];
      const blooms: THREE.Vector3[] = [];
      for (let k = 0; k < 3; k++) {
        const bp =
          anchors.flowers.length > 0 && i * 3 + k < anchors.flowers.length
            ? anchors.flowers[i * 3 + k]
                .clone()
                .add(new THREE.Vector3(0, 0.65, 0))
            : zonePt(
                zId,
                0.2 + k * 0.25 + this.rng() * 0.1,
                (k % 2 === 0 ? 1 : -1) * (3.2 + this.rng() * 3.5),
              ).add(new THREE.Vector3(0, 0.9, 0));
        blooms.push(bp);
      }
      const g = new THREE.Group();
      const body = new THREE.Mesh(hbBodyGeo, hbMat);
      const throat = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.032, 5, 5)),
        hbRubyMat,
      );
      throat.position.set(0, 0.01, 0.075);
      const bill = new THREE.Mesh(hbBillGeo, hbRubyMat);
      bill.position.set(0, 0.015, 0.15);
      const tail = new THREE.Mesh(hbTailGeo, hbMat);
      tail.position.set(0, -0.02, -0.11);
      tail.rotation.x = -0.35;
      const lw = new THREE.Mesh(hbWingGeo, hbMat);
      const rw = new THREE.Mesh(hbWingGeo, hbMat);
      rw.scale.x = -1;
      g.add(body, throat, bill, tail, lw, rw);
      g.position.copy(blooms[0]);
      this.root.add(g);
      this.hummingbirds.push({
        group: g,
        leftWing: lw,
        rightWing: rw,
        blooms,
        bloomIdx: 0,
        pos: blooms[0].clone(),
        state: 'feed',
        timer: 1.4 + this.rng() * 1.8,
        phase: this.rng() * Math.PI * 2,
      });
    }

    // === 6. 6 WAVE-SKIMMING COASTAL TERNS ===
    const ternBodyGeo = track(
      new THREE.SphereGeometry(0.14, 7, 5).scale(0.62, 0.55, 2.2),
    );
    const ternWingGeo = makeWingGeo(0.75, 0.18);
    const ternMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xe6eff6,
        emissive: 0x42586c,
        emissiveIntensity: 0.42,
        side: THREE.DoubleSide,
      }),
    );
    // Forked tail streamers for coastal terns & dusk swallows
    const forkStreamerGeo = track(
      new THREE.ConeGeometry(0.032, 0.34, 4)
        .scale(1, 1, 0.25)
        .rotateX(-Math.PI * 0.5),
    );
    const ternCenters = [
      pathData.coveOceanCenter,
      pathData.seaStacksCenter,
      pathData.lagoonCenter,
      pathData.saltFlatsCenter,
    ];
    for (let i = 0; i < 6; i++) {
      const c = ternCenters[i % ternCenters.length];
      const g = new THREE.Group();
      const body = new THREE.Mesh(ternBodyGeo, ternMat);
      const fl = new THREE.Mesh(forkStreamerGeo, ternMat);
      fl.position.set(-0.07, 0, -0.4);
      fl.rotation.y = 0.26;
      const fr = new THREE.Mesh(forkStreamerGeo, ternMat);
      fr.position.set(0.07, 0, -0.4);
      fr.rotation.y = -0.26;
      const lw = new THREE.Mesh(ternWingGeo, ternMat);
      const rw = new THREE.Mesh(ternWingGeo, ternMat);
      rw.scale.x = -1;
      g.add(body, fl, fr, lw, rw);
      this.root.add(g);
      this.terns.push({
        group: g,
        leftWing: lw,
        rightWing: rw,
        center: c.clone(),
        waterY: c.y,
        angle: this.rng() * Math.PI * 2,
        radius: 10 + this.rng() * 8,
        speed: 0.55 + this.rng() * 0.25,
        phase: this.rng() * Math.PI * 2,
        skimmed: false,
      });
    }

    // === 7. 6 DUSK SWALLOWS / NIGHTJARS (Sleek body + forked tail streamers + crescent wings) ===
    const swBodyGeo = track(
      new THREE.SphereGeometry(0.065, 6, 5).scale(0.7, 0.62, 2.2),
    );
    const swWingGeo = makeWingGeo(0.38, 0.11);
    const swMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x7ca2c8,
        emissive: 0x26384c,
        emissiveIntensity: 0.38,
        side: THREE.DoubleSide,
      }),
    );
    const swZones: (keyof typeof ZONE_BY_ID)[] = ['downs', 'steppe', 'birch'];
    for (let i = 0; i < 6; i++) {
      const c = zonePt(swZones[i % swZones.length], 0.35 + (i % 2) * 0.3, 0);
      const g = new THREE.Group();
      const body = new THREE.Mesh(swBodyGeo, swMat);
      const fl = new THREE.Mesh(forkStreamerGeo, swMat);
      fl.scale.setScalar(0.65);
      fl.position.set(-0.045, 0, -0.2);
      fl.rotation.y = 0.28;
      const fr = new THREE.Mesh(forkStreamerGeo, swMat);
      fr.scale.setScalar(0.65);
      fr.position.set(0.045, 0, -0.2);
      fr.rotation.y = -0.28;
      const lw = new THREE.Mesh(swWingGeo, swMat);
      const rw = new THREE.Mesh(swWingGeo, swMat);
      rw.scale.x = -1;
      g.add(body, fl, fr, lw, rw);
      this.root.add(g);
      this.swallows.push({
        group: g,
        leftWing: lw,
        rightWing: rw,
        center: c,
        angle: this.rng() * Math.PI * 2,
        radius: 8 + this.rng() * 7,
        speed: 0.9 + this.rng() * 0.35,
        phase: this.rng() * Math.PI * 2,
      });
    }
  }

  private spawnBarkChips(origin: THREE.Vector3) {
    for (let k = 0; k < 4; k++) {
      const idx = this.chipCursor++ % this.chipLife.length;
      this.chipLife[idx] = 0.7 + this.rng() * 0.4;
      const o = idx * 6;
      this.chipPos[o] = origin.x + (this.rng() - 0.5) * 0.12;
      this.chipPos[o + 1] = origin.y + 0.12;
      this.chipPos[o + 2] = origin.z + (this.rng() - 0.5) * 0.12;
      this.chipPos[o + 3] = this.chipPos[o];
      this.chipPos[o + 4] = this.chipPos[o + 1] - 0.08;
      this.chipPos[o + 5] = this.chipPos[o + 2];
      this.chipVel[idx * 3] = (this.rng() - 0.5) * 0.8;
      this.chipVel[idx * 3 + 1] = 0.35 + this.rng() * 0.45;
      this.chipVel[idx * 3 + 2] = (this.rng() - 0.5) * 0.8;
    }
  }

  update(params: {
    elapsed: number;
    delta: number;
    cameraPos: THREE.Vector3;
    onWaterSplash?: (intensity: number) => void;
    onWoodpeckerDrum?: () => void;
    onBirdCall?: (kind: 'kingfisher' | 'hawk' | 'swallow') => void;
  }): string | null {
    const {
      elapsed,
      delta,
      cameraPos,
      onWaterSplash,
      onWoodpeckerDrum,
      onBirdCall,
    } = params;

    this.splashes.update(delta);

    let activeEq: string | null = null;

    // 1. Multi-morph Perching & Water-Skimming Dragonflies
    for (const df of this.dragonflies) {
      if (df.pos.distanceToSquared(cameraPos) > 65 * 65) continue;
      df.timer -= delta;
      if (df.timer <= 0) {
        if (df.state === 'perched') {
          df.state = this.rng() < 0.38 ? 'skim' : 'hover';
          df.target.set(
            df.perchPos.x + (this.rng() - 0.5) * 6.0,
            df.state === 'skim'
              ? df.waterY + 0.16
              : df.perchPos.y + (this.rng() - 0.3) * 1.4,
            df.perchPos.z + (this.rng() - 0.5) * 6.0,
          );
          df.timer = 1.1 + this.rng() * 1.6;
        } else {
          if (df.state === 'skim') {
            this.splashes.spawnSplash(df.pos.x, df.waterY, df.pos.z, 0.32);
          }
          df.state = this.rng() < 0.52 ? 'perched' : 'hover';
          if (df.state === 'perched') {
            df.target.copy(df.perchPos);
            df.timer = 2.2 + this.rng() * 2.8;
          } else {
            df.target.set(
              df.perchPos.x + (this.rng() - 0.5) * 5.5,
              df.perchPos.y + (this.rng() - 0.3) * 1.3,
              df.perchPos.z + (this.rng() - 0.5) * 5.5,
            );
            df.timer = 0.9 + this.rng() * 1.5;
          }
        }
      }
      df.pos.lerp(df.target, 1 - Math.exp(-delta * 10.0));
      const landed =
        df.state === 'perched' && df.pos.distanceToSquared(df.perchPos) < 0.04;
      const bob = landed
        ? Math.sin(elapsed * 2.2 + df.phase) * 0.015
        : Math.sin(elapsed * 6.5 + df.phase) * 0.04;
      df.group.position.set(df.pos.x, df.pos.y + bob, df.pos.z);
      if (landed) {
        df.foreWings.rotation.z = 0.14;
        df.hindWings.rotation.z = 0.08;
      } else {
        df.group.rotation.y = Math.atan2(
          df.target.x - df.pos.x,
          df.target.z - df.pos.z,
        );
        df.foreWings.rotation.z = Math.sin(elapsed * 36 + df.phase) * 0.44;
        df.hindWings.rotation.z =
          Math.sin(elapsed * 36 + df.phase + Math.PI * 0.5) * 0.44;
      }
    }

    // 2. Trunk-Clinging & 16Hz Drumming Woodpeckers
    for (const wp of this.woodpeckers) {
      if (wp.group.position.distanceToSquared(cameraPos) > 68 * 68) continue;
      const near = wp.group.position.distanceToSquared(cameraPos) < 34 * 34;
      if (near && !activeEq) {
        activeEq = 'WOODPECKER DRUM · θ(t) = A·sin(32πt)·e⁻ᵞᵗ  [f=16Hz]';
      }

      if (wp.state === 'fly') {
        wp.flyT += delta * 0.85;
        const u = Math.min(1, wp.flyT);
        // True undulating woodpecker bounding flight: flaps on climb, folds wings in roller-coaster trough!
        const boundWave = Math.sin(u * Math.PI * 3.0);
        const undulate = boundWave * 0.72;
        wp.group.position.set(
          THREE.MathUtils.lerp(wp.flyStart.x, wp.flyEnd.x, u),
          THREE.MathUtils.lerp(wp.flyStart.y, wp.flyEnd.y, u) + undulate,
          THREE.MathUtils.lerp(wp.flyStart.z, wp.flyEnd.z, u),
        );
        wp.group.rotation.y = Math.atan2(
          wp.flyEnd.x - wp.flyStart.x,
          wp.flyEnd.z - wp.flyStart.z,
        );
        const isTucking = Math.cos(u * Math.PI * 3.0) < -0.1;
        const flap = isTucking
          ? -0.55
          : Math.sin(elapsed * 20 + wp.phase) * 0.75;
        wp.leftWing.rotation.z = flap;
        wp.rightWing.rotation.z = -flap;
        if (u >= 1) {
          wp.state = 'climb';
          wp.timer = 1.6 + this.rng() * 1.8;
        }
      } else {
        wp.leftWing.rotation.z = -0.35;
        wp.rightWing.rotation.z = 0.35;
        wp.timer -= delta;
        const trunk = wp.trunks[wp.trunkIdx];
        if (wp.state === 'drum') {
          // 16Hz damped harmonic head drumming + falling bark chips!
          wp.headPivot.rotation.x = Math.sin(elapsed * 100.5 + wp.phase) * 0.48;
          if (Math.random() < delta * 6.0) {
            this.spawnBarkChips(wp.group.position);
          }
        } else {
          wp.headPivot.rotation.x = 0;
          // Jerky vertical hitch-climbing hops up the bark
          const hitchPulse = Math.pow(
            Math.max(0, Math.sin(elapsed * 5.2 + wp.phase)),
            4,
          );
          wp.climbH += delta * (0.12 + hitchPulse * 1.4);
          if (wp.climbH > 6.5) wp.climbH = 2.0;
        }
        wp.group.position.set(trunk.x, trunk.y + wp.climbH, trunk.z);
        if (wp.timer <= 0) {
          if (wp.state === 'climb') {
            wp.state = 'drum';
            wp.timer = 0.65 + this.rng() * 0.55;
            if (near && onWoodpeckerDrum) onWoodpeckerDrum();
          } else if (this.rng() < 0.45) {
            wp.state = 'fly';
            wp.flyStart.copy(wp.group.position);
            wp.trunkIdx = (wp.trunkIdx + 1) % wp.trunks.length;
            const nextT = wp.trunks[wp.trunkIdx];
            wp.climbH = 2.2 + this.rng() * 2.4;
            wp.flyEnd.set(nextT.x, nextT.y + wp.climbH, nextT.z);
            wp.flyT = 0;
          } else {
            wp.state = 'climb';
            wp.timer = 1.4 + this.rng() * 1.8;
          }
        }
      }
    }

    // Update falling bark-chip dust motes
    let chipsDirty = false;
    const cAttr = this.chipGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < this.chipLife.length; i++) {
      if (this.chipLife[i] <= 0) continue;
      chipsDirty = true;
      this.chipLife[i] -= delta;
      const o = i * 6;
      if (this.chipLife[i] <= 0) {
        cAttr.setXYZ(i * 2, 0, -999, 0);
        cAttr.setXYZ(i * 2 + 1, 0, -999, 0);
      } else {
        this.chipVel[i * 3 + 1] -= 4.2 * delta;
        const nx = this.chipPos[o] + this.chipVel[i * 3] * delta;
        const ny = this.chipPos[o + 1] + this.chipVel[i * 3 + 1] * delta;
        const nz = this.chipPos[o + 2] + this.chipVel[i * 3 + 2] * delta;
        this.chipPos[o] = nx;
        this.chipPos[o + 1] = ny;
        this.chipPos[o + 2] = nz;
        cAttr.setXYZ(i * 2, nx, ny, nz);
        cAttr.setXYZ(i * 2 + 1, nx, ny - 0.08, nz);
      }
    }
    if (chipsDirty) cAttr.needsUpdate = true;

    // 3. Diving Kingfishers (Perch -> Ballistic Vertical Plunge -> Water Splash -> Return)
    for (const kf of this.kingfishers) {
      if (kf.perch.distanceToSquared(cameraPos) > 72 * 72) continue;
      const near = kf.perch.distanceToSquared(cameraPos) < 38 * 38;
      if (kf.state === 'perched') {
        kf.group.position.copy(kf.perch);
        kf.leftWing.rotation.z = -0.35;
        kf.rightWing.rotation.z = 0.35;
        kf.timer -= delta;
        if (kf.timer <= 0) {
          kf.state = 'dive';
          kf.t = 0;
          if (near && onBirdCall && this.rng() < 0.45) onBirdCall('kingfisher');
        }
      } else if (kf.state === 'dive') {
        kf.t += delta * 1.45;
        const u = Math.min(1, kf.t);
        const drop = u * u; // accelerating ballistic plunge y = h0 - 0.5*g*t^2
        kf.group.position.set(
          THREE.MathUtils.lerp(kf.perch.x, kf.waterPos.x, u),
          THREE.MathUtils.lerp(kf.perch.y, kf.waterPos.y, drop),
          THREE.MathUtils.lerp(kf.perch.z, kf.waterPos.z, u),
        );
        // Snap wings tightly back into torpedo tuck during vertical plunge!
        kf.group.rotation.x = 0.95;
        kf.leftWing.scale.x = 0.25;
        kf.rightWing.scale.x = -0.25;
        kf.leftWing.rotation.z = -0.65;
        kf.rightWing.rotation.z = 0.65;
        if (u >= 1) {
          this.splashes.spawnSplash(
            kf.waterPos.x,
            kf.waterPos.y,
            kf.waterPos.z,
            0.95,
          );
          if (near && onWaterSplash) onWaterSplash(0.9);
          if (near && !activeEq) {
            activeEq = 'SPLASH CROWN · y = v₀t−½gt², J₀(kr)e⁻ᵞᵗ';
          }
          kf.state = 'rise';
          kf.t = 0;
        }
      } else {
        kf.t += delta * 0.85;
        const u = Math.min(1, kf.t);
        kf.leftWing.scale.x = 1.0;
        kf.rightWing.scale.x = -1.0;
        kf.group.position.set(
          THREE.MathUtils.lerp(kf.waterPos.x, kf.perch.x, u),
          THREE.MathUtils.lerp(kf.waterPos.y, kf.perch.y, Math.sqrt(u)),
          THREE.MathUtils.lerp(kf.waterPos.z, kf.perch.z, u),
        );
        kf.group.rotation.x = -0.25;
        const flap = Math.sin(elapsed * 22 + kf.phase) * 0.78;
        kf.leftWing.rotation.z = flap;
        kf.rightWing.rotation.z = -flap;
        if (u >= 1) {
          kf.state = 'perched';
          kf.group.rotation.x = 0;
          kf.timer = 4.0 + this.rng() * 6.0;
        }
      }
    }

    // Asymmetric avian wing stroke: ~60% power downstroke, ~40% brisk folded upstroke
    const avianFlap = (phi: number) => Math.sin(phi + 0.34 * Math.sin(phi));

    // 4. Thermal-Soaring Canyon Hawks / Golden Eagles (meandering figure-8 thermals + velocity banking)
    for (const h of this.hawks) {
      if (h.center.distanceToSquared(cameraPos) > 95 * 95) continue;
      h.angle += delta * h.speed;
      const a = h.angle;
      const r = h.radius + Math.sin(elapsed * 0.24 + h.phase) * 4.2;
      const x =
        h.center.x + Math.cos(a) * r + Math.sin(a * 0.5 + h.phase) * 4.5;
      const z = h.center.z + Math.sin(a) * r * 0.85;
      const y = h.baseY + Math.sin(elapsed * 0.18 + h.phase) * 4.8;
      const vx =
        -Math.sin(a) * r * h.speed +
        Math.cos(a * 0.5 + h.phase) * 2.25 * h.speed;
      const vz = Math.cos(a) * r * 0.85 * h.speed;
      const vy = Math.cos(elapsed * 0.18 + h.phase) * 4.8 * 0.18;
      const rareBeat =
        Math.max(0, Math.sin(elapsed * 0.35 + h.phase) - 0.72) * 3.5;
      const beatPhi = elapsed * 4.6 + h.phase;
      const heave = -Math.sin(beatPhi) * 0.08 * rareBeat;
      h.group.position.set(x, y + heave, z);
      h.group.rotation.set(
        -Math.atan2(vy, Math.max(0.5, Math.hypot(vx, vz))) * 0.65,
        Math.atan2(vx, vz),
        0.28 + Math.sin(a * 0.5 + h.phase) * 0.14,
      );
      const glide = 0.14 + avianFlap(beatPhi) * 0.3 * rareBeat;
      h.leftWing.rotation.z = glide;
      h.rightWing.rotation.z = -glide;
      if (h.center.distanceToSquared(cameraPos) < 48 * 48 && !activeEq) {
        activeEq = 'THERMAL SOAR · r = R₀ + a·sin(ωt), φ = atan2(v²κ, g)';
      }
    }

    // 5. Flower-Hovering Iridescent Hummingbirds (38Hz Figure-8 Wing Blur + Corolla Pull-Back)
    for (const hb of this.hummingbirds) {
      if (hb.pos.distanceToSquared(cameraPos) > 55 * 55) continue;
      hb.timer -= delta;
      const targetBloom = hb.blooms[hb.bloomIdx];
      if (hb.timer <= 0) {
        hb.bloomIdx = (hb.bloomIdx + 1) % hb.blooms.length;
        hb.timer = 1.6 + this.rng() * 2.2;
      }
      // Brief backward pull-back from flower corolla right before darting to next bloom!
      const pullBack = hb.timer < 0.25 ? 0.22 : 0;
      hb.pos.lerp(targetBloom, 1 - Math.exp(-delta * 10.5));
      hb.group.position.set(
        hb.pos.x + Math.sin(elapsed * 7 + hb.phase) * 0.05 - pullBack,
        hb.pos.y + Math.cos(elapsed * 5 + hb.phase) * 0.04,
        hb.pos.z,
      );
      hb.group.rotation.y = Math.atan2(
        targetBloom.x - hb.pos.x,
        targetBloom.z - hb.pos.z,
      );
      const blurFlap = Math.sin(elapsed * 140 + hb.phase) * 0.85;
      hb.leftWing.rotation.z = blurFlap;
      hb.rightWing.rotation.z = -blurFlap;
    }

    // 6. Wave-Skimming Coastal Terns (Lissajous meanders + asymmetric strokes + body heave)
    for (const tr of this.terns) {
      if (tr.center.distanceToSquared(cameraPos) > 85 * 85) continue;
      tr.angle += delta * tr.speed;
      const a = tr.angle;
      const dip = Math.sin(a * 2.0 + tr.phase);
      const x = tr.center.x + Math.cos(a) * tr.radius + Math.sin(a * 1.5) * 2.6;
      const z = tr.center.z + Math.sin(a) * tr.radius * 0.88;
      const y = tr.waterY + 1.85 + dip * 1.45;
      const vx =
        -Math.sin(a) * tr.radius * tr.speed +
        Math.cos(a * 1.5) * 3.9 * tr.speed;
      const vz = Math.cos(a) * tr.radius * 0.88 * tr.speed;
      const vy = Math.cos(a * 2.0 + tr.phase) * 2.9 * tr.speed;
      const flapPhi = elapsed * 5.6 + tr.phase;
      const heave = -Math.sin(flapPhi) * 0.05;
      tr.group.position.set(x, y + heave, z);
      tr.group.rotation.set(
        -Math.atan2(vy, Math.max(0.5, Math.hypot(vx, vz))) * 0.55,
        Math.atan2(vx, vz),
        0.38 * dip,
      );
      const flap = avianFlap(flapPhi) * 0.38;
      tr.leftWing.rotation.z = flap;
      tr.rightWing.rotation.z = -flap;
      // Trigger light spray splash when wingtip skims lowest wave trough!
      if (dip < -0.92 && !tr.skimmed) {
        tr.skimmed = true;
        this.splashes.spawnSplash(x, tr.waterY, z, 0.45);
      } else if (dip > -0.5) {
        tr.skimmed = false;
      }
    }

    // 7. Crescent-Winged Dusk Swallows / Nightjars (figure-8 agile S-carves + skewed flick-flap / glide)
    for (const sw of this.swallows) {
      if (sw.center.distanceToSquared(cameraPos) > 75 * 75) continue;
      sw.angle += delta * sw.speed;
      const a = sw.angle;
      const carve = Math.sin(a * 2.3);
      const x = sw.center.x + Math.cos(a) * sw.radius + carve * 2.8;
      const z = sw.center.z + Math.sin(a * 1.2) * sw.radius * 0.9;
      const y = sw.center.y + 4.2 + Math.sin(a * 1.7 + sw.phase) * 1.6;
      const vx =
        -Math.sin(a) * sw.radius * sw.speed +
        Math.cos(a * 2.3) * 6.44 * sw.speed;
      const vz = Math.cos(a * 1.2) * sw.radius * 1.08 * sw.speed;
      const vy = Math.cos(a * 1.7 + sw.phase) * 2.72 * sw.speed;
      sw.group.position.set(x, y, z);
      sw.group.rotation.set(
        -Math.atan2(vy, Math.max(0.5, Math.hypot(vx, vz))) * 0.55,
        Math.atan2(vx, vz),
        carve * 0.78,
      );
      const glideGate = Math.sin(elapsed * 1.8 + sw.phase) > -0.15 ? 1 : 0.14;
      const flap = avianFlap(elapsed * 13 + sw.phase) * 0.6 * glideGate;
      sw.leftWing.rotation.z = flap;
      sw.rightWing.rotation.z = -flap;
    }

    return activeEq;
  }

  dispose() {
    this.splashes.dispose();
    for (const d of this.disposables) d.dispose();
  }
}
