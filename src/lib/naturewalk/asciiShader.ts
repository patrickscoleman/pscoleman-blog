import * as THREE from 'three';
import { ATLAS_CHARS_ARRAY, GLYPH_FALLBACKS } from './words';

const ATLAS_COLS = 32;
const ATLAS_ROWS = 16;
const GLYPH_PX = 48;

const MONO_FONT_STACK = `700 ${Math.floor(GLYPH_PX * 0.78)}px ui-monospace, "Geist Mono", Menlo, Monaco, Consolas, "SF Mono", "DejaVu Sans Mono", "Noto Sans Mono", monospace`;

function measureCellSignature(
  testCtx: CanvasRenderingContext2D,
  ch: string,
): { nonZero: number; hash: number } {
  testCtx.fillStyle = '#000000';
  testCtx.fillRect(0, 0, GLYPH_PX, GLYPH_PX);
  testCtx.fillStyle = '#ffffff';
  testCtx.fillText(ch, GLYPH_PX * 0.5, GLYPH_PX * 0.53);
  const data = testCtx.getImageData(0, 0, GLYPH_PX, GLYPH_PX).data;
  let nonZero = 0;
  let hash = 2166136261;
  // Sample every 2nd pixel for instant startup (<2ms across all 256 glyphs)
  for (let i = 0; i < data.length; i += 8) {
    const v = data[i];
    if (v > 24) {
      nonZero++;
      hash = Math.imul(hash ^ (i * 31 + (v >> 4)), 16777619);
    }
  }
  return { nonZero, hash };
}

export function createGlyphAtlas(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * GLYPH_PX;
  canvas.height = ATLAS_ROWS * GLYPH_PX;

  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = MONO_FONT_STACK;

    // Built-in zero-tofu .notdef detector (compares non-ASCII glyphs against missing-glyph box)
    const testCanvas = document.createElement('canvas');
    testCanvas.width = GLYPH_PX;
    testCanvas.height = GLYPH_PX;
    const testCtx = testCanvas.getContext('2d', { willReadFrequently: true });
    let notdefSig = { nonZero: -1, hash: 0 };
    if (testCtx) {
      testCtx.textAlign = 'center';
      testCtx.textBaseline = 'middle';
      testCtx.font = MONO_FONT_STACK;
      notdefSig = measureCellSignature(testCtx, '\uFFFF');
    }

    const maxGlyphWidth = GLYPH_PX * 0.84;

    for (let i = 0; i < ATLAS_CHARS_ARRAY.length && i < 512; i++) {
      let ch = ATLAS_CHARS_ARRAY[i];
      if (ch === ' ') continue;

      // Verify non-ASCII glyphs render natively on this OS; fall back to ASCII twin if tofu/blank
      const cp = ch.codePointAt(0) ?? 0;
      if (cp > 127 && testCtx) {
        const sig = measureCellSignature(testCtx, ch);
        const isMissing =
          sig.nonZero < 3 ||
          (notdefSig.nonZero > 0 &&
            sig.nonZero === notdefSig.nonZero &&
            sig.hash === notdefSig.hash);
        if (isMissing) {
          ch = GLYPH_FALLBACKS[ch] ?? '.';
        }
      }

      const col = i % ATLAS_COLS;
      const row = Math.floor(i / ATLAS_COLS);
      const cx = col * GLYPH_PX + GLYPH_PX * 0.5;
      const cy = row * GLYPH_PX + GLYPH_PX * 0.53;

      // Strict monospace 1:1 width normalization so CJK/Greek/Cyrillic/math never overflow a cell
      const measuredW = ctx.measureText(ch).width;
      if (measuredW > maxGlyphWidth) {
        const scaleX = maxGlyphWidth / measuredW;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(scaleX, Math.min(1.0, scaleX * 1.12));
        ctx.fillText(ch, 0, 0);
        ctx.restore();
      } else {
        ctx.fillText(ch, cx, cy);
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/**
 * Pass 2: Spatially Varying Temporal Smoothing Buffer + Ghostly Temporal Freeze Pocket
 * Preserves the painterly mouse motion blur while occasionally holding a small irregular
 * fBM pocket in time so a ghostly ASCII afterimage lingers and softly dissolves.
 */
const TEMPORAL_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D tCurrent;
  uniform sampler2D tPrevious;
  uniform sampler2D tDepth;
  uniform float uTime;
  uniform float uDelta;
  uniform float uFirstFrame;
  uniform float uPalimpsest; // V16: Calligraphic highlight-only persistence trails (no circle!)
  uniform float uPanSpeed;   // 0..1 live gaze-pan velocity for tactile painterly turn smear
  uniform float uCamNear;
  uniform float uCamFar;

  varying vec2 vUv;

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
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p *= 2.03;
      a *= 0.5;
    }
    return v;
  }

  float linearizeDepth(float z) {
    float ndc = z * 2.0 - 1.0;
    return (2.0 * uCamNear * uCamFar) / max(0.0001, uCamFar + uCamNear - ndc * (uCamFar - uCamNear));
  }

  void main() {
    vec3 curr = texture2D(tCurrent, vUv).rgb;
    if (uFirstFrame > 0.5) {
      gl_FragColor = vec4(curr, 1.0);
      return;
    }
    vec3 prev = texture2D(tPrevious, vUv).rgb;

    float dC = linearizeDepth(texture2D(tDepth, vUv).r);
    float patchTempo = fbm(vUv * vec2(3.2, 2.4) + vec2(uTime * 0.06, -uTime * 0.03));

    // Depth-aware temporal rate: crisp on foreground/mid-ground shapes (<45m), dreamy 5-7 frame drift in distance (>45m)
    float depthRate = mix(15.5, 4.6, smoothstep(26.0, 72.0, dC));
    // Tactile painterly charcoal/ink smear while panning gaze, snapping crisply back when gaze settles
    float panMod = mix(1.0, 0.44, clamp(uPanSpeed, 0.0, 1.0));
    float rate = depthRate * panMod * (0.76 + patchTempo * 0.48);

    float currLum = dot(curr, vec3(0.299, 0.587, 0.114));
    float prevLum = dot(prev, vec3(0.299, 0.587, 0.114));
    float flashBoost = smoothstep(0.50, 0.92, currLum) * 14.0;

    float diff = abs(currLum - prevLum);
    float settle = smoothstep(0.008, 0.048, diff);
    // Foreground/mid-ground edges snap fast when walking steadily so trunks stay locked to tDepth silhouettes
    float nearLock = (1.0 - smoothstep(22.0, 56.0, dC)) * (1.0 - uPanSpeed * 0.65);
    float alpha = 1.0 - exp(-uDelta * (rate * (0.52 + 0.48 * settle) + settle * 11.0 * nearLock + flashBoost));

    // Retinal persistence-of-vision light trails on glowing highlights (fireflies, embers, lanterns, water glints)
    if (prevLum > 0.50 && currLum < prevLum) {
      float glowTrail = smoothstep(0.50, 0.88, prevLum) * 0.80;
      alpha = mix(alpha, 0.22, glowTrail);
    }

    // V16 Glitch: Calligraphic Palimpsest Trails (bright highlights linger smoothly as ink-trails!)
    if (uPalimpsest > 0.01) {
      float brightPrev = smoothstep(0.28, 0.68, prevLum);
      alpha = mix(alpha, 0.045, brightPrev * uPalimpsest);
    }

    vec3 blended = mix(prev, curr, clamp(alpha, 0.005, 0.95));
    // Pack temporal motion-blur energy into alpha channel for motion-only rainbow shimmer!
    float motionEnergy = clamp(diff * 8.5, 0.0, 1.0);
    gl_FragColor = vec4(blended, motionEnergy);
  }
`;

export function createTemporalBlendMaterial(
  currentTexture: THREE.Texture,
  previousTexture: THREE.Texture,
  depthTexture: THREE.Texture,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: TEMPORAL_FRAGMENT_SHADER,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tCurrent: { value: currentTexture },
      tPrevious: { value: previousTexture },
      tDepth: { value: depthTexture },
      uTime: { value: 0 },
      uDelta: { value: 0.016 },
      uFirstFrame: { value: 1.0 },
      uPalimpsest: { value: 0.0 },
      uPanSpeed: { value: 0.0 },
      uCamNear: { value: 0.15 },
      uCamFar: { value: 520.0 },
    },
  });
}

/**
 * Pass 3: Nocturnal Pure Colored ASCII + Bayer Dithering + Native 1:1 Locally-Tinted Words
 * + Cohesive ASCII-Native Glitches (Cell-Locked Stitch Slip & Quiet Symbol Scatter)
 */
const ASCII_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D tScene;
  uniform sampler2D tDepth;
  uniform sampler2D tGlyphs;
  uniform sampler2D tWords;
  uniform sampler2D tHud;

  uniform vec2 uResolution;
  uniform vec2 uWordGridSize;
  uniform vec2 uHudGridSize;
  uniform vec2 uMouse;
  uniform vec2 uMoonScreenDir;   // Projected 2D screen-space moonlight direction for 3D light-aware outlines!
  uniform float uTime;
  uniform float uCamNear;
  uniform float uCamFar;
  uniform float uCellSize;
  uniform float uHudCellSize;
  uniform float uTension;
  uniform float uBeatPulse;
  uniform float uBreathWave;
  uniform float uRainIntensity;
  uniform float uPollenIntensity;
  uniform float uLightningFlash;
  uniform float uDitherMorph;    // 0 = Bayer 4x4, 1 = diagonal crosshatch, 2 = organic stipple
  uniform float uDissolve;       // 0..1 soft ASCII dissolve on map zone jumps
  uniform float uScriptBank;     // 0 = classic, 1 = East Asian, 2 = Greek, 3 = Cyrillic, 4 = Hangul, 5 = Braille/Runic, 6 = Calligraphic
  uniform vec2 uRippleOrigin;    // V19: Subtle pre-ASCII 3D world ripple origin (0..1 UV)
  uniform float uRippleRadius;   // Expanding phase ring radius
  uniform float uRippleAmp;      // Gentle displacement amplitude (0..0.012)

  // Strictly stationary-grid V16 artful ASCII glitches (ZERO circular pops!)
  uniform float uSlipBandY;      // #1 Tapered Horizontal Content Slide band Y (0..1)
  uniform float uSlipCells;      // integer-locked horizontal content slide (-4..+4 cells)
  uniform float uTearColX;       // #2 Tapered Vertical Content Slide column X (0..1)
  uniform float uTearCells;      // integer-locked vertical content slide (-5..+5 cells)
  uniform float uScatterStrength;// #3 Organic fBM Symbol Rustle
  uniform float uPrismStrength;  // #4 Diverse Spectral Iridescence & Fractal Interference
  uniform float uPrismPalette;   // 0..5 (Soap-Film, Boreal Aurora, Eclipse Opal, Abyss, Labradorite, Blackbody)
  uniform float uPrismPattern;   // 0..4 (Random Sweep, Newton Rings, fBM Oil-Slick, Chladni Wave, Julia Fractal)
  uniform float uPrismAngle;     // Random azimuth angle / seed per bloom
  uniform vec2 uPrismFocus;      // Random focus UV for Newton rings / Julia center
  uniform float uPrismScope;     // 0=Sky Veil, 1=All-Over, 2=Shape Edges, 3=Motion-Blur Trails
  uniform float uEdgeWarp;       // Gentle wavy/bendy 3D depth-silhouette contour warp
  uniform vec2 uGhostOffset;     // #5 Retinal Double-Exposure Echo (in cells)
  uniform float uGhostStrength;
  uniform float uWaveDrift;      // #6 Harmonic Wave-Ribbon Drift (sinusoidal row shimmer)
  uniform float uPaperFade;      // #7 Basinski Paper-Fade Erosion (fBM ink lifting off rice paper)
  uniform float uInkBleed;       // #8 Charcoal Ink-Bleed Sweep (vertical dither-rank etching sweep)
  uniform float uGlyphEcho;      // #9 Typographic Haiku Bleed (haiku letters seeding into edges)
  uniform float uGlyphEchoChar;  // atlas index of active haiku letter
  uniform float uLunarSplit;     // #10 Dew-Glass Lunar Split (1-cell highlight gold/cyan refraction)

  uniform vec3 uColorBg;
  uniform vec3 uColorFg;
  uniform vec3 uColorAccent;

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
      p = rot * p * 2.05;
      a *= 0.5;
    }
    return v;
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

  float linearizeDepth(float d) {
    float z = d * 2.0 - 1.0;
    return (2.0 * uCamNear * uCamFar) / max(0.0001, uCamFar + uCamNear - z * (uCamFar - uCamNear));
  }

  // ACES Filmic HDR Tone Mapping (rolls incandescent HDR light cores smoothly into white-gold!)
  vec3 acesFilm(vec3 x) {
    float a = 2.51;
    float b = 0.03;
    float c = 2.43;
    float d = 0.59;
    float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  vec3 gradeOrganicColor(vec3 rgb, float targetLum) {
    float l = max(0.001, dot(rgb, vec3(0.299, 0.587, 0.114)));
    // Richer organic chromatic separation so foliage, bark, water, stone, wildlife & fire read unmistakably
    vec3 chroma = mix(vec3(l), rgb, 1.66);
    vec3 scaled = chroma * (targetLum / l) * vec3(1.01, 1.04, 1.06);
    // Subtle cool-shadow / warm-highlight tonal depth while preserving nocturnal atmosphere
    vec3 tonal = mix(scaled * vec3(0.88, 0.97, 1.14), scaled * vec3(1.08, 1.04, 0.97), smoothstep(0.18, 0.78, targetLum));
    return mix(uColorBg, clamp(tonal, 0.0, 1.0), smoothstep(0.025, 0.16, targetLum));
  }

  // Subtle hue skew so local word color feels harmoniously "just slightly off"
  vec3 shiftSlightlyOff(vec3 col, float amount) {
    vec3 skewed = vec3(
      col.r * 0.88 + col.g * 0.16,
      col.g * 0.90 + col.b * 0.14,
      col.b * 0.86 + col.r * 0.18
    );
    return mix(col, skewed, amount);
  }

  // V20: 6 Physically & Mathematically Grounded Spectral Palettes (Inigo Quilez cosine + thin-film dispersion)
  vec3 evalSpectralPalette(float t, float pal) {
    float p = floor(pal + 0.5);
    if (p < 0.5) {
      // 0: Physical Soap-Film Dispersion (lambda = 650, 532, 460 nm) -> pearlescent cyan, copper, magenta, gold
      vec3 phase = 6.28318 * (t * vec3(1.0, 1.22, 1.41) + vec3(0.08, 0.29, 0.56));
      return 0.52 + 0.44 * cos(phase);
    } else if (p < 1.5) {
      // 1: Boreal Aurora (Oxygen 557.7nm emerald + Nitrogen 427.8nm violet + crimson upper fringe)
      return vec3(0.32, 0.56, 0.58) + vec3(0.38, 0.42, 0.40) * cos(6.28318 * (t * vec3(0.85, 1.0, 0.92) + vec3(0.62, 0.12, 0.34)));
    } else if (p < 2.5) {
      // 2: Solar-Eclipse Opal / Twilight (burnt amber, rose-gold, dusty peach, indigo-plum, pearl)
      return vec3(0.56, 0.46, 0.54) + vec3(0.42, 0.34, 0.38) * cos(6.28318 * (t * vec3(0.9, 0.85, 1.0) + vec3(0.02, 0.18, 0.48)));
    } else if (p < 3.5) {
      // 3: Bioluminescent Abyss (electric turquoise, cobalt, seafoam mint, ultramarine)
      return vec3(0.18, 0.56, 0.72) + vec3(0.24, 0.40, 0.28) * cos(6.28318 * (t * vec3(0.75, 1.0, 0.85) + vec3(0.45, 0.08, 0.20)));
    } else if (p < 4.5) {
      // 4: Labradorite / Mineral Peacock (iridescent bronze, malachite, sapphire, antique violet)
      return vec3(0.44, 0.50, 0.48) + vec3(0.44, 0.40, 0.44) * cos(6.28318 * (t * vec3(1.0, 0.9, 1.1) + vec3(0.15, 0.42, 0.72)));
    } else {
      // 5: Volcanic Blackbody / Obsidian Opal (deep violet -> ruby -> molten saffron -> ivory)
      return vec3(0.58, 0.36, 0.32) + vec3(0.42, 0.40, 0.34) * cos(6.28318 * (t * vec3(0.7, 0.85, 1.0) + vec3(0.0, 0.14, 0.44)));
    }
  }

  // V20: 5 Spatial Interference & Fractal Topologies (Random Sweep, Newton Rings, fBM Oil, Chladni, Julia Fractal)
  vec2 evalPrismField(vec2 uv, float aspect, float pat, float angle, vec2 focus, float time) {
    float p = floor(pat + 0.5);
    vec2 centered = (uv - focus) * vec2(aspect, 1.0);

    if (p < 0.5) {
      // 0: Random-Angle Thin-Film Sweep
      vec2 dir = vec2(cos(angle), sin(angle));
      float proj = dot(centered, dir);
      float w = sin(proj * 4.2 - time * 1.45) * 0.5 + 0.5;
      return vec2(proj * 1.1 - time * 0.28, smoothstep(0.32, 0.90, w));
    } else if (p < 1.5) {
      // 1: Concentric Newton's Rings / Fresnel Interference: cos(k*r^2 - w*t)
      float r2 = dot(centered, centered);
      float rings = 0.5 + 0.5 * cos(r2 * 18.0 - time * 2.2);
      float env = exp(-r2 * 1.35);
      return vec2(r2 * 2.4 - time * 0.25, smoothstep(0.25, 0.88, rings) * (0.35 + 0.65 * env));
    } else if (p < 2.5) {
      // 2: Domain-Warped fBM Oil-Slick Swirls
      vec2 q = uv * vec2(3.6, 2.8) + vec2(cos(angle) * time * 0.18, sin(angle) * time * 0.14);
      float f1 = fbm(q);
      float f2 = fbm(q + vec2(f1 * 2.4, -f1 * 1.8));
      return vec2(f2 * 1.8 + time * 0.12, smoothstep(0.36, 0.78, f2));
    } else if (p < 3.5) {
      // 3: Chladni Harmonic Standing Waves: cos(m*x)*cos(n*y) - cos(n*x)*cos(m*y)
      float m = 4.0 + floor(mod(angle * 3.0, 3.0));
      float n = m + 2.0;
      float ch = cos(centered.x * m * 2.4 + time * 0.6) * cos(centered.y * n * 2.4 - time * 0.5)
               - cos(centered.x * n * 2.4 - time * 0.4) * cos(centered.y * m * 2.4 + time * 0.5);
      float nodal = 1.0 - smoothstep(0.0, 0.58, abs(ch));
      return vec2(ch * 0.65 + time * 0.18, nodal);
    } else {
      // 4: 8-Iteration Orbit-Trap Julia-Set Fractal: z_{n+1} = z_n^2 + c(t)
      vec2 z = centered * 2.15;
      float ca = angle + time * 0.22;
      vec2 c = 0.7885 * vec2(cos(ca), sin(ca));
      float minTrap = 10.0;
      float smoothIter = 0.0;
      for (int i = 0; i < 8; i++) {
        z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
        float trap = min(abs(z.x), abs(z.y));
        minTrap = min(minTrap, trap);
        if (dot(z, z) < 16.0) smoothIter += 1.0;
      }
      float filament = exp(-minTrap * 5.2);
      float phase = smoothIter * 0.14 + filament * 0.85 + time * 0.12;
      return vec2(phase, clamp(filament * 1.15, 0.0, 1.0));
    }
  }

  void main() {
    vec2 frag = gl_FragCoord.xy;
    float cellSize = max(4.2, uCellSize);

    // Stationary ASCII grid anchored to horizontal center on the horizon line (~36% from bottom)
    // so cell-size breathing radiates smoothly in/out from the horizon vanishing point instead of bottom-left!
    vec2 gridAnchor = vec2(uResolution.x * 0.5, uResolution.y * 0.36);
    vec2 relFrag = frag - gridAnchor;
    vec2 rawCell = floor(relFrag / cellSize);
    vec2 cellUv = fract(relFrag / cellSize);

    float normRowY = (gridAnchor.y + (rawCell.y + 0.5) * cellSize) / uResolution.y;
    float normColX = (gridAnchor.x + (rawCell.x + 0.5) * cellSize) / uResolution.x;

    // Glitch #1: Cosine-Tapered Horizontal Content Slide (fluid silk ribbon shear inside fixed cells)
    float slipBandHalf = (cellSize * 3.6) / uResolution.y;
    float slipDist = clamp(abs(normRowY - uSlipBandY) / max(0.001, slipBandHalf), 0.0, 1.0);
    float slipTaper = 0.5 + 0.5 * cos(slipDist * 3.14159);
    float slideX = floor(uSlipCells * slipTaper + 0.5);

    // Glitch #6: Harmonic Wave-Ribbon Drift (sinusoidal standing wave shimmering through fixed grid!)
    if (uWaveDrift > 0.01) {
      float waveShift = sin(rawCell.y * 0.16 + uTime * 4.2) * 2.4 * uWaveDrift;
      slideX += floor(waveShift + 0.5);
    }

    // Glitch #2: Cosine-Tapered Vertical Content Slide (narrow columns cascade vertically inside fixed cells)
    float tearColHalf = (cellSize * 2.8) / uResolution.x;
    float tearDist = clamp(abs(normColX - uTearColX) / max(0.001, tearColHalf), 0.0, 1.0);
    float tearTaper = 0.5 + 0.5 * cos(tearDist * 3.14159);
    float slideY = floor(uTearCells * tearTaper + 0.5);

    vec2 cellCoord = vec2(rawCell.x + slideX, rawCell.y + slideY);
    vec2 cellCenterUv = (gridAnchor + (cellCoord + 0.5) * cellSize) / uResolution;

    // Gentle organic GLSL fBM edge fray
    float aspect = uResolution.x / uResolution.y;
    vec2 flowUv = cellCenterUv * vec2(5.2, 3.8) + vec2(uTime * 0.045, -uTime * 0.02);
    float nA = fbm(flowUv) - 0.5;
    float nB = fbm(flowUv + vec2(4.2, -2.7)) - 0.5;
    vec2 organicWarp = vec2(nA, nB) * (cellSize * 0.48) / uResolution;
    vec2 sampleUv = cellCenterUv + organicWarp;

    // V19 Pre-ASCII 3D World Breath (~0.5% subtle swell synced to Eno music) + Rare Concentric Ripple
    // Operates cleanly between the 3D scene and the ASCII layer so the ASCII grid stays rock-steady!
    sampleUv -= (sampleUv - vec2(0.5)) * (uBreathWave - 0.5) * 0.011;
    if (uRippleAmp > 0.0002) {
      vec2 dRip = (sampleUv - uRippleOrigin) * vec2(aspect, 1.0);
      float rRip = length(dRip);
      float ringEnv = exp(-pow((rRip - uRippleRadius) / 0.14, 2.0));
      float wave = sin((rRip - uRippleRadius) * 42.0) * ringEnv * uRippleAmp;
      vec2 dirRip = rRip > 0.001 ? dRip / rRip : vec2(0.0);
      sampleUv += dirRip * wave / vec2(aspect, 1.0);
    }
    sampleUv = clamp(sampleUv, 0.002, 0.998);

    // 4-tap directional sampling on the temporally smoothed HDR scene + 8-tap selective HDR corona bloom!
    vec2 tap = (cellSize * 0.36) / uResolution;
    vec3 sL = texture2D(tScene, clamp(sampleUv + vec2(-tap.x, 0.0), 0.001, 0.999)).rgb;
    vec3 sR = texture2D(tScene, clamp(sampleUv + vec2( tap.x, 0.0), 0.001, 0.999)).rgb;
    vec3 sD = texture2D(tScene, clamp(sampleUv + vec2(0.0, -tap.y), 0.001, 0.999)).rgb;
    vec3 sU = texture2D(tScene, clamp(sampleUv + vec2(0.0,  tap.y), 0.001, 0.999)).rgb;
    vec3 hdrRgb = (sL + sR + sD + sU) * 0.25;

    // Dual-Stage Selective HDR Corona Bloom: tight inner halo (2.15x) + wide outer glow (4.6x) strictly for > 0.90 HDR!
    vec2 bloomR = (cellSize * 2.15) / uResolution;
    vec3 bSum = vec3(0.0);
    bSum += max(vec3(0.0), texture2D(tScene, clamp(sampleUv + vec2( bloomR.x, 0.0), 0.001, 0.999)).rgb - 0.90);
    bSum += max(vec3(0.0), texture2D(tScene, clamp(sampleUv + vec2(-bloomR.x, 0.0), 0.001, 0.999)).rgb - 0.90);
    bSum += max(vec3(0.0), texture2D(tScene, clamp(sampleUv + vec2(0.0,  bloomR.y), 0.001, 0.999)).rgb - 0.90);
    bSum += max(vec3(0.0), texture2D(tScene, clamp(sampleUv + vec2(0.0, -bloomR.y), 0.001, 0.999)).rgb - 0.90);
    vec2 bDiag = bloomR * 0.72;
    bSum += max(vec3(0.0), texture2D(tScene, clamp(sampleUv + vec2( bDiag.x,  bDiag.y), 0.001, 0.999)).rgb - 0.90);
    bSum += max(vec3(0.0), texture2D(tScene, clamp(sampleUv + vec2(-bDiag.x,  bDiag.y), 0.001, 0.999)).rgb - 0.90);
    bSum += max(vec3(0.0), texture2D(tScene, clamp(sampleUv + vec2( bDiag.x, -bDiag.y), 0.001, 0.999)).rgb - 0.90);
    bSum += max(vec3(0.0), texture2D(tScene, clamp(sampleUv + vec2(-bDiag.x, -bDiag.y), 0.001, 0.999)).rgb - 0.90);

    vec2 wideR = (cellSize * 4.6) / uResolution;
    vec3 wSum = vec3(0.0);
    wSum += max(vec3(0.0), texture2D(tScene, clamp(sampleUv + vec2( wideR.x,  wideR.y * 0.6), 0.001, 0.999)).rgb - 0.92);
    wSum += max(vec3(0.0), texture2D(tScene, clamp(sampleUv + vec2(-wideR.x,  wideR.y * 0.6), 0.001, 0.999)).rgb - 0.92);
    wSum += max(vec3(0.0), texture2D(tScene, clamp(sampleUv + vec2( wideR.x, -wideR.y * 0.6), 0.001, 0.999)).rgb - 0.92);
    wSum += max(vec3(0.0), texture2D(tScene, clamp(sampleUv + vec2(-wideR.x, -wideR.y * 0.6), 0.001, 0.999)).rgb - 0.92);

    vec3 hdrCorona = (bSum * 0.125) * 0.88 + (wSum * 0.25) * 0.44;

    vec3 combinedHdr = hdrRgb + hdrCorona;
    vec3 sceneRgb = acesFilm(combinedHdr * 1.12);
    float hdrExcess = max(0.0, dot(combinedHdr, vec3(0.299, 0.587, 0.114)) - 0.78);

    // Zero-cost hardware DepthTexture silhouette & linear distance sampling (+ optional wavy edge bend!)
    vec2 depthUv = sampleUv;
    if (uEdgeWarp > 0.0001) {
      depthUv = clamp(
        sampleUv + vec2(sin(sampleUv.y * 16.0 + uTime * 2.4), cos(sampleUv.x * 13.0 - uTime * 1.9)) * uEdgeWarp,
        0.001,
        0.999
      );
    }
    vec2 dTap = (cellSize * 0.46) / uResolution;
    float dC = linearizeDepth(texture2D(tDepth, depthUv).r);
    float dL = linearizeDepth(texture2D(tDepth, clamp(depthUv + vec2(-dTap.x, 0.0), 0.001, 0.999)).r);
    float dR = linearizeDepth(texture2D(tDepth, clamp(depthUv + vec2( dTap.x, 0.0), 0.001, 0.999)).r);
    float dD = linearizeDepth(texture2D(tDepth, clamp(depthUv + vec2(0.0, -dTap.y), 0.001, 0.999)).r);
    float dU = linearizeDepth(texture2D(tDepth, clamp(depthUv + vec2(0.0,  dTap.y), 0.001, 0.999)).r);
    float motionEnergy = texture2D(tScene, sampleUv).a;
    float minNeighborD = min(min(dL, dR), min(dD, dU));
    float dGx = (dR - dL) / max(1.8, dC);
    float dGy = (dU - dD) / max(1.8, dC);
    float depthEdge = length(vec2(dGx, dGy));
    float isNearSide = step(dC, minNeighborD + max(0.35, dC * 0.08));
    // Asymmetric "Lost-and-Found" edge masks: sharp 1-cell found edge on foreground/mid-ground lit side,
    // soft feathered lost edge on shadow side & far distance!
    float foundDistFade = 1.0 - smoothstep(52.0, 108.0, dC);
    float lostDistFade = 1.0 - smoothstep(75.0, 128.0, dC);
    float sharpEdge = smoothstep(0.08, 0.20, depthEdge) * foundDistFade;
    float softEdge = smoothstep(0.16, 0.54, depthEdge) * lostDistFade;
    float normDepth = clamp((dC - 2.0) / 115.0, 0.0, 1.0);

    float lL = dot(sL, vec3(0.299, 0.587, 0.114));
    float lR = dot(sR, vec3(0.299, 0.587, 0.114));
    float lD = dot(sD, vec3(0.299, 0.587, 0.114));
    float lU = dot(sU, vec3(0.299, 0.587, 0.114));
    float rawLum = (lL + lR + lD + lU) * 0.25;

    // Clearer nocturnal visibility so trees, wildlife, water & terrain read crisply at higher density
    float lum = pow(clamp(rawLum, 0.0, 1.0), 0.70);

    float mouseDist = length((cellCenterUv - uMouse) * vec2(aspect, 1.0));
    float lanternBoost = exp(-mouseDist * 2.5) * 0.17;

    float mistEddy = fbm(cellCenterUv * vec2(3.8, 2.8) + vec2(uTime * 0.06, uTime * 0.025));
    float mistLift = smoothstep(0.60, 0.90, mistEddy) * 0.085 * (0.7 + 0.5 * uBreathWave);

    vec2 rippleOrigin = vec2(0.5 + (uMouse.x - 0.5) * 0.18, 0.68);
    float radDist = length((cellCenterUv - rippleOrigin) * vec2(aspect, 1.0));
    float waveRing = sin(radDist * 12.0 - uTime * 2.1) * 0.5 + 0.5;
    float musicRipple =
      waveRing * (0.045 * uBeatPulse + 0.026 * uBreathWave) * smoothstep(0.15, 0.85, cellCenterUv.y)
      + 0.035 * uBeatPulse * exp(-radDist * 2.0);

    float weatherGlow = 0.0;
    if (uRainIntensity > 0.04) {
      vec2 rainCoord = vec2(cellCoord.x + floor(cellCoord.y * 0.25), cellCoord.y + floor(uTime * 22.0));
      float drop = step(0.986 - uRainIntensity * 0.016, hash12(rainCoord));
      weatherGlow += drop * 0.36 * uRainIntensity;
    }
    if (uPollenIntensity > 0.04) {
      vec2 polCoord = vec2(cellCoord.x - floor(uTime * 1.6), cellCoord.y + floor(sin(cellCoord.x * 0.2 + uTime) * 1.5));
      float mote = step(0.992 - uPollenIntensity * 0.010, hash12(polCoord));
      weatherGlow += mote * 0.28 * uPollenIntensity * (0.7 + 0.5 * uBeatPulse);
    }

    // Distant heat lightning sheet flash illuminating the upper horizon/sky from behind
    float lightningGlow = uLightningFlash * smoothstep(0.32, 0.92, cellCenterUv.y) * 0.42;

    // Expanded contrast range & deeper filmic S-curve: velvety nocturnal shadows + reserved highlight/HDR headroom!
    float combined = lum + lanternBoost + mistLift + musicRipple + weatherGlow + lightningGlow + hdrExcess * 0.52;
    float linearRange = smoothstep(0.042, 0.84, combined);
    float sCurve = linearRange * linearRange * (3.0 - 2.0 * linearRange);
    float nocturnalLum = mix(linearRange, sCurve, 0.48);

    // Seamless dither-pattern morphing: Bayer 4x4 <-> diagonal ink crosshatch <-> organic stipple
    // Anchored to rawCell so the dither fabric stays completely stationary during content slides
    float bayerRaw = bayer4x4(rawCell);
    float hatchRaw = fract((rawCell.x + rawCell.y) * 0.25);
    float organicRaw = hash12(rawCell * 1.37 + 7.1);
    float ditherPat = uDitherMorph < 1.0
      ? mix(bayerRaw, hatchRaw, uDitherMorph)
      : mix(hatchRaw, organicRaw, clamp(uDitherMorph - 1.0, 0.0, 1.0));

    float bayerCell = ditherPat - 0.5;
    // Glitch #8: Charcoal Ink-Bleed Sweep (vertical etching plate sweep deepening shadows & gleaming edges)
    float inkShift = 0.0;
    if (uInkBleed > 0.01) {
      float sweep = sin(cellCenterUv.y * 3.14159 - uTime * 1.4) * 0.5 + 0.5;
      inkShift = (sweep - 0.55) * 0.28 * uInkBleed;
    }
    float cellJitter = (hash12(rawCell) - 0.5) * 0.045;
    // Asymmetric "Lost-and-Found" 3D Silhouette Shading + Distance-Immune Emissive Glow:
    vec2 outNorm = depthEdge > 0.001 ? normalize(vec2(dGx, dGy)) : vec2(0.0, 1.0);
    float moonRimAlign = dot(outNorm, normalize(uMoonScreenDir));
    float coronaMag = clamp(dot(hdrCorona, vec3(0.299, 0.587, 0.114)) * 2.5, 0.0, 1.0);
    float flashRim = clamp(coronaMag + uLightningFlash * max(0.0, outNorm.y) * 1.1, 0.0, 1.0);
    float litWeight = clamp(smoothstep(-0.05, 0.28, moonRimAlign) + flashRim, 0.0, 1.0);
    float foundEdge = sharpEdge * litWeight;
    float lostEdge = softEdge * (1.0 - litWeight);
    float silhouette = max(foundEdge, lostEdge);

    // Exempt glowing HDR light sources from distance darkening so fireflies/mushrooms/crystals gleam clearly!
    float emissiveLift = clamp(hdrExcess * 1.45 + coronaMag * 0.65, 0.0, 1.0);
    float baseDepthWeight = mix(1.08, 0.83, smoothstep(0.22, 0.88, normDepth));
    float depthWeight = mix(baseDepthWeight, 1.16, emissiveLift);

    // Sharp found edge on lit side (+0.34 rim + 1-cell dark contrast notch behind it);
    // Soft lost edge on shadow side (-0.18 gentle charcoal dissolve into darkness)
    float litRim = foundEdge * (max(0.0, moonRimAlign) * 0.34 + flashRim * 0.30);
    float shadowCrease = lostEdge * max(0.0, -moonRimAlign) * (1.0 - flashRim * 0.85) * 0.18;
    float farNotch = -0.32 * foundEdge - 0.08 * lostEdge;
    float rimContrast = isNearSide > 0.5 ? (litRim - shadowCrease) : farNotch;

    // Zero-cost depth-concavity contact AO grounding (grounds tree bases, boulders & canyon creases into terrain!)
    float avgNeighborD = (dL + dR + dD + dU) * 0.25;
    float concavity = clamp((dC - avgNeighborD) / max(1.2, dC * 0.075), 0.0, 1.0)
      * (1.0 - smoothstep(42.0, 96.0, dC))
      * (1.0 - emissiveLift);

    // Lock dither speckle ONLY on the sharp lit found-edge & bright highlight crests;
    // keep full organic dither feathering across the soft shadow lost-edge!
    float highlightCalm = smoothstep(0.70, 0.92, nocturnalLum) * 0.45;
    float edgeLock = 1.0 - clamp(foundEdge * 0.82 + highlightCalm, 0.0, 0.88);
    float specBoost = smoothstep(0.72, 0.94, nocturnalLum) * isNearSide * 0.08;
    float ditheredLum = clamp(nocturnalLum * depthWeight + specBoost - concavity * 0.14 + (bayerCell * 0.24 + cellJitter) * edgeLock + inkShift + rimContrast, 0.0, 1.0);
    if (foundEdge > 0.28 && isNearSide > 0.5) {
      ditheredLum = max(ditheredLum, 0.25 * foundEdge * (0.65 + 0.35 * max(0.0, moonRimAlign)));
    }

    // Glitch #5: Retinal Double-Exposure Echo (luminous silhouettes faintly echo +-2 cells inside fixed grid)
    if (uGhostStrength > 0.01) {
      vec2 ghostUv = clamp(sampleUv + (uGhostOffset * cellSize) / uResolution, 0.002, 0.998);
      vec3 gRgb = texture2D(tScene, ghostUv).rgb;
      float gLum = dot(gRgb, vec3(0.299, 0.587, 0.114));
      float ghostSignal = smoothstep(0.22, 0.65, gLum) * uGhostStrength * 0.42;
      ditheredLum = clamp(ditheredLum + ghostSignal, 0.0, 1.0);
      sceneRgb = mix(sceneRgb, gRgb, ghostSignal * 0.55);
    }

    // True empty space in deep darkness
    float glyphIdx = ditheredLum < 0.05 ? 0.0 : floor(clamp(ditheredLum * 31.999, 1.0, 31.0));

    // Directional 3D surface strokes (Bank 1: slots 32..47) driven by BOTH luminance AND true 3D depth silhouettes!
    float gx = lR - lL;
    float gy = lU - lD;
    float edgeMag = length(vec2(gx, gy));
    bool usedDirectional = false;
    // Directional contour glyphs snap sharply on found (lit) edges, leaving shadow edges soft & organic
    bool isDepthContour = foundEdge > 0.32 && isNearSide > 0.5 && ditheredLum > 0.08;
    if (glyphIdx > 0.5 && (isDepthContour || (edgeMag > 0.075 && ditheredLum > 0.14 && ditheredLum < 0.84))) {
      float egx = isDepthContour ? dGx : gx;
      float egy = isDepthContour ? dGy : gy;
      float absGx = abs(egx);
      float absGy = abs(egy);
      usedDirectional = true;
      if (absGx > absGy * 1.65) {
        // Vertical 3D trunks, bamboo canes, waterfalls: │ ║ ┃ ┆ ╎ (37..41)
        glyphIdx = ditheredLum > 0.62 ? 39.0 : (ditheredLum > 0.44 ? 38.0 : (ditheredLum > 0.28 ? 37.0 : 40.0));
      } else if (absGy > absGx * 1.65) {
        // Horizontal 3D swells, strata, horizon ridges: ─ ═ ╌ ≈ ∿ (32..36)
        glyphIdx = ditheredLum > 0.60 ? 33.0 : (ditheredLum > 0.42 ? 35.0 : (ditheredLum > 0.26 ? 32.0 : 34.0));
      } else if (egx * egy > 0.0) {
        // Ascending slope / arch curve: ╱ ╭ ╯ (42, 44, 47)
        glyphIdx = ditheredLum > 0.52 ? 42.0 : (egx > 0.0 ? 44.0 : 47.0);
      } else {
        // Descending slope / arch curve: ╲ ╮ ╰ (43, 45, 46)
        glyphIdx = ditheredLum > 0.52 ? 43.0 : (egx > 0.0 ? 45.0 : 46.0);
      }
    }

    // Subtle biome-tuned 6-bank cross-script textures (24 density-ordered steps per bank in slots 256..399!)
    if (!usedDirectional && uScriptBank > 0.5 && glyphIdx > 2.5 && ditheredLum > 0.14 && ditheredLum < 0.90) {
      float scriptPatch = fbm(cellCenterUv * vec2(4.6, 3.4) + vec2(uTime * 0.02, -uTime * 0.015));
      float scriptRoll = hash12(rawCell * 1.73 + 11.3);
      if (scriptPatch > 0.50 && scriptRoll < 0.30) {
        float bankStep = floor(clamp(ditheredLum * 23.999, 1.0, 23.0));
        float bankIndex = floor(clamp(uScriptBank - 1.0, 0.0, 5.0) + 0.5);
        glyphIdx = 256.0 + bankIndex * 24.0 + bankStep;
      }
    }

    // Glitch #3: Organic fBM Symbol Rustle (drifting wind-wisps rustle glyphs — ZERO circular boundary)
    if (uScatterStrength > 0.01 && glyphIdx > 0.5) {
      float wisp = fbm(cellCenterUv * vec2(4.2, 3.0) + vec2(uTime * 0.35, -uTime * 0.18));
      float rustleMask = smoothstep(0.56, 0.78, wisp) * uScatterStrength;
      float scatterRoll = hash12(rawCell + floor(uTime * 9.0));
      if (scatterRoll < rustleMask * 0.32) {
        glyphIdx = 10.0 + floor(hash12(rawCell * 1.7 + floor(uTime * 7.0)) * 12.99);
      }
    }

    // Glitch #7: Basinski Paper-Fade Erosion (fBM wave softly lifts mid-density ink into quiet negative space)
    if (uPaperFade > 0.01 && glyphIdx > 0.5 && ditheredLum < 0.68) {
      float fadeWave = fbm(cellCenterUv * vec2(3.4, 2.6) + vec2(-uTime * 0.22, uTime * 0.14));
      float erodeMask = smoothstep(0.46, 0.74, fadeWave) * uPaperFade;
      if (hash12(rawCell * 1.3 + floor(uTime * 4.0)) < erodeMask * 0.55) {
        glyphIdx = hash12(rawCell) < 0.4 ? 1.0 : 0.0; // lift gently to '.' or empty space
      }
    }

    // Glitch #9: Typographic Haiku Bleed (active haiku letters briefly seed into nearby silhouette edges!)
    if (uGlyphEcho > 0.01 && glyphIdx > 0.5 && edgeMag > 0.06 && uGlyphEchoChar >= 84.0) {
      float echoRoll = hash12(rawCell * 2.1 + floor(uTime * 5.0));
      if (echoRoll < uGlyphEcho * 0.22) {
        glyphIdx = uGlyphEchoChar;
      }
    }

    // Native 1:1 Embedded Single-Word Layer (follows horizon-centered grid & cell slip!)
    vec2 wordOriginOffset = floor(gridAnchor / cellSize);
    vec2 wordGridCell = cellCoord + wordOriginOffset;
    vec2 wordLookup = vec2(wordGridCell.x, uWordGridSize.y - 1.0 - wordGridCell.y);
    float isWordCell = 0.0;
    float wordAlpha = 0.0;
    float wordIsEerie = 0.0;
    float wordCharIdx = 0.0;

    if (
      wordLookup.x >= 0.0 && wordLookup.x < uWordGridSize.x &&
      wordLookup.y >= 0.0 && wordLookup.y < uWordGridSize.y
    ) {
      vec2 wordUv = (wordLookup + 0.5) / uWordGridSize;
      vec4 wordData = texture2D(tWords, wordUv);
      wordCharIdx = floor(wordData.r * 255.0 + 0.5);
      wordAlpha = wordData.g;
      wordIsEerie = wordData.b;
      if (wordCharIdx >= 1.0 && wordAlpha > 0.02) {
        isWordCell = 1.0;
      }
    }

    float glyphMask = sampleGlyph(glyphIdx, cellUv);

    float qSteps = 14.0;
    // Reserve 0.80..1.00 luminance headroom exclusively for lit highlights, found-edges & HDR emissive cores!
    float baseTargetLum = min(0.84, pow(ditheredLum, 1.08) * 0.84 + 0.02);
    float hdrTargetLum = mix(baseTargetLum, 1.0, clamp(emissiveLift * 0.92 + specBoost * 2.5, 0.0, 1.0));
    vec3 rawGlyphColor = gradeOrganicColor(sceneRgb, hdrTargetLum);
    // Cool-horizon atmospheric perspective tint (exempting glowing HDR light sources!)
    vec3 farTint = vec3(0.20, 0.32, 0.46) * (0.38 + 0.62 * ditheredLum);
    rawGlyphColor = mix(rawGlyphColor, farTint, smoothstep(0.32, 0.92, normDepth) * 0.26 * (1.0 - emissiveLift));
    // Direct luminous corona lift + incandescent core roll-off on blazing HDR light sources
    rawGlyphColor = min(vec3(1.0), rawGlyphColor + hdrCorona * 0.72);
    float coreRoll = smoothstep(0.35, 1.65, hdrExcess) * 0.62;
    rawGlyphColor = mix(rawGlyphColor, vec3(1.0, 0.98, 0.94), coreRoll);
    if (isDepthContour) {
      // Sharp found-edge rim tint: crisp moonlit silver or warm local flash bounce
      if (flashRim > 0.08) {
        vec3 flashCol = coronaMag > 0.05
          ? acesFilm(hdrCorona * 3.2)
          : vec3(0.76, 0.88, 1.0);
        rawGlyphColor = mix(rawGlyphColor, flashCol, clamp(flashRim * 0.76, 0.0, 0.86));
      } else if (moonRimAlign > 0.05) {
        rawGlyphColor = mix(rawGlyphColor, min(vec3(1.0), rawGlyphColor * 1.42 + vec3(0.11, 0.13, 0.15)), clamp(moonRimAlign * 0.65, 0.0, 0.68));
      }
    } else if (lostEdge > 0.20 && isNearSide > 0.5) {
      // Soft lost-edge shadow dissolution
      rawGlyphColor *= (1.0 - lostEdge * 0.26);
    } else if (foundEdge > 0.28 && isNearSide < 0.5) {
      // Tight 1-cell dark contrast notch immediately behind sharp lit found-edges
      rawGlyphColor *= (1.0 - foundEdge * 0.52);
    }
    vec3 glyphColor = floor(clamp(rawGlyphColor + bayerCell * 0.09, 0.0, 0.999) * qSteps) / (qSteps - 1.0);

    // Glitch #4: 4-Mode Varied Spectral Iridescence (Sky Veil / All-Over / Shape Edges / Motion-Blur Trails)
    if (uPrismStrength > 0.01 && glyphIdx > 0.5) {
      vec2 field = evalPrismField(cellCenterUv, aspect, uPrismPattern, uPrismAngle, uPrismFocus, uTime);
      float scopeMask = 0.0;
      if (uPrismScope < 0.5) {
        // Mode 0: Sky & Horizon Aurora Veil
        scopeMask = smoothstep(0.68, 0.96, normDepth) * smoothstep(0.26, 0.72, cellCenterUv.y);
      } else if (uPrismScope < 1.5) {
        // Mode 1: All-Over Spectral Wash
        scopeMask = 0.45 + 0.55 * smoothstep(0.03, 0.14, edgeMag);
      } else if (uPrismScope < 2.5) {
        // Mode 2: Shape Edges & 3D Silhouettes Only
        scopeMask = isDepthContour ? 1.0 : smoothstep(0.055, 0.16, edgeMag) * 0.62;
      } else {
        // Mode 3: Motion-Blur & Velocity Trails Only
        scopeMask = smoothstep(0.08, 0.42, motionEnergy);
      }
      float pMask = field.y * scopeMask * uPrismStrength;
      if (pMask > 0.01) {
        vec3 specCol = evalSpectralPalette(field.x + ditheredLum * 0.55, uPrismPalette);
        glyphColor = mix(glyphColor, specCol * (0.52 + 0.48 * ditheredLum), pMask * 0.72);
      }
    }

    // Glitch #10: Dew-Glass Lunar Split (ultra-subtle 1-cell warm gold / cool cyan refraction on bright glints)
    if (uLunarSplit > 0.01 && glyphIdx > 0.5 && ditheredLum > 0.44) {
      vec2 oneCell = vec2(cellSize / uResolution.x, 0.0);
      float lumR = dot(texture2D(tScene, clamp(sampleUv + oneCell, 0.001, 0.999)).rgb, vec3(0.3, 0.59, 0.11));
      float lumB = dot(texture2D(tScene, clamp(sampleUv - oneCell, 0.001, 0.999)).rgb, vec3(0.3, 0.59, 0.11));
      vec3 splitTint = vec3(
        mix(glyphColor.r, min(1.0, lumR * 1.6), 0.52),
        glyphColor.g,
        mix(glyphColor.b, min(1.0, lumB * 1.6), 0.52)
      );
      glyphColor = mix(glyphColor, splitTint, smoothstep(0.44, 0.78, ditheredLum) * uLunarSplit * 0.82);
    }

    float stipple = ditheredLum > 0.14 ? step(bayer4x4(floor(frag / 2.0)), ditheredLum * 0.20) : 0.0;
    vec3 bgStipple = mix(uColorBg, glyphColor * 0.20, stipple);
    // Radiant HDR cell backdrop so glowing lanterns, fireflies, mushrooms, crystals & flames truly emit light!
    bgStipple = min(vec3(0.95), bgStipple + acesFilm(hdrCorona * 1.6) * 0.42);

    vec3 outColor = mix(bgStipple, glyphColor, glyphMask);

    // Local color-matched 1:1 word blending — harmonizes with overlaid scene hues instead of washing to white!
    if (isWordCell > 0.5) {
      float letterMask = sampleGlyph(wordCharIdx, cellUv);
      float flicker = wordIsEerie > 0.5
        ? 0.88 + 0.12 * sin(uTime * 7.5 + cellCoord.x * 0.7)
        : 1.0;
      float blend = wordAlpha * flicker * (0.86 + 0.14 * uBreathWave);

      // Sample both local and wider neighborhood hues so words inherit nearby foliage/water/sky/fire colors
      vec2 midTap = (cellSize * 3.5) / uResolution;
      vec2 farTap = (cellSize * 8.5) / uResolution;
      vec3 nRgb = (
        texture2D(tScene, clamp(cellCenterUv + vec2(-midTap.x, 0.0), 0.001, 0.999)).rgb +
        texture2D(tScene, clamp(cellCenterUv + vec2( midTap.x, 0.0), 0.001, 0.999)).rgb +
        texture2D(tScene, clamp(cellCenterUv + vec2(0.0, -midTap.y), 0.001, 0.999)).rgb +
        texture2D(tScene, clamp(cellCenterUv + vec2(0.0,  midTap.y), 0.001, 0.999)).rgb +
        texture2D(tScene, clamp(cellCenterUv + vec2(-farTap.x,  farTap.y), 0.001, 0.999)).rgb +
        texture2D(tScene, clamp(cellCenterUv + vec2( farTap.x, -farTap.y), 0.001, 0.999)).rgb
      ) / 6.0;

      vec3 sampledHue = mix(sceneRgb, nRgb, 0.62);
      float sampledLum = dot(sampledHue, vec3(0.299, 0.587, 0.114));
      // Over pure black sky/void, gently borrow the current biome's accent color instead of pure white
      vec3 baseHue = mix(uColorAccent * 0.68, sampledHue, smoothstep(0.015, 0.09, sampledLum));

      vec3 localBase = gradeOrganicColor(baseHue, max(0.68, ditheredLum + 0.34));
      vec3 offKey = shiftSlightlyOff(localBase, wordIsEerie > 0.5 ? 0.52 : 0.24);
      // Only 8% crisp legibility lift (down from 48% white!) so words stay richly colored by their surroundings
      vec3 wordTint = mix(offKey, vec3(0.95, 0.97, 0.94), 0.08);

      vec3 wordCellColor = mix(uColorBg * 0.72, wordTint, letterMask);
      outColor = mix(outColor, wordCellColor, clamp(blend * 1.05, 0.0, 0.96));
    }

    float grain = (hash12(frag + fract(uTime) * 100.0) - 0.5) * 0.018;
    outColor += grain;

    vec2 centered = vUv - 0.5;
    float vig = 1.0 - dot(centered, centered) * (1.12 + uTension * 0.45);
    outColor *= clamp(vig, 0.18, 1.0);

    // V19 Rock-Steady Locked WebGL ASCII-Layer HUD (uses its OWN fixed uHudCellSize so it NEVER shifts or resizes!)
    float hudCellSz = max(7.0, uHudCellSize);
    vec2 hudRawCell = floor(frag / hudCellSz);
    vec2 hudCellUv = fract(frag / hudCellSz);
    float hudTopRow = floor((uResolution.y - 0.5) / hudCellSz);
    vec2 hudLookup = vec2(hudRawCell.x, hudTopRow - hudRawCell.y);
    if (
      hudLookup.x >= 0.0 && hudLookup.x < uHudGridSize.x &&
      hudLookup.y >= 0.0 && hudLookup.y < uHudGridSize.y
    ) {
      vec2 hudUv = (hudLookup + 0.5) / uHudGridSize;
      vec4 hudData = texture2D(tHud, hudUv);
      float hudAlpha = hudData.g;
      if (hudAlpha > 0.02) {
        float hudCharIdx = floor(hudData.r * 255.0 + 0.5);
        float hudRole = floor(hudData.b * 255.0 + 0.5);
        bool isBottomTelemetry = hudRole > 2.5 && hudRole < 5.5;

        // Top controls & zone name keep a crisp recessed wash.
        // Bottom telemetry uses per-glyph chameleon-ink replacement: zero dark strip on spaces,
        // clean background clearing only on occupied letter cells so letters never collide with terrain ASCII!
        float washStrength = isBottomTelemetry
          ? (hudCharIdx >= 1.0 ? 0.78 : 0.0)
          : (hudRole > 6.5 ? 0.95 : (hudCharIdx >= 1.0 ? 0.92 : 0.84));
        if (washStrength > 0.001) {
          outColor = mix(outColor, uColorBg * 0.82, washStrength);
        }

        if (hudCharIdx >= 1.0) {
          float hudMask = sampleGlyph(hudCharIdx, hudCellUv);
          vec3 hudColor = vec3(0.84, 0.90, 0.87);
          float hudBlend = clamp(hudAlpha, 0.0, 1.0);
          if (hudRole < 1.5) {
            // Role 1: Biome Title + Beat Dot — bright biome accent lifted for crisp legibility
            hudColor = mix(uColorAccent, vec3(0.94, 0.99, 0.96), 0.35);
          } else if (hudRole < 2.5) {
            // Role 2: Loop & Weather subtitle — soft warm silver
            hudColor = vec3(0.70, 0.78, 0.76);
          } else if (hudRole < 5.5) {
            // Roles 3, 4, 5: Chameleon-ink bottom telemetry — inherits exact local landscape hue
            // with restrained luminance separation so it stays camouflaged until you look directly at it!
            float bgLum = dot(sceneRgb, vec3(0.299, 0.587, 0.114));
            vec3 baseHue = mix(uColorAccent * 0.68, sceneRgb, smoothstep(0.015, 0.10, bgLum));
            float targetLum = bgLum < 0.14
              ? (0.30 + bgLum * 0.65)
              : (bgLum > 0.56 ? bgLum - 0.20 : bgLum + 0.20);
            vec3 chamInk = gradeOrganicColor(baseHue, clamp(targetLum, 0.26, 0.78));
            if (hudRole < 3.5) {
              // Role 3: Live Biome / Sky Math Equations (f1..f2)
              hudColor = mix(chamInk, uColorAccent, 0.14);
            } else if (hudRole < 4.5) {
              // Role 4: Algorithmic Audio + Live 5-Cell VU Meter
              hudColor = mix(chamInk, vec3(0.76, 0.86, 0.80), 0.08);
            } else {
              // Role 5: Spatial / Ecology Census & Live Micro-Event Log
              hudColor = mix(chamInk, uColorBg + vec3(0.28, 0.34, 0.34), 0.10);
            }
          } else if (hudRole < 6.5) {
            // Role 6: Action Buttons ([ MAP ], [ SOUND ]) & [ PAUSED ] — high-contrast luminous ivory
            hudColor = vec3(0.92, 0.96, 0.94);
          } else {
            // Role 7: Hovered Button — glowing bright biome accent!
            hudColor = mix(uColorAccent, vec3(1.0, 1.0, 1.0), 0.42);
          }
          outColor = mix(outColor, hudColor, hudMask * hudBlend);
        }
      }
    }

    // Soft ASCII dissolve transition when jumping between zones on the map
    if (uDissolve > 0.005) {
      outColor = mix(outColor, uColorBg, clamp(uDissolve, 0.0, 0.94));
    }

    gl_FragColor = vec4(outColor, 1.0);
  }
`;

export function createAsciiPostMaterial(
  sceneTexture: THREE.Texture,
  depthTexture: THREE.Texture,
  glyphAtlas: THREE.Texture,
  wordTexture: THREE.Texture,
  hudTexture: THREE.Texture,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: ASCII_FRAGMENT_SHADER,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tScene: { value: sceneTexture },
      tDepth: { value: depthTexture },
      tGlyphs: { value: glyphAtlas },
      tWords: { value: wordTexture },
      tHud: { value: hudTexture },
      uResolution: { value: new THREE.Vector2(1280, 720) },
      uWordGridSize: { value: new THREE.Vector2(128, 72) },
      uHudGridSize: { value: new THREE.Vector2(128, 72) },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) },
      uMoonScreenDir: { value: new THREE.Vector2(0.55, 0.83) },
      uTime: { value: 0 },
      uCamNear: { value: 0.15 },
      uCamFar: { value: 520.0 },
      uCellSize: { value: 9 },
      uHudCellSize: { value: 9.5 },
      uTension: { value: 0.2 },
      uBeatPulse: { value: 0.0 },
      uBreathWave: { value: 0.5 },
      uRainIntensity: { value: 0.0 },
      uPollenIntensity: { value: 0.16 },
      uLightningFlash: { value: 0.0 },
      uDitherMorph: { value: 0.0 },
      uDissolve: { value: 0.0 },
      uScriptBank: { value: 0.0 },
      uRippleOrigin: { value: new THREE.Vector2(0.5, 0.5) },
      uRippleRadius: { value: 0.0 },
      uRippleAmp: { value: 0.0 },
      uSlipBandY: { value: -1.0 },
      uSlipCells: { value: 0.0 },
      uTearColX: { value: -1.0 },
      uTearCells: { value: 0.0 },
      uScatterStrength: { value: 0.0 },
      uPrismStrength: { value: 0.0 },
      uPrismPalette: { value: 0.0 },
      uPrismPattern: { value: 0.0 },
      uPrismAngle: { value: 0.8 },
      uPrismFocus: { value: new THREE.Vector2(0.5, 0.5) },
      uPrismScope: { value: 0.0 },
      uEdgeWarp: { value: 0.0 },
      uGhostOffset: { value: new THREE.Vector2(2.0, 0.0) },
      uGhostStrength: { value: 0.0 },
      uWaveDrift: { value: 0.0 },
      uPaperFade: { value: 0.0 },
      uInkBleed: { value: 0.0 },
      uGlyphEcho: { value: 0.0 },
      uGlyphEchoChar: { value: 96.0 },
      uLunarSplit: { value: 0.0 },
      uColorBg: { value: new THREE.Color('#05080a') },
      uColorFg: { value: new THREE.Color('#cfe0d4') },
      uColorAccent: { value: new THREE.Color('#82d4b0') },
    },
  });
}
