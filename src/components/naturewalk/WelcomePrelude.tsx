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
  uniform float uCellSize;
  uniform float uPalette;
  uniform float uPattern;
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

    // Stationary-grid in-game band-slide glitch + dissolve scan-band dropout
    float bandId = floor(cellCoord.y / 6.0);
    float bandGate = step(0.82, hash12(vec2(bandId, floor(uTime * 2.2) + uSeed)));
    float slideX = (hash12(vec2(bandId + 7.1, floor(uTime * 2.2))) - 0.5) * 0.08 * bandGate;
    if (uDissolve > 0.001) {
      float rowDrop = hash12(vec2(cellCoord.y * 0.73, floor(uTime * 16.0) + uSeed));
      if (rowDrop < uDissolve * 1.15) {
        gl_FragColor = vec4(0.0);
        return;
      }
      slideX += (rowDrop - 0.5) * 0.14 * uDissolve;
    }
    sampleUv.x += slideX;

    // Gentle in-game wavy contour warp + concentric phase ripple
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 p = (sampleUv - vec2(0.5, 0.52)) * vec2(aspect, 1.0);
    float rCenter = length(p);
    float rippleR = fract(uTime * 0.22 + uSeed * 0.1) * 1.25;
    float rippleEnv = exp(-pow((rCenter - rippleR) / 0.12, 2.0));
    vec2 warp = vec2(
      sin(sampleUv.y * 14.0 + uTime * 2.1),
      cos(sampleUv.x * 11.0 - uTime * 1.7)
    ) * 0.008;
    p += warp + normalize(p + vec2(0.0001)) * sin((rCenter - rippleR) * 34.0) * rippleEnv * 0.015;

    // Edge-prism chromatic dispersion sampling the exact same psychedelic field
    float disp = 0.012 + 0.016 * bandGate;
    float fR = evalField(p + vec2(disp, 0.0), uTime, uPattern);
    float fG = evalField(p, uTime, uPattern);
    float fB = evalField(p - vec2(disp, 0.0), uTime, uPattern);

    // Restrained nocturnal horizon vignette so the welcome text stays serene & legible
    float horizonMask = smoothstep(0.95, 0.15, rCenter);
    float lum = clamp((fR * 0.3 + fG * 0.45 + fB * 0.25) * (0.28 + 0.62 * horizonMask), 0.0, 1.0);

    // Exact in-game Bayer 4x4 dithering -> multi-script glyph ramp
    float dither = bayer4x4(cellCoord);
    float q = clamp(lum + (dither - 0.5) * 0.22, 0.0, 1.0);
    float glyphIdx = floor(q * 24.0);
    float mask = sampleAtlasGlyph(glyphIdx, localUv);

    vec3 specR = spectralPalette(fR * 0.65 + uTime * 0.06, uPalette);
    vec3 specG = spectralPalette(fG * 0.65 + uTime * 0.06, uPalette);
    vec3 specB = spectralPalette(fB * 0.65 + uTime * 0.06, uPalette);
    vec3 ink = vec3(specR.r, specG.g, specB.b) * (0.35 + 0.65 * q);

    vec3 voidBg = vec3(0.020, 0.031, 0.039);
    vec3 outCol = mix(voidBg, ink, mask * 0.85);
    float alpha = (1.0 - uDissolve * 0.92);
    gl_FragColor = vec4(outCol, alpha);
  }
`;

/**
 * Instant 0ms WebGL ASCII Prelude using Nature Walk's exact glyph atlas, Bayer 4x4 dithering,
 * spectral cosine palettes, psychedelic interference/fractal fields, and in-game glitches.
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
        uCellSize: { value: 6.5 * dpr },
        uPalette: { value: Math.floor(Math.random() * 6) },
        uPattern: { value: Math.floor(Math.random() * 5) },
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
    let dissolveStart: number | null = null;
    let rafId = 0;
    let finished = false;

    const tick = (now: number) => {
      if (finished) return;
      rafId = window.requestAnimationFrame(tick);

      let dissolveP = 0;
      if (dissolvingRef.current) {
        if (dissolveStart === null) dissolveStart = now;
        dissolveP = Math.min(1, (now - dissolveStart) / 560);
        if (dissolveP >= 1) {
          finished = true;
          window.cancelAnimationFrame(rafId);
          onDoneRef.current();
          return;
        }
      }

      material.uniforms.uTime.value = (now - startTime) * 0.001;
      material.uniforms.uDissolve.value = dissolveP;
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
