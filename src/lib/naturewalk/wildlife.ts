import * as THREE from 'three';
import { ForestPathData } from './path';

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Builds a delicate, multi-point recursive fractal antler rack */
function createFractalAntler(side: number, mat: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const addTine = (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    len: number,
    rad: number,
    depth: number,
  ) => {
    const mid = origin
      .clone()
      .addScaledVector(dir, len * 0.5)
      .add(new THREE.Vector3(side * 0.04, 0.05, -0.02));
    const end = origin.clone().addScaledVector(dir, len);

    const curve = new THREE.CatmullRomCurve3([origin, mid, end]);
    const geo = new THREE.TubeGeometry(curve, 5, rad, 5, false);
    // Taper along tube length
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const seg = Math.floor(i / 6) / 5;
      const center = curve.getPointAt(Math.min(1, seg));
      const taper = 1 - seg * 0.45;
      pos.setXYZ(
        i,
        center.x + (pos.getX(i) - center.x) * taper,
        center.y + (pos.getY(i) - center.y) * taper,
        center.z + (pos.getZ(i) - center.z) * taper,
      );
    }
    geo.computeVertexNormals();
    group.add(new THREE.Mesh(geo, mat));

    if (depth <= 1) return;

    const mainDir = dir
      .clone()
      .add(new THREE.Vector3(side * 0.24, 0.34, -0.18))
      .normalize();
    const tineDir = dir
      .clone()
      .add(new THREE.Vector3(side * 0.1, 0.56, 0.44))
      .normalize();

    addTine(end, mainDir, len * 0.72, rad * 0.65, depth - 1);
    addTine(end, tineDir, len * 0.52, rad * 0.55, depth - 1);
  };

  const baseDir = new THREE.Vector3(side * 0.42, 0.86, -0.08).normalize();
  addTine(new THREE.Vector3(side * 0.07, 0.12, 0), baseDir, 0.48, 0.028, 3);
  return group;
}

/** Sculpted cambered airfoil wing geometry for wave-flexing avian flight */
function createAirfoilWingGeometry(side: 1 | -1): {
  geo: THREE.BufferGeometry;
  baseY: Float32Array;
  spanNorm: Float32Array;
} {
  const span = 1.38;
  const chord = 0.46;
  const geo = new THREE.PlaneGeometry(span, chord, 10, 3);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const baseY = new Float32Array(pos.count);
  const spanNorm = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i++) {
    // Raw x in [-span/2, span/2] -> shift to [0, span]
    const rawX = pos.getX(i) + span * 0.5;
    const rawZ = pos.getZ(i); // [-chord/2, chord/2]
    const u = THREE.MathUtils.clamp(rawX / span, 0, 1); // 0 = shoulder, 1 = wingtip
    const v = rawZ / chord + 0.5; // 0 = leading edge, 1 = trailing edge

    // Taper chord gracefully toward swept primary wingtip
    const chordScale =
      Math.sin(Math.pow(1 - u, 0.68) * Math.PI * 0.85) * 0.92 + 0.12;
    const sweepBack = -Math.pow(u, 1.55) * 0.34;
    // Aerodynamic airfoil camber arch
    const camber = Math.sin(v * Math.PI) * 0.075 * (1 - u * 0.55);

    const x = rawX * side;
    const y = camber;
    const z = rawZ * chordScale + sweepBack;

    pos.setXYZ(i, x, y, z);
    baseY[i] = y;
    spanNorm[i] = u;
  }
  geo.computeVertexNormals();
  return { geo, baseY, spanNorm };
}

/** Smooth tapered LatheGeometry body for the night owl */
function createOwlBodyGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -0.58), // tail tip
    new THREE.Vector2(0.14, -0.35),
    new THREE.Vector2(0.24, -0.05), // chest
    new THREE.Vector2(0.22, 0.22),
    new THREE.Vector2(0.17, 0.36), // neck
    new THREE.Vector2(0.19, 0.48), // head
    new THREE.Vector2(0.01, 0.6), // crown
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  geo.rotateX(Math.PI * 0.5);
  geo.scale(0.92, 0.78, 1.0);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted organic stag torso (chest, ribcage, tucked waist, rounded haunch) */
function createStagTorsoGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -0.78), // rump
    new THREE.Vector2(0.28, -0.62), // haunch
    new THREE.Vector2(0.32, -0.35),
    new THREE.Vector2(0.27, 0.02), // tucked flank
    new THREE.Vector2(0.35, 0.38), // deep chest
    new THREE.Vector2(0.28, 0.66), // brisket
    new THREE.Vector2(0.01, 0.8),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  geo.rotateX(Math.PI * 0.5);
  geo.scale(0.84, 1.04, 1.0);
  geo.computeVertexNormals();
  return geo;
}

/** Parametric swallowtail Luna moth wing silhouette (forewing + curved hindwing tail) */
function createSwallowtailWingGeometry(side: 1 | -1): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.04);
  // Swept forewing
  shape.bezierCurveTo(0.12 * side, 0.14, 0.26 * side, 0.12, 0.28 * side, 0.02);
  shape.bezierCurveTo(
    0.22 * side,
    -0.04,
    0.15 * side,
    -0.04,
    0.14 * side,
    -0.06,
  );
  // Hindwing with delicate curved swallowtail
  shape.bezierCurveTo(
    0.18 * side,
    -0.14,
    0.14 * side,
    -0.26,
    0.09 * side,
    -0.28,
  );
  shape.bezierCurveTo(0.06 * side, -0.22, 0.04 * side, -0.14, 0, -0.08);
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape, 8);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

interface ArticulatedLeg {
  upperPivot: THREE.Group;
  lowerPivot: THREE.Group;
}

export class WildlifeSystem {
  readonly root = new THREE.Group();
  private disposables: { dispose: () => void }[] = [];
  private pathData: ForestPathData;

  // --- 1. SCULPTED NIGHT OWL (Ornstein-Uhlenbeck + Traveling-Wave Airfoil Wings + Banking) ---
  private owlGroup = new THREE.Group();
  private owlLeftWing!: {
    mesh: THREE.Mesh;
    baseY: Float32Array;
    spanNorm: Float32Array;
  };
  private owlRightWing!: {
    mesh: THREE.Mesh;
    baseY: Float32Array;
    spanNorm: Float32Array;
  };
  private owlAngle = 0.4;
  private owlRadiusOffset = 0;
  private owlAltOffset = 0;
  private owlVelR = 0;
  private owlVelY = 0;
  private owlPrevPos = new THREE.Vector3();
  private owlPrevHeading = 0;
  private owlCycleTimer = 0;
  private owlCallCooldown = 14;

  // --- 2. SCULPTED FOREST STAG (Spline torso + S-neck + Fractal antlers + 2-Joint Legs) ---
  private stagGroup = new THREE.Group();
  private stagNeckPivot = new THREE.Group();
  private stagLegs: ArticulatedLeg[] = [];
  private stagState: 'grazing' | 'alert' | 'retreating' = 'grazing';
  private stagHomePos = new THREE.Vector3();
  private stagEscapeP0 = new THREE.Vector3();
  private stagEscapeP1 = new THREE.Vector3();
  private stagEscapeP2 = new THREE.Vector3();
  private stagEscapeP3 = new THREE.Vector3();
  private stagEscapeT = 0;
  private stagStareTimer = 0;
  private stagGaitPhase = 0;
  private stagResetTimer = 0;

  // --- 3. SWALLOWTAIL LUNA MOTHS (3D Logarithmic Spiral Phototaxis) ---
  private moths: {
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    anchor: THREE.Vector3;
    theta: number;
    spiralB: number;
    baseRadius: number;
    phase: number;
  }[] = [];

  // --- 4. MIRROR HOLLOW POND RIPPLES (2D Damped Radial Wave) ---
  private rippleMesh: THREE.Mesh;
  private rippleMaterial: THREE.ShaderMaterial;
  private rippleAge = 0;
  private rippleCooldown = 3.2;

  // --- 5. TRAILSIDE ANT TRAIL (Pheromone-Guided Spline Following, ~4cm scale) ---
  private antMesh!: THREE.InstancedMesh;
  private antCurve!: THREE.CatmullRomCurve3;
  private ants: {
    t: number;
    dir: number;
    speed: number;
    wanderPhase: number;
  }[] = [];

  // --- 6. MIRROR HOLLOW WATER STRIDERS (Burst-Glide Impulsive Propulsion) ---
  private striderMesh!: THREE.InstancedMesh;
  private pondCenter = new THREE.Vector3();
  private striders: {
    x: number;
    z: number;
    vx: number;
    vz: number;
    kickTimer: number;
  }[] = [];

  // --- 7. DAMP-HOLLOW WINGED MICRO-GNATS (Thomas Cyclically-Symmetric Strange Attractor!) ---
  private midgeMesh!: THREE.InstancedMesh;
  private midgeStates: {
    x: number;
    y: number;
    z: number;
    phase: number;
    scale: number;
  }[] = [];
  private midgeAnchors: THREE.Vector3[] = [];

  // --- 7b. FLOATING BIOLUMINESCENT SILK-THREAD SPORE FILAMENTS ---
  private filamentMesh!: THREE.InstancedMesh;
  private filaments: {
    anchor: THREE.Vector3;
    phase: number;
    speed: number;
    radius: number;
  }[] = [];

  // --- 8. HIGH-ALTITUDE BOIDS NIGHT FLOCK (Craig Reynolds Separation + Alignment + Cohesion) ---
  private boids: {
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    pos: THREE.Vector3;
    vel: THREE.Vector3;
    phase: number;
  }[] = [];
  private boidOrbitCenter = new THREE.Vector3();

  // --- 9. FLITTING WOODLAND WRENS (Ballistic Flap-Bound Perch Hopping) ---
  private wrens: {
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    perches: THREE.Vector3[];
    perchIdx: number;
    flying: boolean;
    flightT: number;
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    headTimer: number;
  }[] = [];

  // --- 10. GLIDING BAYOU ALLIGATOR (Anguilliform Sinusoidal Swimming Wave) ---
  private gatorGroup = new THREE.Group();
  private gatorTailSegments: THREE.Mesh[] = [];
  private gatorAngle = 0;

  // --- 11. BALLISTIC-LEAPING BAYOU FROGS (Hunched Torso + Articulated Z-Folded Hind Legs) ---
  private frogs: {
    group: THREE.Group;
    hindLegL: THREE.Group;
    hindLegR: THREE.Group;
    basePos: THREE.Vector3;
    targetPos: THREE.Vector3;
    leaping: boolean;
    leapT: number;
    croakTimer: number;
  }[] = [];

  // --- 12. DARTING BARK & DESERT LIZARDS (Wedge Head + 4 Splayed Legs + Long Whip Tail) ---
  private lizards: {
    group: THREE.Group;
    tail: THREE.Mesh;
    anchor: THREE.Vector3;
    angle: number;
    dartTimer: number;
    phase: number;
  }[] = [];

  // --- 13. WOODLAND FOX (4 Articulated 2-Joint Legs + Ears + White-Tipped Brush Tail + Trot) ---
  private foxGroup = new THREE.Group();
  private foxHeadPivot = new THREE.Group();
  private foxTailPivot = new THREE.Group();
  private foxLegs: ArticulatedLeg[] = [];
  private foxCurve!: THREE.CatmullRomCurve3;
  private foxT = 0;
  private foxGaitPhase = 0;
  private foxPrevX = 0;
  private foxPrevZ = 0;
  private foxInit = false;
  private foxPauseTimer = 5.5;
  private foxPaused = false;

  // --- 14. HOVER-DART 4-WING DRAGONFLIES (Impulsive Saccadic Flight + Counter-Phase Wings) ---
  private dragonflies: {
    group: THREE.Group;
    foreWings: THREE.Mesh;
    hindWings: THREE.Mesh;
    pos: THREE.Vector3;
    target: THREE.Vector3;
    hoverTimer: number;
    anchor: THREE.Vector3;
    phase: number;
  }[] = [];

  // --- 15. SOARING NIGHT HERON / SEABIRD (Cove & Bayou) ---
  private heronGroup = new THREE.Group();
  private heronLeftWing!: THREE.Mesh;
  private heronRightWing!: THREE.Mesh;
  private heronCenter = new THREE.Vector3();
  private heronAngle = 0;

  // --- 16. ECHOLOCATING CAVE BATS (Echoing Cavern) ---
  private bats: {
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    anchor: THREE.Vector3;
    phase: number;
  }[] = [];

  private antDummy = new THREE.Object3D();
  private rng = createRng(7331);
  private tmpVec = new THREE.Vector3();
  private tmpVec2 = new THREE.Vector3();

  constructor(
    pathData: ForestPathData,
    clearingCenter: THREE.Vector3,
    pondCenter: THREE.Vector3,
    coveCenter?: THREE.Vector3,
  ) {
    this.pathData = pathData;

    const track = <T extends { dispose: () => void }>(item: T): T => {
      this.disposables.push(item);
      return item;
    };

    // === 1. BUILD SCULPTED NIGHT OWL ===
    const owlMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd8d0c0,
        emissive: 0x3a484c,
        emissiveIntensity: 0.42,
        roughness: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    const owlBody = new THREE.Mesh(track(createOwlBodyGeometry()), owlMat);
    const lwData = createAirfoilWingGeometry(1);
    const rwData = createAirfoilWingGeometry(-1);
    track(lwData.geo);
    track(rwData.geo);

    const lwMesh = new THREE.Mesh(lwData.geo, owlMat);
    const rwMesh = new THREE.Mesh(rwData.geo, owlMat);
    lwMesh.position.set(0.12, 0.04, 0.06);
    rwMesh.position.set(-0.12, 0.04, 0.06);

    this.owlLeftWing = {
      mesh: lwMesh,
      baseY: lwData.baseY,
      spanNorm: lwData.spanNorm,
    };
    this.owlRightWing = {
      mesh: rwMesh,
      baseY: rwData.baseY,
      spanNorm: rwData.spanNorm,
    };

    // Fanned sculpted tail
    const tailShape = new THREE.Shape();
    tailShape.moveTo(0, 0);
    tailShape.lineTo(-0.22, -0.42);
    tailShape.quadraticCurveTo(0, -0.48, 0.22, -0.42);
    tailShape.closePath();
    const tailGeo = track(new THREE.ShapeGeometry(tailShape, 6));
    tailGeo.rotateX(-Math.PI / 2);
    const tailMesh = new THREE.Mesh(tailGeo, owlMat);
    tailMesh.position.set(0, 0, -0.45);

    this.owlGroup.add(owlBody, lwMesh, rwMesh, tailMesh);
    this.root.add(this.owlGroup);

    // === 2. BUILD SCULPTED FOREST STAG ===
    const stagMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xb49678,
        emissive: 0x34281e,
        emissiveIntensity: 0.36,
        roughness: 0.88,
      }),
    );
    const antlerMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xeae2d2,
        emissive: 0x4e5850,
        emissiveIntensity: 0.48,
        roughness: 0.74,
      }),
    );

    const torso = new THREE.Mesh(track(createStagTorsoGeometry()), stagMat);
    torso.position.set(0, 1.38, 0);

    // Graceful S-curved slender neck via TubeGeometry
    this.stagNeckPivot.position.set(0, 1.48, 0.56);
    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.05, -0.05),
      new THREE.Vector3(0, 0.34, 0.16),
      new THREE.Vector3(0, 0.74, 0.24),
    ]);
    const neckGeo = track(new THREE.TubeGeometry(neckCurve, 8, 0.14, 8, false));
    const neckMesh = new THREE.Mesh(neckGeo, stagMat);

    // Tapered organic head & delicate ears
    const headGeo = track(new THREE.SphereGeometry(0.18, 10, 8));
    headGeo.scale(0.75, 0.82, 1.55);
    const headMesh = new THREE.Mesh(headGeo, stagMat);
    headMesh.position.set(0, 0.78, 0.38);
    headMesh.rotation.x = 0.22;

    const earGeo = track(new THREE.ConeGeometry(0.05, 0.22, 6));
    const leftEar = new THREE.Mesh(earGeo, stagMat);
    leftEar.position.set(-0.11, 0.92, 0.26);
    leftEar.rotation.set(-0.2, 0, 0.45);
    const rightEar = new THREE.Mesh(earGeo, stagMat);
    rightEar.position.set(0.11, 0.92, 0.26);
    rightEar.rotation.set(-0.2, 0, -0.45);

    const leftAntler = createFractalAntler(-1, antlerMat);
    leftAntler.position.set(0, 0.86, 0.28);
    const rightAntler = createFractalAntler(1, antlerMat);
    rightAntler.position.set(0, 0.86, 0.28);

    this.stagNeckPivot.add(
      neckMesh,
      headMesh,
      leftEar,
      rightEar,
      leftAntler,
      rightAntler,
    );
    const stagTail = new THREE.Mesh(
      track(
        new THREE.ConeGeometry(0.08, 0.28, 5)
          .scale(0.8, 1.0, 0.45)
          .rotateX(-0.55),
      ),
      antlerMat,
    );
    stagTail.position.set(0, 1.38, -0.78);
    this.stagGroup.add(torso, stagTail, this.stagNeckPivot);

    // 2-Joint Articulated Legs (upper thigh + lower shin/hock)
    const upperLegGeo = track(
      new THREE.CylinderGeometry(0.065, 0.105, 0.68, 7),
    );
    upperLegGeo.translate(0, -0.34, 0);
    const lowerLegGeo = track(
      new THREE.CylinderGeometry(0.036, 0.058, 0.68, 6),
    );
    lowerLegGeo.translate(0, -0.34, 0);

    const legSockets: [number, number, number][] = [
      [-0.21, 1.32, 0.46], // FL
      [0.21, 1.32, 0.46], // FR
      [-0.21, 1.32, -0.46], // BL
      [0.21, 1.32, -0.46], // BR
    ];
    for (const [lx, ly, lz] of legSockets) {
      const upperPivot = new THREE.Group();
      upperPivot.position.set(lx, ly, lz);
      const upperMesh = new THREE.Mesh(upperLegGeo, stagMat);

      const lowerPivot = new THREE.Group();
      lowerPivot.position.set(0, -0.64, 0);
      const lowerMesh = new THREE.Mesh(lowerLegGeo, stagMat);

      lowerPivot.add(lowerMesh);
      upperPivot.add(upperMesh, lowerPivot);
      this.stagGroup.add(upperPivot);
      this.stagLegs.push({ upperPivot, lowerPivot });
    }

    const stagX = clearingCenter.x + 8.5;
    const stagZ = clearingCenter.z + 7.5;
    this.stagHomePos.set(stagX, pathData.getTerrainHeight(stagX, stagZ), stagZ);
    this.stagGroup.position.copy(this.stagHomePos);
    this.root.add(this.stagGroup);

    // === 3. BUILD SWALLOWTAIL LUNA MOTHS ===
    const mothMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xcff5e2,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      }),
    );
    const lwMothGeo = track(createSwallowtailWingGeometry(1));
    const rwMothGeo = track(createSwallowtailWingGeometry(-1));

    const mothAnchors: THREE.Vector3[] = [
      clearingCenter.clone().add(new THREE.Vector3(0, 3.6, 0)),
      pathData.curve.getPointAt(0.08).add(new THREE.Vector3(3.2, 2.5, 0)),
      pathData.curve.getPointAt(0.22).add(new THREE.Vector3(-3.0, 2.4, 0)),
      pondCenter.clone().add(new THREE.Vector3(2.5, 2.2, -1.5)),
      pathData.curve.getPointAt(0.84).add(new THREE.Vector3(2.8, 2.6, 0)),
    ];

    for (let i = 0; i < mothAnchors.length; i++) {
      const g = new THREE.Group();
      const lw = new THREE.Mesh(lwMothGeo, mothMat);
      const rw = new THREE.Mesh(rwMothGeo, mothMat);
      g.add(lw, rw);
      this.root.add(g);
      this.moths.push({
        group: g,
        leftWing: lw,
        rightWing: rw,
        anchor: mothAnchors[i],
        theta: this.rng() * Math.PI * 2,
        spiralB: 0.08 + this.rng() * 0.06,
        baseRadius: 0.9 + this.rng() * 1.4,
        phase: this.rng() * Math.PI * 2,
      });
    }

    // === 4. BUILD MIRROR HOLLOW DAMPED-WAVE POND RIPPLES ===
    const rippleGeo = track(new THREE.PlaneGeometry(18, 18));
    rippleGeo.rotateX(-Math.PI / 2);
    this.rippleMaterial = track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uAge: { value: 10.0 },
          uOrigin: { value: new THREE.Vector2(0.5, 0.5) },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uAge;
          uniform vec2 uOrigin;
          varying vec2 vUv;
          void main() {
            if (uAge > 6.5) discard;
            float r = length(vUv - uOrigin);
            float waveFront = uAge * 0.085;
            float distFromFront = r - waveFront;
            float env = exp(-distFromFront * distFromFront * 120.0) * exp(-uAge * 0.42);
            float ring = max(0.0, cos(r * 52.0 - uAge * 5.5)) * env;
            vec3 col = vec3(0.68, 0.88, 0.96) * ring * 0.72;
            gl_FragColor = vec4(col, ring * 0.75);
          }
        `,
      }),
    );
    this.rippleMesh = new THREE.Mesh(rippleGeo, this.rippleMaterial);
    this.rippleMesh.position.set(
      pondCenter.x,
      pondCenter.y + 0.05,
      pondCenter.z,
    );
    this.root.add(this.rippleMesh);
    this.pondCenter.copy(pondCenter);

    // === 5. BUILD TRAILSIDE ANT TRAIL (Pheromone-Guided Spline) ===
    const antAnchor = pathData.curve.getPointAt(0.09);
    const antPts: THREE.Vector3[] = [];
    for (let k = 0; k < 6; k++) {
      const ax = antAnchor.x + (k - 2.5) * 1.15 + Math.sin(k * 1.3) * 0.45;
      const az = antAnchor.z + Math.cos(k * 0.9) * 0.65;
      antPts.push(
        new THREE.Vector3(ax, pathData.getTerrainHeight(ax, az) + 0.03, az),
      );
    }
    this.antCurve = new THREE.CatmullRomCurve3(antPts, false);
    const antGeo = track(
      new THREE.SphereGeometry(0.035, 5, 4).scale(0.7, 0.5, 1.8),
    );
    const antMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x4d2a18,
        emissive: 0x2a1408,
        emissiveIntensity: 0.45,
        roughness: 0.8,
      }),
    );
    const antCount = 28;
    this.antMesh = new THREE.InstancedMesh(antGeo, antMat, antCount);
    for (let i = 0; i < antCount; i++) {
      this.ants.push({
        t: this.rng(),
        dir: i % 2 === 0 ? 1 : -1,
        speed: 0.045 + this.rng() * 0.025,
        wanderPhase: this.rng() * Math.PI * 2,
      });
    }
    this.root.add(this.antMesh);

    // === 6. BUILD MIRROR HOLLOW POND WATER STRIDERS ===
    const striderGeo = track(
      new THREE.SphereGeometry(0.045, 5, 4).scale(0.8, 0.35, 2.2),
    );
    const striderMat = track(new THREE.MeshBasicMaterial({ color: 0x9ac8d8 }));
    const striderCount = 6;
    this.striderMesh = new THREE.InstancedMesh(
      striderGeo,
      striderMat,
      striderCount,
    );
    for (let i = 0; i < striderCount; i++) {
      const a = this.rng() * Math.PI * 2;
      const r = 1.5 + this.rng() * 5.0;
      this.striders.push({
        x: pondCenter.x + Math.cos(a) * r,
        z: pondCenter.z + Math.sin(a) * r,
        vx: 0,
        vz: 0,
        kickTimer: 0.3 + this.rng() * 1.2,
      });
    }
    this.root.add(this.striderMesh);

    // === 7. BUILD WINGED MICRO-GNATS ON THOMAS CYCLICALLY-SYMMETRIC STRANGE ATTRACTOR (Zero Cubes!) ===
    const midgeCount = 36;
    const cloudA = pathData.curve
      .getPointAt(0.16)
      .add(new THREE.Vector3(2.4, 1.45, 0));
    const cloudB = pondCenter.clone().add(new THREE.Vector3(4.5, 1.35, -2.0));
    const gnatShape = new THREE.Shape();
    gnatShape.moveTo(0, 0.015);
    gnatShape.quadraticCurveTo(0.055, 0.045, 0.08, 0.005);
    gnatShape.quadraticCurveTo(0.035, -0.012, 0, -0.035);
    gnatShape.quadraticCurveTo(-0.035, -0.012, -0.08, 0.005);
    gnatShape.quadraticCurveTo(-0.055, 0.045, 0, 0.015);
    const gnatGeo = track(new THREE.ShapeGeometry(gnatShape, 4));
    gnatGeo.rotateX(-Math.PI * 0.45);
    const gnatMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xc8e8d4,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      }),
    );
    this.midgeMesh = new THREE.InstancedMesh(gnatGeo, gnatMat, midgeCount);
    for (let i = 0; i < midgeCount; i++) {
      const anchor = i < 18 ? cloudA : cloudB;
      this.midgeAnchors.push(anchor);
      this.midgeStates.push({
        x: (this.rng() - 0.5) * 2.8,
        y: (this.rng() - 0.5) * 2.8,
        z: (this.rng() - 0.5) * 2.8,
        phase: this.rng() * Math.PI * 2,
        scale: 0.75 + this.rng() * 0.65,
      });
    }
    this.root.add(this.midgeMesh);

    // === 7b. FLOATING BIOLUMINESCENT SILK-THREAD SPORE FILAMENTS ===
    const filCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.22, 0),
      new THREE.Vector3(0.025, 0.06, 0.01),
      new THREE.Vector3(-0.02, -0.1, -0.01),
      new THREE.Vector3(0.01, -0.26, 0),
    ]);
    const filGeo = track(new THREE.TubeGeometry(filCurve, 6, 0.012, 4, false));
    const filMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xb6f2d8,
        transparent: true,
        opacity: 0.62,
      }),
    );
    const filCount = 24;
    this.filamentMesh = new THREE.InstancedMesh(filGeo, filMat, filCount);
    const filSlots = [0.04, 0.09, 0.51, 0.53, 0.58, 0.6, 0.7];
    for (let i = 0; i < filCount; i++) {
      const t =
        (filSlots[i % filSlots.length] + (this.rng() - 0.5) * 0.04 + 1) % 1;
      const pt = pathData.curve.getPointAt(t);
      const ax = pt.x + (this.rng() - 0.5) * 9.0;
      const az = pt.z + (this.rng() - 0.5) * 9.0;
      this.filaments.push({
        anchor: new THREE.Vector3(
          ax,
          pathData.getTerrainHeight(ax, az) + 1.3 + this.rng() * 2.4,
          az,
        ),
        phase: this.rng() * Math.PI * 2,
        speed: 0.35 + this.rng() * 0.45,
        radius: 0.4 + this.rng() * 0.9,
      });
    }
    this.root.add(this.filamentMesh);

    // === 8. BUILD HIGH-ALTITUDE BOIDS NIGHT FLOCK (Standing Stones Ridge Sky) ===
    this.boidOrbitCenter.copy(clearingCenter).add(new THREE.Vector3(0, 17, 0));
    const boidMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xb8cad6,
        side: THREE.DoubleSide,
      }),
    );
    const boidWingGeo = track(
      new THREE.ShapeGeometry(
        (() => {
          const s = new THREE.Shape();
          s.moveTo(0, 0.05);
          s.quadraticCurveTo(0.24, 0.08, 0.42, -0.06);
          s.quadraticCurveTo(0.2, -0.04, 0, -0.06);
          s.closePath();
          return s;
        })(),
        4,
      ).rotateX(-Math.PI / 2),
    );

    const boidBodyGeo = track(
      new THREE.SphereGeometry(0.06, 6, 5).scale(0.7, 0.65, 2.4),
    );
    const boidTailGeo = track(
      new THREE.ConeGeometry(0.075, 0.16, 4)
        .scale(1, 0.15, 1)
        .rotateX(-Math.PI * 0.5),
    );
    for (let i = 0; i < 10; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(boidBodyGeo, boidMat);
      const tail = new THREE.Mesh(boidTailGeo, boidMat);
      tail.position.set(0, 0, -0.18);
      const lw = new THREE.Mesh(boidWingGeo, boidMat);
      const rw = new THREE.Mesh(boidWingGeo, boidMat);
      rw.scale.x = -1;
      g.add(body, tail, lw, rw);
      this.root.add(g);

      const a = (i / 10) * Math.PI * 2;
      const pos = this.boidOrbitCenter
        .clone()
        .add(
          new THREE.Vector3(
            Math.cos(a) * 14,
            (this.rng() - 0.5) * 4,
            Math.sin(a) * 14,
          ),
        );
      const vel = new THREE.Vector3(-Math.sin(a) * 4.5, 0, Math.cos(a) * 4.5);
      this.boids.push({
        group: g,
        leftWing: lw,
        rightWing: rw,
        pos,
        vel,
        phase: this.rng() * Math.PI * 2,
      });
    }

    // === 9. BUILD FLITTING WOODLAND WRENS (Ballistic Flap-Bound Perch Hopping) ---
    const wrenMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x9c8266,
        emissive: 0x241d15,
        emissiveIntensity: 0.35,
        roughness: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    const wrenBodyGeo = track(
      new THREE.SphereGeometry(0.08, 7, 6).scale(0.85, 0.85, 1.45),
    );
    const wrenWingGeo = track(boidWingGeo.clone().scale(0.45, 0.45, 0.45));

    const wrenHeadGeo = track(new THREE.SphereGeometry(0.048, 6, 5));
    const wrenBeakGeo = track(
      new THREE.ConeGeometry(0.012, 0.08, 4).rotateX(Math.PI * 0.5),
    );
    const wrenTailGeo = track(
      new THREE.ConeGeometry(0.032, 0.16, 4).scale(1, 0.25, 1).rotateX(-0.75),
    );
    const wrenZones = [
      [0.05, 0.11, 0.18, 0.23],
      [0.78, 0.84, 0.9, 0.95],
    ];
    for (const ts of wrenZones) {
      const perches = ts.map((t, idx) => {
        const pt = pathData.curve.getPointAt(t);
        const tang = pathData.curve.getTangentAt(t).normalize();
        const rt = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
        const side = idx % 2 === 0 ? -1 : 1;
        const px = pt.x + rt.x * side * 3.1;
        const pz = pt.z + rt.z * side * 3.1;
        return new THREE.Vector3(
          px,
          pathData.getTerrainHeight(px, pz) + 1.4 + this.rng() * 1.1,
          pz,
        );
      });

      const g = new THREE.Group();
      const body = new THREE.Mesh(wrenBodyGeo, wrenMat);
      const head = new THREE.Mesh(wrenHeadGeo, wrenMat);
      head.position.set(0, 0.055, 0.095);
      const beak = new THREE.Mesh(wrenBeakGeo, wrenMat);
      beak.position.set(0, 0.055, 0.165);
      const tail = new THREE.Mesh(wrenTailGeo, wrenMat);
      tail.position.set(0, 0.06, -0.14);
      const lw = new THREE.Mesh(wrenWingGeo, wrenMat);
      const rw = new THREE.Mesh(wrenWingGeo, wrenMat);
      rw.scale.x = -1;
      g.add(body, head, beak, tail, lw, rw);
      g.position.copy(perches[0]);
      this.root.add(g);

      this.wrens.push({
        group: g,
        leftWing: lw,
        rightWing: rw,
        perches,
        perchIdx: 0,
        flying: false,
        flightT: 0,
        startPos: perches[0].clone(),
        endPos: perches[1].clone(),
        headTimer: this.rng() * 3,
      });
    }

    // === 10. GLIDING BAYOU ALLIGATOR (Tapered U-snout + dorsal scutes + tucked webbed legs + tail wave) ===
    const gatorMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x2b3a2c,
        roughness: 0.72,
      }),
    );
    const gatorScuteMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x3b4d38,
        roughness: 0.82,
      }),
    );
    const gatorEyeMat = track(new THREE.MeshBasicMaterial({ color: 0xffc864 }));
    const gatorHead = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.24, 8, 6).scale(0.85, 0.36, 2.2)),
      gatorMat,
    );
    gatorHead.position.set(0, 0.04, 0.95);
    const gatorNostril = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.08, 6, 5).scale(1.1, 0.5, 0.8)),
      gatorScuteMat,
    );
    gatorNostril.position.set(0, 0.09, 1.38);
    const gatorBody = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.32, 8, 6).scale(0.95, 0.38, 2.3)),
      gatorMat,
    );
    gatorBody.position.set(0, 0.02, 0);
    // Dorsal osteoderm scute ridge along torso
    const scuteGeo = track(new THREE.ConeGeometry(0.045, 0.11, 4));
    for (let sc = 0; sc < 5; sc++) {
      const sMesh = new THREE.Mesh(scuteGeo, gatorScuteMat);
      sMesh.position.set(0, 0.15, 0.45 - sc * 0.24);
      this.gatorGroup.add(sMesh);
    }
    // 4 tucked swimming legs swept cleanly along the flanks
    const gLegGeo = track(
      new THREE.CapsuleGeometry(0.045, 0.26, 4, 5).rotateX(Math.PI * 0.45),
    );
    for (const [lx, lz] of [
      [-0.31, 0.36],
      [0.31, 0.36],
      [-0.3, -0.38],
      [0.3, -0.38],
    ]) {
      const leg = new THREE.Mesh(gLegGeo, gatorMat);
      leg.position.set(lx, -0.02, lz);
      leg.rotation.y = lx < 0 ? -0.32 : 0.32;
      this.gatorGroup.add(leg);
    }
    const gEyeL = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.032, 5, 5)),
      gatorEyeMat,
    );
    gEyeL.position.set(-0.11, 0.13, 0.78);
    const gEyeR = gEyeL.clone();
    gEyeR.position.x = 0.11;
    this.gatorGroup.add(gatorHead, gatorNostril, gatorBody, gEyeL, gEyeR);

    for (let s = 0; s < 5; s++) {
      const segGeo = track(
        new THREE.SphereGeometry(0.22 * (1 - s * 0.15), 6, 5).scale(
          0.8,
          0.42,
          1.8,
        ),
      );
      const seg = new THREE.Mesh(segGeo, gatorMat);
      seg.position.set(0, 0.01, -0.68 - s * 0.36);
      const tailScute = new THREE.Mesh(scuteGeo, gatorScuteMat);
      tailScute.scale.setScalar(1 - s * 0.14);
      tailScute.position.set(0, 0.11 * (1 - s * 0.12), 0);
      seg.add(tailScute);
      this.gatorGroup.add(seg);
      this.gatorTailSegments.push(seg);
    }
    this.gatorGroup.position.set(
      pondCenter.x + 3.5,
      pondCenter.y + 0.02,
      pondCenter.z,
    );
    this.root.add(this.gatorGroup);

    // === 11. BALLISTIC-LEAPING BAYOU FROGS (Hunched Torso + Gold Eyes + Articulated Z-Folded Hind Legs) ===
    const frogMat = track(
      new THREE.MeshStandardMaterial({ color: 0x4e7c44, roughness: 0.65 }),
    );
    const frogEyeMat = track(new THREE.MeshBasicMaterial({ color: 0xffe068 }));
    const frogBodyGeo = track(
      new THREE.SphereGeometry(0.082, 7, 6).scale(1.0, 0.68, 1.32),
    );
    const frogEyeGeo = track(new THREE.SphereGeometry(0.02, 5, 5));
    const frogThighGeo = track(
      new THREE.CapsuleGeometry(0.022, 0.085, 3, 5).rotateX(Math.PI * 0.5),
    );
    frogThighGeo.translate(0, 0, -0.045);
    const frogArmGeo = track(new THREE.CylinderGeometry(0.01, 0.008, 0.08, 4));
    for (let f = 0; f < 4; f++) {
      const a = (f / 4) * Math.PI * 2 + 0.4;
      const fx = pondCenter.x + Math.cos(a) * (7.2 + this.rng() * 3.5);
      const fz = pondCenter.z + Math.sin(a) * (7.2 + this.rng() * 3.5);
      const fy = Math.max(
        pondCenter.y + 0.05,
        pathData.getTerrainHeight(fx, fz) + 0.06,
      );
      const fg = new THREE.Group();
      const body = new THREE.Mesh(frogBodyGeo, frogMat);
      body.rotation.x = -0.22;
      const eyeL = new THREE.Mesh(frogEyeGeo, frogEyeMat);
      eyeL.position.set(-0.042, 0.058, 0.065);
      const eyeR = new THREE.Mesh(frogEyeGeo, frogEyeMat);
      eyeR.position.set(0.042, 0.058, 0.065);
      const armL = new THREE.Mesh(frogArmGeo, frogMat);
      armL.position.set(-0.055, -0.02, 0.065);
      armL.rotation.z = 0.25;
      const armR = new THREE.Mesh(frogArmGeo, frogMat);
      armR.position.set(0.055, -0.02, 0.065);
      armR.rotation.z = -0.25;
      const hindLegL = new THREE.Group();
      hindLegL.position.set(-0.065, -0.015, -0.045);
      hindLegL.add(new THREE.Mesh(frogThighGeo, frogMat));
      const hindLegR = new THREE.Group();
      hindLegR.position.set(0.065, -0.015, -0.045);
      hindLegR.add(new THREE.Mesh(frogThighGeo, frogMat));
      fg.add(body, eyeL, eyeR, armL, armR, hindLegL, hindLegR);
      fg.position.set(fx, fy, fz);
      this.root.add(fg);
      this.frogs.push({
        group: fg,
        hindLegL,
        hindLegR,
        basePos: new THREE.Vector3(fx, fy, fz),
        targetPos: new THREE.Vector3(fx, fy, fz),
        leaping: false,
        leapT: 0,
        croakTimer: 3 + this.rng() * 7,
      });
    }

    // === 12. DARTING BARK & DESERT LIZARDS (Wedge Head + 4 Splayed Legs + Long Whip Tail) ===
    const lizMat = track(
      new THREE.MeshStandardMaterial({ color: 0x728a4e, roughness: 0.78 }),
    );
    const lizTorsoGeo = track(
      new THREE.CapsuleGeometry(0.026, 0.2, 4, 6).rotateX(Math.PI * 0.5),
    );
    const lizHeadGeo = track(
      new THREE.ConeGeometry(0.032, 0.09, 5).rotateX(Math.PI * 0.5),
    );
    const lizTailGeo = track(
      new THREE.ConeGeometry(0.02, 0.34, 5).rotateX(-Math.PI * 0.5),
    );
    lizTailGeo.translate(0, 0, -0.17);
    const lizLegGeo = track(
      new THREE.CylinderGeometry(0.008, 0.006, 0.085, 4).rotateZ(Math.PI * 0.4),
    );
    const lizSlots = [0.54, 0.58, 0.66, 0.71]; // Bayou & Starlit Dunes
    for (const t of lizSlots) {
      const pt = pathData.curve.getPointAt(t);
      const lx = pt.x + (this.rng() - 0.5) * 6;
      const lz = pt.z + (this.rng() - 0.5) * 6;
      const ly = pathData.getTerrainHeight(lx, lz) + 0.06;
      const lg = new THREE.Group();
      const torsoL = new THREE.Mesh(lizTorsoGeo, lizMat);
      const headL = new THREE.Mesh(lizHeadGeo, lizMat);
      headL.position.set(0, 0.008, 0.15);
      const tailL = new THREE.Mesh(lizTailGeo, lizMat);
      tailL.position.set(0, 0, -0.1);
      for (const [slx, slz] of [
        [-0.045, 0.07],
        [0.045, 0.07],
        [-0.045, -0.07],
        [0.045, -0.07],
      ]) {
        const leg = new THREE.Mesh(lizLegGeo, lizMat);
        leg.position.set(slx, -0.015, slz);
        leg.rotation.y = slx < 0 ? 0.3 : -0.3;
        lg.add(leg);
      }
      lg.add(torsoL, headL, tailL);
      lg.position.set(lx, ly, lz);
      this.root.add(lg);
      this.lizards.push({
        group: lg,
        tail: tailL,
        anchor: new THREE.Vector3(lx, ly, lz),
        angle: this.rng() * Math.PI * 2,
        dartTimer: 1 + this.rng() * 3,
        phase: this.rng() * Math.PI * 2,
      });
    }

    // === 13. WOODLAND FOX (4 Articulated 2-Joint Legs + Alert Ears + White-Tipped Brush Tail!) ===
    const foxMat = track(
      new THREE.MeshStandardMaterial({ color: 0xb85e32, roughness: 0.85 }),
    );
    const foxDarkMat = track(
      new THREE.MeshStandardMaterial({ color: 0x261e1a, roughness: 0.88 }),
    );
    const foxTipMat = track(
      new THREE.MeshStandardMaterial({ color: 0xf2ece2, roughness: 0.82 }),
    );
    const foxBody = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.2, 8, 6).scale(0.76, 0.72, 2.05)),
      foxMat,
    );
    foxBody.position.set(0, 0.48, 0);

    // Head pivot with muzzle + triangular alert ears
    this.foxHeadPivot.position.set(0, 0.56, 0.38);
    const foxHead = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.13, 0.34, 7).rotateX(Math.PI * 0.5)),
      foxMat,
    );
    foxHead.position.set(0, 0.02, 0.12);
    const foxEarGeo = track(new THREE.ConeGeometry(0.042, 0.15, 5));
    const foxEarL = new THREE.Mesh(foxEarGeo, foxDarkMat);
    foxEarL.position.set(-0.075, 0.12, 0.02);
    foxEarL.rotation.z = 0.18;
    const foxEarR = new THREE.Mesh(foxEarGeo, foxDarkMat);
    foxEarR.position.set(0.075, 0.12, 0.02);
    foxEarR.rotation.z = -0.18;
    this.foxHeadPivot.add(foxHead, foxEarL, foxEarR);

    // Pivoting bushy white-tipped brush tail
    this.foxTailPivot.position.set(0, 0.48, -0.36);
    const foxTailBase = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.11, 7, 6).scale(0.72, 0.72, 2.2)),
      foxMat,
    );
    foxTailBase.position.set(0, -0.04, -0.24);
    foxTailBase.rotation.x = 0.18;
    const foxTailTip = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.075, 0.24, 6).rotateX(-Math.PI * 0.5)),
      foxTipMat,
    );
    foxTailTip.position.set(0, -0.08, -0.5);
    this.foxTailPivot.add(foxTailBase, foxTailTip);

    // 4 Articulated 2-Joint Fox Legs (russet upper thigh + dark charcoal lower sock)
    const fUpGeo = track(new THREE.CylinderGeometry(0.036, 0.052, 0.26, 6));
    fUpGeo.translate(0, -0.13, 0);
    const fLowGeo = track(new THREE.CylinderGeometry(0.022, 0.032, 0.26, 5));
    fLowGeo.translate(0, -0.13, 0);
    const foxSockets: [number, number, number][] = [
      [-0.12, 0.44, 0.26],
      [0.12, 0.44, 0.26],
      [-0.12, 0.44, -0.26],
      [0.12, 0.44, -0.26],
    ];
    for (const [fx, fy, fz] of foxSockets) {
      const upperPivot = new THREE.Group();
      upperPivot.position.set(fx, fy, fz);
      const lowerPivot = new THREE.Group();
      lowerPivot.position.set(0, -0.24, 0);
      lowerPivot.add(new THREE.Mesh(fLowGeo, foxDarkMat));
      upperPivot.add(new THREE.Mesh(fUpGeo, foxMat), lowerPivot);
      this.foxGroup.add(upperPivot);
      this.foxLegs.push({ upperPivot, lowerPivot });
    }
    this.foxGroup.add(foxBody, this.foxHeadPivot, this.foxTailPivot);
    const fAnchor = pathData.curve.getPointAt(0.06);
    this.foxCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(fAnchor.x - 10, 0, fAnchor.z - 6),
        new THREE.Vector3(fAnchor.x + 2, 0, fAnchor.z + 5),
        new THREE.Vector3(fAnchor.x + 12, 0, fAnchor.z - 4),
        new THREE.Vector3(fAnchor.x + 1, 0, fAnchor.z - 12),
      ],
      true,
    );
    this.root.add(this.foxGroup);

    // === 14. SCULPTED 4-WING HOVER-DART DRAGONFLIES (Needle Abdomen + Gossamer Wings) ===
    const dfWingMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x8ef8ec,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      }),
    );
    const dfBodyMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x2ec8b8,
        emissive: 0x166860,
        emissiveIntensity: 0.5,
        roughness: 0.35,
      }),
    );
    const dfBodyGeo = track(
      new THREE.CylinderGeometry(0.014, 0.008, 0.34, 5).rotateX(Math.PI * 0.5),
    );
    const dfWingShape = new THREE.Shape();
    dfWingShape.moveTo(-0.22, 0);
    dfWingShape.quadraticCurveTo(-0.11, 0.032, 0, 0.008);
    dfWingShape.quadraticCurveTo(0.11, 0.032, 0.22, 0);
    dfWingShape.quadraticCurveTo(0.11, -0.022, 0, -0.008);
    dfWingShape.quadraticCurveTo(-0.11, -0.022, -0.22, 0);
    const dfWingGeo = track(
      new THREE.ShapeGeometry(dfWingShape, 6).rotateX(-Math.PI / 2),
    );
    for (let d = 0; d < 6; d++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(dfBodyGeo, dfBodyMat);
      const foreWings = new THREE.Mesh(dfWingGeo, dfWingMat);
      foreWings.position.set(0, 0.015, 0.04);
      const hindWings = new THREE.Mesh(dfWingGeo, dfWingMat);
      hindWings.position.set(0, 0.012, -0.02);
      hindWings.scale.set(0.88, 1, 0.92);
      g.add(body, foreWings, hindWings);
      const a = this.rng() * Math.PI * 2;
      const pos = new THREE.Vector3(
        pondCenter.x + Math.cos(a) * (4.5 + this.rng() * 4.5),
        pondCenter.y + 1.0 + this.rng() * 0.7,
        pondCenter.z + Math.sin(a) * (4.5 + this.rng() * 4.5),
      );
      g.position.copy(pos);
      this.root.add(g);
      this.dragonflies.push({
        group: g,
        foreWings,
        hindWings,
        pos: pos.clone(),
        target: pos.clone(),
        hoverTimer: 0.6 + this.rng() * 1.4,
        anchor: pos.clone(),
        phase: this.rng() * Math.PI * 2,
      });
    }

    // === 15. SOARING NIGHT HERON (Tucked S-Neck + Dagger Bill + Bowed Airfoil Wings + Trailing Legs) ===
    this.heronCenter
      .copy(coveCenter ?? pondCenter)
      .add(new THREE.Vector3(0, 9.5, 0));
    const heronMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd8e0e6,
        roughness: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    const heronBillMat = track(
      new THREE.MeshStandardMaterial({ color: 0xd8b256, roughness: 0.65 }),
    );
    const hBody = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.22, 8, 6).scale(0.65, 0.6, 2.4)),
      heronMat,
    );
    // Signature tucked S-curved heron neck + dagger beak
    const hNeckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.04, 0.42),
      new THREE.Vector3(0, -0.06, 0.62),
      new THREE.Vector3(0, 0.14, 0.72),
    ]);
    const hNeck = new THREE.Mesh(
      track(new THREE.TubeGeometry(hNeckCurve, 6, 0.055, 5, false)),
      heronMat,
    );
    const hBill = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.025, 0.36, 5).rotateX(Math.PI * 0.5)),
      heronBillMat,
    );
    hBill.position.set(0, 0.14, 0.92);
    // Long trailing stick legs extending behind tail
    const hLegGeo = track(
      new THREE.CylinderGeometry(0.012, 0.01, 0.95, 4).rotateX(Math.PI * 0.5),
    );
    const hLegL = new THREE.Mesh(hLegGeo, heronBillMat);
    hLegL.position.set(-0.06, -0.04, -0.92);
    const hLegR = new THREE.Mesh(hLegGeo, heronBillMat);
    hLegR.position.set(0.06, -0.04, -0.92);
    // Cambered bowed heron wings
    const hWingGeo = track(new THREE.PlaneGeometry(1.65, 0.42, 8, 2));
    hWingGeo.rotateX(-Math.PI / 2);
    hWingGeo.translate(0.825, 0, 0);
    const hwPos = hWingGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < hwPos.count; i++) {
      const u = hwPos.getX(i) / 1.65;
      const bow = Math.sin(u * Math.PI) * 0.24 - u * u * 0.18;
      const sweep = u * u * 0.28;
      hwPos.setXYZ(
        i,
        hwPos.getX(i),
        bow,
        hwPos.getZ(i) * (1 - u * 0.48) - sweep,
      );
    }
    hWingGeo.computeVertexNormals();
    this.heronLeftWing = new THREE.Mesh(hWingGeo, heronMat);
    this.heronRightWing = new THREE.Mesh(hWingGeo, heronMat);
    this.heronRightWing.scale.x = -1;
    this.heronGroup.add(
      hBody,
      hNeck,
      hBill,
      hLegL,
      hLegR,
      this.heronLeftWing,
      this.heronRightWing,
    );
    this.root.add(this.heronGroup);

    // === 16. ECHOLOCATING CAVE BATS (Echoing Cavern) ===
    const batMat = track(
      new THREE.MeshBasicMaterial({ color: 0x5c5070, side: THREE.DoubleSide }),
    );
    const batWingGeo = track(boidWingGeo.clone().scale(0.65, 0.65, 0.65));
    for (let b = 0; b < 5; b++) {
      const g = new THREE.Group();
      const lw = new THREE.Mesh(batWingGeo, batMat);
      const rw = new THREE.Mesh(batWingGeo, batMat);
      rw.scale.x = -1;
      g.add(lw, rw);
      this.root.add(g);
      this.bats.push({
        group: g,
        leftWing: lw,
        rightWing: rw,
        anchor: pathData.cavernCenter
          .clone()
          .add(new THREE.Vector3(0, 3.6 + (b % 3) * 0.7, 0)),
        phase: this.rng() * Math.PI * 2,
      });
    }
  }

  private placeStagInSector(sector: number) {
    const t = (sector * 0.25 + 0.08 + this.rng() * 0.1) % 1;
    const pt = this.pathData.curve.getPointAt(t);
    const tang = this.pathData.curve.getTangentAt(t).normalize();
    const rt = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
    const side = this.rng() < 0.5 ? -1 : 1;
    const dist = 10.5 + this.rng() * 5.0;
    const sx = pt.x + rt.x * side * dist;
    const sz = pt.z + rt.z * side * dist;
    this.stagHomePos.set(sx, this.pathData.getTerrainHeight(sx, sz), sz);
    this.stagGroup.position.copy(this.stagHomePos);
    this.stagState = 'grazing';
    this.stagStareTimer = 0;
  }

  private deformOwlWing(
    wing: { mesh: THREE.Mesh; baseY: Float32Array; spanNorm: Float32Array },
    flapPhase: number,
    flapAmp: number,
  ) {
    const pos = wing.mesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const u = wing.spanNorm[i];
      // Traveling aerodynamic wave along wingspan: wingtips flex & trail behind shoulder
      const wave = Math.sin(flapPhase - u * 1.45) * flapAmp * Math.pow(u, 1.25);
      // Slight gentle dihedral arch during glides
      const glideArch = u * 0.14 - u * u * 0.16;
      pos.setY(i, wing.baseY[i] + wave + glideArch);
    }
    pos.needsUpdate = true;
  }

  update(params: {
    elapsed: number;
    delta: number;
    cameraPos: THREE.Vector3;
    cameraForward: THREE.Vector3;
    lanternAimPos: THREE.Vector3;
    stillnessSec: number;
    onOwlCall?: () => void;
    onWingRustle?: () => void;
    onFrogCroak?: () => void;
    onFrogSplash?: (x: number, y: number, z: number) => void;
  }): string | null {
    const {
      elapsed,
      delta,
      cameraPos,
      cameraForward,
      lanternAimPos,
      stillnessSec,
      onOwlCall,
      onWingRustle,
      onFrogCroak,
      onFrogSplash,
    } = params;

    // === 1. SCULPTED NIGHT OWL ===
    const thetaOU = 0.65;
    const sigmaOU = 2.4;
    const sqrtDt = Math.sqrt(delta);
    this.owlVelR +=
      (-thetaOU * this.owlRadiusOffset * 0.5 - 0.8 * this.owlVelR) * delta +
      (this.rng() - 0.5) * sigmaOU * sqrtDt;
    this.owlVelY +=
      (-thetaOU * this.owlAltOffset * 0.6 - 0.9 * this.owlVelY) * delta +
      (this.rng() - 0.5) * 1.4 * sqrtDt;
    this.owlRadiusOffset = THREE.MathUtils.clamp(
      this.owlRadiusOffset + this.owlVelR * delta,
      -8,
      8,
    );
    this.owlAltOffset = THREE.MathUtils.clamp(
      this.owlAltOffset + this.owlVelY * delta,
      -2.5,
      3.5,
    );

    this.owlAngle = (this.owlAngle + delta * 0.04) % 1;
    const baseCurvePt = this.pathData.curve.getPointAt(this.owlAngle);
    const ox =
      baseCurvePt.x + Math.cos(elapsed * 0.28) * (7.5 + this.owlRadiusOffset);
    const oz =
      baseCurvePt.z + Math.sin(elapsed * 0.28) * (7.5 + this.owlRadiusOffset);
    const oy = this.pathData.getTerrainHeight(ox, oz) + 8.6 + this.owlAltOffset;

    this.tmpVec.set(ox, oy, oz);
    this.tmpVec2.subVectors(this.tmpVec, this.owlPrevPos);
    const speed = Math.max(0.01, this.tmpVec2.length() / delta);
    const heading = Math.atan2(this.tmpVec2.x, this.tmpVec2.z);
    let dHeading = heading - this.owlPrevHeading;
    if (dHeading > Math.PI) dHeading -= Math.PI * 2;
    if (dHeading < -Math.PI) dHeading += Math.PI * 2;
    const yawRate = dHeading / delta;

    const bankAngle = THREE.MathUtils.clamp(
      Math.atan((speed * yawRate) / 9.81),
      -0.52,
      0.52,
    );

    this.owlGroup.position.copy(this.tmpVec);
    this.owlGroup.rotation.set(0, heading, -bankAngle);
    this.owlPrevPos.copy(this.tmpVec);
    this.owlPrevHeading = heading;

    // Smooth traveling-wave wingbeat (2.4s gentle beats -> 4.6s effortless soaring glide)
    this.owlCycleTimer = (this.owlCycleTimer + delta) % 7.0;
    const isFlapping = this.owlCycleTimer < 2.4;
    const flapAmp = isFlapping
      ? Math.sin((this.owlCycleTimer / 2.4) * Math.PI) * 0.55
      : 0.04;
    const flapPhase = elapsed * 8.2;
    this.deformOwlWing(this.owlLeftWing, flapPhase, flapAmp);
    this.deformOwlWing(this.owlRightWing, flapPhase, flapAmp);

    this.owlCallCooldown -= delta;
    if (this.owlCallCooldown <= 0) {
      if (
        this.owlGroup.position.distanceToSquared(cameraPos) < 55 * 55 &&
        onOwlCall
      ) {
        onOwlCall();
      }
      this.owlCallCooldown = 18 + this.rng() * 18;
    }

    // === 2. SCULPTED FOREST STAG ===
    const distToStag = this.stagGroup.position.distanceTo(cameraPos);
    this.tmpVec.subVectors(this.stagGroup.position, cameraPos).normalize();
    const lookAtStag = cameraForward.dot(this.tmpVec);
    const calmBonus = stillnessSec > 1.8 ? 3.5 : 0;

    if (this.stagState === 'grazing') {
      const targetPitch = 0.52 + Math.sin(elapsed * 1.1) * 0.07;
      this.stagNeckPivot.rotation.x = THREE.MathUtils.lerp(
        this.stagNeckPivot.rotation.x,
        targetPitch,
        1 - Math.exp(-delta * 2.5),
      );
      if (distToStag < 24) this.stagState = 'alert';
    } else if (this.stagState === 'alert') {
      this.stagNeckPivot.rotation.x = THREE.MathUtils.lerp(
        this.stagNeckPivot.rotation.x,
        -0.06 + Math.sin(elapsed * 1.6) * 0.03,
        1 - Math.exp(-delta * 3.0),
      );
      const targetYaw = Math.atan2(
        cameraPos.x - this.stagGroup.position.x,
        cameraPos.z - this.stagGroup.position.z,
      );
      this.stagGroup.rotation.y = THREE.MathUtils.lerp(
        this.stagGroup.rotation.y,
        targetYaw,
        1 - Math.exp(-delta * 2.0),
      );

      if (lookAtStag > 0.88 && distToStag < 19) {
        this.stagStareTimer += delta;
      } else {
        this.stagStareTimer = Math.max(0, this.stagStareTimer - delta * 0.5);
      }

      if (this.stagStareTimer > 2.6 + calmBonus || distToStag < 9.5) {
        this.stagState = 'retreating';
        this.stagEscapeT = 0;
        this.stagEscapeP0.copy(this.stagGroup.position);
        const away = this.stagGroup.position
          .clone()
          .sub(cameraPos)
          .setY(0)
          .normalize();
        const side = new THREE.Vector3(-away.z, 0, away.x).multiplyScalar(
          this.rng() < 0.5 ? 1 : -1,
        );
        this.stagEscapeP1
          .copy(this.stagEscapeP0)
          .addScaledVector(side, 5)
          .addScaledVector(away, 5);
        this.stagEscapeP2
          .copy(this.stagEscapeP0)
          .addScaledVector(side, 8)
          .addScaledVector(away, 14);
        this.stagEscapeP3
          .copy(this.stagEscapeP0)
          .addScaledVector(side, 4)
          .addScaledVector(away, 24);
      } else if (distToStag > 32) {
        this.stagState = 'grazing';
      }
    } else if (this.stagState === 'retreating') {
      this.stagEscapeT += delta * 0.24;
      const u = Math.min(1, this.stagEscapeT);
      const inv = 1 - u;

      const nx =
        inv * inv * inv * this.stagEscapeP0.x +
        3 * inv * inv * u * this.stagEscapeP1.x +
        3 * inv * u * u * this.stagEscapeP2.x +
        u * u * u * this.stagEscapeP3.x;
      const nz =
        inv * inv * inv * this.stagEscapeP0.z +
        3 * inv * inv * u * this.stagEscapeP1.z +
        3 * inv * u * u * this.stagEscapeP2.z +
        u * u * u * this.stagEscapeP3.z;
      const ny = this.pathData.getTerrainHeight(nx, nz);

      const moveDx = nx - this.stagGroup.position.x;
      const moveDz = nz - this.stagGroup.position.z;
      const stepDist = Math.hypot(moveDx, moveDz);
      const moveSpeed = delta > 0.0001 ? stepDist / delta : 0;
      if (stepDist > 0.01) {
        this.stagGroup.rotation.y = Math.atan2(moveDx, moveDz);
      }

      // Lock 2-joint quadruped stride phase directly to ground distance traveled (zero foot-skating / no running in place)
      const strideAmp =
        u < 1 ? THREE.MathUtils.clamp(moveSpeed / 3.8, 0, 1) : 0;
      if (strideAmp > 0.04) {
        this.stagGaitPhase += stepDist * 2.2;
      }
      const bodyHeave =
        Math.abs(Math.sin(this.stagGaitPhase)) * 0.08 * strideAmp;
      this.stagGroup.position.set(nx, ny + bodyHeave, nz);

      const offsets = [0, Math.PI, Math.PI * 0.5, Math.PI * 1.5];
      const legBlend = 1 - Math.exp(-delta * 10);
      for (let l = 0; l < 4; l++) {
        const ph = this.stagGaitPhase + offsets[l];
        const isFront = l < 2;
        const targetUpper =
          strideAmp > 0.04 ? Math.sin(ph) * 0.42 * strideAmp : 0;
        // Front knees bend backward (+), hind hocks bend forward (-) on recovery stroke
        const kneeBend =
          strideAmp > 0.04
            ? Math.max(0, Math.sin(ph - 0.85)) * 0.68 * strideAmp
            : 0;
        const targetLower = isFront ? kneeBend : -kneeBend * 0.75;
        this.stagLegs[l].upperPivot.rotation.x = THREE.MathUtils.lerp(
          this.stagLegs[l].upperPivot.rotation.x,
          targetUpper,
          legBlend,
        );
        this.stagLegs[l].lowerPivot.rotation.x = THREE.MathUtils.lerp(
          this.stagLegs[l].lowerPivot.rotation.x,
          targetLower,
          legBlend,
        );
      }

      if (u >= 1) {
        this.stagResetTimer += delta;
        if (this.stagResetTimer > 12 && distToStag > 34) {
          this.stagResetTimer = 0;
          this.placeStagInSector(Math.floor(this.rng() * 4));
        } else if (this.stagResetTimer > 3.5 && distToStag > 15) {
          this.stagResetTimer = 0;
          this.stagStareTimer = 0;
          this.stagState = 'grazing';
        }
      }
    }

    if (this.stagState !== 'retreating') {
      for (let l = 0; l < 4; l++) {
        this.stagLegs[l].upperPivot.rotation.x = THREE.MathUtils.lerp(
          this.stagLegs[l].upperPivot.rotation.x,
          0,
          1 - Math.exp(-delta * 6),
        );
        this.stagLegs[l].lowerPivot.rotation.x = THREE.MathUtils.lerp(
          this.stagLegs[l].lowerPivot.rotation.x,
          0,
          1 - Math.exp(-delta * 6),
        );
      }
    }

    // === 3. SWALLOWTAIL LUNA MOTHS ===
    for (let i = 0; i < this.moths.length; i++) {
      const m = this.moths[i];
      m.theta += delta * (1.7 + (i % 2) * 0.35);
      const spiralCycle = Math.sin(m.theta * 0.25 + m.phase);
      const r = m.baseRadius * Math.exp(m.spiralB * spiralCycle * 3.5);

      const targetAnchor =
        i === 0 && stillnessSec > 2.2
          ? this.tmpVec.copy(m.anchor).lerp(lanternAimPos, 0.25)
          : m.anchor;

      const mx = targetAnchor.x + Math.cos(m.theta) * r;
      const mz = targetAnchor.z + Math.sin(m.theta) * r;
      const my =
        targetAnchor.y +
        Math.sin(m.theta * 1.7 + m.phase) * 0.45 +
        Math.sin(elapsed * 14 + m.phase) * 0.04;

      m.group.position.set(mx, my, mz);
      m.group.rotation.set(
        Math.sin(m.theta * 1.7 + m.phase) * 0.22,
        -m.theta,
        Math.cos(m.theta * 0.5 + m.phase) * 0.34,
      );

      const flap = Math.sin(elapsed * 20 + m.phase) * 0.8;
      m.leftWing.rotation.z = flap;
      m.rightWing.rotation.z = -flap;
    }

    // === 4. POND RIPPLES ===
    this.rippleAge += delta;
    this.rippleCooldown -= delta;
    if (this.rippleCooldown <= 0) {
      this.rippleAge = 0;
      (this.rippleMaterial.uniforms.uOrigin.value as THREE.Vector2).set(
        0.28 + this.rng() * 0.44,
        0.28 + this.rng() * 0.44,
      );
      this.rippleCooldown = 5.5 + this.rng() * 6.5;
    }
    this.rippleMaterial.uniforms.uAge.value = this.rippleAge;

    // === 5. TRAILSIDE ANT TRAIL (Pheromone-Guided Spline Following) ===
    for (let i = 0; i < this.ants.length; i++) {
      const a = this.ants[i];
      a.t += a.dir * a.speed * delta;
      if (a.t > 1) {
        a.t = 1;
        a.dir = -1;
      } else if (a.t < 0) {
        a.t = 0;
        a.dir = 1;
      }
      this.antCurve.getPointAt(a.t, this.tmpVec);
      const tang = this.antCurve.getTangentAt(a.t);
      const lateral = Math.sin(elapsed * 4.5 + a.wanderPhase) * 0.06;
      this.antDummy.position.set(
        this.tmpVec.x - tang.z * lateral,
        this.tmpVec.y,
        this.tmpVec.z + tang.x * lateral,
      );
      this.antDummy.rotation.set(
        0,
        Math.atan2(tang.x * a.dir, tang.z * a.dir),
        0,
      );
      this.antDummy.scale.setScalar(1);
      this.antDummy.updateMatrix();
      this.antMesh.setMatrixAt(i, this.antDummy.matrix);
    }
    this.antMesh.instanceMatrix.needsUpdate = true;

    // === 6. MIRROR HOLLOW WATER STRIDERS (Burst-Glide Impulsive Propulsion) ===
    for (let i = 0; i < this.striders.length; i++) {
      const st = this.striders[i];
      st.kickTimer -= delta;
      if (st.kickTimer <= 0) {
        // Discrete impulsive rowing kick biased back toward pond center if near edge
        const toCenterAngle = Math.atan2(
          this.pondCenter.z - st.z,
          this.pondCenter.x - st.x,
        );
        const distFromCenter = Math.hypot(
          st.x - this.pondCenter.x,
          st.z - this.pondCenter.z,
        );
        const angle =
          distFromCenter > 6.5
            ? toCenterAngle + (this.rng() - 0.5) * 0.8
            : this.rng() * Math.PI * 2;
        const kickSpeed = 1.6 + this.rng() * 1.1;
        st.vx = Math.cos(angle) * kickSpeed;
        st.vz = Math.sin(angle) * kickSpeed;
        st.kickTimer = 0.85 + this.rng() * 1.1;
      }
      // Exponential viscous water drag: v(t) = v0 * exp(-gamma * t)
      const drag = Math.exp(-delta * 2.8);
      st.vx *= drag;
      st.vz *= drag;
      st.x += st.vx * delta;
      st.z += st.vz * delta;

      this.antDummy.position.set(st.x, this.pondCenter.y + 0.04, st.z);
      this.antDummy.rotation.set(0, Math.atan2(st.vx, st.vz), 0);
      this.antDummy.scale.setScalar(1);
      this.antDummy.updateMatrix();
      this.striderMesh.setMatrixAt(i, this.antDummy.matrix);
    }
    this.striderMesh.instanceMatrix.needsUpdate = true;

    // === 7. WINGED MICRO-GNATS ON THOMAS CYCLICALLY-SYMMETRIC STRANGE ATTRACTOR ===
    const bThomas = 0.208;
    const dtT = Math.min(0.04, delta) * 1.65;
    for (let i = 0; i < this.midgeStates.length; i++) {
      const s = this.midgeStates[i];
      const anchor = this.midgeAnchors[i];
      const dx = Math.sin(s.y) - bThomas * s.x;
      const dy = Math.sin(s.z) - bThomas * s.y;
      const dz = Math.sin(s.x) - bThomas * s.z;
      s.x += dx * dtT;
      s.y += dy * dtT;
      s.z += dz * dtT;

      this.antDummy.position.set(
        anchor.x + s.x * 0.38,
        anchor.y + s.y * 0.28,
        anchor.z + s.z * 0.38,
      );
      this.antDummy.rotation.set(
        Math.sin(elapsed * 22 + s.phase) * 0.45,
        Math.atan2(dx, dz),
        Math.cos(elapsed * 18 + s.phase) * 0.35,
      );
      const wingBeat = 0.55 + Math.abs(Math.sin(elapsed * 24 + s.phase)) * 0.75;
      this.antDummy.scale.set(s.scale, s.scale * wingBeat, s.scale);
      this.antDummy.updateMatrix();
      this.midgeMesh.setMatrixAt(i, this.antDummy.matrix);
    }
    this.midgeMesh.instanceMatrix.needsUpdate = true;

    // === 7b. FLOATING SILK-THREAD SPORE FILAMENTS ===
    for (let i = 0; i < this.filaments.length; i++) {
      const fl = this.filaments[i];
      const t = elapsed * fl.speed + fl.phase;
      this.antDummy.position.set(
        fl.anchor.x + Math.sin(t) * fl.radius,
        fl.anchor.y + Math.sin(t * 0.65) * 0.42,
        fl.anchor.z + Math.cos(t * 0.8) * fl.radius,
      );
      this.antDummy.rotation.set(
        Math.sin(t * 1.1) * 0.28,
        t * 0.4,
        Math.cos(t * 0.9) * 0.24,
      );
      this.antDummy.scale.setScalar(1);
      this.antDummy.updateMatrix();
      this.filamentMesh.setMatrixAt(i, this.antDummy.matrix);
    }
    this.filamentMesh.instanceMatrix.needsUpdate = true;

    // === 8. HIGH-ALTITUDE BOIDS NIGHT FLOCK (Separation + Alignment + Cohesion) ===
    for (let i = 0; i < this.boids.length; i++) {
      const b = this.boids[i];
      let sepX = 0,
        sepY = 0,
        sepZ = 0;
      let aliX = 0,
        aliY = 0,
        aliZ = 0;
      let cohX = 0,
        cohY = 0,
        cohZ = 0;
      let count = 0;

      for (let j = 0; j < this.boids.length; j++) {
        if (i === j) continue;
        const other = this.boids[j];
        const dx = b.pos.x - other.pos.x;
        const dy = b.pos.y - other.pos.y;
        const dz = b.pos.z - other.pos.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq < 64 && dSq > 0.001) {
          count++;
          aliX += other.vel.x;
          aliY += other.vel.y;
          aliZ += other.vel.z;
          cohX += other.pos.x;
          cohY += other.pos.y;
          cohZ += other.pos.z;
          if (dSq < 9) {
            const inv = 1 / dSq;
            sepX += dx * inv;
            sepY += dy * inv;
            sepZ += dz * inv;
          }
        }
      }

      if (count > 0) {
        aliX /= count;
        aliY /= count;
        aliZ /= count;
        cohX = cohX / count - b.pos.x;
        cohY = cohY / count - b.pos.y;
        cohZ = cohZ / count - b.pos.z;
      }

      // Gentle orbital steering around Standing Stones ridge sky
      const toCenterX = this.boidOrbitCenter.x - b.pos.x;
      const toCenterY = this.boidOrbitCenter.y - b.pos.y;
      const toCenterZ = this.boidOrbitCenter.z - b.pos.z;

      b.vel.x +=
        (sepX * 3.8 + aliX * 0.28 + cohX * 0.45 + toCenterX * 0.14) * delta;
      b.vel.y +=
        (sepY * 2.5 + aliY * 0.25 + cohY * 0.4 + toCenterY * 0.25) * delta;
      b.vel.z +=
        (sepZ * 3.8 + aliZ * 0.28 + cohZ * 0.45 + toCenterZ * 0.14) * delta;

      const spd = b.vel.length();
      if (spd > 6.5) b.vel.multiplyScalar(6.5 / spd);
      else if (spd < 3.4 && spd > 0.01) b.vel.multiplyScalar(3.4 / spd);

      b.pos.addScaledVector(b.vel, delta);
      b.group.position.copy(b.pos);
      b.group.rotation.y = Math.atan2(b.vel.x, b.vel.z);
      // Bank smoothly into lateral steering curvature + alternate flap & glide arcs
      const steerBank = THREE.MathUtils.clamp(
        (sepX + cohX) * 0.14,
        -0.65,
        0.65,
      );
      b.group.rotation.z = THREE.MathUtils.lerp(
        b.group.rotation.z,
        steerBank,
        1 - Math.exp(-delta * 6),
      );
      const glideMod = Math.sin(elapsed * 0.9 + b.phase) > -0.25 ? 1.0 : 0.15;
      const flap = Math.sin(elapsed * 11 + b.phase) * 0.65 * glideMod;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
    }

    // === 9. FLITTING WOODLAND WRENS (Ballistic Flap-Bound Arcs) ===
    for (let i = 0; i < this.wrens.length; i++) {
      const w = this.wrens[i];
      if (!w.flying) {
        w.headTimer -= delta;
        if (w.headTimer <= 0) {
          w.group.rotation.y += (this.rng() - 0.5) * 1.4;
          w.headTimer = 1.2 + this.rng() * 2.2;
        }
        w.leftWing.rotation.z = 0;
        w.rightWing.rotation.z = 0;
        // Flit away along a ballistic flap-bound arc when player approaches within 11 units
        if (w.group.position.distanceToSquared(cameraPos) < 11 * 11) {
          w.flying = true;
          w.flightT = 0;
          w.startPos.copy(w.group.position);
          w.perchIdx = (w.perchIdx + 1) % w.perches.length;
          w.endPos.copy(w.perches[w.perchIdx]);
          if (onWingRustle) onWingRustle();
        }
      } else {
        w.flightT += delta * 0.55;
        const u = Math.min(1, w.flightT);
        // Parabolic ballistic hop + 3 rapid flap-bound undulations
        const baseArc = 4 * u * (1 - u) * 1.8;
        const boundHop = Math.abs(Math.sin(u * Math.PI * 3)) * 0.35;
        const wx = THREE.MathUtils.lerp(w.startPos.x, w.endPos.x, u);
        const wz = THREE.MathUtils.lerp(w.startPos.z, w.endPos.z, u);
        const wy =
          THREE.MathUtils.lerp(w.startPos.y, w.endPos.y, u) +
          baseArc +
          boundHop;

        w.group.rotation.y = Math.atan2(
          w.endPos.x - w.startPos.x,
          w.endPos.z - w.startPos.z,
        );
        w.group.position.set(wx, wy, wz);
        // Tuck wings briefly on ballistic flap-bound crests!
        const boundTuck = Math.sin(u * Math.PI * 3) > 0.65;
        const flap = boundTuck ? -0.55 : Math.sin(elapsed * 26) * 0.85;
        w.leftWing.rotation.z = flap;
        w.rightWing.rotation.z = -flap;

        if (u >= 1) {
          w.flying = false;
        }
      }
    }

    // === 10. GLIDING BAYOU ALLIGATOR (Anguilliform Swimming Wave) ===
    this.gatorAngle += delta * 0.14;
    const gx = this.pondCenter.x + Math.cos(this.gatorAngle) * 5.8;
    const gz = this.pondCenter.z + Math.sin(this.gatorAngle) * 4.6;
    const gHeading = Math.atan2(
      -Math.sin(this.gatorAngle) * 5.8,
      Math.cos(this.gatorAngle) * 4.6,
    );
    this.gatorGroup.position.set(gx, this.pondCenter.y + 0.03, gz);
    this.gatorGroup.rotation.y = gHeading;
    for (let s = 0; s < this.gatorTailSegments.length; s++) {
      // Anguilliform wave: sin(k*s - w*t) increasing in amplitude toward tail tip
      this.gatorTailSegments[s].position.x =
        Math.sin(s * 0.75 - elapsed * 2.6) * (0.06 + s * 0.045);
    }

    // === 11. BALLISTIC-LEAPING BAYOU FROGS (Z-Folded Hind Legs Extend Straight in Mid-Air!) ===
    for (const f of this.frogs) {
      f.croakTimer -= delta;
      if (f.croakTimer <= 0) {
        if (
          f.group.position.distanceToSquared(cameraPos) < 34 * 34 &&
          onFrogCroak
        ) {
          onFrogCroak();
        }
        f.croakTimer = 6 + this.rng() * 9;
      }
      if (!f.leaping) {
        // Subtle throat-breathing pulse + Z-folded crouching hind legs
        f.group.scale.y = 1 + Math.sin(elapsed * 4.2) * 0.08;
        f.hindLegL.rotation.x = 0.55;
        f.hindLegR.rotation.x = 0.55;
        f.group.rotation.x = 0;
        if (f.group.position.distanceToSquared(cameraPos) < 9.5 * 9.5) {
          f.leaping = true;
          f.leapT = 0;
          const ang = Math.atan2(
            f.group.position.z - cameraPos.z,
            f.group.position.x - cameraPos.x,
          );
          const nx = f.group.position.x + Math.cos(ang) * 2.2;
          const nz = f.group.position.z + Math.sin(ang) * 2.2;
          f.basePos.copy(f.group.position);
          f.targetPos.set(
            nx,
            Math.max(
              this.pondCenter.y + 0.04,
              this.pathData.getTerrainHeight(nx, nz) + 0.06,
            ),
            nz,
          );
          f.group.rotation.y = Math.atan2(
            f.targetPos.x - f.basePos.x,
            f.targetPos.z - f.basePos.z,
          );
        }
      } else {
        f.leapT += delta * 1.9;
        const u = Math.min(1, f.leapT);
        const arc = 4 * u * (1 - u) * 0.85;
        f.group.scale.y = 1;
        f.group.position.set(
          THREE.MathUtils.lerp(f.basePos.x, f.targetPos.x, u),
          THREE.MathUtils.lerp(f.basePos.y, f.targetPos.y, u) + arc,
          THREE.MathUtils.lerp(f.basePos.z, f.targetPos.z, u),
        );
        // Pitch along ballistic arc & snap hind legs straight behind!
        f.group.rotation.x = -(0.5 - u) * 0.9;
        const ext = Math.sin(u * Math.PI);
        f.hindLegL.rotation.x = THREE.MathUtils.lerp(0.55, -0.35, ext);
        f.hindLegR.rotation.x = THREE.MathUtils.lerp(0.55, -0.35, ext);
        if (u >= 1) {
          f.leaping = false;
          if (
            onFrogSplash &&
            f.group.position.y <= this.pondCenter.y + 0.16 &&
            f.group.position.distanceToSquared(cameraPos) < 36 * 36
          ) {
            onFrogSplash(
              f.group.position.x,
              this.pondCenter.y,
              f.group.position.z,
            );
          }
        }
      }
    }

    // === 12. DARTING BARK & DESERT LIZARDS (Lateral S-Wave Scurry + Freeze-Bask Head Bob) ===
    for (const l of this.lizards) {
      l.dartTimer -= delta;
      if (l.dartTimer <= 0) {
        l.angle += (this.rng() - 0.5) * 2.2;
        l.dartTimer = 1.4 + this.rng() * 3.2;
      }
      const lx = l.anchor.x + Math.cos(l.angle) * 0.85;
      const lz = l.anchor.z + Math.sin(l.angle) * 0.85;
      const dx = lx - l.group.position.x;
      const dz = lz - l.group.position.z;
      const moving = dx * dx + dz * dz > 0.006;
      l.group.position.x = THREE.MathUtils.lerp(
        l.group.position.x,
        lx,
        1 - Math.exp(-delta * 7),
      );
      l.group.position.z = THREE.MathUtils.lerp(
        l.group.position.z,
        lz,
        1 - Math.exp(-delta * 7),
      );
      const bob =
        !moving && Math.sin(elapsed * 0.9 + l.phase) > 0.72
          ? Math.abs(Math.sin(elapsed * 10 + l.phase)) * 0.025
          : 0;
      l.group.position.y =
        this.pathData.getTerrainHeight(l.group.position.x, l.group.position.z) +
        0.05 +
        bob;
      if (moving) {
        l.group.rotation.y =
          Math.atan2(dx, dz) + Math.sin(elapsed * 26 + l.phase) * 0.14;
      }
      l.tail.rotation.y = moving
        ? Math.sin(elapsed * 26 + l.phase - 1.2) * 0.48
        : Math.sin(elapsed * 1.6 + l.phase) * 0.08;
    }

    // === 13. WOODLAND FOX (Distance-Locked 2-Beat Diagonal Trot + Stop-Listen Head Cock) ===
    this.foxPauseTimer -= delta;
    if (this.foxPauseTimer <= 0) {
      this.foxPaused = !this.foxPaused;
      this.foxPauseTimer = this.foxPaused
        ? 2.2 + this.rng() * 2.0
        : 5.5 + this.rng() * 4.5;
    }
    if (!this.foxPaused) {
      this.foxT = (this.foxT + delta * 0.052) % 1;
    }
    const fp = this.foxCurve.getPointAt(this.foxT);
    const ft = this.foxCurve.getTangentAt(this.foxT);
    const fy = this.pathData.getTerrainHeight(fp.x, fp.z);
    if (!this.foxInit) {
      this.foxPrevX = fp.x;
      this.foxPrevZ = fp.z;
      this.foxInit = true;
    }
    const foxStepDist = Math.hypot(fp.x - this.foxPrevX, fp.z - this.foxPrevZ);
    this.foxPrevX = fp.x;
    this.foxPrevZ = fp.z;
    const foxSpeed = delta > 0.0001 ? foxStepDist / delta : 0;
    const foxAmp = this.foxPaused
      ? 0
      : THREE.MathUtils.clamp(foxSpeed / 2.2, 0, 1);
    if (foxAmp > 0.04) {
      this.foxGaitPhase += foxStepDist * 3.6;
    }
    const bounce = Math.abs(Math.sin(this.foxGaitPhase)) * 0.06 * foxAmp;
    this.foxGroup.position.set(fp.x, fy + bounce, fp.z);
    this.foxGroup.rotation.y = Math.atan2(ft.x, ft.z);
    // 2-beat diagonal trot: FL+BR in phase, FR+BL out of phase (smoothly blends to rest on pause)
    const foxPhases = [0, Math.PI, Math.PI, 0];
    const foxLegBlend = 1 - Math.exp(-delta * 10);
    for (let li = 0; li < this.foxLegs.length; li++) {
      const targetSwing =
        foxAmp > 0.04
          ? Math.sin(this.foxGaitPhase + foxPhases[li]) * 0.5 * foxAmp
          : 0;
      const targetBend =
        foxAmp > 0.04
          ? Math.max(0, Math.cos(this.foxGaitPhase + foxPhases[li])) *
            0.52 *
            foxAmp
          : 0;
      this.foxLegs[li].upperPivot.rotation.x = THREE.MathUtils.lerp(
        this.foxLegs[li].upperPivot.rotation.x,
        targetSwing,
        foxLegBlend,
      );
      this.foxLegs[li].lowerPivot.rotation.x = THREE.MathUtils.lerp(
        this.foxLegs[li].lowerPivot.rotation.x,
        -targetBend,
        foxLegBlend,
      );
    }
    this.foxHeadPivot.rotation.z = this.foxPaused
      ? Math.sin(elapsed * 2.4) * 0.22
      : 0;
    this.foxTailPivot.rotation.y = this.foxPaused
      ? Math.sin(elapsed * 1.6) * 0.14
      : Math.sin(this.foxGaitPhase - 0.8) * 0.24;

    // === 14. SCULPTED 4-WING HOVER-DART DRAGONFLIES (Saccadic Flight + Counter-Phase Wings) ===
    for (const df of this.dragonflies) {
      df.hoverTimer -= delta;
      if (df.hoverTimer <= 0) {
        df.target.set(
          df.anchor.x + (this.rng() - 0.5) * 4.5,
          df.anchor.y + (this.rng() - 0.5) * 1.4,
          df.anchor.z + (this.rng() - 0.5) * 4.5,
        );
        df.hoverTimer = 0.9 + this.rng() * 1.8;
      }
      df.pos.lerp(df.target, 1 - Math.exp(-delta * 11.0));
      df.group.position.set(
        df.pos.x,
        df.pos.y + Math.sin(elapsed * 6.5 + df.phase) * 0.04,
        df.pos.z,
      );
      df.group.rotation.y = Math.atan2(
        df.target.x - df.pos.x,
        df.target.z - df.pos.z,
      );
      df.foreWings.rotation.z = Math.sin(elapsed * 34 + df.phase) * 0.42;
      df.hindWings.rotation.z =
        Math.sin(elapsed * 34 + df.phase + Math.PI * 0.5) * 0.42;
    }

    // === 15. SOARING NIGHT HERON (Meandering Figure-8 + Asymmetric Bowed Wingbeats + Body Heave) ===
    this.heronAngle += delta * 0.19;
    const ha = this.heronAngle;
    const hx =
      this.heronCenter.x + Math.cos(ha) * 14 + Math.sin(ha * 0.5) * 4.5;
    const hz = this.heronCenter.z + Math.sin(ha) * 12;
    const hy = this.heronCenter.y + Math.sin(ha * 2.0) * 1.8;
    const hvx = -Math.sin(ha) * 14 * 0.19 + Math.cos(ha * 0.5) * 2.25 * 0.19;
    const hvz = Math.cos(ha) * 12 * 0.19;
    const hGlideGate = Math.sin(elapsed * 0.55) > -0.2 ? 1.0 : 0.12;
    const hPhi = elapsed * 3.1;
    const hHeave = -Math.sin(hPhi) * 0.09 * hGlideGate;
    this.heronGroup.position.set(hx, hy + hHeave, hz);
    this.heronGroup.rotation.y = Math.atan2(hvx, hvz);
    this.heronGroup.rotation.z = Math.cos(ha * 2.0) * 0.24;
    const hFlap = Math.sin(hPhi + 0.34 * Math.sin(hPhi)) * 0.46 * hGlideGate;
    this.heronLeftWing.rotation.z = hFlap;
    this.heronRightWing.rotation.z = -hFlap;

    // === 16. ECHOLOCATING CAVE BATS (Erratic Jinking Insect-Pursuit Flight) ===
    for (let i = 0; i < this.bats.length; i++) {
      const b = this.bats[i];
      const t = elapsed * 2.2 + b.phase;
      const jink = Math.sin(t * 4.7) * Math.max(0, Math.sin(t * 1.9)) * 0.85;
      const bx =
        b.anchor.x + Math.sin(t) * 4.2 + Math.cos(t * 2.3) * 1.1 + jink;
      const by =
        b.anchor.y + Math.sin(t * 1.7) * 0.9 + Math.cos(t * 3.9) * 0.35;
      const bz = b.anchor.z + Math.cos(t * 0.85) * 5.0;
      b.group.position.set(bx, by, bz);
      b.group.rotation.y = Math.atan2(Math.cos(t), -Math.sin(t * 0.85));
      b.group.rotation.z = jink * 0.65;
      const flap = Math.sin(elapsed * 24 + b.phase) * 0.92;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
    }

    // Surface the nearest active wildlife mathematical law for the subtle HUD line
    if (this.heronCenter.distanceToSquared(cameraPos) < 42 * 42) {
      return 'GERSTNER WAVES · P = P₀ − Σ QᵢAᵢDᵢ·sin(kᵢ·x − ωᵢt)';
    }
    if (this.pondCenter.distanceToSquared(cameraPos) < 32 * 32) {
      return 'ANGUILLIFORM SWIM · x(s,t) = A(s)·sin(ks − ωt)';
    }
    if (this.owlGroup.position.distanceToSquared(cameraPos) < 36 * 36) {
      return 'ORNSTEIN-UHLENBECK · dv = θ(μ−v)dt + σdW';
    }
    if (this.boidOrbitCenter.distanceToSquared(cameraPos) < 42 * 42) {
      return 'BOIDS FLOCK · v = wₛS + wₐA + w_cC';
    }
    return null;
  }

  dispose() {
    for (const item of this.disposables) {
      item.dispose();
    }
  }
}
