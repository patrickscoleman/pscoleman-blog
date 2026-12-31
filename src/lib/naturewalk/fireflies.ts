import * as THREE from 'three';
import { ForestPathData } from './path';
import { fbm3D } from './fractalGeometry';

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Divergence-free 3D Curl Noise velocity via finite differences of 3 offset fBM potentials */
function curlNoise3D(
  x: number,
  y: number,
  z: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  const eps = 0.08;
  const s = 0.16;
  const px = x * s;
  const py = y * s;
  const pz = z * s;

  const dCz_dy =
    (fbm3D(px - 23.7, py + eps, pz + 11.1, 2) -
      fbm3D(px - 23.7, py - eps, pz + 11.1, 2)) /
    (2 * eps);
  const dBy_dz =
    (fbm3D(px + 17.3, py - 9.2, pz + eps, 2) -
      fbm3D(px + 17.3, py - 9.2, pz - eps, 2)) /
    (2 * eps);

  const dAx_dz =
    (fbm3D(px, py, pz + eps, 2) - fbm3D(px, py, pz - eps, 2)) / (2 * eps);
  const dCz_dx =
    (fbm3D(px - 23.7 + eps, py, pz + 11.1, 2) -
      fbm3D(px - 23.7 - eps, py, pz + 11.1, 2)) /
    (2 * eps);

  const dBy_dx =
    (fbm3D(px + 17.3 + eps, py - 9.2, pz, 2) -
      fbm3D(px + 17.3 - eps, py - 9.2, pz, 2)) /
    (2 * eps);
  const dAx_dy =
    (fbm3D(px, py + eps, pz, 2) - fbm3D(px, py - eps, pz, 2)) / (2 * eps);

  return out.set(dCz_dy - dBy_dz, dAx_dz - dCz_dx, dBy_dx - dAx_dy);
}

/** Realistic asymmetric bioluminescent flash envelope (fast warm rise, lingering afterglow, dark flight) */
function bioluminescentEnvelope(phase: number): number {
  const p = ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  if (p > 2.0) return 0.0;
  if (p < 0.3) {
    const r = p / 0.3;
    return r * r;
  }
  const decay = (p - 0.3) / 1.7;
  return Math.exp(-decay * 3.0) * (1 - decay * 0.22);
}

export class FireflySystem {
  readonly points = new THREE.Group();
  // 520 delicate velocity-trailed fireflies concentrated in biological swarm pockets (zero cube artifacts!)
  private readonly count = 520;
  private readonly trailSegs = 3; // 3 curved tail segments per firefly

  private positions: Float32Array;
  private intensities: Float32Array;
  private sizes: Float32Array;
  private history: Float32Array; // count * 4 * 3 ring-shifted trail points
  private trailPositions: Float32Array;
  private trailAlphas: Float32Array;
  private trailTick = 0;

  private homePositions: THREE.Vector3[] = [];
  private velocities: THREE.Vector3[] = [];
  private phases: Float32Array;
  private naturalFreqs: Float32Array;
  private shyFactors: Float32Array;
  private neighbors: number[][] = [];

  private geometry: THREE.BufferGeometry;
  private material: THREE.ShaderMaterial;
  private trailGeometry: THREE.BufferGeometry;
  private trailMaterial: THREE.ShaderMaterial;
  private pathData: ForestPathData;

  private curlVec = new THREE.Vector3();
  private toHome = new THREE.Vector3();
  private toLantern = new THREE.Vector3();

  constructor(pathData: ForestPathData, seed = 8821) {
    this.pathData = pathData;
    const rng = createRng(seed);

    this.positions = new Float32Array(this.count * 3);
    this.intensities = new Float32Array(this.count);
    this.sizes = new Float32Array(this.count);
    this.history = new Float32Array(this.count * 4 * 3);
    this.trailPositions = new Float32Array(this.count * this.trailSegs * 2 * 3);
    this.trailAlphas = new Float32Array(this.count * this.trailSegs * 2);
    this.phases = new Float32Array(this.count);
    this.naturalFreqs = new Float32Array(this.count);
    this.shyFactors = new Float32Array(this.count);

    // 4 dense biological swarm hotspots (Mirror Hollow reeds, Pines mossy dip, Standing Stones rim, Hollow entry)
    // ~78% of all fireflies cluster inside these rich pockets; other stretches stay quiet & dark!
    const swarmCenters = [
      {
        pt: pathData.curve.getPointAt(0.625).add(new THREE.Vector3(-8, 0, 4)),
        radius: 13.5,
        weight: 0.34,
      }, // Mirror Hollow dense cloud
      { pt: pathData.curve.getPointAt(0.11), radius: 11.5, weight: 0.24 }, // Whispering Pines hollow
      {
        pt: pathData.curve.getPointAt(0.39).add(new THREE.Vector3(-6, 0, -4)),
        radius: 10.5,
        weight: 0.14,
      }, // Standing Stones meadow
      { pt: pathData.curve.getPointAt(0.54), radius: 9.0, weight: 0.08 }, // Descending into Hollow
    ];

    for (let i = 0; i < this.count; i++) {
      let x: number;
      let z: number;
      let baseYOff: number;

      const roll = rng();
      let acc = 0;
      let chosenSwarm: (typeof swarmCenters)[number] | null = null;
      for (const sw of swarmCenters) {
        acc += sw.weight;
        if (roll < acc) {
          chosenSwarm = sw;
          break;
        }
      }

      if (chosenSwarm) {
        // Gaussian-like radial density: denser toward swarm core
        const angle = rng() * Math.PI * 2;
        const r = Math.pow(rng(), 0.72) * chosenSwarm.radius;
        x = chosenSwarm.pt.x + Math.cos(angle) * r;
        z = chosenSwarm.pt.z + Math.sin(angle) * r;
        baseYOff = 0.35 + Math.pow(rng(), 1.3) * 4.2;
      } else {
        // Sparse stray wanderers elsewhere (avoiding deep Watchers' Grove 0.80..0.96 so it stays eerie & dark)
        let t = rng();
        if (t > 0.78 && t < 0.96) t = (t + 0.3) % 1;
        const pt = pathData.curve.getPointAt(t);
        const angle = rng() * Math.PI * 2;
        const r = 1.6 + rng() * 12.0;
        x = pt.x + Math.cos(angle) * r;
        z = pt.z + Math.sin(angle) * r;
        baseYOff = 0.5 + rng() * 4.5;
      }

      const y = pathData.getTerrainHeight(x, z) + baseYOff;

      this.homePositions.push(new THREE.Vector3(x, y, z));
      this.velocities.push(
        new THREE.Vector3(
          (rng() - 0.5) * 0.35,
          (rng() - 0.5) * 0.18,
          (rng() - 0.5) * 0.35,
        ),
      );
      this.positions[i * 3] = x;
      this.positions[i * 3 + 1] = y;
      this.positions[i * 3 + 2] = z;
      for (let h = 0; h < 4; h++) {
        const hi = (i * 4 + h) * 3;
        this.history[hi] = x;
        this.history[hi + 1] = y;
        this.history[hi + 2] = z;
      }

      // Initialize phases with slight spatial coherence inside swarms so Kuramoto waves form quickly!
      this.phases[i] =
        (chosenSwarm ? (x + z) * 0.08 : rng() * Math.PI * 2) + rng() * 1.4;
      this.naturalFreqs[i] = 0.92 + rng() * 0.42;
      this.shyFactors[i] = rng() < 0.35 ? -1 : 1;
      // Smaller, more delicate pinpoint sizes
      this.sizes[i] = 0.55 + rng() * 0.55;
      this.intensities[i] = 0;
    }

    // Precompute local spatial neighbors for Kuramoto flash waves
    for (let i = 0; i < this.count; i++) {
      const hi = this.homePositions[i];
      const dists: { idx: number; dSq: number }[] = [];
      for (let j = 0; j < this.count; j++) {
        if (i === j) continue;
        const dSq = hi.distanceToSquared(this.homePositions[j]);
        if (dSq < 14 * 14) {
          dists.push({ idx: j, dSq });
        }
      }
      dists.sort((a, b) => a.dSq - b.dSq);
      this.neighbors.push(dists.slice(0, 6).map((d) => d.idx));
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.positions, 3),
    );
    this.geometry.setAttribute(
      'aIntensity',
      new THREE.BufferAttribute(this.intensities, 1),
    );
    this.geometry.setAttribute(
      'aSize',
      new THREE.BufferAttribute(this.sizes, 1),
    );

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uGlowBoost: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        attribute float aIntensity;
        attribute float aSize;
        varying float vIntensity;
        void main() {
          vIntensity = aIntensity;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float dist = max(1.0, -mvPosition.z);
          // Delicate pinpoint firefly spark (never quantizes into a blocky square cluster!)
          gl_PointSize = clamp((8.5 * aSize * (0.40 + 0.75 * aIntensity)) / dist, 1.2, 5.2);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uGlowBoost;
        varying float vIntensity;
        void main() {
          if (vIntensity <= 0.01) discard;
          vec2 c = gl_PointCoord - 0.5;
          float r = length(c);
          if (r > 0.5) discard;
          float glow = pow(1.0 - r * 2.0, 2.2);
          vec3 core = vec3(1.0, 0.96, 0.70);
          vec3 halo = vec3(0.96, 0.76, 0.28);
          vec3 col = mix(halo, core, smoothstep(0.25, 0.88, glow));
          gl_FragColor = vec4(col * vIntensity * uGlowBoost * 2.65, glow * vIntensity);
        }
      `,
    });

    // Velocity-aligned curved bioluminescent trail ribbons (3 tapered segments per firefly!)
    this.trailGeometry = new THREE.BufferGeometry();
    this.trailGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.trailPositions, 3),
    );
    this.trailGeometry.setAttribute(
      'aAlpha',
      new THREE.BufferAttribute(this.trailAlphas, 1),
    );
    this.trailMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uGlowBoost: { value: 1.0 } },
      vertexShader: /* glsl */ `
        attribute float aAlpha;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uGlowBoost;
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.01) discard;
          vec3 col = mix(vec3(0.88, 0.62, 0.20), vec3(1.0, 0.95, 0.62), vAlpha);
          gl_FragColor = vec4(col * vAlpha * uGlowBoost * 1.45, vAlpha * 0.85);
        }
      `,
    });

    const headPts = new THREE.Points(this.geometry, this.material);
    const trailLines = new THREE.LineSegments(
      this.trailGeometry,
      this.trailMaterial,
    );
    headPts.frustumCulled = false;
    trailLines.frustumCulled = false;
    this.points.add(headPts, trailLines);
  }

  update(
    elapsed: number,
    delta: number,
    cameraPos: THREE.Vector3,
    lanternAimPos: THREE.Vector3,
    beatPulse: number,
    glowBoost: number,
  ) {
    this.material.uniforms.uGlowBoost.value = glowBoost;
    this.trailMaterial.uniforms.uGlowBoost.value = glowBoost;
    this.trailTick += delta;
    const shiftTrail = this.trailTick >= 0.045;
    if (shiftTrail) this.trailTick = 0;

    const posAttr = this.geometry.attributes.position as THREE.BufferAttribute;
    const intAttr = this.geometry.attributes
      .aIntensity as THREE.BufferAttribute;
    const trailPosAttr = this.trailGeometry.attributes
      .position as THREE.BufferAttribute;
    const trailAlphaAttr = this.trailGeometry.attributes
      .aAlpha as THREE.BufferAttribute;

    const K = 0.62;
    const musicEntrain = 0.14 * beatPulse;

    for (let i = 0; i < this.count; i++) {
      let x = this.positions[i * 3];
      let y = this.positions[i * 3 + 1];
      let z = this.positions[i * 3 + 2];

      const dxCam = x - cameraPos.x;
      const dzCam = z - cameraPos.z;
      const nearCamera = dxCam * dxCam + dzCam * dzCam < 56 * 56;

      if (nearCamera) {
        curlNoise3D(x + elapsed * 0.25, y, z - elapsed * 0.18, this.curlVec);

        const home = this.homePositions[i];
        this.toHome.set(home.x - x, home.y - y, home.z - z);
        const homeDist = this.toHome.length();
        const tetherPull = homeDist > 3.2 ? 0.24 : 0.05;

        this.toLantern.set(
          lanternAimPos.x - x,
          lanternAimPos.y - y,
          lanternAimPos.z - z,
        );
        const lDistSq = this.toLantern.lengthSq();
        let lx = 0;
        let ly = 0;
        let lz = 0;
        let gazeBoost = 0;
        if (lDistSq < 11 * 11 && lDistSq > 0.5) {
          const lDist = Math.sqrt(lDistSq);
          const prox = 1 - lDist / 11;
          const factor = (prox * 0.52 * this.shyFactors[i]) / lDist;
          lx = this.toLantern.x * factor;
          ly = this.toLantern.y * factor;
          lz = this.toLantern.z * factor;
          gazeBoost = prox * 0.28;
        }

        const vel = this.velocities[i];
        vel.x +=
          (this.curlVec.x * 0.52 + this.toHome.x * tetherPull + lx) * delta;
        vel.y +=
          (this.curlVec.y * 0.34 + this.toHome.y * tetherPull + ly) * delta;
        vel.z +=
          (this.curlVec.z * 0.52 + this.toHome.z * tetherPull + lz) * delta;

        const drag = Math.exp(-delta * 1.5);
        vel.multiplyScalar(drag);

        x += vel.x * delta;
        y += vel.y * delta;
        z += vel.z * delta;

        const groundY = this.pathData.getTerrainHeight(x, z) + 0.38;
        if (y < groundY) {
          y = groundY;
          vel.y = Math.abs(vel.y) * 0.4;
        }

        this.positions[i * 3] = x;
        this.positions[i * 3 + 1] = y;
        this.positions[i * 3 + 2] = z;

        const theta = this.phases[i];
        const nbs = this.neighbors[i];
        let couplingSum = 0;
        for (let n = 0; n < nbs.length; n++) {
          couplingSum += Math.sin(this.phases[nbs[n]] - theta);
        }
        const coupling = nbs.length > 0 ? (K / nbs.length) * couplingSum : 0;
        const musicPull = Math.sin(0 - theta) * musicEntrain;

        this.phases[i] =
          (theta + (this.naturalFreqs[i] + coupling + musicPull) * delta) %
          (Math.PI * 2);

        this.intensities[i] = Math.min(
          1.25,
          bioluminescentEnvelope(this.phases[i]) + gazeBoost,
        );
      } else {
        const theta = this.phases[i];
        const nbs = this.neighbors[i];
        let couplingSum = 0;
        for (let n = 0; n < nbs.length; n++) {
          couplingSum += Math.sin(this.phases[nbs[n]] - theta);
        }
        const coupling = nbs.length > 0 ? (K / nbs.length) * couplingSum : 0;
        const musicPull = Math.sin(0 - theta) * musicEntrain;

        this.phases[i] =
          (theta + (this.naturalFreqs[i] + coupling + musicPull) * delta) %
          (Math.PI * 2);

        this.intensities[i] = bioluminescentEnvelope(this.phases[i]);
      }

      // Shift 4-point curved trail history & write 3 tapered luminous arc segments
      const baseH = i * 12;
      if (shiftTrail && nearCamera) {
        for (let h = 3; h >= 1; h--) {
          const dst = baseH + h * 3;
          const src = baseH + (h - 1) * 3;
          this.history[dst] = this.history[src];
          this.history[dst + 1] = this.history[src + 1];
          this.history[dst + 2] = this.history[src + 2];
        }
      }
      this.history[baseH] = this.positions[i * 3];
      this.history[baseH + 1] = this.positions[i * 3 + 1];
      this.history[baseH + 2] = this.positions[i * 3 + 2];

      const inten = nearCamera ? this.intensities[i] : 0;
      const baseT = i * this.trailSegs * 6;
      const baseA = i * this.trailSegs * 2;
      for (let s = 0; s < this.trailSegs; s++) {
        const p0 = baseH + s * 3;
        const p1 = baseH + (s + 1) * 3;
        const tp = baseT + s * 6;
        this.trailPositions[tp] = this.history[p0];
        this.trailPositions[tp + 1] = this.history[p0 + 1];
        this.trailPositions[tp + 2] = this.history[p0 + 2];
        this.trailPositions[tp + 3] = this.history[p1];
        this.trailPositions[tp + 4] = this.history[p1 + 1];
        this.trailPositions[tp + 5] = this.history[p1 + 2];
        const fade0 = (1 - s / this.trailSegs) * inten;
        const fade1 = (1 - (s + 1) / this.trailSegs) * inten;
        this.trailAlphas[baseA + s * 2] = fade0;
        this.trailAlphas[baseA + s * 2 + 1] = fade1;
      }
    }

    posAttr.needsUpdate = true;
    intAttr.needsUpdate = true;
    trailPosAttr.needsUpdate = true;
    trailAlphaAttr.needsUpdate = true;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
    this.trailGeometry.dispose();
    this.trailMaterial.dispose();
  }
}
