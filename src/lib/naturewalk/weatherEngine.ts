import * as THREE from 'three';
import { ForestZone } from './types';

export type TransientWeatherEvent =
  | 'calm'
  | 'rain-squall'
  | 'snow-flurry'
  | 'blizzard'
  | 'fog-bank'
  | 'mist-surge'
  | 'heat-lightning'
  | 'pollen-updraft'
  | 'falling-leaves'
  | 'volcanic-embers'
  | 'ocean-storm'
  | 'monsoon-shower'
  | 'sandstorm'
  | 'diamond-dust'
  | 'sea-spray'
  | 'ash-fall';

export interface WeatherTelemetry {
  event: TransientWeatherEvent;
  intensity: number; // 0..1 smooth fade envelope
  rainLevel: number;
  snowLevel: number;
  blizzardLevel: number;
  sandstormLevel: number;
  diamondDustLevel: number;
  seaSprayLevel: number;
  ashLevel: number;
  snowAccum: number; // 0..1 dynamic snow accumulation on tree canopies
  fogLevel: number;
  mistSurge: number;
  pollenLevel: number;
  stormAmp: number; // 1.0 calm swell -> 2.3 big ocean storm swells
  lightningFlash: number; // 0..1 multi-stroke exponential flash
  // Shared Ornstein-Uhlenbeck stochastic wind gust vector (m/s)
  windX: number;
  windZ: number;
  windSpeed: number;
  gustFactor: number;
  activeFormulaLabel: string | null;
}

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Intermittent Continuous-Time Markov Chain (CTMC) Weather Engine +
 * Shared Ornstein-Uhlenbeck Stochastic Wind Field:
 * - Drives radiative fog banks (Beer-Lambert extinction), advection mist,
 *   multi-scale snow flurries (Stokes drag), rare high-wind blizzards (Log boundary layer),
 *   wind-sheared rain squalls, tumbling leaves, thermal pollen, embers & heat lightning.
 */
export class WeatherEngine {
  readonly root = new THREE.Group();
  private disposables: { dispose: () => void }[] = [];
  private rng = createRng(9917);

  // CTMC state
  private currentEvent: TransientWeatherEvent = 'calm';
  private stateTimer = 10.0;
  private stateDuration = 10.0;
  private eventIntensity = 0;

  // Shared Ornstein-Uhlenbeck wind gust state: du = theta*(mu - u)*dt + sigma*dW
  private windX = 1.2;
  private windZ = 0.4;
  private snowAccum = 0;

  // Multi-stroke heat lightning state
  private lightningFlash = 0;
  private lightningStrokes: number[] = [];
  private pendingThunderDelay = -1;

  // 3D Snow / Blizzard / Pollen / Leaf / Ember Particle System (460 soft feathered sprites — ZERO cubes!)
  private readonly flakeCount = 460;
  private flakePositions: Float32Array;
  private flakePhases: Float32Array;
  private flakeRadii: Float32Array; // controls Stokes terminal speed v_t ~ r^0.5
  private flakeGeo: THREE.BufferGeometry;
  private flakeMat: THREE.ShaderMaterial;

  // Brief recursive forked fractal lightning arc high above the horizon during heat-lightning!
  private boltGeo: THREE.BufferGeometry;
  private boltMat: THREE.LineBasicMaterial;
  private boltMesh: THREE.LineSegments;

  // 3D Logarithmic Wind-Sheared Rain OR Blizzard Snow Streaks (220 lines)
  private readonly dropCount = 220;
  private dropPositions: Float32Array;
  private dropSeeds: Float32Array;
  private dropGeo: THREE.BufferGeometry;
  private dropMat: THREE.LineBasicMaterial;

  constructor() {
    const track = <T extends { dispose: () => void }>(item: T): T => {
      this.disposables.push(item);
      return item;
    };

    // --- 3D MULTI-SCALE STOKES-DRAG SNOW / BLIZZARD / THERMAL PARTICLES ---
    this.flakePositions = new Float32Array(this.flakeCount * 3);
    this.flakePhases = new Float32Array(this.flakeCount);
    this.flakeRadii = new Float32Array(this.flakeCount);
    for (let i = 0; i < this.flakeCount; i++) {
      this.flakePositions[i * 3] = (this.rng() - 0.5) * 36;
      this.flakePositions[i * 3 + 1] = this.rng() * 14;
      this.flakePositions[i * 3 + 2] = (this.rng() - 0.5) * 36;
      this.flakePhases[i] = this.rng() * Math.PI * 2;
      this.flakeRadii[i] = 0.45 + this.rng() * 1.15;
    }
    this.flakeGeo = track(new THREE.BufferGeometry());
    this.flakeGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.flakePositions, 3),
    );
    this.flakeGeo.setAttribute(
      'aRadius',
      new THREE.BufferAttribute(this.flakeRadii, 1),
    );
    // Soft feathered diamond/circular sprite shader (eliminates hard-edged WebGL cubes!)
    this.flakeMat = track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: new THREE.Color(0xd8eef8) },
          uOpacity: { value: 0 },
          uSize: { value: 0.16 },
        },
        vertexShader: /* glsl */ `
          attribute float aRadius;
          uniform float uSize;
          void main() {
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            float dist = max(1.0, -mvPosition.z);
            gl_PointSize = clamp((uSize * 72.0 * aRadius) / dist, 1.2, 6.0);
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          uniform float uOpacity;
          void main() {
            if (uOpacity <= 0.01) discard;
            vec2 p = gl_PointCoord - 0.5;
            // Soft feathered diamond-radial falloff (organic snow/pollen/spark — never a cube!)
            float r = length(p) * 0.72 + (abs(p.x) + abs(p.y)) * 0.35;
            if (r > 0.5) discard;
            float alpha = pow(1.0 - r * 2.0, 1.85) * uOpacity;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
      }),
    );
    this.root.add(new THREE.Points(this.flakeGeo, this.flakeMat));

    // Recursive fractal forked-lightning geometry (midpoint-displaced branching discharge)
    this.boltGeo = track(new THREE.BufferGeometry());
    this.boltGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(48 * 6), 3),
    );
    this.boltMat = track(
      new THREE.LineBasicMaterial({
        color: 0xdcf4ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.boltMesh = new THREE.LineSegments(this.boltGeo, this.boltMat);
    this.root.add(this.boltMesh);

    // --- 3D LOGARITHMIC WIND-SHEARED RAIN / BLIZZARD STREAKS ---
    this.dropPositions = new Float32Array(this.dropCount * 6);
    this.dropSeeds = new Float32Array(this.dropCount * 3);
    for (let i = 0; i < this.dropCount; i++) {
      this.dropSeeds[i * 3] = (this.rng() - 0.5) * 34;
      this.dropSeeds[i * 3 + 1] = this.rng() * 16;
      this.dropSeeds[i * 3 + 2] = (this.rng() - 0.5) * 34;
    }
    this.dropGeo = track(new THREE.BufferGeometry());
    this.dropGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.dropPositions, 3),
    );
    this.dropMat = track(
      new THREE.LineBasicMaterial({
        color: 0xb0d0e0,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.root.add(new THREE.LineSegments(this.dropGeo, this.dropMat));
  }

  private pickNextEvent(zone: ForestZone): TransientWeatherEvent {
    // Subterranean caves have no outdoor sky weather
    if (zone === 'cavern') return 'calm';

    if (this.currentEvent !== 'calm' && this.rng() < 0.58) {
      return 'calm';
    }

    const r = this.rng();
    if (zone === 'glacier') {
      if (r < 0.24) return 'calm';
      if (r < 0.66) return 'diamond-dust';
      if (r < 0.88) return 'snow-flurry';
      return 'blizzard';
    }
    if (zone === 'peaks' || zone === 'cloudsea') {
      if (r < 0.16) return 'calm';
      if (r < 0.46) return 'snow-flurry';
      if (r < 0.7) return 'diamond-dust';
      if (r < 0.86) return 'blizzard';
      return 'fog-bank';
    }
    if (zone === 'caldera') {
      if (r < 0.18) return 'calm';
      if (r < 0.56) return 'volcanic-embers';
      if (r < 0.84) return 'ash-fall';
      return 'heat-lightning';
    }
    if (zone === 'dunes' || zone === 'canyon' || zone === 'saltflats') {
      if (r < 0.34) return 'calm';
      if (r < 0.72) return 'sandstorm';
      return 'heat-lightning';
    }
    if (
      zone === 'bayou' ||
      zone === 'willow' ||
      zone === 'springs' ||
      zone === 'ruins'
    ) {
      if (r < 0.2) return 'calm';
      if (r < 0.48) return 'fog-bank';
      if (r < 0.74) return 'mist-surge';
      if (r < 0.9) return 'rain-squall';
      return 'pollen-updraft';
    }
    if (zone === 'birch') {
      if (r < 0.42) return 'calm';
      if (r < 0.6) return 'falling-leaves';
      if (r < 0.84) return 'mist-surge';
      return 'rain-squall';
    }
    if (zone === 'fungi' || zone === 'bamboo' || zone === 'redwood') {
      if (r < 0.24) return 'calm';
      if (r < 0.56) return 'pollen-updraft';
      if (r < 0.8) return 'mist-surge';
      return 'rain-squall';
    }
    if (zone === 'steppe') {
      if (r < 0.3) return 'calm';
      if (r < 0.56) return 'sandstorm';
      if (r < 0.78) return 'heat-lightning';
      return 'pollen-updraft';
    }
    if (zone === 'downs' || zone === 'moor') {
      if (r < 0.32) return 'calm';
      if (r < 0.54) return 'mist-surge';
      if (r < 0.74) return 'pollen-updraft';
      if (r < 0.9) return 'rain-squall';
      return 'heat-lightning';
    }
    if (zone === 'ocean') {
      if (r < 0.2) return 'calm';
      if (r < 0.54) return 'ocean-storm';
      if (r < 0.82) return 'sea-spray';
      return 'heat-lightning';
    }
    if (zone === 'jungleriver' || zone === 'waterfall') {
      if (r < 0.2) return 'calm';
      if (r < 0.66) return 'monsoon-shower';
      return 'mist-surge';
    }
    if (zone === 'lagoon') {
      if (r < 0.4) return 'calm';
      if (r < 0.68) return 'sea-spray';
      if (r < 0.86) return 'mist-surge';
      return 'pollen-updraft';
    }
    if (zone === 'cove' || zone === 'seastacks') {
      if (r < 0.2) return 'calm';
      if (r < 0.46) return 'sea-spray';
      if (r < 0.68) return 'ocean-storm';
      if (r < 0.86) return 'fog-bank';
      return 'rain-squall';
    }
    if (zone === 'clearing') {
      if (r < 0.26) return 'calm';
      if (r < 0.52) return 'snow-flurry';
      if (r < 0.62) return 'blizzard';
      if (r < 0.84) return 'fog-bank';
      return 'heat-lightning';
    }
    if (zone === 'watchers') {
      if (r < 0.24) return 'calm';
      if (r < 0.52) return 'fog-bank';
      if (r < 0.76) return 'falling-leaves';
      if (r < 0.9) return 'mist-surge';
      return 'heat-lightning';
    }
    if (zone === 'quarry') {
      if (r < 0.3) return 'calm';
      if (r < 0.56) return 'mist-surge';
      if (r < 0.78) return 'rain-squall';
      if (r < 0.9) return 'fog-bank';
      return 'heat-lightning';
    }
    // Whispering Pines
    if (r < 0.24) return 'calm';
    if (r < 0.42) return 'mist-surge';
    if (r < 0.58) return 'fog-bank';
    if (r < 0.74) return 'rain-squall';
    if (r < 0.86) return 'falling-leaves';
    if (r < 0.95) return 'snow-flurry';
    return 'blizzard';
  }

  private isEventAllowedInZone(
    ev: TransientWeatherEvent,
    zone: ForestZone,
  ): boolean {
    if (ev === 'calm') return true;
    if (zone === 'cavern') return false;
    const isArid =
      zone === 'dunes' || zone === 'canyon' || zone === 'saltflats';
    const isAlpine =
      zone === 'peaks' || zone === 'cloudsea' || zone === 'glacier';

    if (ev === 'sandstorm') {
      return isArid || zone === 'steppe';
    }
    if (ev === 'diamond-dust') {
      return isAlpine;
    }
    if (ev === 'sea-spray') {
      return (
        zone === 'ocean' ||
        zone === 'cove' ||
        zone === 'seastacks' ||
        zone === 'lagoon'
      );
    }
    if (ev === 'ash-fall' || ev === 'volcanic-embers') {
      return zone === 'caldera';
    }
    if (ev === 'blizzard' || ev === 'snow-flurry') {
      return isAlpine || zone === 'clearing' || zone === 'pines';
    }
    if (ev === 'ocean-storm') {
      return zone === 'ocean' || zone === 'cove' || zone === 'seastacks';
    }
    if (ev === 'monsoon-shower') {
      return (
        zone === 'jungleriver' ||
        zone === 'waterfall' ||
        zone === 'redwood' ||
        zone === 'bayou'
      );
    }
    if (ev === 'rain-squall') {
      return !isArid && !isAlpine && zone !== 'caldera';
    }
    if (ev === 'fog-bank' || ev === 'mist-surge') {
      return !isArid && zone !== 'caldera' && zone !== 'glacier';
    }
    if (ev === 'falling-leaves') {
      return zone === 'birch' || zone === 'pines' || zone === 'watchers';
    }
    if (ev === 'pollen-updraft') {
      return !isArid && !isAlpine && zone !== 'caldera' && zone !== 'ocean';
    }
    return true;
  }

  update(params: {
    elapsed: number;
    delta: number;
    zone: ForestZone;
    cameraPos: THREE.Vector3;
    windStrength: number;
    onThunder?: () => void;
  }): WeatherTelemetry {
    const { elapsed, delta, zone, cameraPos, windStrength, onThunder } = params;

    // Automatic ecological compatibility clearing when entering/teleporting to a new biome!
    if (!this.isEventAllowedInZone(this.currentEvent, zone)) {
      this.currentEvent = 'calm';
      this.stateDuration = 16 + this.rng() * 14;
      this.stateTimer = this.stateDuration;
    }

    // 1. Advance calibrated CTMC weather state machine (~55% clear starlit calm / ~45% active weather)
    this.stateTimer -= delta;
    if (this.stateTimer <= 0) {
      this.currentEvent = this.pickNextEvent(zone);
      if (this.currentEvent === 'calm') {
        this.stateDuration = 22 + this.rng() * 14;
      } else if (this.currentEvent === 'heat-lightning') {
        this.stateDuration = 8 + this.rng() * 6;
        this.lightningStrokes = [0.6, 0.92, 4.2 + this.rng() * 2.0];
      } else if (this.currentEvent === 'blizzard') {
        this.stateDuration = 18 + this.rng() * 8;
      } else {
        this.stateDuration = 17 + this.rng() * 9;
      }
      this.stateTimer = this.stateDuration;
    }

    // Smooth fade-in (first 4.5s) & fade-out (last 4.5s) envelope
    const age = this.stateDuration - this.stateTimer;
    const fadeIn = THREE.MathUtils.clamp(age / 4.5, 0, 1);
    const fadeOut = THREE.MathUtils.clamp(this.stateTimer / 4.5, 0, 1);
    const targetIntensity =
      this.currentEvent === 'calm' ? 0 : Math.min(fadeIn, fadeOut);
    this.eventIntensity = THREE.MathUtils.lerp(
      this.eventIntensity,
      targetIntensity,
      1 - Math.exp(-delta * 1.4),
    );

    const inCave = zone === 'cavern';
    const oceanStormLevel =
      !inCave && this.currentEvent === 'ocean-storm' ? this.eventIntensity : 0;
    const seaSprayLevel =
      !inCave && this.currentEvent === 'sea-spray' ? this.eventIntensity : 0;
    const sandstormLevel =
      !inCave && this.currentEvent === 'sandstorm' ? this.eventIntensity : 0;
    const diamondDustLevel =
      !inCave && this.currentEvent === 'diamond-dust'
        ? this.eventIntensity
        : zone === 'glacier'
          ? 0.28
          : 0;
    const ashLevel =
      !inCave && this.currentEvent === 'ash-fall' ? this.eventIntensity : 0;
    const monsoonLevel =
      !inCave && this.currentEvent === 'monsoon-shower'
        ? this.eventIntensity
        : 0;
    const rainLevel = !inCave
      ? Math.max(
          this.currentEvent === 'rain-squall' ? this.eventIntensity : 0,
          monsoonLevel * 0.95,
          oceanStormLevel * 0.85,
        )
      : 0;
    const stormAmp =
      1.0 +
      oceanStormLevel * 1.3 +
      seaSprayLevel * 0.65 +
      (zone === 'ocean' ? 0.18 : 0);
    const blizzardLevel =
      !inCave && this.currentEvent === 'blizzard' ? this.eventIntensity : 0;
    const snowLevel =
      !inCave && this.currentEvent === 'snow-flurry'
        ? this.eventIntensity
        : blizzardLevel > 0.05
          ? Math.max(blizzardLevel, 0.75)
          : zone === 'peaks'
            ? 0.34
            : 0;
    // Dynamic snow accumulation on trees: builds during snow/blizzard & melts smoothly when clear!
    const snowTarget = Math.min(
      0.92,
      Math.max(
        snowLevel * 0.85,
        blizzardLevel * 0.95,
        zone === 'peaks' || zone === 'glacier' || zone === 'cloudsea'
          ? 0.78
          : 0,
      ),
    );
    const accumRate = snowTarget > this.snowAccum ? 0.09 : 0.045;
    this.snowAccum = THREE.MathUtils.lerp(
      this.snowAccum,
      snowTarget,
      1 - Math.exp(-delta * accumRate),
    );
    const fogLevel =
      !inCave && this.currentEvent === 'fog-bank'
        ? this.eventIntensity
        : zone === 'bayou'
          ? 0.24
          : 0;
    const mistSurge =
      !inCave && this.currentEvent === 'mist-surge'
        ? this.eventIntensity
        : fogLevel * 0.55;
    const pollenLevel =
      !inCave && this.currentEvent === 'pollen-updraft'
        ? this.eventIntensity
        : 0;
    const leafLevel =
      !inCave && this.currentEvent === 'falling-leaves'
        ? this.eventIntensity
        : 0;
    const emberLevel =
      !inCave && this.currentEvent === 'volcanic-embers'
        ? this.eventIntensity
        : zone === 'caldera'
          ? 0.65
          : 0;

    // 2. Shared Ornstein-Uhlenbeck Stochastic Wind Field: du = theta*(mu - u)*dt + sigma*dW
    const targetMeanWind = inCave
      ? 0.1
      : 1.4 +
        windStrength * 2.2 +
        rainLevel * 2.8 +
        blizzardLevel * 9.5 +
        sandstormLevel * 8.2 +
        seaSprayLevel * 5.4 +
        (zone === 'peaks' || zone === 'steppe' ? 1.8 : 0);
    const theta = 0.65;
    const sigma = inCave
      ? 0.08
      : 1.35 + blizzardLevel * 4.5 + sandstormLevel * 3.8 + rainLevel * 1.4;
    const sqrtDt = Math.sqrt(Math.max(0.001, delta));
    const dWx = (this.rng() + this.rng() - 1.0) * 1.732 * sqrtDt;
    const dWz = (this.rng() + this.rng() - 1.0) * 1.732 * sqrtDt;
    const targetMuX = targetMeanWind * Math.cos(elapsed * 0.06);
    const targetMuZ = targetMeanWind * 0.45 * Math.sin(elapsed * 0.05 + 1.1);

    this.windX += theta * (targetMuX - this.windX) * delta + sigma * dWx;
    this.windZ += theta * (targetMuZ - this.windZ) * delta + sigma * dWz;
    const windSpeed = Math.hypot(this.windX, this.windZ);
    const gustFactor = THREE.MathUtils.clamp(windSpeed / 4.2, 0.2, 3.4);

    // 3. Multi-stroke exponential discharge heat lightning + recursive forked fractal bolt
    for (let i = this.lightningStrokes.length - 1; i >= 0; i--) {
      this.lightningStrokes[i] -= delta;
      if (this.lightningStrokes[i] <= 0) {
        this.lightningFlash = Math.min(1, this.lightningFlash + 0.85);
        this.lightningStrokes.splice(i, 1);
        // Generate a fresh recursive forked fractal lightning arc high above the horizon
        const az = this.rng() * Math.PI * 2;
        const bx = cameraPos.x + Math.cos(az) * 95;
        const bz = cameraPos.z + Math.sin(az) * 95;
        const bPos = this.boltGeo.attributes.position as THREE.BufferAttribute;
        const arr = bPos.array as Float32Array;
        arr.fill(0);
        let segIdx = 0;
        const addBolt = (
          x0: number,
          y0: number,
          z0: number,
          x1: number,
          y1: number,
          z1: number,
          depth: number,
        ) => {
          if (segIdx >= 48) return;
          if (depth <= 0) {
            const o = segIdx * 6;
            arr[o] = x0;
            arr[o + 1] = y0;
            arr[o + 2] = z0;
            arr[o + 3] = x1;
            arr[o + 4] = y1;
            arr[o + 5] = z1;
            segIdx++;
            return;
          }
          const jitter = Math.hypot(x1 - x0, y1 - y0, z1 - z0) * 0.24;
          const mx = (x0 + x1) * 0.5 + (this.rng() - 0.5) * jitter;
          const my = (y0 + y1) * 0.5 + (this.rng() - 0.5) * jitter * 0.4;
          const mz = (z0 + z1) * 0.5 + (this.rng() - 0.5) * jitter;
          addBolt(x0, y0, z0, mx, my, mz, depth - 1);
          addBolt(mx, my, mz, x1, y1, z1, depth - 1);
          if (depth >= 2 && this.rng() < 0.6) {
            addBolt(
              mx,
              my,
              mz,
              mx + (this.rng() - 0.5) * 18,
              my - 10 - this.rng() * 12,
              mz + (this.rng() - 0.5) * 18,
              depth - 2,
            );
          }
        };
        addBolt(
          bx,
          cameraPos.y + 62,
          bz,
          bx + (this.rng() - 0.5) * 20,
          cameraPos.y + 18,
          bz + (this.rng() - 0.5) * 20,
          3,
        );
        bPos.needsUpdate = true;

        if (this.pendingThunderDelay < 0) {
          this.pendingThunderDelay = 2.2 + this.rng() * 2.0;
        }
      }
    }
    this.lightningFlash *= Math.exp(-delta * 8.5);
    this.boltMat.opacity = Math.min(0.95, this.lightningFlash * 1.15);

    if (this.pendingThunderDelay >= 0) {
      this.pendingThunderDelay -= delta;
      if (this.pendingThunderDelay <= 0) {
        this.pendingThunderDelay = -1;
        if (onThunder) onThunder();
      }
    }

    // 4. Update 3D Snow / Blizzard / Sandstorm Silt / Diamond Dust / Ash / Leaves / Embers / Pollen
    const particleActive = Math.max(
      snowLevel,
      blizzardLevel,
      sandstormLevel,
      diamondDustLevel,
      ashLevel,
      pollenLevel,
      leafLevel,
      emberLevel,
    );
    this.flakeMat.uniforms.uOpacity.value = Math.min(
      0.95,
      particleActive *
        (blizzardLevel > 0.1 || sandstormLevel > 0.1 ? 0.92 : 0.82),
    );
    this.flakeMat.uniforms.uSize.value =
      blizzardLevel > 0.15
        ? 0.21
        : sandstormLevel > 0.15
          ? 0.18
          : diamondDustLevel > 0.15
            ? 0.13
            : snowLevel > 0.15
              ? 0.17
              : 0.15;

    if (particleActive > 0.02) {
      const fCol = this.flakeMat.uniforms.uColor.value as THREE.Color;
      if (sandstormLevel > 0.15) {
        fCol.setHex(0xd8b484); // warm sandstone silt
      } else if (ashLevel > 0.15) {
        fCol.setHex(0xa8acb2); // pale charcoal volcanic tephra
      } else if (diamondDustLevel > 0.15 && snowLevel < 0.35) {
        fCol.setHex(0xe2f8ff); // glittering ice crystals
      } else if (
        emberLevel >= snowLevel &&
        emberLevel >= leafLevel &&
        emberLevel >= pollenLevel
      ) {
        fCol.setHex(0xff8c36);
      } else if (leafLevel >= snowLevel && leafLevel >= pollenLevel) {
        fCol.setHex(0xd47d42);
      } else if (snowLevel >= pollenLevel || blizzardLevel > 0.1) {
        fCol.setHex(blizzardLevel > 0.2 ? 0xeef7fc : 0xdcf0fa);
      } else {
        fCol.setHex(0xf4e4a4);
      }

      const isSandstorm = sandstormLevel > 0.15;
      const isDiamondDust = diamondDustLevel > 0.15 && snowLevel < 0.35;
      const isAshFall = ashLevel > 0.15;
      const isRising =
        !isSandstorm &&
        !isAshFall &&
        !isDiamondDust &&
        (emberLevel > Math.max(snowLevel, leafLevel) ||
          pollenLevel > Math.max(snowLevel, leafLevel));
      const isTumblingLeaf =
        !isSandstorm &&
        !isAshFall &&
        leafLevel > Math.max(snowLevel, emberLevel, pollenLevel);
      const pos = this.flakeGeo.attributes.position as THREE.BufferAttribute;

      for (let i = 0; i < this.flakeCount; i++) {
        let fx = this.flakePositions[i * 3];
        let fy = this.flakePositions[i * 3 + 1];
        let fz = this.flakePositions[i * 3 + 2];
        const ph = this.flakePhases[i];
        const rad = this.flakeRadii[i];

        if (isSandstorm) {
          // Bagnold saltation & turbulent silt suspension: rapid horizontal sweep near ground
          fy += (Math.sin(elapsed * 2.6 + ph) * 0.65 - 0.35) * delta;
          fx +=
            (this.windX * 1.45 + Math.sin(elapsed * 3.4 + ph) * 1.2) * delta;
          fz +=
            (this.windZ * 1.45 + Math.cos(elapsed * 2.9 + ph) * 1.0) * delta;
        } else if (isDiamondDust) {
          // Katabatic ice-crystal shimmer: ultra-gentle suspended drift
          fy -= (0.22 + 0.18 * Math.sin(elapsed * 1.5 + ph)) * delta;
          fx +=
            (this.windX * 0.42 + Math.sin(elapsed * 1.9 + ph) * 0.45) * delta;
          fz +=
            (this.windZ * 0.42 + Math.cos(elapsed * 1.6 + ph) * 0.45) * delta;
        } else if (isAshFall) {
          // Volcanic tephra settling plume: slow terminal settling + thermal curl
          fy -= (0.48 + 0.25 * Math.sqrt(rad)) * delta;
          fx +=
            (Math.sin(elapsed * 1.4 + ph) * 0.65 + this.windX * 0.3) * delta;
          fz +=
            (Math.cos(elapsed * 1.2 + ph) * 0.65 + this.windZ * 0.3) * delta;
        } else if (isRising) {
          // Buoyant Thermal Convection Plume + OU wind bend
          const riseSpeed = emberLevel > pollenLevel ? 1.25 : 0.58;
          fy += (riseSpeed + 0.35 * Math.sin(ph)) * delta;
          fx +=
            (Math.sin(elapsed * 1.2 + ph) * 0.55 + this.windX * 0.22) * delta;
          fz +=
            (Math.cos(elapsed * 0.9 + ph) * 0.55 + this.windZ * 0.22) * delta;
        } else if (isTumblingLeaf) {
          // Coupled pitch/roll tumbling leaf flutter descent
          fy -= (0.95 + 0.45 * Math.abs(Math.sin(elapsed * 2.4 + ph))) * delta;
          fx +=
            (Math.sin(elapsed * 2.2 + ph) * 1.45 + this.windX * 0.45) * delta;
          fz +=
            (Math.cos(elapsed * 1.7 + ph * 1.2) * 1.15 + this.windZ * 0.45) *
            delta;
        } else if (blizzardLevel > 0.15) {
          // Blizzard: high-velocity logarithmic wind shear + turbulent whiteout gusts
          const relY = Math.max(0.2, fy - (cameraPos.y - 2.5));
          const logShear = Math.log(1 + relY * 1.5);
          fy -= (2.2 + 0.9 * Math.sqrt(rad)) * delta;
          fx +=
            (this.windX * 0.95 * logShear +
              Math.sin(elapsed * 3.8 + ph) * 1.8) *
            delta;
          fz +=
            (this.windZ * 0.95 * logShear +
              Math.cos(elapsed * 3.1 + ph) * 1.4) *
            delta;
        } else {
          // Multi-scale Stokes-Drag Pendulum Descent: v_t ~ r^0.5
          fy -= (0.85 + 0.55 * Math.sqrt(rad)) * delta;
          fx +=
            (Math.sin(elapsed * 1.7 + ph) * 0.75 + this.windX * 0.28) * delta;
          fz +=
            (Math.cos(elapsed * 1.4 + ph * 1.3) * 0.6 + this.windZ * 0.28) *
            delta;
        }

        // Wrap softly inside a 34x14x34 volume anchored around the camera
        const dx = fx - cameraPos.x;
        const dz = fz - cameraPos.z;
        if (dx > 17) fx -= 34;
        else if (dx < -17) fx += 34;
        if (dz > 17) fz -= 34;
        else if (dz < -17) fz += 34;
        if (fy < cameraPos.y - 4) fy = cameraPos.y + 10;
        else if (fy > cameraPos.y + 11) fy = cameraPos.y - 3;

        this.flakePositions[i * 3] = fx;
        this.flakePositions[i * 3 + 1] = fy;
        this.flakePositions[i * 3 + 2] = fz;
        pos.setXYZ(i, fx, fy, fz);
      }
      pos.needsUpdate = true;
    }

    // 5. Update 3D Wind-Sheared Rain / Blizzard / Horizontal Sandstorm / Sea-Spray Streaks
    const streakIntensity = Math.max(
      rainLevel,
      blizzardLevel * 0.85,
      sandstormLevel * 0.88,
      seaSprayLevel * 0.72,
    );
    const isSandStreak =
      sandstormLevel > Math.max(rainLevel, blizzardLevel, seaSprayLevel);
    const isSprayStreak =
      seaSprayLevel > Math.max(rainLevel, blizzardLevel, sandstormLevel);
    const isBlizzardStreak =
      !isSandStreak && !isSprayStreak && blizzardLevel > rainLevel;
    this.dropMat.opacity =
      streakIntensity * (isBlizzardStreak || isSandStreak ? 0.62 : 0.52);
    this.dropMat.color.setHex(
      isSandStreak
        ? 0xd2a874
        : isSprayStreak
          ? 0xc8e4f0
          : isBlizzardStreak
            ? 0xe6f4fc
            : 0xb0d0e0,
    );

    if (streakIntensity > 0.02) {
      const pos = this.dropGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.dropCount; i++) {
        let rx = this.dropSeeds[i * 3];
        let ry = this.dropSeeds[i * 3 + 1];
        let rz = this.dropSeeds[i * 3 + 2];

        // Logarithmic wind-shear profile: u(y) = (u* / k) * ln((y + 1) / z0)
        const relY = Math.max(0.2, ry - (cameraPos.y - 2.5));
        const logProfile = Math.log(1 + relY * 1.45);
        const shearMult = isSandStreak
          ? 1.75
          : isSprayStreak
            ? 1.35
            : isBlizzardStreak
              ? 1.4
              : 0.65;
        const shearX = this.windX * logProfile * shearMult;
        const shearZ = this.windZ * logProfile * shearMult;
        const vTerm = isSandStreak
          ? -1.4
          : isSprayStreak
            ? -2.8
            : isBlizzardStreak
              ? -4.8
              : -16.5;

        rx += shearX * delta;
        ry += vTerm * delta;
        rz += shearZ * delta;

        if (
          ry < cameraPos.y - 3 ||
          Math.abs(rx - cameraPos.x) > 19 ||
          Math.abs(rz - cameraPos.z) > 19
        ) {
          ry =
            cameraPos.y +
            (isBlizzardStreak || isSandStreak || isSprayStreak
              ? 1 + this.rng() * 11
              : 12 + this.rng() * 3);
          rx = cameraPos.x + (this.rng() - 0.5) * 32;
          rz = cameraPos.z + (this.rng() - 0.5) * 32;
        }

        this.dropSeeds[i * 3] = rx;
        this.dropSeeds[i * 3 + 1] = ry;
        this.dropSeeds[i * 3 + 2] = rz;

        const streakDt =
          isBlizzardStreak || isSandStreak || isSprayStreak ? 0.075 : 0.045;
        pos.setXYZ(i * 2, rx, ry, rz);
        pos.setXYZ(
          i * 2 + 1,
          rx - shearX * streakDt,
          ry - vTerm * streakDt,
          rz - shearZ * streakDt,
        );
      }
      pos.needsUpdate = true;
    }

    let activeFormulaLabel: string | null = null;
    if (this.lightningFlash > 0.05 || this.currentEvent === 'heat-lightning') {
      activeFormulaLabel = 'HEAT LIGHTNING · I(t) = Σ Aₖ·exp(−(t−tₖ)/τₖ)';
    } else if (sandstormLevel > 0.15) {
      activeFormulaLabel = 'BAGNOLD SALTATION · q = C(ρ/g)(u*−u*t)u*²';
    } else if (diamondDustLevel > 0.15 && snowLevel < 0.35) {
      activeFormulaLabel = 'KATABATIC SPINDRIFT · u_k = √(g′h·sinα/C_d)';
    } else if (seaSprayLevel > 0.15) {
      activeFormulaLabel = 'WHITECAP SPRAY · dF/dr ∝ U₁₀^3.41';
    } else if (ashLevel > 0.15) {
      activeFormulaLabel = 'TEPHRA SETTLING · w_s = √(4gdρ_p/3C_dρ_a)';
    } else if (oceanStormLevel > 0.15) {
      activeFormulaLabel =
        'JONSWAP STORM · η(x,t) = Σ Aᵢ·cos(kᵢx−ωᵢt), ω=√(gk)';
    } else if (monsoonLevel > 0.15) {
      activeFormulaLabel = 'MONSOON SQUALL · v(y) = u*·ln(y/z₀) + v_term';
    } else if (blizzardLevel > 0.12) {
      activeFormulaLabel = `BLIZZARD SHEAR · u(y) = (u*/κ)ln(y/z₀)  [snow=${(this.snowAccum * 100).toFixed(0)}%]`;
    } else if (fogLevel > 0.15) {
      activeFormulaLabel = 'BEER-LAMBERT FOG · τ(y) = σ₀·exp(−β(y−y₀))';
    } else if (rainLevel > 0.15) {
      activeFormulaLabel = 'LOG WIND SHEAR · v(y) = u*·ln(y/z₀)';
    } else if (snowLevel > 0.15) {
      activeFormulaLabel = `STOKES FLURRY · vₜ ∝ r¹ᐟ²  [canopy snow=${(this.snowAccum * 100).toFixed(0)}%]`;
    } else if (leafLevel > 0.15) {
      activeFormulaLabel = 'TUMBLING FLUTTER · θ̈ + γθ̇ + ω²sin(θ) = F_L';
    } else if (mistSurge > 0.15) {
      activeFormulaLabel = 'ADVECTION MIST · ∂C/∂t + v·∇C = D∇²C';
    } else if (pollenLevel > 0.15) {
      activeFormulaLabel = 'THERMAL PLUME · dz/dt = v_b + fbm(p)';
    } else if (emberLevel > 0.2) {
      activeFormulaLabel = 'BINGHAM LAVA · v(r) ∝ 1 − (r/R)ⁿ';
    }

    return {
      event: this.currentEvent,
      intensity: this.eventIntensity,
      rainLevel,
      snowLevel,
      blizzardLevel,
      sandstormLevel,
      diamondDustLevel,
      seaSprayLevel,
      ashLevel,
      snowAccum: this.snowAccum,
      fogLevel,
      mistSurge,
      pollenLevel,
      stormAmp,
      lightningFlash: this.lightningFlash,
      windX: this.windX,
      windZ: this.windZ,
      windSpeed,
      gustFactor,
      activeFormulaLabel,
    };
  }

  dispose() {
    for (const item of this.disposables) {
      item.dispose();
    }
  }
}
