import * as THREE from 'three';
import { createForestPath, ForestPathData } from './path';
import { buildForestWorld, ForestWorld } from './sceneBuilder';
import {
  createAsciiPostMaterial,
  createGlyphAtlas,
  createTemporalBlendMaterial,
} from './asciiShader';
import { WordField } from './words';
import { HudGrid, HudHoverTarget } from './hudGrid';
import { ForestAudioEngine } from './audioEngine';
import {
  ForestHudState,
  ForestZone,
  getProceduralZoneName,
  randomizeBiomeOrder,
  WEATHER_LIST,
  WEATHER_MOODS,
  WeatherMood,
  ZONE_COUNT,
  ZONE_LIST,
} from './types';

export const HUD_CELL_CSS_DESKTOP = 9.5;
export const HUD_CELL_CSS_COMPACT = 7.5;
export const COMPACT_BREAKPOINT_PX = 640;

function getZoneScriptBank(zone: ForestZone): number {
  switch (zone) {
    case 'bamboo':
    case 'waterfall':
    case 'peaks':
    case 'willow':
    case 'caldera':
    case 'birch':
      return 1; // East Asian nature strokes (24 steps)
    case 'clearing':
    case 'ruins':
    case 'saltflats':
    case 'cavern':
    case 'cloudsea':
    case 'glacier':
      return 2; // Greek & mathematical (24 steps)
    case 'watchers':
    case 'pines':
    case 'redwood':
    case 'bayou':
    case 'jungleriver':
      return 3; // Cyrillic & timber grain (24 steps)
    case 'downs':
    case 'steppe':
    case 'moor':
    case 'fungi':
      return 4; // Hangul Jamo & geometric (24 steps)
    case 'ocean':
    case 'cove':
    case 'seastacks':
    case 'dunes':
    case 'lagoon':
      return 5; // Braille stipple & Nordic Runes (24 steps)
    case 'canyon':
    case 'springs':
    case 'quarry':
      return 6; // Calligraphic & structural strokes (24 steps)
    default:
      return 0;
  }
}

const BASE_FOG_DENSITY = 0.0104;
const BASE_WALK_SPEED = 0.62; // Unhurried exploration pace across the grand 28-biome loop
const BASE_WIND = 0.85;
const BASE_UNEASE = 0.4;

export class ForestEngine {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private camera: THREE.PerspectiveCamera;

  private sceneRT: THREE.WebGLRenderTarget;
  private temporalRTA: THREE.WebGLRenderTarget;
  private temporalRTB: THREE.WebGLRenderTarget;
  private temporalFlip = false;
  private isFirstFrame = true;

  private temporalScene: THREE.Scene;
  private temporalMaterial: THREE.ShaderMaterial;

  private postScene: THREE.Scene;
  private postCamera: THREE.OrthographicCamera;
  private postMaterial: THREE.ShaderMaterial;
  private glyphAtlas: THREE.CanvasTexture;
  private wordField: WordField;
  private hudGrid: HudGrid;
  private audio: ForestAudioEngine;

  private pathData: ForestPathData;
  private world: ForestWorld;
  private onHudUpdate?: (state: ForestHudState) => void;

  private rafId: number | null = null;
  private lastTime = 0;
  private elapsed = 0;

  // Walk & generative loop state
  private hasEntered = false;
  private isPlaying = false;
  private speedEase = 0;
  private progress = 0.02;
  private loopCount = 0;
  private nameSeed = Math.floor(Math.random() * 99991);
  private lastSector = 0;
  private mutationSeed = 1337;
  private weather: WeatherMood = 'moonlit-mist';
  private currentRain = 0;
  private currentPollen = 0.16;

  // Finer, denser Ornstein-Uhlenbeck + harmonic ASCII cell-size breathing
  // Desktop: 5.2px..8.8px (mean 6.8px); Mobile: 4.4px..6.8px (mean 5.4px)
  private cellSizeCss = 6.6;
  private cellSizeVel = 0;

  // V19: Restrained pre-ASCII 3D world concentric ripple scheduler (between 3D scene & ASCII layer)
  private rippleCooldown = 18.0 + Math.random() * 14.0;
  private rippleAge = 999;
  private rippleDuration = 3.8;
  private rippleOriginX = 0.5;
  private rippleOriginY = 0.5;
  private rippleMaxAmp = 0.009;

  // Smooth dither-pattern morphing (Bayer 4x4 <-> Crosshatch <-> Organic stipple)
  private ditherMorph = 0;
  private targetDitherMorph = 0;
  private ditherSwitchTimer = 28;

  // Soft ASCII dissolve on map zone jumps
  private dissolveEnv = 0;
  private pendingJumpProgress: number | null = null;

  // Sound state
  private soundEnabled = true;
  private soundActive = false;

  // Critically-damped spring pointer tracking
  private targetMouseX = 0;
  private targetMouseY = 0;
  private smoothMouseX = 0;
  private smoothMouseY = 0;
  private mouseVelX = 0;
  private mouseVelY = 0;

  private lastHudEmit = 0;
  private lastBeatPulse = 0;
  private activeFormula = 'DOMAIN WARP · f(p) = fbm(p+fbm(p))  [elev=+0.0m]';
  private secondaryFormula =
    'GPU WIND WAVE · Δp = u·y¹·³⁵sin(kx−ωt)  [vx=+0.6, vz=+0.2, 1.00×]';
  private hudFormulas: string[] = [
    'DOMAIN WARP · f(p) = fbm(p+fbm(p))  [elev=+0.0m]',
    'GPU WIND WAVE · Δp = u·y¹·³⁵sin(kx−ωt)  [vx=+0.6, vz=+0.2, 1.00×]',
  ];
  private hudHover: HudHoverTarget = null;
  private mapOpen = false;
  private zenFullscreen = false;
  private showInitialHint = false;
  private isCompact = false;
  private isMobileGpu = false;
  private hudCellCss = HUD_CELL_CSS_DESKTOP;
  private safeAreaTopPx = 0;
  private safeAreaBottomPx = 0;
  private musicLine = 'D MAJ9 · ENO[5.3∥7.9∥13.7s] · NO PERC · CLEAR';
  private formulaRotateTimer = 0;
  private formulaRotateIdx = 0;
  private streamModeTimer = 0;
  private streamModeIdx = 0;
  private prevElevationY = 0;
  private frameIndex = 0;
  private streamLine =
    'pos=(0.0, 0.0, 0.0) elev=+0.0m | wind=1.4m/s | cell=9.0px';
  private censusLine = 'hdg=000°N · elev=+0.0m · slope=+0.0° · L01 · 0%';
  private eventLogLine = '';
  private eventLogTimer = 0;
  private reducedMotion = false;
  private contextLost = false;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;
  private disposed = false;

  // Strictly stationary-grid V16 artful ASCII glitch scheduler (11 mood-native anomalies, ZERO circle pops!)
  private glitchCooldown = 5.5;
  private glitchActiveTime = 0;
  private glitchDuration = 0;
  private glitchKind:
    | 'slide-h'
    | 'slide-v'
    | 'text-slide'
    | 'echo'
    | 'rustle'
    | 'edge-prism'
    | 'wave-drift'
    | 'palimpsest'
    | 'paper-fade'
    | 'ink-bleed'
    | 'glyph-echo'
    | 'lunar-split'
    | 'edge-warp' = 'wave-drift';
  private glitchParamY = 0.5;
  private glitchParamX = 0.5;
  private glitchSlipDir = 1;
  private glitchEchoChar = 96;
  // V20: Randomized spectral palette (0..5), interference/fractal pattern (0..4), & scope (0=sky, 1=all, 2=edges, 3=motion)
  private prismPalette = 0;
  private prismPattern = 0;
  private prismScope = 0;
  private prismAngle = 0.8;
  private prismFocusX = 0.5;
  private prismFocusY = 0.5;

  // Stillness & walking-step cadence tracking + Steadicam gimbal smoothing
  private stillnessSec = 0;
  private prevBobSin = 0;
  private smoothCamY = 0;
  private smoothFwd = new THREE.Vector3(0, 0, 1);
  private smoothCamInit = false;

  // Reusable vectors & colors (zero per-frame GC allocations!)
  private camPos = new THREE.Vector3();
  private lookAheadPos = new THREE.Vector3();
  private tangent = new THREE.Vector3();
  private right = new THREE.Vector3();
  private up = new THREE.Vector3(0, 1, 0);
  private camForward = new THREE.Vector3();
  private baseFwdTmp = new THREE.Vector3();
  private lookTargetTmp = new THREE.Vector3();
  private moonDirTmp = new THREE.Vector3();
  private accentTargetColor = new THREE.Color();

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate?: (state: ForestHudState) => void,
  ) {
    this.canvas = canvas;
    this.onHudUpdate = onHudUpdate;

    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.15, 520);

    // Crisp 3D & depth render targets (0.82x mobile / 0.90x desktop, capped at 1280px for buttery 60fps!)
    const initRtScale = this.isMobileGpu ? 0.82 : 0.9;
    const rtW = Math.min(1280, Math.max(2, Math.floor(width * initRtScale)));
    const rtH = Math.min(1280, Math.max(2, Math.floor(height * initRtScale)));
    const isWebGL2 = this.renderer.capabilities.isWebGL2;
    const rtOpts: THREE.RenderTargetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      // True 16-bit HalfFloat HDR render targets so emissive light sources exceed 1.0 cleanly!
      type: isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType,
    };
    const sceneDepthTex = new THREE.DepthTexture(rtW, rtH);
    sceneDepthTex.type = THREE.UnsignedIntType;
    sceneDepthTex.minFilter = THREE.NearestFilter;
    sceneDepthTex.magFilter = THREE.NearestFilter;
    this.sceneRT = new THREE.WebGLRenderTarget(rtW, rtH, {
      ...rtOpts,
      depthTexture: sceneDepthTex,
    });
    this.temporalRTA = new THREE.WebGLRenderTarget(rtW, rtH, rtOpts);
    this.temporalRTB = new THREE.WebGLRenderTarget(rtW, rtH, rtOpts);

    // Randomize ecology-aware 29-biome sequence before constructing the 3D path & world
    randomizeBiomeOrder(this.nameSeed);
    this.pathData = createForestPath();
    this.world = buildForestWorld(this.pathData);
    this.audio = new ForestAudioEngine();
    this.audio.setEnabled(this.soundEnabled);
    this.audio.setVolume(0.74);
    this.audio.setOnStateChange((running) => {
      this.soundActive = running && this.soundEnabled;
      this.emitHud(true);
    });

    // Randomize starting biome & initial weather right out of the gate!
    const startZoneIdx = Math.floor(Math.random() * ZONE_LIST.length);
    this.progress =
      (ZONE_LIST[startZoneIdx].progressStart + 0.015 + Math.random() * 0.04) %
      1;
    this.lastSector = startZoneIdx;
    this.weather =
      WEATHER_LIST[Math.floor(Math.random() * WEATHER_LIST.length)];
    this.world.setTargetWeather(this.weather);
    this.audio.setMode(WEATHER_MOODS[this.weather].musicalModeIndex);

    this.glyphAtlas = createGlyphAtlas();
    this.wordField = new WordField();
    this.hudGrid = new HudGrid();

    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.temporalScene = new THREE.Scene();
    this.temporalMaterial = createTemporalBlendMaterial(
      this.sceneRT.texture,
      this.temporalRTA.texture,
      this.sceneRT.depthTexture as THREE.Texture,
    );
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    this.temporalScene.add(new THREE.Mesh(quadGeo, this.temporalMaterial));

    this.postScene = new THREE.Scene();
    this.postMaterial = createAsciiPostMaterial(
      this.temporalRTB.texture,
      this.sceneRT.depthTexture as THREE.Texture,
      this.glyphAtlas,
      this.wordField.texture,
      this.hudGrid.texture,
    );
    this.postScene.add(new THREE.Mesh(quadGeo, this.postMaterial));

    this.resize(width, height);

    // Respect OS prefers-reduced-motion & guard against iOS Safari WebGL context reclamation
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    };
    this.onContextRestoredBound = () => {
      this.contextLost = false;
      this.isFirstFrame = true;
      this.lastTime = performance.now();
      if (this.hasEntered && !this.disposed && this.rafId === null) {
        this.rafId = requestAnimationFrame(this.loop);
      }
    };
    this.canvas.addEventListener(
      'webglcontextlost',
      this.onContextLostBound,
      false,
    );
    this.canvas.addEventListener(
      'webglcontextrestored',
      this.onContextRestoredBound,
      false,
    );

    this.lastTime = performance.now();
    this.emitHud(true);
    // Render one serene still ASCII frame at the threshold without starting animation or audio
    this.renderFrame(0.016);
  }

  private syncWordGridSize() {
    const dpr = this.renderer.getPixelRatio();
    const outW = this.canvas.width || Math.floor(window.innerWidth * dpr);
    const outH = this.canvas.height || Math.floor(window.innerHeight * dpr);
    const cellPx = Math.max(6, this.cellSizeCss * dpr);

    const cols = Math.floor(outW / cellPx);
    const rows = Math.floor(outH / cellPx) + 1;
    if (cols === this.wordField.width && rows === this.wordField.height) return;
    const tex = this.wordField.resize(cols, rows);
    this.postMaterial.uniforms.tWords.value = tex;
    this.postMaterial.uniforms.uWordGridSize.value.set(
      this.wordField.width,
      this.wordField.height,
    );
  }

  /** Syncs the rock-steady locked HUD grid ONLY on window resize (never breathes with landscape!) */
  private syncHudGridSize() {
    const dpr = this.renderer.getPixelRatio();
    const outW = this.canvas.width || Math.floor(window.innerWidth * dpr);
    const outH = this.canvas.height || Math.floor(window.innerHeight * dpr);
    const hudCellPx = this.hudCellCss * dpr;

    const cols = Math.floor(outW / hudCellPx);
    const rows = Math.floor(outH / hudCellPx) + 1;
    const hudTex = this.hudGrid.resize(cols, rows);
    this.postMaterial.uniforms.tHud.value = hudTex;
    this.postMaterial.uniforms.uHudCellSize.value = hudCellPx;
    this.postMaterial.uniforms.uHudGridSize.value.set(
      this.hudGrid.width,
      this.hudGrid.height,
    );
  }

  setSafeAreaTop(px: number, bottomPx = 0) {
    this.safeAreaTopPx = Math.max(0, px);
    this.safeAreaBottomPx = Math.max(0, bottomPx);
    if (!this.hasEntered && !this.disposed) {
      this.renderFrame(0.001);
    }
  }

  enterWalk(withSound: boolean) {
    if (this.hasEntered || this.disposed) return;
    this.hasEntered = true;
    this.isPlaying = true;
    this.soundEnabled = withSound;
    this.audio.setEnabled(withSound);
    if (withSound) {
      this.soundActive = this.audio.unlock();
      this.audio.triggerThresholdChime();
    } else {
      this.soundActive = false;
    }
    this.triggerWorldRipple(0.0085, 3.2);
    this.emitHud(true);
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  unlockAudio() {
    if (!this.hasEntered) return;
    if (this.soundEnabled && !this.soundActive) {
      this.soundActive = this.audio.unlock();
      this.emitHud(true);
    }
  }

  onTouchDragLook(dxNorm: number, dyNorm: number) {
    this.targetMouseX = THREE.MathUtils.clamp(
      this.targetMouseX + dxNorm * 1.8,
      -1,
      1,
    );
    this.targetMouseY = THREE.MathUtils.clamp(
      this.targetMouseY - dyNorm * 1.5,
      -1,
      1,
    );
  }

  releaseTouchLook() {
    this.targetMouseX *= 0.25;
    this.targetMouseY *= 0.25;
  }

  /** Triggers a gentle pre-ASCII 3D world ripple (capped for vestibular comfort) */
  private triggerWorldRipple(amp = 0.0042, duration = 3.6) {
    if (this.rippleAge < this.rippleDuration * 0.65) return;
    this.rippleAge = 0;
    this.rippleDuration = duration;
    this.rippleMaxAmp = Math.min(0.0045, amp);
    this.rippleOriginX = 0.28 + Math.random() * 0.44;
    this.rippleOriginY = 0.3 + Math.random() * 0.4;
  }

  setHudHover(target: HudHoverTarget) {
    if (this.hudHover === target) return;
    this.hudHover = target;
    if (!this.hasEntered && !this.disposed) {
      this.renderFrame(0.001);
    }
  }

  setMapOpen(open: boolean) {
    this.mapOpen = open;
  }

  setZenFullscreen(zen: boolean) {
    this.zenFullscreen = zen;
  }

  setShowInitialHint(show: boolean) {
    this.showInitialHint = show;
  }

  /** Instant teleport to any of the 28 biomes, adopting the exact procedural place name clicked on the map */
  jumpToZone(zoneIndex: number, mapSeed?: number) {
    const idx = ((zoneIndex % ZONE_COUNT) + ZONE_COUNT) % ZONE_COUNT;
    const meta = ZONE_LIST[idx];
    if (mapSeed !== undefined) {
      this.nameSeed = mapSeed;
    }
    this.progress = (meta.progressStart + 0.012) % 1;
    this.lastSector = idx;
    this.isFirstFrame = true;
    this.pendingJumpProgress = null;
    this.dissolveEnv = 0.72;
    this.triggerWorldRipple(0.01, 2.8);
    if (this.soundEnabled && !this.soundActive) {
      this.soundActive = this.audio.unlock();
    }
    this.audio.triggerThresholdChime();
    this.isPlaying = true;
    this.emitHud(true);
  }

  toggleSound(): boolean {
    if (!this.soundActive && this.soundEnabled) {
      this.soundActive = this.audio.unlock();
    } else {
      this.soundEnabled = !this.soundEnabled;
      this.audio.setEnabled(this.soundEnabled);
      if (this.soundEnabled) {
        this.soundActive = this.audio.unlock();
      } else {
        this.soundActive = false;
      }
    }
    this.emitHud(true);
    return this.soundEnabled;
  }

  togglePlay(): boolean {
    if (this.soundEnabled && !this.soundActive) {
      this.soundActive = this.audio.unlock();
    }
    this.isPlaying = !this.isPlaying;
    this.audio.setPaused(!this.isPlaying);
    this.emitHud(true);
    return this.isPlaying;
  }

  mutateWorld() {
    const candidates = WEATHER_LIST.filter((w) => w !== this.weather);
    const nextWeather =
      candidates[Math.floor(Math.random() * candidates.length)];
    this.weather = nextWeather;
    this.world.setTargetWeather(nextWeather);

    const def = WEATHER_MOODS[nextWeather];
    this.mutationSeed += 317;
    this.nameSeed += 7919;
    this.audio.setMode(def.musicalModeIndex);

    const curSector = Math.floor(this.progress * 8) % 8;
    this.world.mutateSector((curSector + 4) % 8, this.mutationSeed);
    this.emitHud(true);
  }

  onPointerMove(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((clientY - rect.top) / rect.height) * 2 - 1);
    this.targetMouseX = THREE.MathUtils.clamp(nx, -1, 1);
    this.targetMouseY = THREE.MathUtils.clamp(ny, -1, 1);
  }

  resize(width: number, height: number) {
    if (this.disposed || width <= 0 || height <= 0) return;
    this.isCompact = width < COMPACT_BREAKPOINT_PX;
    this.isMobileGpu = width < 768;
    this.hudCellCss = this.isCompact
      ? HUD_CELL_CSS_COMPACT
      : HUD_CELL_CSS_DESKTOP;

    const maxDpr = this.isMobileGpu ? 1.75 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    // Crisp 3D & depth render targets (0.82x mobile / 0.90x desktop, capped at 1280px for 60fps!)
    const rtScale = this.isMobileGpu ? 0.82 : 0.9;
    const rtW = Math.min(1280, Math.max(2, Math.floor(width * rtScale)));
    const rtH = Math.min(1280, Math.max(2, Math.floor(height * rtScale)));
    this.sceneRT.setSize(rtW, rtH);
    this.temporalRTA.setSize(rtW, rtH);
    this.temporalRTB.setSize(rtW, rtH);
    this.isFirstFrame = true;

    const outW = Math.max(2, Math.floor(width * dpr));
    const outH = Math.max(2, Math.floor(height * dpr));
    this.postMaterial.uniforms.uResolution.value.set(outW, outH);
    this.postMaterial.uniforms.uCellSize.value = this.cellSizeCss * dpr;
    this.syncWordGridSize();
    this.syncHudGridSize();
    if (!this.hasEntered) {
      this.renderFrame(0.001);
    }
  }

  private emitHud(force = false) {
    if (!this.onHudUpdate) return;
    if (!force && this.elapsed - this.lastHudEmit < 0.16) return;
    this.lastHudEmit = this.elapsed;

    const zone = this.pathData.getZoneAtProgress(this.progress + 0.009);
    this.onHudUpdate({
      isPlaying: this.isPlaying,
      zone: zone.id,
      zoneIndex: zone.index,
      zoneLabel: getProceduralZoneName(zone.id, this.nameSeed),
      weatherLabel: WEATHER_MOODS[this.weather].label,
      activeFormula: this.activeFormula,
      secondaryFormula: this.secondaryFormula,
      formulas: this.hudFormulas,
      musicLine: this.musicLine,
      streamLine: this.streamLine,
      progress: this.progress,
      loopCount: this.loopCount + 1,
      soundEnabled: this.soundEnabled,
      soundActive: this.soundActive,
      beatPulse: this.lastBeatPulse,
      cellSizeCss: this.cellSizeCss,
      hudCellCss: this.hudCellCss,
      hudCols: this.hudGrid.width,
      hudRows: this.hudGrid.height,
      isCompact: this.isCompact,
    });
  }

  private loop = (now: number) => {
    if (this.disposed || !this.hasEntered || this.contextLost) return;
    this.rafId = requestAnimationFrame(this.loop);

    const delta = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.renderFrame(delta);
  };

  private renderFrame(delta: number) {
    this.elapsed += delta;

    // 1. Brief 0.25s post-arrival shimmer fade after instant map teleport
    let dissolveVal = 0;
    if (this.dissolveEnv > 0) {
      this.dissolveEnv += delta * 1.1;
      if (this.dissolveEnv >= 1.0) {
        this.dissolveEnv = 0;
      } else {
        dissolveVal = (1 - this.dissolveEnv) * 0.55;
      }
    }

    // 2. Smooth, visible horizon-centered tidal ASCII Cell-Size Breathing (zero micro-jitter; respects reduced-motion)
    const meanCell = this.isMobileGpu ? 5.8 : 7.0;
    const minCell = this.isMobileGpu ? 4.2 : 5.0;
    const maxCell = this.isMobileGpu ? 7.8 : 9.8;
    const harmonicAmp = this.reducedMotion ? 0 : this.isMobileGpu ? 1.75 : 2.25;
    const breathWaveCell =
      Math.sin(this.elapsed * 0.145) * 0.68 +
      Math.sin(this.elapsed * 0.062 + 1.1) * 0.32;
    const harmonicTarget = meanCell + breathWaveCell * harmonicAmp;
    const ouAccel =
      (harmonicTarget - this.cellSizeCss) * 0.65 - this.cellSizeVel * 1.35;
    this.cellSizeVel += ouAccel * delta;
    this.cellSizeCss = THREE.MathUtils.clamp(
      this.cellSizeCss + this.cellSizeVel * delta,
      minCell,
      maxCell,
    );
    const dpr = this.renderer.getPixelRatio();
    this.postMaterial.uniforms.uCellSize.value = this.cellSizeCss * dpr;
    this.syncWordGridSize();

    // 3. Occasional seamless dither-pattern morphing (Bayer 4x4 <-> Crosshatch <-> Organic stipple)
    this.ditherSwitchTimer -= delta;
    if (this.ditherSwitchTimer <= 0) {
      this.targetDitherMorph =
        this.targetDitherMorph === 0 ? (Math.random() < 0.5 ? 1.0 : 2.0) : 0.0;
      this.ditherSwitchTimer =
        this.targetDitherMorph === 0
          ? 32 + Math.random() * 24
          : 15 + Math.random() * 10;
    }
    this.ditherMorph = THREE.MathUtils.lerp(
      this.ditherMorph,
      this.targetDitherMorph,
      1 - Math.exp(-delta * 0.45),
    );

    // 4. Silky critically-damped spring pointer tracking (weighted & non-twitchy)
    const stiffness = 6.5;
    const damping = 2.0 * Math.sqrt(stiffness);
    const ax =
      (this.targetMouseX - this.smoothMouseX) * stiffness -
      this.mouseVelX * damping;
    const ay =
      (this.targetMouseY - this.smoothMouseY) * stiffness -
      this.mouseVelY * damping;
    this.mouseVelX += ax * delta;
    this.mouseVelY += ay * delta;
    this.smoothMouseX = THREE.MathUtils.clamp(
      this.smoothMouseX + this.mouseVelX * delta,
      -1,
      1,
    );
    this.smoothMouseY = THREE.MathUtils.clamp(
      this.smoothMouseY + this.mouseVelY * delta,
      -1,
      1,
    );

    const targetSpeedEase = this.isPlaying ? 1 : 0;
    this.speedEase = THREE.MathUtils.lerp(
      this.speedEase,
      targetSpeedEase,
      1 - Math.exp(-delta * 4.2),
    );

    const edgeFactor = THREE.MathUtils.clamp(
      Math.hypot(this.smoothMouseX, this.smoothMouseY) / 1.15,
      0,
      1,
    );
    const zone = this.pathData.getZoneAtProgress(this.progress + 0.009);
    const weatherDef = WEATHER_MOODS[this.weather];
    const effectiveUnease = THREE.MathUtils.clamp(
      BASE_UNEASE + zone.uneaseBias * 0.42 + edgeFactor * 0.22,
      0,
      1,
    );

    this.audio.setState(
      zone.id,
      this.isPlaying,
      effectiveUnease,
      this.smoothMouseX,
      this.smoothMouseY,
    );
    const audioMetrics = this.audio.update(delta);
    this.lastBeatPulse = audioMetrics.beatPulse;
    this.soundActive = audioMetrics.isRunning;
    this.musicLine = audioMetrics.musicLine;

    // Advance unhurriedly along the grand ~1,750-unit 28-biome loop (~95-120s dwell per biome!)
    // Slope-aware pace: subtly slower climbing steep ridges, gently faster descending
    const aheadElev = this.pathData.getTerrainHeight(
      this.lookAheadPos.x,
      this.lookAheadPos.z,
    );
    const curElev = this.pathData.getTerrainHeight(
      this.camPos.x,
      this.camPos.z,
    );
    const gradeSlope = THREE.MathUtils.clamp(
      (aheadElev - curElev) / 14.0,
      -0.35,
      0.35,
    );
    const slopePaceMod = THREE.MathUtils.clamp(
      1.0 - gradeSlope * 0.65,
      0.76,
      1.14,
    );

    const baseRate = 0.00058 * BASE_WALK_SPEED;
    const prevProgress = this.progress;
    this.progress =
      (this.progress + delta * baseRate * slopePaceMod * this.speedEase) % 1;

    const curSector = Math.floor(this.progress * ZONE_COUNT) % ZONE_COUNT;
    if (curSector !== this.lastSector) {
      this.lastSector = curSector;
      this.mutationSeed += 193;
      this.world.mutateSector((curSector + 6) % 12, this.mutationSeed);
    }

    if (this.progress < prevProgress) {
      this.loopCount += 1;
      this.nameSeed += 4999; // Fresh procedural location names on each new loop!
      const candidates = WEATHER_LIST.filter((w) => w !== this.weather);
      this.weather = candidates[Math.floor(Math.random() * candidates.length)];
      this.world.setTargetWeather(this.weather);
      this.audio.setMode(WEATHER_MOODS[this.weather].musicalModeIndex);
    }

    // Camera position & walking cadence
    this.pathData.curve.getPointAt(this.progress, this.camPos);
    const lookT = (this.progress + 0.016) % 1;
    this.pathData.curve.getPointAt(lookT, this.lookAheadPos);

    this.tangent.subVectors(this.lookAheadPos, this.camPos).normalize();
    this.right.crossVectors(this.tangent, this.up).normalize();

    const walkSin = Math.sin(this.elapsed * 2.5 * BASE_WALK_SPEED);
    if (
      this.isPlaying &&
      this.speedEase > 0.65 &&
      this.prevBobSin > -0.92 &&
      walkSin <= -0.92
    ) {
      this.audio.triggerFootstep();
    }
    this.prevBobSin = walkSin;

    const walkBob =
      walkSin * (this.reducedMotion ? 0.006 : 0.016) * this.speedEase;
    const idleBreath =
      Math.sin(this.elapsed * 0.7) * (this.reducedMotion ? 0.003 : 0.008);

    const mouseSpeed = Math.hypot(this.mouseVelX, this.mouseVelY);
    if (!this.isPlaying && mouseSpeed < 0.25) {
      this.stillnessSec = Math.min(12, this.stillnessSec + delta);
    } else {
      this.stillnessSec = Math.max(0, this.stillnessSec - delta * 2.0);
    }

    this.camPos.addScaledVector(this.right, this.smoothMouseX * 0.1);
    let targetCamY: number;
    if (zone.id === 'ocean') {
      // Calm, grounded skiff buoyancy over the rolling swells (no seasickness heave!)
      targetCamY =
        this.pathData.oceanCenter.y +
        2.45 +
        Math.sin(this.elapsed * 0.75) * 0.1 +
        Math.cos(this.elapsed * 0.48) * 0.04;
    } else if (zone.id === 'jungleriver' || zone.id === 'lagoon') {
      const waterY =
        zone.id === 'lagoon'
          ? this.pathData.lagoonCenter.y
          : this.pathData.jungleRiverCenter.y;
      targetCamY = Math.max(
        waterY + 1.85 + Math.sin(this.elapsed * 0.75) * 0.04,
        this.pathData.getTerrainHeight(this.camPos.x, this.camPos.z) +
          1.78 +
          walkBob +
          idleBreath,
      );
    } else {
      targetCamY =
        this.pathData.getTerrainHeight(this.camPos.x, this.camPos.z) +
        1.78 +
        walkBob +
        idleBreath;
    }

    // Steadicam low-pass filter on vertical elevation & path turns to eliminate horizon bounce/whip
    this.baseFwdTmp.copy(this.tangent).setY(0).normalize();
    if (!this.smoothCamInit || this.isFirstFrame) {
      this.smoothCamY = targetCamY;
      this.smoothFwd.copy(this.baseFwdTmp);
      this.smoothCamInit = true;
    } else {
      this.smoothCamY = THREE.MathUtils.lerp(
        this.smoothCamY,
        targetCamY,
        1 - Math.exp(-delta * 3.2),
      );
      this.smoothFwd
        .lerp(this.baseFwdTmp, 1 - Math.exp(-delta * 3.4))
        .normalize();
    }
    this.camPos.y = this.smoothCamY;
    this.camera.position.copy(this.camPos);

    // Wide spherical look-around: FIXED left/right (+easeX looks right, -easeX looks left!)
    // + gentle grade-following pitch bias
    const easeX =
      Math.sign(this.smoothMouseX) *
      Math.pow(Math.abs(this.smoothMouseX), 1.12);
    const easeY =
      Math.sign(this.smoothMouseY) * Math.pow(Math.abs(this.smoothMouseY), 1.1);
    const yawAngle = easeX * (74 * (Math.PI / 180));
    const gradePitch =
      Math.atan2(this.lookAheadPos.y - this.camPos.y, 18.0) * 0.32;
    // Lower golden-ratio horizon framing (+7 deg desktop, +11 deg portrait mobile) for more canopy & sky!
    const neutralHorizonLift = (this.isCompact ? 11.0 : 7.0) * (Math.PI / 180);
    const mousePitch =
      easeY >= 0
        ? easeY * (52 * (Math.PI / 180))
        : easeY * (34 * (Math.PI / 180));
    const pitchAngle = THREE.MathUtils.clamp(
      neutralHorizonLift + gradePitch + mousePitch,
      -0.6,
      1.18,
    );

    const cosY = Math.cos(yawAngle);
    const sinY = Math.sin(yawAngle);
    const horizX = this.smoothFwd.x * cosY - this.smoothFwd.z * sinY;
    const horizZ = this.smoothFwd.x * sinY + this.smoothFwd.z * cosY;

    const cosP = Math.cos(pitchAngle);
    const sinP = Math.sin(pitchAngle);
    this.lookTargetTmp.set(
      this.camPos.x + horizX * cosP * 14,
      this.camPos.y + sinP * 14,
      this.camPos.z + horizZ * cosP * 14,
    );
    const lookTarget = this.lookTargetTmp;
    this.camera.lookAt(lookTarget);

    // Rock-steady FOV during walking (zero dolly-zoom vertigo; tiny <=2.5 deg ease only on map dissolve)
    const targetFov = 60 + dissolveVal * 2.5;
    if (Math.abs(this.camera.fov - targetFov) > 0.02) {
      this.camera.fov = THREE.MathUtils.lerp(
        this.camera.fov,
        targetFov,
        1 - Math.exp(-delta * 3.0),
      );
      this.camera.updateProjectionMatrix();
    }

    this.world.lanternLight.position.copy(this.camPos);
    this.world.lanternLight.position.y += 0.25;
    this.world.lanternTarget.position.copy(lookTarget);
    this.world.lanternLight.intensity =
      38 + (1 - edgeFactor) * 9 + audioMetrics.beatPulse * 5;

    const wLerp = 1 - Math.exp(-delta * 0.6);
    this.currentRain = THREE.MathUtils.lerp(
      this.currentRain,
      weatherDef.rainIntensity,
      wLerp,
    );
    this.currentPollen = THREE.MathUtils.lerp(
      this.currentPollen,
      weatherDef.pollenIntensity,
      wLerp,
    );

    const elevationMod = THREE.MathUtils.clamp(
      1.0 - this.camPos.y * 0.035,
      0.72,
      1.32,
    );
    const biomeFogScale = zone.id === 'redwood' ? 0.62 : 1.0;
    const targetFog =
      (BASE_FOG_DENSITY * weatherDef.fogMultiplier * elevationMod +
        edgeFactor * 0.005 * effectiveUnease) *
      biomeFogScale;
    this.world.fog.density = THREE.MathUtils.lerp(
      this.world.fog.density,
      targetFog,
      wLerp,
    );

    // Update 3D world (shadows, fluids, wildlife, insects, CTMC weather, anomalies, skyscapes)
    this.camera.getWorldDirection(this.camForward);
    const pushEvent = (msg: string, dur = 4.2) => {
      this.eventLogLine = msg;
      this.eventLogTimer = dur;
    };

    const {
      weather: transientWeather,
      activeFormulas,
      secondaryFormula,
      psychedelicStrength,
      anomalyVisible,
    } = this.world.update({
      elapsed: this.elapsed,
      delta,
      zone: zone.id,
      loopCount: this.loopCount,
      windStrength: BASE_WIND * weatherDef.windBias * (1 + edgeFactor * 0.35),
      unease: effectiveUnease,
      beatPulse: audioMetrics.beatPulse,
      breathWave: audioMetrics.breathWave,
      audioReactive: true,
      cameraPos: this.camPos,
      cameraForward: this.camForward,
      lanternAimPos: lookTarget,
      stillnessSec: this.stillnessSec,
      onInteractiveGlow: (pan) => this.audio.triggerInteractiveChime(pan),
      onOwlCall: () => this.audio.triggerOwlCall(),
      onWingRustle: () => this.audio.triggerWingRustle(),
      onThunder: () => this.audio.triggerDistantThunder(),
      onFrogCroak: () => this.audio.triggerFrogCroak(),
      onVolcanicEruption: () => {
        this.audio.triggerVolcanicEruption();
        this.triggerWorldRipple(0.009, 3.2);
      },
      onPsychedelicStart: () => {
        this.audio.triggerPsychedelicWash();
        this.triggerWorldRipple(0.0075, 4.4);
      },
      onWhaleSong: () => {
        this.audio.triggerWhaleSong();
        this.triggerWorldRipple(0.0085, 4.0);
      },
      onGeyserErupt: () => {
        this.audio.triggerGeyserJet();
        this.triggerWorldRipple(0.008, 3.4);
      },
      onWaterSplash: (intensity) => {
        this.audio.triggerWaterSplash(intensity);
        pushEvent(
          intensity > 2.0
            ? `whale.breach(splash=${intensity.toFixed(1)}, froth=on)`
            : `water.splash(I=${intensity.toFixed(2)})`,
        );
      },
      onWoodpeckerDrum: () => {
        this.audio.triggerWoodpeckerDrum();
        pushEvent('woodpecker.drum(16Hz, bark_chips=on)');
      },
      onBirdCall: (kind) => {
        this.audio.triggerDistantBirdCall(kind);
        pushEvent(`bird.call("${kind}")`);
      },
    });

    // Rotate live math equations & telemetry briskly so bottom HUD feels continuously alive
    this.formulaRotateTimer += delta;
    if (this.formulaRotateTimer >= 3.2) {
      this.formulaRotateTimer = 0;
      this.formulaRotateIdx++;
    }
    const nextFormulas: string[] = [];
    if (activeFormulas.length > 0) nextFormulas.push(activeFormulas[0]);
    nextFormulas.push(secondaryFormula);
    if (activeFormulas.length >= 2) nextFormulas.push(activeFormulas[1]);
    if (activeFormulas.length === 3) {
      nextFormulas.push(activeFormulas[2]);
    } else if (activeFormulas.length > 3) {
      const extraCount = activeFormulas.length - 2;
      nextFormulas.push(
        activeFormulas[2 + (this.formulaRotateIdx % extraCount)],
      );
    }
    this.hudFormulas = nextFormulas;
    this.activeFormula = nextFormulas[0] ?? '';
    this.secondaryFormula = secondaryFormula;

    // Radiative Beer-Lambert fog bank, blizzard & Bagnold sandstorm visibility contraction (capped!)
    if (transientWeather.mistSurge > 0.01) {
      this.world.fog.density +=
        transientWeather.mistSurge * 0.006 * biomeFogScale;
    }
    if (transientWeather.fogLevel > 0.01) {
      this.world.fog.density +=
        transientWeather.fogLevel * 0.012 * biomeFogScale;
    }
    if (transientWeather.sandstormLevel > 0.01) {
      this.world.fog.density += transientWeather.sandstormLevel * 0.014;
    }
    if (transientWeather.blizzardLevel > 0.01) {
      this.world.fog.density += transientWeather.blizzardLevel * 0.018;
    }
    this.world.fog.density = Math.min(
      zone.id === 'redwood' ? 0.016 : 0.025,
      this.world.fog.density,
    );

    const rainPermitted =
      zone.id !== 'dunes' &&
      zone.id !== 'canyon' &&
      zone.id !== 'saltflats' &&
      zone.id !== 'caldera' &&
      zone.id !== 'peaks' &&
      zone.id !== 'cloudsea' &&
      zone.id !== 'glacier' &&
      zone.id !== 'cavern';
    const effectiveRain = rainPermitted
      ? Math.max(transientWeather.rainLevel, this.currentRain * 0.35)
      : 0;

    this.audio.setWeatherLevels(
      effectiveRain,
      transientWeather.snowLevel,
      Math.max(
        transientWeather.blizzardLevel,
        transientWeather.sandstormLevel * 0.8,
      ),
      Math.max(
        transientWeather.fogLevel,
        transientWeather.sandstormLevel * 0.5,
      ),
      transientWeather.gustFactor,
    );

    // Update 1:1 native-scale situational 10x poetry corpus & organic ASCII transitions
    this.wordField.update({
      delta,
      zone: zone.id,
      weather: this.weather,
      transientEvent: transientWeather.event,
      effectiveUnease,
      loopCount: this.loopCount,
      elevation: this.camPos.y,
      windX: transientWeather.windX,
      isStill: !this.isPlaying || this.stillnessSec > 2.2,
      cameraTurnX: this.mouseVelX,
      anomalyVisible,
      enabled: true,
      frequency: 1.15,
    });

    // Strictly stationary-grid V16 artful glitch scheduler (smooth sin^2 breath envelopes + biome personality!)
    let slipCells = 0;
    let tearCells = 0;
    let scatterStrength = 0;
    let prismStrength = 0;
    let ghostStrength = 0;
    let waveDrift = 0;
    let palimpsest = 0;
    let paperFade = 0;
    let inkBleed = 0;
    let glyphEcho = 0;
    let lunarSplit = 0;
    let edgeWarp = 0;

    if (this.glitchActiveTime > 0) {
      this.glitchActiveTime -= delta;
      const s = Math.sin(
        THREE.MathUtils.clamp(
          1 - this.glitchActiveTime / this.glitchDuration,
          0,
          1,
        ) * Math.PI,
      );
      const env = s * s; // smooth sin^2 breath envelope — never snaps on or off!
      if (this.glitchKind === 'slide-h')
        slipCells = this.glitchSlipDir * Math.round(env * 3.5);
      else if (this.glitchKind === 'slide-v')
        tearCells = this.glitchSlipDir * Math.round(env * 4.5);
      else if (this.glitchKind === 'rustle') scatterStrength = env * 0.9;
      else if (this.glitchKind === 'edge-prism') prismStrength = env * 0.84;
      else if (this.glitchKind === 'echo') ghostStrength = env * 0.85;
      else if (this.glitchKind === 'wave-drift') waveDrift = env * 0.95;
      else if (this.glitchKind === 'palimpsest') palimpsest = env * 0.92;
      else if (this.glitchKind === 'paper-fade') paperFade = env * 0.9;
      else if (this.glitchKind === 'ink-bleed') inkBleed = env * 0.92;
      else if (this.glitchKind === 'glyph-echo') glyphEcho = env * 0.95;
      else if (this.glitchKind === 'lunar-split') lunarSplit = env * 0.9;
      else if (this.glitchKind === 'edge-warp') edgeWarp = env * 0.0068;
    } else {
      this.glitchCooldown -= delta * (0.9 + effectiveUnease * 0.55);
      if (this.glitchCooldown <= 0) {
        const isDisintegrating = this.musicLine.includes('DISINTEGRATE');
        const isSerene =
          zone.id === 'downs' ||
          zone.id === 'lagoon' ||
          zone.id === 'bamboo' ||
          zone.id === 'saltflats' ||
          zone.id === 'cloudsea' ||
          zone.id === 'ocean' ||
          zone.id === 'cove';
        const serenePool: (typeof this.glitchKind)[] = [
          'wave-drift',
          'palimpsest',
          'lunar-split',
          'text-slide',
          'edge-prism',
          'edge-prism',
          'edge-warp',
          'slide-h',
          'glyph-echo',
        ];
        const liminalPool: (typeof this.glitchKind)[] = [
          'paper-fade',
          'glyph-echo',
          'ink-bleed',
          'edge-prism',
          'edge-warp',
          'slide-h',
          'slide-v',
          'rustle',
          'echo',
          'palimpsest',
        ];
        if (isDisintegrating && Math.random() < 0.45) {
          this.glitchKind = 'paper-fade';
        } else {
          const pool = isSerene ? serenePool : liminalPool;
          this.glitchKind = pool[Math.floor(Math.random() * pool.length)];
        }
        this.glitchDuration =
          this.glitchKind === 'palimpsest' ||
          this.glitchKind === 'wave-drift' ||
          this.glitchKind === 'paper-fade' ||
          this.glitchKind === 'edge-prism' ||
          this.glitchKind === 'edge-warp'
            ? 1.35 + Math.random() * 0.95
            : this.glitchKind === 'slide-h' || this.glitchKind === 'slide-v'
              ? 0.48 + Math.random() * 0.34
              : 0.72 + Math.random() * 0.48;
        this.glitchActiveTime = this.glitchDuration;
        this.glitchParamX = 0.16 + Math.random() * 0.68;
        this.glitchParamY = 0.16 + Math.random() * 0.68;
        this.glitchSlipDir = Math.random() < 0.5 ? -1 : 1;
        this.glitchEchoChar = this.wordField.getActiveHaikuCharIndex();
        if (this.glitchKind === 'edge-prism') {
          // Pick a fresh spectral palette, interference/fractal topology & scope (sky/all/edges/motion)!
          this.prismPalette =
            (this.prismPalette + 1 + Math.floor(Math.random() * 5)) % 6;
          this.prismPattern =
            (this.prismPattern + 1 + Math.floor(Math.random() * 4)) % 5;
          this.prismScope =
            (this.prismScope + 1 + Math.floor(Math.random() * 3)) % 4;
          this.prismAngle = Math.random() * Math.PI * 2;
          this.prismFocusX = 0.25 + Math.random() * 0.5;
          this.prismFocusY = 0.25 + Math.random() * 0.5;
        }
        this.glitchCooldown = 4.4 + Math.random() * 4.2;

        if (this.glitchKind === 'text-slide') {
          const horiz = Math.random() < 0.65;
          this.wordField.triggerTextSlide(
            horiz ? this.glitchSlipDir : 0,
            horiz ? 0 : this.glitchSlipDir,
            this.glitchDuration,
          );
        }
        this.audio.triggerGlitchSfx(this.glitchKind);
      }
    }

    // Dynamic bottom running code & telemetry stream (rotates rich live code snippets every ~5.5s)
    const dElev =
      (this.camPos.y - this.prevElevationY) / Math.max(0.016, delta);
    this.prevElevationY = this.camPos.y;
    const slopeDeg = THREE.MathUtils.clamp(
      Math.atan2(dElev, 2.2) * (180 / Math.PI),
      -25,
      25,
    );
    const visMeters = Math.round(
      THREE.MathUtils.clamp(
        1.2 / Math.max(0.008, this.world.fog.density),
        12,
        180,
      ),
    );
    const ditherTag =
      this.ditherMorph < 0.5
        ? 'bayer4x4'
        : this.ditherMorph < 1.5
          ? 'crosshatch'
          : 'stipple';
    const activeGlitchTag =
      this.glitchActiveTime > 0 ? this.glitchKind : 'idle';

    this.streamModeTimer += delta;
    if (this.streamModeTimer >= 3.4) {
      this.streamModeTimer = 0;
      this.streamModeIdx = (this.streamModeIdx + 1) % 4;
    }

    const headingDeg =
      ((Math.round(
        (Math.atan2(this.camForward.x, -this.camForward.z) * 180) / Math.PI,
      ) %
        360) +
        360) %
      360;
    const cardinals = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const cardinal = cardinals[Math.round(headingDeg / 45) % 8];
    const hdgStr = `${String(headingDeg).padStart(3, '0')}°${cardinal}`;
    const pulseBars = ['·', ':', '░', '▒', '▓'];
    const pIdx = Math.min(4, Math.floor(audioMetrics.beatPulse * 5));
    const bIdx = Math.min(4, Math.floor(audioMetrics.breathWave * 5));
    const mIdx = Math.min(
      4,
      Math.floor((audioMetrics.beatPulse + audioMetrics.breathWave) * 0.5 * 5),
    );
    const liveMusicLine = this.isCompact
      ? `${this.musicLine.split('·')[0].trim()} · [${pulseBars[bIdx]}${pulseBars[mIdx]}${pulseBars[pIdx]}${pulseBars[mIdx]}${pulseBars[bIdx]}] · b=${audioMetrics.breathWave.toFixed(2)}`
      : `${this.musicLine} · [${pulseBars[bIdx]}${pulseBars[mIdx]}${pulseBars[pIdx]}${pulseBars[mIdx]}${pulseBars[bIdx]}] · breath=${audioMetrics.breathWave.toFixed(2)}`;

    // Rotating Spatial / Ecology / Atmosphere Census Line (Line 4)
    const censusSlot = Math.floor(this.elapsed / 4.5) % 3;
    const pctStr = `${Math.round(this.progress * 100)}%`;
    const loopTag = `L${String(this.loopCount + 1).padStart(2, '0')}`;
    const scriptTags = [
      'LATIN',
      'CJK',
      'GREEK',
      'CYRILLIC',
      'HANGUL',
      'RUNIC',
      'BOX',
    ];
    const scriptName =
      scriptTags[
        Math.min(
          scriptTags.length - 1,
          Math.max(0, Math.round(getZoneScriptBank(zone.id))),
        )
      ];
    if (censusSlot === 0) {
      this.censusLine = `hdg=${hdgStr} · elev=${this.camPos.y >= 0 ? '+' : ''}${this.camPos.y.toFixed(1)}m · slope=${slopeDeg >= 0 ? '+' : ''}${slopeDeg.toFixed(1)}° · ${loopTag} ${pctStr}`;
    } else if (censusSlot === 1) {
      const ecoSummary =
        zone.id === 'cove' || zone.id === 'seastacks'
          ? 'fauna=heron/tern · tidepools=14 · kelp/driftwood'
          : zone.id === 'ocean'
            ? 'fauna=whale/dolphin/seabird · jonswap-6 · froth'
            : zone.id === 'lagoon'
              ? 'fauna=manta/jellyfish · coral=5-morph · caustics'
              : zone.id === 'bamboo' || zone.id === 'willow'
                ? 'fauna=firefly/dragonfly · canopy=sakura/bamboo/willow'
                : zone.id === 'clearing' || zone.id === 'pines'
                  ? 'fauna=stag/fox/owl/woodpecker · canopy=pine/oak'
                  : zone.id === 'peaks' || zone.id === 'cloudsea'
                    ? 'fauna=hawk/eagle · canopy=larch/juniper · snowline'
                    : zone.id === 'quarry'
                      ? 'fauna=kingfisher/hawk · benches=granite · groundwater'
                      : `weather=${weatherDef.label.toLowerCase()} · words=${this.wordField.getActiveCount()} · script=${scriptName}`;
      this.censusLine = ecoSummary;
    } else {
      this.censusLine = `wind=${transientWeather.windSpeed.toFixed(1)}m/s(${transientWeather.gustFactor.toFixed(2)}×) · vis=${visMeters}m · ${this.wordField.width}×${this.wordField.height} · ${scriptName}`;
    }

    if (this.eventLogTimer > 0) {
      this.eventLogTimer = Math.max(0, this.eventLogTimer - delta);
    }

    const coordStr = `pos=(${this.camPos.x.toFixed(1)}, ${this.camPos.y.toFixed(2)}, ${this.camPos.z.toFixed(1)})`;
    if (this.eventLogTimer > 0 && this.eventLogLine) {
      this.streamLine = this.eventLogLine;
    } else if (this.streamModeIdx === 0) {
      this.streamLine = this.isCompact
        ? `hdg=${hdgStr} elev=${this.camPos.y >= 0 ? '+' : ''}${this.camPos.y.toFixed(1)}m slope=${slopeDeg >= 0 ? '+' : ''}${slopeDeg.toFixed(1)}°`
        : `terrain.sample(${coordStr}) | hdg=${hdgStr} elev=${this.camPos.y >= 0 ? '+' : ''}${this.camPos.y.toFixed(2)}m slope=${slopeDeg >= 0 ? '+' : ''}${slopeDeg.toFixed(1)}°`;
    } else if (this.streamModeIdx === 1) {
      this.streamLine = this.isCompact
        ? `wind=${transientWeather.windSpeed.toFixed(1)}m/s ${transientWeather.event} vis=${visMeters}m`
        : `wind.ou(vx=${transientWeather.windX.toFixed(1)}, vz=${transientWeather.windZ.toFixed(1)}, |u|=${transientWeather.windSpeed.toFixed(1)}m/s) | weather.ctmc("${transientWeather.event}", vis=${visMeters}m)`;
    } else if (this.streamModeIdx === 2) {
      const fluidSnippet =
        zone.id === 'caldera'
          ? `flame.curlAdvect(T=1420K) + smoke.karman(bend=${(transientWeather.windX * 0.18).toFixed(2)})`
          : zone.id === 'cove' || zone.id === 'ocean' || zone.id === 'seastacks'
            ? `ocean.gerstner(N=4, t=${this.elapsed.toFixed(1)}) | bruun.shore(A=0.38)`
            : zone.id === 'bayou'
              ? `water.planarMirror(clipY=${this.camPos.y.toFixed(1)}) | moss.catenary()`
              : zone.id === 'steppe'
                ? `campfire.curlAdvect(smoke=true) | hdg=${hdgStr}`
                : `kuramoto.sync(K=0.45, t=${this.elapsed.toFixed(1)}) | hdg=${hdgStr}`;
      this.streamLine =
        fluidSnippet +
        (psychedelicStrength > 0.05
          ? ` | irid=${psychedelicStrength.toFixed(2)}`
          : anomalyVisible
            ? ` | anomaly=active`
            : '');
    } else {
      this.streamLine = this.isCompact
        ? `grid=${this.wordField.width}x${this.wordField.height} ${ditherTag} glitch=${activeGlitchTag}`
        : `ascii.grid(${this.wordField.width}x${this.wordField.height}, cell=${this.cellSizeCss.toFixed(1)}px) | dither="${ditherTag}" | words=${this.wordField.getActiveCount()} | glitch="${activeGlitchTag}"`;
    }

    // Update shadow map at 20Hz on mobile GPUs / 30Hz on desktop
    this.frameIndex++;
    if (this.frameIndex % (this.isMobileGpu ? 3 : 2) === 0) {
      this.renderer.shadowMap.needsUpdate = true;
    }

    // Pass 0: Render throttled 256x256 planar water mirror reflection when near Bayou
    this.world.waterMirror.renderReflection(
      this.renderer,
      this.world.scene,
      this.camera,
      this.elapsed,
    );

    // Pass 1: Render 3D world into 0.5x half-res sceneRT
    this.renderer.setRenderTarget(this.sceneRT);
    this.renderer.render(this.world.scene, this.camera);

    // Pass 2: Spatially varying temporal smoothing (zero circular freeze pops)
    const prevRT = this.temporalFlip ? this.temporalRTB : this.temporalRTA;
    const writeRT = this.temporalFlip ? this.temporalRTA : this.temporalRTB;
    this.temporalFlip = !this.temporalFlip;

    const tu = this.temporalMaterial.uniforms;
    tu.tCurrent.value = this.sceneRT.texture;
    tu.tPrevious.value = prevRT.texture;
    tu.tDepth.value = this.sceneRT.depthTexture;
    tu.uTime.value = this.elapsed;
    tu.uDelta.value = delta;
    tu.uFirstFrame.value = this.isFirstFrame ? 1.0 : 0.0;
    tu.uPalimpsest.value = palimpsest;
    tu.uPanSpeed.value = this.reducedMotion
      ? 0
      : THREE.MathUtils.clamp(mouseSpeed * 0.55, 0, 1);
    this.isFirstFrame = false;

    this.renderer.setRenderTarget(writeRT);
    this.renderer.render(this.temporalScene, this.postCamera);

    if (prismStrength > 0.08) {
      const palNames = [
        'soap-film',
        'aurora',
        'opal',
        'abyss',
        'labradorite',
        'blackbody',
      ];
      const patEqs = [
        `THIN-FILM · Δ = 2nd·cos(θ)  [${palNames[this.prismPalette]}]`,
        `NEWTON RINGS · I = cos(kr²−ωt)  [${palNames[this.prismPalette]}]`,
        `OIL-SLICK fBM · f(p+fbm(p))  [${palNames[this.prismPalette]}]`,
        `CHLADNI WAVE · cos(mx)cos(ny)−cos(nx)cos(my)  [${palNames[this.prismPalette]}]`,
        `JULIA ORBIT TRAP · zₙ₊₁ = zₙ² + c(t)  [${palNames[this.prismPalette]}]`,
      ];
      if (this.hudFormulas.length >= 4) {
        this.hudFormulas[3] = patEqs[this.prismPattern];
      } else {
        this.hudFormulas.push(patEqs[this.prismPattern]);
      }
    }

    // Update integrated 1:1 WebGL ASCII-Layer HUD DataTexture (top controls + bottom live telemetry dock!)
    const topRowOffset = Math.round(this.safeAreaTopPx / this.hudCellCss);
    const bottomRowOffset = Math.round(this.safeAreaBottomPx / this.hudCellCss);
    this.hudGrid.update({
      hasEntered: this.hasEntered,
      isPlaying: this.isPlaying,
      mapOpen: this.mapOpen,
      zenFullscreen: this.zenFullscreen,
      compact: this.isCompact,
      topRowOffset,
      bottomRowOffset,
      zoneLabel: getProceduralZoneName(zone.id, this.nameSeed),
      loopCount: this.loopCount + 1,
      weatherLabel: weatherDef.label,
      formulas: this.hudFormulas,
      musicLine: liveMusicLine,
      censusLine: this.censusLine,
      streamLine: this.streamLine,
      soundEnabled: this.soundEnabled,
      soundActive: this.soundActive,
      beatPulse: audioMetrics.beatPulse,
      hoverTarget: this.hudHover,
      showInitialHint: this.showInitialHint,
    });

    // V19: Occasional restrained concentric pre-ASCII 3D world ripple (~every 26-42s)
    this.rippleCooldown -= delta;
    if (this.rippleCooldown <= 0) {
      this.rippleCooldown = 26.0 + Math.random() * 16.0;
      this.triggerWorldRipple(
        0.007 + Math.random() * 0.0035,
        3.6 + Math.random() * 1.4,
      );
    }
    let curRippleAmp = 0;
    let curRippleRadius = 0;
    if (this.rippleAge < this.rippleDuration) {
      this.rippleAge += delta;
      const tRip = THREE.MathUtils.clamp(
        this.rippleAge / this.rippleDuration,
        0,
        1,
      );
      const sRip = Math.sin(tRip * Math.PI);
      curRippleAmp = sRip * sRip * this.rippleMaxAmp;
      curRippleRadius = tRip * 1.35;
    }

    // Pass 3: Final crisp full-DPR colored ASCII + stationary-grid content slides + 1:1 words + locked HUD
    const u = this.postMaterial.uniforms;
    u.tScene.value = writeRT.texture;
    u.uTime.value = this.elapsed;
    u.uTension.value = effectiveUnease * (0.5 + edgeFactor * 0.6);
    u.uBeatPulse.value = audioMetrics.beatPulse;
    u.uBreathWave.value = audioMetrics.breathWave;
    u.uRainIntensity.value = effectiveRain;
    u.uPollenIntensity.value = Math.max(
      this.currentPollen * 0.4,
      transientWeather.pollenLevel,
    );
    u.uLightningFlash.value = transientWeather.lightningFlash;
    u.uDitherMorph.value = this.ditherMorph;
    u.uDissolve.value = dissolveVal;
    u.uScriptBank.value = getZoneScriptBank(zone.id);
    (u.uRippleOrigin.value as THREE.Vector2).set(
      this.rippleOriginX,
      this.rippleOriginY,
    );
    u.uRippleRadius.value = curRippleRadius;
    u.uRippleAmp.value = curRippleAmp;
    u.uSlipBandY.value = slipCells !== 0 ? this.glitchParamY : -1.0;
    u.uSlipCells.value = slipCells;
    u.uTearColX.value = tearCells !== 0 ? this.glitchParamX : -1.0;
    u.uTearCells.value = tearCells;
    u.uScatterStrength.value = scatterStrength;
    u.uPrismStrength.value = prismStrength;
    u.uPrismPalette.value = this.prismPalette;
    u.uPrismPattern.value = this.prismPattern;
    u.uPrismAngle.value = this.prismAngle;
    (u.uPrismFocus.value as THREE.Vector2).set(
      this.prismFocusX,
      this.prismFocusY,
    );
    u.uPrismScope.value = this.prismScope;
    u.uEdgeWarp.value = edgeWarp;
    (u.uGhostOffset.value as THREE.Vector2).set(this.glitchSlipDir * 2.0, 0.0);
    u.uGhostStrength.value = ghostStrength;
    u.uWaveDrift.value = waveDrift;
    u.uPaperFade.value = paperFade;
    u.uInkBleed.value = inkBleed;
    u.uGlyphEcho.value = glyphEcho;
    u.uGlyphEchoChar.value = this.glitchEchoChar;
    u.uLunarSplit.value = lunarSplit;
    this.accentTargetColor.set(zone.mapColorAccent);
    (u.uColorAccent.value as THREE.Color).lerp(
      this.accentTargetColor,
      1 - Math.exp(-delta * 1.2),
    );
    u.uMouse.value.set(
      (this.smoothMouseX + 1) * 0.5,
      (this.smoothMouseY + 1) * 0.5,
    );
    // Project 3D world moonlight vector into camera view space for directional 3D silhouette rims!
    this.moonDirTmp
      .set(38, 62, -32)
      .normalize()
      .transformDirection(this.camera.matrixWorldInverse);
    const mLen = Math.hypot(this.moonDirTmp.x, this.moonDirTmp.y) || 1;
    (u.uMoonScreenDir.value as THREE.Vector2).set(
      this.moonDirTmp.x / mLen,
      this.moonDirTmp.y / mLen,
    );

    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCamera);

    this.emitHud();
  }

  dispose() {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.canvas.removeEventListener(
      'webglcontextlost',
      this.onContextLostBound,
    );
    this.canvas.removeEventListener(
      'webglcontextrestored',
      this.onContextRestoredBound,
    );
    this.audio.dispose();
    this.world.dispose();
    this.wordField.dispose();
    this.hudGrid.dispose();
    this.glyphAtlas.dispose();
    this.sceneRT.dispose();
    this.temporalRTA.dispose();
    this.temporalRTB.dispose();
    this.temporalMaterial.dispose();
    this.postMaterial.dispose();
    this.renderer.dispose();
  }
}
