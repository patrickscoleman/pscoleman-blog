import * as THREE from 'three';
import { ForestPathData } from './path';
import {
  ForestZone,
  WEATHER_MOODS,
  WeatherMood,
  ZONE_BY_ID,
  ZONE_COUNT,
  ZONE_LIST,
} from './types';
import {
  createAlpineLarchTree,
  createAlpineSpireIslandGeometry,
  createAutumnMapleTree,
  createBambooClusterGeometry,
  createBasaltColumnClusterGeometry,
  createBrainCoralGeometry,
  createBroadleafClumpGeometry,
  createBrokenColumnGeometry,
  createCatenaryVineGeometry,
  createCattailReedGeometry,
  createCoastalPalmTree,
  createCrystalClusterGeometry,
  createCypressKneeGeometry,
  createCypressTreeWithMoss,
  createDesertAgaveGeometry,
  createDistantHorizonRingGeometry,
  createFlutedRedwoodGeometry,
  createFractalBoulderGeometry,
  createFractalBrackenFernGeometry,
  createFractalCanopyTree,
  createFractalDeadwoodTree,
  createFractalPineTree,
  createFractalStandingStoneGeometry,
  createGiantFungiGeometry,
  createGnarledJuniperTree,
  createGnarledLiveOakTree,
  createHeadlandCragGeometry,
  createJungleButtressTree,
  createLavenderSpikeGeometry,
  createLichtenbergVeinGeometry,
  createLilyPadGeometry,
  createLotusBloomGeometry,
  createMobiusRibbonGeometry,
  createMossyFractalBoulderGeometry,
  createMossyLogGeometry,
  createQuarryBenchWallGeometry,
  createQuarryBlockClusterGeometry,
  createQuarryDerrickGeometry,
  createRootKneeGeometry,
  createRuinsAltarGeometry,
  createRuinsArchGeometry,
  createRuinsObeliskGeometry,
  createRuinsWallGeometry,
  createSaguaroGeometry,
  createSakuraTree,
  createSeaArchGeometry,
  createSeaFanCoralGeometry,
  createSeaStackGeometry,
  createSilverBirchTree,
  createSpiderWebGeometry,
  createStaghornCoralGeometry,
  createStalactiteGeometry,
  createSteppingStoneGeometry,
  createStiltMangroveTree,
  createStratifiedCanyonWallGeometry,
  createSuperformulaLilyGeometry,
  createSweepingSedgeGeometry,
  createTableCoralGeometry,
  createTubeCoralGeometry,
  createUmbrellaAcaciaTree,
  createVaultedCaveArchGeometry,
  createWatcherCloakGeometry,
  createWeepingWillowGeometry,
  createWildflowerTuftGeometry,
  createWindSweptCypressTree,
  createWoodlandBrambleGeometry,
  fbm2D,
} from './fractalGeometry';
import { FireflySystem } from './fireflies';
import { WildlifeSystem } from './wildlife';
import {
  EcologicalInteractionsSystem,
  type FloraPerchAnchors,
} from './ecologicalInteractions';
import { WeatherEngine, WeatherTelemetry } from './weatherEngine';
import {
  createBinghamLavaMesh,
  createCloudSeaMesh,
  createGeothermalSpringsMesh,
  createGerstnerOceanMesh,
  createMirrorSaltFlatsMesh,
  createVolcanicFlamePlumes,
  PlanarWaterMirror,
} from './waterReflection';
import {
  createCoralLagoonMesh,
  createGeothermalGeyserPlume,
  createJungleRiverMesh,
  createMarineWildlifeSystem,
  createPelagicOceanMesh,
  createWaterfallMesh,
} from './marineBiomes';

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createMistTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,255,255,0.68)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.22)');
    grad.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export interface WatcherEntity {
  group: THREE.Group;
  basePosition: THREE.Vector3;
  eyeMaterial: THREE.MeshBasicMaterial;
  bodyMaterial: THREE.MeshStandardMaterial;
  phase: number;
  shyness: number;
  sector: number;
}

export interface CurioEntity {
  group: THREE.Group;
  sector: number;
  position: THREE.Vector3;
  glowLight?: THREE.PointLight;
  emissiveMat?: THREE.MeshStandardMaterial;
  kind: 'fairy-ring' | 'cairn' | 'lantern' | 'wisp';
  phase: number;
}

export interface ForestWorld {
  scene: THREE.Scene;
  fog: THREE.FogExp2;
  lanternLight: THREE.SpotLight;
  lanternTarget: THREE.Object3D;
  moonMesh: THREE.Mesh;
  haloMesh: THREE.Mesh;
  skyMaterial: THREE.ShaderMaterial;
  waterMirror: PlanarWaterMirror;
  watchers: WatcherEntity[];
  mutateSector: (sectorIndex: number, seed: number) => void;
  setTargetWeather: (mood: WeatherMood) => void;
  update: (params: {
    elapsed: number;
    delta: number;
    zone: ForestZone;
    loopCount?: number;
    windStrength: number;
    unease: number;
    beatPulse: number;
    breathWave: number;
    audioReactive: boolean;
    cameraPos: THREE.Vector3;
    cameraForward: THREE.Vector3;
    lanternAimPos: THREE.Vector3;
    stillnessSec: number;
    onInteractiveGlow?: (pan: number) => void;
    onOwlCall?: () => void;
    onWingRustle?: () => void;
    onThunder?: () => void;
    onFrogCroak?: () => void;
    onVolcanicEruption?: () => void;
    onPsychedelicStart?: () => void;
    onWhaleSong?: () => void;
    onGeyserErupt?: () => void;
    onWaterSplash?: (intensity: number) => void;
    onWoodpeckerDrum?: () => void;
    onBirdCall?: (kind: 'kingfisher' | 'hawk' | 'swallow') => void;
  }) => {
    weather: WeatherTelemetry;
    activeFormula: string;
    activeFormulas: string[];
    secondaryFormula: string;
    psychedelicStrength: number;
    anomalyVisible: boolean;
  };
  dispose: () => void;
}

export function buildForestWorld(pathData: ForestPathData): ForestWorld {
  const rng = createRng(42079);
  const scene = new THREE.Scene();

  const initialWeather = WEATHER_MOODS['moonlit-mist'];
  const currentFogColor = new THREE.Color(initialWeather.fogColor);
  const targetFogColor = currentFogColor.clone();
  const currentSkyTop = new THREE.Color(initialWeather.skyTop);
  const targetSkyTop = currentSkyTop.clone();
  const currentSkyHorizon = new THREE.Color(initialWeather.skyHorizon);
  const targetSkyHorizon = currentSkyHorizon.clone();
  let targetMoonY = initialWeather.moonElevation;
  let targetGlowBoost = initialWeather.glowBoost;
  let currentGlowBoost = initialWeather.glowBoost;

  scene.background = currentFogColor.clone();
  const fog = new THREE.FogExp2(currentFogColor.getHex(), 0.025);
  scene.fog = fog;

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- ORGANIC SKY DOME WITH RARE RESTRAINED PSYCHEDELIC SKYSCAPES ---
  const skyGeo = track(new THREE.SphereGeometry(460, 28, 18));
  const skyMaterial = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTopColor: { value: currentSkyTop.clone() },
        uHorizonColor: { value: currentSkyHorizon.clone() },
        uBreath: { value: 0.5 },
        uTime: { value: 0 },
        uPsychedelic: { value: 0.0 },
        uPsychPalette: { value: 0.0 },
        uPsychPattern: { value: 0.0 },
        uAurora: { value: 0.0 },
        uSkyEvent: { value: 0.0 },
        uSkyEventType: { value: 0.0 },
        uSkyEventPalette: { value: 0.0 },
        uSkyEventBeat: { value: 0.0 },
        uMoonDir: { value: new THREE.Vector3(0.35, 0.55, -0.75).normalize() },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        void main() {
          vWorldPos = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform float uBreath;
        uniform float uTime;
        uniform float uPsychedelic;
        uniform float uPsychPalette;
        uniform float uPsychPattern;
        uniform float uAurora;
        uniform float uSkyEvent;
        uniform float uSkyEventType;
        uniform float uSkyEventPalette;
        uniform float uSkyEventBeat;
        uniform vec3 uMoonDir;
        varying vec3 vWorldPos;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float skyNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float skyFbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 3; i++) {
            v += a * skyNoise(p);
            p = m * p * 2.02;
            a *= 0.5;
          }
          return v;
        }

        vec3 skySpectralPalette(float t, float pal) {
          float p = floor(pal + 0.5);
          if (p < 0.5) return 0.52 + 0.44 * cos(6.28318 * (t * vec3(1.0, 1.22, 1.41) + vec3(0.08, 0.29, 0.56)));
          if (p < 1.5) return vec3(0.32, 0.56, 0.58) + vec3(0.38, 0.42, 0.40) * cos(6.28318 * (t * vec3(0.85, 1.0, 0.92) + vec3(0.62, 0.12, 0.34)));
          if (p < 2.5) return vec3(0.56, 0.46, 0.54) + vec3(0.42, 0.34, 0.38) * cos(6.28318 * (t * vec3(0.9, 0.85, 1.0) + vec3(0.02, 0.18, 0.48)));
          if (p < 3.5) return vec3(0.18, 0.56, 0.72) + vec3(0.24, 0.40, 0.28) * cos(6.28318 * (t * vec3(0.75, 1.0, 0.85) + vec3(0.45, 0.08, 0.20)));
          if (p < 4.5) return vec3(0.44, 0.50, 0.48) + vec3(0.44, 0.40, 0.44) * cos(6.28318 * (t * vec3(1.0, 0.9, 1.1) + vec3(0.15, 0.42, 0.72)));
          return vec3(0.58, 0.36, 0.32) + vec3(0.42, 0.40, 0.34) * cos(6.28318 * (t * vec3(0.7, 0.85, 1.0) + vec3(0.0, 0.14, 0.44)));
        }

        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          float blend = pow(h, 0.55);
          vec3 col = mix(uHorizonColor * (0.96 + uBreath * 0.14), uTopColor, blend);
          // Delicate woodblock-style nocturnal horizon airglow separating distant treetops & mountain silhouettes
          float airglow = smoothstep(0.0, 0.22, h) * (1.0 - smoothstep(0.22, 0.58, h));
          col += (uHorizonColor * 0.42 + vec3(0.04, 0.07, 0.10)) * airglow * (0.85 + 0.15 * uBreath);

          // High-altitude sinusoidal Aurora Curtain (Frostpeak Pass / clear cold nights)
          if (uAurora > 0.01) {
            float az = atan(dir.z, dir.x);
            float ribbon = sin(az * 4.0 + uTime * 0.25 + sin(az * 9.0 - uTime * 0.4) * 0.5);
            float band = smoothstep(0.18, 0.48, h) * (1.0 - smoothstep(0.45, 0.82, h)) * (0.5 + 0.5 * ribbon);
            vec3 aurCol = mix(vec3(0.15, 0.78, 0.62), vec3(0.42, 0.32, 0.85), smoothstep(0.3, 0.7, h));
            col += aurCol * band * uAurora * 0.55;
          }

          // V20 Diverse Psychedelic Mathematical Skyscape (6 spectral palettes x 2-stage domain-warp / Julia / Chladni!)
          if (uPsychedelic > 0.01) {
            vec2 p = dir.xz / (h + 0.35);
            float phase = 0.0;
            float patMask = 1.0;
            if (uPsychPattern < 0.5) {
              vec2 q = vec2(skyFbm(p * 1.4 + uTime * 0.06), skyFbm(p * 1.4 + vec2(4.2, -2.7) - uTime * 0.05));
              float r = skyFbm(p * 1.6 + q * 2.2 + vec2(uTime * 0.04, -uTime * 0.03));
              phase = r * 1.65 + uTime * 0.08;
              patMask = smoothstep(0.25, 0.78, r);
            } else if (uPsychPattern < 1.5) {
              vec2 z = p * 0.85;
              vec2 c = 0.7885 * vec2(cos(uTime * 0.14), sin(uTime * 0.14));
              float minTrap = 8.0;
              for (int i = 0; i < 8; i++) {
                z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
                minTrap = min(minTrap, min(abs(z.x), abs(z.y)));
              }
              float fil = exp(-minTrap * 3.8);
              phase = fil * 1.2 + uTime * 0.10;
              patMask = clamp(fil * 1.2, 0.0, 1.0);
            } else {
              float ch = cos(p.x * 3.2 + uTime * 0.25) * cos(p.y * 4.8 - uTime * 0.20)
                       - cos(p.x * 4.8 - uTime * 0.18) * cos(p.y * 3.2 + uTime * 0.22);
              phase = ch * 0.75 + uTime * 0.10;
              patMask = 1.0 - smoothstep(0.0, 0.65, abs(ch));
            }
            vec3 irid = skySpectralPalette(phase, uPsychPalette);
            float skyMask = smoothstep(0.12, 0.55, h);
            col = mix(col, col + irid * 0.44 * (0.4 + 0.6 * patMask), uPsychedelic * skyMask * 0.78);
          }

          // Dramatic Full-Sky Celestial / Atmospheric Phenomena (zero GPU cost when idle!)
          if (uSkyEvent > 0.005) {
            float fullSky = smoothstep(0.015, 0.20, h);
            float evType = floor(uSkyEventType + 0.5);
            if (evType < 0.5) {
              // 0: Geomagnetic Corona Aurora — full-dome rayed curtains converging overhead
              float az = atan(dir.z, dir.x);
              float fold = skyFbm(vec2(az * 2.4 + uTime * 0.14, h * 1.4 - uTime * 0.09));
              float fold2 = skyFbm(vec2(az * 4.2 - uTime * 0.18, h * 2.2 + fold * 1.6));
              float rays = 0.50 + 0.50 * sin(az * 24.0 + fold * 13.0 + uTime * 1.15);
              float curtain = smoothstep(0.24, 0.78, fold * 0.62 + fold2 * 0.38) * (0.42 + 0.58 * rays);
              vec3 lowCol = vec3(0.10, 0.92, 0.64);
              vec3 midCol = vec3(0.54, 0.28, 0.94);
              vec3 topCol = vec3(0.88, 0.22, 0.48);
              vec3 aurCol = mix(lowCol, midCol, smoothstep(0.14, 0.54, h));
              aurCol = mix(aurCol, topCol, smoothstep(0.56, 0.92, h));
              col += aurCol * curtain * uSkyEvent * fullSky * 0.95;
            } else if (evType < 1.5) {
              // 1: Celestial Rift / Galactic Nebula — tilted luminous great-circle dust lane + shockwave
              vec3 riftN = normalize(vec3(0.36, 0.42, -0.83));
              float bandDist = abs(dot(dir, riftN));
              float bandEnv = exp(-bandDist * bandDist * 8.5);
              vec2 p = dir.xz / (h + 0.30);
              vec2 q = vec2(skyFbm(p * 1.5 + uTime * 0.05), skyFbm(p * 1.5 + vec2(3.8, -2.1) - uTime * 0.04));
              float r = skyFbm(p * 1.9 + q * 2.4 + vec2(uTime * 0.03, -uTime * 0.025));
              float knots = pow(clamp(r, 0.0, 1.0), 2.8);
              float ringR = fract(uTime * 0.075) * 1.35;
              float shock = exp(-pow((length(dir.xz) - ringR) / 0.065, 2.0)) * (1.0 - ringR * 0.55);
              vec3 nebCol = skySpectralPalette(r * 1.35 + uTime * 0.06, uSkyEventPalette);
              vec3 glow = nebCol * (bandEnv * (0.45 + 0.95 * knots) + shock * 0.72);
              col += glow * uSkyEvent * fullSky * 0.92;
            } else if (evType < 2.5) {
              // 2: Eclipse Corona & 22-Degree Iridescent Atmospheric Halo
              vec3 mDir = normalize(uMoonDir);
              float mu = clamp(dot(dir, mDir), -1.0, 1.0);
              float ang = acos(mu);
              col *= mix(1.0, 0.42, uSkyEvent * fullSky);
              float radialAng = atan(dir.y - mDir.y, dir.x - mDir.x);
              float streamers = 0.45 + 0.55 * skyFbm(vec2(radialAng * 3.8 + uTime * 0.12, ang * 2.6 - uTime * 0.24));
              float corona = exp(-ang * 3.6) * (0.55 + 0.95 * streamers);
              float halo22 = exp(-pow((ang - 0.384) / 0.042, 2.0));
              float halo44 = exp(-pow((ang - 0.768) / 0.065, 2.0)) * 0.42;
              vec3 haloCol = skySpectralPalette(ang * 4.2 + uTime * 0.08, uSkyEventPalette);
              vec3 eclCol = vec3(0.96, 0.88, 0.76) * corona + haloCol * (halo22 * 0.85 + halo44);
              col += eclCol * uSkyEvent * fullSky * 0.95;
            } else if (evType < 3.5) {
              // 3: Spherical Harmonic Sky Vault — Re(Y_l^m(theta, phi)) cathedral standing waves
              float theta = acos(clamp(dir.y, 0.0, 1.0));
              float phi = atan(dir.z, dir.x);
              float sh1 = sin(theta * 4.0) * cos(phi * 3.0 + uTime * 0.26);
              float sh2 = sin(theta * 6.0 - uTime * 0.20) * sin(phi * 5.0 - uTime * 0.18);
              float sh = sh1 + sh2 * 0.72;
              float nodal = 1.0 - smoothstep(0.0, 0.36, abs(sh));
              float crest = smoothstep(0.45, 1.25, abs(sh)) * 0.42;
              vec3 harmCol = skySpectralPalette(sh * 0.55 + uTime * 0.07, uSkyEventPalette);
              float beatLift = 1.0 + uSkyEventBeat * 0.28;
              col += harmCol * (nodal * 0.82 + crest) * beatLift * uSkyEvent * fullSky * 0.88;
            } else {
              // 4: Ionized Meteor Cascade & Comet Fan — full-dome streaking meteors + wide comet dust tail
              vec3 cometAxis = normalize(vec3(-0.32, 0.46, -0.82));
              float cAng = acos(clamp(dot(dir, cometAxis), -1.0, 1.0));
              float fan = exp(-cAng * 2.3) * (0.42 + 0.58 * skyFbm(dir.xz * 3.4 - uTime * 0.16));
              vec3 metGlow = vec3(0.42, 0.76, 0.94) * fan * 0.62;
              float az = atan(dir.z, dir.x);
              for (int i = 0; i < 5; i++) {
                float fi = float(i);
                float laneAz = -2.4 + fi * 1.15 + sin(fi * 4.3) * 0.35;
                float speed = 0.26 + fi * 0.045;
                float phase = fract(uTime * speed + fi * 0.29);
                float headH = mix(0.92, 0.10, phase);
                float headAz = laneAz + phase * 0.95;
                float dAz = abs(atan(sin(az - headAz), cos(az - headAz)));
                float along = h - headH;
                float tailMask = smoothstep(0.0, 0.03, along) * (1.0 - smoothstep(0.0, 0.32, along));
                float streak = exp(-dAz * 34.0) * tailMask * sin(phase * 3.14159);
                float head = exp(-(dAz * dAz * 700.0 + along * along * 280.0)) * sin(phase * 3.14159);
                vec3 mCol = mix(vec3(0.35, 0.95, 0.82), vec3(1.0, 0.92, 0.68), 1.0 - smoothstep(0.0, 0.18, along));
                metGlow += mCol * (streak * 1.15 + head * 1.6);
              }
              col += metGlow * uSkyEvent * fullSky;
            }
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const skyMesh = new THREE.Mesh(skyGeo, skyMaterial);
  scene.add(skyMesh);

  // --- FOLLOW-CAMERA MOONLIGHT SHADOW MAPPING (PCFSoftShadowMap) ---
  const hemiLight = new THREE.HemisphereLight(0xa3c8c0, 0x19281f, 1.32);
  scene.add(hemiLight);

  const moonLight = new THREE.DirectionalLight(0xfff4e0, 2.35);
  moonLight.position.set(48, 76, -40);
  moonLight.castShadow = true;
  const shadowRes =
    typeof window !== 'undefined' && window.innerWidth >= 768 ? 1024 : 512;
  moonLight.shadow.mapSize.width = shadowRes;
  moonLight.shadow.mapSize.height = shadowRes;
  moonLight.shadow.camera.near = 10;
  moonLight.shadow.camera.far = 180;
  moonLight.shadow.camera.left = -36;
  moonLight.shadow.camera.right = 36;
  moonLight.shadow.camera.top = 36;
  moonLight.shadow.camera.bottom = -36;
  moonLight.shadow.bias = -0.0008;
  scene.add(moonLight);
  scene.add(moonLight.target);

  const rimLight = new THREE.DirectionalLight(0x7cbcd0, 1.18);
  rimLight.position.set(-50, 34, 46);
  scene.add(rimLight);

  const lanternTarget = new THREE.Object3D();
  scene.add(lanternTarget);

  const lanternLight = new THREE.SpotLight(
    0xffebd0,
    46,
    68,
    Math.PI * 0.36,
    0.78,
    1.0,
  );
  lanternLight.target = lanternTarget;
  scene.add(lanternLight);

  // --- ASTRONOMICAL LUNAR PHASE MOON + MAGNITUDE-DISTRIBUTED TWINKLING STARFIELD ---
  const moonGeo = track(new THREE.SphereGeometry(6.8, 24, 24));
  const moonMat = track(
    new THREE.ShaderMaterial({
      fog: false,
      transparent: true,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0.65, 0.25, 0.72).normalize() },
        uVisibility: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vPos;
        void main() {
          vNormal = normalize(normal);
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunDir;
        uniform float uVisibility;
        varying vec3 vNormal;
        varying vec3 vPos;
        void main() {
          float phase = smoothstep(-0.12, 0.24, dot(normalize(vNormal), normalize(uSunDir)));
          float maria = 0.84 + 0.16 * sin(vPos.x * 0.75 + sin(vPos.y * 0.9)) * cos(vPos.z * 0.65);
          vec3 lit = vec3(1.0, 0.97, 0.88) * maria;
          vec3 darkSide = vec3(0.08, 0.11, 0.16);
          vec3 col = mix(darkSide, lit, phase);
          gl_FragColor = vec4(col, uVisibility);
        }
      `,
    }),
  );
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.position.set(108, targetMoonY, -96);
  scene.add(moonMesh);

  const haloGeo = track(new THREE.RingGeometry(8.0, 19.0, 32));
  const haloMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xb2dce0,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.position.copy(moonMesh.position);
  haloMesh.lookAt(0, 0, 0);
  scene.add(haloMesh);

  // V20: 6-Fold Recursive Hexagonal Ice-Crystal Moon Halo (visible in cold alpine/glacial biomes!)
  const iceHaloPts: number[] = [];
  for (let s = 0; s < 96; s++) {
    const th0 = (s / 96) * Math.PI * 2;
    const th1 = ((s + 1) / 96) * Math.PI * 2;
    const r0 =
      23.0 * (1 + 0.14 * Math.cos(6 * th0) + 0.05 * Math.cos(12 * th0));
    const r1 =
      23.0 * (1 + 0.14 * Math.cos(6 * th1) + 0.05 * Math.cos(12 * th1));
    iceHaloPts.push(
      Math.cos(th0) * r0,
      Math.sin(th0) * r0,
      0,
      Math.cos(th1) * r1,
      Math.sin(th1) * r1,
      0,
    );
  }
  const iceHaloGeo = track(new THREE.BufferGeometry());
  iceHaloGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(iceHaloPts, 3),
  );
  const iceHaloMat = track(
    new THREE.LineBasicMaterial({
      color: 0xa6e8ff,
      transparent: true,
      opacity: 0,
      fog: false,
    }),
  );
  const iceHaloMesh = new THREE.LineSegments(iceHaloGeo, iceHaloMat);
  iceHaloMesh.position.copy(moonMesh.position);
  scene.add(iceHaloMesh);

  // V20: 3D Recursive Lichtenberg / Bioluminescent Mycelium & Frost Vein Networks
  const lichtenbergMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: new THREE.Color(0x4ef0d0) },
        uColorB: { value: new THREE.Color(0x88b4ff) },
      },
      vertexShader: /* glsl */ `
        attribute float aDist;
        varying float vDist;
        void main() {
          vDist = aDist;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying float vDist;
        void main() {
          float pulse = 0.5 + 0.5 * sin(vDist * 3.2 - uTime * 2.1);
          float fade = exp(-vDist * 0.24);
          vec3 col = mix(uColorB, uColorA, pulse);
          gl_FragColor = vec4(col * (0.45 + 0.95 * pulse) * fade, fade * 0.82);
        }
      `,
    }),
  );
  const veinZones: ForestZone[] = [
    'fungi',
    'cavern',
    'glacier',
    'clearing',
    'redwood',
  ];
  for (let i = 0; i < 14; i++) {
    const vz = veinZones[i % veinZones.length];
    const zMetaV = ZONE_LIST.find((z) => z.id === vz) ?? ZONE_LIST[0];
    const vt = (zMetaV.progressStart + (0.12 + rng() * 0.76) / ZONE_COUNT) % 1;
    const pt = pathData.curve.getPointAt(vt);
    const vx = pt.x + (rng() - 0.5) * 8.5;
    const vzPos = pt.z + (rng() - 0.5) * 8.5;
    const veinGeo = track(
      createLichtenbergVeinGeometry(907 + i * 53, 3.6 + rng() * 2.2),
    );
    const veinLines = new THREE.LineSegments(veinGeo, lichtenbergMat);
    veinLines.position.set(
      vx,
      pathData.getTerrainHeight(vx, vzPos) + 0.05,
      vzPos,
    );
    veinLines.rotation.y = rng() * Math.PI * 2;
    scene.add(veinLines);
  }

  // Power-law apparent magnitude starfield with Planck blackbody star hues & Milky Way band
  const starCount = 780;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starColorTmp = new THREE.Color();
  for (let i = 0; i < starCount; i++) {
    const theta = rng() * Math.PI * 2;
    // Concentrate 35% of stars gently along a tilted Milky Way galactic band
    const inBand = rng() < 0.35;
    const phi = inBand
      ? Math.max(
          0.05,
          Math.min(Math.PI * 0.44, Math.PI * 0.24 + (rng() - 0.5) * 0.22),
        )
      : rng() * Math.PI * 0.44;
    const r = 365 + rng() * 55;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi) + 14;
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    // Planck blackbody star tints: blue-white, ivory, pale gold, warm amber
    const tempRoll = rng();
    if (tempRoll < 0.28) starColorTmp.setHex(0xb8dcff);
    else if (tempRoll < 0.68) starColorTmp.setHex(0xf8f6ee);
    else if (tempRoll < 0.88) starColorTmp.setHex(0xffe8b2);
    else starColorTmp.setHex(0xffc288);

    // Power-law magnitude: few bright 1st-mag stars, many delicate faint stars
    const magBright = 0.38 + Math.pow(rng(), 2.6) * 0.62;
    starColors[i * 3] = starColorTmp.r * magBright;
    starColors[i * 3 + 1] = starColorTmp.g * magBright;
    starColors[i * 3 + 2] = starColorTmp.b * magBright;
  }
  const starGeo = track(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const starMat = track(
    new THREE.PointsMaterial({
      vertexColors: true,
      size: 1.55,
      transparent: true,
      opacity: 0.88,
      fog: false,
    }),
  );
  const starPoints = new THREE.Points(starGeo, starMat);
  scene.add(starPoints);

  // --- MAP-ACCURATE PROCEDURAL DISTANT HORIZON RING (Visible in open biomes, uncluttered) ---
  const horizonGeo = track(createDistantHorizonRingGeometry(410));
  const horizonMat = track(
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.72,
      fog: true,
    }),
  );
  const horizonRing = new THREE.Mesh(horizonGeo, horizonMat);
  horizonRing.position.y = -3.5;
  scene.add(horizonRing);

  // --- 29-BIOME FRACTAL TERRAIN WITH NATURAL ECOTONE BLENDING (1520m x 1520m -> >318m past outer loop!) ---
  const terrainSize = 1520;
  const terrainSegs = 280;
  const terrainGeo = track(
    new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs),
  );
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);

  const cPinesMoss = new THREE.Color(0x2b5c44);
  const cPinesTrail = new THREE.Color(0xc4a87c);
  const cStonesGrass = new THREE.Color(0x42665e);
  const cDownsMeadow = new THREE.Color(0x4c8c4c);
  const cSnow = new THREE.Color(0xd2e6f4);
  const cSnowTrail = new THREE.Color(0x88a4b8);
  const cGlacierIce = new THREE.Color(0x3c84a8);
  const cSpringsTravertine = new THREE.Color(0x6e887e);
  const cCanyonRed = new THREE.Color(0x5b4c3f);
  const cCanyonTrail = new THREE.Color(0x8c7c66);
  const cVolcanicAsh = new THREE.Color(0x281918);
  const cVolcanicTrail = new THREE.Color(0x523228);
  const cCavernFloor = new THREE.Color(0x222634);
  const cBayouMud = new THREE.Color(0x213b29);
  const cSteppeGrass = new THREE.Color(0x7c8a48);
  const cDesertSand = new THREE.Color(0xc29c68);
  const cSaltFlat = new THREE.Color(0xaab8c8);
  const cMoorHeather = new THREE.Color(0x583c72);
  const cBirchGold = new THREE.Color(0x8a6434);
  const cBambooFloor = new THREE.Color(0x2e5e3e);
  const cRedwoodDuff = new THREE.Color(0x4e3224);
  const cFungiFloor = new THREE.Color(0x1f3c42);
  const cRuinsMoss = new THREE.Color(0x465c56);
  const cBeachSand = new THREE.Color(0xc8bfa8);
  const cWatchersFloor = new THREE.Color(0x281e24);
  const tmpCol = new THREE.Color();
  const trailCol = new THREE.Color();

  const tmpCol2 = new THREE.Color();
  const sampleBiomeGround = (
    zId: ForestZone,
    n: number,
    outGround: THREE.Color,
    outTrail: THREE.Color,
  ) => {
    outTrail.copy(cPinesTrail);
    if (zId === 'pines')
      outGround.copy(cPinesMoss).multiplyScalar(0.65 + n * 0.55);
    else if (zId === 'clearing')
      outGround.copy(cStonesGrass).multiplyScalar(0.7 + n * 0.45);
    else if (zId === 'downs')
      outGround.copy(cDownsMeadow).multiplyScalar(0.72 + n * 0.48);
    else if (zId === 'peaks' || zId === 'cloudsea') {
      outGround.copy(cSnow).multiplyScalar(0.84 + n * 0.22);
      outTrail.copy(cSnowTrail);
    } else if (zId === 'glacier') {
      outGround.copy(cGlacierIce).multiplyScalar(0.76 + n * 0.35);
      outTrail.copy(cSnow);
    } else if (zId === 'springs')
      outGround.copy(cSpringsTravertine).multiplyScalar(0.75 + n * 0.4);
    else if (zId === 'canyon') {
      outGround.copy(cCanyonRed).multiplyScalar(0.72 + n * 0.45);
      outTrail.copy(cCanyonTrail);
    } else if (zId === 'caldera') {
      outGround.copy(cVolcanicAsh).multiplyScalar(0.75 + n * 0.55);
      outTrail.copy(cVolcanicTrail);
    } else if (zId === 'cavern') {
      outGround.copy(cCavernFloor).multiplyScalar(0.72 + n * 0.45);
      outTrail.copy(cCavernFloor).multiplyScalar(1.3);
    } else if (zId === 'bayou' || zId === 'willow' || zId === 'jungleriver') {
      outGround.copy(cBayouMud).multiplyScalar(0.65 + n * 0.55);
      outTrail.copy(cPinesTrail).multiplyScalar(0.72);
    } else if (zId === 'steppe')
      outGround.copy(cSteppeGrass).multiplyScalar(0.74 + n * 0.42);
    else if (zId === 'dunes') {
      outGround.copy(cDesertSand).multiplyScalar(0.76 + n * 0.36);
      outTrail.copy(cDesertSand).multiplyScalar(1.1);
    } else if (zId === 'saltflats') {
      outGround.copy(cSaltFlat).multiplyScalar(0.86 + n * 0.2);
      outTrail.copy(cSaltFlat);
    } else if (zId === 'moor')
      outGround.copy(cMoorHeather).multiplyScalar(0.72 + n * 0.48);
    else if (zId === 'birch')
      outGround.copy(cBirchGold).multiplyScalar(0.72 + n * 0.45);
    else if (zId === 'bamboo')
      outGround.copy(cBambooFloor).multiplyScalar(0.68 + n * 0.5);
    else if (zId === 'redwood')
      outGround.copy(cRedwoodDuff).multiplyScalar(0.7 + n * 0.45);
    else if (zId === 'fungi')
      outGround.copy(cFungiFloor).multiplyScalar(0.72 + n * 0.5);
    else if (zId === 'ruins' || zId === 'waterfall')
      outGround.copy(cRuinsMoss).multiplyScalar(0.72 + n * 0.45);
    else if (zId === 'quarry') {
      outGround.setHex(0x465460).multiplyScalar(0.76 + n * 0.42);
      outTrail.setHex(0x7c8a94);
    } else if (
      zId === 'cove' ||
      zId === 'seastacks' ||
      zId === 'lagoon' ||
      zId === 'ocean'
    ) {
      outGround.copy(cBeachSand).multiplyScalar(0.78 + n * 0.3);
      outTrail.copy(cBeachSand).multiplyScalar(1.06);
    } else {
      outGround.copy(cWatchersFloor).multiplyScalar(0.7 + n * 0.5);
      outTrail.copy(cPinesTrail).multiplyScalar(0.75);
    }
  };

  const dummyTrail2 = new THREE.Color();
  const cSlopeRock = new THREE.Color(0x525e6c);
  const cGraniteRib = new THREE.Color(0x7c8a98);
  const cSubalpineHeather = new THREE.Color(0x6b5c46);
  const cCanyonRust = new THREE.Color(0x3c3430);
  const cCanyonSandstone = new THREE.Color(0xa89b86);
  const cCoolVale = new THREE.Color(0x1f363c);

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = pathData.getTerrainHeight(x, z);
    posAttr.setY(i, y);

    const blend = pathData.getZoneBlendAtXZ(x, z);
    const distToPath = pathData.getDistanceToPath(x, z);
    const trailW = pathData.getTrailWidthAt(x, z);
    const pathFactor = Math.pow(Math.max(0, 1 - distToPath / trailW), 1.45);
    const n = 0.5 + 0.5 * fbm2D(x * 0.08, z * 0.08, 3);

    sampleBiomeGround(blend.primary, n, tmpCol, trailCol);
    if (blend.blendWeight > 0.01) {
      sampleBiomeGround(blend.secondary, n, tmpCol2, dummyTrail2);
      tmpCol.lerp(tmpCol2, blend.blendWeight);
      trailCol.lerp(dummyTrail2, blend.blendWeight);
    }

    // Coherent Slope, Aspect & Elevation Strata (breaks up solid color blocks WITHOUT noisy clutter!)
    const hx = pathData.getTerrainHeight(x + 2.0, z);
    const hz = pathData.getTerrainHeight(x, z + 2.0);
    const dHx = (hx - y) / 2.0;
    const dHz = (hz - y) / 2.0;
    const slopeMag = Math.hypot(dHx, dHz);
    // Moonward vs leeward hill/ridge aspect shading (broad, sculptural 3D contours)
    const aspectShade = THREE.MathUtils.clamp(
      dHx * 0.65 - dHz * 0.55,
      -0.5,
      0.5,
    );
    if (aspectShade < -0.06) {
      tmpCol.lerp(cCoolVale, Math.min(0.42, -aspectShade * 0.72));
    } else if (aspectShade > 0.08) {
      tmpCol.multiplyScalar(1.0 + aspectShade * 0.34);
    }

    // Red-Rock Canyon coherent 1.8m horizontal sedimentary strata bands
    if (blend.primary === 'canyon') {
      const band =
        0.5 + 0.5 * Math.sin(y * 3.4 + fbm2D(x * 0.05, z * 0.05, 2) * 1.1);
      if (band < 0.35) {
        tmpCol.lerp(cCanyonRust, (0.35 - band) * 1.6);
      } else if (band > 0.72) {
        tmpCol.lerp(cCanyonSandstone, (band - 0.72) * 1.9);
      }
    }

    // Elevation-driven alpine belts: Krummholz treeline (9.5-13.5m) -> Granite crags (13.5-16.5m) -> Snow caps (>16m)
    if (y > 9.2 && y < 14.0 && slopeMag < 0.42) {
      const treelineBelt = Math.sin(
        THREE.MathUtils.clamp((y - 9.2) / 4.8, 0, 1) * Math.PI,
      );
      tmpCol.lerp(cSubalpineHeather, treelineBelt * 0.36);
    }
    if (y > 15.2 && slopeMag < 0.45) {
      const snowMix = Math.min(0.92, (y - 15.2) * 0.16);
      tmpCol.lerp(cSnow, snowMix);
    }
    // Sheer steep cliffs expose bare granite/slate rock & pale ridge ribs right through snow or grass!
    if (slopeMag > 0.32) {
      const rockMix = Math.min(0.84, (slopeMag - 0.32) * 1.35);
      const ribCol = aspectShade > 0.05 ? cGraniteRib : cSlopeRock;
      tmpCol.lerp(ribCol, rockMix);
    }

    // Intertidal wet-sand & tide-polished foreshore darkening along Moonlit Cove & Spray-Swept Headlands
    if (blend.primary === 'cove' || blend.primary === 'seastacks') {
      const waterY =
        blend.primary === 'cove'
          ? pathData.coveOceanCenter.y
          : pathData.seaStacksCenter.y;
      const aboveWater = y - waterY;
      if (aboveWater > -0.35 && aboveWater < 0.85) {
        const wetFactor = 1 - Math.abs(aboveWater - 0.18) / 0.72;
        if (wetFactor > 0) {
          tmpCol.lerp(
            new THREE.Color(0x16242c),
            Math.min(0.68, wetFactor * 0.65),
          );
        }
      }
    }

    tmpCol.lerp(trailCol, pathFactor * 0.85);
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: false,
    }),
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  const zoneT = (id: ForestZone, frac: number) =>
    (ZONE_BY_ID[id].progressStart + frac / ZONE_COUNT) % 1;

  // --- SIGNATURE FLUID & DREAMLIKE SURFACES ---
  const waterMirror = track(new PlanarWaterMirror(pathData.bayouCenter, 17.5));
  scene.add(waterMirror.mesh);

  const gerstnerOcean = track(
    createGerstnerOceanMesh(pathData.coveOceanCenter),
  );
  scene.add(gerstnerOcean.mesh);

  const stacksOcean = track(createGerstnerOceanMesh(pathData.seaStacksCenter));
  scene.add(stacksOcean.mesh);

  // --- 14 INTERTIDAL ROCKY TIDAL POOLS (Moonlit Cove & Spray-Swept Headlands) ---
  const tidePoolGroup = new THREE.Group();
  const tidePoolWaterMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if (r > 1.0) discard;
          float c1 = sin(p.x * 7.0 + uTime * 0.9 + sin(p.y * 6.0 - uTime * 0.7));
          float c2 = cos(p.y * 7.5 - uTime * 0.8 + cos(p.x * 6.5 + uTime * 0.6));
          float caustic = pow(clamp(1.0 - abs(c1 + c2) * 0.55, 0.0, 1.0), 3.5);
          vec3 deepPool = vec3(0.06, 0.22, 0.28);
          vec3 rimPool = vec3(0.18, 0.48, 0.56);
          vec3 col = mix(deepPool, rimPool, 0.35 + caustic * 0.75);
          col += vec3(0.55, 0.88, 0.92) * smoothstep(0.75, 0.96, r) * 0.25;
          float edgeFade = 1.0 - smoothstep(0.78, 1.0, r);
          gl_FragColor = vec4(col, 0.88 * edgeFade);
        }
      `,
    }),
  );
  const poolDiscGeo = track(new THREE.CircleGeometry(1, 22));
  poolDiscGeo.rotateX(-Math.PI / 2);
  const poolRockGeo = track(new THREE.DodecahedronGeometry(0.45, 0));
  const poolRockMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e2830,
      roughness: 0.72,
      metalness: 0.08,
    }),
  );
  const anemoneGeo = track(new THREE.ConeGeometry(0.14, 0.16, 7));
  const anemoneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9e3e58,
      emissive: 0x4e1e2e,
      emissiveIntensity: 0.85,
      roughness: 0.6,
    }),
  );
  const driftwoodGeo = track(new THREE.CylinderGeometry(0.07, 0.12, 2.2, 6));
  driftwoodGeo.rotateZ(Math.PI * 0.48);
  const driftwoodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x5c564c,
      roughness: 0.94,
    }),
  );
  const coastalPoolZones: ForestZone[] = ['cove', 'seastacks'];
  for (let zi = 0; zi < coastalPoolZones.length; zi++) {
    const cz = coastalPoolZones[zi];
    const baseWaterY =
      cz === 'cove' ? pathData.coveOceanCenter.y : pathData.seaStacksCenter.y;
    for (let pi = 0; pi < 7; pi++) {
      const frac = 0.12 + (pi / 7) * 0.76 + (rng() - 0.5) * 0.05;
      const pt = pathData.curve.getPointAt(zoneT(cz, frac));
      const outDir = new THREE.Vector2(pt.x, pt.z).normalize();
      // Place tucked into the intertidal rocky edge just seaward of the coastal trail
      const seaOff = 3.2 + rng() * 3.8;
      const px = pt.x + outDir.x * seaOff;
      const pz = pt.z + outDir.y * seaOff;
      const py = Math.max(
        baseWaterY + 0.14 + rng() * 0.22,
        pathData.getTerrainHeight(px, pz) + 0.06,
      );
      const rad = 0.85 + rng() * 0.95;

      const disc = new THREE.Mesh(poolDiscGeo, tidePoolWaterMat);
      disc.position.set(px, py, pz);
      disc.scale.set(rad * (0.9 + rng() * 0.3), 1, rad * (0.85 + rng() * 0.3));
      disc.rotation.y = rng() * Math.PI * 2;
      tidePoolGroup.add(disc);

      // Ring of dark tide-polished basalt rim stones around the pool
      const rimCount = 7 + Math.floor(rng() * 4);
      for (let ri = 0; ri < rimCount; ri++) {
        const a = (ri / rimCount) * Math.PI * 2 + rng() * 0.3;
        const rk = new THREE.Mesh(poolRockGeo, poolRockMat);
        rk.position.set(
          px + Math.cos(a) * rad * (0.95 + rng() * 0.22),
          py - 0.04 + rng() * 0.12,
          pz + Math.sin(a) * rad * (0.95 + rng() * 0.22),
        );
        rk.scale.set(
          0.75 + rng() * 0.85,
          0.38 + rng() * 0.42,
          0.75 + rng() * 0.8,
        );
        rk.rotation.set(rng() * 0.4, rng() * Math.PI, rng() * 0.4);
        tidePoolGroup.add(rk);
      }

      // 3-4 tiny glowing sea anemones nestled inside the glassy pool
      for (let ai = 0; ai < 3; ai++) {
        const a = rng() * Math.PI * 2;
        const ar = rad * (0.2 + rng() * 0.5);
        const anem = new THREE.Mesh(anemoneGeo, anemoneMat);
        anem.position.set(
          px + Math.cos(a) * ar,
          py - 0.02,
          pz + Math.sin(a) * ar,
        );
        anem.scale.setScalar(0.65 + rng() * 0.7);
        tidePoolGroup.add(anem);
      }

      // Occasional bleached wrack-line driftwood on the high-tide edge
      if (pi % 2 === 0) {
        const log = new THREE.Mesh(driftwoodGeo, driftwoodMat);
        const dx = pt.x + outDir.x * (1.8 + rng() * 1.4);
        const dz = pt.z + outDir.y * (1.8 + rng() * 1.4);
        log.position.set(dx, pathData.getTerrainHeight(dx, dz) + 0.08, dz);
        log.rotation.y = Math.atan2(outDir.x, outDir.y) + (rng() - 0.5) * 0.7;
        log.scale.setScalar(0.7 + rng() * 0.65);
        tidePoolGroup.add(log);
      }
    }
  }
  scene.add(tidePoolGroup);

  const binghamLava = track(createBinghamLavaMesh(pathData.calderaLavaCenter));
  scene.add(binghamLava.mesh);

  const saltFlatsMesh = track(
    createMirrorSaltFlatsMesh(pathData.saltFlatsCenter),
  );
  scene.add(saltFlatsMesh.mesh);

  const hotSpringsMesh = track(
    createGeothermalSpringsMesh(pathData.springsCenter),
  );
  scene.add(hotSpringsMesh.mesh);
  const springsGlow = new THREE.PointLight(0x4ef0e0, 26, 32, 1.4);
  springsGlow.position
    .copy(pathData.springsCenter)
    .add(new THREE.Vector3(0, 2.2, 0));
  scene.add(springsGlow);

  const cloudSeaMesh = track(createCloudSeaMesh(pathData.cloudSeaCenter));
  scene.add(cloudSeaMesh.mesh);

  // V14: Pelagic Deep Open Ocean, Emerald Jungle River, Coral Lagoon, Waterfall Gorge, Geothermal Geyser & Marine Wildlife!
  const pelagicOcean = track(createPelagicOceanMesh(pathData.oceanCenter));
  scene.add(pelagicOcean.mesh);

  const jungleRiverMesh = track(
    createJungleRiverMesh(pathData.jungleRiverCenter),
  );
  scene.add(jungleRiverMesh.mesh);

  const coralLagoonMesh = track(createCoralLagoonMesh(pathData.lagoonCenter));
  scene.add(coralLagoonMesh.mesh);

  const waterfallSystem = track(createWaterfallMesh(pathData.waterfallCenter));
  scene.add(waterfallSystem.group);
  const waterfallGlow = new THREE.PointLight(0x7cd8ff, 22, 34, 1.4);
  waterfallGlow.position
    .copy(pathData.waterfallCenter)
    .add(new THREE.Vector3(0, 6.5, 0));
  scene.add(waterfallGlow);

  const geothermalGeyser = track(
    createGeothermalGeyserPlume(
      pathData.springsCenter.clone().add(new THREE.Vector3(3.5, 0.1, -2.5)),
    ),
  );
  scene.add(geothermalGeyser.group);

  const marineWildlife = track(
    createMarineWildlifeSystem(pathData.oceanCenter, pathData.lagoonCenter),
  );
  scene.add(marineWildlife.group);

  // Mathematical buoyant thermal volcanic flame plumes along Obsidian Caldera vents!
  const flameVents: THREE.Vector3[] = [];
  for (let v = 0; v < 7; v++) {
    const t = zoneT('caldera', 0.12 + v * 0.12);
    const pt = pathData.curve.getPointAt(t);
    const tang = pathData.curve.getTangentAt(t).normalize();
    const rt = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
    const side = v % 2 === 0 ? -1 : 1;
    const vx = pt.x + rt.x * side * (3.6 + (v % 3) * 1.4);
    const vz = pt.z + rt.z * side * (3.6 + (v % 3) * 1.4);
    flameVents.push(
      new THREE.Vector3(vx, pathData.getTerrainHeight(vx, vz) - 0.1, vz),
    );
  }
  const volcanicFlames = track(createVolcanicFlamePlumes(flameVents));
  scene.add(volcanicFlames.group);

  // Strong flickering crimson-amber volcanic uplights bathing the Caldera basalt walls!
  const lavaGlow = new THREE.PointLight(0xff5e18, 68, 48, 1.2);
  lavaGlow.position
    .copy(pathData.calderaLavaCenter)
    .add(new THREE.Vector3(0, 4.2, 0));
  scene.add(lavaGlow);
  const lavaGlow2 = new THREE.PointLight(0xff3810, 48, 42, 1.25);
  lavaGlow2.position.copy(flameVents[3]).add(new THREE.Vector3(0, 3.6, 0));
  scene.add(lavaGlow2);

  // --- ENCLOSED CAVE TUNNELS: ECHOING CAVERN + GLACIAL ICE CAVE ---
  const caveArchGeo = track(createVaultedCaveArchGeometry(467));
  const caveMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x262a3a,
      roughness: 0.94,
      side: THREE.DoubleSide,
    }),
  );
  const glacierArchMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4ca8d8,
      emissive: 0x164a78,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      side: THREE.DoubleSide,
    }),
  );
  const stalGeo = track(createStalactiteGeometry(487));
  const crystalGeo = track(createCrystalClusterGeometry(509));
  const crystalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x98e6ff,
      emissive: 0x5c42e8,
      emissiveIntensity: 1.35,
      roughness: 0.18,
      metalness: 0.3,
    }),
  );
  const glowwormMat = track(new THREE.MeshBasicMaterial({ color: 0x64f4ff }));
  const glowwormGeo = track(new THREE.CylinderGeometry(0.015, 0.015, 1.6, 4));

  for (let c = 0; c < 11; c++) {
    // Echoing Cavern arches + stalactites + crystals + glowworms
    const t = zoneT('cavern', 0.06 + c * 0.085);
    const pt = pathData.curve.getPointAt(t);
    const tang = pathData.curve.getTangentAt(t).normalize();
    const arch = new THREE.Mesh(caveArchGeo, caveMat);
    arch.position.set(pt.x, pt.y - 0.5, pt.z);
    arch.rotation.y = Math.atan2(tang.x, tang.z);
    scene.add(arch);

    for (let s = 0; s < 3; s++) {
      const rt = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
      const off = (s - 1) * 2.2 + (rng() - 0.5) * 0.8;
      const sx = pt.x + rt.x * off;
      const sz = pt.z + rt.z * off;
      const stal = new THREE.Mesh(stalGeo, caveMat);
      stal.position.set(sx, pt.y + 6.4, sz);
      stal.scale.setScalar(0.6 + rng() * 0.7);
      scene.add(stal);
      if (s === 1) {
        const gw = new THREE.Mesh(glowwormGeo, glowwormMat);
        gw.position.set(sx + 0.4, pt.y + 5.2, sz);
        scene.add(gw);
      }
    }
    if (c % 2 === 0) {
      const rt = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
      const side = c % 4 === 0 ? -1 : 1;
      const cx = pt.x + rt.x * side * 3.8;
      const cz = pt.z + rt.z * side * 3.8;
      const cy = pathData.getTerrainHeight(cx, cz);
      const cryst = new THREE.Mesh(crystalGeo, crystalMat);
      cryst.position.set(cx, cy, cz);
      cryst.scale.setScalar(0.9 + rng() * 0.7);
      scene.add(cryst);
      const cLight = new THREE.PointLight(
        c % 4 === 0 ? 0x62e8ff : 0x9c68ff,
        14,
        18,
        1.5,
      );
      cLight.position.set(cx, cy + 1.2, cz);
      scene.add(cLight);
    }

    // Glacial Ice Cave translucent sapphire arches + glowing ice crystals
    const gt = zoneT('glacier', 0.06 + c * 0.085);
    const gpt = pathData.curve.getPointAt(gt);
    const gtang = pathData.curve.getTangentAt(gt).normalize();
    const gArch = new THREE.Mesh(caveArchGeo, glacierArchMat);
    gArch.position.set(gpt.x, gpt.y - 0.5, gpt.z);
    gArch.rotation.y = Math.atan2(gtang.x, gtang.z);
    scene.add(gArch);
    if (c % 3 === 0) {
      const gl = new THREE.PointLight(0x52dcff, 18, 22, 1.4);
      gl.position.set(gpt.x, gpt.y + 3.2, gpt.z);
      scene.add(gl);
    }
  }

  // Shared scratch transform for instanced biome placement
  const dummy = new THREE.Object3D();

  // --- RED-ROCK CANYON STRATIFIED SANDSTONE WALLS ---
  const canyonWallGeo = track(createStratifiedCanyonWallGeometry(443));
  const canyonWallMat = track(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
  );
  const canyonWallMesh = new THREE.InstancedMesh(
    canyonWallGeo,
    canyonWallMat,
    38,
  );
  canyonWallMesh.castShadow = true;
  let cwIdx = 0;
  for (let i = 0; i < 420 && cwIdx < 34; i++) {
    const t = zoneT('canyon', 0.05 + rng() * 0.9);
    const pt = pathData.curve.getPointAt(t);
    const tang = pathData.curve.getTangentAt(t).normalize();
    const rt = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
    const side = i % 2 === 0 ? -1 : 1;
    // Wide canyon corridor clearance (9.8..21.5m) so walker never passes underneath rock overhangs!
    const dist = 9.8 + rng() * 11.7;
    const wx = pt.x + rt.x * side * dist;
    const wz = pt.z + rt.z * side * dist;
    if (pathData.getDistanceToPath(wx, wz) < 7.8) continue;
    dummy.position.set(wx, pathData.getTerrainHeight(wx, wz) - 1.2, wz);
    dummy.scale.set(
      0.95 + rng() * 0.75,
      0.85 + rng() * 1.05,
      0.8 + rng() * 0.45,
    );
    // Align receding stepped buttresses parallel to the carved canyon gorge
    dummy.rotation.set(
      0,
      Math.atan2(-rt.x * side, -rt.z * side) + (rng() - 0.5) * 0.28,
      0,
    );
    dummy.updateMatrix();
    canyonWallMesh.setMatrixAt(cwIdx++, dummy.matrix);
  }
  canyonWallMesh.count = cwIdx;
  canyonWallMesh.instanceMatrix.needsUpdate = true;
  scene.add(canyonWallMesh);

  // --- FLOODED ROCK QUARRY: Stepped Cut-Granite Benches, Talus Blocks, Overgrown Derrick & Mineral-Teal Pool ---
  const quarryBenchGeo = track(createQuarryBenchWallGeometry(743));
  const quarryMat = track(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }),
  );
  const quarryBenchMesh = new THREE.InstancedMesh(
    quarryBenchGeo,
    quarryMat,
    24,
  );
  quarryBenchMesh.castShadow = true;
  quarryBenchMesh.receiveShadow = true;
  let qbIdx = 0;
  for (let i = 0; i < 220 && qbIdx < 24; i++) {
    const t = zoneT('quarry', 0.05 + rng() * 0.9);
    const pt = pathData.curve.getPointAt(t);
    const tang = pathData.curve.getTangentAt(t).normalize();
    const rt = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
    const side = i % 2 === 0 ? -1 : 1;
    const dist = 5.2 + rng() * 11.5;
    const qx = pt.x + rt.x * side * dist;
    const qz = pt.z + rt.z * side * dist;
    if (pathData.getDistanceToPath(qx, qz) < 4.4) continue;
    dummy.position.set(qx, pathData.getTerrainHeight(qx, qz) - 0.8, qz);
    dummy.scale.set(
      0.85 + rng() * 0.75,
      0.8 + rng() * 0.85,
      0.85 + rng() * 0.75,
    );
    // Face cut quarry benches cleanly toward the trail
    dummy.rotation.set(0, Math.atan2(-rt.x * side, -rt.z * side), 0);
    dummy.updateMatrix();
    quarryBenchMesh.setMatrixAt(qbIdx++, dummy.matrix);
  }
  quarryBenchMesh.count = qbIdx;
  quarryBenchMesh.instanceMatrix.needsUpdate = true;
  scene.add(quarryBenchMesh);

  // Stacked cut granite blocks & angular talus scree along quarry floor
  const quarryBlockGeo = track(createQuarryBlockClusterGeometry(751));
  const quarryBlockMesh = new THREE.InstancedMesh(
    quarryBlockGeo,
    quarryMat,
    22,
  );
  let qblIdx = 0;
  for (let i = 0; i < 160 && qblIdx < 22; i++) {
    const pt = pathData.curve.getPointAt(zoneT('quarry', 0.06 + rng() * 0.88));
    const a = rng() * Math.PI * 2;
    const r = 3.2 + rng() * 9.5;
    const bx = pt.x + Math.cos(a) * r;
    const bz = pt.z + Math.sin(a) * r;
    if (pathData.getDistanceToPath(bx, bz) < 2.8) continue;
    dummy.position.set(bx, pathData.getTerrainHeight(bx, bz) - 0.1, bz);
    dummy.scale.setScalar(0.85 + rng() * 0.65);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    quarryBlockMesh.setMatrixAt(qblIdx++, dummy.matrix);
  }
  quarryBlockMesh.count = qblIdx;
  quarryBlockMesh.instanceMatrix.needsUpdate = true;
  scene.add(quarryBlockMesh);

  // Weathered quarry derrick A-frame standing beside the flooded pit
  const derrickGeo = track(createQuarryDerrickGeometry());
  const derrickMesh = new THREE.Mesh(derrickGeo, quarryMat);
  const derrickPt = pathData.curve.getPointAt(zoneT('quarry', 0.42));
  derrickMesh.position.set(
    derrickPt.x + 4.8,
    pathData.getTerrainHeight(derrickPt.x + 4.8, derrickPt.z - 2.4) - 0.15,
    derrickPt.z - 2.4,
  );
  derrickMesh.rotation.y = 0.7;
  scene.add(derrickMesh);

  // Deep mineral-teal flooded quarry groundwater pool
  const quarryPoolGeo = track(new THREE.CircleGeometry(14.5, 32));
  quarryPoolGeo.rotateX(-Math.PI * 0.5);
  const quarryPoolMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e5c66,
      emissive: 0x0c2830,
      emissiveIntensity: 0.45,
      roughness: 0.16,
      metalness: 0.35,
    }),
  );
  const quarryPool = new THREE.Mesh(quarryPoolGeo, quarryPoolMat);
  quarryPool.position.set(
    pathData.quarryCenter.x,
    pathData.quarryCenter.y + 0.15,
    pathData.quarryCenter.z,
  );
  scene.add(quarryPool);

  // --- NEW BIOME SIGNATURE LANDMARKS (Instanced for 60 FPS!) ---
  // Shared GPU Vertex-Shader Traveling Wind Wave + Canopy Snow Deposition uniforms (0.0ms CPU cost!)
  const gpuWindUniforms = {
    uWindTime: { value: 0 },
    uWindX: { value: 0.6 },
    uWindZ: { value: 0.2 },
    uSnowAccum: { value: 0.0 },
    uLeafShed: { value: 0.0 },
    uLeafShedTint: { value: new THREE.Color(0xd8a858) },
  };
  const applyGpuWind = (
    mat: THREE.MeshStandardMaterial,
    swayScale = 0.045,
    enableSnowCap = false,
  ) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = gpuWindUniforms.uWindTime;
      shader.uniforms.uWindX = gpuWindUniforms.uWindX;
      shader.uniforms.uWindZ = gpuWindUniforms.uWindZ;
      shader.uniforms.uSnowAccum = gpuWindUniforms.uSnowAccum;
      shader.uniforms.uLeafShed = gpuWindUniforms.uLeafShed;
      shader.uniforms.uLeafShedTint = gpuWindUniforms.uLeafShedTint;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uWindTime;
           uniform float uWindX;
           uniform float uWindZ;
           uniform float uLeafShed;
           ${enableSnowCap ? 'varying float vSnowWorldY;\nvarying vec3 vSnowWorldNorm;' : ''}`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float hWeight = pow(max(0.0, position.y), 1.35) * ${swayScale.toFixed(4)};
           float wPhase = sin(position.x * 0.35 + position.z * 0.25 - uWindTime * 2.1);
           transformed.x += uWindX * hWeight * (0.6 + 0.4 * wPhase);
           transformed.z += uWindZ * hWeight * (0.6 + 0.4 * wPhase);
           ${
             enableSnowCap
               ? `if (uLeafShed > 0.001) {
                    // Subtle canopy thinning & gust quiver during rare leaf-fall episodes (reveals inner twigs)
                    float quiver = sin(uWindTime * 8.5 + position.x * 2.4 + position.z * 2.1) * uLeafShed * 0.055;
                    float thin = 1.0 - uLeafShed * 0.16;
                    transformed.x = transformed.x * thin + quiver;
                    transformed.z = transformed.z * thin - quiver * 0.8;
                    transformed.y -= uLeafShed * 0.08 * clamp(position.y * 0.12, 0.0, 1.0);
                  }
                  vec4 swPos = vec4(transformed, 1.0);
                  vec3 swNorm = objectNormal;
                  #ifdef USE_INSTANCING
                    swPos = instanceMatrix * swPos;
                    swNorm = mat3(instanceMatrix) * swNorm;
                  #endif
                  vSnowWorldY = (modelMatrix * swPos).y;
                  vSnowWorldNorm = normalize(mat3(modelMatrix) * swNorm);`
               : ''
           }`,
        );
      if (enableSnowCap) {
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
             uniform float uSnowAccum;
             uniform float uLeafShed;
             uniform vec3 uLeafShedTint;
             varying float vSnowWorldY;
             varying vec3 vSnowWorldNorm;`,
          )
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
             if (uLeafShed > 0.001) {
               diffuseColor.rgb = mix(diffuseColor.rgb, uLeafShedTint, uLeafShed * 0.34);
             }
             float alpineFrost = smoothstep(9.5, 14.8, vSnowWorldY);
             float upwardFace = smoothstep(0.32, 0.78, normalize(vSnowWorldNorm).y);
             float snowCover = upwardFace * clamp(uSnowAccum + alpineFrost, 0.0, 1.0);
             diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.91, 0.96), snowCover * 0.88);`,
          );
      }
    };
  };

  // --- RARE AERODYNAMIC FALLING LEAVES & CHERRY BLOSSOMS (Zero GPU cost when idle!) ---
  const LEAF_FALL_COUNT = 110;
  const leafQuadGeo = track(new THREE.BufferGeometry());
  leafQuadGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        0, 0, -0.14, -0.08, 0.015, 0, 0, 0, 0.14, 0, 0, -0.14, 0, 0, 0.14, 0.08,
        0.015, 0,
      ],
      3,
    ),
  );
  leafQuadGeo.computeVertexNormals();
  const leafFallMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.86,
    }),
  );
  const leafFallMesh = new THREE.InstancedMesh(
    leafQuadGeo,
    leafFallMat,
    LEAF_FALL_COUNT,
  );
  leafFallMesh.visible = false;
  leafFallMesh.frustumCulled = false;
  scene.add(leafFallMesh);

  const leafParticles = Array.from({ length: LEAF_FALL_COUNT }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vt: 0.45 + rng() * 0.35,
    amp: 0.45 + rng() * 0.55,
    freq: 1.8 + rng() * 1.9,
    phase: rng() * Math.PI * 2,
    yaw: rng() * Math.PI * 2,
    yawRate: (rng() - 0.5) * 2.4,
    scale: 0.75 + rng() * 0.65,
  }));
  let leafCooldown = 95 + rng() * 75;
  let leafAge = 999;
  let leafDuration = 22;
  let leafSpecies: 'sakura' | 'birch' | 'maple' | 'woodland' = 'birch';
  const leafDummy = new THREE.Object3D();
  const leafColTmp = new THREE.Color();
  const leafShedZones = new Set<ForestZone>([
    'bamboo',
    'willow',
    'ruins',
    'birch',
    'waterfall',
    'quarry',
    'clearing',
  ]);

  // Bamboo Hollow: Open, legible moonlit jade culms with crisp negative space & intimate paper lanterns
  const bambooGeoA = track(createBambooClusterGeometry(601));
  const bambooGeoB = track(createBambooClusterGeometry(613));
  const bambooMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.55,
      emissive: 0x091a10,
      emissiveIntensity: 0.22,
    }),
  );
  applyGpuWind(bambooMat, 0.022);
  const bambooMeshA = new THREE.InstancedMesh(bambooGeoA, bambooMat, 38);
  const bambooMeshB = new THREE.InstancedMesh(bambooGeoB, bambooMat, 38);
  bambooMeshA.castShadow = true;
  bambooMeshA.receiveShadow = true;
  bambooMeshB.castShadow = true;
  bambooMeshB.receiveShadow = true;
  let bmA = 0,
    bmB = 0;
  for (let i = 0; i < 320 && bmA + bmB < 76; i++) {
    const t = zoneT('bamboo', 0.02 + rng() * 0.96);
    const pt = pathData.curve.getPointAt(t);
    const tang = pathData.curve.getTangentAt(t).normalize();
    const rt = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
    const side = i % 2 === 0 ? -1 : 1;
    const lat = 3.2 + rng() * 11.5;
    const bx = pt.x + rt.x * side * lat + (rng() - 0.5) * 2.4;
    const bz = pt.z + rt.z * side * lat + (rng() - 0.5) * 2.4;
    if (pathData.getDistanceToPath(bx, bz) < 2.8) continue;
    dummy.position.set(bx, pathData.getTerrainHeight(bx, bz) - 0.1, bz);
    dummy.scale.set(
      0.85 + rng() * 0.35,
      0.92 + rng() * 0.52,
      0.85 + rng() * 0.35,
    );
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    if ((bmA + bmB) % 2 === 0 && bmA < 38)
      bambooMeshA.setMatrixAt(bmA++, dummy.matrix);
    else if (bmB < 38) bambooMeshB.setMatrixAt(bmB++, dummy.matrix);
  }
  bambooMeshA.count = bmA;
  bambooMeshB.count = bmB;
  bambooMeshA.instanceMatrix.needsUpdate = true;
  bambooMeshB.instanceMatrix.needsUpdate = true;
  scene.add(bambooMeshA, bambooMeshB);

  // Intimate warm amber paper-lantern orbs with localized pools (never flooding the grove yellow!)
  const bambooLanternGeo = track(new THREE.SphereGeometry(0.28, 10, 8));
  const bambooLanternMat = track(
    new THREE.MeshBasicMaterial({ color: 0xffd680 }),
  );
  for (let l = 0; l < 5; l++) {
    const t = zoneT('bamboo', 0.1 + l * 0.19);
    const lpt = pathData.curve.getPointAt(t);
    const tang = pathData.curve.getTangentAt(t).normalize();
    const rt = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
    const side = l % 2 === 0 ? 1 : -1;
    const lx = lpt.x + rt.x * side * 3.4;
    const lz = lpt.z + rt.z * side * 3.4;
    const ly = pathData.getTerrainHeight(lx, lz) + 3.0;
    const orb = new THREE.Mesh(bambooLanternGeo, bambooLanternMat);
    orb.position.set(lx, ly, lz);
    scene.add(orb);
    const lantern = new THREE.PointLight(0xffc86a, 22, 14, 1.6);
    lantern.position.set(lx, ly, lz);
    scene.add(lantern);
  }

  // Redwood Cathedral: Dense striated cinnamon/charcoal trunks lining BOTH sides of the trail + fog shafts!
  const redwoodGeo = track(createFlutedRedwoodGeometry(617));
  const redwoodMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.82,
      emissive: 0x381c10,
      emissiveIntensity: 0.52,
    }),
  );
  const redwoodMesh = new THREE.InstancedMesh(redwoodGeo, redwoodMat, 88);
  redwoodMesh.castShadow = true;
  redwoodMesh.receiveShadow = true;
  let rwIdx = 0;
  for (let i = 0; i < 360 && rwIdx < 88; i++) {
    const t = zoneT('redwood', 0.02 + rng() * 0.96);
    const pt = pathData.curve.getPointAt(t);
    const tang = pathData.curve.getTangentAt(t).normalize();
    const rt = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
    const side = i % 2 === 0 ? -1 : 1;
    const lat = 4.2 + rng() * 14.5;
    const rx = pt.x + rt.x * side * lat + (rng() - 0.5) * 3.0;
    const rz = pt.z + rt.z * side * lat + (rng() - 0.5) * 3.0;
    if (pathData.getDistanceToPath(rx, rz) < 3.8) continue;
    dummy.position.set(rx, pathData.getTerrainHeight(rx, rz) - 0.3, rz);
    dummy.scale.set(
      0.85 + rng() * 0.55,
      0.95 + rng() * 0.45,
      0.85 + rng() * 0.55,
    );
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    redwoodMesh.setMatrixAt(rwIdx++, dummy.matrix);
  }
  redwoodMesh.count = rwIdx;
  redwoodMesh.instanceMatrix.needsUpdate = true;
  scene.add(redwoodMesh);

  // Delicate narrow warm-silver canopy light shafts off-trail + soft overhead moonlit nave pools
  // (NormalBlending + low opacity avoids blue additive bloom washout while highlighting towering trunks!)
  const shaftGeo = track(new THREE.ConeGeometry(1.3, 24, 10, 1, true));
  const shaftMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xc8bfa4,
      transparent: true,
      opacity: 0.045,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.NormalBlending,
    }),
  );
  for (let s = 0; s < 6; s++) {
    const spt = pathData.curve.getPointAt(zoneT('redwood', 0.1 + s * 0.16));
    const shaft = new THREE.Mesh(shaftGeo, shaftMat);
    shaft.position.set(spt.x + (s % 2 === 0 ? 7.8 : -7.8), spt.y + 11.0, spt.z);
    shaft.rotation.set(0.18, 0, s % 2 === 0 ? -0.24 : 0.24);
    scene.add(shaft);
  }
  for (let p = 0; p < 4; p++) {
    const ppt = pathData.curve.getPointAt(zoneT('redwood', 0.15 + p * 0.23));
    const canopyPool = new THREE.PointLight(0xd6c8a8, 28, 30, 1.35);
    canopyPool.position.set(ppt.x, ppt.y + 8.5, ppt.z);
    scene.add(canopyPool);
  }

  // --- MATHEMATICALLY MODELED BOTANICAL FLOWERS (Thomas Cluster Drifts + GPU Wind Sway!) ---
  const placedFlowerAnchors: THREE.Vector3[] = [];
  const fCol = new THREE.Color();

  // Helper: Thomas Cluster Process (parent drift centers + Gaussian-radius daughter tufts)
  const sampleThomasDrifts = (
    zones: ForestZone[],
    parentCount: number,
    daughtersPerParent: number,
    maxInstances: number,
    minTrailDist: number,
    spreadRadius: number,
  ): { x: number; y: number; z: number; scale: number }[] => {
    const pts: { x: number; y: number; z: number; scale: number }[] = [];
    for (let p = 0; p < parentCount && pts.length < maxInstances; p++) {
      const zId = zones[p % zones.length];
      const basePt = pathData.curve.getPointAt(zoneT(zId, 0.05 + rng() * 0.9));
      const pa = rng() * Math.PI * 2;
      const pr = minTrailDist + 1.2 + rng() * 11.5;
      const cx = basePt.x + Math.cos(pa) * pr;
      const cz = basePt.z + Math.sin(pa) * pr;
      for (
        let d = 0;
        d < daughtersPerParent && pts.length < maxInstances;
        d++
      ) {
        // Box-Muller radial Gaussian offset for natural botanical colonies
        const u1 = Math.max(0.001, rng());
        const gaussR = Math.sqrt(-2 * Math.log(u1)) * spreadRadius * 0.45;
        const da = rng() * Math.PI * 2;
        const fx = cx + Math.cos(da) * gaussR;
        const fz = cz + Math.sin(da) * gaussR;
        if (pathData.getDistanceToPath(fx, fz) < minTrailDist) continue;
        const fy = pathData.getTerrainHeight(fx, fz);
        pts.push({
          x: fx,
          y: fy,
          z: fz,
          scale: 0.78 + rng() * 0.62,
        });
      }
    }
    return pts;
  };

  // Species 1: Vogel-Spiral Phyllotaxis Meadow Asters / Moon-Daisies
  const asterGeo = track(createWildflowerTuftGeometry(709));
  const asterMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.76,
      side: THREE.DoubleSide,
    }),
  );
  applyGpuWind(asterMat, 0.068);
  const asterPts = sampleThomasDrifts(
    ['downs', 'clearing', 'steppe', 'birch', 'pines'],
    22,
    6,
    110,
    2.3,
    2.8,
  );
  const asterMesh = new THREE.InstancedMesh(
    asterGeo,
    asterMat,
    Math.max(1, asterPts.length),
  );
  const asterTints = [0xfff8e2, 0xf6fbf8, 0xe2f4ff, 0xffeef2];
  asterPts.forEach((pt, idx) => {
    dummy.position.set(pt.x, pt.y - 0.03, pt.z);
    dummy.scale.setScalar(pt.scale);
    dummy.rotation.set(
      (rng() - 0.5) * 0.14,
      rng() * Math.PI * 2,
      (rng() - 0.5) * 0.14,
    );
    dummy.updateMatrix();
    asterMesh.setMatrixAt(idx, dummy.matrix);
    fCol.setHex(asterTints[idx % asterTints.length]);
    asterMesh.setColorAt(idx, fCol);
    if (idx % 6 === 0) {
      placedFlowerAnchors.push(new THREE.Vector3(pt.x, pt.y + 0.65, pt.z));
    }
  });
  asterMesh.count = asterPts.length;
  asterMesh.instanceMatrix.needsUpdate = true;
  if (asterMesh.instanceColor) asterMesh.instanceColor.needsUpdate = true;
  scene.add(asterMesh);

  // Species 2: Fibonacci-Whorled Lavender & Heather Spikes
  const lavenderGeo = track(createLavenderSpikeGeometry(713));
  const lavenderMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.8,
      side: THREE.DoubleSide,
    }),
  );
  applyGpuWind(lavenderMat, 0.062);
  const lavenderPts = sampleThomasDrifts(
    ['moor', 'moor', 'downs', 'clearing'],
    20,
    6,
    96,
    2.2,
    2.6,
  );
  const lavenderMesh = new THREE.InstancedMesh(
    lavenderGeo,
    lavenderMat,
    Math.max(1, lavenderPts.length),
  );
  const lavTints = [0xf6ecff, 0xe8e2ff, 0xffecfa, 0xe2ecff];
  lavenderPts.forEach((pt, idx) => {
    dummy.position.set(pt.x, pt.y - 0.03, pt.z);
    dummy.scale.setScalar(pt.scale * 1.05);
    dummy.rotation.set(
      (rng() - 0.5) * 0.12,
      rng() * Math.PI * 2,
      (rng() - 0.5) * 0.12,
    );
    dummy.updateMatrix();
    lavenderMesh.setMatrixAt(idx, dummy.matrix);
    fCol.setHex(lavTints[idx % lavTints.length]);
    lavenderMesh.setColorAt(idx, fCol);
    if (idx % 8 === 0) {
      placedFlowerAnchors.push(new THREE.Vector3(pt.x, pt.y + 0.72, pt.z));
    }
  });
  lavenderMesh.count = lavenderPts.length;
  lavenderMesh.instanceMatrix.needsUpdate = true;
  if (lavenderMesh.instanceColor) lavenderMesh.instanceColor.needsUpdate = true;
  scene.add(lavenderMesh);

  // Species 3: Gielis Superformula Cupped Moon-Lilies / Campanulas
  const moonLilyGeo = track(createSuperformulaLilyGeometry(719));
  const moonLilyMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      emissive: 0x1a2024,
      emissiveIntensity: 0.28,
      side: THREE.DoubleSide,
    }),
  );
  applyGpuWind(moonLilyMat, 0.055);
  const lilyPts = sampleThomasDrifts(
    ['willow', 'bamboo', 'ruins', 'redwood', 'jungleriver', 'quarry'],
    18,
    5,
    72,
    2.4,
    2.5,
  );
  const moonLilyMesh = new THREE.InstancedMesh(
    moonLilyGeo,
    moonLilyMat,
    Math.max(1, lilyPts.length),
  );
  const lilyTints = [0xfff8f2, 0xebf6ff, 0xffeef4, 0xf4fff6];
  lilyPts.forEach((pt, idx) => {
    dummy.position.set(pt.x, pt.y - 0.03, pt.z);
    dummy.scale.setScalar(pt.scale * 1.1);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    moonLilyMesh.setMatrixAt(idx, dummy.matrix);
    fCol.setHex(lilyTints[idx % lilyTints.length]);
    moonLilyMesh.setColorAt(idx, fCol);
    if (idx % 6 === 0) {
      placedFlowerAnchors.push(new THREE.Vector3(pt.x, pt.y + 0.68, pt.z));
    }
  });
  moonLilyMesh.count = lilyPts.length;
  moonLilyMesh.instanceMatrix.needsUpdate = true;
  if (moonLilyMesh.instanceColor) moonLilyMesh.instanceColor.needsUpdate = true;
  scene.add(moonLilyMesh);

  // Species 4: Multi-Tier Fibonacci Floating Water-Lilies / Lotuses
  const lotusGeo = track(createLotusBloomGeometry(723));
  const lotusMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.68,
      emissive: 0x18141c,
      emissiveIntensity: 0.22,
      side: THREE.DoubleSide,
    }),
  );
  const lotusMesh = new THREE.InstancedMesh(lotusGeo, lotusMat, 38);
  let ltIdx = 0;
  const lotusZones: ForestZone[] = ['bayou', 'willow', 'jungleriver', 'lagoon'];
  for (let i = 0; i < 120 && ltIdx < 38; i++) {
    const lzId = lotusZones[i % lotusZones.length];
    const basePt = pathData.curve.getPointAt(zoneT(lzId, 0.08 + rng() * 0.84));
    const a = rng() * Math.PI * 2;
    const r = 3.2 + rng() * 10.5;
    const lx = basePt.x + Math.cos(a) * r;
    const lz = basePt.z + Math.sin(a) * r;
    if (pathData.getDistanceToPath(lx, lz) < 2.8) continue;
    const ly =
      lzId === 'bayou'
        ? pathData.bayouCenter.y + 0.04
        : pathData.getTerrainHeight(lx, lz) + 0.05;
    dummy.position.set(lx, ly, lz);
    dummy.scale.setScalar(0.85 + rng() * 0.55);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    lotusMesh.setMatrixAt(ltIdx++, dummy.matrix);
  }
  lotusMesh.count = ltIdx;
  lotusMesh.instanceMatrix.needsUpdate = true;
  scene.add(lotusMesh);

  const agaveGeo = track(createDesertAgaveGeometry(727));
  const agaveMat = track(
    new THREE.MeshStandardMaterial({ color: 0x5f7a64, roughness: 0.86 }),
  );
  const agaveMesh = new THREE.InstancedMesh(agaveGeo, agaveMat, 60);
  let agIdx = 0;
  for (let i = 0; i < 240 && agIdx < 60; i++) {
    const zTarget: ForestZone = i % 2 === 0 ? 'canyon' : 'dunes';
    const pt = pathData.curve.getPointAt(zoneT(zTarget, 0.05 + rng() * 0.9));
    const a = rng() * Math.PI * 2;
    const r = 3.2 + rng() * 14;
    const ax = pt.x + Math.cos(a) * r;
    const az = pt.z + Math.sin(a) * r;
    if (pathData.getDistanceToPath(ax, az) < 2.8) continue;
    dummy.position.set(ax, pathData.getTerrainHeight(ax, az) - 0.05, az);
    dummy.scale.setScalar(0.75 + rng() * 0.85);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    agaveMesh.setMatrixAt(agIdx++, dummy.matrix);
  }
  agaveMesh.count = agIdx;
  agaveMesh.instanceMatrix.needsUpdate = true;
  scene.add(agaveMesh);

  // 5 Diverse Bioluminescent Coral Reef Morphologies (Coral Lagoon)
  const coralMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      emissive: 0x16242a,
      emissiveIntensity: 0.42,
      roughness: 0.68,
      side: THREE.DoubleSide,
    }),
  );
  const seaFanMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      emissive: 0x241428,
      emissiveIntensity: 0.46,
      roughness: 0.7,
      side: THREE.DoubleSide,
    }),
  );
  applyGpuWind(seaFanMat, 0.032, false);

  const spawnCoralSpecies = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    count: number,
    minR: number,
    maxR: number,
    scaleMin: number,
    scaleMax: number,
    yOff = -0.82,
  ) => {
    track(geo);
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const r = minR + rng() * (maxR - minR);
      const cx = pathData.lagoonCenter.x + Math.cos(a) * r;
      const cz = pathData.lagoonCenter.z + Math.sin(a) * r;
      dummy.position.set(cx, pathData.lagoonCenter.y + yOff, cz);
      dummy.scale.setScalar(scaleMin + rng() * (scaleMax - scaleMin));
      dummy.rotation.set(
        (rng() - 0.5) * 0.14,
        rng() * Math.PI * 2,
        (rng() - 0.5) * 0.14,
      );
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
  };

  spawnCoralSpecies(
    createStaghornCoralGeometry(743),
    coralMat,
    26,
    4.5,
    22,
    0.85,
    1.75,
  );
  spawnCoralSpecies(
    createBrainCoralGeometry(751),
    coralMat,
    18,
    4.2,
    20,
    0.75,
    1.55,
    -0.75,
  );
  spawnCoralSpecies(
    createTableCoralGeometry(757),
    coralMat,
    16,
    5.2,
    22,
    0.85,
    1.65,
    -0.8,
  );
  spawnCoralSpecies(
    createTubeCoralGeometry(769),
    coralMat,
    18,
    4.8,
    21,
    0.8,
    1.55,
    -0.85,
  );
  spawnCoralSpecies(
    createSeaFanCoralGeometry(773),
    seaFanMat,
    22,
    4.5,
    21,
    0.85,
    1.65,
    -0.78,
  );

  // Cloud-Sea Overlook ridged-multifractal snow-capped alpine spire islands!
  const peakIslandGeoA = track(createAlpineSpireIslandGeometry(761));
  const peakIslandGeoB = track(createAlpineSpireIslandGeometry(773));
  const peakIslandMat = track(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }),
  );
  for (let p = 0; p < 7; p++) {
    const a = (p / 7) * Math.PI * 2 + 0.4;
    const r = 24 + (p % 3) * 14;
    const isl = new THREE.Mesh(
      p % 2 === 0 ? peakIslandGeoA : peakIslandGeoB,
      peakIslandMat,
    );
    isl.position.set(
      pathData.cloudSeaCenter.x + Math.cos(a) * r,
      pathData.cloudSeaCenter.y + 4.5 + (p % 3) * 3.0,
      pathData.cloudSeaCenter.z + Math.sin(a) * r,
    );
    isl.scale.set(
      0.8 + (p % 2) * 0.5,
      0.9 + (p % 3) * 0.35,
      0.8 + (p % 2) * 0.4,
    );
    isl.rotation.y = p * 1.1;
    scene.add(isl);
  }

  // Biome Micro-Details: Echoing Cavern glowing mineral pool + Geothermal Springs 3D travertine rim + Cove driftwood
  const cavPoolGeo = track(new THREE.CircleGeometry(7.2, 24));
  cavPoolGeo.rotateX(-Math.PI / 2);
  const cavPoolMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38d8f0,
      emissive: 0x165c78,
      emissiveIntensity: 0.95,
      roughness: 0.14,
      metalness: 0.35,
    }),
  );
  const cavPool = new THREE.Mesh(cavPoolGeo, cavPoolMat);
  cavPool.position.set(
    pathData.cavernCenter.x,
    pathData.cavernCenter.y + 0.08,
    pathData.cavernCenter.z,
  );
  scene.add(cavPool);

  const travRimGeo = track(new THREE.TorusGeometry(13.8, 0.55, 7, 28));
  travRimGeo.rotateX(Math.PI * 0.5);
  const travRimMat = track(
    new THREE.MeshStandardMaterial({ color: 0xbcb29a, roughness: 0.88 }),
  );
  const travRim = new THREE.Mesh(travRimGeo, travRimMat);
  travRim.position.set(
    pathData.springsCenter.x,
    pathData.springsCenter.y + 0.12,
    pathData.springsCenter.z,
  );
  scene.add(travRim);

  // Framing Stratified Wet Gorge Cliffs at Misty Waterfall Gorge
  for (let w = 0; w < 6; w++) {
    const side = w % 2 === 0 ? -1 : 1;
    const cl = new THREE.Mesh(canyonWallGeo, canyonWallMat);
    cl.position.set(
      pathData.waterfallCenter.x + side * (7.5 + (w % 3) * 3.5),
      pathData.waterfallCenter.y - 1.5,
      pathData.waterfallCenter.z + (w - 3) * 4.5,
    );
    cl.scale.set(1.3, 1.85, 1.3);
    scene.add(cl);
  }

  // Weeping Willow Marsh parabolic curtain trees (tapered ribbons with GPU wind sway & vertex gradient)
  const willowArch = createWeepingWillowGeometry(631);
  track(willowArch.wood);
  track(willowArch.foliage);
  const willowFolMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.86,
      side: THREE.DoubleSide,
    }),
  );
  applyGpuWind(willowFolMat, 0.022, false);
  const willowWoodMesh = new THREE.InstancedMesh(
    willowArch.wood,
    track(new THREE.MeshStandardMaterial({ color: 0x5c4a3c, roughness: 0.9 })),
    24,
  );
  const willowFolMesh = new THREE.InstancedMesh(
    willowArch.foliage,
    willowFolMat,
    24,
  );
  let wlIdx = 0;
  for (let i = 0; i < 200 && wlIdx < 24; i++) {
    const pt = pathData.curve.getPointAt(zoneT('willow', 0.05 + rng() * 0.9));
    const a = rng() * Math.PI * 2;
    const r = 4.8 + rng() * 15;
    const wx = pt.x + Math.cos(a) * r;
    const wz = pt.z + Math.sin(a) * r;
    if (pathData.getDistanceToPath(wx, wz) < 4.2) continue;
    dummy.position.set(wx, pathData.getTerrainHeight(wx, wz) - 0.1, wz);
    dummy.scale.setScalar(0.85 + rng() * 0.5);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    willowWoodMesh.setMatrixAt(wlIdx, dummy.matrix);
    willowFolMesh.setMatrixAt(wlIdx, dummy.matrix);
    wlIdx++;
  }
  willowWoodMesh.count = wlIdx;
  willowFolMesh.count = wlIdx;
  willowWoodMesh.instanceMatrix.needsUpdate = true;
  willowFolMesh.instanceMatrix.needsUpdate = true;
  scene.add(willowWoodMesh, willowFolMesh);

  // Mushroom Grotto: 2 Gray-Scott reaction-diffusion spotted giant fungi archetypes!
  const giantFungiGeoA = track(createGiantFungiGeometry(647));
  const giantFungiGeoB = track(createGiantFungiGeometry(652));
  const giantFungiMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      emissive: 0x1e6070,
      emissiveIntensity: 0.65,
      roughness: 0.52,
    }),
  );
  const giantFungiMeshA = new THREE.InstancedMesh(
    giantFungiGeoA,
    giantFungiMat,
    18,
  );
  const giantFungiMeshB = new THREE.InstancedMesh(
    giantFungiGeoB,
    giantFungiMat,
    18,
  );
  let fgA = 0,
    fgB = 0;
  for (let i = 0; i < 240 && fgA + fgB < 36; i++) {
    const pt = pathData.curve.getPointAt(zoneT('fungi', 0.05 + rng() * 0.9));
    const a = rng() * Math.PI * 2;
    const r = 3.5 + rng() * 14;
    const fx = pt.x + Math.cos(a) * r;
    const fz = pt.z + Math.sin(a) * r;
    if (pathData.getDistanceToPath(fx, fz) < 3.0) continue;
    dummy.position.set(fx, pathData.getTerrainHeight(fx, fz) - 0.1, fz);
    dummy.scale.setScalar(0.65 + rng() * 1.1);
    dummy.rotation.set(
      (rng() - 0.5) * 0.15,
      rng() * Math.PI * 2,
      (rng() - 0.5) * 0.15,
    );
    dummy.updateMatrix();
    if ((fgA + fgB) % 2 === 0 && fgA < 18)
      giantFungiMeshA.setMatrixAt(fgA++, dummy.matrix);
    else if (fgB < 18) giantFungiMeshB.setMatrixAt(fgB++, dummy.matrix);
  }
  giantFungiMeshA.count = fgA;
  giantFungiMeshB.count = fgB;
  giantFungiMeshA.instanceMatrix.needsUpdate = true;
  giantFungiMeshB.instanceMatrix.needsUpdate = true;
  scene.add(giantFungiMeshA, giantFungiMeshB);
  const fungiLight = new THREE.PointLight(0x52f0d4, 24, 30, 1.4);
  const fungiMid = pathData.curve.getPointAt(ZONE_BY_ID['fungi'].progressMid);
  fungiLight.position.set(fungiMid.x, fungiMid.y + 3.5, fungiMid.z);
  scene.add(fungiLight);

  // Sunken Ruins: 5 Varied Mossy Archaeological Structures (Arches, Broken Columns, Obelisks, Walls, Altar)
  const ruinsMat = track(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
  );
  const ruinsArchGeoA = track(createRuinsArchGeometry(661));
  const ruinsArchGeoB = track(createRuinsArchGeometry(663));
  const ruinsArchMeshA = new THREE.InstancedMesh(ruinsArchGeoA, ruinsMat, 6);
  const ruinsArchMeshB = new THREE.InstancedMesh(ruinsArchGeoB, ruinsMat, 5);
  let rnA = 0;
  let rnB = 0;
  for (let i = 0; i < 11; i++) {
    const t = zoneT('ruins', 0.08 + i * 0.078);
    const pt = pathData.curve.getPointAt(t);
    const tang = pathData.curve.getTangentAt(t).normalize();
    const rt = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
    const side = i % 3 === 0 ? 0 : i % 2 === 0 ? -1 : 1;
    const rx = pt.x + rt.x * side * 5.4;
    const rz = pt.z + rt.z * side * 5.4;
    dummy.position.set(rx, pathData.getTerrainHeight(rx, rz) - 0.3, rz);
    dummy.scale.setScalar(0.85 + rng() * 0.42);
    dummy.rotation.set(
      0,
      Math.atan2(tang.x, tang.z) + (side === 0 ? 0 : Math.PI * 0.5),
      0,
    );
    dummy.updateMatrix();
    if (i % 2 === 0 && rnA < 6) {
      ruinsArchMeshA.setMatrixAt(rnA++, dummy.matrix);
    } else if (rnB < 5) {
      ruinsArchMeshB.setMatrixAt(rnB++, dummy.matrix);
    }
  }
  ruinsArchMeshA.count = rnA;
  ruinsArchMeshB.count = rnB;
  ruinsArchMeshA.instanceMatrix.needsUpdate = true;
  ruinsArchMeshB.instanceMatrix.needsUpdate = true;
  scene.add(ruinsArchMeshA, ruinsArchMeshB);

  const spawnRuinsSet = (
    geo: THREE.BufferGeometry,
    count: number,
    minR: number,
    maxR: number,
    scaleMin: number,
    scaleMax: number,
  ) => {
    track(geo);
    const mesh = new THREE.InstancedMesh(geo, ruinsMat, count);
    let idx = 0;
    for (let tries = 0; tries < count * 12 && idx < count; tries++) {
      const pt = pathData.curve.getPointAt(zoneT('ruins', 0.05 + rng() * 0.9));
      const a = rng() * Math.PI * 2;
      const r = minR + rng() * (maxR - minR);
      const rx = pt.x + Math.cos(a) * r;
      const rz = pt.z + Math.sin(a) * r;
      if (pathData.getDistanceToPath(rx, rz) < minR - 0.4) continue;
      dummy.position.set(rx, pathData.getTerrainHeight(rx, rz) - 0.25, rz);
      dummy.scale.setScalar(scaleMin + rng() * (scaleMax - scaleMin));
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx++, dummy.matrix);
    }
    mesh.count = idx;
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
  };

  spawnRuinsSet(createBrokenColumnGeometry(667), 14, 4.5, 18, 0.85, 1.3);
  spawnRuinsSet(createRuinsObeliskGeometry(673), 8, 5.5, 19, 0.85, 1.25);
  spawnRuinsSet(createRuinsWallGeometry(683), 10, 5.8, 19, 0.85, 1.25);

  // Focal Stepped Circular Sanctuary Altar in the heart of Sunken Ruins
  const ruinsAltarPt = pathData.curve.getPointAt(zoneT('ruins', 0.5));
  const ruinsAltarTang = pathData.curve
    .getTangentAt(zoneT('ruins', 0.5))
    .normalize();
  const altarX = ruinsAltarPt.x - ruinsAltarTang.z * 7.8;
  const altarZ = ruinsAltarPt.z + ruinsAltarTang.x * 7.8;
  const ruinsAltarMesh = new THREE.Mesh(
    track(createRuinsAltarGeometry(691)),
    ruinsMat,
  );
  ruinsAltarMesh.position.set(
    altarX,
    pathData.getTerrainHeight(altarX, altarZ) - 0.2,
    altarZ,
  );
  scene.add(ruinsAltarMesh);

  // Spray-Swept Headlands: 3 solid, high-contrast coastal rock formations (Sea Stacks, Sea Arches, Tilted Crags)
  const seaStackMat = track(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 }),
  );
  const seaStackGeoA = track(createSeaStackGeometry(677));
  const seaStackGeoB = track(createSeaStackGeometry(681));
  const seaArchGeo = track(createSeaArchGeometry(689));
  const headlandCragGeo = track(createHeadlandCragGeometry(697));

  const seaStackMeshA = new THREE.InstancedMesh(seaStackGeoA, seaStackMat, 7);
  const seaStackMeshB = new THREE.InstancedMesh(seaStackGeoB, seaStackMat, 6);
  const seaArchMesh = new THREE.InstancedMesh(seaArchGeo, seaStackMat, 4);
  const headlandCragMesh = new THREE.InstancedMesh(
    headlandCragGeo,
    seaStackMat,
    12,
  );

  for (let i = 0; i < 7; i++) {
    const a = rng() * Math.PI * 2;
    const r = 7 + rng() * 18;
    const sx = pathData.seaStacksCenter.x + Math.cos(a) * r;
    const sz = pathData.seaStacksCenter.z + Math.sin(a) * r;
    dummy.position.set(sx, pathData.seaStacksCenter.y - 2.2, sz);
    dummy.scale.set(0.75 + rng() * 0.8, 0.75 + rng() * 1.0, 0.75 + rng() * 0.8);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    seaStackMeshA.setMatrixAt(i, dummy.matrix);
  }
  for (let i = 0; i < 6; i++) {
    const a = rng() * Math.PI * 2;
    const r = 8 + rng() * 19;
    const sx = pathData.seaStacksCenter.x + Math.cos(a) * r;
    const sz = pathData.seaStacksCenter.z + Math.sin(a) * r;
    dummy.position.set(sx, pathData.seaStacksCenter.y - 2.2, sz);
    dummy.scale.set(
      0.7 + rng() * 0.85,
      0.65 + rng() * 0.95,
      0.7 + rng() * 0.85,
    );
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    seaStackMeshB.setMatrixAt(i, dummy.matrix);
  }
  for (let i = 0; i < 4; i++) {
    const pt = pathData.curve.getPointAt(zoneT('seastacks', 0.16 + i * 0.22));
    const tang = pathData.curve
      .getTangentAt(zoneT('seastacks', 0.16 + i * 0.22))
      .normalize();
    const side = i % 2 === 0 ? -1 : 1;
    const sx = pt.x - tang.z * side * (9.5 + rng() * 5.5);
    const sz = pt.z + tang.x * side * (9.5 + rng() * 5.5);
    dummy.position.set(sx, pathData.getTerrainHeight(sx, sz) - 1.2, sz);
    dummy.scale.setScalar(0.85 + rng() * 0.45);
    dummy.rotation.set(0, rng() * Math.PI, 0);
    dummy.updateMatrix();
    seaArchMesh.setMatrixAt(i, dummy.matrix);
  }
  for (let i = 0; i < 12; i++) {
    const pt = pathData.curve.getPointAt(
      zoneT('seastacks', 0.05 + rng() * 0.9),
    );
    const a = rng() * Math.PI * 2;
    const r = 5.5 + rng() * 17;
    const sx = pt.x + Math.cos(a) * r;
    const sz = pt.z + Math.sin(a) * r;
    dummy.position.set(sx, pathData.getTerrainHeight(sx, sz) - 0.8, sz);
    dummy.scale.setScalar(0.75 + rng() * 0.75);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    headlandCragMesh.setMatrixAt(i, dummy.matrix);
  }
  seaStackMeshA.instanceMatrix.needsUpdate = true;
  seaStackMeshB.instanceMatrix.needsUpdate = true;
  seaArchMesh.instanceMatrix.needsUpdate = true;
  headlandCragMesh.instanceMatrix.needsUpdate = true;
  scene.add(seaStackMeshA, seaStackMeshB, seaArchMesh, headlandCragMesh);

  // --- LONELY HORIZON CAMPFIRE BEACON (Whispering Steppe, Zone 8) ---
  const beaconPos = pathData.steppeCenter
    .clone()
    .add(new THREE.Vector3(-12, 0, -9));
  beaconPos.y = pathData.getTerrainHeight(beaconPos.x, beaconPos.z);
  const beaconFlame = track(createVolcanicFlamePlumes([beaconPos], 0.62));
  scene.add(beaconFlame.group);
  const beaconLight = new THREE.PointLight(0xff9c38, 22, 28, 1.4);
  beaconLight.position.copy(beaconPos).add(new THREE.Vector3(0, 1.4, 0));
  scene.add(beaconLight);

  // --- STANDING STONES & MORPHING RELIC (Zone 1) ---
  const clearingCenter = pathData.clearingCenter;
  const stoneGeo = track(createFractalStandingStoneGeometry(5.2, 77));
  const stoneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xaab8b2,
      roughness: 0.86,
      flatShading: false,
    }),
  );
  const standingStones: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2 + 0.2;
    const radius = 6.2 + (rng() - 0.5) * 1.1;
    const sx = clearingCenter.x + Math.cos(angle) * radius;
    const sz = clearingCenter.z + Math.sin(angle) * radius;
    const sy = pathData.getTerrainHeight(sx, sz);
    const stone = new THREE.Mesh(stoneGeo, stoneMat);
    const scaleY = 0.78 + rng() * 0.65;
    stone.scale.set(0.8 + rng() * 0.4, scaleY, 0.7 + rng() * 0.4);
    stone.position.set(sx, sy + 2.0 * scaleY, sz);
    stone.rotation.set(
      (rng() - 0.5) * 0.24,
      angle + rng() * 0.5,
      (rng() - 0.5) * 0.2,
    );
    stone.castShadow = true;
    stone.receiveShadow = true;
    scene.add(stone);
    standingStones.push(stone);
  }

  const relicGroup = new THREE.Group();
  relicGroup.position.set(
    clearingCenter.x,
    clearingCenter.y + 4.4,
    clearingCenter.z,
  );
  scene.add(relicGroup);

  const relicMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdff5ee,
      emissive: 0x4ad6c0,
      emissiveIntensity: 0.85,
      roughness: 0.22,
      metalness: 0.5,
    }),
  );
  const relicForm0 = new THREE.Mesh(
    track(createFractalBoulderGeometry(1.4, 91).scale(0.65, 1.85, 0.65)),
    relicMat,
  );
  const relicForm1 = new THREE.Group();
  const ring1 = new THREE.Mesh(
    track(new THREE.TorusGeometry(1.8, 0.16, 8, 24)),
    relicMat,
  );
  const ring2 = new THREE.Mesh(
    track(new THREE.TorusGeometry(1.15, 0.13, 8, 20)),
    relicMat,
  );
  ring2.rotation.x = Math.PI * 0.42;
  relicForm1.add(ring1, ring2);
  relicForm1.visible = false;
  const relicForms: THREE.Object3D[] = [relicForm0, relicForm1];
  relicGroup.add(relicForm0, relicForm1);
  let activeRelicForm = 0;

  const monolithGlow = new THREE.PointLight(0x7ef2dc, 20, 30, 1.4);
  monolithGlow.position.copy(relicGroup.position);
  scene.add(monolithGlow);

  // --- FRACTAL TREES & BIOME-SPECIFIC LANDMARKS ---
  const barkMat = track(
    new THREE.MeshStandardMaterial({ color: 0x9c7b60, roughness: 0.88 }),
  );
  const vcBarkMat = track(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }),
  );
  // Solid geometric 3D branch fans (no alphaTest perforations -> clean half-res depth silhouettes!)
  const foliageMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x52946e,
      roughness: 0.85,
      side: THREE.DoubleSide,
    }),
  );
  applyGpuWind(foliageMat, 0.018, true);
  const vcFoliageMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.84,
      side: THREE.DoubleSide,
    }),
  );
  applyGpuWind(vcFoliageMat, 0.018, true);
  const spanishMossMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7c9e82,
      roughness: 0.95,
      side: THREE.DoubleSide,
    }),
  );
  applyGpuWind(spanishMossMat, 0.024, false);

  const canopyArch = createFractalCanopyTree(101);
  const birchArch = createSilverBirchTree(211);
  const pineArch = createFractalPineTree(307);
  const cypressArch = createCypressTreeWithMoss(311);
  track(canopyArch.wood);
  track(canopyArch.foliage);
  track(birchArch.wood);
  track(birchArch.foliage);
  track(pineArch.wood);
  track(pineArch.foliage);
  track(cypressArch.wood);
  track(cypressArch.foliage);
  track(cypressArch.moss);

  const treeTint = new THREE.Color();

  interface TreeRec {
    position: THREE.Vector3;
    scale: number;
    rotY: number;
    leanX: number;
    leanZ: number;
    phase: number;
    zIdx: number;
  }

  const pineRecs: TreeRec[] = [];
  const canopyRecs: TreeRec[] = [];
  const birchRecs: TreeRec[] = [];
  const cypressRecs: TreeRec[] = [];

  // PATH-RELATIVE TREE SPAWNING: guarantees lush, dense forests along the entire r=274m grand loop!
  const woodedZones: ForestZone[] = [
    'pines',
    'clearing',
    'downs',
    'peaks',
    'bayou',
    'birch',
    'watchers',
    'springs',
    'jungleriver',
  ];
  for (const wZone of woodedZones) {
    const targetCount =
      wZone === 'downs' || wZone === 'springs'
        ? 14
        : wZone === 'jungleriver' ||
            wZone === 'pines' ||
            wZone === 'birch' ||
            wZone === 'watchers'
          ? 72
          : 54;
    let placed = 0;
    for (
      let attempts = 0;
      attempts < targetCount * 4 && placed < targetCount;
      attempts++
    ) {
      const t = zoneT(wZone, 0.02 + rng() * 0.96);
      const pt = pathData.curve.getPointAt(t);
      const tang = pathData.curve.getTangentAt(t).normalize();
      const rt = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
      const side = attempts % 2 === 0 ? -1 : 1;
      const lat = 4.4 + rng() * 20.0;
      const x = pt.x + rt.x * side * lat + (rng() - 0.5) * 3.0;
      const z = pt.z + rt.z * side * lat + (rng() - 0.5) * 3.0;
      if (pathData.getDistanceToPath(x, z) < 4.2) continue;
      if (Math.hypot(x - clearingCenter.x, z - clearingCenter.z) < 12) continue;

      const zIdx = ZONE_BY_ID[wZone].index;
      const y = pathData.getTerrainHeight(x, z);
      const rec: TreeRec = {
        position: new THREE.Vector3(x, y, z),
        scale:
          (wZone === 'watchers' || wZone === 'jungleriver' ? 1.05 : 0.78) +
          rng() * 0.85,
        rotY: rng() * Math.PI * 2,
        leanX: (rng() - 0.5) * 0.08,
        leanZ: (rng() - 0.5) * 0.08,
        phase: rng() * Math.PI * 2,
        zIdx,
      };
      if (wZone === 'bayou' || wZone === 'jungleriver') {
        cypressRecs.push(rec);
      } else if (wZone === 'peaks') {
        pineRecs.push(rec);
      } else if (wZone === 'clearing' || wZone === 'birch') {
        birchRecs.push(rec);
      } else if (wZone === 'pines') {
        if (rng() < 0.7) pineRecs.push(rec);
        else canopyRecs.push(rec);
      } else {
        canopyRecs.push(rec);
      }
      placed++;
    }
  }

  const swayingGroups: {
    foliageMesh: THREE.InstancedMesh;
    records: TreeRec[];
  }[] = [];

  const mountTreeBucket = (
    recs: TreeRec[],
    woodGeo: THREE.BufferGeometry,
    folGeo: THREE.BufferGeometry,
    woodMat: THREE.Material,
    mossGeo?: THREE.BufferGeometry,
  ) => {
    if (recs.length === 0) return;
    const wMesh = new THREE.InstancedMesh(woodGeo, woodMat, recs.length);
    const fMesh = new THREE.InstancedMesh(folGeo, foliageMat, recs.length);
    const mMesh = mossGeo
      ? new THREE.InstancedMesh(mossGeo, spanishMossMat, recs.length)
      : null;
    wMesh.castShadow = true;
    fMesh.castShadow = true;

    for (let i = 0; i < recs.length; i++) {
      const r = recs[i];
      dummy.position.copy(r.position);
      dummy.scale.setScalar(r.scale);
      dummy.rotation.set(r.leanX, r.rotY, r.leanZ);
      dummy.updateMatrix();
      wMesh.setMatrixAt(i, dummy.matrix);
      fMesh.setMatrixAt(i, dummy.matrix);
      if (mMesh) mMesh.setMatrixAt(i, dummy.matrix);

      const rId = ZONE_LIST[r.zIdx]?.id;
      if (rId === 'peaks') {
        treeTint.setHSL(0.54 + (rng() - 0.5) * 0.04, 0.25, 0.7 + rng() * 0.16);
      } else if (rId === 'birch') {
        // Golden-amber autumn birch crowns!
        treeTint.setHSL(0.11 + (rng() - 0.5) * 0.04, 0.72, 0.52 + rng() * 0.14);
      } else if (rId === 'bayou') {
        treeTint.setHSL(0.32 + (rng() - 0.5) * 0.06, 0.34, 0.34 + rng() * 0.14);
      } else if (rId === 'watchers' && rng() < 0.42) {
        treeTint.setHSL(0.08 + (rng() - 0.5) * 0.04, 0.45, 0.34 + rng() * 0.12);
      } else {
        treeTint.setHSL(0.39 + (rng() - 0.5) * 0.06, 0.4, 0.38 + rng() * 0.14);
      }
      fMesh.setColorAt(i, treeTint);
    }
    wMesh.instanceMatrix.needsUpdate = true;
    fMesh.instanceMatrix.needsUpdate = true;
    if (fMesh.instanceColor) fMesh.instanceColor.needsUpdate = true;
    if (mMesh) {
      mMesh.instanceMatrix.needsUpdate = true;
      scene.add(mMesh);
    }
    scene.add(wMesh, fMesh);
    swayingGroups.push({ foliageMesh: fMesh, records: recs });
  };

  mountTreeBucket(pineRecs, pineArch.wood, pineArch.foliage, barkMat);
  mountTreeBucket(canopyRecs, canopyArch.wood, canopyArch.foliage, barkMat);
  mountTreeBucket(birchRecs, birchArch.wood, birchArch.foliage, vcBarkMat);
  mountTreeBucket(
    cypressRecs,
    cypressArch.wood,
    cypressArch.foliage,
    barkMat,
    cypressArch.moss,
  );

  // --- 10 NEW BIOME-NATIVE BOTANICAL TREE SPECIES (Lean InstancedMeshes on shared GPU shaders) ---
  const spawnNativeSpecies = (opts: {
    arch: { wood: THREE.BufferGeometry; foliage: THREE.BufferGeometry };
    woodMat: THREE.Material;
    folMat: THREE.Material;
    zones: { zone: ForestZone; count: number; minR?: number; maxR?: number }[];
    scaleMin: number;
    scaleMax: number;
    yOffset?: number;
    tintHsl?: [number, number, number];
  }) => {
    track(opts.arch.wood);
    track(opts.arch.foliage);
    const totalCap = opts.zones.reduce((acc, z) => acc + z.count, 0);
    if (totalCap === 0) return;
    const wMesh = new THREE.InstancedMesh(
      opts.arch.wood,
      opts.woodMat,
      totalCap,
    );
    const fMesh = new THREE.InstancedMesh(
      opts.arch.foliage,
      opts.folMat,
      totalCap,
    );
    let idx = 0;
    const tmpCol = new THREE.Color();
    for (const cfg of opts.zones) {
      let placed = 0;
      const minR = cfg.minR ?? 4.6;
      const maxR = cfg.maxR ?? 20.0;
      for (
        let tries = 0;
        tries < cfg.count * 12 && placed < cfg.count;
        tries++
      ) {
        const pt = pathData.curve.getPointAt(
          zoneT(cfg.zone, 0.04 + rng() * 0.92),
        );
        const ang = rng() * Math.PI * 2;
        const rad = minR + rng() * (maxR - minR);
        const tx = pt.x + Math.cos(ang) * rad;
        const tz = pt.z + Math.sin(ang) * rad;
        if (pathData.getDistanceToPath(tx, tz) < minR - 0.5) continue;
        const ty = pathData.getTerrainHeight(tx, tz) + (opts.yOffset ?? -0.1);
        const sc = opts.scaleMin + rng() * (opts.scaleMax - opts.scaleMin);
        dummy.position.set(tx, ty, tz);
        dummy.scale.set(
          sc * (0.9 + rng() * 0.2),
          sc * (0.88 + rng() * 0.24),
          sc * (0.9 + rng() * 0.2),
        );
        dummy.rotation.set(
          (rng() - 0.5) * 0.08,
          rng() * Math.PI * 2,
          (rng() - 0.5) * 0.08,
        );
        dummy.updateMatrix();
        wMesh.setMatrixAt(idx, dummy.matrix);
        fMesh.setMatrixAt(idx, dummy.matrix);
        if (opts.tintHsl) {
          tmpCol.setHSL(
            opts.tintHsl[0] + (rng() - 0.5) * 0.04,
            opts.tintHsl[1],
            opts.tintHsl[2] + (rng() - 0.5) * 0.1,
          );
          fMesh.setColorAt(idx, tmpCol);
        }
        idx++;
        placed++;
      }
    }
    wMesh.count = idx;
    fMesh.count = idx;
    wMesh.instanceMatrix.needsUpdate = true;
    fMesh.instanceMatrix.needsUpdate = true;
    if (fMesh.instanceColor) fMesh.instanceColor.needsUpdate = true;
    scene.add(wMesh, fMesh);
  };

  // 1. Leaning Coastal Palm (Coastal Cove & Coral Lagoon)
  spawnNativeSpecies({
    arch: createCoastalPalmTree(811),
    woodMat: barkMat,
    folMat: vcFoliageMat,
    zones: [
      { zone: 'cove', count: 16, minR: 4.8, maxR: 18 },
      { zone: 'lagoon', count: 14, minR: 5.0, maxR: 19 },
    ],
    scaleMin: 0.85,
    scaleMax: 1.28,
  });

  // 2. Wind-Sculpted Cliff Cypress (Sea Stacks, Coastal Cove & Rolling Downs)
  spawnNativeSpecies({
    arch: createWindSweptCypressTree(823),
    woodMat: barkMat,
    folMat: foliageMat,
    zones: [
      { zone: 'seastacks', count: 12, minR: 4.8, maxR: 18 },
      { zone: 'cove', count: 8, minR: 5.5, maxR: 19 },
      { zone: 'downs', count: 10, minR: 5.2, maxR: 20 },
    ],
    scaleMin: 0.82,
    scaleMax: 1.25,
    tintHsl: [0.38, 0.36, 0.36],
  });

  // 3. Jungle Buttress Banyan / Strangler Fig (Jungle River & Waterfall Gorge)
  spawnNativeSpecies({
    arch: createJungleButtressTree(839),
    woodMat: barkMat,
    folMat: foliageMat,
    zones: [
      { zone: 'jungleriver', count: 16, minR: 5.8, maxR: 21 },
      { zone: 'waterfall', count: 10, minR: 5.8, maxR: 20 },
    ],
    scaleMin: 0.85,
    scaleMax: 1.22,
    tintHsl: [0.36, 0.48, 0.36],
  });

  // 4. Stilt-Root Coastal Mangrove (Jungle River, Coral Lagoon & Mist Bayou)
  spawnNativeSpecies({
    arch: createStiltMangroveTree(853),
    woodMat: barkMat,
    folMat: foliageMat,
    zones: [
      { zone: 'jungleriver', count: 14, minR: 4.4, maxR: 16 },
      { zone: 'lagoon', count: 12, minR: 4.6, maxR: 17 },
      { zone: 'bayou', count: 10, minR: 4.6, maxR: 17 },
    ],
    scaleMin: 0.82,
    scaleMax: 1.18,
    yOffset: -0.25,
    tintHsl: [0.37, 0.42, 0.35],
  });

  // 5. Flat-Topped Umbrella Acacia (Golden Steppe)
  spawnNativeSpecies({
    arch: createUmbrellaAcaciaTree(863),
    woodMat: barkMat,
    folMat: foliageMat,
    zones: [{ zone: 'steppe', count: 18, minR: 5.5, maxR: 22 }],
    scaleMin: 0.88,
    scaleMax: 1.32,
    tintHsl: [0.24, 0.42, 0.4],
  });

  // 6. Twisted High-Desert Juniper / Bristlecone (Canyon, Quarry, Peaks & Moor)
  spawnNativeSpecies({
    arch: createGnarledJuniperTree(877),
    woodMat: vcBarkMat,
    folMat: foliageMat,
    zones: [
      { zone: 'canyon', count: 14, minR: 5.2, maxR: 17 },
      { zone: 'quarry', count: 10, minR: 5.5, maxR: 19 },
      { zone: 'peaks', count: 10, minR: 5.2, maxR: 19 },
      { zone: 'moor', count: 10, minR: 5.0, maxR: 19 },
    ],
    scaleMin: 0.78,
    scaleMax: 1.22,
    tintHsl: [0.43, 0.3, 0.38],
  });

  // 7. Moonlit Weeping Sakura / Cherry (Bamboo fringes, Willow Marsh & Ancient Ruins)
  spawnNativeSpecies({
    arch: createSakuraTree(887),
    woodMat: barkMat,
    folMat: vcFoliageMat,
    zones: [
      { zone: 'bamboo', count: 10, minR: 5.5, maxR: 19 },
      { zone: 'willow', count: 10, minR: 5.5, maxR: 19 },
      { zone: 'ruins', count: 12, minR: 5.2, maxR: 18 },
    ],
    scaleMin: 0.85,
    scaleMax: 1.22,
  });

  // 8. Ancient Sprawling Live Oak (Mist Bayou banks, Forest Clearing & Ancient Ruins)
  spawnNativeSpecies({
    arch: createGnarledLiveOakTree(907),
    woodMat: barkMat,
    folMat: foliageMat,
    zones: [
      { zone: 'bayou', count: 10, minR: 6.0, maxR: 20 },
      { zone: 'clearing', count: 12, minR: 6.0, maxR: 21 },
      { zone: 'ruins', count: 10, minR: 5.8, maxR: 19 },
    ],
    scaleMin: 0.84,
    scaleMax: 1.18,
    tintHsl: [0.35, 0.38, 0.34],
  });

  // 9. Tiered Autumn / Japanese Maple (restrained rare accents in Waterfall Gorge, Birch Grove & Quarry rim)
  spawnNativeSpecies({
    arch: createAutumnMapleTree(919),
    woodMat: barkMat,
    folMat: vcFoliageMat,
    zones: [
      { zone: 'waterfall', count: 4, minR: 5.2, maxR: 17 },
      { zone: 'birch', count: 5, minR: 5.2, maxR: 18 },
      { zone: 'quarry', count: 3, minR: 5.6, maxR: 18 },
    ],
    scaleMin: 0.82,
    scaleMax: 1.2,
  });

  // 10. Golden Subalpine Larch (Alpine Peaks, Cloud Sea & Glacier fringe)
  spawnNativeSpecies({
    arch: createAlpineLarchTree(937),
    woodMat: barkMat,
    folMat: vcFoliageMat,
    zones: [
      { zone: 'peaks', count: 14, minR: 5.0, maxR: 20 },
      { zone: 'cloudsea', count: 12, minR: 5.2, maxR: 20 },
      { zone: 'glacier', count: 8, minR: 5.5, maxR: 19 },
    ],
    scaleMin: 0.85,
    scaleMax: 1.22,
  });

  // --- ZONE-SPECIFIC SIGNATURE FLORA & LANDMARKS ---
  // 1. Columnar Hexagonal Basalt Cliffs (Obsidian Caldera, Zone 3)
  const basaltGeo = track(createBasaltColumnClusterGeometry(353));
  const basaltMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x26262a,
      roughness: 0.78,
      metalness: 0.15,
    }),
  );
  const basaltMesh = new THREE.InstancedMesh(basaltGeo, basaltMat, 42);
  basaltMesh.castShadow = true;
  let bIdx = 0;
  for (let i = 0; i < 600 && bIdx < 42; i++) {
    const t = zoneT('caldera', 0.05 + rng() * 0.9);
    const pt = pathData.curve.getPointAt(t);
    const a = rng() * Math.PI * 2;
    const r = 4.2 + rng() * 18;
    const bx = pt.x + Math.cos(a) * r;
    const bz = pt.z + Math.sin(a) * r;
    if (pathData.getDistanceToPath(bx, bz) < 3.6) continue;
    dummy.position.set(bx, pathData.getTerrainHeight(bx, bz) - 0.5, bz);
    dummy.scale.set(0.8 + rng() * 1.1, 0.7 + rng() * 1.3, 0.8 + rng() * 1.1);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    basaltMesh.setMatrixAt(bIdx++, dummy.matrix);
  }
  basaltMesh.count = bIdx;
  basaltMesh.instanceMatrix.needsUpdate = true;
  scene.add(basaltMesh);

  // 2. Branching Saguaro Cacti (Starlit Dunes Desert, Zone 5)
  const saguaroGeo = track(createSaguaroGeometry(383));
  const saguaroMat = track(
    new THREE.MeshStandardMaterial({ color: 0x4b744d, roughness: 0.88 }),
  );
  const saguaroMesh = new THREE.InstancedMesh(saguaroGeo, saguaroMat, 36);
  saguaroMesh.castShadow = true;
  let sIdx = 0;
  for (let i = 0; i < 400 && sIdx < 36; i++) {
    const t = zoneT('dunes', 0.05 + rng() * 0.9);
    const pt = pathData.curve.getPointAt(t);
    const a = rng() * Math.PI * 2;
    const r = 4.5 + rng() * 20;
    const sx = pt.x + Math.cos(a) * r;
    const sz = pt.z + Math.sin(a) * r;
    if (pathData.getDistanceToPath(sx, sz) < 4.2) continue;
    dummy.position.set(sx, pathData.getTerrainHeight(sx, sz) - 0.1, sz);
    dummy.scale.setScalar(0.7 + rng() * 0.75);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    saguaroMesh.setMatrixAt(sIdx++, dummy.matrix);
  }
  saguaroMesh.count = sIdx;
  saguaroMesh.instanceMatrix.needsUpdate = true;
  scene.add(saguaroMesh);

  // 3. Cypress Knees, Cattail Reeds & Floating Lily Pads (The Cypress Bayou, Zone 4)
  const kneeGeo = track(createCypressKneeGeometry(337));
  const kneeMesh = new THREE.InstancedMesh(kneeGeo, barkMat, 48);
  for (let i = 0; i < 48; i++) {
    const a = rng() * Math.PI * 2;
    const r = 3.5 + rng() * 14;
    const kx = pathData.bayouCenter.x + Math.cos(a) * r;
    const kz = pathData.bayouCenter.z + Math.sin(a) * r;
    dummy.position.set(
      kx,
      Math.min(pathData.bayouCenter.y - 0.1, pathData.getTerrainHeight(kx, kz)),
      kz,
    );
    dummy.scale.setScalar(0.7 + rng() * 0.9);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    kneeMesh.setMatrixAt(i, dummy.matrix);
  }
  kneeMesh.instanceMatrix.needsUpdate = true;
  scene.add(kneeMesh);

  const lilyGeo = track(createLilyPadGeometry());
  const lilyMat = track(
    new THREE.MeshStandardMaterial({ color: 0x3b6e3c, roughness: 0.7 }),
  );
  const lilyMesh = new THREE.InstancedMesh(lilyGeo, lilyMat, 42);
  for (let i = 0; i < 42; i++) {
    const a = rng() * Math.PI * 2;
    const r = 2.0 + rng() * 13;
    dummy.position.set(
      pathData.bayouCenter.x + Math.cos(a) * r,
      pathData.bayouCenter.y + 0.03,
      pathData.bayouCenter.z + Math.sin(a) * r,
    );
    dummy.scale.setScalar(0.6 + rng() * 1.1);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    lilyMesh.setMatrixAt(i, dummy.matrix);
  }
  lilyMesh.instanceMatrix.needsUpdate = true;
  scene.add(lilyMesh);

  const cattailGeo = track(createCattailReedGeometry(401));
  const cattailMat = track(
    new THREE.MeshStandardMaterial({ color: 0x5c6e44, roughness: 0.9 }),
  );
  const cattailMesh = new THREE.InstancedMesh(cattailGeo, cattailMat, 46);
  for (let i = 0; i < 46; i++) {
    const a = rng() * Math.PI * 2;
    const r = 10.5 + rng() * 6.5;
    const cx = pathData.bayouCenter.x + Math.cos(a) * r;
    const cz = pathData.bayouCenter.z + Math.sin(a) * r;
    dummy.position.set(cx, pathData.getTerrainHeight(cx, cz) - 0.1, cz);
    dummy.scale.setScalar(0.8 + rng() * 0.7);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    cattailMesh.setMatrixAt(i, dummy.matrix);
  }
  cattailMesh.instanceMatrix.needsUpdate = true;
  scene.add(cattailMesh);

  // 4. Catenary Draped Canopy Vines & Dew-Lit Logarithmic Spider Webs (Bayou=7, Watchers=11)
  const vineGeo = track(createCatenaryVineGeometry(6.0, 1.8));
  const vineMat = track(
    new THREE.MeshStandardMaterial({ color: 0x456b48, roughness: 0.92 }),
  );
  const vineMesh = new THREE.InstancedMesh(vineGeo, vineMat, 28);
  for (let i = 0; i < 28; i++) {
    const t =
      i < 16
        ? zoneT('bayou', 0.05 + rng() * 0.9)
        : zoneT('watchers', 0.05 + rng() * 0.9);
    const pt = pathData.curve.getPointAt(t);
    dummy.position.set(
      pt.x + (rng() - 0.5) * 8,
      pt.y + 5.2 + rng() * 2.5,
      pt.z + (rng() - 0.5) * 8,
    );
    dummy.scale.setScalar(0.75 + rng() * 0.65);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    vineMesh.setMatrixAt(i, dummy.matrix);
  }
  vineMesh.instanceMatrix.needsUpdate = true;
  scene.add(vineMesh);

  const webGeo = track(createSpiderWebGeometry(1.15));
  const webMat = track(
    new THREE.LineBasicMaterial({
      color: 0xcfe2ec,
      transparent: true,
      opacity: 0.42,
    }),
  );
  for (let i = 0; i < 6; i++) {
    const t =
      i < 3
        ? zoneT('bayou', 0.15 + i * 0.28)
        : zoneT('watchers', 0.15 + (i - 3) * 0.28);
    const pt = pathData.curve.getPointAt(t);
    const tang = pathData.curve.getTangentAt(t).normalize();
    const rt = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
    const web = new THREE.LineSegments(webGeo, webMat);
    web.position.set(
      pt.x + rt.x * (i % 2 === 0 ? 3.2 : -3.2),
      pt.y + 2.2,
      pt.z + rt.z * (i % 2 === 0 ? 3.2 : -3.2),
    );
    web.rotation.y = rng() * Math.PI;
    scene.add(web);
  }

  // --- FRACTAL GROUND FLORA (4 Archetypes + Stepping Stones + Mossy Boulders + Logs) ---
  const sedgeGeo = track(createSweepingSedgeGeometry(149));
  const brackenGeo = track(createFractalBrackenFernGeometry(113));
  const brambleArch = createWoodlandBrambleGeometry(173);
  track(brambleArch.wood);
  track(brambleArch.foliage);
  const broadleafGeo = track(createBroadleafClumpGeometry(197));
  const floraMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x528f58,
      roughness: 0.9,
      side: THREE.DoubleSide,
    }),
  );
  applyGpuWind(floraMat, 0.065);

  // PATH-RELATIVE GROUND FLORA: ensures dense grass & ferns along ALL grassy/wooded biomes on the r=274m loop!
  const grassCount = 620;
  const grassMesh = new THREE.InstancedMesh(sedgeGeo, floraMat, grassCount);
  const grassRecords: {
    position: THREE.Vector3;
    scale: number;
    rotY: number;
    phase: number;
  }[] = [];
  const floraTint = new THREE.Color();
  const grassyZones: ForestZone[] = [
    'pines',
    'clearing',
    'downs',
    'steppe',
    'moor',
    'birch',
    'bamboo',
    'redwood',
    'bayou',
    'willow',
    'jungleriver',
    'ruins',
    'watchers',
  ];
  for (let i = 0; i < grassCount * 2 && grassRecords.length < grassCount; i++) {
    const gZone = grassyZones[i % grassyZones.length];
    const t = zoneT(gZone, 0.02 + rng() * 0.96);
    const pt = pathData.curve.getPointAt(t);
    const tang = pathData.curve.getTangentAt(t).normalize();
    const rt = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
    const side = i % 2 === 0 ? -1 : 1;
    const lat = 2.2 + rng() * 11.5;
    const x = pt.x + rt.x * side * lat;
    const z = pt.z + rt.z * side * lat;
    if (pathData.getDistanceToPath(x, z) < 1.8) continue;
    const rec = {
      position: new THREE.Vector3(x, pathData.getTerrainHeight(x, z) - 0.03, z),
      scale:
        (gZone === 'downs' || gZone === 'steppe' ? 0.95 : 0.75) + rng() * 0.95,
      rotY: rng() * Math.PI * 2,
      phase: rng() * Math.PI * 2,
    };
    const idx = grassRecords.length;
    grassRecords.push(rec);
    dummy.position.copy(rec.position);
    dummy.scale.setScalar(rec.scale);
    dummy.rotation.set(0, rec.rotY, 0);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(idx, dummy.matrix);
    if (gZone === 'steppe')
      floraTint.setHSL(0.16 + (rng() - 0.5) * 0.05, 0.42, 0.5 + rng() * 0.16);
    else if (gZone === 'downs')
      floraTint.setHSL(0.32 + (rng() - 0.5) * 0.06, 0.48, 0.46 + rng() * 0.16);
    else if (gZone === 'moor')
      floraTint.setHSL(0.76 + (rng() - 0.5) * 0.06, 0.42, 0.46 + rng() * 0.16);
    else
      floraTint.setHSL(0.35 + (rng() - 0.5) * 0.07, 0.4, 0.42 + rng() * 0.16);
    grassMesh.setColorAt(idx, floraTint);
  }
  grassMesh.count = grassRecords.length;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  scene.add(grassMesh);

  const fernMesh = new THREE.InstancedMesh(brackenGeo, floraMat, 260);
  const fernZones: ForestZone[] = [
    'pines',
    'redwood',
    'bamboo',
    'jungleriver',
    'bayou',
    'willow',
    'waterfall',
    'watchers',
  ];
  let fIdx = 0;
  for (let i = 0; i < 420 && fIdx < 260; i++) {
    const fz = fernZones[i % fernZones.length];
    const pt = pathData.curve.getPointAt(zoneT(fz, 0.02 + rng() * 0.96));
    const tang = pathData.curve
      .getTangentAt(zoneT(fz, 0.02 + rng() * 0.96))
      .normalize();
    const rt = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
    const side = i % 2 === 0 ? -1 : 1;
    const x = pt.x + rt.x * side * (2.4 + rng() * 10.5);
    const z = pt.z + rt.z * side * (2.4 + rng() * 10.5);
    if (pathData.getDistanceToPath(x, z) < 2.0) continue;
    dummy.position.set(x, pathData.getTerrainHeight(x, z) - 0.04, z);
    dummy.scale.setScalar(0.85 + rng() * 1.1);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    fernMesh.setMatrixAt(fIdx++, dummy.matrix);
  }
  fernMesh.count = fIdx;
  fernMesh.instanceMatrix.needsUpdate = true;
  scene.add(fernMesh);

  const brambleLeafMesh = new THREE.InstancedMesh(
    brambleArch.foliage,
    floraMat,
    90,
  );
  let brIdx = 0;
  for (let i = 0; i < 1200 && brIdx < 90; i++) {
    const x = (rng() - 0.5) * 280;
    const z = (rng() - 0.5) * 280;
    const zIdx = pathData.getZoneIndexAtXZ(x, z);
    if (zIdx !== 0 && zIdx !== 7 && zIdx !== 11) continue;
    const dist = pathData.getDistanceToPath(x, z);
    if (dist < 2.8 || dist > 18) continue;
    dummy.position.set(x, pathData.getTerrainHeight(x, z) - 0.03, z);
    dummy.scale.setScalar(0.75 + rng() * 0.9);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    brambleLeafMesh.setMatrixAt(brIdx++, dummy.matrix);
  }
  brambleLeafMesh.count = brIdx;
  brambleLeafMesh.instanceMatrix.needsUpdate = true;
  scene.add(brambleLeafMesh);

  const broadleafMesh = new THREE.InstancedMesh(broadleafGeo, floraMat, 110);
  let blIdx = 0;
  for (let i = 0; i < 1200 && blIdx < 110; i++) {
    const x = (rng() - 0.5) * 280;
    const z = (rng() - 0.5) * 280;
    const zIdx = pathData.getZoneIndexAtXZ(x, z);
    if (zIdx !== 0 && zIdx !== 7 && zIdx !== 11) continue;
    const dist = pathData.getDistanceToPath(x, z);
    if (dist < 1.9 || dist > 14) continue;
    dummy.position.set(x, pathData.getTerrainHeight(x, z) - 0.02, z);
    dummy.scale.setScalar(0.65 + rng() * 0.95);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    broadleafMesh.setMatrixAt(blIdx++, dummy.matrix);
  }
  broadleafMesh.count = blIdx;
  broadleafMesh.instanceMatrix.needsUpdate = true;
  scene.add(broadleafMesh);

  // Embedded low stepping stones, moss-capped boulders, roots & mossy logs
  const stepStoneGeo = track(createSteppingStoneGeometry(223));
  const stepStoneMat = track(
    new THREE.MeshStandardMaterial({ color: 0x7e8884, roughness: 0.92 }),
  );
  const stepStoneMesh = new THREE.InstancedMesh(stepStoneGeo, stepStoneMat, 80);
  stepStoneMesh.receiveShadow = true;
  for (let i = 0; i < 80; i++) {
    const t = rng();
    const pt = pathData.curve.getPointAt(t);
    const tang = pathData.curve.getTangentAt(t).normalize();
    const rt = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
    const sx = pt.x + rt.x * (rng() - 0.5) * 2.4;
    const sz = pt.z + rt.z * (rng() - 0.5) * 2.4;
    dummy.position.set(sx, pathData.getTerrainHeight(sx, sz) + 0.01, sz);
    dummy.scale.set(
      0.65 + rng() * 0.85,
      0.7 + rng() * 0.5,
      0.65 + rng() * 0.85,
    );
    dummy.rotation.set(
      (rng() - 0.5) * 0.12,
      rng() * Math.PI * 2,
      (rng() - 0.5) * 0.12,
    );
    dummy.updateMatrix();
    stepStoneMesh.setMatrixAt(i, dummy.matrix);
  }
  stepStoneMesh.instanceMatrix.needsUpdate = true;
  scene.add(stepStoneMesh);

  const rockGeo = track(createMossyFractalBoulderGeometry(0.85, 29));
  const rockMat = track(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
  );
  const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, 160);
  rockMesh.castShadow = true;
  rockMesh.receiveShadow = true;
  let rIdx = 0;
  for (let i = 0; i < 1400 && rIdx < 160; i++) {
    const x = (rng() - 0.5) * 240;
    const z = (rng() - 0.5) * 240;
    const dist = pathData.getDistanceToPath(x, z);
    if (dist < 2.5 || dist > 22) continue;
    dummy.position.set(x, pathData.getTerrainHeight(x, z) + 0.05, z);
    dummy.scale.set(0.5 + rng() * 1.4, 0.35 + rng() * 0.85, 0.5 + rng() * 1.4);
    dummy.rotation.set(
      (rng() - 0.5) * 0.5,
      rng() * Math.PI * 2,
      (rng() - 0.5) * 0.5,
    );
    dummy.updateMatrix();
    rockMesh.setMatrixAt(rIdx++, dummy.matrix);
  }
  rockMesh.count = rIdx;
  rockMesh.instanceMatrix.needsUpdate = true;
  scene.add(rockMesh);

  const rootKneeGeo = track(createRootKneeGeometry(67));
  const rootKneeMesh = new THREE.InstancedMesh(rootKneeGeo, barkMat, 60);
  let rkIdx = 0;
  for (let i = 0; i < 1100 && rkIdx < 60; i++) {
    const x = (rng() - 0.5) * 280;
    const z = (rng() - 0.5) * 280;
    const zIdx = pathData.getZoneIndexAtXZ(x, z);
    if (zIdx !== 0 && zIdx !== 7 && zIdx !== 11) continue;
    const dist = pathData.getDistanceToPath(x, z);
    if (dist < 2.2 || dist > 7.5) continue;
    dummy.position.set(x, pathData.getTerrainHeight(x, z), z);
    dummy.scale.setScalar(0.65 + rng() * 0.9);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.updateMatrix();
    rootKneeMesh.setMatrixAt(rkIdx++, dummy.matrix);
  }
  rootKneeMesh.count = rkIdx;
  rootKneeMesh.instanceMatrix.needsUpdate = true;
  scene.add(rootKneeMesh);

  const logGeo = track(createMossyLogGeometry(83));
  const logMat = track(
    new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.94 }),
  );
  const logMesh = new THREE.InstancedMesh(logGeo, logMat, 30);
  let logIdx = 0;
  for (let i = 0; i < 700 && logIdx < 30; i++) {
    const x = (rng() - 0.5) * 230;
    const z = (rng() - 0.5) * 230;
    const dist = pathData.getDistanceToPath(x, z);
    if (dist < 3.6 || dist > 17) continue;
    dummy.position.set(x, pathData.getTerrainHeight(x, z) + 0.05, z);
    dummy.scale.set(
      0.75 + rng() * 0.65,
      0.75 + rng() * 0.55,
      0.75 + rng() * 0.55,
    );
    dummy.rotation.set(
      (rng() - 0.5) * 0.14,
      rng() * Math.PI * 2,
      (rng() - 0.5) * 0.12,
    );
    dummy.updateMatrix();
    logMesh.setMatrixAt(logIdx++, dummy.matrix);
  }
  logMesh.count = logIdx;
  logMesh.instanceMatrix.needsUpdate = true;
  scene.add(logMesh);

  const deadwoodGeo = track(createFractalDeadwoodTree(557));
  const deadwoodMat = track(
    new THREE.MeshStandardMaterial({ color: 0x878d84, roughness: 0.92 }),
  );
  const deadMesh = new THREE.InstancedMesh(deadwoodGeo, deadwoodMat, 40);
  let deadIdx = 0;
  for (let i = 0; i < 1100 && deadIdx < 40; i++) {
    const x = (rng() - 0.5) * 280;
    const z = (rng() - 0.5) * 280;
    const zIdx = pathData.getZoneIndexAtXZ(x, z);
    if (zIdx !== 7 && zIdx !== 11) continue;
    const dist = pathData.getDistanceToPath(x, z);
    if (dist < 4.8 || dist > 28) continue;
    dummy.position.set(x, pathData.getTerrainHeight(x, z) - 0.1, z);
    dummy.scale.setScalar(0.75 + rng() * 0.85);
    dummy.rotation.set(
      (rng() - 0.5) * 0.18,
      rng() * Math.PI * 2,
      (rng() - 0.5) * 0.18,
    );
    dummy.updateMatrix();
    deadMesh.setMatrixAt(deadIdx++, dummy.matrix);
  }
  deadMesh.count = deadIdx;
  deadMesh.instanceMatrix.needsUpdate = true;
  scene.add(deadMesh);

  // --- DRIFTING GROUND MIST ---
  const mistTex = track(createMistTexture());
  const mistGeo = track(new THREE.PlaneGeometry(16, 16));
  mistGeo.rotateX(-Math.PI / 2);
  const mistMat = track(
    new THREE.MeshBasicMaterial({
      map: mistTex,
      color: 0xbce2da,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
  );
  const mistPlanes: {
    mesh: THREE.Mesh;
    baseX: number;
    baseZ: number;
    phase: number;
  }[] = [];
  for (let i = 0; i < 28; i++) {
    const pt = pathData.curve.getPointAt(i / 28);
    const angle = rng() * Math.PI * 2;
    const rad = 3.0 + rng() * 14.0;
    const mx = pt.x + Math.cos(angle) * rad;
    const mz = pt.z + Math.sin(angle) * rad;
    const m = new THREE.Mesh(mistGeo, mistMat);
    m.position.set(mx, pathData.getTerrainHeight(mx, mz) + 0.65, mz);
    m.scale.setScalar(0.85 + rng() * 1.1);
    scene.add(m);
    mistPlanes.push({
      mesh: m,
      baseX: mx,
      baseZ: mz,
      phase: rng() * Math.PI * 2,
    });
  }

  // --- 6 RANDOMIZED EPHEMERAL PHASING INORGANIC ANOMALIES (Poisson-timed arrivals!) ---
  const anomalyGroup = new THREE.Group();
  const anomalyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6f8ff,
      emissive: 0x88e6ff,
      emissiveIntensity: 1.65,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      roughness: 0.15,
    }),
  );
  const mobiusMesh = new THREE.Mesh(
    track(createMobiusRibbonGeometry(1.6, 0.36)),
    anomalyMat,
  );
  const doorwayGroup = new THREE.Group();
  const doorFrameGeo = track(new THREE.BoxGeometry(0.14, 3.6, 0.14));
  const doorL = new THREE.Mesh(doorFrameGeo, anomalyMat);
  doorL.position.set(-1.05, 0, 0);
  const doorR = new THREE.Mesh(doorFrameGeo, anomalyMat);
  doorR.position.set(1.05, 0, 0);
  const doorTop = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.24, 0.14, 0.14)),
    anomalyMat,
  );
  doorTop.position.set(0, 1.8, 0);
  doorwayGroup.add(doorL, doorR, doorTop);
  const astrolabeGroup = new THREE.Group();
  for (let r = 0; r < 3; r++) {
    const ring = new THREE.Mesh(
      track(new THREE.TorusGeometry(1.5 - r * 0.36, 0.045, 8, 28)),
      anomalyMat,
    );
    ring.rotation.set(r * 0.9, r * 1.1, 0);
    astrolabeGroup.add(ring);
  }
  const octaMesh = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(1.25, 0)),
    anomalyMat,
  );
  const stairGroup = new THREE.Group();
  const stepGeo = track(new THREE.BoxGeometry(1.4, 0.12, 0.42));
  for (let st = 0; st < 5; st++) {
    const step = new THREE.Mesh(stepGeo, anomalyMat);
    step.position.set(0, (st - 2) * 0.48, (st - 2) * 0.46);
    stairGroup.add(step);
  }
  const forkGroup = new THREE.Group();
  const forkStem = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.08, 0.1, 1.4, 8)),
    anomalyMat,
  );
  forkStem.position.y = -0.7;
  const tineGeo = track(new THREE.CylinderGeometry(0.06, 0.07, 2.2, 8));
  const tineL = new THREE.Mesh(tineGeo, anomalyMat);
  tineL.position.set(-0.38, 0.9, 0);
  const tineR = new THREE.Mesh(tineGeo, anomalyMat);
  tineR.position.set(0.38, 0.9, 0);
  const forkBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.86, 0.12, 0.12)),
    anomalyMat,
  );
  forkBar.position.y = -0.08;
  forkGroup.add(forkStem, tineL, tineR, forkBar);

  const anomalyForms: THREE.Object3D[] = [
    mobiusMesh,
    doorwayGroup,
    astrolabeGroup,
    octaMesh,
    stairGroup,
    forkGroup,
  ];
  for (const af of anomalyForms) {
    af.visible = false;
    anomalyGroup.add(af);
  }
  const anomalyLight = new THREE.PointLight(0x88e6ff, 0, 22, 1.5);
  anomalyGroup.add(anomalyLight);
  scene.add(anomalyGroup);

  const anomalyHues = [0x88e6ff, 0xffd27a, 0xc492ff, 0x76f4c8, 0xff94b8];
  let anomalyCooldown = 18 + rng() * 28;
  let anomalyAge = 999;
  const anomalyDuration = 22;

  // Wind-stunted Krummholz alpine treeline pines (9.0m - 14.2m elevation transition) & mid-slope granite outcrops
  const krummholzTrunkGeo = track(createFractalPineTree(709).wood);
  const krummholzLeafGeo = track(createFractalPineTree(709).foliage);
  const krummholzLeafMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b6852,
      roughness: 0.9,
      side: THREE.DoubleSide,
    }),
  );
  const krummholzCount = 52;
  const krummTrunkMesh = new THREE.InstancedMesh(
    krummholzTrunkGeo,
    barkMat,
    krummholzCount,
  );
  const krummLeafMesh = new THREE.InstancedMesh(
    krummholzLeafGeo,
    krummholzLeafMat,
    krummholzCount,
  );
  const krummZones: ForestZone[] = ['peaks', 'cloudsea', 'clearing', 'downs'];
  let kIdx = 0;
  for (let i = 0; i < 320 && kIdx < krummholzCount; i++) {
    const kz = krummZones[i % krummZones.length];
    const kt = (ZONE_BY_ID[kz].progressStart + rng() / ZONE_COUNT) % 1;
    const pt = pathData.curve.getPointAt(kt);
    const tang = pathData.curve.getTangentAt(kt).normalize();
    const side = i % 2 === 0 ? 1 : -1;
    const lat = 4.5 + rng() * 18.0;
    const kx = pt.x - tang.z * side * lat;
    const kzPos = pt.z + tang.x * side * lat;
    const ky = pathData.getTerrainHeight(kx, kzPos);
    if (ky < 6.0 || ky > 14.8) continue;
    // Higher elevation = more wind-stunted & leeward-leaning krummholz!
    const altFrac = THREE.MathUtils.clamp((ky - 6.0) / 8.8, 0, 1);
    const sc = THREE.MathUtils.lerp(0.76, 0.38, altFrac) * (0.85 + rng() * 0.3);
    dummy.position.set(kx, ky - 0.1, kzPos);
    dummy.scale.setScalar(sc);
    dummy.rotation.set(0.08 + altFrac * 0.18, rng() * Math.PI * 2, 0.06);
    dummy.updateMatrix();
    krummTrunkMesh.setMatrixAt(kIdx, dummy.matrix);
    krummLeafMesh.setMatrixAt(kIdx, dummy.matrix);
    kIdx++;
  }
  krummTrunkMesh.count = kIdx;
  krummLeafMesh.count = kIdx;
  krummTrunkMesh.instanceMatrix.needsUpdate = true;
  krummLeafMesh.instanceMatrix.needsUpdate = true;
  scene.add(krummTrunkMesh, krummLeafMesh);

  // Build real flora perch anchors & living ecological interactions (splashes, dragonflies, 6 bird species!)
  const floraAnchors: FloraPerchAnchors = {
    trunks: [],
    reeds: [],
    flowers: [],
    branches: [],
  };
  for (let i = 0; i < 18; i++) {
    const t = rng();
    const pt = pathData.curve.getPointAt(t);
    const tang = pathData.curve.getTangentAt(t).normalize();
    const side = i % 2 === 0 ? 1 : -1;
    const lat = 4.2 + rng() * 5.2;
    const tx = pt.x - tang.z * side * lat;
    const tz = pt.z + tang.x * side * lat;
    floraAnchors.trunks.push(
      new THREE.Vector3(tx, pathData.getTerrainHeight(tx, tz), tz),
    );
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rng() * 0.3;
    const r = 9.5 + rng() * 6.5;
    const rx = pathData.bayouCenter.x + Math.cos(a) * r;
    const rz = pathData.bayouCenter.z + Math.sin(a) * r;
    floraAnchors.reeds.push(
      new THREE.Vector3(rx, pathData.getTerrainHeight(rx, rz), rz),
    );
  }
  for (const fp of placedFlowerAnchors) {
    floraAnchors.flowers.push(fp);
  }
  if (floraAnchors.flowers.length < 18) {
    for (let i = 0; i < 12; i++) {
      const fz = i % 3 === 0 ? 'moor' : i % 3 === 1 ? 'downs' : 'jungleriver';
      const ft = (ZONE_BY_ID[fz].progressStart + rng() / ZONE_COUNT) % 1;
      const pt = pathData.curve.getPointAt(ft);
      const fx = pt.x + (rng() - 0.5) * 9.0;
      const fzPos = pt.z + (rng() - 0.5) * 9.0;
      floraAnchors.flowers.push(
        new THREE.Vector3(fx, pathData.getTerrainHeight(fx, fzPos), fzPos),
      );
    }
  }
  const ecological = track(
    new EcologicalInteractionsSystem(pathData, floraAnchors),
  );
  scene.add(ecological.root);

  // Rare psychedelic skyscape timer (~every 85-130s for ~24s)
  let psychCooldown = 55 + rng() * 45;
  let psychAge = 999;
  const psychDuration = 24;

  // --- GENERATIVE TRAILSIDE CURIOS & WEATHERED ARTIFACTS ---
  const curioRoot = new THREE.Group();
  scene.add(curioRoot);
  const curios: CurioEntity[] = [];
  const mushCapGeo = track(
    new THREE.SphereGeometry(0.28, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
  );
  const mushStemGeo = track(new THREE.CylinderGeometry(0.05, 0.07, 0.3, 6));
  const cairnStoneGeo = track(createFractalBoulderGeometry(0.32, 41));
  const wispGeo = track(new THREE.SphereGeometry(0.24, 10, 10));

  const buildSectorCurios = (sector: number, seed: number) => {
    const sRng = createRng(seed + sector * 997);
    for (let i = curios.length - 1; i >= 0; i--) {
      if (curios[i].sector === sector) {
        curioRoot.remove(curios[i].group);
        curios.splice(i, 1);
      }
    }
    const kinds: CurioEntity['kind'][] = [
      'fairy-ring',
      'lantern',
      'wisp',
      'cairn',
    ];
    for (let c = 0; c < 2; c++) {
      const t = (sector / 12 + 0.015 + c * 0.032 + sRng() * 0.012) % 1;
      const pt = pathData.curve.getPointAt(t);
      const tang = pathData.curve.getTangentAt(t).normalize();
      const rt = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
      const side = c % 2 === 0 ? -1 : 1;
      const offset = 3.1 + sRng() * 3.4;
      const cx = pt.x + rt.x * side * offset;
      const cz = pt.z + rt.z * side * offset;
      const cy = pathData.getTerrainHeight(cx, cz);

      const kind = kinds[(c + Math.floor(sRng() * 2)) % kinds.length];
      const group = new THREE.Group();
      group.position.set(cx, cy, cz);
      let glowLight: THREE.PointLight | undefined;
      let emissiveMat: THREE.MeshStandardMaterial | undefined;

      if (kind === 'fairy-ring') {
        const hue = sRng() < 0.5 ? 0x62f2d2 : 0x9ce870;
        emissiveMat = track(
          new THREE.MeshStandardMaterial({
            color: hue,
            emissive: hue,
            emissiveIntensity: 0.95,
          }),
        );
        const stemMat = track(
          new THREE.MeshStandardMaterial({ color: 0xddd6c8 }),
        );
        for (let m = 0; m < 7; m++) {
          const a = (m / 7) * Math.PI * 2;
          const r = 1.05 + (sRng() - 0.5) * 0.25;
          const stem = new THREE.Mesh(mushStemGeo, stemMat);
          stem.position.set(Math.cos(a) * r, 0.15, Math.sin(a) * r);
          const cap = new THREE.Mesh(mushCapGeo, emissiveMat);
          cap.position.set(Math.cos(a) * r, 0.28, Math.sin(a) * r);
          cap.scale.setScalar(0.75 + sRng() * 0.65);
          group.add(stem, cap);
        }
        glowLight = new THREE.PointLight(hue, 6.0, 12, 1.7);
        glowLight.position.set(0, 0.7, 0);
        group.add(glowLight);
      } else if (kind === 'cairn') {
        const cMat = track(
          new THREE.MeshStandardMaterial({ color: 0x98a49c, roughness: 0.9 }),
        );
        for (let k = 0; k < 5; k++) {
          const st = new THREE.Mesh(cairnStoneGeo, cMat);
          const sc = 1.15 - k * 0.17;
          st.scale.set(sc * 1.25, sc * 0.65, sc * 1.15);
          st.position.set(
            (sRng() - 0.5) * 0.08,
            0.2 + k * 0.32,
            (sRng() - 0.5) * 0.08,
          );
          group.add(st);
        }
      } else if (kind === 'lantern') {
        const post = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.06, 0.09, 2.6, 6)),
          barkMat,
        );
        post.position.y = 1.3;
        emissiveMat = track(
          new THREE.MeshStandardMaterial({
            color: 0xffd280,
            emissive: 0xffa838,
            emissiveIntensity: 1.35,
          }),
        );
        const bulb = new THREE.Mesh(wispGeo, emissiveMat);
        bulb.position.set(-0.22 * side, 2.35, 0);
        group.add(post, bulb);
        glowLight = new THREE.PointLight(0xffb858, 9.5, 16, 1.5);
        glowLight.position.copy(bulb.position);
        group.add(glowLight);
      } else {
        emissiveMat = track(
          new THREE.MeshStandardMaterial({
            color: 0xc2f6ff,
            emissive: 0x70dfff,
            emissiveIntensity: 1.45,
          }),
        );
        const orb = new THREE.Mesh(wispGeo, emissiveMat);
        orb.position.y = 2.0;
        group.add(orb);
        glowLight = new THREE.PointLight(0x88e6ff, 9.0, 15, 1.5);
        glowLight.position.y = 2.0;
        group.add(glowLight);
      }

      curioRoot.add(group);
      curios.push({
        group,
        sector,
        position: new THREE.Vector3(cx, cy + 1.2, cz),
        glowLight,
        emissiveMat,
        kind,
        phase: sRng() * Math.PI * 2,
      });
    }
  };
  for (let s = 0; s < 12; s++) buildSectorCurios(s, 1000 + s * 73);

  // Quiet weathered artifacts: Waypost (Pines), Stone Arch (Stones), Pier & Rowboat (Cove), Iron Tripod (Watchers)
  const weatheredWoodMat = track(
    new THREE.MeshStandardMaterial({ color: 0x6b5b4b, roughness: 0.94 }),
  );
  const tarnishedIronMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x8a9498,
      roughness: 0.42,
      metalness: 0.72,
    }),
  );
  {
    const pt = pathData.curve.getPointAt(0.04);
    const waypost = new THREE.Group();
    waypost.position.set(
      pt.x + 3.4,
      pathData.getTerrainHeight(pt.x + 3.4, pt.z),
      pt.z,
    );
    waypost.rotation.set(0.08, 0.7, -0.11);
    const post = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.09, 0.12, 2.9, 6)),
      weatheredWoodMat,
    );
    post.position.y = 1.4;
    const plank = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.15, 0.24, 0.06)),
      weatheredWoodMat,
    );
    plank.position.set(0.32, 2.35, 0);
    waypost.add(post, plank);
    scene.add(waypost);
  }
  {
    const pier = new THREE.Group();
    pier.position.set(
      pathData.coveOceanCenter.x + 12,
      pathData.coveOceanCenter.y - 0.15,
      pathData.coveOceanCenter.z - 6,
    );
    const pilingGeo = track(new THREE.CylinderGeometry(0.11, 0.14, 2.2, 6));
    for (const [px, py, pz] of [
      [0, 0.4, 0],
      [1.5, 0.25, 0.9],
      [-0.9, 0.52, 1.7],
    ]) {
      const pil = new THREE.Mesh(pilingGeo, weatheredWoodMat);
      pil.position.set(px, py, pz);
      pier.add(pil);
    }
    scene.add(pier);
  }
  {
    const pt = pathData.curve.getPointAt(0.92);
    const tripod = new THREE.Group();
    tripod.position.set(
      pt.x + 4.0,
      pathData.getTerrainHeight(pt.x + 4.0, pt.z),
      pt.z,
    );
    const legGeo = track(new THREE.CylinderGeometry(0.03, 0.04, 3.4, 5));
    for (let l = 0; l < 3; l++) {
      const a = (l / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(legGeo, tarnishedIronMat);
      leg.position.set(Math.cos(a) * 0.55, 1.55, Math.sin(a) * 0.55);
      leg.rotation.set(Math.sin(a) * 0.28, 0, -Math.cos(a) * 0.28);
      tripod.add(leg);
    }
    scene.add(tripod);
  }

  // --- THE WATCHERS (Sculpted tall cloaked Lathe silhouettes, no raw Cylinder+Sphere!) ---
  const watcherCloakGeo = track(createWatcherCloakGeometry());
  const eyeGeo = track(new THREE.SphereGeometry(0.055, 6, 6));
  const watchers: WatcherEntity[] = [];
  for (let i = 0; i < 6; i++) {
    const t = zoneT('watchers', 0.08 + i * 0.14);
    const p = pathData.curve.getPointAt(t);
    const tang = pathData.curve.getTangentAt(t).normalize();
    const rt = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
    const side = i % 2 === 0 ? -1 : 1;
    const wx = p.x + rt.x * side * 12.5;
    const wz = p.z + rt.z * side * 12.5;
    const bodyMaterial = track(
      new THREE.MeshStandardMaterial({
        color: 0x0d1114,
        roughness: 0.95,
        transparent: true,
        opacity: 0.9,
      }),
    );
    const eyeMaterial = track(
      new THREE.MeshBasicMaterial({
        color: 0xffe9b5,
        transparent: true,
        opacity: 0.85,
      }),
    );
    const group = new THREE.Group();
    const cloak = new THREE.Mesh(watcherCloakGeo, bodyMaterial);
    const eL = new THREE.Mesh(eyeGeo, eyeMaterial);
    eL.position.set(-0.11, 4.62, 0.28);
    const eR = new THREE.Mesh(eyeGeo, eyeMaterial);
    eR.position.set(0.11, 4.62, 0.28);
    group.add(cloak, eL, eR);
    const basePosition = new THREE.Vector3(
      wx,
      pathData.getTerrainHeight(wx, wz) - 0.1,
      wz,
    );
    group.position.copy(basePosition);
    scene.add(group);
    watchers.push({
      group,
      basePosition,
      eyeMaterial,
      bodyMaterial,
      phase: rng() * 6,
      shyness: 0.75,
      sector: 11,
    });
  }

  // --- FIREFLIES, WILDLIFE & WEATHER ---
  const fireflySystem = track(new FireflySystem(pathData, 8821));
  scene.add(fireflySystem.points);

  const wildlife = track(
    new WildlifeSystem(
      pathData,
      clearingCenter,
      pathData.bayouCenter,
      pathData.coveOceanCenter,
    ),
  );
  scene.add(wildlife.root);

  const weatherEngine = track(new WeatherEngine());
  scene.add(weatherEngine.root);

  // Shooting Star
  const meteorGeo = track(new THREE.BufferGeometry());
  meteorGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array(6), 3),
  );
  const meteorMat = track(
    new THREE.LineBasicMaterial({
      color: 0xfff8e6,
      transparent: true,
      opacity: 0,
      fog: false,
    }),
  );
  scene.add(new THREE.Line(meteorGeo, meteorMat));
  let meteorCooldown = 14 + rng() * 16;
  let meteorAge = 99;
  const meteorStart = new THREE.Vector3();
  const meteorDir = new THREE.Vector3();

  // Rare Dramatic Full-Sky Celestial Events (every 150-240s, first arrives at 75-125s)
  let skyEventCooldown = 75 + rng() * 50;
  let skyEventAge = 999;
  let skyEventDuration = 22;
  let skyEventType = Math.floor(rng() * 5);
  const baseHemiSkyColor = new THREE.Color(0xa3c8c0);
  const loopMoonColorTarget = new THREE.Color(0xfff4e0);
  const loopHemiColorTarget = new THREE.Color(0xa3c8c0);
  const LOOP_MOON_HEX = [0xfff4e0, 0xf2b884, 0xc6dcff];
  const LOOP_HEMI_HEX = [0xa3c8c0, 0xc29e96, 0x8cb4d8];
  const skyEventTintTmp = new THREE.Color();
  const moonDirTmp = new THREE.Vector3();
  const SKY_EVENT_TINTS = [0x38e0a8, 0x8a68e8, 0xe8c896, 0x58c4e8, 0x62d8e8];
  const SKY_EVENT_FORMULAS = [
    'GEOMAGNETIC AURORA · I(θ,φ) = Σ Aₙ·e⁻⁽ʰ⁻ʰ⁰⁾²·fbm(φ,t)',
    'CELESTIAL RIFT · ρ(d) = e⁻⁽ⁿ·ᵈ⁾²·fbm(p+fbm(p))',
    'ECLIPSE CORONA · I(α) = e⁻ᵏᵅ·fbm(θ) + e⁻⁽ᵅ⁻²²°⁾²',
    'SPHERICAL HARMONIC · Re(Y₄³(θ,φ)+0.7Y₆⁵(θ,φ))·eⁱωᵗ',
    'METEOR CASCADE · I = Σ e⁻ᵏ|Δφ|·tail(h−h₀(t))',
  ];

  const mutateSector = (sectorIndex: number, seed: number) => {
    const mRng = createRng(seed);
    buildSectorCurios(sectorIndex % 8, seed);
    if (sectorIndex === 1) {
      activeRelicForm = (activeRelicForm + 1) % relicForms.length;
      relicForms.forEach((f, idx) => {
        f.visible = idx === activeRelicForm;
      });
      const hues = [0x4ad6c0, 0xf0b868, 0xa288ff, 0x70e898];
      const nextHue = hues[Math.floor(mRng() * hues.length)];
      relicMat.emissive.setHex(nextHue);
      monolithGlow.color.setHex(nextHue);
    }
  };

  const setTargetWeather = (mood: WeatherMood) => {
    const def = WEATHER_MOODS[mood];
    targetFogColor.set(def.fogColor);
    targetSkyTop.set(def.skyTop);
    targetSkyHorizon.set(def.skyHorizon);
    targetMoonY = def.moonElevation;
    targetGlowBoost = def.glowBoost;
  };

  const toWatcher = new THREE.Vector3();
  const toCurio = new THREE.Vector3();
  const swayDummy = new THREE.Object3D();
  const zoneFogTmp = new THREE.Color();
  const zoneSkyTopTmp = new THREE.Color();
  const zoneSkyHorTmp = new THREE.Color();

  const update: ForestWorld['update'] = ({
    elapsed,
    delta,
    zone,
    loopCount = 0,
    windStrength,
    unease,
    beatPulse,
    breathWave,
    audioReactive,
    cameraPos,
    cameraForward,
    lanternAimPos,
    stillnessSec,
    onInteractiveGlow,
    onOwlCall,
    onWingRustle,
    onThunder,
    onFrogCroak,
    onVolcanicEruption,
    onPsychedelicStart,
    onWhaleSong,
    onGeyserErupt,
    onWaterSplash,
    onWoodpeckerDrum,
    onBirdCall,
  }) => {
    const pulse = audioReactive ? beatPulse : 0;
    const breath = audioReactive ? breathWave : 0.5;

    // Seamless biome + weather atmospheric color crossfade
    const zMeta = ZONE_LIST.find((z) => z.id === zone) ?? ZONE_LIST[0];
    zoneFogTmp.set(zMeta.fogHex).lerp(targetFogColor, 0.35);
    zoneSkyTopTmp.set(zMeta.skyTopHex).lerp(targetSkyTop, 0.35);
    zoneSkyHorTmp.set(zMeta.skyHorizonHex).lerp(targetSkyHorizon, 0.35);

    const wLerp = 1 - Math.exp(-delta * 0.65);
    currentFogColor.lerp(zoneFogTmp, wLerp);
    currentSkyTop.lerp(zoneSkyTopTmp, wLerp);
    currentSkyHorizon.lerp(zoneSkyHorTmp, wLerp);
    currentGlowBoost = THREE.MathUtils.lerp(
      currentGlowBoost,
      targetGlowBoost,
      wLerp,
    );

    fog.color.copy(currentFogColor);
    (scene.background as THREE.Color).copy(currentFogColor);
    (skyMaterial.uniforms.uTopColor.value as THREE.Color).copy(currentSkyTop);
    (skyMaterial.uniforms.uHorizonColor.value as THREE.Color).copy(
      currentSkyHorizon,
    );
    skyMaterial.uniforms.uBreath.value = breath;
    skyMaterial.uniforms.uTime.value = elapsed;

    // Aurora curtains on Highland Peaks
    const targetAurora = zone === 'peaks' ? 0.88 : 0.0;
    skyMaterial.uniforms.uAurora.value = THREE.MathUtils.lerp(
      skyMaterial.uniforms.uAurora.value,
      targetAurora,
      wLerp,
    );

    // Astronomical lunar phase (slowly waxing/waning) + natural canopy/cave occlusion!
    const phaseAngle = 0.6 + elapsed * 0.012;
    (moonMat.uniforms.uSunDir.value as THREE.Vector3)
      .set(Math.cos(phaseAngle), 0.25, Math.sin(phaseAngle))
      .normalize();
    const skyVisibility = zMeta.isCave
      ? 0.0
      : zone === 'pines' ||
          zone === 'watchers' ||
          zone === 'redwood' ||
          zone === 'bamboo'
        ? 0.42
        : 1.0;
    moonMat.uniforms.uVisibility.value = THREE.MathUtils.lerp(
      moonMat.uniforms.uVisibility.value,
      skyVisibility,
      wLerp,
    );
    haloMat.opacity = 0.24 * moonMat.uniforms.uVisibility.value;
    starMat.opacity = 0.88 * skyVisibility;

    // Distant map-accurate horizon ring: visible in open biomes, hidden in cave & dense woods
    const targetHorizonOp = zMeta.openHorizon ? 0.72 : 0.0;
    horizonMat.opacity = THREE.MathUtils.lerp(
      horizonMat.opacity,
      targetHorizonOp,
      wLerp,
    );
    // Keep sky dome, starfield & distant horizon ring centered on camera so viewer never hits an edge!
    skyMesh.position.set(cameraPos.x, 0, cameraPos.z);
    starPoints.position.set(cameraPos.x, 0, cameraPos.z);
    horizonRing.position.set(cameraPos.x, -3.5, cameraPos.z);
    horizonRing.visible = horizonMat.opacity > 0.02;

    // Advance CTMC weather + shared Ornstein-Uhlenbeck wind gust field FIRST so flames, smoke, mist, & trees all couple to it!
    const weatherTelemetry = weatherEngine.update({
      elapsed,
      delta,
      zone,
      cameraPos,
      windStrength,
      onThunder,
    });
    gpuWindUniforms.uSnowAccum.value = weatherTelemetry.snowAccum;

    // Distance-culled biome shader updates (> 80m away = zero wasted GPU/CPU work!)
    const nearCaldera =
      cameraPos.distanceToSquared(pathData.calderaLavaCenter) < 82 * 82;
    if (nearCaldera) {
      binghamLava.material.uniforms.uTime.value = elapsed;
      volcanicFlames.update(
        elapsed,
        delta,
        weatherTelemetry.windX,
        weatherTelemetry.windZ,
      );
      const fireNoise = fbm2D(elapsed * 4.2, 1.3, 2);
      // Periodic Obsidian Caldera mini fissure eruption (every ~16s)
      const eruptPhase = (elapsed % 16.5) / 16.5;
      const eruptBurst =
        eruptPhase < 0.08 ? Math.sin((eruptPhase / 0.08) * Math.PI) : 0;
      if (eruptPhase < 0.015 && onVolcanicEruption && Math.random() < 0.12) {
        onVolcanicEruption();
      }
      lavaGlow.intensity = 42 + eruptBurst * 48 + Math.sin(elapsed * 3.1) * 7;
      lavaGlow2.intensity = 42 + eruptBurst * 42 + (fireNoise - 0.5) * 24;
    }
    if (cameraPos.distanceToSquared(pathData.steppeCenter) < 82 * 82) {
      beaconFlame.update(
        elapsed * 0.88,
        delta,
        weatherTelemetry.windX,
        weatherTelemetry.windZ,
      );
      beaconLight.intensity = 18 + Math.sin(elapsed * 5.2) * 4;
    }
    if (cameraPos.distanceToSquared(pathData.coveOceanCenter) < 165 * 165) {
      gerstnerOcean.material.uniforms.uTime.value = elapsed;
      tidePoolWaterMat.uniforms.uTime.value = elapsed;
    }
    if (cameraPos.distanceToSquared(pathData.seaStacksCenter) < 165 * 165) {
      stacksOcean.material.uniforms.uTime.value = elapsed;
      tidePoolWaterMat.uniforms.uTime.value = elapsed;
    }
    if (cameraPos.distanceToSquared(pathData.saltFlatsCenter) < 85 * 85) {
      saltFlatsMesh.material.uniforms.uTime.value = elapsed;
    }
    if (cameraPos.distanceToSquared(pathData.springsCenter) < 82 * 82) {
      hotSpringsMesh.material.uniforms.uTime.value = elapsed;
      const geyserInt = geothermalGeyser.update(
        elapsed,
        delta,
        weatherTelemetry.windX,
        weatherTelemetry.windZ,
        onGeyserErupt,
      );
      springsGlow.intensity = 24 + geyserInt * 32;
    }
    if (cameraPos.distanceToSquared(pathData.cloudSeaCenter) < 95 * 95) {
      cloudSeaMesh.material.uniforms.uTime.value = elapsed;
    }
    if (cameraPos.distanceToSquared(pathData.oceanCenter) < 105 * 105) {
      pelagicOcean.material.uniforms.uTime.value = elapsed;
      pelagicOcean.material.uniforms.uStormAmp.value = THREE.MathUtils.lerp(
        pelagicOcean.material.uniforms.uStormAmp.value,
        weatherTelemetry.stormAmp,
        1 - Math.exp(-delta * 0.8),
      );
    }
    if (cameraPos.distanceToSquared(pathData.jungleRiverCenter) < 85 * 85) {
      jungleRiverMesh.material.uniforms.uTime.value = elapsed;
    }
    if (cameraPos.distanceToSquared(pathData.lagoonCenter) < 85 * 85) {
      coralLagoonMesh.material.uniforms.uTime.value = elapsed;
    }
    if (cameraPos.distanceToSquared(pathData.waterfallCenter) < 85 * 85) {
      waterfallSystem.material.uniforms.uTime.value = elapsed;
    }
    marineWildlife.update(
      elapsed,
      delta,
      cameraPos,
      onWhaleSong,
      (sx, sy, sz, scale) => {
        ecological.splashes.spawnSplash(sx, sy, sz, scale);
        if (onWaterSplash) {
          onWaterSplash(scale > 2.4 ? 1.4 : 0.85);
        }
      },
    );

    // Rare restrained psychedelic skyscape blooming every ~85-130s (fresh spectral palette & fractal pattern each time!)
    psychCooldown -= delta;
    if (psychCooldown <= 0) {
      psychAge = 0;
      psychCooldown = 85 + rng() * 50;
      skyMaterial.uniforms.uPsychPalette.value = Math.floor(rng() * 6);
      skyMaterial.uniforms.uPsychPattern.value = Math.floor(rng() * 3);
      if (onPsychedelicStart) onPsychedelicStart();
    }
    let psychedelicStrength = 0;
    if (psychAge < psychDuration) {
      psychAge += delta;
      psychedelicStrength =
        Math.sin((psychAge / psychDuration) * Math.PI) * 0.85;
    }
    skyMaterial.uniforms.uPsychedelic.value = psychedelicStrength;
    lichtenbergMat.uniforms.uTime.value = elapsed;

    // Dramatic Full-Sky Celestial Event state machine (zero GPU cost when idle)
    skyEventCooldown -= delta;
    if (skyEventCooldown <= 0 && skyEventAge >= skyEventDuration) {
      skyEventAge = 0;
      skyEventDuration = 18 + rng() * 8;
      skyEventCooldown = 150 + rng() * 90;
      skyEventType = (skyEventType + 1 + Math.floor(rng() * 4)) % 5;
      skyMaterial.uniforms.uSkyEventType.value = skyEventType;
      skyMaterial.uniforms.uSkyEventPalette.value = Math.floor(rng() * 6);
    }
    let skyEventStrength = 0;
    if (skyEventAge < skyEventDuration) {
      skyEventAge += delta;
      const envT = THREE.MathUtils.clamp(skyEventAge / skyEventDuration, 0, 1);
      skyEventStrength = Math.sin(envT * Math.PI) ** 1.3;
    }
    skyMaterial.uniforms.uSkyEvent.value = skyEventStrength;
    skyMaterial.uniforms.uSkyEventBeat.value = pulse;
    moonDirTmp.copy(moonMesh.position).sub(cameraPos).normalize();
    skyMaterial.uniforms.uMoonDir.value.copy(moonDirTmp);

    // 6-Fold Hexagonal Ice-Crystal Moon Halo in cold alpine/glacial/snow biomes
    const isColdSky =
      zone === 'peaks' ||
      zone === 'cloudsea' ||
      zone === 'glacier' ||
      skyVisibility > 0.7;
    iceHaloMat.opacity = THREE.MathUtils.lerp(
      iceHaloMat.opacity,
      isColdSky ? 0.34 * skyVisibility : 0,
      1 - Math.exp(-delta * 1.2),
    );
    iceHaloMesh.position.copy(moonMesh.position);
    iceHaloMesh.lookAt(cameraPos);
    iceHaloMesh.rotation.z = elapsed * 0.04;

    // Evolving 3-Phase Nocturnal Arc across loops (Silver Midnight -> Copper Moon -> Nautical Pre-Dawn)
    const loopPhase = ((loopCount % 3) + 3) % 3;
    const loopLerp = 1 - Math.exp(-delta * 0.14);
    loopMoonColorTarget.setHex(LOOP_MOON_HEX[loopPhase]);
    loopHemiColorTarget.setHex(LOOP_HEMI_HEX[loopPhase]);
    moonLight.color.lerp(loopMoonColorTarget, loopLerp);
    baseHemiSkyColor.lerp(loopHemiColorTarget, loopLerp);

    // Follow-camera moon shadow frustum + crisp mid-distance 3D key-to-rim lighting!
    const cloudVeil = 0.5 + 0.5 * fbm2D(elapsed * 0.038, 2.7, 3);
    moonLight.intensity = 3.65 + cloudVeil * 0.95;
    hemiLight.intensity = 1.32 + cloudVeil * 0.24;
    if (skyEventStrength > 0.01) {
      skyEventTintTmp.setHex(SKY_EVENT_TINTS[skyEventType] ?? 0x58c4e8);
      hemiLight.color
        .copy(baseHemiSkyColor)
        .lerp(skyEventTintTmp, skyEventStrength * 0.22);
    } else {
      hemiLight.color.copy(baseHemiSkyColor);
    }
    rimLight.color
      .set(zMeta.mapColorAccent)
      .lerp(new THREE.Color(0xc8e4f6), 0.52);
    rimLight.intensity = 1.95;
    moonLight.position.set(
      cameraPos.x + 38,
      cameraPos.y + 62,
      cameraPos.z - 32,
    );
    moonLight.target.position.copy(cameraPos);
    moonLight.target.updateMatrixWorld();

    moonMesh.position.y = THREE.MathUtils.lerp(
      moonMesh.position.y,
      targetMoonY,
      wLerp,
    );
    haloMesh.position.copy(moonMesh.position);
    haloMesh.lookAt(cameraPos);
    haloMesh.scale.setScalar(1.0 + pulse * 0.14 + breath * 0.08);

    // Fluid surfaces update (Gerstner ocean waves + Bingham lava flow + molten flicker)
    gerstnerOcean.material.uniforms.uTime.value = elapsed;
    binghamLava.material.uniforms.uTime.value = elapsed;
    lavaGlow.intensity =
      34 + Math.sin(elapsed * 3.1) * 7 + Math.cos(elapsed * 5.7) * 4;

    // Ephemeral phasing unnatural anomaly (6 randomized surreal forms on a Poisson arrival process!)
    anomalyCooldown -= delta;
    if (anomalyCooldown <= 0) {
      anomalyAge = 0;
      anomalyCooldown = Math.max(
        22,
        Math.min(110, -Math.log(Math.max(0.05, rng())) * 46),
      );
      const distAhead = 15 + rng() * 14;
      const ahead = cameraPos.clone().addScaledVector(cameraForward, distAhead);
      const sideOff = (rng() < 0.5 ? -1 : 1) * (3.5 + rng() * 7.5);
      const ax = ahead.x - cameraForward.z * sideOff;
      const az = ahead.z + cameraForward.x * sideOff;
      anomalyGroup.position.set(
        ax,
        pathData.getTerrainHeight(ax, az) + 1.8 + rng() * 2.8,
        az,
      );
      anomalyGroup.scale.setScalar(0.75 + rng() * 0.65);
      const chosenIdx = Math.floor(rng() * anomalyForms.length);
      for (let k = 0; k < anomalyForms.length; k++) {
        anomalyForms[k].visible = k === chosenIdx;
      }
      const nextHue = anomalyHues[Math.floor(rng() * anomalyHues.length)];
      anomalyMat.emissive.setHex(nextHue);
      anomalyLight.color.setHex(nextHue);
    }
    let anomalyVisible = false;
    if (anomalyAge < anomalyDuration) {
      anomalyAge += delta;
      const env = Math.sin((anomalyAge / anomalyDuration) * Math.PI);
      anomalyMat.opacity = env * 0.9;
      anomalyLight.intensity = env * 16;
      anomalyGroup.rotation.y = elapsed * 0.35;
      mobiusMesh.rotation.x = elapsed * 0.22;
      astrolabeGroup.rotation.x = elapsed * 0.28;
      astrolabeGroup.rotation.z = elapsed * 0.19;
      octaMesh.rotation.x = elapsed * 0.32;
      anomalyGroup.visible = env > 0.02;
      anomalyVisible = anomalyGroup.visible;
    } else {
      anomalyGroup.visible = false;
    }

    // Relic
    relicGroup.rotation.y = elapsed * 0.26;
    relicGroup.position.y =
      clearingCenter.y + 4.4 + Math.sin(elapsed * 0.85) * 0.42;
    monolithGlow.position.copy(relicGroup.position);

    // Drifting radiative fog & advection mist sheets coupled to OU wind gusts & Beer-Lambert fogLevel
    mistMat.opacity = THREE.MathUtils.clamp(
      0.14 +
        weatherTelemetry.fogLevel * 0.34 +
        weatherTelemetry.mistSurge * 0.24,
      0.08,
      0.58,
    );
    for (const mp of mistPlanes) {
      mp.mesh.position.x =
        mp.baseX +
        Math.sin(elapsed * 0.18 + mp.phase) * 2.6 +
        weatherTelemetry.windX * 0.55;
      mp.mesh.position.z =
        mp.baseZ +
        Math.cos(elapsed * 0.15 + mp.phase) * 2.6 +
        weatherTelemetry.windZ * 0.55;
    }

    // Curios
    for (const c of curios) {
      if (c.kind === 'wisp') {
        c.group.position.y =
          c.position.y - 1.2 + Math.sin(elapsed * 1.4 + c.phase) * 0.55;
      }
      if (c.glowLight && onInteractiveGlow) {
        toCurio.subVectors(c.position, cameraPos);
        if (toCurio.lengthSq() < 18 * 18) {
          if (toCurio.clone().normalize().dot(cameraForward) > 0.95) {
            onInteractiveGlow((c.phase % 2) - 1);
          }
        }
      }
    }

    // Update GPU Vertex-Shader Traveling Wind Waves (0.0ms CPU matrix loop — buttery 60 FPS!)
    gpuWindUniforms.uWindTime.value = elapsed;
    gpuWindUniforms.uWindX.value =
      weatherTelemetry.windX * (0.42 + weatherTelemetry.blizzardLevel * 0.55);
    gpuWindUniforms.uWindZ.value =
      weatherTelemetry.windZ * (0.42 + weatherTelemetry.blizzardLevel * 0.55);

    // Rare aerodynamic falling leaves & cherry blossoms (95-165s cooldown, deciduous/blossom biomes only!)
    let leafFormula: string | null = null;
    if (leafAge >= leafDuration) {
      leafCooldown -= delta;
      gpuWindUniforms.uLeafShed.value = THREE.MathUtils.lerp(
        gpuWindUniforms.uLeafShed.value,
        0,
        1 - Math.exp(-delta * 1.4),
      );
      leafFallMesh.visible = false;
      if (leafCooldown <= 0 && leafShedZones.has(zMeta.id)) {
        leafAge = 0;
        leafDuration = 18 + rng() * 8;
        leafCooldown = 140 + rng() * 90;
        leafSpecies =
          zMeta.id === 'bamboo' || zMeta.id === 'willow' || zMeta.id === 'ruins'
            ? 'sakura'
            : zMeta.id === 'birch'
              ? 'birch'
              : zMeta.id === 'waterfall' || zMeta.id === 'quarry'
                ? 'maple'
                : 'woodland';
        const paletteHex =
          leafSpecies === 'sakura'
            ? [0xbd8498, 0x9e6478, 0xcfa0b0]
            : leafSpecies === 'birch'
              ? [0xdfb64a, 0xeed078, 0xc89a38]
              : leafSpecies === 'maple'
                ? [0xc83e2e, 0xe8763e, 0x9e2824]
                : [0xc4a45a, 0x9db488, 0xd8be78];
        gpuWindUniforms.uLeafShedTint.value.setHex(paletteHex[0]);
        for (let i = 0; i < LEAF_FALL_COUNT; i++) {
          const lp = leafParticles[i];
          lp.x = cameraPos.x + (rng() - 0.5) * 28;
          lp.y = cameraPos.y + 1.5 + rng() * 11.5;
          lp.z = cameraPos.z + (rng() - 0.5) * 28;
          lp.vt =
            leafSpecies === 'sakura'
              ? 0.32 + rng() * 0.24
              : 0.48 + rng() * 0.34;
          leafColTmp.setHex(paletteHex[i % paletteHex.length]);
          leafFallMesh.setColorAt(i, leafColTmp);
        }
        if (leafFallMesh.instanceColor) {
          leafFallMesh.instanceColor.needsUpdate = true;
        }
      }
    } else {
      leafAge += delta;
      const env = Math.sin(
        THREE.MathUtils.clamp(leafAge / leafDuration, 0, 1) * Math.PI,
      );
      gpuWindUniforms.uLeafShed.value = env * 0.85;
      leafFallMat.opacity = Math.min(0.88, env * 1.15);
      leafFallMesh.visible = env > 0.03;
      const wx = weatherTelemetry.windX * 0.85;
      const wz = weatherTelemetry.windZ * 0.85;
      for (let i = 0; i < LEAF_FALL_COUNT; i++) {
        const lp = leafParticles[i];
        const pitch = Math.sin(elapsed * lp.freq + lp.phase) * 0.85;
        const roll = Math.cos(elapsed * lp.freq * 0.8 + lp.phase) * 0.65;
        const sinP = Math.sin(pitch);
        lp.x += (wx + Math.cos(elapsed * lp.freq + lp.phase) * lp.amp) * delta;
        lp.z += (wz + Math.sin(elapsed * lp.freq + lp.phase) * lp.amp) * delta;
        lp.y -= lp.vt * (1 - 0.38 * sinP * sinP) * delta;
        lp.yaw += lp.yawRate * delta;

        // Recycle fallen or far-drifted leaves smoothly into the canopy overhead
        const groundY = pathData.getTerrainHeight(lp.x, lp.z) + 0.08;
        if (
          lp.y < groundY ||
          Math.abs(lp.x - cameraPos.x) > 18 ||
          Math.abs(lp.z - cameraPos.z) > 18
        ) {
          lp.x = cameraPos.x + (rng() - 0.5) * 26 - wx * 2.5;
          lp.z = cameraPos.z + (rng() - 0.5) * 26 - wz * 2.5;
          lp.y = cameraPos.y + 6.5 + rng() * 6.5;
        }
        leafDummy.position.set(lp.x, lp.y, lp.z);
        leafDummy.rotation.set(pitch, lp.yaw, roll);
        leafDummy.scale.setScalar(
          lp.scale * (leafSpecies === 'sakura' ? 0.78 : 1.05),
        );
        leafDummy.updateMatrix();
        leafFallMesh.setMatrixAt(i, leafDummy.matrix);
      }
      leafFallMesh.instanceMatrix.needsUpdate = true;
      leafFormula =
        leafSpecies === 'sakura'
          ? 'SAKURA DRIFT · ẏ = −vₜ(1−0.38sin²θ), ẋ = wₓ + A·cos(ωt)'
          : 'LEAF FLUTTER · ẏ = −vₜ(1−0.38sin²θ), ẋ = wₓ + A·cos(ωt)';
    }

    // Fireflies & Wildlife
    fireflySystem.update(
      elapsed,
      delta,
      cameraPos,
      lanternAimPos,
      pulse,
      currentGlowBoost * (1 + Math.min(0.35, stillnessSec * 0.07)),
    );

    const wildlifeFormula = wildlife.update({
      elapsed,
      delta,
      cameraPos,
      cameraForward,
      lanternAimPos,
      stillnessSec,
      onOwlCall,
      onWingRustle,
      onFrogCroak,
      onFrogSplash: (sx, sy, sz) => {
        ecological.splashes.spawnSplash(sx, sy, sz, 0.72);
        if (onWaterSplash) onWaterSplash(0.65);
      },
    });

    const ecologicalFormula = ecological.update({
      elapsed,
      delta,
      cameraPos,
      onWaterSplash,
      onWoodpeckerDrum,
      onBirdCall,
    });

    // Wet-surface specular reflection boost during rain squalls or near bayou/cove!
    const wetness =
      weatherTelemetry.rainLevel * 0.6 +
      (zone === 'bayou' || zone === 'cove' ? 0.35 : 0);
    terrainMat.roughness = THREE.MathUtils.lerp(
      0.92,
      0.36,
      Math.min(1, wetness),
    );
    stepStoneMat.roughness = THREE.MathUtils.lerp(
      0.92,
      0.28,
      Math.min(1, wetness),
    );

    // Live-parameterized 28-biome equations (f1) + live dynamic physics (f2) for top-left HUD!
    const wSpeed = weatherTelemetry.windSpeed.toFixed(1);
    const gustStr = weatherTelemetry.gustFactor.toFixed(2);
    const elevStr = `${cameraPos.y >= 0 ? '+' : ''}${cameraPos.y.toFixed(1)}m`;

    const activeFormulas: string[] = [];
    if (zone === 'bamboo') {
      activeFormulas.push(
        `EULER CANTILEVER · x(y) = δ(y/L)²·²  [δ=1.1m, u=${wSpeed}m/s]`,
      );
      activeFormulas.push(`INTERNODE FLARE · r(y) = r₀+a·e⁻⁽ʸ/ʷ⁾²  [Δy=1.10m]`);
    } else if (zone === 'fungi') {
      activeFormulas.push(
        `GRAY-SCOTT · ∂u/∂t = D∇²u−uv²+F(1−u)  [F=0.037, k=0.060]`,
      );
    } else if (zone === 'ocean') {
      activeFormulas.push(
        `JONSWAP SWELL · η = Σ Aᵢcos(kᵢx−ωᵢt)  [storm=${weatherTelemetry.stormAmp.toFixed(2)}×]`,
      );
      activeFormulas.push(
        `WHALE BREACH · y = v₀t−½gt², J₀(kr)e⁻ᵞᵗ  [g=9.81m/s²]`,
      );
    } else if (zone === 'lagoon') {
      activeFormulas.push(`MANTA WAVE · y = A|x|¹·³sin(kz−ωt)  [ω=3.4rad/s]`);
      activeFormulas.push(
        `OPTICAL CAUSTICS · I_c ∝ |det(J_∇h)|⁻¹  [t=${(elapsed % 60).toFixed(1)}s]`,
      );
    } else if (zone === 'springs') {
      activeFormulas.push(
        `GEYSER OSCILLATOR · T = μ+σξ, y = v₀t−½gt²  [elev=${elevStr}]`,
      );
    } else if (zone === 'ruins') {
      activeFormulas.push(`VOUSSOIR ARCH · r(θ) = R₀−λ·fbm(2p)  [span=4.0m]`);
    } else if (zone === 'seastacks') {
      activeFormulas.push(
        `WAVE-CUT NOTCH · r(y) = r₀(1−0.34e⁻⁽ʸ⁻³⁾²)  [surf=${gustStr}×]`,
      );
    } else if (zone === 'cloudsea') {
      activeFormulas.push(
        `RIDGED MULTIFRACTAL · H = Σ(1−|n|)²·2⁻ᵏ  [elev=${elevStr}]`,
      );
      activeFormulas.push(`CLOUD-SEA · y_c = A·fbm(x−vt, z)  [u=${wSpeed}m/s]`);
    } else if (zone === 'redwood') {
      activeFormulas.push(`FLUTED TRUNK · r(θ) = r₀(1+ε·cos(9θ))  [H=22.0m]`);
      activeFormulas.push(`MIE FOG SHAFT · I(θ) ∝ (1−g²)/(1+g²−2gcosθ)^1.5`);
    } else if (zone === 'caldera') {
      activeFormulas.push(`BUOYANT FLAME · ∂T/∂t+(u·∇)T = κ∇²T−λT  [T=1420K]`);
      activeFormulas.push(`BINGHAM LAVA · v(r) ∝ 1−(r/R)ⁿ  [n=2.4]`);
    } else if (zone === 'willow') {
      activeFormulas.push(`PARABOLIC DRAPE · z(s) = −k·s²  [gust=${gustStr}×]`);
    } else if (zone === 'waterfall') {
      activeFormulas.push(`PLUNGE CASCADE · x = v₀t, y = h₀−½gt²  [H=16.5m]`);
    } else if (zone === 'jungleriver') {
      activeFormulas.push(
        `RIVER MEANDER · θ(s) = θ₀·cos(2πs/L)  [u=${wSpeed}m/s]`,
      );
    } else if (zone === 'saltflats') {
      activeFormulas.push(
        `VORONOI CRUST · d(p) = min‖p−cᵢ‖  [elev=${elevStr}]`,
      );
    } else if (zone === 'quarry') {
      activeFormulas.push(
        `BENCH TERRACE · H(x,z) = Δh·⌊h/Δh⌋ + σ·fbm(p)  [elev=${elevStr}]`,
      );
      activeFormulas.push(`TALUS REPOSE · ‖∇H‖ ≤ tan(θ_r), θ_r = 34°`);
    } else if (zone === 'peaks') {
      activeFormulas.push(
        `HYDRAULIC RIDGE · H = Σ wₖ(1−|n|)²/(1+α‖∇H‖²)  [elev=${elevStr}]`,
      );
    } else if (zone === 'downs' || zone === 'steppe' || zone === 'birch') {
      activeFormulas.push(
        `PHYLLOTAXIS · θₙ = n·137.508°, rₙ = c√n  [vogel spiral]`,
      );
      activeFormulas.push(
        `DOMAIN WARP · f(p) = fbm(p+fbm(p))  [elev=${elevStr}]`,
      );
    } else if (zone === 'moor') {
      activeFormulas.push(
        `RACEME TAPER · s(y) = s₀·e⁻ᵃʸ, θₖ = k·φ  [fibonacci spike]`,
      );
      activeFormulas.push(
        `THOMAS DRIFT · X ~ Σ N(cᵢ, σ²I)  [gust=${gustStr}×]`,
      );
    } else if (zone === 'bayou' || zone === 'clearing') {
      activeFormulas.push(
        `SUPERFORMULA · r(θ) = (|cos(mθ/4)|ⁿ²+|sin(mθ/4)|ⁿ³)^(-1/n₁)`,
      );
      activeFormulas.push(
        `LOTUS WHORLS · βₖ ∈ {24°,50°,74°}, θ = k·φ  [elev=${elevStr}]`,
      );
    } else {
      activeFormulas.push(
        `DOMAIN WARP · f(p) = fbm(p+fbm(p))  [elev=${elevStr}]`,
      );
      activeFormulas.push(`FRACTAL CANOPY · rₙ = r₀·0.66ⁿ  [gust=${gustStr}×]`);
    }
    if (ecologicalFormula) activeFormulas.push(ecologicalFormula);
    else if (wildlifeFormula) activeFormulas.push(wildlifeFormula);
    if (skyVisibility > 0.35) {
      activeFormulas.push(
        `LUNAR PHASE · I = max(0,n·s)·fbm(maria)  [φ=${(phaseAngle % 6.28).toFixed(2)}rad]`,
      );
    }

    if (leafFormula) {
      activeFormulas.unshift(leafFormula);
    }
    if (skyEventStrength > 0.14) {
      activeFormulas.unshift(SKY_EVENT_FORMULAS[skyEventType]);
    }

    // Live-ticking secondary physics equation (f2): active weather PDE OR GPU traveling wind wave!
    const secondaryFormula = weatherTelemetry.activeFormulaLabel
      ? `${weatherTelemetry.activeFormulaLabel}  [|u|=${wSpeed}m/s]`
      : `GPU WIND WAVE · Δp = u·y¹·³⁵sin(kx−ωt)  [vx=${weatherTelemetry.windX >= 0 ? '+' : ''}${weatherTelemetry.windX.toFixed(1)}, vz=${weatherTelemetry.windZ >= 0 ? '+' : ''}${weatherTelemetry.windZ.toFixed(1)}, ${gustStr}×]`;

    const activeFormula = activeFormulas[0];

    // Shooting star
    meteorCooldown -= delta;
    if (meteorCooldown <= 0) {
      meteorAge = 0;
      meteorCooldown = 26 + rng() * 20;
      const az = rng() * Math.PI * 2;
      meteorStart.set(Math.cos(az) * 140, 76 + rng() * 34, Math.sin(az) * 140);
      meteorDir.set(-Math.sin(az) * 52, -16 - rng() * 10, Math.cos(az) * 52);
    }
    if (meteorAge < 1.1) {
      meteorAge += delta;
      const t = meteorAge / 1.1;
      const mPos = meteorGeo.attributes.position as THREE.BufferAttribute;
      const tailT = Math.max(0, t - 0.18);
      mPos.setXYZ(
        0,
        meteorStart.x + meteorDir.x * tailT,
        meteorStart.y + meteorDir.y * tailT,
        meteorStart.z + meteorDir.z * tailT,
      );
      mPos.setXYZ(
        1,
        meteorStart.x + meteorDir.x * t,
        meteorStart.y + meteorDir.y * t,
        meteorStart.z + meteorDir.z * t,
      );
      mPos.needsUpdate = true;
      meteorMat.opacity = Math.sin(t * Math.PI) * 0.95;
    } else {
      meteorMat.opacity = 0;
    }

    // Watchers
    for (const w of watchers) {
      toWatcher.subVectors(w.basePosition, cameraPos);
      const dist = toWatcher.length();
      toWatcher.normalize();
      const lookDot = cameraForward.dot(toWatcher);
      const directStare = THREE.MathUtils.smoothstep(lookDot, 0.87, 0.97);
      const peripheral =
        THREE.MathUtils.smoothstep(lookDot, 0.35, 0.78) *
        (1 - directStare * 0.85);
      const presence = THREE.MathUtils.clamp(
        (0.15 + unease * 0.95) * (1 - directStare * w.shyness * 0.85),
        0,
        1,
      );
      w.group.position.set(
        w.basePosition.x,
        w.basePosition.y - directStare * 1.35 * w.shyness,
        w.basePosition.z,
      );
      w.group.lookAt(cameraPos.x, w.group.position.y + 1.8, cameraPos.z);
      const distFade = THREE.MathUtils.clamp(1 - (dist - 12) / 34, 0, 1);
      w.bodyMaterial.opacity = presence * distFade * 0.92;
      w.eyeMaterial.opacity = THREE.MathUtils.clamp(
        (0.15 + peripheral * 0.85) * unease * distFade,
        0,
        0.95,
      );
      w.group.visible = w.bodyMaterial.opacity > 0.03;
    }

    return {
      weather: weatherTelemetry,
      activeFormula,
      activeFormulas,
      secondaryFormula,
      psychedelicStrength,
      anomalyVisible,
    };
  };

  // CRITICAL: Three.js frustum-culls InstancedMeshes & dynamically mutated Points/Lines
  // against their initial bounding sphere at (0,0,0)! Disabling frustumCulled ensures all 28 biomes,
  // snow/rain/blizzard particles, fireflies, volcanic sparks, midges & meteors render reliably!
  scene.traverse((obj) => {
    const anyObj = obj as THREE.Object3D & {
      isInstancedMesh?: boolean;
      isPoints?: boolean;
      isLine?: boolean;
    };
    if (anyObj.isInstancedMesh || anyObj.isPoints || anyObj.isLine) {
      obj.frustumCulled = false;
    }
  });

  const dispose = () => {
    for (const item of disposables) item.dispose();
  };

  return {
    scene,
    fog,
    lanternLight,
    lanternTarget,
    moonMesh,
    haloMesh,
    skyMaterial,
    waterMirror,
    watchers,
    mutateSector,
    setTargetWeather,
    update,
    dispose,
  };
}
