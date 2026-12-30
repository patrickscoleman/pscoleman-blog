import * as THREE from 'three';

// --- DETERMINISTIC HASH & FRACTAL NOISE (2D / 3D fBM & Ridged Multifractal) ---

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hash2(ix: number, iy: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function hash3(ix: number, iy: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7 + iz * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function valueNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = fade(x - ix);
  const fy = fade(y - iy);

  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);

  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
}

export function fbm2D(x: number, y: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * (valueNoise2D(x * freq, y * freq) * 2 - 1);
    norm += amp;
    freq *= 2.04;
    amp *= 0.5;
  }
  return value / norm;
}

/** 4-octave domain-warped fBM for natural eroded ridges and hollows */
export function domainWarpedFbm2D(x: number, y: number): number {
  const wx = fbm2D(x + 3.1, y - 1.7, 3) * 1.45;
  const wy = fbm2D(x - 2.4, y + 5.2, 3) * 1.45;
  return fbm2D(x + wx, y + wy, 4);
}

/**
 * Musgrave Ridged Multifractal with recursive weight feedback:
 *   H(p) = sum w_k * (1 - |n(2^k p)|)^2 * 2^{-k*H},  w_{k+1} = clamp(s_k * G, 0, 1)
 * Produces razor-sharp alpine arêtes, interconnected mountain spines & smooth glacial valleys.
 */
export function ridgedMultifractal2D(
  x: number,
  y: number,
  octaves = 5,
): number {
  let sum = 0;
  let freq = 1.0;
  let amp = 0.55;
  let weight = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const raw = valueNoise2D(x * freq, y * freq) * 2 - 1;
    let signal = 1.0 - Math.abs(raw);
    signal *= signal;
    signal *= weight;
    weight = Math.max(0.08, Math.min(1.0, signal * 1.95));
    sum += signal * amp;
    norm += amp;
    freq *= 2.08;
    amp *= 0.5;
  }
  return sum / Math.max(0.001, norm);
}

/**
 * Analytical Hydraulic-Eroded Mountain Height (IQ Gradient-Attenuated Ridged Multifractal):
 * Attenuates high-frequency crags by 1 / (1 + alpha * ||grad H||^2) and carves dendritic gullies.
 */
export function hydraulicErodedMountain2D(x: number, y: number): number {
  const eps = 0.08;
  const wx = fbm2D(x * 0.7 + 1.9, y * 0.7 - 3.4, 2) * 0.65;
  const wy = fbm2D(x * 0.7 - 4.1, y * 0.7 + 2.3, 2) * 0.65;
  const px = x + wx;
  const py = y + wy;

  const base = ridgedMultifractal2D(px, py, 4);
  const gx =
    (ridgedMultifractal2D(px + eps, py, 3) -
      ridgedMultifractal2D(px - eps, py, 3)) /
    (2 * eps);
  const gy =
    (ridgedMultifractal2D(px, py + eps, 3) -
      ridgedMultifractal2D(px, py - eps, 3)) /
    (2 * eps);
  const gradSq = gx * gx + gy * gy;

  // Gradient-attenuated fine detail + carved dendritic erosion gullies on mid-flanks
  const fine = ridgedMultifractal2D(px * 2.6 + 7.1, py * 2.6 - 5.3, 3);
  const talusFactor = 1.0 / (1.0 + 0.55 * gradSq);
  const gully =
    Math.abs(fbm2D(px * 2.1 + gx * 0.45, py * 2.1 + gy * 0.45, 3)) * 0.22;

  return Math.max(0, base * 0.82 + fine * 0.28 * talusFactor - gully * base);
}

/**
 * Anisotropic Domain-Warped Rolling Hills (Chalk-Down Escarpments & Pastoral Vales)
 * Replaces artificial sin*cos egg-carton hills with sweeping asymmetric topography.
 */
export function rollingDownsHill2D(x: number, y: number): number {
  // Subtle geological strike rotation (28 deg) + domain-warped billow swells
  const rx = x * 0.88 - y * 0.47;
  const ry = x * 0.47 + y * 0.88;
  const wx = fbm2D(rx * 0.014 + 2.1, ry * 0.014 - 1.3, 2) * 14.0;
  const wy = fbm2D(rx * 0.014 - 3.7, ry * 0.014 + 4.2, 2) * 14.0;
  const swell = fbm2D((rx + wx) * 0.018, (ry + wy) * 0.024, 3);
  const billow = Math.abs(fbm2D((rx + wx) * 0.011, (ry + wy) * 0.015, 2));
  return swell * 3.8 + billow * 2.6 + 1.4;
}

export function valueNoise3D(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const fz = fade(z - iz);

  const n000 = hash3(ix, iy, iz);
  const n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz);
  const n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1);
  const n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1);
  const n111 = hash3(ix + 1, iy + 1, iz + 1);

  const nx00 = lerp(n000, n100, fx);
  const nx10 = lerp(n010, n110, fx);
  const nx01 = lerp(n001, n101, fx);
  const nx11 = lerp(n011, n111, fx);

  const nxy0 = lerp(nx00, nx10, fy);
  const nxy1 = lerp(nx01, nx11, fy);

  return lerp(nxy0, nxy1, fz);
}

export function fbm3D(x: number, y: number, z: number, octaves = 3): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * (valueNoise3D(x * freq, y * freq, z * freq) * 2 - 1);
    norm += amp;
    freq *= 2.05;
    amp *= 0.5;
  }
  return value / norm;
}

export function ridged3D(x: number, y: number, z: number, octaves = 3): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n =
      1.0 - Math.abs(valueNoise3D(x * freq, y * freq, z * freq) * 2 - 1);
    value += amp * n * n;
    norm += amp;
    freq *= 2.1;
    amp *= 0.5;
  }
  return value / norm;
}

// --- FAST GEOMETRY MERGER (Non-indexed position + normal + optional vertex color!) ---

function mergeBufferGeometries(
  geos: THREE.BufferGeometry[],
): THREE.BufferGeometry {
  let totalVerts = 0;
  let hasColors = false;
  let hasUvs = false;
  const nonIndexed = geos.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g;
    if (!ni.attributes.normal) ni.computeVertexNormals();
    if (ni.attributes.color) hasColors = true;
    if (ni.attributes.uv) hasUvs = true;
    totalVerts += ni.attributes.position.count;
    return ni;
  });

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = hasColors ? new Float32Array(totalVerts * 3) : null;
  const uvs = hasUvs ? new Float32Array(totalVerts * 2) : null;

  let offset = 0;
  for (const g of nonIndexed) {
    const p = g.attributes.position as THREE.BufferAttribute;
    const n = g.attributes.normal as THREE.BufferAttribute;
    positions.set(p.array as Float32Array, offset * 3);
    normals.set(n.array as Float32Array, offset * 3);
    if (colors) {
      const c = g.attributes.color as THREE.BufferAttribute | undefined;
      if (c) {
        colors.set(c.array as Float32Array, offset * 3);
      } else {
        colors.fill(1, offset * 3, (offset + p.count) * 3);
      }
    }
    if (uvs) {
      const u = g.attributes.uv as THREE.BufferAttribute | undefined;
      if (u) {
        uvs.set(u.array as Float32Array, offset * 2);
      } else {
        for (let k = 0; k < p.count; k++) {
          uvs[(offset + k) * 2] = 0.5;
          uvs[(offset + k) * 2 + 1] = 0.5;
        }
      }
    }
    offset += p.count;
  }

  for (const g of geos) g.dispose();
  for (const g of nonIndexed) g.dispose();

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  if (colors) {
    merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  if (uvs) {
    merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }
  return merged;
}

/**
 * Procedural 256x256 botanical compound-leaf alpha-cutout texture (zero network assets):
 * Slender central twig + 9 serrated oval/lanceolate leaflets with open sky gaps between leaves!
 */
export function createBotanicalLeafAlphaTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineCap = 'round';

    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(size * 0.5, size * 0.98);
    ctx.quadraticCurveTo(size * 0.48, size * 0.52, size * 0.5, size * 0.14);
    ctx.stroke();

    const drawLeaflet = (
      cx: number,
      cy: number,
      len: number,
      wid: number,
      angle: number,
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-wid, -len * 0.28, -wid * 0.88, -len * 0.72, 0, -len);
      ctx.bezierCurveTo(wid * 0.88, -len * 0.72, wid, -len * 0.28, 0, 0);
      ctx.fill();
      ctx.restore();
    };

    const pairs = [
      { y: 0.82, len: 68, wid: 26, ang: 0.98 },
      { y: 0.64, len: 86, wid: 32, ang: 0.88 },
      { y: 0.45, len: 82, wid: 30, ang: 0.76 },
      { y: 0.28, len: 62, wid: 24, ang: 0.62 },
    ];
    for (const p of pairs) {
      drawLeaflet(size * 0.5, size * p.y, p.len, p.wid, -p.ang);
      drawLeaflet(size * 0.5, size * p.y, p.len, p.wid, p.ang);
    }
    drawLeaflet(size * 0.5, size * 0.26, 62, 24, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// --- FRACTAL SCULPTING HELPERS ---

/** Creates a tapered branch segment from `start` to `end` */
function createLimbSegment(
  start: THREE.Vector3,
  end: THREE.Vector3,
  rBottom: number,
  rTop: number,
  radialSegs = 5,
): THREE.BufferGeometry {
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(
    rTop,
    rBottom,
    len,
    radialSegs,
    1,
    false,
  );
  geo.translate(0, len * 0.5, 0);

  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize(),
  );
  const mat = new THREE.Matrix4().compose(
    start,
    quat,
    new THREE.Vector3(1, 1, 1),
  );
  geo.applyMatrix4(mat);
  return geo;
}

/** Creates an organic 3D fBM-displaced foliage cloud / needle cluster */
function createFractalFoliageCluster(
  center: THREE.Vector3,
  radiusX: number,
  radiusY: number,
  radiusZ: number,
  seed: number,
  detail = 1,
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.0, detail);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = fbm3D(
      vx * 1.65 + seed,
      vy * 1.65 - seed * 0.7,
      vz * 1.65 + seed * 0.4,
      3,
    );
    const disp = 1.0 + n * 0.48;
    // Slight organic droop on underside
    const droop = vy < 0 ? vy * 0.12 : 0;
    pos.setXYZ(
      i,
      vx * radiusX * disp + center.x,
      (vy * radiusY + droop) * disp + center.y,
      vz * radiusZ * disp + center.z,
    );
  }
  geo.computeVertexNormals();
  return geo;
}

/** Fills a BufferGeometry with a uniform vertex color (optionally tinted by height) */
function fillVertexColor(
  geo: THREE.BufferGeometry,
  colA: THREE.Color,
  colB?: THREE.Color,
  yMin = 0,
  yMax = 1,
): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();
  const invSpan = yMax > yMin ? 1 / (yMax - yMin) : 0;
  for (let i = 0; i < pos.count; i++) {
    if (colB && invSpan > 0) {
      const t = Math.max(0, Math.min(1, (pos.getY(i) - yMin) * invSpan));
      tmp.copy(colA).lerp(colB, t);
    } else {
      tmp.copy(colA);
    }
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geo;
}

/**
 * Lean, high-clarity botanical leaf-spray cluster (12-20 tris vs 80 for icosahedron):
 * Crossed, gently arched diamond-lanceolate leaf fans radiating outward from a twig tip.
 */
function createLeafSprayFan(
  center: THREE.Vector3,
  radiusX: number,
  radiusY: number,
  radiusZ: number,
  seed: number,
  bladeCount = 4,
  droop = 0.22,
  colInner?: THREE.Color,
  colOuter?: THREE.Color,
): THREE.BufferGeometry {
  const rng = createRng(Math.floor(seed * 97) + 13);
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const tmp = new THREE.Color();
  const useCol = Boolean(colInner && colOuter);

  const pushTri = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
    ta: number,
    tb: number,
    tc: number,
    ua: number,
    va: number,
    ub: number,
    vb: number,
    uc: number,
    vc: number,
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    uvs.push(ua, va, ub, vb, uc, vc);
    if (useCol && colInner && colOuter) {
      for (const t of [ta, tb, tc]) {
        tmp.copy(colInner).lerp(colOuter, t);
        colors.push(tmp.r, tmp.g, tmp.b);
      }
    }
  };

  for (let i = 0; i < bladeCount; i++) {
    const az = (i / bladeCount) * Math.PI * 2 + (rng() - 0.5) * 0.7;
    const tilt = (rng() - 0.45) * 0.55;
    const roll = (rng() - 0.5) * 0.65;
    const len = (0.78 + rng() * 0.42) * Math.max(radiusX, radiusZ);
    const halfW = len * (0.44 + rng() * 0.14);
    const archH = radiusY * (0.32 + rng() * 0.35);

    const cosA = Math.cos(az);
    const sinA = Math.sin(az);
    const fx = cosA;
    const fz = sinA;
    const sx = -sinA * Math.cos(roll);
    const sy = Math.sin(roll) * 0.55;
    const sz = cosA * Math.cos(roll);

    const bx = center.x;
    const by = center.y + (rng() - 0.5) * radiusY * 0.35;
    const bz = center.z;

    const midDist = len * 0.48;
    const mx = bx + fx * midDist;
    const my = by + archH + tilt * midDist * 0.35;
    const mz = bz + fz * midDist;

    const lx = mx - sx * halfW;
    const ly = my - sy * halfW;
    const lz = mz - sz * halfW;

    const rx = mx + sx * halfW;
    const ry = my + sy * halfW;
    const rz = mz + sz * halfW;

    const tx = bx + fx * len;
    const ty = by + archH * 0.35 - droop * len + tilt * len * 0.25;
    const tz = bz + fz * len;

    pushTri(
      bx,
      by,
      bz,
      lx,
      ly,
      lz,
      mx,
      my + archH * 0.16,
      mz,
      0.0,
      0.55,
      0.45,
      0.5,
      0.02,
      0.04,
      0.52,
      0.5,
      0.52,
    );
    pushTri(
      bx,
      by,
      bz,
      mx,
      my + archH * 0.16,
      mz,
      rx,
      ry,
      rz,
      0.0,
      0.45,
      0.55,
      0.5,
      0.02,
      0.5,
      0.52,
      0.96,
      0.52,
    );
    pushTri(
      lx,
      ly,
      lz,
      tx,
      ty,
      tz,
      mx,
      my + archH * 0.16,
      mz,
      0.55,
      1.0,
      0.45,
      0.04,
      0.52,
      0.5,
      0.98,
      0.5,
      0.52,
    );
    pushTri(
      mx,
      my + archH * 0.16,
      mz,
      tx,
      ty,
      tz,
      rx,
      ry,
      rz,
      0.45,
      1.0,
      0.55,
      0.5,
      0.52,
      0.5,
      0.98,
      0.96,
      0.52,
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (useCol) {
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Graceful, double-sided, gently twisted tapered ribbon along a 3D curve.
 * Ideal for weeping willow curtains, lacy Spanish moss, and pinnate palm fronds!
 */
function createTaperedRibbon(
  curve: THREE.CatmullRomCurve3,
  segs: number,
  widthTop: number,
  widthBottom: number,
  twist = 0.85,
  scallop = 0,
  colTop?: THREE.Color,
  colBottom?: THREE.Color,
): THREE.BufferGeometry {
  const pts = curve.getPoints(segs);
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const tmp = new THREE.Color();
  const useCol = Boolean(colTop && colBottom);

  const leftPts: THREE.Vector3[] = [];
  const rightPts: THREE.Vector3[] = [];
  const tang = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const alt = new THREE.Vector3(1, 0, 0);

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getTangent(t, tang).normalize();
    const ref = Math.abs(tang.y) > 0.92 ? alt : up;
    side.crossVectors(tang, ref).normalize();
    side.applyAxisAngle(tang, t * twist);
    const wave =
      scallop > 0 ? 1.0 + Math.sin(t * Math.PI * 5.0) * scallop : 1.0;
    const w = (widthTop + (widthBottom - widthTop) * t) * Math.max(0.18, wave);
    leftPts.push(pts[i].clone().addScaledVector(side, -w * 0.5));
    rightPts.push(pts[i].clone().addScaledVector(side, w * 0.5));
  }

  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const l0 = leftPts[i];
    const r0 = rightPts[i];
    const l1 = leftPts[i + 1];
    const r1 = rightPts[i + 1];
    positions.push(
      l0.x,
      l0.y,
      l0.z,
      r0.x,
      r0.y,
      r0.z,
      l1.x,
      l1.y,
      l1.z,
      r0.x,
      r0.y,
      r0.z,
      r1.x,
      r1.y,
      r1.z,
      l1.x,
      l1.y,
      l1.z,
    );
    uvs.push(0.05, t0, 0.95, t0, 0.05, t1, 0.95, t0, 0.95, t1, 0.05, t1);
    if (useCol && colTop && colBottom) {
      for (const tt of [t0, t0, t1, t0, t1, t1]) {
        tmp.copy(colTop).lerp(colBottom, tt);
        colors.push(tmp.r, tmp.g, tmp.b);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (useCol) {
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  geo.computeVertexNormals();
  return geo;
}

/** Craggy boulder sculpted with 3D ridged multifractal noise */
export function createFractalBoulderGeometry(
  radius = 0.85,
  seed = 17,
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const r = ridged3D(vx * 1.4 + seed, vy * 1.4, vz * 1.4 - seed, 3);
    const disp = 0.68 + r * 0.62;
    pos.setXYZ(i, vx * disp * 1.15, vy * disp * 0.78, vz * disp);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Weathered megalithic standing stone sculpted with 3D fBM */
export function createFractalStandingStoneGeometry(
  height = 5.2,
  seed = 31,
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.45, 0.82, height, 10, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = fbm3D(vx * 1.1 + seed, vy * 0.45, vz * 1.1 - seed, 3);
    const scale = 1.0 + n * 0.34;
    pos.setXYZ(i, vx * scale, vy, vz * scale);
  }
  geo.computeVertexNormals();
  return geo;
}

// --- RECURSIVE FRACTAL TREE GENERATORS ---

export interface FractalTreeGeometries {
  wood: THREE.BufferGeometry;
  foliage: THREE.BufferGeometry;
}

/**
 * Recursive 4-level gnarled canopy tree:
 * Crooked trunk + flared roots + twisting recursive limbs + fBM foliage clouds
 */
export function createFractalCanopyTree(seed: number): FractalTreeGeometries {
  const rng = createRng(seed);
  const woodParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const growBranch = (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    length: number,
    radius: number,
    depth: number,
  ) => {
    // Split each branch into 2 crooked sub-segments for wild organic bend
    const mid = origin
      .clone()
      .addScaledVector(dir, length * 0.5)
      .add(
        new THREE.Vector3(
          (rng() - 0.5) * length * 0.22,
          (rng() - 0.4) * length * 0.1,
          (rng() - 0.5) * length * 0.22,
        ),
      );
    const end = origin
      .clone()
      .addScaledVector(dir, length)
      .add(
        new THREE.Vector3(
          (rng() - 0.5) * length * 0.28,
          (rng() - 0.35) * length * 0.14,
          (rng() - 0.5) * length * 0.28,
        ),
      );

    const rMid = radius * 0.82;
    const rEnd = radius * 0.65;
    const segs = depth >= 3 ? 6 : 5;
    woodParts.push(createLimbSegment(origin, mid, radius, rMid, segs));
    woodParts.push(createLimbSegment(mid, end, rMid, rEnd, segs));

    if (depth <= 1) {
      // Layered serrated leafy bough spray at terminal twig (crisp, airy, 4x leaner than icosahedrons)
      const fSize = 1.35 + rng() * 0.95;
      foliageParts.push(
        createLeafSprayFan(
          end,
          fSize * 1.15,
          fSize * 0.65,
          fSize * 1.15,
          seed + rng() * 50,
          5,
          0.18,
        ),
      );
      return;
    }

    const childCount = depth === 4 ? 3 : 2 + (rng() < 0.45 ? 1 : 0);
    const baseAzimuth = rng() * Math.PI * 2;
    const goldenAngle = 2.39996;

    for (let i = 0; i < childCount; i++) {
      const az = baseAzimuth + i * goldenAngle + (rng() - 0.5) * 0.55;
      const spread = 0.42 + rng() * 0.36;
      const childDir = dir
        .clone()
        .add(
          new THREE.Vector3(
            Math.cos(az) * spread,
            0.18 + rng() * 0.22,
            Math.sin(az) * spread,
          ),
        )
        .normalize();

      const nextLen = length * (0.68 + rng() * 0.16);
      growBranch(end, childDir, nextLen, rEnd, depth - 1);
    }
  };

  // Flared fractal roots snaking outward at base
  const rootCount = 4;
  for (let r = 0; r < rootCount; r++) {
    const a = (r / rootCount) * Math.PI * 2 + rng() * 0.6;
    const start = new THREE.Vector3(
      Math.cos(a) * 0.16,
      0.75,
      Math.sin(a) * 0.16,
    );
    const mid = new THREE.Vector3(Math.cos(a) * 0.75, 0.22, Math.sin(a) * 0.75);
    const tip = new THREE.Vector3(
      Math.cos(a + 0.25) * (1.3 + rng() * 0.5),
      -0.18,
      Math.sin(a + 0.25) * (1.3 + rng() * 0.5),
    );
    woodParts.push(createLimbSegment(start, mid, 0.22, 0.14, 5));
    woodParts.push(createLimbSegment(mid, tip, 0.14, 0.05, 4));
  }

  // Main trunk upward with subtle wild lean
  const trunkDir = new THREE.Vector3(
    (rng() - 0.5) * 0.16,
    1.0,
    (rng() - 0.5) * 0.16,
  ).normalize();
  growBranch(
    new THREE.Vector3(0, -0.1, 0),
    trunkDir,
    3.6 + rng() * 0.8,
    0.36,
    4,
  );

  return {
    wood: mergeBufferGeometries(woodParts),
    foliage: mergeBufferGeometries(foliageParts),
  };
}

/**
 * Wild fractal shaggy pine (zero cones!):
 * Crooked trunk with spiraling, drooping recursive boughs & fBM needle clusters
 */
export function createFractalPineTree(seed: number): FractalTreeGeometries {
  const rng = createRng(seed);
  const woodParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const totalHeight = 10.5 + rng() * 2.4;
  const trunkSteps = 6;
  let curPos = new THREE.Vector3(0, -0.15, 0);
  let curRadius = 0.34;

  for (let s = 0; s < trunkSteps; s++) {
    const t0 = s / trunkSteps;
    const t1 = (s + 1) / trunkSteps;
    const segLen = totalHeight / trunkSteps;
    const nextPos = curPos
      .clone()
      .add(
        new THREE.Vector3((rng() - 0.5) * 0.42, segLen, (rng() - 0.5) * 0.42),
      );
    const nextRadius = Math.max(0.04, 0.34 * (1 - t1 * 0.85));
    woodParts.push(
      createLimbSegment(curPos, nextPos, curRadius, nextRadius, 5),
    );

    // Bare weathered lower dead-limb stubs near trunk base (old-forest realism)
    if (s === 0) {
      for (let st = 0; st < 2; st++) {
        const sa = rng() * Math.PI * 2;
        const sStart = curPos.clone().lerp(nextPos, 0.55 + st * 0.25);
        const sEnd = sStart
          .clone()
          .add(
            new THREE.Vector3(Math.cos(sa) * 0.9, -0.22, Math.sin(sa) * 0.9),
          );
        woodParts.push(createLimbSegment(sStart, sEnd, 0.065, 0.018, 4));
      }
    }

    // Spawn whorled drooping fractal boughs from height 22% upward
    if (s >= 1) {
      const boughCount = s < trunkSteps - 1 ? 3 + (rng() < 0.5 ? 1 : 0) : 2;
      const tierReach = (1.15 - t0 * 0.72) * (2.6 + rng() * 0.7);
      const baseAngle = s * 2.1 + rng() * 0.8;

      for (let b = 0; b < boughCount; b++) {
        const angle =
          baseAngle + (b / boughCount) * Math.PI * 2 + (rng() - 0.5) * 0.4;
        const bStart = curPos.clone().lerp(nextPos, 0.3 + rng() * 0.5);
        // Gravity droop + subtle upward tip curl
        const bMid = bStart
          .clone()
          .add(
            new THREE.Vector3(
              Math.cos(angle) * tierReach * 0.55,
              -tierReach * (0.2 + rng() * 0.14),
              Math.sin(angle) * tierReach * 0.55,
            ),
          );
        const bEnd = bStart
          .clone()
          .add(
            new THREE.Vector3(
              Math.cos(angle + (rng() - 0.5) * 0.25) * tierReach,
              -tierReach * (0.1 + rng() * 0.14),
              Math.sin(angle + (rng() - 0.5) * 0.25) * tierReach,
            ),
          );

        woodParts.push(
          createLimbSegment(
            bStart,
            bMid,
            nextRadius * 0.55,
            nextRadius * 0.32,
            4,
          ),
        );
        woodParts.push(
          createLimbSegment(bMid, bEnd, nextRadius * 0.32, 0.03, 4),
        );

        // Layered feathery evergreen needle fronds hugging each drooping bough
        const cSize = 0.82 + (1 - t0) * 0.68 + rng() * 0.32;
        foliageParts.push(
          createLeafSprayFan(
            bMid.clone().add(new THREE.Vector3(0, 0.14, 0)),
            cSize * 1.15,
            cSize * 0.36,
            cSize * 1.15,
            seed + s * 19 + b * 7,
            4,
            0.28,
          ),
        );
        foliageParts.push(
          createLeafSprayFan(
            bEnd.clone().add(new THREE.Vector3(0, 0.1, 0)),
            cSize * 0.92,
            cSize * 0.32,
            cSize * 0.92,
            seed + s * 31 + b * 13,
            3,
            0.16,
          ),
        );
      }
    }

    curPos = nextPos;
    curRadius = nextRadius;
  }

  // Crisp feathered spire crown tuft at apex
  foliageParts.push(
    createLeafSprayFan(curPos, 0.85, 0.95, 0.85, seed + 99, 5, 0.12),
  );

  return {
    wood: mergeBufferGeometries(woodParts),
    foliage: mergeBufferGeometries(foliageParts),
  };
}

/** Bare recursive skeletal deadwood tree for eerie silhouettes in Hollow & Watchers' Grove */
export function createFractalDeadwoodTree(seed: number): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];

  const grow = (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    len: number,
    rad: number,
    depth: number,
  ) => {
    const end = origin
      .clone()
      .addScaledVector(dir, len)
      .add(
        new THREE.Vector3(
          (rng() - 0.5) * len * 0.35,
          (rng() - 0.4) * len * 0.15,
          (rng() - 0.5) * len * 0.35,
        ),
      );
    parts.push(
      createLimbSegment(origin, end, rad, rad * 0.64, depth >= 3 ? 5 : 4),
    );
    if (depth <= 1) return;

    const branches = 2 + (rng() < 0.35 ? 1 : 0);
    for (let i = 0; i < branches; i++) {
      const az = rng() * Math.PI * 2;
      const spread = 0.45 + rng() * 0.45;
      const nextDir = dir
        .clone()
        .add(
          new THREE.Vector3(
            Math.cos(az) * spread,
            0.1 + rng() * 0.25,
            Math.sin(az) * spread,
          ),
        )
        .normalize();
      grow(end, nextDir, len * (0.68 + rng() * 0.15), rad * 0.64, depth - 1);
    }
  };

  // Gnarled basal root claws gripping the earth
  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + rng() * 0.65;
    const rStart = new THREE.Vector3(
      Math.cos(a) * 0.12,
      0.62,
      Math.sin(a) * 0.12,
    );
    const rMid = new THREE.Vector3(
      Math.cos(a) * 0.65,
      0.16,
      Math.sin(a) * 0.65,
    );
    const rTip = new THREE.Vector3(
      Math.cos(a + 0.3) * (1.25 + rng() * 0.45),
      -0.2,
      Math.sin(a + 0.3) * (1.25 + rng() * 0.45),
    );
    parts.push(createLimbSegment(rStart, rMid, 0.17, 0.1, 4));
    parts.push(createLimbSegment(rMid, rTip, 0.1, 0.03, 4));
  }

  const trunkDir = new THREE.Vector3(
    (rng() - 0.5) * 0.28,
    1,
    (rng() - 0.5) * 0.28,
  ).normalize();
  grow(new THREE.Vector3(0, -0.1, 0), trunkDir, 3.2 + rng() * 0.8, 0.3, 4);
  return mergeBufferGeometries(parts);
}

// --- ORGANIC FOREST FLOOR ECOLOGY (Wild Grass, Mossy Boulders, Root Knees & Mossy Logs) ---

/** Curved, tapering multi-blade wild grass & forest sedge tuft */
export function createWildGrassTuftGeometry(seed = 41): THREE.BufferGeometry {
  const rng = createRng(seed);
  const positions: number[] = [];
  const blades = 11;

  for (let b = 0; b < blades; b++) {
    const angle = (b / blades) * Math.PI * 2 + (rng() - 0.5) * 0.4;
    const height = 0.55 + rng() * 0.72;
    const arch = 0.25 + rng() * 0.48;
    const baseW = 0.045 + rng() * 0.03;

    const ox = (rng() - 0.5) * 0.24;
    const oz = (rng() - 0.5) * 0.24;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const px = -sin;
    const pz = cos;

    // 3-segment curved parabolic blade tapering to a sharp tip
    const segs = 3;
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;

      const w0 = baseW * (1 - t0 * 0.9);
      const w1 = baseW * (1 - t1 * 0.98);

      const r0 = arch * t0 * t0;
      const r1 = arch * t1 * t1;
      const y0 = height * (t0 - 0.18 * t0 * t0);
      const y1 = height * (t1 - 0.18 * t1 * t1);

      const c0x = ox + cos * r0;
      const c0z = oz + sin * r0;
      const c1x = ox + cos * r1;
      const c1z = oz + sin * r1;

      const aL = [c0x - px * w0, y0, c0z - pz * w0];
      const aR = [c0x + px * w0, y0, c0z + pz * w0];
      const bL = [c1x - px * w1, y1, c1z - pz * w1];
      const bR = [c1x + px * w1, y1, c1z + pz * w1];

      positions.push(...aL, ...aR, ...bR);
      if (s < segs - 1) {
        positions.push(...aL, ...bR, ...bL);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Moss-capped 3D ridged multifractal boulder with vertex colors (emerald moss top, dark wet slate bottom) */
export function createMossyFractalBoulderGeometry(
  radius = 0.85,
  seed = 29,
): THREE.BufferGeometry {
  const geo = createFractalBoulderGeometry(radius, seed);
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);

  const slateCol = new THREE.Color(0x3a4344);
  const rockCol = new THREE.Color(0x646f6c);
  const mossCol = new THREE.Color(0x3e7545);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const ny = norm.getY(i);
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const patch = 0.5 + 0.5 * fbm2D(vx * 2.2 + seed, vz * 2.2 - seed, 2);

    // Upward-facing surfaces grow lush moss; undersides stay dark wet slate
    const mossMask = THREE.MathUtils.smoothstep(
      ny + (patch - 0.5) * 0.35,
      0.25,
      0.72,
    );
    tmp
      .copy(slateCol)
      .lerp(rockCol, THREE.MathUtils.clamp((ny + 0.5) * 0.8, 0, 1));
    tmp.lerp(mossCol, mossMask * 0.88);

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/** Arching exposed tree root knee emerging from the trail banks */
export function createRootKneeGeometry(seed = 67): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const p0 = new THREE.Vector3(-1.1, -0.15, 0);
  const p1 = new THREE.Vector3(-0.35, 0.42 + rng() * 0.2, (rng() - 0.5) * 0.25);
  const p2 = new THREE.Vector3(0.42, 0.32 + rng() * 0.15, (rng() - 0.5) * 0.25);
  const p3 = new THREE.Vector3(1.15, -0.18, (rng() - 0.5) * 0.2);

  parts.push(createLimbSegment(p0, p1, 0.22, 0.16, 5));
  parts.push(createLimbSegment(p1, p2, 0.16, 0.12, 5));
  parts.push(createLimbSegment(p2, p3, 0.12, 0.05, 4));
  return mergeBufferGeometries(parts);
}

/** Decaying fallen log with subtle organic bend and shelf-fungi brackets */
export function createMossyLogGeometry(seed = 83): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const p0 = new THREE.Vector3(-2.2, 0.12, 0);
  const p1 = new THREE.Vector3(-0.5, 0.26, 0.18);
  const p2 = new THREE.Vector3(1.1, 0.18, -0.12);
  const p3 = new THREE.Vector3(2.3, 0.08, 0.08);

  parts.push(createLimbSegment(p0, p1, 0.34, 0.29, 6));
  parts.push(createLimbSegment(p1, p2, 0.29, 0.24, 6));
  parts.push(createLimbSegment(p2, p3, 0.24, 0.18, 5));

  // Small organic shelf-fungi brackets along the log side
  for (let f = 0; f < 4; f++) {
    const t = 0.2 + f * 0.2;
    const fx = -1.6 + t * 3.2;
    const shelf = new THREE.CylinderGeometry(0.18 + rng() * 0.1, 0.08, 0.06, 7);
    shelf.scale(1.1, 1, 0.75);
    shelf.translate(
      fx,
      0.22 + (rng() - 0.5) * 0.08,
      0.24 * (f % 2 === 0 ? 1 : -1),
    );
    parts.push(shelf);
  }

  return mergeBufferGeometries(parts);
}

// --- 4 FRACTAL BOTANICAL GROUND FLORA ARCHETYPES (Zero Boxy Grass!) ---

/** 1. Fractal Bracken Fern: arching curved stems with 12 paired tapering pinnate sub-leaflets */
export function createFractalBrackenFernGeometry(
  seed = 113,
): THREE.BufferGeometry {
  const rng = createRng(seed);
  const positions: number[] = [];
  const frondCount = 5;

  for (let f = 0; f < frondCount; f++) {
    const az = (f / frondCount) * Math.PI * 2 + (rng() - 0.5) * 0.4;
    const len = 0.95 + rng() * 0.55;
    const archH = 0.48 + rng() * 0.28;
    const cos = Math.cos(az);
    const sin = Math.sin(az);
    const px = -sin;
    const pz = cos;

    // Arching central rachis stem + 9 pairs of cupped, tapering pinnate sub-leaflets
    const pairs = 9;
    let prevX = 0;
    let prevY = 0.02;
    let prevZ = 0;
    for (let p = 0; p < pairs; p++) {
      const t = 0.14 + (p / pairs) * 0.82;
      const r = len * t;
      const y = archH * Math.sin(t * Math.PI * 0.82);
      const cx = cos * r;
      const cz = sin * r;
      const rw = 0.016 * (1 - t * 0.6);
      positions.push(
        prevX - px * rw,
        prevY,
        prevZ - pz * rw,
        prevX + px * rw,
        prevY,
        prevZ + pz * rw,
        cx,
        y,
        cz,
      );
      prevX = cx;
      prevY = y;
      prevZ = cz;

      const leafSpan = (1 - t * 0.72) * (0.29 + rng() * 0.08);
      const leafW = 0.048 * (1 - t * 0.5);

      for (const side of [-1, 1]) {
        const midX = cx + px * side * leafSpan * 0.52 + cos * 0.04;
        const midY = y + 0.025 * (1 - t);
        const midZ = cz + pz * side * leafSpan * 0.52 + sin * 0.04;
        const tipX = cx + px * side * leafSpan + cos * 0.1;
        const tipY = y - 0.07 * t;
        const tipZ = cz + pz * side * leafSpan + sin * 0.1;
        const b1x = cx - cos * leafW;
        const b1z = cz - sin * leafW;
        const b2x = cx + cos * leafW;
        const b2z = cz + sin * leafW;
        positions.push(b1x, y, b1z, b2x, y, b2z, midX, midY, midZ);
        positions.push(b1x, y, b1z, midX, midY, midZ, tipX, tipY, tipZ);
        positions.push(b2x, y, b2z, tipX, tipY, tipZ, midX, midY, midZ);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/** 2. Sweeping Tall Wild Sedge & Meadow Grass (18 finely tapered parabolic blades, 0.35m-1.35m) */
export function createSweepingSedgeGeometry(seed = 149): THREE.BufferGeometry {
  const rng = createRng(seed);
  const positions: number[] = [];
  const blades = 18;

  for (let b = 0; b < blades; b++) {
    const angle = (b / blades) * Math.PI * 2 + (rng() - 0.5) * 0.45;
    const height = 0.38 + rng() * 0.96;
    const droop = 0.32 + rng() * 0.65;
    const baseW = 0.032 + rng() * 0.022;

    const ox = (rng() - 0.5) * 0.32;
    const oz = (rng() - 0.5) * 0.32;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const px = -sin;
    const pz = cos;

    const segs = 4;
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;
      const w0 = baseW * (1 - t0 * 0.88);
      const w1 = baseW * (1 - t1 * 0.98);
      const r0 = droop * t0 * t0;
      const r1 = droop * t1 * t1;
      const y0 = height * (t0 - 0.28 * t0 * t0);
      const y1 = height * (t1 - 0.28 * t1 * t1);

      const c0x = ox + cos * r0;
      const c0z = oz + sin * r0;
      const c1x = ox + cos * r1;
      const c1z = oz + sin * r1;

      const aL = [c0x - px * w0, y0, c0z - pz * w0];
      const aR = [c0x + px * w0, y0, c0z + pz * w0];
      const bL = [c1x - px * w1, y1, c1z - pz * w1];
      const bR = [c1x + px * w1, y1, c1z + pz * w1];

      positions.push(...aL, ...aR, ...bR);
      if (s < segs - 1) positions.push(...aL, ...bR, ...bL);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/** 3. Recursive Woodland Bramble Shrub (3-level woody twigs + tiny fBM leaf clusters) */
export function createWoodlandBrambleGeometry(
  seed = 173,
): FractalTreeGeometries {
  const rng = createRng(seed);
  const woodParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const growTwig = (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    len: number,
    rad: number,
    depth: number,
  ) => {
    const end = origin
      .clone()
      .addScaledVector(dir, len)
      .add(
        new THREE.Vector3((rng() - 0.5) * 0.22, -0.05, (rng() - 0.5) * 0.22),
      );
    woodParts.push(createLimbSegment(origin, end, rad, rad * 0.65, 4));

    if (depth <= 1) {
      foliageParts.push(
        createLeafSprayFan(end, 0.44, 0.22, 0.44, seed + rng() * 40, 3, 0.2),
      );
      return;
    }

    const kids = 2;
    for (let k = 0; k < kids; k++) {
      const az = rng() * Math.PI * 2;
      const childDir = dir
        .clone()
        .add(
          new THREE.Vector3(
            Math.cos(az) * 0.65,
            0.15 + rng() * 0.2,
            Math.sin(az) * 0.65,
          ),
        )
        .normalize();
      growTwig(end, childDir, len * 0.72, rad * 0.65, depth - 1);
    }
  };

  for (let s = 0; s < 3; s++) {
    const a = (s / 3) * Math.PI * 2 + rng() * 0.5;
    const d = new THREE.Vector3(
      Math.cos(a) * 0.5,
      0.85,
      Math.sin(a) * 0.5,
    ).normalize();
    growTwig(new THREE.Vector3(0, -0.04, 0), d, 0.55 + rng() * 0.2, 0.045, 3);
  }

  return {
    wood: mergeBufferGeometries(woodParts),
    foliage: mergeBufferGeometries(foliageParts),
  };
}

/** 4. Broadleaf Forest Clump (3-segment curved, V-creased midrib hosta/dock leaves with petioles) */
export function createBroadleafClumpGeometry(seed = 197): THREE.BufferGeometry {
  const rng = createRng(seed);
  const positions: number[] = [];
  const leaves = 10;

  for (let l = 0; l < leaves; l++) {
    const az = (l / leaves) * Math.PI * 2 + (rng() - 0.5) * 0.35;
    const len = 0.5 + rng() * 0.38;
    const maxW = 0.14 + rng() * 0.08;
    const rise = 0.28 + rng() * 0.22;
    const cos = Math.cos(az);
    const sin = Math.sin(az);
    const px = -sin;
    const pz = cos;

    const segs = 3;
    const wProfile = [0.08, 0.88, 0.64, 0.0];
    const yProfile = [0.02, rise * 0.88, rise * 1.02, rise * 0.46];
    const cupProfile = [0.0, 0.045, 0.032, 0.0];

    for (let s = 0; s < segs; s++) {
      const r0 = len * (s / segs);
      const r1 = len * ((s + 1) / segs);
      const w0 = maxW * wProfile[s];
      const w1 = maxW * wProfile[s + 1];
      const y0 = yProfile[s];
      const y1 = yProfile[s + 1];
      const c0 = cupProfile[s];
      const c1 = cupProfile[s + 1];

      const m0 = [cos * r0, y0, sin * r0];
      const m1 = [cos * r1, y1, sin * r1];
      const l0 = [cos * r0 - px * w0, y0 + c0, sin * r0 - pz * w0];
      const r0p = [cos * r0 + px * w0, y0 + c0, sin * r0 + pz * w0];
      const l1 = [cos * r1 - px * w1, y1 + c1, sin * r1 - pz * w1];
      const r1p = [cos * r1 + px * w1, y1 + c1, sin * r1 + pz * w1];

      positions.push(...m0, ...l0, ...m1, ...l0, ...l1, ...m1);
      positions.push(...m0, ...m1, ...r0p, ...r0p, ...m1, ...r1p);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Low flat mossy stepping stone embedded right into the trail */
export function createSteppingStoneGeometry(seed = 223): THREE.BufferGeometry {
  const geo = createFractalBoulderGeometry(0.55, seed);
  geo.scale(1.2, 0.22, 1.0);
  return geo;
}

// --- V10 BIOME FLORA, VINES, WEBS & EPHEMERAL ANOMALIES ---

/** Buttressed Bald Cypress Tree with fluted swollen base & catenary curtains of Spanish moss */
export function createCypressTreeWithMoss(seed = 311): {
  wood: THREE.BufferGeometry;
  foliage: THREE.BufferGeometry;
  moss: THREE.BufferGeometry;
} {
  const rng = createRng(seed);
  const woodParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];
  const mossParts: THREE.BufferGeometry[] = [];

  // Cathedral hyperbolic fluted buttress base: r(y) = r0 + A * exp(-k*y) * (1 + eps*cos(6*theta))
  const baseGeo = new THREE.CylinderGeometry(0.28, 0.65, 4.4, 14, 7);
  const bPos = baseGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const vx = bPos.getX(i);
    const vy = bPos.getY(i) + 2.2;
    const vz = bPos.getZ(i);
    const ang = Math.atan2(vz, vx);
    const r = Math.hypot(vx, vz);
    const flare = 1.0 + 1.35 * Math.exp(-vy * 0.72);
    const flute =
      1.0 +
      Math.cos(ang * 6.0 + vy * 0.35 + seed) * 0.28 * Math.exp(-vy * 0.45);
    const nr = r * flare * flute;
    bPos.setXYZ(i, Math.cos(ang) * nr, vy - 0.25, Math.sin(ang) * nr);
  }
  baseGeo.computeVertexNormals();
  woodParts.push(baseGeo);

  // 6 arching exposed plank roots snaking outward from the flared trunk and plunging into the water!
  const rootCount = 6;
  for (let r = 0; r < rootCount; r++) {
    const ra = (r / rootCount) * Math.PI * 2 + (rng() - 0.5) * 0.35;
    const reach = 2.0 + rng() * 1.1;
    const r0 = new THREE.Vector3(
      Math.cos(ra) * 0.55,
      1.35 + rng() * 0.45,
      Math.sin(ra) * 0.55,
    );
    const r1 = new THREE.Vector3(
      Math.cos(ra + 0.14) * reach * 0.52,
      0.52 + rng() * 0.24,
      Math.sin(ra + 0.14) * reach * 0.52,
    );
    const r2 = new THREE.Vector3(
      Math.cos(ra - 0.12) * reach,
      -0.45,
      Math.sin(ra - 0.12) * reach,
    );
    woodParts.push(createLimbSegment(r0, r1, 0.22, 0.15, 5));
    woodParts.push(createLimbSegment(r1, r2, 0.15, 0.06, 4));
  }

  // Upper slender swamp trunk with gentle organic crook
  const midTrunk = new THREE.Vector3(
    (rng() - 0.5) * 0.45,
    7.2,
    (rng() - 0.5) * 0.45,
  );
  const crownTop = new THREE.Vector3(
    midTrunk.x + (rng() - 0.5) * 0.5,
    10.8,
    midTrunk.z + (rng() - 0.5) * 0.5,
  );
  woodParts.push(
    createLimbSegment(new THREE.Vector3(0, 3.8, 0), midTrunk, 0.32, 0.21, 6),
  );
  woodParts.push(createLimbSegment(midTrunk, crownTop, 0.21, 0.11, 5));

  // Flat-topped spreading horizontal cypress boughs + feathery needle pads + lacy Spanish moss ribbons
  const boughCount = 7;
  for (let b = 0; b < boughCount; b++) {
    const az = (b / boughCount) * Math.PI * 2 + rng() * 0.4;
    const tH = b / (boughCount - 1);
    const startH = 5.4 + tH * 4.8;
    const start = new THREE.Vector3(midTrunk.x * tH, startH, midTrunk.z * tH);
    const reach = 3.4 - tH * 0.7 + rng() * 1.6;
    const mid = start
      .clone()
      .add(
        new THREE.Vector3(
          Math.cos(az) * reach * 0.52,
          0.25 + rng() * 0.3,
          Math.sin(az) * reach * 0.52,
        ),
      );
    const end = new THREE.Vector3(
      start.x + Math.cos(az + (rng() - 0.5) * 0.22) * reach,
      startH + 0.35 + rng() * 0.55,
      start.z + Math.sin(az + (rng() - 0.5) * 0.22) * reach,
    );
    woodParts.push(createLimbSegment(start, mid, 0.16, 0.1, 5));
    woodParts.push(createLimbSegment(mid, end, 0.1, 0.04, 4));

    // Flat feathery cypress foliage shelves along mid & tip
    foliageParts.push(
      createLeafSprayFan(mid, 1.35, 0.34, 1.35, seed + b * 17, 4, 0.1),
    );
    foliageParts.push(
      createLeafSprayFan(end, 1.55, 0.38, 1.55, seed + b * 29, 5, 0.12),
    );

    // Lacy, scalloped flat-ribbon curtains of Spanish moss draping from each cypress bough!
    const drapes = 3;
    for (let d = 0; d < drapes; d++) {
      const frac = 0.36 + d * 0.28;
      const anchor = start.clone().lerp(end, frac);
      const len = 2.0 + rng() * 2.4;
      const swayX = (rng() - 0.5) * 0.35;
      const swayZ = (rng() - 0.5) * 0.35;
      const mossCurve = new THREE.CatmullRomCurve3([
        anchor,
        anchor
          .clone()
          .add(new THREE.Vector3(swayX * 0.6, -len * 0.45, swayZ * 0.6)),
        anchor.clone().add(new THREE.Vector3(swayX, -len, swayZ)),
      ]);
      mossParts.push(
        createTaperedRibbon(mossCurve, 6, 0.22 + rng() * 0.08, 0.03, 1.4, 0.36),
      );
    }
  }

  // Flat-topped crown cap
  foliageParts.push(
    createLeafSprayFan(crownTop, 1.8, 0.42, 1.8, seed + 199, 5, 0.08),
  );

  return {
    wood: mergeBufferGeometries(woodParts),
    foliage: mergeBufferGeometries(foliageParts),
    moss: mergeBufferGeometries(mossParts),
  };
}

/** Cluster of gnarled, knobby Cypress Knees (pneumatophores) jutting out of bayou water */
export function createCypressKneeGeometry(seed = 337): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const count = 3;
  for (let k = 0; k < count; k++) {
    const h = k === 0 ? 1.25 : 0.62 + rng() * 0.52;
    const ox = k === 0 ? 0 : (rng() - 0.5) * 0.7;
    const oz = k === 0 ? 0 : (rng() - 0.5) * 0.7;
    const geo = new THREE.CylinderGeometry(0.055, 0.22, h, 7, 5);
    geo.translate(0, h * 0.46, 0);
    const pos = geo.attributes.position;
    const bendX = (rng() - 0.5) * 0.18;
    const bendZ = (rng() - 0.5) * 0.18;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const t = Math.max(0, vy / h);
      const n = fbm3D(vx * 3.0 + seed + k * 7, vy * 2.1, vz * 3.0, 2);
      pos.setXYZ(
        i,
        ox + vx * (1 + n * 0.34) + bendX * t * t,
        vy,
        oz + vz * (1 + n * 0.34) + bendZ * t * t,
      );
    }
    geo.computeVertexNormals();
    parts.push(geo);
  }
  return mergeBufferGeometries(parts);
}

/** Catenary Draped Canopy Vine: y = a * cosh(x / a) hanging between overhanging limbs */
export function createCatenaryVineGeometry(
  span = 5.5,
  sag = 1.65,
): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const u = (i / steps) * 2 - 1; // -1..1
    const x = u * (span * 0.5);
    const y =
      (Math.cosh(u * 1.4) - Math.cosh(1.4)) * (sag / (Math.cosh(1.4) - 1));
    pts.push(new THREE.Vector3(x, y, Math.sin(u * 2.2) * 0.25));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 14, 0.04, 4, false);
}

/** Columnar Hexagonal Basalt Cliff Cluster (Obsidian Caldera) */
export function createBasaltColumnClusterGeometry(
  seed = 353,
): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const cols = 7;
  for (let i = 0; i < cols; i++) {
    const a = (i / cols) * Math.PI * 2;
    const r = i === 0 ? 0 : 0.72 + rng() * 0.35;
    const h = 2.8 + rng() * 5.2;
    const colGeo = new THREE.CylinderGeometry(0.46, 0.52, h, 6, 1);
    colGeo.translate(Math.cos(a) * r, h * 0.5, Math.sin(a) * r);
    parts.push(colGeo);
  }
  return mergeBufferGeometries(parts);
}

/** Sculptural Branching Saguaro Cactus (Starlit Dunes Desert) */
export function createSaguaroGeometry(seed = 383): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const trunkH = 4.6 + rng() * 2.2;
  const trunk = new THREE.CylinderGeometry(0.24, 0.3, trunkH, 8, 4);
  trunk.translate(0, trunkH * 0.5, 0);
  parts.push(trunk);

  const armCount = 2 + (rng() < 0.4 ? 1 : 0);
  for (let a = 0; a < armCount; a++) {
    const az = a * 2.4 + rng() * 0.8;
    const startY = 1.6 + a * 0.85 + rng() * 0.5;
    const elbow = new THREE.Vector3(
      Math.cos(az) * 0.95,
      startY + 0.12,
      Math.sin(az) * 0.95,
    );
    const tip = new THREE.Vector3(
      Math.cos(az) * 1.05,
      startY + 1.5 + rng() * 1.1,
      Math.sin(az) * 1.05,
    );
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, startY, 0),
      elbow,
      tip,
    ]);
    parts.push(new THREE.TubeGeometry(curve, 8, 0.19, 6, false));
  }
  return mergeBufferGeometries(parts);
}

/** Tapered Cattail Reeds along Bayou & Cove shorelines */
export function createCattailReedGeometry(seed = 401): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const ox = (rng() - 0.5) * 0.45;
    const oz = (rng() - 0.5) * 0.45;
    const h = 1.2 + rng() * 0.9;
    const stalk = new THREE.CylinderGeometry(0.015, 0.028, h, 4);
    stalk.translate(ox, h * 0.5, oz);
    parts.push(stalk);
    if (i < 3) {
      const head = new THREE.CylinderGeometry(0.048, 0.048, 0.24, 6);
      head.translate(ox, h * 0.82, oz);
      parts.push(head);
    }
  }
  return mergeBufferGeometries(parts);
}

/** Floating Lily Pad with organic notch */
export function createLilyPadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CircleGeometry(0.45, 14, 0.2, Math.PI * 1.88);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/** Dew-lit Logarithmic-Spiral Radial Orb-Weaver Spider Web (LineSegments) */
export function createSpiderWebGeometry(radius = 1.1): THREE.BufferGeometry {
  const pts: number[] = [];
  const spokes = 10;
  for (let s = 0; s < spokes; s++) {
    const a = (s / spokes) * Math.PI * 2;
    pts.push(0, 0, 0, Math.cos(a) * radius, Math.sin(a) * radius, 0);
  }
  // Logarithmic spiral r(theta) = a * exp(b * theta)
  const spiralSteps = 44;
  let prevX = 0;
  let prevY = 0;
  for (let i = 1; i <= spiralSteps; i++) {
    const theta = (i / spiralSteps) * Math.PI * 8.0;
    const r = 0.06 * Math.exp(0.115 * theta);
    if (r > radius) break;
    const nx = Math.cos(theta) * r;
    const ny = Math.sin(theta) * r;
    pts.push(prevX, prevY, 0, nx, ny, 0);
    prevX = nx;
    prevY = ny;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return geo;
}

/** Ephemeral Unnatural Anomaly: Hovering Luminous Möbius Ribbon */
export function createMobiusRibbonGeometry(
  radius = 1.65,
  width = 0.42,
): THREE.BufferGeometry {
  const uSegs = 48;
  const vSegs = 6;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let iu = 0; iu <= uSegs; iu++) {
    const u = (iu / uSegs) * Math.PI * 2;
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = ((iv / vSegs) * 2 - 1) * width;
      const halfU = u * 0.5;
      const r = radius + v * Math.cos(halfU);
      const x = r * Math.cos(u);
      const y = v * Math.sin(halfU);
      const z = r * Math.sin(u);
      positions.push(x, y, z);
    }
  }

  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const a = iu * (vSegs + 1) + iv;
      const b = (iu + 1) * (vSegs + 1) + iv;
      const c = (iu + 1) * (vSegs + 1) + (iv + 1);
      const d = iu * (vSegs + 1) + (iv + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// --- V11 CANYON, CAVERN & MAP-ACCURATE DISTANT HORIZON GEOMETRIES ---

/**
 * Horizontally stratified receding sandstone canyon cliff buttress with basal talus apron (34°),
 * stepped sedimentary bedding planes, vertical jointing fissures & desert varnish patina.
 * Steps BACKWARD as it rises: r(y) = r_base * (1 - 0.38*(y/H)^0.85) so cliffs never overhang the trail!
 */
export function createStratifiedCanyonWallGeometry(
  seed = 443,
): THREE.BufferGeometry {
  const height = 13.5;
  const geo = new THREE.BoxGeometry(8.8, height, 5.2, 12, 18, 6);
  geo.translate(0, height * 0.5 - 0.4, 0);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cShaleUmber = new THREE.Color(0x3c3430);
  const cClaystone = new THREE.Color(0x6a5646);
  const cSandstone = new THREE.Color(0x94816a);
  const cLimestoneSeam = new THREE.Color(0xb2a692);
  const cDesertVarnish = new THREE.Color(0x363438);
  const cTalusDust = new THREE.Color(0x645547);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const yNorm = THREE.MathUtils.clamp(vy / height, 0, 1);

    // Receding amphitheater profile: steps back as it climbs + 34° basal talus apron at foot
    const recede = 1.0 - 0.42 * Math.pow(yNorm, 0.85);
    const talusFlare =
      yNorm < 0.24 ? Math.pow(1 - yNorm / 0.24, 1.6) * 0.52 : 0;

    // Quantized horizontal sedimentary bedding ledges (~1.6m benches)
    const layer = vy * 0.62;
    const stepIdx = Math.floor(layer);
    const frac = layer - stepIdx;
    const shelf = Math.sin(stepIdx * 2.1 + seed) * 0.14;
    const ledgeLip =
      (frac < 0.2 ? 0.08 : -0.04) * (0.6 + 0.4 * Math.cos(stepIdx * 2.7));

    // Vertical jointing fissures + wind/rain erosion gullies
    const joint = Math.abs(Math.sin(vx * 0.95 + seed * 0.7)) < 0.08 ? -0.22 : 0;
    const gully =
      fbm3D(vx * 0.35 + seed, vy * 0.09, vz * 0.35 - seed, 3) * 0.38;

    const zScale = Math.max(0.28, recede + talusFlare + shelf + ledgeLip);
    const xScale = 0.88 + 0.18 * (1 - yNorm * 0.35);
    pos.setXYZ(
      i,
      vx * xScale + gully * 0.35,
      vy,
      vz * zScale + joint + gully * 0.6,
    );

    const band =
      0.5 + 0.5 * Math.sin(vy * 1.85 + fbm2D(vx * 0.22, vz * 0.22, 2) * 1.05);
    tmp.copy(cShaleUmber).lerp(cClaystone, Math.min(1, band * 1.35));
    if (band > 0.52) {
      tmp.lerp(cSandstone, Math.min(1, (band - 0.52) * 2.0));
    }
    if (band > 0.8) {
      tmp.lerp(cLimestoneSeam, (band - 0.8) / 0.2);
    }
    if (yNorm < 0.2) {
      tmp.lerp(cTalusDust, (1 - yNorm / 0.2) * 0.48);
    }
    // Subtle vertical desert-varnish rainwater patina streaks
    const varnish = fbm2D(vx * 0.85 + seed * 0.3, vz * 0.85 - seed * 0.2, 2);
    if (varnish > 0.36 && yNorm > 0.18) {
      tmp.lerp(cDesertVarnish, Math.min(0.48, (varnish - 0.36) * 0.95));
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * 21. STEPPED CUT-STONE QUARRY BENCH WALL (Flooded Rock Quarry)
 * Quantized horizontal granite/slate benches H = dh * floor(h/dh) with vertical blast cleavage
 * & faint bore-drill flutes, shaded in cool wet slate, silver granite & moss-stained ledges.
 */
export function createQuarryBenchWallGeometry(
  seed = 743,
): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const cSlateDark = new THREE.Color(0x2e3944);
  const cGraniteMid = new THREE.Color(0x5c6b78);
  const cGraniteLight = new THREE.Color(0x8899a8);
  const cMossLedge = new THREE.Color(0x3e5c48);

  // 4 stacked receding quarry benches (wider at bottom, sheer cut faces)
  for (let b = 0; b < 4; b++) {
    const w = 5.6 - b * 0.72 + (rng() - 0.5) * 0.4;
    const h = 2.6 + rng() * 0.5;
    const d = 4.4 - b * 0.65;
    const slab = new THREE.BoxGeometry(w, h, d, 6, 4, 4);
    const pos = slab.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      // Vertical blast-joint cleavage + subtle bore-drill flutes along X
      const flute = Math.sin(vx * 5.5 + seed + b) * 0.06;
      const frac = fbm3D(vx * 0.45 + seed, vy * 0.3, vz * 0.45, 2) * 0.22;
      pos.setXYZ(i, vx + frac * 0.45, vy, vz + flute + frac);

      const topness = THREE.MathUtils.clamp((vy + h * 0.5) / h, 0, 1);
      tmp.copy(cSlateDark).lerp(cGraniteMid, 0.35 + topness * 0.45);
      if (topness > 0.88 && rng() > 0.35) {
        tmp.lerp(cMossLedge, 0.55);
      } else if (flute > 0.02) {
        tmp.lerp(cGraniteLight, 0.35);
      }
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    slab.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    slab.computeVertexNormals();
    slab.translate((rng() - 0.5) * 0.5, b * 2.45 + h * 0.5, -b * 0.55);
    parts.push(slab);
  }
  return mergeBufferGeometries(parts);
}

/** Stacked dressed granite blocks & angular talus scree left behind in the quarry */
export function createQuarryBlockClusterGeometry(
  seed = 751,
): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const cBlock = new THREE.Color(0x6e7e8c);
  const cShadow = new THREE.Color(0x3a4652);

  for (let i = 0; i < 4; i++) {
    const bw = 0.75 + rng() * 0.85;
    const bh = 0.52 + rng() * 0.55;
    const bd = 0.65 + rng() * 0.75;
    const box = new THREE.BoxGeometry(bw, bh, bd, 2, 2, 2);
    paintFlowerPart(box, cShadow, cBlock);
    box.rotateY(rng() * Math.PI);
    box.rotateZ((rng() - 0.5) * 0.18);
    box.translate(
      (rng() - 0.5) * 1.4,
      i === 3 ? bh * 1.25 : bh * 0.45,
      (rng() - 0.5) * 1.4,
    );
    parts.push(box);
  }
  return mergeBufferGeometries(parts);
}

/** Weathered iron/timber quarry derrick A-frame overgrown by vines */
export function createQuarryDerrickGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const cRust = new THREE.Color(0x52423a);
  const cTimber = new THREE.Color(0x6e6054);

  // Two angled A-frame legs + crossbeam + angled boom arm
  for (const side of [-1, 1]) {
    const leg = new THREE.CylinderGeometry(0.11, 0.14, 7.6, 5);
    paintFlowerPart(leg, cRust, cTimber);
    leg.rotateZ(side * 0.22);
    leg.translate(side * 0.85, 3.6, 0);
    parts.push(leg);
  }
  const cross = new THREE.CylinderGeometry(0.08, 0.08, 2.2, 5);
  paintFlowerPart(cross, cRust, cTimber);
  cross.rotateZ(Math.PI * 0.5);
  cross.translate(0, 3.2, 0);
  parts.push(cross);

  const boom = new THREE.CylinderGeometry(0.08, 0.1, 6.4, 5);
  paintFlowerPart(boom, cRust, cTimber);
  boom.rotateX(0.68);
  boom.translate(0, 5.2, 2.0);
  parts.push(boom);

  return mergeBufferGeometries(parts);
}

/** Organic vaulted limestone cave tunnel arch segment (encloses Echoing Cavern overhead) */
export function createVaultedCaveArchGeometry(
  seed = 467,
): THREE.BufferGeometry {
  // Half-cylinder arch spanning across the trail (radius ~7.2m, length ~6.5m)
  const geo = new THREE.CylinderGeometry(
    7.2,
    7.2,
    6.8,
    18,
    6,
    true,
    0,
    Math.PI,
  );
  geo.rotateZ(Math.PI * 0.5);
  geo.rotateY(Math.PI * 0.5);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = fbm3D(vx * 0.35 + seed, vy * 0.35, vz * 0.35, 3);
    const disp = 1.0 + n * 0.22;
    pos.setXYZ(i, vx * disp, vy * disp, vz);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Tapered limestone stalactite / stalagmite formation */
export function createStalactiteGeometry(seed = 487): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(0.32, 2.4, 7, 5);
  geo.rotateX(Math.PI); // points downward from cave ceiling
  geo.translate(0, -1.2, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = fbm3D(vx * 2.4 + seed, vy * 1.4, vz * 2.4, 2);
    pos.setXYZ(i, vx * (1 + n * 0.32), vy, vz * (1 + n * 0.32));
  }
  geo.computeVertexNormals();
  return geo;
}

/** Glowing subterranean quartz / amethyst crystal cluster */
export function createCrystalClusterGeometry(seed = 509): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  for (let c = 0; c < 5; c++) {
    const h = 0.65 + rng() * 0.95;
    const r = 0.08 + rng() * 0.08;
    const shard = new THREE.CylinderGeometry(0.01, r, h, 5, 1);
    shard.translate(0, h * 0.5, 0);
    const rot = new THREE.Matrix4().makeRotationFromEuler(
      new THREE.Euler(
        (rng() - 0.5) * 0.7,
        rng() * Math.PI * 2,
        (rng() - 0.5) * 0.7,
      ),
    );
    shard.applyMatrix4(rot);
    parts.push(shard);
  }
  return mergeBufferGeometries(parts);
}

/**
 * Procedural Map-Accurate Distant Horizon Ring (Radius ~185m):
 * Angular silhouette matches the real 12-biome map — jagged ridged-multifractal alpine peaks
 * toward Highland Peaks, flat-topped mesas toward Red-Rock Canyon, a volcanic cone toward
 * Obsidian Caldera, gentle hills toward Rolling Downs, and flat empty ocean toward Moonlit Cove!
 */
export function createDistantHorizonRingGeometry(
  radius = 188,
): THREE.BufferGeometry {
  const segs = 192;
  const geo = new THREE.CylinderGeometry(radius, radius, 1.0, segs, 6, true);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cAlpine = new THREE.Color(0x52748e);
  const cVolcano = new THREE.Color(0x5c261c);
  const cCanyon = new THREE.Color(0x6a584a);
  const cHill = new THREE.Color(0x283e36);
  const cBase = new THREE.Color(0x101820);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i) + 0.5; // 0 = base, 1 = ridge crest
    const vz = pos.getZ(i);

    // Match the exact angular orientation of WAYPOINTS: a = atan2(x, z) in [0, 2PI)
    let a = Math.atan2(vx, vz);
    if (a < 0) a += Math.PI * 2;
    const p = a / (Math.PI * 2); // 0..1 around the 12-biome loop!

    // Compute biome-matched horizon peak height using Musgrave Ridged Multifractal
    const ridgeNoise = ridgedMultifractal2D(
      Math.cos(a) * 3.8 + 1.4,
      Math.sin(a) * 3.8 - 2.1,
      5,
    );
    const softNoise =
      0.5 + 0.5 * fbm2D(Math.cos(a) * 2.2, Math.sin(a) * 2.2, 3);

    // Angular Gaussian weights for distant landmarks
    const angDist = (targetP: number) => {
      const d = Math.abs(p - targetP);
      return Math.min(d, 1 - d);
    };

    const wPeaks = Math.exp(-Math.pow(angDist(3.5 / 12) / 0.11, 2)); // Alpine Mountains
    const wCanyon = Math.exp(-Math.pow(angDist(4.5 / 12) / 0.08, 2)); // Flat-topped Mesas
    const wVolcano = Math.exp(-Math.pow(angDist(5.5 / 12) / 0.07, 2)); // Volcanic Cone
    const wCove = Math.exp(-Math.pow(angDist(10.5 / 12) / 0.1, 2)); // Flat Open Ocean

    let crestH = 12 + softNoise * 14 + ridgeNoise * 8;
    // Jagged ridged-multifractal alpine peaks
    crestH += wPeaks * (24 + ridgeNoise * 44);
    // Flat-topped stratified mesas (clamped plateau)
    crestH += wCanyon * Math.min(28, 18 + softNoise * 22);
    // Iconic conical volcano peak
    const cone = Math.max(0, 1 - angDist(5.5 / 12) / 0.055);
    crestH += wVolcano * (16 + cone * 36);
    // Drop to sea level toward Moonlit Cove so ocean horizon opens wide!
    crestH *= 1 - wCove * 0.92;

    const finalY = -12 + vy * (crestH + 12);
    pos.setY(i, finalY);

    // 3-tier geological skyline strata: forested foothill -> dark granite crags -> moonlit snow caps!
    const cSnowCap = new THREE.Color(0xc2dcf0);
    const cGraniteWall = new THREE.Color(0x3a4a5a);
    const cCanyonBand = new THREE.Color(0x9e907c);
    tmp.copy(cHill);
    tmp.lerp(cGraniteWall, wPeaks * 0.8);
    if (wPeaks > 0.25 && vy > 0.62) {
      tmp.lerp(cSnowCap, ((vy - 0.62) / 0.38) * wPeaks * 0.92);
    }
    if (wCanyon > 0.2) {
      const strata = 0.5 + 0.5 * Math.sin(finalY * 0.65);
      tmp.lerp(cCanyon, wCanyon * 0.72);
      tmp.lerp(cCanyonBand, wCanyon * strata * 0.45);
    }
    tmp.lerp(cVolcano, wVolcano * 0.9);
    tmp.lerp(cBase, Math.pow(1 - vy, 1.3) * 0.88);

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * 13. CURVED EULER-BERNOULLI BAMBOO CULM CLUSTER (Bamboo Hollow)
 * Cantilever deflection x(y) = delta*(y/L)^2.2 with flared internode swellings
 * r(y) = r0 + a*exp(-((y mod dy)/w)^2), crisp dark node bands & feathery leaf sprays.
 */
export function createBambooClusterGeometry(seed = 601): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const palette = [
    new THREE.Color(0x4ba46e),
    new THREE.Color(0x6ec284),
    new THREE.Color(0x3a885c),
    new THREE.Color(0x82cc8e),
    new THREE.Color(0x74a862),
  ];
  const nodeDark = new THREE.Color(0x102016);
  const nodeWax = new THREE.Color(0xa6d8b4);
  const twigCol = new THREE.Color(0x3a7a52);
  const leafInner = new THREE.Color(0x3a8a56);
  const leafOuter = new THREE.Color(0x7ed494);

  // 5 slender segmented culms per clump with true double-ridge nodal rings & twin twig leaf fans
  for (let s = 0; s < 5; s++) {
    const ca = (s / 5) * Math.PI * 2 + rng() * 0.7;
    const cr = s === 0 ? 0.15 : 0.45 + rng() * 0.75;
    const ox = Math.cos(ca) * cr;
    const oz = Math.sin(ca) * cr;
    const totalH = 9.5 + rng() * 6.2;
    const baseR = 0.082 + rng() * 0.032;
    const topR = baseR * 0.48;
    const bowDir = rng() * Math.PI * 2;
    const bowAmp = 0.8 + rng() * 1.6;
    const internode = 0.96 + rng() * 0.22;
    const caneColor = palette[(s + seed) % palette.length];

    const stalk = new THREE.CylinderGeometry(topR, baseR, totalH, 7, 24, false);
    stalk.translate(0, totalH * 0.5, 0);
    const pos = stalk.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const t = Math.max(0, y / totalH);
      // Euler-Bernoulli cantilever bow: x(y) = delta * (y/L)^2.2
      const bend = bowAmp * Math.pow(t, 2.2);
      // Botanical double-ridge nodal ring + pale waxy pruinose band just below node
      const phase = (y % internode) / internode; // 0..1
      const distToRing = Math.min(phase, 1 - phase);
      const isDarkCrease = distToRing < 0.055;
      const isWaxBand = phase > 0.86 && phase <= 0.945;
      const nodeFlare = 1.0 + 0.24 * Math.exp(-Math.pow(distToRing / 0.065, 2));
      pos.setXYZ(
        i,
        ox + x * nodeFlare + Math.cos(bowDir) * bend,
        y,
        oz + z * nodeFlare + Math.sin(bowDir) * bend,
      );
      tmp
        .copy(isDarkCrease ? nodeDark : isWaxBand ? nodeWax : caneColor)
        .multiplyScalar(0.84 + t * 0.38);
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    stalk.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    stalk.computeVertexNormals();
    parts.push(stalk);

    // Alternating fine twin twigs & slender arched lanceolate bamboo leaf fans on upper half
    for (let lf = 0; lf < 6; lf++) {
      const t = 0.44 + lf * 0.095;
      const ly = totalH * t;
      const bend = bowAmp * Math.pow(t, 2.2);
      const bx = ox + Math.cos(bowDir) * bend;
      const bz = oz + Math.sin(bowDir) * bend;
      const sideAz =
        bowDir + (lf % 2 === 0 ? 1.15 : -1.15) + (rng() - 0.5) * 0.55;
      const twigLen = 0.65 + rng() * 0.45;
      const twigStart = new THREE.Vector3(bx, ly, bz);
      const twigTip = new THREE.Vector3(
        bx + Math.cos(sideAz) * twigLen,
        ly + 0.24 + rng() * 0.16,
        bz + Math.sin(sideAz) * twigLen,
      );
      parts.push(
        fillVertexColor(
          createLimbSegment(twigStart, twigTip, 0.016, 0.008, 3),
          twigCol,
        ),
      );
      // Fan of 3 slender lanceolate bamboo leaf blades arching gently outward/downward
      parts.push(
        createLeafSprayFan(
          twigTip,
          0.95,
          0.22,
          0.95,
          seed + s * 41 + lf * 13,
          3,
          0.34,
          leafInner,
          leafOuter,
        ),
      );
    }
  }
  return mergeBufferGeometries(parts);
}

/**
 * 14. STRIATED FLUTED OLD-GROWTH SEQUOIA / REDWOOD WITH TIERED BOUGH CANOPY (Sequoia Grove)
 * Monumental fluted cinnamon-russet bark + basal root buttresses + 14 gnarled primary boughs
 * supporting layered flat scale-needle foliage shelves & weathered dome crown!
 */
export function createFlutedRedwoodGeometry(seed = 617): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const geo = new THREE.CylinderGeometry(0.62, 1.55, 22.5, 16, 14, false);
  geo.translate(0, 11.25, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  const cRidge = new THREE.Color(0xc26e48);
  const cFurrow = new THREE.Color(0x2e1810);
  const cBoughWood = new THREE.Color(0x6e402a);
  const cNeedleInner = new THREE.Color(0x265438);
  const cNeedleOuter = new THREE.Color(0x4ea064);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const theta = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    const ridgeWave = Math.cos(10 * theta + y * 0.08 + seed);
    const flute = 1.0 + 0.17 * ridgeWave * Math.max(0.28, 1 - y / 22.5);
    const flare = y < 5.0 ? 1 + Math.pow(1 - y / 5.0, 1.6) * 0.62 : 1;
    pos.setX(i, Math.cos(theta) * r * flute * flare);
    pos.setZ(i, Math.sin(theta) * r * flute * flare);

    const t = 0.5 + 0.5 * ridgeWave;
    tmp.copy(cFurrow).lerp(cRidge, t);
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  parts.push(geo);

  // 5 massive basal buttress roots anchoring the sequoia
  for (let r = 0; r < 5; r++) {
    const ra = (r / 5) * Math.PI * 2 + rng() * 0.4;
    const r0 = new THREE.Vector3(Math.cos(ra) * 1.1, 2.4, Math.sin(ra) * 1.1);
    const r1 = new THREE.Vector3(Math.cos(ra) * 2.7, -0.3, Math.sin(ra) * 2.7);
    parts.push(
      fillVertexColor(
        createLimbSegment(r0, r1, 0.55, 0.22, 5),
        cFurrow,
        cRidge,
        -0.3,
        2.4,
      ),
    );
  }

  // 14 gnarled old-growth primary boughs (y = 11.5..22m) sweeping out & curling up at tips
  const boughCount = 14;
  const goldenAngle = 2.39996;
  for (let b = 0; b < boughCount; b++) {
    const tH = b / (boughCount - 1);
    const y0 = 11.5 + tH * 10.2;
    const az = b * goldenAngle + seed * 0.3;
    const reach = 4.6 - tH * 2.1 + rng() * 1.1;
    const start = new THREE.Vector3(
      Math.cos(az) * 0.55,
      y0,
      Math.sin(az) * 0.55,
    );
    const mid = new THREE.Vector3(
      Math.cos(az) * reach * 0.56,
      y0 - 0.55 + tH * 0.7,
      Math.sin(az) * reach * 0.56,
    );
    const tip = new THREE.Vector3(
      Math.cos(az + (rng() - 0.5) * 0.22) * reach,
      y0 - 0.1 + tH * 1.1,
      Math.sin(az + (rng() - 0.5) * 0.22) * reach,
    );
    const br = 0.28 * (1 - tH * 0.45);
    parts.push(
      fillVertexColor(
        createLimbSegment(start, mid, br, br * 0.62, 4),
        cBoughWood,
      ),
    );
    parts.push(
      fillVertexColor(
        createLimbSegment(mid, tip, br * 0.62, 0.06, 4),
        cBoughWood,
      ),
    );

    // Tiered horizontal scale-needle foliage shelves along mid-bough & upturned tip
    const shelfScale = 1.65 - tH * 0.45 + rng() * 0.35;
    parts.push(
      createLeafSprayFan(
        mid.clone().add(new THREE.Vector3(0, 0.22, 0)),
        shelfScale * 1.15,
        shelfScale * 0.36,
        shelfScale * 1.15,
        seed + b * 17,
        4,
        0.16,
        cNeedleInner,
        cNeedleOuter,
      ),
    );
    parts.push(
      createLeafSprayFan(
        tip.clone().add(new THREE.Vector3(0, 0.18, 0)),
        shelfScale,
        shelfScale * 0.32,
        shelfScale,
        seed + b * 31,
        4,
        0.12,
        cNeedleInner,
        cNeedleOuter,
      ),
    );
  }

  // Weathered rounded old-growth sequoia dome crown at apex
  parts.push(
    createLeafSprayFan(
      new THREE.Vector3(0, 22.8, 0),
      2.6,
      1.1,
      2.6,
      seed + 211,
      6,
      0.14,
      cNeedleInner,
      cNeedleOuter,
    ),
  );
  return mergeBufferGeometries(parts);
}

/**
 * 15. PARABOLIC WEEPING WILLOW CURTAIN TREE (Weeping Willow Marsh)
 * Gnarled leaning furrowed trunk with marsh roots + bifurcated arching boughs +
 * delicate tapering leaf-curtain ribbons & lanceolate leaf-fan tufts (zero thick tubes!).
 */
export function createWeepingWillowGeometry(seed = 631): {
  wood: THREE.BufferGeometry;
  foliage: THREE.BufferGeometry;
} {
  const rng = createRng(seed);
  const woodParts: THREE.BufferGeometry[] = [];
  const folParts: THREE.BufferGeometry[] = [];

  const cCrown = new THREE.Color(0x3e885c);
  const cTip = new THREE.Color(0x9ce0b2);

  // Slightly leaning, furrowed willow trunk
  const leanX = (rng() - 0.5) * 0.7;
  const leanZ = (rng() - 0.5) * 0.7;
  const trunk = new THREE.CylinderGeometry(0.32, 0.66, 4.4, 10, 6);
  trunk.translate(0, 2.2, 0);
  const tPos = trunk.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const y = tPos.getY(i);
    const z = tPos.getZ(i);
    const t = Math.max(0, y / 4.4);
    const ang = Math.atan2(z, x);
    const furrow = 1.0 + 0.14 * Math.cos(5 * ang + y * 0.9 + seed);
    const flare = y < 1.2 ? 1 + (1 - y / 1.2) * 0.35 : 1;
    tPos.setXYZ(
      i,
      x * furrow * flare + leanX * t * t,
      y,
      z * furrow * flare + leanZ * t * t,
    );
  }
  trunk.computeVertexNormals();
  woodParts.push(trunk);

  // 4 flared marsh roots gripping the muddy bank
  for (let r = 0; r < 4; r++) {
    const ra = (r / 4) * Math.PI * 2 + rng() * 0.5;
    woodParts.push(
      createLimbSegment(
        new THREE.Vector3(Math.cos(ra) * 0.28, 0.85, Math.sin(ra) * 0.28),
        new THREE.Vector3(Math.cos(ra) * 1.45, -0.25, Math.sin(ra) * 1.45),
        0.22,
        0.07,
        4,
      ),
    );
  }

  const crownOrigin = new THREE.Vector3(leanX, 4.0, leanZ);
  for (let b = 0; b < 9; b++) {
    const a = (b / 9) * Math.PI * 2 + rng() * 0.32;
    const reach = 3.0 + rng() * 1.5;
    const pMid = new THREE.Vector3(
      crownOrigin.x + Math.cos(a) * reach * 0.55,
      5.5 + rng() * 0.8,
      crownOrigin.z + Math.sin(a) * reach * 0.55,
    );
    const pEnd = new THREE.Vector3(
      crownOrigin.x + Math.cos(a) * reach,
      3.8 + rng() * 0.4,
      crownOrigin.z + Math.sin(a) * reach,
    );
    woodParts.push(createLimbSegment(crownOrigin, pMid, 0.14, 0.09, 5));
    woodParts.push(createLimbSegment(pMid, pEnd, 0.09, 0.04, 4));

    // Crown foliage fan at arch crest
    folParts.push(
      createLeafSprayFan(
        pMid,
        1.05,
        0.42,
        1.05,
        seed + b * 11,
        3,
        0.28,
        cCrown,
        cTip,
      ),
    );

    // 4 delicate tapering parabolic willow curtain ribbons per bough (with subtle twist & gradient)
    for (let d = 0; d < 4; d++) {
      const frac = 0.42 + d * 0.19;
      const anchor = pMid.clone().lerp(pEnd, frac);
      const da = a + (d - 1.5) * 0.22;
      const drapeH = 3.1 + rng() * 1.7;
      const outX = Math.cos(da) * (0.28 + rng() * 0.25);
      const outZ = Math.sin(da) * (0.28 + rng() * 0.25);
      const strandCurve = new THREE.CatmullRomCurve3([
        anchor,
        anchor.clone().add(new THREE.Vector3(outX, -drapeH * 0.46, outZ)),
        anchor
          .clone()
          .add(new THREE.Vector3(outX * 0.65, -drapeH, outZ * 0.65)),
      ]);
      folParts.push(
        createTaperedRibbon(
          strandCurve,
          6,
          0.16,
          0.022,
          1.6 + rng() * 0.9,
          0.22,
          cCrown,
          cTip,
        ),
      );
    }
  }
  return {
    wood: mergeBufferGeometries(woodParts),
    foliage: mergeBufferGeometries(folParts),
  };
}

/**
 * 16. PARAMETRIC FLUTED-GILL GIANT FUNGI WITH GRAY-SCOTT REACTION-DIFFUSION SPOTS (Mushroom Grotto)
 * Curved organic stipe + pleated bell cap + procedural reaction-diffusion bioluminescent spots!
 */
export function createGiantFungiGeometry(seed = 647): THREE.BufferGeometry {
  const rng = createRng(seed);
  const leanX = (rng() - 0.5) * 0.55;
  const leanZ = (rng() - 0.5) * 0.55;
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanX * 0.6, 1.4, leanZ * 0.6),
    new THREE.Vector3(leanX, 2.7, leanZ),
  ]);
  const stem = new THREE.TubeGeometry(stemCurve, 8, 0.22, 8, false);
  const stemCols = new Float32Array(stem.attributes.position.count * 3);
  for (let i = 0; i < stem.attributes.position.count; i++) {
    stemCols[i * 3] = 0.72;
    stemCols[i * 3 + 1] = 0.82;
    stemCols[i * 3 + 2] = 0.78;
  }
  stem.setAttribute('color', new THREE.BufferAttribute(stemCols, 3));

  const cap = new THREE.SphereGeometry(
    1.65,
    20,
    12,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.55,
  );
  cap.scale(1.0, 0.56, 1.0);
  cap.translate(leanX, 2.68, leanZ);

  const pos = cap.attributes.position as THREE.BufferAttribute;
  const capCols = new Float32Array(pos.count * 3);
  const cBase = new THREE.Color(seed % 2 === 0 ? 0x26b8c4 : 0xa848b8);
  const cSpot = new THREE.Color(seed % 2 === 0 ? 0xb8fff4 : 0xffb8f0);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) - leanX;
    const y = pos.getY(i);
    const z = pos.getZ(i) - leanZ;
    const theta = Math.atan2(z, x);
    const rad = Math.hypot(x, z);
    // Sinusoidal fluted mushroom margin & gill ripples
    const flute =
      Math.sin(theta * 9 + seed) * 0.12 + Math.sin(theta * 18) * 0.04;
    pos.setY(i, y + flute * rad * 0.42);

    // Procedural Gray-Scott-like Turing spot field on the cap
    const turing =
      Math.sin(x * 3.8 + seed) * Math.cos(z * 3.8 - seed) +
      0.5 * fbm2D(x * 2.6 + seed, z * 2.6, 2);
    const isSpot = turing > 0.42 ? 1.0 : 0.0;
    tmp.copy(cBase).lerp(cSpot, isSpot * 0.88);
    capCols[i * 3] = tmp.r;
    capCols[i * 3 + 1] = tmp.g;
    capCols[i * 3 + 2] = tmp.b;
  }
  cap.setAttribute('color', new THREE.BufferAttribute(capCols, 3));
  cap.computeVertexNormals();
  return mergeBufferGeometries([stem, cap]);
}

/**
 * 17. SEMICIRCULAR VOUSSOIR STONE RUINS ARCHWAY (Sunken Ruins)
 * Eroded fluted column drums + true curved semicircular stone voussoirs (with weathered gaps!) + moss gradient.
 */
export function createRuinsArchGeometry(seed = 661): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const cMoss = new THREE.Color(0x3a644a);
  const cStone = new THREE.Color(0x98a8a2);
  const cCarved = new THREE.Color(0xb2c0b8);
  const tmp = new THREE.Color();

  const paintMoss = (geo: THREE.BufferGeometry, topTint = cStone) => {
    const p = geo.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const t = Math.max(0, Math.min(1, y / 5.4));
      tmp.copy(cMoss).lerp(topTint, t * 0.76 + 0.14);
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return geo;
  };

  for (const side of [-1, 1]) {
    // Stepped stone plinth
    const plinth = new THREE.BoxGeometry(1.18, 0.45, 1.18);
    plinth.translate(side * 2.0, 0.22, 0);
    parts.push(paintMoss(plinth));

    // Fluted Doric shaft
    const col = new THREE.CylinderGeometry(0.35, 0.44, 3.35, 12, 6);
    col.translate(0, 2.05, 0);
    const cp = col.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < cp.count; i++) {
      const vx = cp.getX(i);
      const vz = cp.getZ(i);
      const a = Math.atan2(vz, vx);
      const flute = 1.0 - 0.09 * Math.abs(Math.cos(6 * a));
      cp.setX(i, side * 2.0 + vx * flute);
      cp.setZ(i, vz * flute);
    }
    col.computeVertexNormals();
    parts.push(paintMoss(col));

    // Beveled capital
    const cap = new THREE.CylinderGeometry(0.54, 0.36, 0.36, 8, 1);
    cap.translate(side * 2.0, 3.78, 0);
    parts.push(paintMoss(cap, cCarved));
  }

  // Semicircular arch of eroded stone voussoir blocks (occasionally missing 1 keystone for ancient ruin feel!)
  const archR = 2.0;
  const numBlocks = 9;
  const skipIdx = seed % 3 === 0 ? 4 : -1;
  for (let k = 0; k < numBlocks; k++) {
    if (k === skipIdx) continue;
    const ang = (k / (numBlocks - 1)) * Math.PI;
    const blk = new THREE.BoxGeometry(0.68, 0.56, 0.84, 3, 2, 2);
    const bp = blk.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bp.count; i++) {
      const n = fbm2D(bp.getX(i) * 2.2 + k + seed, bp.getY(i) * 2.2, 2) * 0.08;
      bp.setXYZ(i, bp.getX(i) + n, bp.getY(i) + n, bp.getZ(i) + n);
    }
    blk.rotateZ(ang - Math.PI * 0.5);
    blk.translate(
      Math.cos(ang) * archR,
      3.9 + Math.sin(ang) * archR,
      (rng() - 0.5) * 0.08,
    );
    blk.computeVertexNormals();
    parts.push(paintMoss(blk, cCarved));
  }
  return mergeBufferGeometries(parts);
}

/** Snapped Fluted Column & Fallen Stone Drums (Sunken Ruins) */
export function createBrokenColumnGeometry(seed = 667): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const cMoss = new THREE.Color(0x366044);
  const cStone = new THREE.Color(0x9caaa4);

  const plinth = new THREE.BoxGeometry(1.26, 0.48, 1.26);
  plinth.translate(0, 0.24, 0);
  parts.push(fillVertexColor(plinth, cMoss, cStone, 0, 1.2));

  const shaftH = 2.6 + rng() * 1.6;
  const shaft = new THREE.CylinderGeometry(0.38, 0.46, shaftH, 12, 6);
  shaft.translate(0, 0.48 + shaftH * 0.5, 0);
  const sp = shaft.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i);
    const y = sp.getY(i);
    const z = sp.getZ(i);
    const a = Math.atan2(z, x);
    const flute = 1.0 - 0.1 * Math.abs(Math.cos(6 * a));
    // Diagonal shear fracture at top of broken shaft
    const shear = y > shaftH + 0.15 ? x * 0.65 + z * 0.35 : 0;
    sp.setXYZ(i, x * flute, y + shear, z * flute);
  }
  shaft.computeVertexNormals();
  parts.push(fillVertexColor(shaft, cMoss, cStone, 0.3, shaftH + 0.5));

  // 2 fallen cylindrical column drums resting half-buried in moss beside the plinth
  for (let d = 0; d < 2; d++) {
    const da = rng() * Math.PI * 2;
    const dist = 1.45 + d * 0.95 + rng() * 0.45;
    const drum = new THREE.CylinderGeometry(0.36, 0.38, 0.92, 10, 2);
    drum.rotateZ(Math.PI * 0.5 + (rng() - 0.5) * 0.25);
    drum.rotateY(rng() * Math.PI);
    drum.translate(Math.cos(da) * dist, 0.22, Math.sin(da) * dist);
    parts.push(fillVertexColor(drum, cMoss, cStone, 0, 0.7));
  }

  return mergeBufferGeometries(parts);
}

/** Carved Monolithic Stone Obelisk / Stele (Sunken Ruins) */
export function createRuinsObeliskGeometry(seed = 673): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const cMoss = new THREE.Color(0x385e46);
  const cStone = new THREE.Color(0x96a6a2);
  const cCarving = new THREE.Color(0xb8cbc4);

  const base = new THREE.BoxGeometry(1.42, 0.55, 1.42);
  base.translate(0, 0.27, 0);
  parts.push(fillVertexColor(base, cMoss, cStone, 0, 1.0));

  const h = 5.4 + rng() * 1.4;
  const shaft = new THREE.CylinderGeometry(0.32, 0.58, h, 4, 8);
  shaft.rotateY(Math.PI * 0.25);
  shaft.translate(0, 0.55 + h * 0.5, 0);
  const sp = shaft.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i);
    const y = sp.getY(i);
    const z = sp.getZ(i);
    // Subtle recessed horizontal frieze bands
    const frieze = Math.abs((y % 1.35) - 0.675) < 0.08 ? 0.92 : 1.0;
    const n = fbm2D(x * 1.8 + seed, y * 1.4, 2) * 0.04;
    sp.setXYZ(i, x * frieze + n, y, z * frieze + n);
  }
  shaft.computeVertexNormals();
  parts.push(fillVertexColor(shaft, cMoss, cStone, 0.4, h));

  const tip = new THREE.ConeGeometry(0.45, 0.92, 4);
  tip.rotateY(Math.PI * 0.25);
  tip.translate(0, 0.55 + h + 0.44, 0);
  parts.push(fillVertexColor(tip, cStone, cCarving, h, h + 1.4));

  return mergeBufferGeometries(parts);
}

/** Crumbling Ashlar Sanctuary Wall & Arched Window Embrasure (Sunken Ruins) */
export function createRuinsWallGeometry(seed = 683): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const cMoss = new THREE.Color(0x3a6248);
  const cStone = new THREE.Color(0x90a09a);

  // Left and right coursed ashlar wall piers flanking an open arched window
  const pierCols = [-2.0, -1.15, 1.15, 2.0];
  for (const px of pierCols) {
    const maxCourses = Math.abs(px) > 1.5 ? 4 + Math.floor(rng() * 3) : 6;
    for (let cy = 0; cy < maxCourses; cy++) {
      const bw = 0.84 + (rng() - 0.5) * 0.08;
      const bh = 0.56;
      const blk = new THREE.BoxGeometry(bw, bh, 0.68);
      blk.translate(
        px + (cy % 2 === 0 ? 0.06 : -0.06),
        0.28 + cy * 0.57,
        (rng() - 0.5) * 0.05,
      );
      parts.push(fillVertexColor(blk, cMoss, cStone, 0, 3.8));
    }
  }
  // Low window sill course & top lintel arch blocks
  const sill = new THREE.BoxGeometry(1.55, 0.95, 0.68);
  sill.translate(0, 0.48, 0);
  parts.push(fillVertexColor(sill, cMoss, cStone, 0, 2.5));

  for (let k = 0; k < 5; k++) {
    const a = (k / 4) * Math.PI;
    const v = new THREE.BoxGeometry(0.46, 0.36, 0.72);
    v.rotateZ(a - Math.PI * 0.5);
    v.translate(Math.cos(a) * 0.82, 3.25 + Math.sin(a) * 0.82, 0);
    parts.push(fillVertexColor(v, cMoss, cStone, 0, 4.2));
  }

  return mergeBufferGeometries(parts);
}

/** 3-Tier Circular Stepped Sanctuary Dais & Fractured Central Altar (Sunken Ruins) */
export function createRuinsAltarGeometry(seed = 691): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const cMoss = new THREE.Color(0x366246);
  const cStone = new THREE.Color(0x9cb0a8);
  const cTop = new THREE.Color(0xc2d6ce);

  const radii = [3.6, 2.75, 1.95];
  for (let i = 0; i < radii.length; i++) {
    const step = new THREE.CylinderGeometry(
      radii[i],
      radii[i] + 0.14,
      0.36,
      14,
      1,
    );
    step.translate(0, 0.18 + i * 0.36, 0);
    parts.push(fillVertexColor(step, cMoss, cStone, 0, 1.6));
  }

  const altar = new THREE.BoxGeometry(1.35, 1.25, 1.35, 3, 3, 3);
  const ap = altar.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < ap.count; i++) {
    const n = fbm2D(ap.getX(i) * 2.5 + seed, ap.getZ(i) * 2.5, 2) * 0.05;
    ap.setXYZ(i, ap.getX(i) + n, ap.getY(i) + n * 0.5, ap.getZ(i) + n);
  }
  altar.translate(0, 1.08 + 0.62, 0);
  altar.computeVertexNormals();
  parts.push(fillVertexColor(altar, cStone, cTop, 1.0, 2.4));

  return mergeBufferGeometries(parts);
}

/**
 * 18. WAVE-CUT COASTAL NOTCH SEA STACK (Tidal Sea Stacks)
 * Narrow surf-eroded sea-level undercut expanding into a stratified overhanging cliff pillar!
 */
export function createSeaStackGeometry(seed = 677): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(1.7, 3.2, 14.5, 14, 14, false);
  geo.translate(0, 6.8, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  const cWet = new THREE.Color(0x364652);
  const cSalt = new THREE.Color(0xb2c8d2);
  const cRockDark = new THREE.Color(0x647480);
  const cRockLight = new THREE.Color(0xa6b6c2);
  const cTurf = new THREE.Color(0x52825c);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Wave-cut surf notch around y = 2.0..4.5m!
    const notch = 1.0 - 0.34 * Math.exp(-Math.pow((y - 3.0) / 1.4, 2));
    const strata =
      1.0 +
      Math.sin(y * 2.1 + seed) * 0.12 +
      fbm2D(x * 0.38 + seed, y * 0.3 + z * 0.38, 3) * 0.36;
    pos.setX(i, x * notch * strata);
    pos.setZ(i, z * notch * strata);

    if (y < 2.2) {
      tmp.copy(cWet);
    } else if (y < 3.4) {
      tmp.copy(cSalt);
    } else if (y > 12.8) {
      tmp.copy(cTurf);
    } else {
      const band = 0.5 + 0.5 * Math.sin(y * 1.9 + seed * 0.7);
      tmp.copy(cRockDark).lerp(cRockLight, band * 0.85);
    }
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Wave-carved natural coastal stone sea arch (Spray-Swept Headlands) */
export function createSeaArchGeometry(seed = 689): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const cWet = new THREE.Color(0x3a4a56);
  const cRock = new THREE.Color(0x8fa2ae);
  const cLichen = new THREE.Color(0x5c8c64);

  // Two rugged sea-worn buttress piers + thick natural stone bridge span
  for (const side of [-1, 1]) {
    const pier = new THREE.CylinderGeometry(1.35, 2.25, 8.8, 10, 8);
    pier.translate(0, 4.4, 0);
    const pp = pier.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pp.count; i++) {
      const x = pp.getX(i);
      const y = pp.getY(i);
      const z = pp.getZ(i);
      const n = 1 + fbm2D(x * 0.5 + seed + side, y * 0.35, 2) * 0.32;
      pp.setXYZ(i, side * 4.4 + x * n, y, z * n);
    }
    pier.computeVertexNormals();
    parts.push(fillVertexColor(pier, cWet, cRock, 0, 8.5));
  }

  const span = new THREE.BoxGeometry(10.2, 2.4, 3.2, 10, 4, 4);
  const sp = span.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i);
    const y = sp.getY(i);
    const z = sp.getZ(i);
    const archLift = Math.cos((x / 5.2) * Math.PI * 0.45) * 1.45;
    const n = fbm2D(x * 0.45 + seed, z * 0.5, 2) * 0.38;
    sp.setXYZ(i, x, 8.2 + y + archLift + n, z + n * 0.6);
  }
  span.computeVertexNormals();
  parts.push(fillVertexColor(span, cRock, cLichen, 7.6, 11.2));
  return mergeBufferGeometries(parts);
}

/** Jagged tilted coastal headland crag & tide-pool slab outcrop (Spray-Swept Headlands) */
export function createHeadlandCragGeometry(seed = 697): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const cWet = new THREE.Color(0x384854);
  const cSalt = new THREE.Color(0xa8bec8);
  const cRock = new THREE.Color(0x889aa6);

  for (let k = 0; k < 3; k++) {
    const h = k === 0 ? 7.2 : 3.2 + rng() * 3.4;
    const r = k === 0 ? 2.6 : 1.5 + rng() * 1.1;
    const slab = new THREE.DodecahedronGeometry(r, 1);
    slab.scale(1.15, h / (r * 1.7), 0.78);
    const p = slab.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i);
      const vy = p.getY(i);
      const vz = p.getZ(i);
      const step = Math.sin(vy * 2.4 + seed + k) * 0.14;
      const n = fbm3D(vx * 0.45 + seed + k, vy * 0.4, vz * 0.45, 2) * 0.28;
      p.setXYZ(i, vx * (1 + n + step), vy, vz * (1 + n));
    }
    slab.rotateZ((k - 1) * 0.28 + (rng() - 0.5) * 0.18);
    slab.translate(
      k === 0 ? 0 : k === 1 ? -2.2 : 2.3,
      h * 0.36,
      (rng() - 0.5) * 1.8,
    );
    slab.computeVertexNormals();
    parts.push(
      fillVertexColor(slab, cWet, k === 1 ? cSalt : cRock, 0, h * 0.85),
    );
  }
  return mergeBufferGeometries(parts);
}

/**
 * 18b. RIDGED-MULTIFRACTAL ALPINE SPIRE ISLAND (Cloud-Sea Overlook)
 * Replaces raw ConeGeometry with jagged ridged-multifractal snow-capped mountain peaks!
 */
export function createAlpineSpireIslandGeometry(
  seed = 761,
): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(9.5, 21, 14, 10);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  const cRock = new THREE.Color(0x2a3848);
  const cSnow = new THREE.Color(0xdcecf8);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i); // -10.5 .. +10.5
    const z = pos.getZ(i);
    const ridge = ridged3D(x * 0.18 + seed, y * 0.14, z * 0.18 - seed, 3);
    const s = 0.72 + ridge * 0.68;
    pos.setXYZ(i, x * s, y + (ridge - 0.5) * 2.2, z * s);

    const snowLine = (y + 10.5) / 21.0 + (ridge - 0.5) * 0.25;
    tmp
      .copy(cRock)
      .lerp(cSnow, Math.max(0, Math.min(1, (snowLine - 0.42) * 2.4)));
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * 18c. SCULPTED CLOAKED WATCHER SILHOUETTE (The Watchers' Grove)
 * Replaces raw Cylinder+Sphere with a tall, organic draped Lathe cloak with fBM mantle folds!
 */
export function createWatcherCloakGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.55, 0.0),
    new THREE.Vector2(0.46, 1.4),
    new THREE.Vector2(0.38, 2.9),
    new THREE.Vector2(0.44, 3.85), // cloaked shoulders
    new THREE.Vector2(0.26, 4.35), // hood neck
    new THREE.Vector2(0.32, 4.72), // hood brow
    new THREE.Vector2(0.18, 5.02),
    new THREE.Vector2(0.02, 5.15),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const fold = 1.0 + Math.sin(Math.atan2(z, x) * 5 + y * 0.6) * 0.09;
    pos.setXYZ(i, x * fold, y, z * fold);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Helper: paint a BufferGeometry with a vertical or uniform vertex color gradient */
function paintFlowerPart(
  geo: THREE.BufferGeometry,
  colBottom: THREE.Color,
  colTop?: THREE.Color,
): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  let yMin = Infinity;
  let yMax = -Infinity;
  if (colTop) {
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y < yMin) yMin = y;
      if (y > yMax) yMax = y;
    }
  }
  const span = Math.max(0.001, yMax - yMin);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    if (colTop) {
      const t = THREE.MathUtils.clamp((pos.getY(i) - yMin) / span, 0, 1);
      tmp.copy(colBottom).lerp(colTop, t);
    } else {
      tmp.copy(colBottom);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/** Build an Euler-Bernoulli curved stem x(t) = delta * t^1.8 */
function buildCurvedStem(
  height: number,
  leanX: number,
  leanZ: number,
  rBase: number,
  rTip: number,
  colBase: THREE.Color,
  colTip: THREE.Color,
): { geo: THREE.BufferGeometry; tip: THREE.Vector3; dir: THREE.Vector3 } {
  const pts: THREE.Vector3[] = [];
  const segs = 5;
  for (let s = 0; s <= segs; s++) {
    const t = s / segs;
    const bend = Math.pow(t, 1.8);
    pts.push(new THREE.Vector3(leanX * bend, height * t, leanZ * bend));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const tube = new THREE.TubeGeometry(curve, 6, (rBase + rTip) * 0.5, 4, false);
  const pos = tube.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp(y / Math.max(0.01, height), 0, 1);
    const center = curve.getPoint(t);
    const taper = THREE.MathUtils.lerp(rBase, rTip, t) / ((rBase + rTip) * 0.5);
    pos.setXYZ(
      i,
      center.x + (pos.getX(i) - center.x) * taper,
      y,
      center.z + (pos.getZ(i) - center.z) * taper,
    );
  }
  tube.computeVertexNormals();
  paintFlowerPart(tube, colBase, colTip);
  const tip = pts[pts.length - 1];
  const dir = tip
    .clone()
    .sub(pts[pts.length - 2])
    .normalize();
  return { geo: tube, tip, dir };
}

/** Build a cupped quadratic-Bezier botanical petal ribbon with transverse cupping z = k*v^2 */
function buildCuppedPetal(
  length: number,
  width: number,
  arch: number,
  cup: number,
  colThroat: THREE.Color,
  colTip: THREE.Color,
): THREE.BufferGeometry {
  const uSegs = 4;
  const vSegs = 2;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const tmp = new THREE.Color();

  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    // Smooth lanceolate width envelope: sin(pi * u^0.75)
    const halfW = width * 0.5 * Math.sin(Math.PI * Math.pow(u, 0.72));
    const x = u * length;
    const yArch = Math.sin(u * Math.PI) * arch - u * u * arch * 0.35;
    tmp.copy(colThroat).lerp(colTip, Math.pow(u, 0.8));

    for (let iv = 0; iv <= vSegs; iv++) {
      const v = (iv / vSegs) * 2 - 1; // -1..1 across petal width
      const z = v * halfW;
      const yCup = cup * v * v * Math.sin(u * Math.PI);
      positions.push(x, yArch + yCup, z);
      colors.push(tmp.r, tmp.g, tmp.b);
    }
  }
  const stride = vSegs + 1;
  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const a = iu * stride + iv;
      const b = (iu + 1) * stride + iv;
      const c = (iu + 1) * stride + (iv + 1);
      const d = iu * stride + (iv + 1);
      indices.push(a, b, d, b, c, d);
      // Back face so petals read cleanly from every camera angle
      indices.push(a, d, b, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // 137.507764°

/**
 * 19A. VOGEL-SPIRAL PHYLLOTAXIS MEADOW ASTER / MOON-DAISY
 * Golden-angle pollen disc (r_n = c*sqrt(n), theta_n = n*137.508°), cupped Bezier ray petals,
 * and Euler-Bernoulli cantilever curved stems with lanceolate basal leaves.
 */
export function createWildflowerTuftGeometry(seed = 709): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const cStemBase = new THREE.Color(0x244c30);
  const cStemTip = new THREE.Color(0x467e4a);
  const cLeafTip = new THREE.Color(0x528e54);
  const cPollenCore = new THREE.Color(0xdc9a28);
  const cPollenTip = new THREE.Color(0xffe67a);
  const cPetalThroat = new THREE.Color(0xd8e0cc);
  const cPetalTip = new THREE.Color(0xfafcf8);
  const up = new THREE.Vector3(0, 1, 0);

  for (let s = 0; s < 3; s++) {
    const az = (s / 3) * Math.PI * 2 + rng() * 0.65;
    const baseR = 0.08 + rng() * 0.14;
    const bx = Math.cos(az) * baseR;
    const bz = Math.sin(az) * baseR;
    const h = 0.56 + rng() * 0.34;
    const lean = 0.14 + rng() * 0.14;
    const {
      geo: stemGeo,
      tip,
      dir,
    } = buildCurvedStem(
      h,
      Math.cos(az) * lean,
      Math.sin(az) * lean,
      0.018,
      0.01,
      cStemBase,
      cStemTip,
    );
    stemGeo.translate(bx, 0, bz);
    parts.push(stemGeo);

    // Paired lanceolate basal leaves
    for (let lf = 0; lf < 2; lf++) {
      const leaf = buildCuppedPetal(
        0.24 + rng() * 0.09,
        0.065,
        0.045,
        0.015,
        cStemBase,
        cLeafTip,
      );
      leaf.rotateZ(0.45 + rng() * 0.25);
      leaf.rotateY(az + (lf === 0 ? 1.1 : -1.1));
      leaf.translate(bx, 0.06 + lf * 0.05, bz);
      parts.push(leaf);
    }

    // Orient flower head gently toward stem tip tangent
    const headQuat = new THREE.Quaternion().setFromUnitVectors(up, dir);
    const headMat = new THREE.Matrix4().compose(
      new THREE.Vector3(bx + tip.x, tip.y, bz + tip.z),
      headQuat,
      new THREE.Vector3(1, 1, 1),
    );

    // Vogel's spiral phyllotaxis golden pollen disc (11 florets)
    const discBase = paintFlowerPart(
      new THREE.CylinderGeometry(0.062, 0.042, 0.026, 7),
      cPollenCore,
      cPollenTip,
    );
    discBase.applyMatrix4(headMat);
    parts.push(discBase);

    for (let n = 1; n <= 11; n++) {
      const rn = 0.017 * Math.sqrt(n);
      const th = n * GOLDEN_ANGLE;
      const floret = paintFlowerPart(
        new THREE.OctahedronGeometry(0.014, 0),
        cPollenCore,
        cPollenTip,
      );
      const domeY = 0.014 + (1 - n / 12) * 0.016;
      floret.translate(Math.cos(th) * rn, domeY, Math.sin(th) * rn);
      floret.applyMatrix4(headMat);
      parts.push(floret);
    }

    // 10 cupped Bezier ray petals radiating around the pollen disc
    const petalCount = 10;
    const petalLen = 0.17 + rng() * 0.05;
    for (let p = 0; p < petalCount; p++) {
      const pa = (p / petalCount) * Math.PI * 2 + rng() * 0.08;
      const petal = buildCuppedPetal(
        petalLen,
        0.052,
        0.028,
        0.014,
        cPetalThroat,
        cPetalTip,
      );
      petal.rotateZ(0.14 + (p % 2) * 0.08);
      petal.rotateY(pa);
      petal.translate(Math.cos(pa) * 0.045, 0.008, -Math.sin(pa) * 0.045);
      petal.applyMatrix4(headMat);
      parts.push(petal);
    }
  }
  return mergeBufferGeometries(parts);
}

/**
 * 19B. FIBONACCI-WHORLED LAVENDER & HEATHER SPIKES
 * Golden-angle raceme florets (theta_k = k*137.508°) with exponential bud taper s(y) = s0*e^(-alpha*y)
 * and silvery-sage radiating basal leaves.
 */
export function createLavenderSpikeGeometry(seed = 713): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const cSageBase = new THREE.Color(0x365242);
  const cSageTip = new THREE.Color(0x628c70);
  const cCalyx = new THREE.Color(0x5c3c8e);
  const cFloret = new THREE.Color(0xb88cff);
  const cBudTip = new THREE.Color(0xe4ccff);

  // Silvery-sage basal leaf rosette
  for (let lf = 0; lf < 6; lf++) {
    const la = (lf / 6) * Math.PI * 2 + rng() * 0.3;
    const leaf = buildCuppedPetal(
      0.26 + rng() * 0.08,
      0.04,
      0.055,
      0.01,
      cSageBase,
      cSageTip,
    );
    leaf.rotateZ(0.62 + rng() * 0.25);
    leaf.rotateY(la);
    leaf.translate(0, 0.03, 0);
    parts.push(leaf);
  }

  for (let s = 0; s < 4; s++) {
    const az = (s / 4) * Math.PI * 2 + rng() * 0.5;
    const r0 = 0.04 + rng() * 0.08;
    const bx = Math.cos(az) * r0;
    const bz = Math.sin(az) * r0;
    const h = 0.68 + rng() * 0.34;
    const lean = 0.09 + rng() * 0.1;
    const { geo: stalkGeo } = buildCurvedStem(
      h,
      Math.cos(az) * lean,
      Math.sin(az) * lean,
      0.014,
      0.007,
      cSageBase,
      cSageTip,
    );
    stalkGeo.translate(bx, 0, bz);
    parts.push(stalkGeo);

    // 11 Fibonacci-whorled verticillaster florets with exponential apex taper s(y) = s0 * exp(-alpha*u)
    const florets = 11;
    for (let k = 0; k < florets; k++) {
      const u = k / (florets - 1); // 0 = bottom of spike, 1 = bud tip
      const tStem = 0.44 + u * 0.56;
      const bend = Math.pow(tStem, 1.8);
      const sx = bx + Math.cos(az) * lean * bend;
      const sy = h * tStem;
      const sz = bz + Math.sin(az) * lean * bend;
      const theta = k * GOLDEN_ANGLE + s * 1.1;
      const taperScale = Math.exp(-0.95 * u);
      const budR = 0.042 * taperScale;
      const budH = 0.088 * taperScale;
      const bud = paintFlowerPart(
        new THREE.ConeGeometry(budR, budH, 5),
        cCalyx,
        u > 0.65 ? cBudTip : cFloret,
      );
      bud.rotateZ(0.45 * (1 - u * 0.5));
      bud.rotateY(theta);
      bud.translate(
        sx + Math.cos(theta) * budR * 0.75,
        sy,
        sz + Math.sin(theta) * budR * 0.75,
      );
      parts.push(bud);
    }
  }
  return mergeBufferGeometries(parts);
}

/**
 * 19C. GIELIS SUPERFORMULA CUPPED MOON-LILY / CAMPANULA
 * Polar superformula corolla r(theta) = (|cos(m*theta/4)|^n2 + |sin(m*theta/4)|^n3)^(-1/n1)
 * extruded along a recurved trumpet profile with luminous golden anthers inside the throat.
 */
export function createSuperformulaLilyGeometry(
  seed = 719,
): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const cStemBase = new THREE.Color(0x224a32);
  const cStemTip = new THREE.Color(0x40784e);
  const cThroat = new THREE.Color(0x88b094);
  const cCorollaMid = new THREE.Color(0xe6dfd6);
  const cCorollaRim = new THREE.Color(0xfff6f2);
  const cAnther = new THREE.Color(0xffd65c);
  const up = new THREE.Vector3(0, 1, 0);

  const superRadius = (
    theta: number,
    m: number,
    n1: number,
    n2: number,
    n3: number,
  ) => {
    const t1 = Math.pow(Math.abs(Math.cos(m * theta * 0.25)), n2);
    const t2 = Math.pow(Math.abs(Math.sin(m * theta * 0.25)), n3);
    const denom = Math.pow(Math.max(0.0001, t1 + t2), 1 / n1);
    return 1 / denom;
  };

  for (let s = 0; s < 2; s++) {
    const az = s * Math.PI + rng() * 0.9;
    const h = 0.62 + rng() * 0.26;
    const lean = 0.16 + rng() * 0.12;
    const {
      geo: stemGeo,
      tip,
      dir,
    } = buildCurvedStem(
      h,
      Math.cos(az) * lean,
      Math.sin(az) * lean,
      0.02,
      0.012,
      cStemBase,
      cStemTip,
    );
    parts.push(stemGeo);

    // Broad arching woodland leaves
    for (let lf = 0; lf < 2; lf++) {
      const leaf = buildCuppedPetal(
        0.3 + rng() * 0.08,
        0.1,
        0.07,
        0.022,
        cStemBase,
        cStemTip,
      );
      leaf.rotateZ(0.42 + lf * 0.2);
      leaf.rotateY(az + (lf === 0 ? 1.3 : -1.3));
      leaf.translate(0, 0.08 + lf * 0.1, 0);
      parts.push(leaf);
    }

    // Extrude Gielis superformula trumpet corolla (m=6 petals)
    const uSegs = 6;
    const thSegs = 18;
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const tmp = new THREE.Color();

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs; // 0 = calyx base, 1 = recurved petal tips
      // Trumpet flare profile with rolled-back lip
      const flare = 0.022 + 0.185 * Math.pow(u, 1.35);
      const yRing = u * 0.24 - Math.max(0, u - 0.72) * 0.07;
      const lobeDepth = Math.pow(u, 1.15);
      if (u < 0.45) {
        tmp.copy(cThroat).lerp(cCorollaMid, u / 0.45);
      } else {
        tmp.copy(cCorollaMid).lerp(cCorollaRim, (u - 0.45) / 0.55);
      }

      for (let it = 0; it <= thSegs; it++) {
        const theta = (it / thSegs) * Math.PI * 2;
        const sf = superRadius(theta, 6, 1.5, 1.35, 1.35);
        const r =
          flare * THREE.MathUtils.lerp(1.0, 0.65 + sf * 0.55, lobeDepth);
        positions.push(Math.cos(theta) * r, yRing, Math.sin(theta) * r);
        colors.push(tmp.r, tmp.g, tmp.b);
      }
    }

    const stride = thSegs + 1;
    for (let iu = 0; iu < uSegs; iu++) {
      for (let it = 0; it < thSegs; it++) {
        const a = iu * stride + it;
        const b = (iu + 1) * stride + it;
        const c = (iu + 1) * stride + (it + 1);
        const d = iu * stride + (it + 1);
        indices.push(a, b, d, b, c, d);
        indices.push(a, d, b, b, d, c);
      }
    }
    const corolla = new THREE.BufferGeometry();
    corolla.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions, 3),
    );
    corolla.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    corolla.setIndex(indices);
    corolla.computeVertexNormals();

    // Tilt bellflower slightly outward to catch moonlight
    const headDir = dir
      .clone()
      .lerp(
        new THREE.Vector3(Math.cos(az), 0.75, Math.sin(az)).normalize(),
        0.35,
      )
      .normalize();
    const headQuat = new THREE.Quaternion().setFromUnitVectors(up, headDir);
    const headMat = new THREE.Matrix4().compose(
      tip,
      headQuat,
      new THREE.Vector3(1, 1, 1),
    );
    corolla.applyMatrix4(headMat);
    parts.push(corolla);

    // 4 delicate golden anther tips inside the throat
    for (let an = 0; an < 4; an++) {
      const aa = (an / 4) * Math.PI * 2 + 0.4;
      const anther = paintFlowerPart(
        new THREE.OctahedronGeometry(0.018, 0),
        cAnther,
      );
      anther.translate(Math.cos(aa) * 0.036, 0.14, Math.sin(aa) * 0.036);
      anther.applyMatrix4(headMat);
      parts.push(anther);
    }
  }
  return mergeBufferGeometries(parts);
}

/**
 * 19D. MULTI-TIER FIBONACCI WATER-LILY / LOTUS
 * 3-tier nested Fibonacci petal whorls (beta = 24° -> 50° -> 74°) surrounding a golden stamen crown
 * resting on a notched floating pad.
 */
export function createLotusBloomGeometry(seed = 723): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const cPadDark = new THREE.Color(0x204e32);
  const cPadLight = new THREE.Color(0x3a764c);
  const cSepal = new THREE.Color(0xc2d6c4);
  const cOuterPetal = new THREE.Color(0xeec4d4);
  const cInnerPetal = new THREE.Color(0xfff4f8);
  const cStamen = new THREE.Color(0xffcc48);

  // Notched floating lily pad (320° disc leaving a V-cleft)
  const pad = paintFlowerPart(
    new THREE.CylinderGeometry(
      0.46,
      0.44,
      0.022,
      14,
      1,
      false,
      0,
      Math.PI * 1.82,
    ),
    cPadDark,
    cPadLight,
  );
  pad.translate(0, 0.015, 0);
  parts.push(pad);

  // 3-tier Fibonacci petal whorls
  const tiers: {
    count: number;
    len: number;
    w: number;
    tilt: number;
    cA: THREE.Color;
    cB: THREE.Color;
    y: number;
  }[] = [
    {
      count: 7,
      len: 0.23,
      w: 0.11,
      tilt: 0.42,
      cA: cSepal,
      cB: cOuterPetal,
      y: 0.035,
    },
    {
      count: 7,
      len: 0.2,
      w: 0.1,
      tilt: 0.86,
      cA: cOuterPetal,
      cB: cInnerPetal,
      y: 0.048,
    },
    {
      count: 5,
      len: 0.15,
      w: 0.08,
      tilt: 1.24,
      cA: cInnerPetal,
      cB: cInnerPetal,
      y: 0.06,
    },
  ];

  tiers.forEach((tier, tIdx) => {
    for (let p = 0; p < tier.count; p++) {
      const a =
        (p / tier.count) * Math.PI * 2 + tIdx * GOLDEN_ANGLE + rng() * 0.06;
      const petal = buildCuppedPetal(
        tier.len,
        tier.w,
        0.045,
        0.028,
        tier.cA,
        tier.cB,
      );
      petal.rotateZ(tier.tilt);
      petal.rotateY(a);
      petal.translate(Math.cos(a) * 0.045, tier.y, -Math.sin(a) * 0.045);
      parts.push(petal);
    }
  });

  // Golden stamen crown
  const crown = paintFlowerPart(
    new THREE.SphereGeometry(0.052, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.65),
    cStamen,
  );
  crown.translate(0, 0.06, 0);
  parts.push(crown);

  return mergeBufferGeometries(parts);
}

/** 20. DESERT AGAVE / YUCCA ROSETTE (Red-Rock Canyon & Starlit Dunes) */
export function createDesertAgaveGeometry(seed = 727): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rng() * 0.2;
    const blade = new THREE.ConeGeometry(0.14, 1.15 + rng() * 0.4, 4);
    blade.scale(1.0, 1.0, 0.3);
    blade.rotateZ(0.55 + (i % 3) * 0.25);
    blade.rotateY(a);
    blade.translate(Math.cos(a) * 0.25, 0.42, Math.sin(a) * 0.25);
    parts.push(blade);
  }
  return mergeBufferGeometries(parts);
}

/** 21. L-SYSTEM BRANCHING STAGHORN CORAL (Bioluminescent Coral Lagoon) */
export function createStaghornCoralGeometry(seed = 743): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const cBase = new THREE.Color(0xc84870);
  const cTip = new THREE.Color(0xffd2e4);
  const grow = (
    base: THREE.Vector3,
    dir: THREE.Vector3,
    len: number,
    rad: number,
    depth: number,
  ) => {
    const mid = base
      .clone()
      .addScaledVector(dir, len * 0.52)
      .add(new THREE.Vector3((rng() - 0.5) * 0.14, 0.06, (rng() - 0.5) * 0.14));
    const tip = base.clone().addScaledVector(dir, len);
    const seg1 = createLimbSegment(base, mid, rad, rad * 0.82, 5);
    const seg2 = createLimbSegment(mid, tip, rad * 0.82, rad * 0.62, 5);
    parts.push(fillVertexColor(seg1, cBase, cTip, 0, 2.3));
    parts.push(fillVertexColor(seg2, cBase, cTip, 0, 2.3));
    if (depth <= 0) return;
    const kids = depth >= 2 ? 3 : 2;
    for (let k = 0; k < kids; k++) {
      const a = (k / kids) * Math.PI * 2 + rng() * 0.9;
      const nd = dir
        .clone()
        .add(
          new THREE.Vector3(
            Math.cos(a) * 0.68,
            0.42 + rng() * 0.25,
            Math.sin(a) * 0.68,
          ),
        )
        .normalize();
      grow(tip, nd, len * 0.72, rad * 0.7, depth - 1);
    }
  };
  grow(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), 0.78, 0.11, 2);
  return mergeBufferGeometries(parts);
}

/** Turing-Grooved Brain Coral Dome: r(theta, phi) = r0 + A*sin(k*fbm(p)) */
export function createBrainCoralGeometry(seed = 751): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(
    0.95,
    16,
    12,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.58,
  );
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  const cValley = new THREE.Color(0x16444e);
  const cCrest = new THREE.Color(0x5ef0d8);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const warp = fbm3D(x * 2.2 + seed, y * 2.2, z * 2.2, 3);
    const groove = Math.sin(x * 5.5 + z * 5.5 + warp * 7.2);
    const disp = 1.0 + groove * 0.11;
    pos.setXYZ(i, x * disp * 1.12, y * disp * 0.86, z * disp * 1.12);
    tmp.copy(cValley).lerp(cCrest, 0.5 + 0.5 * groove);
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Tiered Table / Plate Acropora Coral (3 overlapping scalloped horizontal shelves) */
export function createTableCoralGeometry(seed = 757): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const cUnder = new THREE.Color(0x7c3e66);
  const cRim = new THREE.Color(0xffb480);

  const ped = new THREE.CylinderGeometry(0.22, 0.34, 0.95, 7, 2);
  ped.translate(0, 0.45, 0);
  parts.push(fillVertexColor(ped, cUnder, cRim, 0, 1.4));

  const tiers = [
    { y: 0.52, r: 0.95, ox: -0.25, oz: 0.18 },
    { y: 0.88, r: 1.32, ox: 0.12, oz: -0.1 },
    { y: 1.18, r: 0.78, ox: 0.28, oz: 0.22 },
  ];
  for (let t = 0; t < tiers.length; t++) {
    const tr = tiers[t];
    const plate = new THREE.CylinderGeometry(tr.r, tr.r * 0.42, 0.14, 14, 2);
    const pp = plate.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pp.count * 3);
    const tmp = new THREE.Color();
    for (let i = 0; i < pp.count; i++) {
      const vx = pp.getX(i);
      const vy = pp.getY(i);
      const vz = pp.getZ(i);
      const ang = Math.atan2(vz, vx);
      const rad = Math.hypot(vx, vz);
      const scallop = 1.0 + 0.12 * Math.sin(ang * 7 + t * 2.1 + seed);
      const rippleY = Math.sin(ang * 5 + t) * 0.05 * (rad / tr.r);
      pp.setXYZ(
        i,
        tr.ox + vx * scallop,
        tr.y + vy + rippleY,
        tr.oz + vz * scallop,
      );
      tmp.copy(cUnder).lerp(cRim, Math.min(1, rad / tr.r));
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    plate.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    plate.computeVertexNormals();
    parts.push(plate);
  }
  if (rng() < 0) parts.length = 0;
  return mergeBufferGeometries(parts);
}

/** Organ-Pipe / Tube Sponge Coral Cluster (6 curved fluted vertical chimney tubes) */
export function createTubeCoralGeometry(seed = 769): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const cBase = new THREE.Color(0x5a2878);
  const cRim = new THREE.Color(0xe688ff);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rng() * 0.4;
    const dist = i === 0 ? 0 : 0.28 + rng() * 0.28;
    const h = 0.85 + rng() * 1.15;
    const rad = 0.12 + rng() * 0.07;
    const tube = new THREE.CylinderGeometry(
      rad * 1.18,
      rad * 0.85,
      h,
      8,
      5,
      true,
    );
    tube.translate(0, h * 0.5, 0);
    const tp = tube.attributes.position as THREE.BufferAttribute;
    const leanX = Math.cos(a) * (0.14 + rng() * 0.18);
    const leanZ = Math.sin(a) * (0.14 + rng() * 0.18);
    for (let v = 0; v < tp.count; v++) {
      const vx = tp.getX(v);
      const vy = tp.getY(v);
      const vz = tp.getZ(v);
      const frac = Math.max(0, vy / h);
      const rib = 1.0 + 0.12 * Math.sin(vy * 12 + i);
      tp.setXYZ(
        v,
        Math.cos(a) * dist + vx * rib + leanX * frac * frac,
        vy,
        Math.sin(a) * dist + vz * rib + leanZ * frac * frac,
      );
    }
    tube.computeVertexNormals();
    parts.push(fillVertexColor(tube, cBase, cRim, 0, h));
  }
  return mergeBufferGeometries(parts);
}

/** Current-Swaying Gorgonian Sea Fan (delicate planar dendritic lattice) */
export function createSeaFanCoralGeometry(seed = 773): THREE.BufferGeometry {
  const rng = createRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const cStem = new THREE.Color(0x9a2e64);
  const cEdge = new THREE.Color(0xff92c8);

  const grow = (
    x: number,
    y: number,
    angle: number,
    len: number,
    rad: number,
    depth: number,
  ) => {
    const nx = x + Math.sin(angle) * len;
    const ny = y + Math.cos(angle) * len;
    const seg = createLimbSegment(
      new THREE.Vector3(x, y, 0),
      new THREE.Vector3(nx, ny, (rng() - 0.5) * 0.06),
      rad,
      rad * 0.72,
      3,
    );
    parts.push(fillVertexColor(seg, cStem, cEdge, 0, 2.2));
    if (depth <= 0) return;
    const spread = 0.42 + rng() * 0.22;
    grow(nx, ny, angle - spread, len * 0.74, rad * 0.72, depth - 1);
    grow(nx, ny, angle + spread, len * 0.74, rad * 0.72, depth - 1);
  };
  grow(0, 0, 0, 0.65, 0.055, 3);
  return mergeBufferGeometries(parts);
}

/**
 * 22. RECURSIVE LICHTENBERG / DLA MYCELIUM & FROST VEIN NETWORK
 * Golden-angle branching filaments (r_n = r_0 * 0.68^n) with vertex radial distance attribute
 * for traveling bioluminescent pulse waves along forest floors & cavern walls.
 */
export function createLichtenbergVeinGeometry(
  seed = 907,
  radius = 4.2,
): THREE.BufferGeometry {
  const rng = createRng(seed);
  const positions: number[] = [];
  const dists: number[] = [];

  const grow = (
    x: number,
    z: number,
    angle: number,
    len: number,
    distFromRoot: number,
    depth: number,
  ) => {
    const nx = x + Math.cos(angle) * len;
    const nz = z + Math.sin(angle) * len;
    const y0 = 0.04 + Math.sin(distFromRoot * 1.4) * 0.03;
    const y1 = 0.04 + Math.sin((distFromRoot + len) * 1.4) * 0.03;

    positions.push(x, y0, z, nx, y1, nz);
    dists.push(distFromRoot, distFromRoot + len);

    if (depth <= 0) return;
    const branches = depth >= 3 ? 2 : rng() < 0.78 ? 2 : 1;
    const goldenSpread = 0.52 + rng() * 0.28;
    for (let b = 0; b < branches; b++) {
      const sign = b === 0 ? -1 : 1;
      const nextAngle = angle + sign * goldenSpread * (0.65 + rng() * 0.5);
      grow(nx, nz, nextAngle, len * 0.68, distFromRoot + len, depth - 1);
    }
  };

  // 5 radial primary roots emanating from a mycelium/frost node
  for (let r = 0; r < 5; r++) {
    const baseAngle = (r / 5) * Math.PI * 2 + (rng() - 0.5) * 0.35;
    grow(0, 0, baseAngle, radius * 0.34, 0, 4);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aDist', new THREE.Float32BufferAttribute(dists, 1));
  return geo;
}

// --- DEDICATED SILVER BIRCH & 10 BIOME-NATIVE BOTANICAL TREE SPECIES ---

/**
 * Dedicated Silver Birch (Betula pendula):
 * Slender bowing white papery trunk (with twin-stem fork) + dark charcoal horizontal lenticels
 * & fissured dark basal bark + ascending fine twigs + airy diamond-leaf sprays.
 */
export function createSilverBirchTree(seed = 211): FractalTreeGeometries {
  const rng = createRng(seed);
  const woodParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const cBarkWhite = new THREE.Color(0xe6e4dc);
  const cLenticel = new THREE.Color(0x282624);
  const cTwig = new THREE.Color(0x3a322c);

  const buildStem = (
    ox: number,
    oz: number,
    height: number,
    baseR: number,
    leanX: number,
    leanZ: number,
    stemSeed: number,
  ) => {
    const trunk = new THREE.CylinderGeometry(
      baseR * 0.24,
      baseR,
      height,
      7,
      18,
    );
    trunk.translate(0, height * 0.5, 0);
    const pos = trunk.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const t = Math.max(0, y / height);
      const bow = Math.pow(t, 1.75);
      pos.setXYZ(i, ox + x + leanX * bow, y, oz + z + leanZ * bow);

      // Dark fissured basal bark + crisp horizontal lenticel bands
      const band =
        Math.sin(y * 15.5 + stemSeed * 3.1) * Math.cos(y * 6.2 + x * 4);
      const isDarkBase = y < 0.72;
      const isLenticel = band > 0.66;
      tmp.copy(isDarkBase || isLenticel ? cLenticel : cBarkWhite);
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    trunk.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    trunk.computeVertexNormals();
    woodParts.push(trunk);

    // Ascending fine twigs & airy diamond-leaf sprays
    const limbCount = 8;
    for (let l = 0; l < limbCount; l++) {
      const t = 0.36 + (l / limbCount) * 0.58;
      const ly = height * t;
      const bow = Math.pow(t, 1.75);
      const az = l * 2.39996 + stemSeed;
      const reach = 2.1 - t * 0.9 + rng() * 0.65;
      const start = new THREE.Vector3(ox + leanX * bow, ly, oz + leanZ * bow);
      const mid = start
        .clone()
        .add(
          new THREE.Vector3(
            Math.cos(az) * reach * 0.55,
            reach * 0.42,
            Math.sin(az) * reach * 0.55,
          ),
        );
      const tip = start
        .clone()
        .add(
          new THREE.Vector3(
            Math.cos(az) * reach,
            reach * 0.25,
            Math.sin(az) * reach,
          ),
        );
      woodParts.push(
        fillVertexColor(createLimbSegment(start, mid, 0.055, 0.028, 4), cTwig),
      );
      woodParts.push(
        fillVertexColor(createLimbSegment(mid, tip, 0.028, 0.012, 3), cTwig),
      );
      foliageParts.push(
        createLeafSprayFan(tip, 1.15, 0.55, 1.15, stemSeed + l * 19, 4, 0.26),
      );
    }
    const apex = new THREE.Vector3(ox + leanX, height + 0.15, oz + leanZ);
    foliageParts.push(
      createLeafSprayFan(apex, 1.1, 0.72, 1.1, stemSeed + 101, 4, 0.2),
    );
  };

  buildStem(
    0,
    0,
    10.2 + rng() * 1.8,
    0.2,
    (rng() - 0.5) * 1.4,
    (rng() - 0.5) * 1.4,
    seed,
  );
  // Characteristic twin birch stem rising beside the primary trunk
  buildStem(
    0.26,
    -0.18,
    7.8 + rng() * 1.6,
    0.14,
    0.9 + rng() * 0.7,
    -0.7 - rng() * 0.6,
    seed + 37,
  );

  return {
    wood: mergeBufferGeometries(woodParts),
    foliage: mergeBufferGeometries(foliageParts),
  };
}

/**
 * 1. Leaning Coastal Palm (Coastal Cove & Coral Lagoon):
 * Ringed fibrous trunk curving gracefully (Euler-Bernoulli bow) + 11 arching pinnate fronds.
 */
export function createCoastalPalmTree(seed = 811): FractalTreeGeometries {
  const rng = createRng(seed);
  const woodParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const totalH = 8.4 + rng() * 2.4;
  const leanDir = rng() * Math.PI * 2;
  const leanAmp = 1.8 + rng() * 1.5;

  const trunk = new THREE.CylinderGeometry(0.16, 0.34, totalH, 8, 18);
  trunk.translate(0, totalH * 0.5, 0);
  const pos = trunk.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = Math.max(0, y / totalH);
    const bow = leanAmp * Math.pow(t, 1.75);
    // Ringed palm leaf-scar ridges every ~0.38m
    const ring = 1.0 + 0.08 * Math.sin(y * 16.5);
    pos.setXYZ(
      i,
      x * ring + Math.cos(leanDir) * bow,
      y,
      z * ring + Math.sin(leanDir) * bow,
    );
  }
  trunk.computeVertexNormals();
  woodParts.push(trunk);

  const crown = new THREE.Vector3(
    Math.cos(leanDir) * leanAmp,
    totalH - 0.12,
    Math.sin(leanDir) * leanAmp,
  );
  // 3 small coconuts tucked beneath the crownshaft
  for (let c = 0; c < 3; c++) {
    const ca = (c / 3) * Math.PI * 2 + rng();
    const nut = new THREE.IcosahedronGeometry(0.14, 0);
    nut.translate(
      crown.x + Math.cos(ca) * 0.22,
      crown.y - 0.22,
      crown.z + Math.sin(ca) * 0.22,
    );
    woodParts.push(nut);
  }

  // 11 arching pinnate palm fronds (serrated tapered ribbons curving upward then cascading out)
  const cInner = new THREE.Color(0x2e7648);
  const cTip = new THREE.Color(0x74c47a);
  const frondCount = 11;
  for (let f = 0; f < frondCount; f++) {
    const a = (f / frondCount) * Math.PI * 2 + (rng() - 0.5) * 0.24;
    const isUpper = f % 2 === 0;
    const reach = (isUpper ? 2.6 : 3.2) + rng() * 0.65;
    const lift = isUpper ? 1.55 : 0.72;
    const drop = isUpper ? 0.1 : -1.05;
    const curve = new THREE.CatmullRomCurve3([
      crown,
      crown
        .clone()
        .add(
          new THREE.Vector3(
            Math.cos(a) * reach * 0.45,
            lift,
            Math.sin(a) * reach * 0.45,
          ),
        ),
      crown
        .clone()
        .add(new THREE.Vector3(Math.cos(a) * reach, drop, Math.sin(a) * reach)),
    ]);
    foliageParts.push(
      createTaperedRibbon(curve, 7, 0.72, 0.06, 0.35, 0.34, cInner, cTip),
    );
  }

  return {
    wood: mergeBufferGeometries(woodParts),
    foliage: mergeBufferGeometries(foliageParts),
  };
}

/**
 * 2. Wind-Sculpted Cliff Cypress (Sea Stacks, Coastal Cove & Rolling Downs):
 * Krummholz / Monterey flag-form trunk swept leeward by ocean gales + flat wind-sheared foliage pads.
 */
export function createWindSweptCypressTree(seed = 823): FractalTreeGeometries {
  const rng = createRng(seed);
  const woodParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const windDir = rng() * Math.PI * 2;
  const wx = Math.cos(windDir);
  const wz = Math.sin(windDir);

  // Twisted leaning trunk bent permanently leeward
  const p0 = new THREE.Vector3(0, -0.2, 0);
  const p1 = new THREE.Vector3(wx * 0.85, 2.1, wz * 0.85);
  const p2 = new THREE.Vector3(wx * 2.35, 3.8, wz * 2.35);
  const p3 = new THREE.Vector3(wx * 3.6, 4.7, wz * 3.6);
  woodParts.push(createLimbSegment(p0, p1, 0.38, 0.28, 6));
  woodParts.push(createLimbSegment(p1, p2, 0.28, 0.19, 5));
  woodParts.push(createLimbSegment(p2, p3, 0.19, 0.1, 4));

  // Windward exposed anchoring roots
  for (let r = 0; r < 4; r++) {
    const ra = windDir + Math.PI + (r - 1.5) * 0.55;
    woodParts.push(
      createLimbSegment(
        new THREE.Vector3(Math.cos(ra) * 0.22, 0.65, Math.sin(ra) * 0.22),
        new THREE.Vector3(Math.cos(ra) * 1.55, -0.25, Math.sin(ra) * 1.55),
        0.18,
        0.05,
        4,
      ),
    );
  }

  // Flag-formed leeward boughs & flat wind-sheared foliage pads
  const boughs = 6;
  for (let b = 0; b < boughs; b++) {
    const anchor = b < 2 ? p1 : b < 4 ? p2 : p3;
    const spread = (b % 2 === 0 ? 1 : -1) * (0.28 + rng() * 0.4);
    const ba = windDir + spread;
    const len = 1.6 + rng() * 1.3;
    const tip = anchor
      .clone()
      .add(
        new THREE.Vector3(
          Math.cos(ba) * len,
          0.25 + rng() * 0.35,
          Math.sin(ba) * len,
        ),
      );
    woodParts.push(createLimbSegment(anchor, tip, 0.12, 0.04, 4));
    foliageParts.push(
      createLeafSprayFan(tip, 1.5, 0.32, 1.5, seed + b * 23, 4, 0.06),
    );
  }
  foliageParts.push(
    createLeafSprayFan(p3, 1.65, 0.36, 1.65, seed + 177, 5, 0.05),
  );

  return {
    wood: mergeBufferGeometries(woodParts),
    foliage: mergeBufferGeometries(foliageParts),
  };
}

/**
 * 3. Jungle Buttress Banyan / Strangler Fig (Jungle River & Waterfall Gorge):
 * Towering emergent trunk with dramatic tall plank buttress fins, hanging aerial prop roots,
 * and broad layered tropical leaf-fan crowns.
 */
export function createJungleButtressTree(seed = 839): FractalTreeGeometries {
  const rng = createRng(seed);
  const woodParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const trunkH = 10.5 + rng() * 2.5;
  const trunk = new THREE.CylinderGeometry(0.45, 0.85, trunkH, 10, 6);
  trunk.translate(0, trunkH * 0.5, 0);
  woodParts.push(trunk);

  // 5 tall sculptural plank buttress fins sweeping up to y = 3.8m
  for (let r = 0; r < 5; r++) {
    const a = (r / 5) * Math.PI * 2 + rng() * 0.35;
    const fin = new THREE.ConeGeometry(0.85, 4.2, 4);
    fin.scale(0.28, 1.0, 1.85);
    fin.rotateY(a);
    fin.translate(Math.cos(a) * 1.15, 1.85, Math.sin(a) * 1.15);
    woodParts.push(fin);
  }

  // Wide spreading tropical emergent limbs + hanging aerial prop roots
  const limbCount = 7;
  for (let l = 0; l < limbCount; l++) {
    const a = (l / limbCount) * Math.PI * 2 + rng() * 0.35;
    const startH = trunkH * (0.68 + (l / limbCount) * 0.28);
    const reach = 3.8 + rng() * 2.1;
    const start = new THREE.Vector3(0, startH, 0);
    const mid = new THREE.Vector3(
      Math.cos(a) * reach * 0.55,
      startH + 0.9 + rng() * 0.7,
      Math.sin(a) * reach * 0.55,
    );
    const tip = new THREE.Vector3(
      Math.cos(a) * reach,
      startH + 1.2 + rng() * 0.9,
      Math.sin(a) * reach,
    );
    woodParts.push(createLimbSegment(start, mid, 0.24, 0.14, 5));
    woodParts.push(createLimbSegment(mid, tip, 0.14, 0.06, 4));

    // Hanging aerial banyan prop root descending from mid-limb down to the jungle floor!
    if (l % 2 === 0) {
      const groundPt = new THREE.Vector3(
        mid.x + (rng() - 0.5) * 0.65,
        -0.25,
        mid.z + (rng() - 0.5) * 0.65,
      );
      woodParts.push(createLimbSegment(mid, groundPt, 0.065, 0.09, 4));
    }

    foliageParts.push(
      createLeafSprayFan(mid, 1.85, 0.65, 1.85, seed + l * 17, 4, 0.18),
    );
    foliageParts.push(
      createLeafSprayFan(tip, 2.05, 0.7, 2.05, seed + l * 31, 5, 0.2),
    );
  }

  return {
    wood: mergeBufferGeometries(woodParts),
    foliage: mergeBufferGeometries(foliageParts),
  };
}

/**
 * 4. Stilt-Root Coastal Mangrove (Jungle River, Coral Lagoon & Mist Bayou):
 * Tangled arching prop/stilt root cage lifting the trunk above the waterline + glossy leaf fans.
 */
export function createStiltMangroveTree(seed = 853): FractalTreeGeometries {
  const rng = createRng(seed);
  const woodParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  // Elevated central trunk perched atop the stilt-root cage
  const baseH = 1.65;
  const topH = 4.9 + rng() * 1.3;
  woodParts.push(
    createLimbSegment(
      new THREE.Vector3(0, baseH, 0),
      new THREE.Vector3((rng() - 0.5) * 0.4, topH, (rng() - 0.5) * 0.4),
      0.24,
      0.14,
      5,
    ),
  );

  // 9 arching aerial prop/stilt roots plunging gracefully into the water
  const stiltCount = 9;
  for (let s = 0; s < stiltCount; s++) {
    const a = (s / stiltCount) * Math.PI * 2 + (rng() - 0.5) * 0.25;
    const attachH = baseH + 0.15 + rng() * 1.15;
    const reach = 1.45 + rng() * 1.1;
    const p0 = new THREE.Vector3(
      Math.cos(a) * 0.16,
      attachH,
      Math.sin(a) * 0.16,
    );
    const p1 = new THREE.Vector3(
      Math.cos(a) * reach * 0.65,
      attachH * 0.62,
      Math.sin(a) * reach * 0.65,
    );
    const p2 = new THREE.Vector3(
      Math.cos(a) * reach,
      -0.55,
      Math.sin(a) * reach,
    );
    woodParts.push(createLimbSegment(p0, p1, 0.085, 0.065, 4));
    woodParts.push(createLimbSegment(p1, p2, 0.065, 0.05, 4));
  }

  // Dense layered coastal mangrove canopy sprays
  const boughs = 6;
  for (let b = 0; b < boughs; b++) {
    const a = (b / boughs) * Math.PI * 2 + rng() * 0.4;
    const reach = 2.0 + rng() * 1.0;
    const start = new THREE.Vector3(0, topH - 0.6 + (b % 2) * 0.4, 0);
    const tip = new THREE.Vector3(
      Math.cos(a) * reach,
      topH + 0.45 + rng() * 0.55,
      Math.sin(a) * reach,
    );
    woodParts.push(createLimbSegment(start, tip, 0.1, 0.04, 4));
    foliageParts.push(
      createLeafSprayFan(tip, 1.5, 0.58, 1.5, seed + b * 23, 4, 0.16),
    );
  }
  foliageParts.push(
    createLeafSprayFan(
      new THREE.Vector3(0, topH + 0.85, 0),
      1.65,
      0.65,
      1.65,
      seed + 131,
      5,
      0.14,
    ),
  );

  return {
    wood: mergeBufferGeometries(woodParts),
    foliage: mergeBufferGeometries(foliageParts),
  };
}

/**
 * 5. Flat-Topped Umbrella Acacia (Golden Steppe):
 * V-forked multi-stem savanna trunk fanning into a crisp, flat, airy layered umbrella canopy.
 */
export function createUmbrellaAcaciaTree(seed = 863): FractalTreeGeometries {
  const rng = createRng(seed);
  const woodParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const forkPt = new THREE.Vector3(
    (rng() - 0.5) * 0.3,
    2.3,
    (rng() - 0.5) * 0.3,
  );
  woodParts.push(
    createLimbSegment(new THREE.Vector3(0, -0.15, 0), forkPt, 0.32, 0.24, 6),
  );

  const canopyY = 6.2 + rng() * 0.9;
  const stemCount = 5;
  for (let s = 0; s < stemCount; s++) {
    const a = (s / stemCount) * Math.PI * 2 + rng() * 0.35;
    const reach = 3.4 + rng() * 1.4;
    const elbow = new THREE.Vector3(
      forkPt.x + Math.cos(a) * reach * 0.45,
      4.5 + rng() * 0.45,
      forkPt.z + Math.sin(a) * reach * 0.45,
    );
    const tip = new THREE.Vector3(
      forkPt.x + Math.cos(a) * reach,
      canopyY + (rng() - 0.5) * 0.25,
      forkPt.z + Math.sin(a) * reach,
    );
    woodParts.push(createLimbSegment(forkPt, elbow, 0.14, 0.085, 5));
    woodParts.push(createLimbSegment(elbow, tip, 0.085, 0.035, 4));

    // Crisp, flat horizontal umbrella canopy shelves
    foliageParts.push(
      createLeafSprayFan(tip, 2.15, 0.26, 2.15, seed + s * 19, 5, 0.04),
    );
  }
  foliageParts.push(
    createLeafSprayFan(
      new THREE.Vector3(forkPt.x, canopyY + 0.18, forkPt.z),
      2.4,
      0.28,
      2.4,
      seed + 149,
      5,
      0.04,
    ),
  );

  return {
    wood: mergeBufferGeometries(woodParts),
    foliage: mergeBufferGeometries(foliageParts),
  };
}

/**
 * 6. Twisted High-Desert Juniper / Ancient Bristlecone (Canyon, Quarry, Peaks, Moor):
 * Spiral-grained cedar & bleached-wood trunk (theta_twist(y) = k*y) + gnarled low boughs
 * + bleached deadwood spire + tufted blue-green scale-needle pads.
 */
export function createGnarledJuniperTree(seed = 877): FractalTreeGeometries {
  const rng = createRng(seed);
  const woodParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const cCedar = new THREE.Color(0x6e4e3a);
  const cBleached = new THREE.Color(0xc2bbb0);

  const trunkH = 3.8 + rng() * 1.1;
  const trunk = new THREE.CylinderGeometry(0.14, 0.36, trunkH, 9, 10);
  trunk.translate(0, trunkH * 0.5, 0);
  const pos = trunk.attributes.position as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    const spiral = Math.cos(3 * ang + y * 2.1 + seed);
    const nr = r * (1.0 + 0.24 * spiral);
    pos.setXYZ(
      i,
      Math.cos(ang) * nr + Math.sin(y * 0.9) * 0.32,
      y,
      Math.sin(ang) * nr + Math.cos(y * 0.7) * 0.22,
    );
    tmp.copy(spiral > 0.25 ? cBleached : cCedar);
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  trunk.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  trunk.computeVertexNormals();
  woodParts.push(trunk);

  // Bleached deadwood bristlecone spire jutting above the living crown
  woodParts.push(
    fillVertexColor(
      createLimbSegment(
        new THREE.Vector3(0.15, trunkH - 0.5, 0.1),
        new THREE.Vector3(0.55, trunkH + 1.45, -0.35),
        0.11,
        0.025,
        4,
      ),
      cBleached,
    ),
  );

  // Gnarled low spreading boughs & tufted scale-needle pads
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI * 2 + rng() * 0.4;
    const y0 = 1.6 + b * 0.45;
    const reach = 1.7 + rng() * 1.1;
    const p0 = new THREE.Vector3(0, y0, 0);
    const p1 = new THREE.Vector3(
      Math.cos(a) * reach * 0.55,
      y0 + 0.45,
      Math.sin(a) * reach * 0.55,
    );
    const p2 = new THREE.Vector3(
      Math.cos(a + 0.22) * reach,
      y0 + 0.3 + rng() * 0.45,
      Math.sin(a + 0.22) * reach,
    );
    woodParts.push(
      fillVertexColor(createLimbSegment(p0, p1, 0.12, 0.075, 4), cCedar),
    );
    woodParts.push(
      fillVertexColor(createLimbSegment(p1, p2, 0.075, 0.03, 4), cCedar),
    );
    foliageParts.push(
      createLeafSprayFan(p2, 1.25, 0.36, 1.25, seed + b * 29, 4, 0.12),
    );
  }

  return {
    wood: mergeBufferGeometries(woodParts),
    foliage: mergeBufferGeometries(foliageParts),
  };
}

/**
 * 7. Moonlit Weeping Sakura / Cherry (Bamboo Hollow fringes, Willow Marsh, Ruins):
 * Dark horizontal-lenticel gnarled cherry trunk splitting low into wide spreading boughs
 * draped with airy moonlit shell-pink & ivory blossom petal-cloud fans.
 */
export function createSakuraTree(seed = 887): FractalTreeGeometries {
  const rng = createRng(seed);
  const woodParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const cPetalInner = new THREE.Color(0xd88ca4);
  const cPetalOuter = new THREE.Color(0xfae8ef);

  const fork = new THREE.Vector3(
    (rng() - 0.5) * 0.35,
    2.2,
    (rng() - 0.5) * 0.35,
  );
  woodParts.push(
    createLimbSegment(new THREE.Vector3(0, -0.15, 0), fork, 0.34, 0.24, 6),
  );

  const boughs = 6;
  for (let b = 0; b < boughs; b++) {
    const a = (b / boughs) * Math.PI * 2 + rng() * 0.35;
    const reach = 3.2 + rng() * 1.4;
    const mid = new THREE.Vector3(
      fork.x + Math.cos(a) * reach * 0.55,
      3.9 + rng() * 0.7,
      fork.z + Math.sin(a) * reach * 0.55,
    );
    const tip = new THREE.Vector3(
      fork.x + Math.cos(a + 0.18) * reach,
      4.3 + rng() * 0.65,
      fork.z + Math.sin(a + 0.18) * reach,
    );
    woodParts.push(createLimbSegment(fork, mid, 0.16, 0.095, 5));
    woodParts.push(createLimbSegment(mid, tip, 0.095, 0.04, 4));

    foliageParts.push(
      createLeafSprayFan(
        mid.clone().add(new THREE.Vector3(0, 0.3, 0)),
        1.75,
        0.52,
        1.75,
        seed + b * 17,
        5,
        0.24,
        cPetalInner,
        cPetalOuter,
      ),
    );
    foliageParts.push(
      createLeafSprayFan(
        tip,
        1.85,
        0.55,
        1.85,
        seed + b * 31,
        5,
        0.28,
        cPetalInner,
        cPetalOuter,
      ),
    );
  }

  return {
    wood: mergeBufferGeometries(woodParts),
    foliage: mergeBufferGeometries(foliageParts),
  };
}

/**
 * 8. Ancient Sprawling Live Oak (Mist Bayou banks, Forest Clearing, Ancient Ruins):
 * Massive low-crotched cathedral oak with thick sinuous limbs arching outward and dipping
 * low before rising again + fluted root claws + wide horizontal evergreen leaf tiers.
 */
export function createGnarledLiveOakTree(seed = 907): FractalTreeGeometries {
  const rng = createRng(seed);
  const woodParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const crotch = new THREE.Vector3(0, 2.35, 0);
  woodParts.push(
    createLimbSegment(new THREE.Vector3(0, -0.2, 0), crotch, 0.62, 0.48, 7),
  );

  // 5 heavy surface root claws
  for (let r = 0; r < 5; r++) {
    const a = (r / 5) * Math.PI * 2 + rng() * 0.4;
    woodParts.push(
      createLimbSegment(
        new THREE.Vector3(Math.cos(a) * 0.38, 0.95, Math.sin(a) * 0.38),
        new THREE.Vector3(Math.cos(a) * 2.1, -0.25, Math.sin(a) * 2.1),
        0.3,
        0.09,
        5,
      ),
    );
  }

  // 6 massive sinuous sprawling cathedral limbs dipping low then lifting at the outer crown
  for (let l = 0; l < 6; l++) {
    const a = (l / 6) * Math.PI * 2 + rng() * 0.35;
    const reach = 4.6 + rng() * 1.6;
    const p1 = new THREE.Vector3(
      Math.cos(a) * reach * 0.42,
      3.5 + rng() * 0.7,
      Math.sin(a) * reach * 0.42,
    );
    const p2 = new THREE.Vector3(
      Math.cos(a + 0.14) * reach * 0.76,
      2.6 + rng() * 0.6,
      Math.sin(a + 0.14) * reach * 0.76,
    );
    const p3 = new THREE.Vector3(
      Math.cos(a + 0.2) * reach,
      3.9 + rng() * 0.8,
      Math.sin(a + 0.2) * reach,
    );
    woodParts.push(createLimbSegment(crotch, p1, 0.28, 0.19, 5));
    woodParts.push(createLimbSegment(p1, p2, 0.19, 0.13, 5));
    woodParts.push(createLimbSegment(p2, p3, 0.13, 0.055, 4));

    foliageParts.push(
      createLeafSprayFan(
        p1.clone().add(new THREE.Vector3(0, 0.85, 0)),
        2.1,
        0.65,
        2.1,
        seed + l * 13,
        4,
        0.16,
      ),
    );
    foliageParts.push(
      createLeafSprayFan(
        p3.clone().add(new THREE.Vector3(0, 0.45, 0)),
        2.25,
        0.68,
        2.25,
        seed + l * 29,
        5,
        0.18,
      ),
    );
  }
  foliageParts.push(
    createLeafSprayFan(
      new THREE.Vector3(0, 5.2, 0),
      2.7,
      0.85,
      2.7,
      seed + 193,
      5,
      0.14,
    ),
  );

  return {
    wood: mergeBufferGeometries(woodParts),
    foliage: mergeBufferGeometries(foliageParts),
  };
}

/**
 * 9. Tiered Autumn / Japanese Maple (Waterfall Gorge, Silver Birch Grove, Quarry rim):
 * Graceful sinuous multi-stemmed trunk supporting horizontal layered palmate leaf plates
 * shaded in deep nocturnal crimson, russet, and ember-gold.
 */
export function createAutumnMapleTree(seed = 919): FractalTreeGeometries {
  const rng = createRng(seed);
  const woodParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const cDeep = new THREE.Color(0x8e2424);
  const cEmber = new THREE.Color(0xe66e38);

  for (let st = 0; st < 2; st++) {
    const sa = st * 2.7 + rng() * 0.6;
    const base = new THREE.Vector3(
      Math.cos(sa) * 0.14,
      -0.1,
      Math.sin(sa) * 0.14,
    );
    const mid = new THREE.Vector3(
      Math.cos(sa) * 0.75,
      2.0 + st * 0.45,
      Math.sin(sa) * 0.75,
    );
    const top = new THREE.Vector3(
      Math.cos(sa + 0.35) * 1.4,
      3.8 + st * 0.6,
      Math.sin(sa + 0.35) * 1.4,
    );
    woodParts.push(createLimbSegment(base, mid, 0.18, 0.11, 5));
    woodParts.push(createLimbSegment(mid, top, 0.11, 0.055, 4));

    // Tiered horizontal palmate leaf plates
    for (let b = 0; b < 4; b++) {
      const a = sa + (b - 1.5) * 0.95 + rng() * 0.25;
      const reach = 1.65 + rng() * 0.95;
      const anchor = b < 2 ? mid : top;
      const tip = anchor
        .clone()
        .add(
          new THREE.Vector3(
            Math.cos(a) * reach,
            0.35 + rng() * 0.35,
            Math.sin(a) * reach,
          ),
        );
      woodParts.push(createLimbSegment(anchor, tip, 0.065, 0.025, 4));
      foliageParts.push(
        createLeafSprayFan(
          tip,
          1.45,
          0.26,
          1.45,
          seed + st * 47 + b * 17,
          5,
          0.12,
          cDeep,
          cEmber,
        ),
      );
    }
  }

  return {
    wood: mergeBufferGeometries(woodParts),
    foliage: mergeBufferGeometries(foliageParts),
  };
}

/**
 * 10. Golden Subalpine Larch (Alpine Peaks, Cloud Sea, Glacier fringe):
 * Straight scaly-barked high-altitude conifer with gracefully upturned feathery needle sprays
 * glowing in pale moonlit gold-ochre.
 */
export function createAlpineLarchTree(seed = 937): FractalTreeGeometries {
  const rng = createRng(seed);
  const woodParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];

  const cInner = new THREE.Color(0x9a7828);
  const cGold = new THREE.Color(0xe8c860);

  const totalH = 9.2 + rng() * 2.0;
  const trunk = new THREE.CylinderGeometry(0.05, 0.26, totalH, 6, 8);
  trunk.translate(0, totalH * 0.5, 0);
  woodParts.push(trunk);

  const tiers = 7;
  for (let t = 0; t < tiers; t++) {
    const frac = 0.24 + (t / (tiers - 1)) * 0.7;
    const y0 = totalH * frac;
    const reach = 2.35 - frac * 1.55 + rng() * 0.35;
    const boughs = t < tiers - 2 ? 4 : 3;
    for (let b = 0; b < boughs; b++) {
      const a = (b / boughs) * Math.PI * 2 + t * 1.15 + rng() * 0.25;
      const start = new THREE.Vector3(0, y0, 0);
      const mid = new THREE.Vector3(
        Math.cos(a) * reach * 0.55,
        y0 - 0.18,
        Math.sin(a) * reach * 0.55,
      );
      const tip = new THREE.Vector3(
        Math.cos(a) * reach,
        y0 + 0.16, // gracefully upturned larch tip
        Math.sin(a) * reach,
      );
      woodParts.push(createLimbSegment(start, mid, 0.065, 0.035, 4));
      woodParts.push(createLimbSegment(mid, tip, 0.035, 0.015, 3));
      foliageParts.push(
        createLeafSprayFan(
          tip,
          0.95,
          0.26,
          0.95,
          seed + t * 23 + b * 11,
          4,
          0.08,
          cInner,
          cGold,
        ),
      );
    }
  }
  foliageParts.push(
    createLeafSprayFan(
      new THREE.Vector3(0, totalH + 0.1, 0),
      0.75,
      0.85,
      0.75,
      seed + 181,
      4,
      0.06,
      cInner,
      cGold,
    ),
  );

  return {
    wood: mergeBufferGeometries(woodParts),
    foliage: mergeBufferGeometries(foliageParts),
  };
}
