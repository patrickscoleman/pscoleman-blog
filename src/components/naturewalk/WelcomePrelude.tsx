'use client';

import { useEffect, useRef } from 'react';

interface WelcomePreludeProps {
  dissolving: boolean;
  onDone: () => void;
}

const GLYPH_RAMP = [
  ' ',
  '·',
  ':',
  '~',
  '░',
  '▒',
  '山',
  '川',
  '木',
  '雨',
  '雪',
  '✦',
  '◌',
  '≋',
  '▲',
  'ƒ',
];

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

const HAIKU_SNIPPETS = [
  'STILL WATER',
  'MOONLIT MIST',
  'DEEP CEDAR',
  'NIGHT WIND',
  'f(p)=fbm(p)',
  'QUIET WOODS',
  'SILVER RAIN',
  '∂T/∂t=κ∇²T',
  'MOSS & STONE',
];

const PALETTES: [number, number, number][][] = [
  [
    [40, 84, 64],
    [118, 178, 148],
    [186, 218, 202],
  ],
  [
    [44, 72, 96],
    [104, 152, 184],
    [192, 218, 232],
  ],
  [
    [72, 62, 94],
    [126, 156, 174],
    [198, 186, 216],
  ],
  [
    [54, 78, 62],
    [146, 140, 102],
    [206, 202, 172],
  ],
];

function hash11(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Featherweight 0ms 2D multi-script ASCII prelude canvas.
 * Randomly selects 1 of 6 generative patterns matching Nature Walk's shaders,
 * hides 3D world initialization seamlessly, and glitch-dissolves out once ready.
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
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const pattern = Math.floor(Math.random() * 6);
    const palette = PALETTES[Math.floor(Math.random() * PALETTES.length)];
    const seed = Math.random() * 100;
    const cell = 15;

    let w = window.innerWidth;
    let h = window.innerHeight;
    let cols = Math.ceil(w / cell);
    let rows = Math.ceil(h / cell);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth;
      h = window.innerHeight;
      cols = Math.ceil(w / cell);
      rows = Math.ceil(h / cell);
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `12px ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace`;
      ctx.textBaseline = 'top';
    };
    resize();
    window.addEventListener('resize', resize);

    const startTime = performance.now();
    let dissolveStart: number | null = null;
    let lastDraw = 0;
    let rafId = 0;
    let finished = false;

    // Pre-pick 3 faint haiku/equation anchor slots for pattern 5
    const snippets = [0, 1, 2].map((i) => ({
      text: HAIKU_SNIPPETS[Math.floor(Math.random() * HAIKU_SNIPPETS.length)],
      colFrac: 0.14 + i * 0.28 + Math.random() * 0.08,
      rowFrac: 0.22 + (i % 2) * 0.48 + Math.random() * 0.12,
    }));

    const draw = (now: number) => {
      if (finished) return;
      rafId = window.requestAnimationFrame(draw);

      // Cap to ~22fps so 3D WebGL init gets maximum main-thread headroom
      if (now - lastDraw < 44) return;
      lastDraw = now;

      const t = (now - startTime) * 0.001;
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

      // Clear background: opaque void before dissolve, transparent cutouts during glitch-in handoff!
      if (dissolveP <= 0.001) {
        ctx.fillStyle = '#05080a';
        ctx.fillRect(0, 0, w, h);
      } else {
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = `rgba(5, 8, 10, ${(1 - dissolveP) * 0.92})`;
        ctx.fillRect(0, 0, w, h);
      }

      // Occasional horizontal band-slide micro-glitch
      const glitchPulse = Math.sin(t * 2.7 + seed) > 0.76 ? 1 : 0;
      const glitchBand = Math.floor(hash11(Math.floor(t * 3) + seed) * rows);

      for (let r = 0; r < rows; r++) {
        // Horizontal scan-band glitch-dissolve as real 3D scene emerges underneath!
        if (dissolveP > 0) {
          const rowHash = hash11(r * 1.37 + Math.floor(t * 14));
          if (rowHash < dissolveP * 1.12) continue;
        }

        const ny = r / Math.max(1, rows - 1);
        const inBand =
          (glitchPulse && Math.abs(r - glitchBand) < 3) ||
          (dissolveP > 0.05 && hash11(r + t * 9) > 0.72);
        const bandShift = inBand
          ? Math.round(Math.sin(t * 19 + r) * (dissolveP > 0 ? 4 : 2))
          : 0;

        for (let c = 0; c < cols; c++) {
          const sc = c + bandShift;
          const nx = sc / Math.max(1, cols - 1);
          const dx = nx - 0.5;
          const dy = (ny - 0.54) * (h / Math.max(1, w));
          const rad = Math.hypot(dx, dy);

          let lum = 0;
          let hueShift = 0;

          if (pattern === 0) {
            // 1. Spectral Iridescence Veil
            const wave =
              Math.sin(nx * 5.2 + t * 0.9 + Math.sin(ny * 4.0 - t * 0.6)) *
                0.5 +
              0.5;
            const veil = Math.exp(-Math.pow((ny - 0.48) / 0.34, 2));
            lum = wave * veil * 0.85;
            hueShift = nx * 2.2 + ny * 1.4 + t * 0.45;
          } else if (pattern === 1) {
            // 2. Concentric Phase Ripple radiating from center horizon
            const ring = Math.sin(rad * 26 - t * 3.4) * 0.5 + 0.5;
            const env = Math.exp(-rad * 2.2);
            lum = ring * env * 0.95;
            hueShift = rad * 4.0 - t * 0.6;
          } else if (pattern === 2) {
            // 3. Bayer 4x4 Topographic Horizon Drift
            const ridge1 =
              0.46 +
              Math.sin(nx * 4.5 + t * 0.35 + seed) * 0.09 +
              Math.cos(nx * 9.5 - t * 0.22) * 0.04;
            const ridge2 =
              0.62 + Math.sin(nx * 3.2 - t * 0.28 + seed * 1.7) * 0.08;
            if (ny > ridge2) lum = 0.72 - (ny - ridge2) * 0.6;
            else if (ny > ridge1) lum = 0.42 + (ny - ridge1) * 0.7;
            else lum = Math.max(0, 0.12 - (ridge1 - ny) * 0.4);
          } else if (pattern === 3) {
            // 4. Wavy Silhouette Contours + Edge-Prism
            const contour = Math.sin(
              ny * 14 + Math.sin(nx * 6 + t * 1.1) * 1.8 - t * 0.8,
            );
            const edge = Math.exp(-Math.pow(contour / 0.28, 2));
            lum = edge * 0.86;
            hueShift = nx * 3.2 + contour;
          } else if (pattern === 4) {
            // 5. Nocturnal Rain & Band-Slide
            const colPhase = hash11(sc * 3.17 + seed);
            const drop =
              (((ny * 1.4 - t * (0.45 + colPhase * 0.35) + colPhase) % 1) + 1) %
              1;
            lum = drop < 0.16 ? (1 - drop / 0.16) * 0.82 : 0.06;
          } else {
            // 6. Quiet Dithered Night Field with Ephemeral Haiku Glimmers
            const mist =
              (Math.sin(nx * 3.5 + t * 0.4) * Math.cos(ny * 4.2 - t * 0.3) +
                1) *
              0.24;
            lum = mist;
          }

          // Bayer 4x4 threshold quantization
          const bayer = BAYER4[((r & 3) << 2) | (c & 3)] / 16;
          const q = lum + (bayer - 0.5) * 0.28;
          if (q < 0.16) continue;

          const gIdx = Math.min(
            GLYPH_RAMP.length - 1,
            Math.max(1, Math.floor(q * GLYPH_RAMP.length)),
          );
          const ch = GLYPH_RAMP[gIdx];

          let rCol: number;
          let gCol: number;
          let bCol: number;
          if (pattern === 0 || pattern === 3) {
            // Subtle nocturnal cosine spectral palette
            rCol = Math.floor((0.42 + 0.36 * Math.cos(hueShift)) * 255);
            gCol = Math.floor((0.52 + 0.34 * Math.cos(hueShift + 2.09)) * 255);
            bCol = Math.floor((0.56 + 0.34 * Math.cos(hueShift + 4.18)) * 255);
          } else {
            const c0 = palette[0];
            const c1 = q > 0.65 ? palette[2] : palette[1];
            const k = Math.min(1, q);
            rCol = Math.floor(c0[0] + (c1[0] - c0[0]) * k);
            gCol = Math.floor(c0[1] + (c1[1] - c0[1]) * k);
            bCol = Math.floor(c0[2] + (c1[2] - c0[2]) * k);
          }

          const alpha = Math.min(0.76, q * 0.78) * (1 - dissolveP * 0.65);
          ctx.fillStyle = `rgba(${rCol},${gCol},${bCol},${alpha.toFixed(2)})`;
          ctx.fillText(ch, c * cell, r * cell);
        }
      }

      // Pattern 5: surface faint nocturnal haiku & equation fragments
      if (pattern === 5 && dissolveP < 0.5) {
        ctx.fillStyle = `rgba(176, 204, 188, ${(0.38 * (1 - dissolveP * 2)).toFixed(2)})`;
        for (const sn of snippets) {
          const sx = Math.floor(sn.colFrac * cols) * cell;
          const sy = Math.floor(sn.rowFrac * rows) * cell;
          ctx.fillText(sn.text, sx, sy);
        }
      }
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      finished = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="nw-prelude" />;
}
