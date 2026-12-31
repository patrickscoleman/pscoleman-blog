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
      // Thin-film interference waves
      return 0.5 + 0.5 * sin(p.x * 5.0 + p.y * 3.5 + fbm(p * 2.4 + t * 0.25) * 4.2 - t * 0.85);
    } else if (mode < 1.5) {
      // Newton concentric interference rings
      float r = length(p);
      return 0.5 + 0.5 * cos(r * 16.0 - t * 2.2 + fbm(p * 2.2) * 2.6);
    } else if (mode < 2.5) {
      // Oil-slick domain-warped fBM
      vec2 q = vec2(fbm(p * 2.2 + vec2(t * 0.18, -t * 0.12)), fbm(p * 2.2 + vec2(3.1, 1.7) - t * 0.14));
      return fbm(p * 2.8 + q * 2.6);
    } else if (mode < 3.5) {
      // Chladni standing nodal wave
      float m = 3.0;
      float n = 5.0;
      float w = cos(m * p.x * 2.6 + t * 0.4) * cos(n * p.y * 2.6) - cos(n * p.x * 2.6) * cos(m * p.y * 2.6 - t * 0.35);
      return smoothstep(0.0, 1.0, abs(w));
    } else {
      // Julia orbit trap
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
    float idx = clamp(floor(glyphIdx + 0.5), 0.0, 31.0);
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
    vec2 pBase = (sampleUv - vec2(0.5, 0.52)) * vec2(aspect, 1.0);
    float rBase = length(pBase);
    float organicNoise = fbm(pBase * 2.8 + vec2(uSeed * 0.13, -uTime * 0.08));

    // Stage 1: Organic 1.3s ink-soak radial awakening from center horizon (strict edge0 < edge1 for GLSL ES / Safari Metal!)
    float introRadius = mix(-0.18, 1.38, uIntro);
    float introReveal = (1.0 - smoothstep(
      introRadius - 0.14,
      introRadius + 0.24,
      rBase + (organicNoise - 0.5) * 0.34
    )) * smoothstep(0.0, 0.16, uIntro);

    // Stage 2: Smooth 1.15s horizon-aperture handoff into the live 3D scene
    float dissolveMask = 1.0;
    float rimShimmer = 0.0;
    if (uDissolve > 0.001) {
      float apRadius = mix(-0.22, 1.48, uDissolve);
      float distField = rBase + (organicNoise - 0.5) * 0.28;
      dissolveMask = smoothstep(apRadius - 0.16, apRadius + 0.18, distField);
      rimShimmer = exp(-pow((distField - apRadius) / 0.11, 2.0)) * sin(uDissolve * 3.14159);
      if (dissolveMask < 0.008) {
        gl_FragColor = vec4(0.0);
        return;
      }
    }

    // Restrained stationary-grid in-game band-slide glitch (heightened softly on aperture rim)
    float bandId = floor(cellCoord.y / 6.0);
    float bandGate = step(0.84, hash12(vec2(bandId, floor(uTime * 1.9) + uSeed)));
    float slideX = (hash12(vec2(bandId + 7.1, floor(uTime * 1.9))) - 0.5) * 0.065 * bandGate;
    slideX += (organicNoise - 0.5) * 0.06 * rimShimmer;
    sampleUv.x += slideX;

    // Gentle in-game wavy contour warp + concentric phase ripple
    vec2 p = (sampleUv - vec2(0.5, 0.52)) * vec2(aspect, 1.0);
    float rCenter = length(p);
    float rippleR = fract(uTime * 0.18 + uSeed * 0.1) * 1.3;
    float rippleEnv = exp(-pow((rCenter - rippleR) / 0.13, 2.0));
    vec2 warp = vec2(
      sin(sampleUv.y * 13.0 + uTime * 1.8),
      cos(sampleUv.x * 10.5 - uTime * 1.5)
    ) * 0.007;
    p += warp + normalize(p + vec2(0.0001)) * sin((rCenter - rippleR) * 32.0) * rippleEnv * 0.013;

    // Optical lens focus settle: dispersion starts slightly wider during intro & shimmers along aperture rim
    float introSettle = (1.0 - smoothstep(0.0, 0.72, uIntro)) * 0.024;
    float disp = 0.009 + 0.014 * bandGate + introSettle + rimShimmer * 0.026;
    float fR = evalBlendedField(p + vec2(disp, 0.0), uTime);
    float fG = evalBlendedField(p, uTime);
    float fB = evalBlendedField(p - vec2(disp, 0.0), uTime);

    // Restrained nocturnal horizon vignette + intro crystallization + aperture thinning
    float horizonMask = 1.0 - smoothstep(0.14, 1.02, rCenter);
    float densityScale = introReveal * mix(0.25, 1.0, dissolveMask);
    float lum = clamp(
      (fR * 0.3 + fG * 0.45 + fB * 0.25) * (0.26 + 0.64 * horizonMask) * densityScale + rimShimmer * 0.24,
      0.0,
      1.0
    );

    // Exact in-game Bayer 4x4 dithering -> multi-script glyph ramp
    float dither = bayer4x4(cellCoord);
    float q = clamp(lum + (dither - 0.5) * 0.20, 0.0, 1.0);
    float glyphIdx = floor(q * 24.0);
    float mask = sampleAtlasGlyph(glyphIdx, localUv);

    vec3 specR = evalBlendedPalette(fR * 0.65 + uTime * 0.055 + rimShimmer * 0.18);
    vec3 specG = evalBlendedPalette(fG * 0.65 + uTime * 0.055 + rimShimmer * 0.18);
    vec3 specB = evalBlendedPalette(fB * 0.65 + uTime * 0.055 + rimShimmer * 0.18);
    vec3 ink = vec3(specR.r, specG.g, specB.b) * (0.34 + 0.66 * q);
    ink += vec3(0.18, 0.26, 0.24) * rimShimmer;

    vec3 voidBg = vec3(0.020, 0.031, 0.039);
    vec3 outCol = mix(voidBg, ink, mask * 0.86 * introReveal);
    float alpha = dissolveMask * (1.0 - smoothstep(0.84, 1.0, uDissolve));
    gl_FragColor = vec4(outCol, alpha);
  }
`;

/**
 * Instant 0ms WebGL ASCII Prelude using Nature Walk's exact glyph atlas, Bayer 4x4 dithering,
 * spectral cosine palettes, psychedelic interference/fractal fields, organic 2.2s ink-soak awakening,
 * living idle cross-morphing, and a 1.15s horizon-aperture handoff into the 3D scene.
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
        uSeed: { value: Math.random() * 97 },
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

      // 1.3s smooth cubic-out awakening
      const rawIntro = Math.min(1, elapsed / 1.3);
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
      // Wait for at least 1.05s of prelude bloom before smoothly opening the horizon aperture into the 3D scene
      if (dissolvingRef.current && elapsed >= 1.05) {
        if (dissolveStart === null) dissolveStart = now;
        const p = Math.min(1, (now - dissolveStart) / 1250);
        // Smoothstep ease-in-out for cinematic horizon-aperture reveal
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
