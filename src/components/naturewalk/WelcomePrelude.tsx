'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createGlyphAtlas } from '@/lib/naturewalk/asciiShader';

interface WelcomePreludeProps {
  dissolving: boolean;
  onDone: () => void;
}

const PRELUDE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const PRELUDE_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D tGlyphs;
  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uIntro;
  uniform float uCellSize;
  uniform float uPaletteA;
  uniform float uPaletteB;
  uniform float uPatternA;
  uniform float uPatternB;
  uniform float uMorph;
  uniform float uRevealMode;
  uniform float uExitMode;
  uniform float uScriptBank;
  uniform float uDitherMode;
  uniform vec2 uOriginA;
  uniform vec2 uOriginB;
  uniform float uAngle;
  uniform float uSeed;
  uniform float uDissolve;

  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
      mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = m * p * 2.02;
      a *= 0.5;
    }
    return v;
  }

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

  // Exact in-game 3 dither modes: Bayer 4x4, Diagonal Crosshatch, Organic Stipple
  float evalDither(vec2 cellCoord, float mode) {
    float m = floor(mode + 0.5);
    if (m < 0.5) return bayer4x4(cellCoord);
    if (m < 1.5) {
      float diag1 = fract((cellCoord.x + cellCoord.y) * 0.25);
      float diag2 = fract((cellCoord.x - cellCoord.y) * 0.25);
      return clamp(0.5 * diag1 + 0.5 * diag2, 0.0, 1.0);
    }
    return hash12(cellCoord * 1.37 + 7.13);
  }

  // Exact in-game Inigo Quilez spectral cosine palettes (soap-film, aurora, opal, abyss, labradorite, blackbody)
  vec3 spectralPalette(float t, float pal) {
    float p = floor(pal + 0.5);
    vec3 a = vec3(0.50, 0.50, 0.52);
    vec3 b = vec3(0.42, 0.40, 0.42);
    vec3 c = vec3(1.0, 1.0, 1.0);
    vec3 d = vec3(0.00, 0.33, 0.67);
    if (p > 0.5 && p < 1.5) {
      a = vec3(0.28, 0.48, 0.46); b = vec3(0.28, 0.38, 0.36); d = vec3(0.22, 0.46, 0.72);
    } else if (p >= 1.5 && p < 2.5) {
      a = vec3(0.46, 0.42, 0.54); b = vec3(0.32, 0.34, 0.36); d = vec3(0.10, 0.25, 0.52);
    } else if (p >= 2.5 && p < 3.5) {
      a = vec3(0.22, 0.42, 0.52); b = vec3(0.22, 0.38, 0.42); d = vec3(0.35, 0.52, 0.68);
    } else if (p >= 3.5 && p < 4.5) {
      a = vec3(0.30, 0.46, 0.50); b = vec3(0.34, 0.36, 0.38); d = vec3(0.08, 0.36, 0.58);
    } else if (p >= 4.5) {
      a = vec3(0.52, 0.34, 0.26); b = vec3(0.42, 0.32, 0.24); d = vec3(0.00, 0.18, 0.42);
    }
    return clamp(a + b * cos(6.28318 * (c * t + d)), 0.0, 1.0);
  }

  // Exact in-game psychedelic interference / fractal field patterns
  float evalField(vec2 p, float t, float pat) {
    float mode = floor(pat + 0.5);
    if (mode < 0.5) {
      return 0.5 + 0.5 * sin(p.x * 5.0 + p.y * 3.5 + fbm(p * 2.4 + t * 0.25) * 4.2 - t * 0.85);
    } else if (mode < 1.5) {
      float r = length(p);
      return 0.5 + 0.5 * cos(r * 16.0 - t * 2.2 + fbm(p * 2.2) * 2.6);
    } else if (mode < 2.5) {
      vec2 q = vec2(fbm(p * 2.2 + vec2(t * 0.18, -t * 0.12)), fbm(p * 2.2 + vec2(3.1, 1.7) - t * 0.14));
      return fbm(p * 2.8 + q * 2.6);
    } else if (mode < 3.5) {
      float m = 3.0;
      float n = 5.0;
      float w = cos(m * p.x * 2.6 + t * 0.4) * cos(n * p.y * 2.6) - cos(n * p.x * 2.6) * cos(m * p.y * 2.6 - t * 0.35);
      return smoothstep(0.0, 1.0, abs(w));
    } else {
      vec2 z = p * 1.35;
      vec2 c = vec2(-0.74 + 0.06 * cos(t * 0.35), 0.18 + 0.05 * sin(t * 0.42));
      float trap = 1e6;
      for (int i = 0; i < 10; i++) {
        z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
        trap = min(trap, length(z));
      }
      return clamp(1.0 - trap * 0.65, 0.0, 1.0);
    }
  }

  float evalBlendedField(vec2 p, float t) {
    float a = evalField(p, t, uPatternA);
    if (uMorph < 0.001) return a;
    if (uMorph > 0.999) return evalField(p, t, uPatternB);
    return mix(a, evalField(p, t, uPatternB), uMorph);
  }

  vec3 evalBlendedPalette(float t) {
    vec3 a = spectralPalette(t, uPaletteA);
    if (uMorph < 0.001) return a;
    if (uMorph > 0.999) return spectralPalette(t, uPaletteB);
    return mix(a, spectralPalette(t, uPaletteB), uMorph);
  }

  float sampleAtlasGlyph(float glyphIdx, vec2 localUv) {
    float idx = clamp(floor(glyphIdx + 0.5), 0.0, 511.0);
    float col = mod(idx, 32.0);
    float row = floor(idx / 32.0);
    vec2 cellUv = (vec2(col, 15.0 - row) + clamp(localUv, 0.02, 0.98)) / vec2(32.0, 16.0);
    return texture2D(tGlyphs, cellUv).r;
  }

  void main() {
    float cell = max(4.5, uCellSize);
    vec2 fragPx = vUv * uResolution;
    vec2 cellCoord = floor(fragPx / cell);
    vec2 localUv = fract(fragPx / cell);
    vec2 sampleUv = (cellCoord + 0.5) * cell / uResolution;

    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 axis = vec2(cos(uAngle), sin(uAngle));
    vec2 pA = (sampleUv - uOriginA) * vec2(aspect, 1.0);
    vec2 pB = (sampleUv - uOriginB) * vec2(aspect, 1.0);
    float rA = length(pA);
    float rB = length(pB);
    float organic = fbm(pA * 2.9 + vec2(uSeed * 0.17, -uTime * 0.09));
    float organic2 = fbm(pB * 4.2 + vec2(-uTime * 0.12, uSeed * 0.31));

    // --- 5 ASYMMETRIC GLITCH-PSYCHEDELIC REVEAL ARCHETYPES (strict low < high smoothstep!) ---
    float revMode = floor(uRevealMode + 0.5);
    float introReveal = 1.0;
    float introEdgeGlow = 0.0;
    float introShearX = 0.0;
    float introShearY = 0.0;
    float rustleIntensity = 0.0;

    float bandId = floor(cellCoord.y / 5.0);
    float colId = floor(cellCoord.x / 7.0);
    float bandHash = hash12(vec2(bandId, uSeed * 1.3));
    float colHash = hash12(vec2(colId, uSeed * 2.7));

    if (revMode < 0.5) {
      // 0: Asymmetric Shear & Band-Tear Sweep from random diagonal corner
      float proj = dot(sampleUv - vec2(0.5), axis) + 0.5;
      float bandDelay = (bandHash - 0.5) * 0.34 + (colHash - 0.5) * 0.16;
      float front = mix(-0.28, 1.35, uIntro) + bandDelay;
      float dist = proj + (organic - 0.5) * 0.18;
      introReveal = 1.0 - smoothstep(front - 0.12, front + 0.14, dist);
      introEdgeGlow = exp(-pow((dist - front) / 0.11, 2.0)) * (1.0 - smoothstep(0.82, 1.0, uIntro));
      introShearX = (bandHash - 0.5) * 0.24 * introEdgeGlow;
      introShearY = (colHash - 0.5) * 0.14 * introEdgeGlow;
    } else if (revMode < 1.5) {
      // 1: Dual Off-Center Fractal Caustic Bloom
      float radA = mix(-0.18, 1.48, uIntro);
      float radB = mix(-0.36, 1.32, smoothstep(0.14, 1.0, uIntro));
      float dA = rA + (organic - 0.5) * 0.44;
      float dB = rB + (organic2 - 0.5) * 0.38;
      float revA = 1.0 - smoothstep(radA - 0.14, radA + 0.20, dA);
      float revB = 1.0 - smoothstep(radB - 0.14, radB + 0.20, dB);
      introReveal = clamp(max(revA, revB * 0.92), 0.0, 1.0);
      introEdgeGlow = (exp(-pow((dA - radA) / 0.11, 2.0)) + exp(-pow((dB - radB) / 0.11, 2.0))) * (1.0 - smoothstep(0.84, 1.0, uIntro));
      introShearX = (organic - 0.5) * 0.12 * introEdgeGlow;
    } else if (revMode < 2.5) {
      // 2: Multi-Script Glyph Rustle & Signal Lock-In
      float patchVal = organic * 0.65 + organic2 * 0.35;
      float thresh = mix(1.08, -0.18, uIntro);
      introReveal = smoothstep(thresh - 0.16, thresh + 0.14, patchVal);
      introEdgeGlow = exp(-pow((patchVal - thresh) / 0.12, 2.0)) * (1.0 - smoothstep(0.85, 1.0, uIntro));
      rustleIntensity = (1.0 - smoothstep(0.25, 0.95, uIntro)) * 0.85 + introEdgeGlow * 0.9;
      introShearX = (hash12(vec2(bandId, floor(uTime * 14.0))) - 0.5) * 0.10 * rustleIntensity;
    } else if (revMode < 3.5) {
      // 3: Chladni Nodal Ignition & Ink-Bleed
      float chladni = abs(
        cos(3.0 * pA.x * 3.1 + uAngle) * cos(5.0 * pA.y * 3.1)
        - cos(5.0 * pA.x * 3.1) * cos(3.0 * pA.y * 3.1 - uAngle)
      );
      float bleedWidth = mix(0.02, 1.45, uIntro * uIntro);
      float dist = chladni + (organic - 0.5) * 0.25;
      introReveal = 1.0 - smoothstep(bleedWidth - 0.14, bleedWidth + 0.16, dist);
      introEdgeGlow = exp(-pow((dist - bleedWidth) / 0.12, 2.0)) * (1.0 - smoothstep(0.84, 1.0, uIntro));
    } else {
      // 4: Twin Staggered Phase-Ripple Interference
      float w1 = mix(-0.1, 1.55, uIntro);
      float w2 = mix(-0.35, 1.45, smoothstep(0.18, 1.0, uIntro));
      float wave1 = (1.0 - smoothstep(w1 - 0.12, w1 + 0.16, rA)) * (0.55 + 0.45 * cos((rA - w1) * 26.0));
      float wave2 = (1.0 - smoothstep(w2 - 0.12, w2 + 0.16, rB)) * (0.55 + 0.45 * cos((rB - w2) * 24.0));
      introReveal = clamp((wave1 + wave2) * 0.88 + smoothstep(0.45, 0.96, uIntro) * 0.72, 0.0, 1.0);
      introEdgeGlow = (exp(-pow((rA - w1) / 0.09, 2.0)) + exp(-pow((rB - w2) / 0.09, 2.0))) * (1.0 - smoothstep(0.85, 1.0, uIntro));
      introShearX = sin((rA - w1) * 22.0) * 0.04 * introEdgeGlow;
    }
    introReveal *= smoothstep(0.0, 0.12, uIntro);

    // --- 3 ASYMMETRIC GLITCH-DISSOLVE EXITS INTO LIVE 3D LANDSCAPE ---
    float dissolveMask = 1.0;
    float rimShimmer = 0.0;
    if (uDissolve > 0.001) {
      float exMode = floor(uExitMode + 0.5);
      if (exMode < 0.5) {
        // Exit 0: Off-Center Warped Aperture
        float apRadius = mix(-0.22, 1.55, uDissolve);
        float distField = rA + (organic - 0.5) * 0.30;
        dissolveMask = smoothstep(apRadius - 0.15, apRadius + 0.18, distField);
        rimShimmer = exp(-pow((distField - apRadius) / 0.11, 2.0)) * sin(uDissolve * 3.14159);
      } else if (exMode < 1.5) {
        // Exit 1: Diagonal Scan-Band Peel
        float proj = dot(sampleUv - vec2(0.5), -axis) + 0.5;
        float peel = mix(-0.25, 1.42, uDissolve) + (bandHash - 0.5) * 0.30;
        dissolveMask = smoothstep(peel - 0.14, peel + 0.15, proj + (organic - 0.5) * 0.14);
        rimShimmer = exp(-pow((proj - peel) / 0.11, 2.0)) * sin(uDissolve * 3.14159);
        introShearX += (bandHash - 0.5) * 0.18 * rimShimmer;
      } else {
        // Exit 2: Fractal Threshold Erosion
        float fieldVal = organic * 0.6 + organic2 * 0.4;
        float cut = mix(-0.18, 1.18, uDissolve);
        dissolveMask = smoothstep(cut - 0.14, cut + 0.16, fieldVal);
        rimShimmer = exp(-pow((fieldVal - cut) / 0.10, 2.0)) * sin(uDissolve * 3.14159);
      }
      if (dissolveMask < 0.008) {
        gl_FragColor = vec4(0.0);
        return;
      }
    }

    // Ongoing restrained stationary-grid in-game band-slide + tear-col glitches
    float bandGate = step(0.80, hash12(vec2(bandId, floor(uTime * 2.1) + uSeed)));
    float colGate = step(0.88, hash12(vec2(colId, floor(uTime * 1.7) + uSeed * 1.9)));
    float slideX = (hash12(vec2(bandId + 7.1, floor(uTime * 2.1))) - 0.5) * 0.075 * bandGate + introShearX;
    float slideY = (hash12(vec2(colId + 3.7, floor(uTime * 1.7))) - 0.5) * 0.055 * colGate + introShearY;
    sampleUv += vec2(slideX, slideY);

    // Gentle wavy contour drift + off-center phase ripple
    vec2 p = (sampleUv - mix(uOriginA, vec2(0.5, 0.52), 0.35)) * vec2(aspect, 1.0);
    float rCenter = length(p);
    float rippleR = fract(uTime * 0.19 + uSeed * 0.1) * 1.35;
    float rippleEnv = exp(-pow((rCenter - rippleR) / 0.12, 2.0));
    vec2 warp = vec2(
      sin(sampleUv.y * 14.0 + uTime * 2.0 + uAngle),
      cos(sampleUv.x * 11.0 - uTime * 1.6 - uAngle)
    ) * (0.008 + 0.012 * introEdgeGlow);
    p += warp + normalize(p + vec2(0.0001)) * sin((rCenter - rippleR) * 32.0) * rippleEnv * 0.014;

    // Chromatic edge-prism dispersion (peaks dramatically along intro wavefront & glitch bands!)
    float disp = 0.010 + 0.018 * bandGate + 0.032 * introEdgeGlow + 0.028 * rimShimmer;
    vec2 dispVec = axis * disp;
    float fR = evalBlendedField(p + dispVec, uTime);
    float fG = evalBlendedField(p, uTime);
    float fB = evalBlendedField(p - dispVec, uTime);

    // Asymmetric vignette + density ramp emergence
    float softVignette = 1.0 - smoothstep(0.22, 1.28, length((sampleUv - vec2(0.5, 0.5)) * vec2(aspect, 1.0)));
    float densityScale = introReveal * mix(0.22, 1.0, dissolveMask);
    float lum = clamp(
      (fR * 0.30 + fG * 0.44 + fB * 0.26) * (0.30 + 0.65 * softVignette) * densityScale
      + introEdgeGlow * 0.34
      + rimShimmer * 0.26,
      0.0,
      1.0
    );

    // Dithering (Bayer 4x4 / Diagonal Crosshatch / Organic Stipple) -> multi-script atlas ramp
    float dither = evalDither(cellCoord, uDitherMode);
    float q = clamp(lum + (dither - 0.5) * 0.22, 0.0, 1.0);
    float glyphIdx = floor(q * 24.0);

    // Multi-script atlas texture pockets + active rustle glyph scramble during lock-in
    if (uScriptBank > 0.5 && glyphIdx > 2.5 && q > 0.14) {
      float scriptRoll = hash12(cellCoord * 1.73 + 11.3);
      if (organic > 0.46 && scriptRoll < (0.36 + rustleIntensity * 0.45)) {
        float bankStep = floor(clamp(q * 23.999, 1.0, 23.0));
        float bankIndex = floor(clamp(uScriptBank - 1.0, 0.0, 5.0) + 0.5);
        glyphIdx = 256.0 + bankIndex * 24.0 + bankStep;
      }
    }
    if (rustleIntensity > 0.05 && hash12(cellCoord + floor(uTime * 15.0)) < rustleIntensity * 0.42) {
      glyphIdx = 256.0 + floor(hash12(cellCoord * 2.1 + floor(uTime * 15.0)) * 144.0);
    }

    float mask = sampleAtlasGlyph(glyphIdx, localUv);

    // Subtle horizontal glyph-echo ghost on active glitch edges
    float echoMask = 0.0;
    if (introEdgeGlow + rimShimmer + bandGate > 0.25) {
      echoMask = sampleAtlasGlyph(glyphIdx, localUv + vec2(0.28, 0.0)) * 0.42 * clamp(introEdgeGlow + rimShimmer + bandGate * 0.5, 0.0, 1.0);
    }

    float palShift = uTime * 0.065 + introEdgeGlow * 0.24 + rimShimmer * 0.22;
    vec3 specR = evalBlendedPalette(fR * 0.68 + palShift);
    vec3 specG = evalBlendedPalette(fG * 0.68 + palShift);
    vec3 specB = evalBlendedPalette(fB * 0.68 + palShift);
    vec3 ink = vec3(specR.r, specG.g, specB.b) * (0.36 + 0.68 * q);
    ink += vec3(0.22, 0.30, 0.28) * (introEdgeGlow + rimShimmer) * 0.7;

    vec3 voidBg = vec3(0.020, 0.031, 0.039);
    float totalMask = clamp(mask + echoMask, 0.0, 1.0);
    vec3 outCol = mix(voidBg, ink, totalMask * 0.90 * clamp(introReveal + introEdgeGlow * 0.5, 0.0, 1.0));
    float alpha = dissolveMask * (1.0 - smoothstep(0.84, 1.0, uDissolve));
    gl_FragColor = vec4(outCol, alpha);
  }
`;

/**
 * Instant 0ms WebGL ASCII Prelude with 5 asymmetric glitch-psychedelic reveal archetypes,
 * 3 asymmetric exit dissolves, all 7 multi-script atlas banks, 3 dither modes,
 * 6 spectral cosine palettes, and 5 fractal/interference fields.
 */
export function WelcomePrelude({ dissolving, onDone }: WelcomePreludeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dissolvingRef = useRef(dissolving);
  dissolvingRef.current = dissolving;
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      powerPreference: 'high-performance',
    });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const atlas = createGlyphAtlas();
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    let patA = Math.floor(Math.random() * 5);
    let patB = (patA + 1 + Math.floor(Math.random() * 4)) % 5;
    let palA = Math.floor(Math.random() * 6);
    let palB = (palA + 1 + Math.floor(Math.random() * 5)) % 6;

    // Roll distinct asymmetric off-center origins so every page load feels fresh
    const originAX = 0.16 + Math.random() * 0.68;
    const originAY = 0.18 + Math.random() * 0.64;
    const originBX = 1.0 - originAX + (Math.random() - 0.5) * 0.24;
    const originBY = 1.0 - originAY + (Math.random() - 0.5) * 0.24;

    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: PRELUDE_VERTEX_SHADER,
      fragmentShader: PRELUDE_FRAGMENT_SHADER,
      uniforms: {
        tGlyphs: { value: atlas },
        uResolution: { value: new THREE.Vector2(1, 1) },
        uTime: { value: 0 },
        uIntro: { value: 0 },
        uCellSize: { value: 6.5 * dpr },
        uPaletteA: { value: palA },
        uPaletteB: { value: palB },
        uPatternA: { value: patA },
        uPatternB: { value: patB },
        uMorph: { value: 0 },
        uRevealMode: { value: Math.floor(Math.random() * 5) },
        uExitMode: { value: Math.floor(Math.random() * 3) },
        uScriptBank: { value: Math.floor(Math.random() * 7) },
        uDitherMode: { value: Math.floor(Math.random() * 3) },
        uOriginA: { value: new THREE.Vector2(originAX, originAY) },
        uOriginB: {
          value: new THREE.Vector2(
            Math.max(0.1, Math.min(0.9, originBX)),
            Math.max(0.1, Math.min(0.9, originBY)),
          ),
        },
        uAngle: { value: Math.random() * Math.PI * 2 },
        uSeed: { value: 1 + Math.random() * 97 },
        uDissolve: { value: 0 },
      },
    });
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    scene.add(new THREE.Mesh(quadGeo, material));

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const curDpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(curDpr);
      renderer.setSize(w, h, false);
      material.uniforms.uResolution.value.set(w * curDpr, h * curDpr);
      material.uniforms.uCellSize.value = (w < 640 ? 5.6 : 6.8) * curDpr;
    };
    resize();
    window.addEventListener('resize', resize);

    const startTime = performance.now();
    let lastCycle = 0;
    let dissolveStart: number | null = null;
    let rafId = 0;
    let finished = false;

    const tick = (now: number) => {
      if (finished) return;
      rafId = window.requestAnimationFrame(tick);

      const elapsed = (now - startTime) * 0.001;

      // 1.65s asymmetric glitch-psychedelic awakening
      const rawIntro = Math.min(1, elapsed / 1.65);
      const introEased = 1 - (1 - rawIntro) ** 3;

      // Living idle cross-morph every 11s (3.5s smooth crossfade)
      const cycleLen = 11.0;
      const cycleIdx = Math.floor(elapsed / cycleLen);
      if (cycleIdx > lastCycle) {
        lastCycle = cycleIdx;
        patA = patB;
        patB = (patA + 1 + Math.floor(Math.random() * 4)) % 5;
        palA = palB;
        palB = (palA + 1 + Math.floor(Math.random() * 5)) % 6;
        material.uniforms.uPatternA.value = patA;
        material.uniforms.uPatternB.value = patB;
        material.uniforms.uPaletteA.value = palA;
        material.uniforms.uPaletteB.value = palB;
      }
      const cycleLocal = elapsed - cycleIdx * cycleLen;
      const morphRaw = Math.max(0, Math.min(1, (cycleLocal - 7.5) / 3.5));
      const morphSmooth = morphRaw * morphRaw * (3 - 2 * morphRaw);

      let dissolveEased = 0;
      // Wait for at least 1.2s of asymmetric prelude awakening before dissolving into the live 3D scene
      if (dissolvingRef.current && elapsed >= 1.2) {
        if (dissolveStart === null) dissolveStart = now;
        const p = Math.min(1, (now - dissolveStart) / 1250);
        dissolveEased = p * p * (3 - 2 * p);
        if (p >= 1) {
          finished = true;
          window.cancelAnimationFrame(rafId);
          onDoneRef.current();
          return;
        }
      }

      material.uniforms.uTime.value = elapsed;
      material.uniforms.uIntro.value = introEased;
      material.uniforms.uMorph.value = morphSmooth;
      material.uniforms.uDissolve.value = dissolveEased;
      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      finished = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      quadGeo.dispose();
      material.dispose();
      atlas.dispose();
      renderer.dispose();
    };
  }, []);

  return <canvas ref={canvasRef} className="nw-prelude" />;
}
