import * as THREE from 'three';
import { createGlyphAtlas } from './asciiShader';
import { ZONE_LIST } from './types';

export interface MapReliefInput {
  cols: number;
  rows: number;
  seaLevel: number;
  elevGrid: Float32Array;
  zoneGrid: Int8Array;
  isTrueOcean: Uint8Array;
  isLakeOrRiver: Uint8Array;
  currentNodeU: number; // 0..1
  currentNodeV: number; // 0..1
  calderaU: number;
  calderaV: number;
  lagoonU: number;
  lagoonV: number;
}

export interface MapProjectedNode {
  x: number;
  y: number;
  visible: boolean;
}

/** Natural nocturnal earth/foliage/stone biome palettes for the 3D relief sculpture */
const NATURAL_BIOME_PALETTE: Record<string, [string, string]> = {
  pines: ['#204432', '#4c7c5e'],
  clearing: ['#2c5236', '#668f5e'],
  downs: ['#385a3a', '#7c9c64'],
  peaks: ['#4c5c68', '#b8ccd8'],
  cloudsea: ['#586c7c', '#c6dae6'],
  glacier: ['#5c7e96', '#cfe8f6'],
  springs: ['#466668', '#8ab8b4'],
  caldera: ['#2a2020', '#7c4230'],
  canyon: ['#6e4832', '#b8825a'],
  dunes: ['#7c6444', '#c4a678'],
  saltflats: ['#7a8488', '#cfd8dc'],
  steppe: ['#5e5834', '#a6985e'],
  moor: ['#464252', '#867892'],
  birch: ['#4a5e40', '#c8b472'],
  bamboo: ['#24523c', '#5ea678'],
  redwood: ['#3a3c2a', '#8c5c42'],
  fungi: ['#32484e', '#6ea298'],
  cavern: ['#2c343e', '#68788a'],
  ruins: ['#405248', '#8a9e92'],
  willow: ['#2c5442', '#6ea082'],
  bayou: ['#284434', '#5c7c60'],
  cove: ['#3e5c5a', '#8ab0a8'],
  seastacks: ['#3c4a52', '#7e9098'],
  watchers: ['#243430', '#58746a'],
  ocean: ['#14283e', '#3c6c8c'],
  jungleriver: ['#1e4c36', '#4c8e64'],
  lagoon: ['#1e666e', '#5cbcb8'],
  waterfall: ['#2a5256', '#72a8ae'],
  quarry: ['#4c5458', '#98a2a6'],
};

const RELIEF_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aColorPrimary;
  attribute vec3 aColorAccent;
  attribute float aZoneId;
  attribute float aWaterMask; // 0 = land, 1 = river/lake, 2 = ocean
  attribute float aElev;

  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec3 vColorPrimary;
  varying vec3 vColorAccent;
  varying float vZoneId;
  varying float vWaterMask;
  varying float vElev;

  void main() {
    vUv = uv;
    vColorPrimary = aColorPrimary;
    vColorAccent = aColorAccent;
    vZoneId = aZoneId;
    vWaterMask = aWaterMask;
    vElev = aElev;

    vec3 pos = position;

    // Gentle 3D ocean swell displacement on the heightfield itself (3 incommensurate directions!)
    if (aWaterMask > 1.5) {
      float w1 = sin(pos.x * 0.85 + pos.z * 0.42 - uTime * 1.15) * 0.09;
      float w2 = sin(pos.x * -0.52 + pos.z * 0.96 - uTime * 0.82 + 1.7) * 0.07;
      float w3 = cos(pos.x * 1.35 - pos.z * 0.88 - uTime * 1.48) * 0.04;
      pos.y += w1 + w2 + w3;
    }

    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const RELIEF_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uSeaLevel;
  uniform float uHoverZone;
  uniform float uCurrentZone;
  uniform vec2 uCurrentUv;
  uniform vec2 uCalderaUv;
  uniform vec2 uLagoonUv;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec3 vColorPrimary;
  varying vec3 vColorAccent;
  varying float vZoneId;
  varying float vWaterMask;
  varying float vElev;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
      mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = rot * p * 2.03;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 N = normalize(vNormal);
    vec3 moonDir = normalize(vec3(0.48, 0.78, -0.38));
    float diff = max(0.0, dot(N, moonDir));
    float rim = pow(1.0 - max(0.0, N.y), 2.2) * 0.38;

    vec3 col;

    if (vWaterMask > 1.5) {
      // Non-uniform, multi-directional Gerstner/fBM ocean swells + shallow whitecaps + drifting squalls
      vec2 p = vWorldPos.xz;
      float warp = fbm(p * 0.18 + vec2(uTime * 0.08, -uTime * 0.05));
      float s1 = sin(dot(p, vec2(0.75, 0.38)) + warp * 3.2 - uTime * 1.15);
      float s2 = sin(dot(p, vec2(-0.44, 0.86)) - warp * 2.4 - uTime * 0.78);
      float s3 = sin(dot(p, vec2(1.12, -0.64)) + warp * 1.8 - uTime * 1.52);
      float swell = (s1 * 0.45 + s2 * 0.35 + s3 * 0.20) * 0.5 + 0.5;

      // Drifting oceanic storm squall patches
      float squall = smoothstep(0.56, 0.86, fbm(p * 0.09 + vec2(-uTime * 0.06, uTime * 0.04)));
      float shelf = smoothstep(uSeaLevel - 0.14, uSeaLevel, vElev);

      vec3 deepSea = vec3(0.06, 0.13, 0.22);
      vec3 midSea = vec3(0.14, 0.30, 0.44);
      vec3 foam = vec3(0.58, 0.76, 0.84);

      col = mix(deepSea, midSea, shelf * 0.65 + swell * 0.42);
      float crest = smoothstep(0.70, 0.95, swell + squall * 0.22);
      float shoreFoam = smoothstep(uSeaLevel - 0.045, uSeaLevel, vElev) * (0.42 + 0.52 * swell);
      col = mix(col, foam, clamp(crest * 0.42 + shoreFoam * 0.58, 0.0, 0.86));
      col *= 0.74 + 0.40 * diff;
    } else if (vWaterMask > 0.5) {
      // Flowing inland rivers & lakes with organic fBM current shimmer
      float flow = fbm(vWorldPos.xz * 0.95 + vec2(0.0, -uTime * 0.85));
      col = mix(vec3(0.14, 0.36, 0.48), vec3(0.42, 0.72, 0.80), flow);
    } else {
      // 3D Moonlit Natural Relief Terrain with subtle topographic contour lines
      float landH = clamp((vElev - uSeaLevel) / max(0.01, 1.0 - uSeaLevel), 0.0, 1.0);
      vec3 baseCol = mix(vColorPrimary * 0.86, vColorAccent, landH * 0.52 + rim * 0.6);

      // Natural alpine granite & snow crest tint on the highest ridges
      if (landH > 0.74) {
        baseCol = mix(baseCol, vec3(0.80, 0.88, 0.94), smoothstep(0.74, 0.95, landH) * 0.72);
      }

      // 3D Moonlight hillshading
      col = baseCol * (0.36 + 0.84 * diff) + vColorAccent * rim * 0.22;

      // Subtle engraved topographic contour lines derived directly from 3D height
      float contourFreq = 8.5;
      float fCont = fract(vElev * contourFreq);
      float contLine = 1.0 - smoothstep(0.0, 0.065, min(fCont, 1.0 - fCont));
      col = mix(col, mix(vColorAccent, vec3(0.90, 0.95, 0.96), 0.25), contLine * 0.34);

      // Restrained convective fBM magma veins near Caldera
      float dCaldera = length(vUv - uCalderaUv);
      if (dCaldera < 0.075) {
        float calMask = smoothstep(0.075, 0.014, dCaldera);
        vec2 mp = vWorldPos.xz * 0.65;
        float veinA = fbm(mp + vec2(uTime * 0.14, -uTime * 0.09));
        float veinB = fbm(mp * 1.9 - vec2(uTime * 0.11, uTime * 0.16));
        float crack = smoothstep(0.46, 0.80, 1.0 - abs(veinA - veinB) * 3.4);
        float flare = pow(max(0.0, sin(uTime * 0.73) * sin(uTime * 1.19 + 1.4)), 4.0);
        vec3 basalt = vec3(0.14, 0.09, 0.08);
        vec3 magma = mix(vec3(0.88, 0.32, 0.12), vec3(1.0, 0.74, 0.34), clamp(crack + flare * 0.55, 0.0, 1.0));
        col = mix(col, mix(basalt, magma, clamp(crack * 0.82 + flare * 0.35, 0.0, 1.0)), calMask);
      }

      // Soft turquoise shoal caustics near Coral Lagoon
      float dLagoon = length(vUv - uLagoonUv);
      if (dLagoon < 0.07) {
        float lagMask = smoothstep(0.07, 0.01, dLagoon);
        float cWave = abs(sin(vWorldPos.x * 2.1 + uTime * 1.3) * cos(vWorldPos.z * 2.3 - uTime * 1.1));
        col += vec3(0.18, 0.64, 0.68) * smoothstep(0.58, 0.95, cWave) * lagMask * 0.32;
      }

      // Drifting high-altitude cloud wisps breathing softly across ridges
      float cloud = smoothstep(0.68, 0.92, fbm(vWorldPos.xz * 0.14 + vec2(-uTime * 0.12, uTime * 0.04)));
      col = mix(col, vec3(0.68, 0.78, 0.86), cloud * smoothstep(0.48, 0.86, landH) * 0.24);
    }

    // Highlight hovered biome territory cleanly
    if (uHoverZone >= -0.5 && abs(vZoneId - uHoverZone) < 0.35) {
      col = mix(col, vec3(0.92, 1.0, 0.96), 0.32);
    } else if (abs(vZoneId - uCurrentZone) < 0.35) {
      col *= 1.14;
    }

    // Pulsing current-location beacon ring on the 3D terrain
    float dCur = length(vUv - uCurrentUv);
    float ringR = 0.012 + fract(uTime * 0.38) * 0.026;
    float beaconRing = exp(-pow((dCur - ringR) / 0.0045, 2.0)) * (1.0 - fract(uTime * 0.38));
    float beaconCore = smoothstep(0.012, 0.004, dCur);
    col = mix(col, vec3(1.0, 1.0, 1.0), clamp(beaconCore * 0.95 + beaconRing * 0.85, 0.0, 1.0));

    gl_FragColor = vec4(col, 1.0);
  }
`;

const MAP_POST_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const MAP_POST_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D tScene;
  uniform sampler2D tGlyphs;
  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uCellSize;
  uniform vec2 uRippleOrigin;
  uniform float uRippleRadius;
  uniform float uRippleAmp;

  varying vec2 vUv;

  float bayer4x4(vec2 p) {
    int x = int(mod(p.x, 4.0));
    int y = int(mod(p.y, 4.0));
    int idx = y * 4 + x;
    if (idx == 0) return 0.0 / 16.0;
    if (idx == 1) return 8.0 / 16.0;
    if (idx == 2) return 2.0 / 16.0;
    if (idx == 3) return 10.0 / 16.0;
    if (idx == 4) return 12.0 / 16.0;
    if (idx == 5) return 4.0 / 16.0;
    if (idx == 6) return 14.0 / 16.0;
    if (idx == 7) return 6.0 / 16.0;
    if (idx == 8) return 3.0 / 16.0;
    if (idx == 9) return 11.0 / 16.0;
    if (idx == 10) return 1.0 / 16.0;
    if (idx == 11) return 9.0 / 16.0;
    if (idx == 12) return 15.0 / 16.0;
    if (idx == 13) return 7.0 / 16.0;
    if (idx == 14) return 13.0 / 16.0;
    return 5.0 / 16.0;
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float sampleGlyph(float charIndex, vec2 cellUv) {
    float cols = 32.0;
    float rows = 16.0;
    float col = mod(charIndex, cols);
    float row = floor(charIndex / cols);
    vec2 uvInCell = vec2(cellUv.x, 1.0 - cellUv.y);
    vec2 atlasUv = (vec2(col, row) + uvInCell) / vec2(cols, rows);
    return texture2D(tGlyphs, atlasUv).r;
  }

  void main() {
    vec2 frag = gl_FragCoord.xy;
    float cellSize = max(7.0, uCellSize);
    vec2 rawCell = floor(frag / cellSize);
    vec2 cellUv = fract(frag / cellSize);
    vec2 sampleUv = (rawCell + 0.5) * cellSize / uResolution;
    float aspect = uResolution.x / uResolution.y;

    // Subtle pre-ASCII concentric ripple through the 3D relief map (stationary ASCII grid!)
    if (uRippleAmp > 0.0002) {
      vec2 dRip = (sampleUv - uRippleOrigin) * vec2(aspect, 1.0);
      float rRip = length(dRip);
      float ringEnv = exp(-pow((rRip - uRippleRadius) / 0.14, 2.0));
      float wave = sin((rRip - uRippleRadius) * 40.0) * ringEnv * uRippleAmp;
      vec2 dirRip = rRip > 0.001 ? dRip / rRip : vec2(0.0);
      sampleUv += dirRip * wave / vec2(aspect, 1.0);
    }
    sampleUv = clamp(sampleUv, 0.002, 0.998);

    vec2 tap = (cellSize * 0.35) / uResolution;
    vec3 sL = texture2D(tScene, clamp(sampleUv + vec2(-tap.x, 0.0), 0.001, 0.999)).rgb;
    vec3 sR = texture2D(tScene, clamp(sampleUv + vec2( tap.x, 0.0), 0.001, 0.999)).rgb;
    vec3 sD = texture2D(tScene, clamp(sampleUv + vec2(0.0, -tap.y), 0.001, 0.999)).rgb;
    vec3 sU = texture2D(tScene, clamp(sampleUv + vec2(0.0,  tap.y), 0.001, 0.999)).rgb;
    vec3 rgb = (sL + sR + sD + sU) * 0.25;

    float lL = dot(sL, vec3(0.299, 0.587, 0.114));
    float lR = dot(sR, vec3(0.299, 0.587, 0.114));
    float lD = dot(sD, vec3(0.299, 0.587, 0.114));
    float lU = dot(sU, vec3(0.299, 0.587, 0.114));
    float lum = pow(clamp((lL + lR + lD + lU) * 0.25, 0.0, 1.0), 0.80);

    float bayer = bayer4x4(rawCell) - 0.5;
    float dithered = clamp(lum + bayer * 0.26, 0.0, 1.0);

    float glyphIdx = dithered < 0.04 ? 0.0 : floor(clamp(dithered * 31.999, 1.0, 31.0));

    // Directional 3D ridge & contour strokes from Sobel gradient (slots 32..47)
    float gx = lR - lL;
    float gy = lU - lD;
    float edgeMag = length(vec2(gx, gy));
    if (glyphIdx > 0.5 && edgeMag > 0.065 && dithered > 0.14) {
      float absGx = abs(gx);
      float absGy = abs(gy);
      if (absGx > absGy * 1.6) glyphIdx = dithered > 0.45 ? 38.0 : 37.0;
      else if (absGy > absGx * 1.6) glyphIdx = dithered > 0.45 ? 35.0 : 32.0;
      else if (gx * gy > 0.0) glyphIdx = 42.0;
      else glyphIdx = 43.0;
    } else if (glyphIdx > 2.5 && hash12(rawCell * 1.9 + 5.1) < 0.18) {
      // Subtle multi-script cartographic accents from our 512-slot atlas (Braille/East Asian/Greek)
      float bank = mod(floor(rawCell.x * 0.04 + rawCell.y * 0.04), 3.0);
      float step24 = floor(clamp(dithered * 23.999, 1.0, 23.0));
      glyphIdx = 256.0 + (bank == 0.0 ? 0.0 : bank == 1.0 ? 24.0 : 96.0) + step24;
    }

    float mask = sampleGlyph(glyphIdx, cellUv);
    vec3 bg = vec3(0.016, 0.031, 0.055);
    vec3 fg = clamp(rgb * 1.32, 0.0, 1.0);
    vec3 outCol = mix(bg, fg, mask);

    vec2 centered = vUv - 0.5;
    outCol *= clamp(1.0 - dot(centered, centered) * 0.65, 0.45, 1.0);
    gl_FragColor = vec4(outCol, 1.0);
  }
`;

export class Map3DRenderer {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private rt: THREE.WebGLRenderTarget;
  private postScene: THREE.Scene;
  private postCamera: THREE.OrthographicCamera;
  private postMaterial: THREE.ShaderMaterial;
  private reliefMaterial: THREE.ShaderMaterial;
  private reliefMesh: THREE.Mesh;
  private glyphAtlas: THREE.CanvasTexture;

  private rafId: number | null = null;
  private disposed = false;
  private startTime = performance.now();
  private lastTime = performance.now();

  private targetAzimuth = 0.0;
  private smoothAzimuth = 0.0;
  private targetPolar = 0.68; // ~39° oblique tabletop sculpture angle
  private smoothPolar = 0.68;
  private targetRadius = 26.5;
  private smoothRadius = 26.5;
  private cssWidth = 1280;
  private cssHeight = 800;
  private plinthMesh!: THREE.Mesh;
  private tableMesh!: THREE.Mesh;
  private projNodes: { u: number; v: number; y: number }[] = [];
  private onFrameProject?: (
    projected: MapProjectedNode[],
    azimuthRad: number,
  ) => void;
  private projectedScratch: MapProjectedNode[] = [];

  private rippleCooldown = 9.0 + Math.random() * 8.0;
  private rippleAge = 999;
  private rippleDuration = 3.4;
  private rippleOriginX = 0.5;
  private rippleOriginY = 0.5;

  constructor(canvas: HTMLCanvasElement, input: MapReliefInput) {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    const initRadius = width < height ? 34.0 : 26.5;
    this.targetRadius = initRadius;
    this.smoothRadius = initRadius;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#04080e');

    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.5, 120);
    this.camera.position.set(0, 26.8, 1.8);
    this.camera.lookAt(0, 0, 0);

    const rtW = Math.max(2, Math.floor(width * 0.5));
    const rtH = Math.max(2, Math.floor(height * 0.5));
    this.rt = new THREE.WebGLRenderTarget(rtW, rtH, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });

    this.glyphAtlas = createGlyphAtlas();

    const { geometry, material } = this.buildReliefMesh(input, width / height);
    this.reliefMaterial = material;
    this.reliefMesh = new THREE.Mesh(geometry, material);
    this.scene.add(this.reliefMesh);

    // Sculpted geological plinth slab + subtle dark tabletop rim underneath the relief map
    const plinthGeo = new THREE.BoxGeometry(
      this.planeW + 0.32,
      1.25,
      this.planeH + 0.32,
    );
    const plinthMat = new THREE.MeshBasicMaterial({ color: 0x10181d });
    this.plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
    this.plinthMesh.position.set(0, -0.66, 0);
    this.scene.add(this.plinthMesh);

    const tableGeo = new THREE.PlaneGeometry(
      this.planeW * 2.4,
      this.planeH * 2.4,
    );
    tableGeo.rotateX(-Math.PI * 0.5);
    const tableMat = new THREE.MeshBasicMaterial({ color: 0x060a0e });
    this.tableMesh = new THREE.Mesh(tableGeo, tableMat);
    this.tableMesh.position.set(0, -1.32, 0);
    this.scene.add(this.tableMesh);

    this.cssWidth = width;
    this.cssHeight = height;

    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.postScene = new THREE.Scene();
    this.postMaterial = new THREE.ShaderMaterial({
      vertexShader: MAP_POST_VERTEX_SHADER,
      fragmentShader: MAP_POST_FRAGMENT_SHADER,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tScene: { value: this.rt.texture },
        tGlyphs: { value: this.glyphAtlas },
        uResolution: { value: new THREE.Vector2(width * dpr, height * dpr) },
        uTime: { value: 0 },
        uCellSize: { value: 8.5 * dpr },
        uRippleOrigin: { value: new THREE.Vector2(0.5, 0.5) },
        uRippleRadius: { value: 0 },
        uRippleAmp: { value: 0 },
      },
    });
    this.postScene.add(
      new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMaterial),
    );

    this.loop(performance.now());
  }

  private planeW = 24;
  private planeH = 18.2;
  private raycaster = new THREE.Raycaster();
  private pickPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.35);
  private pickHit = new THREE.Vector3();
  private projTmp = new THREE.Vector3();
  private ndcTmp = new THREE.Vector2();

  private buildReliefMesh(input: MapReliefInput, aspect: number) {
    const segX = Math.min(160, input.cols - 1);
    const segY = Math.min(90, input.rows - 1);
    const planeH = 18.2;
    const planeW = planeH * Math.max(1.15, Math.min(2.1, aspect));
    this.planeW = planeW;
    this.planeH = planeH;

    const geometry = new THREE.PlaneGeometry(planeW, planeH, segX, segY);
    geometry.rotateX(-Math.PI / 2);

    const pos = geometry.attributes.position as THREE.BufferAttribute;
    const vertCount = pos.count;
    const colorsP = new Float32Array(vertCount * 3);
    const colorsA = new Float32Array(vertCount * 3);
    const zoneIds = new Float32Array(vertCount);
    const waterMasks = new Float32Array(vertCount);
    const elevs = new Float32Array(vertCount);

    const tmpP = new THREE.Color();
    const tmpA = new THREE.Color();

    for (let vy = 0; vy <= segY; vy++) {
      const r = Math.min(
        input.rows - 1,
        Math.round((vy / segY) * (input.rows - 1)),
      );
      for (let vx = 0; vx <= segX; vx++) {
        const c = Math.min(
          input.cols - 1,
          Math.round((vx / segX) * (input.cols - 1)),
        );
        const vi = vy * (segX + 1) + vx;
        const gi = r * input.cols + c;

        const e = input.elevGrid[gi];
        const z = input.zoneGrid[gi];
        const isOcean = input.isTrueOcean[gi] === 1;
        const isRiv = input.isLakeOrRiver[gi] === 1;

        elevs[vi] = e;
        zoneIds[vi] = z;
        waterMasks[vi] = isOcean ? 2 : isRiv ? 1 : 0;

        if (isOcean) {
          pos.setY(vi, 0.0);
          tmpP.set('#1c4d84');
          tmpA.set('#72c4ff');
        } else {
          const landH = Math.max(
            0,
            (e - input.seaLevel) / Math.max(0.01, 1 - input.seaLevel),
          );
          const reliefY = isRiv
            ? Math.max(0.05, Math.pow(landH, 1.2) * 1.8 - 0.12)
            : 0.14 + Math.pow(landH, 1.2) * 2.55;
          pos.setY(vi, reliefY);

          const meta = ZONE_LIST[Math.max(0, z)] ?? ZONE_LIST[0];
          const nat = NATURAL_BIOME_PALETTE[meta.id];
          tmpP.set(nat ? nat[0] : meta.mapColorPrimary);
          tmpA.set(nat ? nat[1] : meta.mapColorAccent);
        }

        colorsP[vi * 3] = tmpP.r;
        colorsP[vi * 3 + 1] = tmpP.g;
        colorsP[vi * 3 + 2] = tmpP.b;
        colorsA[vi * 3] = tmpA.r;
        colorsA[vi * 3 + 1] = tmpA.g;
        colorsA[vi * 3 + 2] = tmpA.b;
      }
    }

    geometry.setAttribute(
      'aColorPrimary',
      new THREE.BufferAttribute(colorsP, 3),
    );
    geometry.setAttribute(
      'aColorAccent',
      new THREE.BufferAttribute(colorsA, 3),
    );
    geometry.setAttribute('aZoneId', new THREE.BufferAttribute(zoneIds, 1));
    geometry.setAttribute(
      'aWaterMask',
      new THREE.BufferAttribute(waterMasks, 1),
    );
    geometry.setAttribute('aElev', new THREE.BufferAttribute(elevs, 1));
    geometry.computeVertexNormals();

    const material = new THREE.ShaderMaterial({
      vertexShader: RELIEF_VERTEX_SHADER,
      fragmentShader: RELIEF_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uSeaLevel: { value: input.seaLevel },
        uHoverZone: { value: -2.0 },
        uCurrentZone: { value: 0.0 },
        uCurrentUv: {
          value: new THREE.Vector2(input.currentNodeU, 1 - input.currentNodeV),
        },
        uCalderaUv: {
          value: new THREE.Vector2(input.calderaU, 1 - input.calderaV),
        },
        uLagoonUv: {
          value: new THREE.Vector2(input.lagoonU, 1 - input.lagoonV),
        },
      },
    });

    return { geometry, material };
  }

  setState(hoveredZone: number | null, currentZoneIndex: number) {
    this.reliefMaterial.uniforms.uHoverZone.value =
      hoveredZone === null ? -2.0 : hoveredZone;
    this.reliefMaterial.uniforms.uCurrentZone.value = currentZoneIndex;
  }

  /** Smoothly orbits the 3D tabletop sculpture (free 360° spin + oblique tilt) */
  orbitBy(dAzimuth: number, dPolar: number) {
    this.targetAzimuth += dAzimuth;
    this.targetPolar = THREE.MathUtils.clamp(
      this.targetPolar + dPolar,
      0.28,
      1.14,
    );
  }

  /** Smoothly zooms closer/farther from the 3D tabletop sculpture */
  zoomBy(dRadius: number) {
    this.targetRadius = THREE.MathUtils.clamp(
      this.targetRadius + dRadius,
      14.5,
      36.0,
    );
  }

  /** Resets smoothly to north-up tabletop sculpture angle */
  resetView() {
    this.targetAzimuth = 0;
    this.targetPolar = 0.68;
    this.targetRadius = this.cssWidth < this.cssHeight ? 34.0 : 26.5;
  }

  /** Registers 3D node positions to be projected into screen CSS pixels every frame (zero React re-renders!) */
  setFrameProjector(
    nodes: { u: number; v: number; elev: number; seaLevel: number }[],
    callback: (projected: MapProjectedNode[], azimuthRad: number) => void,
  ) {
    this.projNodes = nodes.map((nd) => {
      const landH = Math.max(
        0,
        (nd.elev - nd.seaLevel) / Math.max(0.01, 1 - nd.seaLevel),
      );
      const y =
        nd.elev < nd.seaLevel ? 0.12 : 0.25 + Math.pow(landH, 1.2) * 2.55;
      return { u: nd.u, v: nd.v, y };
    });
    this.projectedScratch = nodes.map(() => ({ x: 0, y: 0, visible: true }));
    this.onFrameProject = callback;
  }

  /** True 3D raycast picking onto the orbiting relief sculpture (zero parallax drift!) */
  pickUvAtNdc(ndcX: number, ndcY: number): { u: number; v: number } | null {
    this.camera.updateMatrixWorld();
    this.ndcTmp.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.ndcTmp, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.pickPlane, this.pickHit);
    if (!hit) return null;
    const u = (hit.x + this.planeW * 0.5) / this.planeW;
    const v = (hit.z + this.planeH * 0.5) / this.planeH;
    if (u < 0 || u > 1 || v < 0 || v > 1) return null;
    return { u, v };
  }

  resize(width: number, height: number) {
    if (this.disposed || width <= 0 || height <= 0) return;
    this.cssWidth = width;
    this.cssHeight = height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.rt.setSize(
      Math.max(2, Math.floor(width * 0.5)),
      Math.max(2, Math.floor(height * 0.5)),
    );
    this.postMaterial.uniforms.uResolution.value.set(width * dpr, height * dpr);
    this.postMaterial.uniforms.uCellSize.value = 8.5 * dpr;
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    // Auto-sync canvas CSS size every frame (guarantees 3D projection & pins never desync on mobile!)
    const cw = this.renderer.domElement.clientWidth;
    const ch = this.renderer.domElement.clientHeight;
    if (cw > 0 && ch > 0 && (cw !== this.cssWidth || ch !== this.cssHeight)) {
      this.resize(cw, ch);
    }

    const delta = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const elapsed = (now - this.startTime) * 0.001;

    // Smooth damped spherical turntable orbit around the 3D relief sculpture
    const lerpK = 1 - Math.exp(-delta * 8.0);
    this.smoothAzimuth = THREE.MathUtils.lerp(
      this.smoothAzimuth,
      this.targetAzimuth,
      lerpK,
    );
    this.smoothPolar = THREE.MathUtils.lerp(
      this.smoothPolar,
      this.targetPolar,
      lerpK,
    );
    this.smoothRadius = THREE.MathUtils.lerp(
      this.smoothRadius,
      this.targetRadius,
      lerpK,
    );

    const sinP = Math.sin(this.smoothPolar);
    const cosP = Math.cos(this.smoothPolar);
    this.camera.position.set(
      Math.sin(this.smoothAzimuth) * sinP * this.smoothRadius,
      cosP * this.smoothRadius,
      Math.cos(this.smoothAzimuth) * sinP * this.smoothRadius,
    );
    this.camera.lookAt(0, 0.3, 0);
    this.camera.updateMatrixWorld();

    // Project every biome's 3D terrain peak into CSS screen pixels at 60fps (zero React re-renders!)
    if (this.onFrameProject && this.projNodes.length > 0) {
      for (let i = 0; i < this.projNodes.length; i++) {
        const pn = this.projNodes[i];
        this.projTmp.set(
          (pn.u - 0.5) * this.planeW,
          pn.y + 0.35,
          (pn.v - 0.5) * this.planeH,
        );
        this.projTmp.project(this.camera);
        const sx = (this.projTmp.x * 0.5 + 0.5) * this.cssWidth;
        const sy = (-this.projTmp.y * 0.5 + 0.5) * this.cssHeight;
        const vis =
          this.projTmp.z >= -1 &&
          this.projTmp.z <= 1 &&
          sx > 16 &&
          sx < this.cssWidth - 16 &&
          sy > 46 &&
          sy < this.cssHeight - 58;
        this.projectedScratch[i].x = sx;
        this.projectedScratch[i].y = sy;
        this.projectedScratch[i].visible = vis;
      }
      this.onFrameProject(this.projectedScratch, this.smoothAzimuth);
    }

    // Occasional subtle concentric pre-ASCII ripple across the 3D relief map
    this.rippleCooldown -= delta;
    if (this.rippleCooldown <= 0) {
      this.rippleCooldown = 14.0 + Math.random() * 12.0;
      this.rippleAge = 0;
      this.rippleOriginX = 0.25 + Math.random() * 0.5;
      this.rippleOriginY = 0.25 + Math.random() * 0.5;
    }
    let ripAmp = 0;
    let ripRad = 0;
    if (this.rippleAge < this.rippleDuration) {
      this.rippleAge += delta;
      const t = THREE.MathUtils.clamp(
        this.rippleAge / this.rippleDuration,
        0,
        1,
      );
      const s = Math.sin(t * Math.PI);
      ripAmp = s * s * 0.008;
      ripRad = t * 1.35;
    }

    this.reliefMaterial.uniforms.uTime.value = elapsed;
    this.postMaterial.uniforms.uTime.value = elapsed;
    (this.postMaterial.uniforms.uRippleOrigin.value as THREE.Vector2).set(
      this.rippleOriginX,
      this.rippleOriginY,
    );
    this.postMaterial.uniforms.uRippleRadius.value = ripRad;
    this.postMaterial.uniforms.uRippleAmp.value = ripAmp;

    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCamera);
  };

  dispose() {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.reliefMesh.geometry.dispose();
    this.reliefMaterial.dispose();
    this.plinthMesh.geometry.dispose();
    (this.plinthMesh.material as THREE.Material).dispose();
    this.tableMesh.geometry.dispose();
    (this.tableMesh.material as THREE.Material).dispose();
    this.postMaterial.dispose();
    this.glyphAtlas.dispose();
    this.rt.dispose();
    this.renderer.dispose();
  }
}
