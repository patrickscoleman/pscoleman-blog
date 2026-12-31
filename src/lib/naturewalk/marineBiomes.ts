import * as THREE from 'three';

function mergeSimple(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (const g of nonIndexed) totalVerts += g.attributes.position.count;
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  let off = 0;
  for (const g of nonIndexed) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position;
    const n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      pos[off * 3] = p.getX(i);
      pos[off * 3 + 1] = p.getY(i);
      pos[off * 3 + 2] = p.getZ(i);
      norm[off * 3] = n.getX(i);
      norm[off * 3 + 1] = n.getY(i);
      norm[off * 3 + 2] = n.getZ(i);
      off++;
    }
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  return out;
}

/**
 * 1. 6-COMPONENT JONSWAP SPECTRAL PELAGIC OCEAN (The Pelagic Deep)
 * Dynamic storm swell multiplier (uStormAmp: 1.0 calm -> 2.3 storm), Jacobian whitecaps,
 * Fresnel moon-glitter, and shear-triggered bioluminescent wake sparkle.
 */
export function createPelagicOceanMesh(center: THREE.Vector3): {
  mesh: THREE.Group;
  material: THREE.ShaderMaterial;
  dispose: () => void;
} {
  const seaOut = new THREE.Vector2(center.x, center.z).normalize();
  const centerR = Math.hypot(center.x, center.z);
  const innerCutoffR = Math.max(0, centerR - 38.0);
  const yaw = Math.atan2(seaOut.x, seaOut.y);

  // Seaward-oriented pelagic swell sheet (148m along-path x 260m seaward) + radial horizon fan
  const geo = new THREE.PlaneGeometry(148, 260, 84, 84);
  geo.rotateX(-Math.PI / 2);

  const ringAngle = Math.atan2(-center.z, center.x);
  const farGeo = new THREE.RingGeometry(
    centerR + 195,
    centerR + 460,
    24,
    6,
    ringAngle - 0.3,
    0.6,
  );
  farGeo.rotateX(-Math.PI / 2);

  const material = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uStormAmp: { value: 1.0 },
      uMoonDir: { value: new THREE.Vector3(0.4, 0.65, -0.5).normalize() },
      uInnerR: { value: innerCutoffR },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uStormAmp;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vCrest;

      void addWave(vec2 pos, vec2 dir, float amp, float wl, float steep, inout vec3 disp, inout vec3 T, inout vec3 B) {
        vec2 d = normalize(dir);
        float k = 6.28318 / wl;
        float c = sqrt(9.81 / k);
        float f = k * (dot(d, pos) - c * uTime);
        float a = amp * uStormAmp;
        float q = min(0.88, steep * uStormAmp) / max(0.01, k * a * 6.0);
        disp.x += d.x * (q * a * cos(f));
        disp.y += a * sin(f);
        disp.z += d.y * (q * a * cos(f));
        T += vec3(-d.x * d.x * (k * a * sin(f)), d.x * (k * a * cos(f)), -d.x * d.y * (k * a * sin(f)));
        B += vec3(-d.x * d.y * (k * a * sin(f)), d.y * (k * a * cos(f)), -d.y * d.y * (k * a * sin(f)));
      }

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec3 disp = vec3(0.0);
        vec3 T = vec3(1.0, 0.0, 0.0);
        vec3 B = vec3(0.0, 0.0, 1.0);
        addWave(wp.xz, vec2(0.92, -0.38), 0.52, 26.0, 0.55, disp, T, B);
        addWave(wp.xz, vec2(0.45, 0.89),  0.38, 17.5, 0.62, disp, T, B);
        addWave(wp.xz, vec2(-0.68, 0.73), 0.28, 11.2, 0.68, disp, T, B);
        addWave(wp.xz, vec2(0.84, 0.54),  0.18, 7.4,  0.72, disp, T, B);
        addWave(wp.xz, vec2(-0.25, -0.96),0.13, 5.1,  0.78, disp, T, B);
        addWave(wp.xz, vec2(0.62, -0.78), 0.09, 3.6,  0.82, disp, T, B);
        wp.xyz += disp;
        vWorldPos = wp.xyz;
        vNormal = normalize(cross(B, T));
        vCrest = smoothstep(0.25 * uStormAmp, 1.25 * uStormAmp, disp.y);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uMoonDir;
      uniform float uTime;
      uniform float uStormAmp;
      uniform float uInnerR;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vCrest;

      void main() {
        if (length(vWorldPos.xz) < uInnerR) discard;
        vec3 N = normalize(vNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 H = normalize(V + uMoonDir);
        float fresnel = 0.05 + 0.95 * pow(1.0 - max(dot(N, V), 0.0), 4.2);
        float spec = pow(max(dot(N, H), 0.0), 38.0) * 1.5;

        vec3 abyss = vec3(0.03, 0.09, 0.19);
        vec3 swell = vec3(0.09, 0.28, 0.44);
        vec3 skyRefl = vec3(0.28, 0.48, 0.66);
        vec3 foam = vec3(0.88, 0.95, 0.99);

        vec3 col = mix(abyss, swell, 0.28 + 0.72 * vCrest);
        col = mix(col, skyRefl, fresnel * 0.74);
        col += vec3(0.95, 0.97, 0.90) * spec;

        float fNoise = sin(vWorldPos.x * 2.1 + uTime * 1.4) * cos(vWorldPos.z * 2.1 - uTime);
        float foamMask = smoothstep(0.52, 0.88, vCrest + fNoise * 0.16 + (uStormAmp - 1.0) * 0.18);
        col = mix(col, foam, foamMask * 0.82);
        float bio = smoothstep(0.66, 0.96, vCrest) * (0.5 + 0.5 * sin(vWorldPos.x * 4.5 + vWorldPos.z * 3.8 - uTime * 4.0));
        col += vec3(0.16, 0.92, 1.0) * bio * 0.72;

        gl_FragColor = vec4(col, 0.97);
      }
    `,
  });

  const group = new THREE.Group();
  const nearMesh = new THREE.Mesh(geo, material);
  nearMesh.rotation.y = yaw;
  nearMesh.position.set(
    center.x + seaOut.x * 86,
    center.y,
    center.z + seaOut.y * 86,
  );
  const farMesh = new THREE.Mesh(farGeo, material);
  farMesh.position.set(0, center.y - 0.08, 0);
  group.add(nearMesh, farMesh);
  return {
    mesh: group,
    material,
    dispose: () => {
      geo.dispose();
      farGeo.dispose();
      material.dispose();
    },
  };
}

/**
 * 2. REFRACTED OPTICAL CAUSTICS CORAL LAGOON
 */
export function createCoralLagoonMesh(center: THREE.Vector3): {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  dispose: () => void;
} {
  const geo = new THREE.CircleGeometry(30, 42);
  geo.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec2 p = vWorldPos.xz * 0.45;
        float c1 = sin(p.x * 2.1 + uTime * 1.1 + sin(p.y * 1.9 - uTime * 0.8));
        float c2 = cos(p.y * 2.4 - uTime * 0.95 + cos(p.x * 2.2 + uTime * 0.7));
        float caustic = pow(clamp(1.0 - abs(c1 + c2) * 0.55, 0.0, 1.0), 4.0);
        vec3 deepTeal = vec3(0.05, 0.24, 0.32);
        vec3 reefGlow = vec3(0.24, 0.86, 0.92);
        vec3 col = mix(deepTeal, reefGlow, 0.35 + caustic * 0.78);
        gl_FragColor = vec4(col, 0.88);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(center);
  return {
    mesh,
    material,
    dispose: () => {
      geo.dispose();
      material.dispose();
    },
  };
}

/**
 * 3. EMERALD JUNGLE RIVER CURRENT
 */
export function createJungleRiverMesh(center: THREE.Vector3): {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  dispose: () => void;
} {
  const geo = new THREE.CircleGeometry(46, 42);
  geo.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec2 p = vWorldPos.xz;
        float flow = sin(p.x * 0.65 - uTime * 1.45 + sin(p.y * 0.55) * 1.5);
        float eddy = cos(p.y * 1.1 + uTime * 0.9 + flow * 0.9);
        float sheen = smoothstep(0.28, 0.92, 0.5 + 0.5 * flow * eddy);
        vec3 deepEmerald = vec3(0.08, 0.30, 0.24);
        vec3 riverHighlight = vec3(0.32, 0.86, 0.68);
        vec3 col = mix(deepEmerald, riverHighlight, sheen * 0.72);
        gl_FragColor = vec4(col, 0.92);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(center);
  return {
    mesh,
    material,
    dispose: () => {
      geo.dispose();
      material.dispose();
    },
  };
}

/**
 * 4. PARABOLIC PLUNGING WATERFALL & PLUNGE-POOL MIST
 */
export function createWaterfallMesh(center: THREE.Vector3): {
  group: THREE.Group;
  material: THREE.ShaderMaterial;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(9.5, 16.5, 16, 20);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const drop01 = 1 - (y + 8.25) / 16.5;
    pos.setZ(i, Math.sqrt(Math.max(0, drop01)) * 3.8);
  }
  geo.computeVertexNormals();

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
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
        float streak1 = sin(vUv.x * 26.0 + sin(vUv.y * 10.0 + uTime * 5.2)) * 0.5 + 0.5;
        float streak2 = cos(vUv.x * 42.0 - uTime * 1.2 + vUv.y * 18.0 + uTime * 8.4) * 0.5 + 0.5;
        float foam = smoothstep(0.22, 0.88, streak1 * 0.6 + streak2 * 0.55);
        float edgeFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        float mistBase = smoothstep(0.28, 0.0, vUv.y);
        vec3 waterCol = mix(vec3(0.26, 0.56, 0.78), vec3(0.86, 0.96, 1.0), foam * 0.75 + mistBase * 0.5);
        gl_FragColor = vec4(waterCol, (0.35 + foam * 0.55 + mistBase * 0.35) * edgeFade);
      }
    `,
  });

  const sheet = new THREE.Mesh(geo, material);
  sheet.position.set(center.x, center.y + 8.0, center.z);
  sheet.lookAt(0, center.y + 8.0, 0);
  group.add(sheet);

  const poolGeo = new THREE.CircleGeometry(11.5, 32);
  poolGeo.rotateX(-Math.PI / 2);
  const poolMat = new THREE.MeshBasicMaterial({
    color: 0x3a7ca5,
    transparent: true,
    opacity: 0.72,
  });
  const pool = new THREE.Mesh(poolGeo, poolMat);
  pool.position.set(center.x, center.y + 0.05, center.z);
  group.add(pool);

  return {
    group,
    material,
    dispose: () => {
      geo.dispose();
      poolGeo.dispose();
      material.dispose();
      poolMat.dispose();
    },
  };
}

/**
 * 5. THERMODYNAMIC RELAXATION-OSCILLATOR GEOTHERMAL GEYSER (Geothermal Springs)
 * Stochastic interval T = mu + sigma*xi (~22-38s) launching a ~14m ballistic superheated
 * water & steam column bending with live OU wind gusts!
 */
export function createGeothermalGeyserPlume(center: THREE.Vector3): {
  group: THREE.Group;
  update: (
    elapsed: number,
    delta: number,
    windX: number,
    windZ: number,
    onErupt?: () => void,
  ) => number;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(3.2, 15.0, 1, 1);
  geo.translate(0, 7.5, 0);

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uWindBend: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uWindBend;
      varying vec2 vUv;

      void main() {
        if (uIntensity < 0.02) discard;
        float maxH = 0.14 + uIntensity * 0.86;
        if (vUv.y > maxH) discard;
        float hFrac = vUv.y / maxH;
        float bend = uWindBend * hFrac * hFrac * 0.28;
        float cx = abs(vUv.x - 0.5 - bend);
        float width = mix(0.14, 0.44, pow(hFrac, 0.78));
        float jet = smoothstep(width, 0.0, cx);
        float turb = 0.5 + 0.5 * sin(vUv.y * 22.0 - uTime * 14.0 + sin(vUv.x * 12.0));
        float alpha = jet * (0.45 + 0.55 * turb) * smoothstep(1.0, 0.65, hFrac) * uIntensity;
        vec3 col = mix(vec3(0.45, 0.92, 0.95), vec3(0.95, 0.99, 1.0), 0.5 + 0.5 * turb);
        gl_FragColor = vec4(col, alpha * 0.88);
      }
    `,
  });

  for (let k = 0; k < 3; k++) {
    const m = new THREE.Mesh(geo, material);
    m.position.copy(center);
    m.rotation.y = (k / 3) * Math.PI;
    group.add(m);
  }

  let cooldown = 6.0 + Math.random() * 7.0;
  let eruptAge = 999;
  const eruptDur = 7.2;

  const update = (
    elapsed: number,
    delta: number,
    windX: number,
    windZ: number,
    onErupt?: () => void,
  ): number => {
    material.uniforms.uTime.value = elapsed;
    material.uniforms.uWindBend.value = THREE.MathUtils.clamp(
      (windX + windZ * 0.5) * 0.2,
      -1.2,
      1.2,
    );

    let intensity = 0;
    if (eruptAge < eruptDur) {
      eruptAge += delta;
      const t = eruptAge / eruptDur;
      intensity =
        t < 0.22 ? t / 0.22 : t < 0.68 ? 1.0 : Math.max(0, (1 - t) / 0.32);
    } else {
      cooldown -= delta;
      if (cooldown <= 0) {
        eruptAge = 0;
        cooldown = 22 + Math.random() * 16;
        if (onErupt) onErupt();
      }
    }
    material.uniforms.uIntensity.value = intensity;
    return intensity;
  };

  return {
    group,
    update,
    dispose: () => {
      geo.dispose();
      material.dispose();
    },
  };
}

/**
 * 6. MARINE & PELAGIC WILDLIFE SYSTEM (Breaching Whale, Leaping Dolphins, Dynamic-Soaring Albatross, Moon Jellyfish)
 */
export function createMarineWildlifeSystem(
  oceanCenter: THREE.Vector3,
  lagoonCenter: THREE.Vector3,
): {
  group: THREE.Group;
  update: (
    elapsed: number,
    delta: number,
    cameraPos: THREE.Vector3,
    onWhaleSong?: () => void,
    onWhaleSplash?: (x: number, y: number, z: number, scale: number) => void,
  ) => void;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const marineUniforms = { uTime: { value: 0 } };

  // Sculpted Anatomical Lathe Humpback Whale + GPU dorsoventral fluke undulation!
  const whaleParts: THREE.BufferGeometry[] = [];
  const whaleProfile = [
    new THREE.Vector2(0.05, -4.6), // tail peduncle tip
    new THREE.Vector2(0.26, -3.2),
    new THREE.Vector2(0.62, -1.6),
    new THREE.Vector2(1.08, 0.2),
    new THREE.Vector2(1.22, 1.9), // ventral throat belly
    new THREE.Vector2(0.95, 3.4),
    new THREE.Vector2(0.38, 4.35), // rostrum snout
    new THREE.Vector2(0.02, 4.65),
  ];
  const wBody = new THREE.LatheGeometry(whaleProfile, 14);
  wBody.rotateX(Math.PI * 0.5);
  wBody.scale(0.92, 0.88, 1.0);
  whaleParts.push(wBody);
  for (const side of [-1, 1]) {
    const fin = new THREE.ConeGeometry(0.42, 3.2, 6);
    fin.scale(0.22, 1.0, 0.85);
    fin.rotateZ(side * 1.18);
    fin.rotateY(side * -0.32);
    fin.translate(side * 1.75, -0.25, 1.15);
    whaleParts.push(fin);
    const fluke = new THREE.ConeGeometry(0.54, 2.2, 5);
    fluke.scale(0.2, 1.0, 0.78);
    fluke.rotateZ(side * 1.44);
    fluke.rotateY(side * -0.38);
    fluke.translate(side * 1.05, 0.08, -4.5);
    whaleParts.push(fluke);
  }
  const whaleGeo = mergeSimple(whaleParts);
  const whaleMat = new THREE.MeshStandardMaterial({
    color: 0x3b5874,
    roughness: 0.48,
  });
  whaleMat.onBeforeCompile = (shader) => {
    shader.uniforms.uMarineTime = marineUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uMarineTime;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float tailFrac = clamp(-position.z / 4.6, 0.0, 1.0);
         transformed.y += tailFrac * tailFrac * 0.58 * sin(position.z * 0.85 - uMarineTime * 3.6);`,
      );
  };
  disposables.push(whaleGeo, whaleMat);
  const whale = new THREE.Mesh(whaleGeo, whaleMat);
  whale.position.set(oceanCenter.x + 14, oceanCenter.y - 6, oceanCenter.z - 12);
  group.add(whale);

  // Sculpted Fusiform Lathe Dolphins (rostrum + dorsal fin + swept pectorals + crescent flukes + tail beat)
  const dProfile = [
    new THREE.Vector2(0.03, -1.25),
    new THREE.Vector2(0.14, -0.7),
    new THREE.Vector2(0.32, 0.1),
    new THREE.Vector2(0.28, 0.75),
    new THREE.Vector2(0.12, 1.15),
    new THREE.Vector2(0.02, 1.42),
  ];
  const dBody = new THREE.LatheGeometry(dProfile, 10);
  dBody.rotateX(Math.PI * 0.5);
  const dDorsal = new THREE.ConeGeometry(0.16, 0.42, 4);
  dDorsal.rotateX(-0.45);
  dDorsal.translate(0, 0.34, -0.05);
  const dParts: THREE.BufferGeometry[] = [dBody, dDorsal];
  for (const side of [-1, 1]) {
    const dPec = new THREE.ConeGeometry(0.11, 0.52, 4);
    dPec.scale(0.25, 1.0, 0.8);
    dPec.rotateZ(side * 1.15);
    dPec.rotateY(side * -0.35);
    dPec.translate(side * 0.34, -0.1, 0.25);
    dParts.push(dPec);
    const dFluke = new THREE.ConeGeometry(0.14, 0.56, 4);
    dFluke.scale(0.22, 1.0, 0.75);
    dFluke.rotateZ(side * 1.48);
    dFluke.rotateY(side * -0.32);
    dFluke.translate(side * 0.26, 0.02, -1.22);
    dParts.push(dFluke);
  }
  const dolphinGeo = mergeSimple(dParts);
  const dolphinMat = new THREE.MeshStandardMaterial({
    color: 0x628eb0,
    roughness: 0.42,
  });
  dolphinMat.onBeforeCompile = (shader) => {
    shader.uniforms.uMarineTime = marineUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uMarineTime;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float dTail = clamp(-position.z / 1.25, 0.0, 1.0);
         transformed.y += dTail * dTail * 0.16 * sin(position.z * 2.2 - uMarineTime * 7.5);`,
      );
  };
  disposables.push(dolphinGeo, dolphinMat);
  const dolphins: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const d = new THREE.Mesh(dolphinGeo, dolphinMat);
    group.add(d);
    dolphins.push(d);
  }

  // Articulated NACA-Cambered Dynamic-Soaring Albatross & Seagulls (separate wings + fanned tail)
  const aBody = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.02, -0.65),
      new THREE.Vector2(0.14, 0.0),
      new THREE.Vector2(0.11, 0.42),
      new THREE.Vector2(0.02, 0.62),
    ],
    8,
  );
  aBody.rotateX(Math.PI * 0.5);
  const aTail = new THREE.ConeGeometry(0.24, 0.42, 4);
  aTail.scale(1.0, 1.0, 0.12);
  aTail.rotateX(-Math.PI * 0.5);
  aTail.translate(0, 0.02, -0.74);
  const aBodyGeo = mergeSimple([aBody, aTail]);

  const buildAirfoilWing = (side: 1 | -1) => {
    const w = new THREE.PlaneGeometry(2.1, 0.36, 8, 2);
    w.rotateX(-Math.PI * 0.5);
    const p = w.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i); // -1.05..+1.05
      const spanFrac = (x + 1.05) / 2.1; // 0..1 from root to tip
      const taper = 1.0 - spanFrac * 0.64;
      const dihedral = Math.sin(spanFrac * Math.PI) * 0.24 - spanFrac * 0.12;
      const sweep = spanFrac * spanFrac * 0.38;
      p.setXYZ(
        i,
        side * (0.08 + spanFrac * 2.05),
        dihedral,
        p.getZ(i) * taper - sweep,
      );
    }
    w.computeVertexNormals();
    return w;
  };
  const aLeftWingGeo = buildAirfoilWing(1);
  const aRightWingGeo = buildAirfoilWing(-1);
  const birdMat = new THREE.MeshStandardMaterial({
    color: 0xeaf4fa,
    roughness: 0.68,
    side: THREE.DoubleSide,
  });
  disposables.push(aBodyGeo, aLeftWingGeo, aRightWingGeo, birdMat);
  const seabirds: {
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
  }[] = [];
  for (let i = 0; i < 5; i++) {
    const bg = new THREE.Group();
    const body = new THREE.Mesh(aBodyGeo, birdMat);
    const lw = new THREE.Mesh(aLeftWingGeo, birdMat);
    const rw = new THREE.Mesh(aRightWingGeo, birdMat);
    bg.add(body, lw, rw);
    group.add(bg);
    seabirds.push({ group: bg, leftWing: lw, rightWing: rw });
  }

  // 8 Pulsating Bioluminescent Moon Jellyfish (bell margin pulse + 8 sinuous GPU-wave trailing tentacles!)
  const jParts: THREE.BufferGeometry[] = [];
  const jBell = new THREE.SphereGeometry(
    0.55,
    12,
    8,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.58,
  );
  jBell.scale(1.0, 0.66, 1.0);
  jParts.push(jBell);
  for (let t = 0; t < 8; t++) {
    const a = (t / 8) * Math.PI * 2;
    const rOff = t % 2 === 0 ? 0.14 : 0.34;
    const len = t % 2 === 0 ? 1.45 : 1.15;
    const tent = new THREE.CylinderGeometry(
      t % 2 === 0 ? 0.022 : 0.011,
      0.005,
      len,
      4,
      8,
    );
    tent.translate(Math.cos(a) * rOff, -len * 0.5 + 0.04, Math.sin(a) * rOff);
    jParts.push(tent);
  }
  const jellyGeo = mergeSimple(jParts);
  const jellyMat = new THREE.MeshStandardMaterial({
    color: 0x8ef8ff,
    emissive: 0x38d8f0,
    emissiveIntensity: 1.15,
    transparent: true,
    opacity: 0.82,
  });
  jellyMat.onBeforeCompile = (shader) => {
    shader.uniforms.uMarineTime = marineUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uMarineTime;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         if (position.y < 0.05) {
           float depth = max(0.0, -position.y);
           float phase = depth * 3.8 - uMarineTime * 3.2;
           transformed.x += sin(phase + position.z * 4.0) * depth * 0.16;
           transformed.z += cos(phase + position.x * 4.0) * depth * 0.16;
         } else {
           float rim = clamp(1.0 - position.y * 2.2, 0.0, 1.0);
           float pulse = 1.0 + rim * 0.16 * sin(uMarineTime * 2.4);
           transformed.x *= pulse;
           transformed.z *= pulse;
         }`,
      );
  };
  disposables.push(jellyGeo, jellyMat);
  const jellies: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const j = new THREE.Mesh(jellyGeo, jellyMat);
    const a = (i / 8) * Math.PI * 2;
    const r = 4.5 + (i % 3) * 4.2;
    j.position.set(
      lagoonCenter.x + Math.cos(a) * r,
      lagoonCenter.y + 1.2 + (i % 3) * 0.7,
      lagoonCenter.z + Math.sin(a) * r,
    );
    group.add(j);
    jellies.push(j);
  }

  // Parametric Batoid Manta Ray (+ cephalic horn lobes + whip tail + sinusoidal pectoral wave shader!)
  const mantaBase = new THREE.PlaneGeometry(3.8, 2.8, 18, 10);
  mantaBase.rotateX(-Math.PI * 0.5);
  const mp = mantaBase.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < mp.count; i++) {
    const x = mp.getX(i); // -1.9..+1.9
    const z = mp.getZ(i); // -1.4..+1.4
    const wingSpanAtZ = Math.max(0.06, 1.0 - Math.abs(z / 1.4));
    mp.setX(i, x * wingSpanAtZ);
  }
  mantaBase.computeVertexNormals();
  const mantaParts: THREE.BufferGeometry[] = [mantaBase];
  for (const side of [-1, 1]) {
    const horn = new THREE.ConeGeometry(0.11, 0.62, 5);
    horn.rotateX(Math.PI * 0.5);
    horn.rotateY(side * -0.18);
    horn.translate(side * 0.28, 0.0, 1.42);
    mantaParts.push(horn);
  }
  const mantaTail = new THREE.CylinderGeometry(0.035, 0.006, 2.2, 4);
  mantaTail.rotateX(Math.PI * 0.5);
  mantaTail.translate(0, 0, -2.35);
  mantaParts.push(mantaTail);
  const mantaGeo = mergeSimple(mantaParts);
  const mantaMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying float vWing;
      void main() {
        vec3 p = position;
        float distX = abs(p.x);
        // Real-time sinusoidal pectoral wing undulation: y = A * |x|^1.3 * sin(k*z - w*t)
        p.y += pow(distX, 1.3) * 0.24 * sin(p.z * 1.8 - uTime * 3.4);
        if (p.z < -1.3) {
          p.x += sin(p.z * 2.2 - uTime * 3.4) * (-p.z - 1.3) * 0.14;
        }
        vWing = clamp(distX / 1.8, 0.0, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vWing;
      void main() {
        vec3 col = mix(vec3(0.18, 0.52, 0.68), vec3(0.55, 0.94, 1.0), vWing * 0.75);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  disposables.push(mantaGeo, mantaMat);
  const manta = new THREE.Mesh(mantaGeo, mantaMat);
  group.add(manta);

  // Massive Humpback Whale Breach Splash Plume (110 fine air-dragged sea-spray droplets) + Lingering GLSL Sea-Froth Boil!
  const WHALE_SPRAY_COUNT = 110;
  const sprayGeo = new THREE.IcosahedronGeometry(0.095, 0);
  const sprayMat = new THREE.MeshBasicMaterial({
    color: 0xeaf8ff,
    transparent: true,
    opacity: 0.88,
  });
  const whaleSprayMesh = new THREE.InstancedMesh(
    sprayGeo,
    sprayMat,
    WHALE_SPRAY_COUNT,
  );
  whaleSprayMesh.visible = false;
  whaleSprayMesh.frustumCulled = false;
  group.add(whaleSprayMesh);
  disposables.push(sprayGeo, sprayMat);

  const spraySeeds: {
    vx: number;
    vy: number;
    vz: number;
    ox: number;
    oz: number;
    size: number;
  }[] = [];
  for (let i = 0; i < WHALE_SPRAY_COUNT; i++) {
    const a = (i / WHALE_SPRAY_COUNT) * Math.PI * 2 + (i % 3) * 0.27;
    const isCore = i % 3 === 0;
    const spd = isCore ? 2.2 + (i % 5) * 0.55 : 4.2 + (i % 7) * 0.72;
    spraySeeds.push({
      vx: Math.cos(a) * spd,
      vy: isCore ? 8.2 + (i % 4) * 1.15 : 5.4 + (i % 5) * 0.95,
      vz: Math.sin(a) * spd,
      ox: Math.cos(a) * (isCore ? 0.9 : 2.1),
      oz: Math.sin(a) * (isCore ? 0.9 : 2.1),
      size: isCore ? 1.35 : 0.75 + (i % 4) * 0.25,
    });
  }

  // Lingering whitewater froth boil + twin expanding foam rings on ocean surface (r(t) = r0 + c*sqrt(t))
  const frothGeo = new THREE.PlaneGeometry(24, 24, 1, 1);
  frothGeo.rotateX(-Math.PI * 0.5);
  const frothMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uAge: { value: 99 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uAge;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        if (uAge > 7.2) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        // Expanding diffusive whitewater boil: r_boil(t) = 0.24 + 0.28 * sqrt(t)
        float boilR = clamp(0.24 + 0.28 * sqrt(max(0.0, uAge)), 0.0, 0.96);
        float n1 = vnoise(p * 7.5 + vec2(uTime * 0.45, -uTime * 0.32));
        float n2 = vnoise(p * 16.0 - vec2(uTime * 0.7, uTime * 0.55));
        float lace = n1 * 0.62 + n2 * 0.38;

        // Inner churning froth boil + two crisp expanding foam rings
        float boilMask = smoothstep(boilR, boilR * 0.28, r) * smoothstep(0.32, 0.74, lace);
        float ring1R = clamp(0.18 + uAge * 0.14, 0.0, 0.96);
        float ring2R = clamp(0.08 + uAge * 0.095, 0.0, 0.94);
        float ring1 = exp(-pow((r - ring1R) / 0.055, 2.0)) * (0.55 + 0.45 * lace);
        float ring2 = exp(-pow((r - ring2R) / 0.042, 2.0)) * (0.45 + 0.55 * n2);

        float fade = smoothstep(0.0, 0.22, uAge) * (1.0 - smoothstep(3.2, 7.0, uAge));
        float alpha = clamp((boilMask * 0.92 + ring1 * 0.85 + ring2 * 0.65) * fade, 0.0, 0.95);
        if (alpha < 0.03) discard;

        vec3 frothCol = mix(vec3(0.68, 0.90, 0.98), vec3(0.96, 0.99, 1.0), lace);
        gl_FragColor = vec4(frothCol, alpha);
      }
    `,
  });
  const whaleFrothMesh = new THREE.Mesh(frothGeo, frothMat);
  whaleFrothMesh.visible = false;
  group.add(whaleFrothMesh);
  disposables.push(frothGeo, frothMat);

  let whaleCycle = 14 + Math.random() * 14;
  let whaleExitSplashed = false;
  let whaleReentrySplashed = false;
  let whaleSplashAge = 99;
  const whaleSplashPos = new THREE.Vector3();
  const sprayDummy = new THREE.Object3D();

  const triggerWhalePlume = (x: number, y: number, z: number) => {
    whaleSplashAge = 0;
    whaleSplashPos.set(x, y, z);
    whaleFrothMesh.position.set(x, y + 0.12, z);
    whaleFrothMesh.visible = true;
    whaleSprayMesh.visible = true;
  };

  const update = (
    elapsed: number,
    delta: number,
    cameraPos: THREE.Vector3,
    onWhaleSong?: () => void,
    onWhaleSplash?: (x: number, y: number, z: number, scale: number) => void,
  ) => {
    marineUniforms.uTime.value = elapsed;

    const nearOcean = cameraPos.distanceToSquared(oceanCenter) < 95 * 95;
    if (nearOcean) {
      // Ballistic humpback whale breach arc with rolled splash-down re-entry & massive froth plume!
      whaleCycle -= delta;
      if (whaleCycle <= -4.5) {
        whaleCycle = 34 + Math.random() * 28;
        whaleExitSplashed = false;
        whaleReentrySplashed = false;
      }
      if (whaleCycle <= 0 && whaleCycle > -4.5) {
        const t = -whaleCycle / 4.5; // 0..1
        if (t < 0.04 && onWhaleSong && Math.random() < 0.25) onWhaleSong();
        const wx = oceanCenter.x + 8 + Math.cos(elapsed * 0.1) * 5;
        const wz = oceanCenter.z - 6 + t * 12;
        const yArc = Math.sin(t * Math.PI) * 9.5 - 2.6;
        whale.position.set(wx, oceanCenter.y + yArc, wz);
        whale.rotation.x = -(0.5 - t) * 1.48;
        whale.rotation.z = Math.sin(t * Math.PI) * 0.65;
        whale.visible = true;

        // Stage 1: Breach exit spray collar as whale bursts through surface
        if (!whaleExitSplashed && t >= 0.08) {
          whaleExitSplashed = true;
          if (onWhaleSplash) onWhaleSplash(wx, oceanCenter.y, wz, 1.85);
        }
        // Stage 2: Massive re-entry crash plume + towering ballistic spray + lingering sea froth!
        if (!whaleReentrySplashed && t >= 0.84) {
          whaleReentrySplashed = true;
          triggerWhalePlume(wx, oceanCenter.y, wz);
          if (onWhaleSplash) onWhaleSplash(wx, oceanCenter.y, wz, 3.2);
        }
      } else {
        whale.visible = false;
      }

      // Update ballistic 48-droplet whale splash plume & lingering GLSL sea froth boil
      if (whaleSplashAge < 7.2) {
        whaleSplashAge += delta;
        frothMat.uniforms.uTime.value = elapsed;
        frothMat.uniforms.uAge.value = whaleSplashAge;
        const sprayDone = whaleSplashAge > 2.4;
        whaleSprayMesh.visible = !sprayDone;
        if (!sprayDone) {
          const st = whaleSplashAge;
          const g = 9.0;
          const dragK = 0.65;
          const dragPos = (1 - Math.exp(-dragK * st)) / dragK;
          const fadeScale = Math.max(0.01, 1 - st / 2.4);
          for (let i = 0; i < WHALE_SPRAY_COUNT; i++) {
            const sd = spraySeeds[i];
            const px = whaleSplashPos.x + sd.ox + sd.vx * dragPos;
            const py = Math.max(
              whaleSplashPos.y - 0.25,
              whaleSplashPos.y + sd.vy * st - 0.5 * g * st * st,
            );
            const pz = whaleSplashPos.z + sd.oz + sd.vz * dragPos;
            sprayDummy.position.set(px, py, pz);
            sprayDummy.scale.setScalar(sd.size * (0.4 + fadeScale * 0.72));
            sprayDummy.updateMatrix();
            whaleSprayMesh.setMatrixAt(i, sprayDummy.matrix);
          }
          whaleSprayMesh.instanceMatrix.needsUpdate = true;
        }
      } else {
        whaleSprayMesh.visible = false;
        whaleFrothMesh.visible = false;
      }

      // Synchronized porpoising dolphin pod (velocity-aligned pitch + lateral pod stagger)
      for (let i = 0; i < dolphins.length; i++) {
        const ph = elapsed * 0.95 + i * 0.75;
        const angle = elapsed * 0.22 + i * 0.38;
        const r = 13 + (i % 2) * 3.5;
        const leap = Math.max(-1.6, Math.sin(ph * 1.8) * 2.4 - 0.5);
        const vy = Math.cos(ph * 1.8) * 2.4 * 1.8;
        dolphins[i].position.set(
          oceanCenter.x + Math.cos(angle) * r,
          oceanCenter.y + leap,
          oceanCenter.z + Math.sin(angle) * r,
        );
        dolphins[i].rotation.y = -angle;
        dolphins[i].rotation.x = -Math.atan2(vy, 4.2) * 0.75;
        dolphins[i].rotation.z = Math.sin(ph * 0.9) * 0.18;
      }

      // Dynamic-soaring albatross & seagulls (Lissajous wave-trough S-glides + skewed beats + body heave)
      for (let i = 0; i < seabirds.length; i++) {
        const sb = seabirds[i];
        const spd = 0.25 + i * 0.032;
        const a = elapsed * spd + i * 1.3;
        const r = 16 + i * 4.5;
        const x = oceanCenter.x + Math.cos(a) * r + Math.sin(a * 0.6) * 5.2;
        const z = oceanCenter.z + Math.sin(a) * r * 0.88;
        const swoopY = 2.6 + i * 1.4 + Math.sin(a * 2.0) * 3.4;
        const vx = -Math.sin(a) * r * spd + Math.cos(a * 0.6) * 3.12 * spd;
        const vz = Math.cos(a) * r * 0.88 * spd;
        const vy = Math.cos(a * 2.0) * 6.8 * spd;
        const flapEnv =
          Math.max(0, Math.sin(elapsed * 0.45 + i * 2.1) - 0.65) * 2.85;
        const bPhi = elapsed * 5.2 + i;
        const heave = -Math.sin(bPhi) * 0.07 * flapEnv;
        sb.group.position.set(x, oceanCenter.y + swoopY + heave, z);
        sb.group.rotation.y = Math.atan2(vx, vz);
        sb.group.rotation.x =
          -Math.atan2(vy, Math.max(0.5, Math.hypot(vx, vz))) * 0.55;
        sb.group.rotation.z = Math.cos(a * 2.0) * 0.52;
        const wingAngle =
          0.08 + Math.sin(bPhi + 0.34 * Math.sin(bPhi)) * 0.34 * flapEnv;
        sb.leftWing.rotation.z = wingAngle;
        sb.rightWing.rotation.z = -wingAngle;
      }
    }

    // Pulsating moon jellyfish + banking manta ray in Coral Lagoon
    if (cameraPos.distanceToSquared(lagoonCenter) < 85 * 85) {
      for (let i = 0; i < jellies.length; i++) {
        const jetPulse = Math.max(0, Math.sin(elapsed * 2.4 + i * 0.9));
        jellies[i].position.y =
          lagoonCenter.y +
          1.2 +
          Math.sin(elapsed * 0.55 + i) * 0.85 +
          jetPulse * 0.12;
        jellies[i].rotation.z = Math.sin(elapsed * 0.7 + i) * 0.12;
      }
      mantaMat.uniforms.uTime.value = elapsed;
      const ma = elapsed * 0.22;
      manta.position.set(
        lagoonCenter.x + Math.cos(ma) * 11.5,
        lagoonCenter.y + 0.55 + Math.sin(elapsed * 1.1) * 0.35,
        lagoonCenter.z + Math.sin(ma) * 11.5,
      );
      manta.rotation.y = -ma;
      manta.rotation.z = 0.24 + Math.sin(elapsed * 1.2) * 0.14;
    }
  };

  return {
    group,
    update,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
