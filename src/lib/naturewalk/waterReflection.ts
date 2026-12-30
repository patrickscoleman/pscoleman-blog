import * as THREE from 'three';

/**
 * 1. PLANAR MIRRORED FRESNEL WATER (The Cypress Bayou)
 * Renders a lightweight half-resolution mirrored reflection pass of the moon,
 * Spanish moss, cypress silhouettes, fireflies, and rare psychedelic skyscapes,
 * distorted by organic ripples and blended via Schlick Fresnel.
 */
export class PlanarWaterMirror {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;
  readonly renderTarget: THREE.WebGLRenderTarget;

  private mirrorCamera = new THREE.PerspectiveCamera();
  private textureMatrix = new THREE.Matrix4();
  private lookDirTmp = new THREE.Vector3();
  private targetTmp = new THREE.Vector3();
  private waterY: number;
  private frameCounter = 0;

  constructor(center: THREE.Vector3, radius = 16.5) {
    this.waterY = center.y;

    // 256x256 is plenty once passed through the ASCII grid — ~55% lower GPU fill cost
    this.renderTarget = new THREE.WebGLRenderTarget(256, 256, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });

    const geo = new THREE.CircleGeometry(radius, 40);
    geo.rotateX(-Math.PI / 2);

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: {
        tReflection: { value: this.renderTarget.texture },
        uTextureMatrix: { value: this.textureMatrix },
        uTime: { value: 0 },
        uDeepColor: { value: new THREE.Color(0x0b1c1c) },
        uTanninColor: { value: new THREE.Color(0x1b342d) },
      },
      vertexShader: /* glsl */ `
        uniform mat4 uTextureMatrix;
        varying vec4 vReflUv;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vReflUv = uTextureMatrix * wp;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tReflection;
        uniform float uTime;
        uniform vec3 uDeepColor;
        uniform vec3 uTanninColor;
        varying vec4 vReflUv;
        varying vec3 vWorldPos;

        void main() {
          vec2 projUv = vReflUv.xy / max(0.0001, vReflUv.w);
          // Organic slow swamp ripple distortion
          float r1 = sin(vWorldPos.x * 1.4 + uTime * 1.2) * cos(vWorldPos.z * 1.2 - uTime * 0.9);
          float r2 = sin((vWorldPos.x - vWorldPos.z) * 2.2 + uTime * 1.7);
          vec2 ripple = vec2(r1, r2) * 0.012;

          vec3 refl = texture2D(tReflection, clamp(projUv + ripple, 0.01, 0.99)).rgb;

          // Schlick Fresnel approximation: grazing view angles reflect strongly
          vec3 V = normalize(cameraPosition - vWorldPos);
          float cosTheta = clamp(V.y, 0.0, 1.0);
          float fresnel = 0.08 + 0.92 * pow(1.0 - cosTheta, 4.2);

          vec3 waterBase = mix(uDeepColor, uTanninColor, 0.4 + 0.3 * r1);
          vec3 finalCol = mix(waterBase, refl * 1.18, clamp(fresnel * 0.88 + 0.14, 0.0, 0.92));

          gl_FragColor = vec4(finalCol, 0.95);
        }
      `,
    });

    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.position.copy(center);
    this.mesh.receiveShadow = true;
  }

  /** Renders the mirrored planar reflection at 30Hz (every 2nd frame) when near the Bayou */
  renderReflection(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    mainCamera: THREE.PerspectiveCamera,
    elapsed: number,
  ) {
    this.material.uniforms.uTime.value = elapsed;
    if (mainCamera.position.distanceToSquared(this.mesh.position) > 55 * 55) {
      return;
    }
    this.frameCounter++;
    if (this.frameCounter % 2 !== 0) return;

    // Mirror camera position & look direction across y = waterY (zero allocations)
    this.mirrorCamera.copy(mainCamera);
    this.mirrorCamera.position.y = 2 * this.waterY - mainCamera.position.y;

    this.lookDirTmp.set(0, 0, -1).applyQuaternion(mainCamera.quaternion);
    this.lookDirTmp.y = -this.lookDirTmp.y;
    this.targetTmp.copy(this.mirrorCamera.position).add(this.lookDirTmp);
    this.mirrorCamera.up.set(0, -1, 0);
    this.mirrorCamera.lookAt(this.targetTmp);
    this.mirrorCamera.updateMatrixWorld();
    this.mirrorCamera.updateProjectionMatrix();

    this.textureMatrix.set(
      0.5,
      0.0,
      0.0,
      0.5,
      0.0,
      0.5,
      0.0,
      0.5,
      0.0,
      0.0,
      0.5,
      0.5,
      0.0,
      0.0,
      0.0,
      1.0,
    );
    this.textureMatrix.multiply(this.mirrorCamera.projectionMatrix);
    this.textureMatrix.multiply(this.mirrorCamera.matrixWorldInverse);

    const prevTarget = renderer.getRenderTarget();
    const prevShadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    this.mesh.visible = false;
    renderer.setRenderTarget(this.renderTarget);
    renderer.render(scene, this.mirrorCamera);
    renderer.setRenderTarget(prevTarget);
    this.mesh.visible = true;
    renderer.shadowMap.autoUpdate = prevShadows;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.renderTarget.dispose();
  }
}

/**
 * 2. MULTI-DIRECTIONAL GERSTNER TROCHOIDAL WAVE OCEAN (Moonlit Cove Beach)
 * Displaces vertices both horizontally & vertically via 4 superposed Gerstner waves,
 * computing cresting white seafoam & Fresnel moon-glitter across the rolling swells.
 */
export function createGerstnerOceanMesh(center: THREE.Vector3): {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  dispose: () => void;
} {
  const geo = new THREE.PlaneGeometry(58, 58, 72, 72);
  geo.rotateX(-Math.PI / 2);

  const material = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uMoonDir: { value: new THREE.Vector3(0.48, 0.76, -0.4).normalize() },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vCrest;

      void addGerstner(
        vec2 p, vec2 dir, float steepness, float wavelength, float speed,
        inout vec3 disp, inout vec3 tangent, inout vec3 binormal
      ) {
        float k = 6.2831853 / wavelength;
        float c = sqrt(9.81 / k) * speed;
        vec2 d = normalize(dir);
        float f = k * (dot(d, p) - c * uTime);
        float a = steepness / k;

        disp.x += d.x * (a * cos(f));
        disp.y += a * sin(f);
        disp.z += d.y * (a * cos(f));

        tangent += vec3(
          -d.x * d.x * (steepness * sin(f)),
          d.x * (steepness * cos(f)),
          -d.x * d.y * (steepness * sin(f))
        );
        binormal += vec3(
          -d.x * d.y * (steepness * sin(f)),
          d.y * (steepness * cos(f)),
          -d.y * d.y * (steepness * sin(f))
        );
      }

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec3 disp = vec3(0.0);
        vec3 T = vec3(1.0, 0.0, 0.0);
        vec3 B = vec3(0.0, 0.0, 1.0);

        addGerstner(wp.xz, vec2(0.85, -0.52), 0.24, 14.0, 0.65, disp, T, B);
        addGerstner(wp.xz, vec2(0.42, 0.90),  0.18, 9.5,  0.75, disp, T, B);
        addGerstner(wp.xz, vec2(-0.6, 0.80),  0.14, 6.2,  0.85, disp, T, B);
        addGerstner(wp.xz, vec2(0.95, 0.25),  0.10, 4.1,  0.95, disp, T, B);

        wp.xyz += disp;
        vWorldPos = wp.xyz;
        vNormal = normalize(cross(B, T));
        vCrest = smoothstep(0.18, 0.72, disp.y);

        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uMoonDir;
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vCrest;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 H = normalize(V + uMoonDir);

        // Schlick Fresnel + moonlit specular glitter
        float fresnel = 0.05 + 0.95 * pow(1.0 - max(dot(N, V), 0.0), 4.5);
        float spec = pow(max(dot(N, H), 0.0), 42.0) * 1.45;

        vec3 deepIndigo = vec3(0.05, 0.14, 0.26);
        vec3 shallowTeal = vec3(0.14, 0.34, 0.46);
        vec3 skyRefl = vec3(0.32, 0.48, 0.62);
        vec3 foamCol = vec3(0.84, 0.92, 0.96);

        vec3 water = mix(deepIndigo, shallowTeal, 0.35 + 0.65 * vCrest);
        water = mix(water, skyRefl, fresnel * 0.72);
        water += vec3(0.95, 0.96, 0.88) * spec;

        // Breaking crest seafoam lace + shear-triggered bioluminescent plankton glints!
        float foamNoise = sin(vWorldPos.x * 2.5 + uTime) * cos(vWorldPos.z * 2.5 - uTime * 0.8);
        float foamMask = smoothstep(0.58, 0.92, vCrest + foamNoise * 0.16);
        water = mix(water, foamCol, foamMask * 0.72);
        float bioSpark = smoothstep(0.68, 0.95, vCrest) * (0.5 + 0.5 * sin(vWorldPos.x * 5.0 + vWorldPos.z * 4.0 - uTime * 4.2));
        water += vec3(0.18, 0.92, 1.0) * bioSpark * 0.75;

        gl_FragColor = vec4(water, 0.96);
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
 * 3. NON-NEWTONIAN BINGHAM-PLASTIC VISCOUS LAVA FLOW (Obsidian Caldera)
 * Models Poiseuille parabolic channel velocity v(r) ~ 1 - (r/R)^n, curl-advected
 * pahoehoe shear folds, and Blackbody thermal glow beneath cooling basalt crust plates.
 */
export function createBinghamLavaMesh(center: THREE.Vector3): {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  dispose: () => void;
} {
  // Wider glowing magma pool & fissure bed so Obsidian Caldera reads unmistakably volcanic!
  const geo = new THREE.CircleGeometry(18.5, 48);
  geo.rotateX(-Math.PI / 2);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vLocalPos;
      void main() {
        vLocalPos = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vLocalPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p *= 2.05;
          a *= 0.5;
        }
        return v;
      }

      // Luminous Blackbody thermal ramp: dark basalt crust -> vivid crimson -> molten orange -> white-yellow
      vec3 blackbody(float temp) {
        vec3 crust = vec3(0.10, 0.04, 0.04);
        vec3 crimson = vec3(0.88, 0.14, 0.04);
        vec3 molten = vec3(1.0, 0.52, 0.08);
        vec3 incand = vec3(1.0, 0.96, 0.65);

        vec3 c = mix(crust, crimson, smoothstep(0.18, 0.42, temp));
        c = mix(c, molten, smoothstep(0.40, 0.70, temp));
        c = mix(c, incand, smoothstep(0.68, 0.94, temp));
        return c * 1.35;
      }

      void main() {
        float rNorm = clamp(length(vLocalPos) / 18.5, 0.0, 1.0);
        // Bingham-plastic / Poiseuille parabolic velocity profile: v(r) ~ 1 - (r/R)^n
        float flowVel = pow(1.0 - rNorm * rNorm, 1.25);

        vec2 p = vLocalPos * 0.22;
        vec2 advected = p + vec2(uTime * 0.22 * flowVel, sin(p.x * 1.3 - uTime * 0.24) * 0.4);
        float warpX = fbm(advected + vec2(1.7, -2.3));
        float warpY = fbm(advected + vec2(-3.1, 4.2));
        float magmaField = fbm(advected + vec2(warpX, warpY) * 1.55);

        float temperature = clamp(magmaField * 1.28 * (0.55 + 0.55 * flowVel), 0.0, 1.0);
        vec3 col = blackbody(temperature);

        gl_FragColor = vec4(col, 1.0);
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
 * 4. REALISTIC MULTI-LAYERED BUOYANT FIRE + BILLOWING VOLUMETRIC SMOKE + SPARKS
 * Models turbulent Navier-Stokes buoyant convection + 2D curl-noise vortex shedding:
 *   dT/dt + (u·∇)T = κ∇²T - λT,  u = ∇×Ψ + β·T·ŷ + u_wind
 * Paired with expanding Karman-vortex smoke columns & spiralling incandescent sparks.
 */
export function createVolcanicFlamePlumes(
  ventPositions: THREE.Vector3[],
  scale = 1.0,
): {
  group: THREE.Group;
  material: THREE.ShaderMaterial;
  smokeMaterial: THREE.ShaderMaterial;
  update: (
    elapsed: number,
    delta: number,
    windX: number,
    windZ: number,
  ) => void;
  dispose: () => void;
} {
  const group = new THREE.Group();

  // --- LAYER 1: SHARP-SILHOUETTE JAGGED MULTI-TONGUE FLAMES (ASCII-Readable!) ---
  const flameGeo = new THREE.PlaneGeometry(2.1 * scale, 5.2 * scale, 1, 1);
  flameGeo.translate(0, 2.5 * scale, 0);

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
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
      uniform float uWindBend;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p = rot * p * 2.04;
          a *= 0.5;
        }
        return v;
      }

      // 2D finite-difference curl of scalar streamfunction Ψ
      vec2 curlNoise(vec2 p) {
        float e = 0.06;
        float dPsiDy = (fbm(p + vec2(0.0, e)) - fbm(p - vec2(0.0, e))) / (2.0 * e);
        float dPsiDx = (fbm(p + vec2(e, 0.0)) - fbm(p - vec2(e, 0.0))) / (2.0 * e);
        return vec2(dPsiDy, -dPsiDx);
      }

      void main() {
        vec2 uv = vUv;
        // Lean flame smoothly with shared OU wind gust
        float bend = uWindBend * uv.y * uv.y * 0.22;
        float cx = uv.x - 0.5 - bend;

        // High-frequency jagged flame licks breaking the silhouette into crisp ASCII tips (^ / \ ! *)
        vec2 sampleP = vec2(cx * 4.4, uv.y * 3.8 - uTime * 3.4);
        vec2 curl = curlNoise(sampleP) * (0.16 + 0.38 * uv.y);
        float turb = fbm(sampleP * 1.65 + curl * 2.5);
        float jagged = fbm(vec2((cx + curl.x * 0.7) * 7.8, uv.y * 5.6 - uTime * 5.2));

        // Narrow dancing flame tongues + incandescent base oxidation core
        float coneWidth = mix(0.36, 0.04, pow(uv.y, 0.75));
        float dist = abs(cx + curl.x * 0.28);
        float coreMask = smoothstep(coneWidth, 0.0, dist) * exp(-uv.y * 1.45);
        float tongueMask = smoothstep(coneWidth * 1.45, 0.0, dist) * smoothstep(0.46, 0.84, jagged) * exp(-uv.y * 0.85);

        float baseFade = smoothstep(0.0, 0.07, uv.y);
        float temp = clamp((coreMask * (0.62 + turb * 0.95) + tongueMask * 0.78) * baseFade, 0.0, 1.0);
        if (temp < 0.08) discard;

        // True thermal ramp: blue-white base oxidation core -> bright gold -> vivid orange -> deep crimson tips
        vec3 crimson = vec3(0.88, 0.12, 0.02);
        vec3 orange = vec3(1.0, 0.44, 0.05);
        vec3 gold = vec3(1.0, 0.88, 0.36);
        vec3 blueWhite = vec3(0.92, 0.96, 1.0);

        vec3 col = mix(crimson, orange, smoothstep(0.12, 0.44, temp));
        col = mix(col, gold, smoothstep(0.44, 0.74, temp));
        float baseCore = smoothstep(0.24, 0.04, uv.y) * smoothstep(0.65, 0.92, temp);
        col = mix(col, blueWhite, baseCore * 0.75);

        gl_FragColor = vec4(col * 1.48, temp * 0.95);
      }
    `,
  });

  // --- LAYER 2: BILLOWING VOLUMETRIC RISING SMOKE PLUMES ---
  const smokeGeo = new THREE.PlaneGeometry(4.6 * scale, 10.5 * scale, 1, 1);
  smokeGeo.translate(0, 6.2 * scale, 0);

  const smokeMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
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
      uniform float uWindBend;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p = rot * p * 2.02;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 uv = vUv;
        // Expanding buoyant smoke plume with Karman vortex sway + wind drift
        float karman = sin(uv.y * 5.2 - uTime * 1.35) * 0.07 * uv.y;
        float bend = uWindBend * pow(uv.y, 1.35) * 0.32;
        float cx = uv.x - 0.5 - bend - karman;

        // Radius expands as smoke cools: r(y) = r0 * (1 + alpha * y)
        float radius = mix(0.18, 0.48, pow(uv.y, 0.72));
        float radial = smoothstep(radius, 0.0, abs(cx));

        float billow = fbm(vec2(cx * 3.8 + uTime * 0.14, uv.y * 3.6 - uTime * 0.85));
        float wisps = fbm(vec2(cx * 6.5 - uTime * 0.22, uv.y * 5.2 - uTime * 1.25));
        float density = radial * smoothstep(0.28, 0.78, billow * 0.68 + wisps * 0.42);
        density *= smoothstep(0.0, 0.18, uv.y) * smoothstep(1.0, 0.35, uv.y);

        if (density < 0.03) discard;

        // Distinct high-contrast dark-charcoal smoke billowing leeward above flames
        vec3 emberUnderlit = vec3(0.46, 0.22, 0.12);
        vec3 coolSmoke = vec3(0.24, 0.27, 0.31);
        vec3 col = mix(emberUnderlit, coolSmoke, smoothstep(0.08, 0.42, uv.y));
        col += vec3(0.12, 0.14, 0.17) * wisps;

        gl_FragColor = vec4(col, density * 0.72);
      }
    `,
  });

  // 3-way 60° star-crossed ribbons for true volumetric look from every camera angle
  for (const pos of ventPositions) {
    for (let k = 0; k < 3; k++) {
      const ang = (k / 3) * Math.PI;
      const fMesh = new THREE.Mesh(flameGeo, material);
      fMesh.position.copy(pos);
      fMesh.rotation.y = ang;
      const sMesh = new THREE.Mesh(smokeGeo, smokeMaterial);
      sMesh.position.copy(pos);
      sMesh.rotation.y = ang + 0.35;
      group.add(fMesh, sMesh);
    }
  }

  // --- LAYER 3: SPIRALLING RISING SPARKS ---
  const sparksPerVent = 14;
  const totalSparks = ventPositions.length * sparksPerVent;
  const sparkPos = new Float32Array(totalSparks * 3);
  const sparkMeta = new Float32Array(totalSparks * 3); // [ventIdx, age01, phase]
  for (let v = 0; v < ventPositions.length; v++) {
    for (let s = 0; s < sparksPerVent; s++) {
      const idx = v * sparksPerVent + s;
      sparkMeta[idx * 3] = v;
      sparkMeta[idx * 3 + 1] = Math.random();
      sparkMeta[idx * 3 + 2] = Math.random() * Math.PI * 2;
      sparkPos[idx * 3] = ventPositions[v].x;
      sparkPos[idx * 3 + 1] = ventPositions[v].y;
      sparkPos[idx * 3 + 2] = ventPositions[v].z;
    }
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({
    color: 0xffc45c,
    size: 0.14 * scale,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  group.add(sparks);

  const update = (
    elapsed: number,
    delta: number,
    windX: number,
    windZ: number,
  ) => {
    material.uniforms.uTime.value = elapsed;
    smokeMaterial.uniforms.uTime.value = elapsed;
    const bend = THREE.MathUtils.clamp((windX + windZ * 0.5) * 0.18, -1.2, 1.2);
    material.uniforms.uWindBend.value = bend;
    smokeMaterial.uniforms.uWindBend.value = bend;

    const attr = sparkGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < totalSparks; i++) {
      const vIdx = sparkMeta[i * 3];
      let age = sparkMeta[i * 3 + 1] + delta * (0.28 + (i % 5) * 0.05);
      if (age >= 1.0) age -= 1.0;
      sparkMeta[i * 3 + 1] = age;
      const ph = sparkMeta[i * 3 + 2];
      const base = ventPositions[vIdx];

      const height = age * 7.2 * scale;
      const swirlR = (0.35 + age * 1.45) * scale;
      const sx =
        base.x +
        Math.cos(elapsed * 2.2 + ph + age * 4.5) * swirlR +
        windX * age * 0.35;
      const sy = base.y + 0.4 * scale + height;
      const sz =
        base.z +
        Math.sin(elapsed * 2.0 + ph + age * 4.2) * swirlR +
        windZ * age * 0.35;
      attr.setXYZ(i, sx, sy, sz);
    }
    attr.needsUpdate = true;
  };

  return {
    group,
    material,
    smokeMaterial,
    update,
    dispose: () => {
      flameGeo.dispose();
      smokeGeo.dispose();
      sparkGeo.dispose();
      material.dispose();
      smokeMaterial.dispose();
      sparkMat.dispose();
    },
  };
}

/**
 * 5. VORONOI MIRROR SALT FLATS (Mirror Salt Flats)
 * Hexagonal salt-crust Voronoi polygons beneath a thin reflective rainwater sheet
 * mirroring twinkling starlight & lunar glow via Schlick Fresnel.
 */
export function createMirrorSaltFlatsMesh(center: THREE.Vector3): {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  dispose: () => void;
} {
  const geo = new THREE.CircleGeometry(28, 40);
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

      vec2 hash2(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }

      void main() {
        vec2 p = vWorldPos.xz * 0.55;
        vec2 n = floor(p);
        vec2 f = fract(p);
        float d1 = 8.0, d2 = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = hash2(n + g);
            vec2 r = g + (0.2 + 0.6 * o) - f;
            float d = dot(r, r);
            if (d < d1) { d2 = d1; d1 = d; }
            else if (d < d2) { d2 = d; }
          }
        }
        float edge = smoothstep(0.08, 0.0, sqrt(d2) - sqrt(d1));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = 0.14 + 0.86 * pow(1.0 - max(V.y, 0.0), 3.6);

        // Reflected nocturnal starfield shimmer underfoot
        vec2 starCell = floor(vWorldPos.xz * 2.4);
        float starRoll = hash2(starCell).x;
        float twinkle = 0.5 + 0.5 * sin(uTime * 2.6 + starRoll * 40.0);
        float starRefl = step(0.955, starRoll) * twinkle * 0.85;

        vec3 skyMirror = vec3(0.18, 0.28, 0.42) + vec3(0.75, 0.88, 1.0) * starRefl;
        vec3 saltCrust = vec3(0.68, 0.76, 0.82);
        vec3 col = mix(vec3(0.12, 0.17, 0.24), skyMirror, fresnel);
        col = mix(col, saltCrust, edge * 0.72);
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
 * 6. GEOTHERMAL TRAVERTINE HOT SPRINGS (Geothermal Springs)
 * Stepped turquoise mineral pool with warm buoyant steam glow.
 */
export function createGeothermalSpringsMesh(center: THREE.Vector3): {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  dispose: () => void;
} {
  const geo = new THREE.CircleGeometry(14.5, 36);
  geo.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vLocal;
      void main() {
        vLocal = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vLocal;
      void main() {
        float r = length(vLocal) / 14.5;
        float ring = fract(r * 3.5 + sin(atan(vLocal.y, vLocal.x) * 5.0) * 0.08);
        float rim = smoothstep(0.09, 0.0, abs(ring - 0.85));
        float ripple = 0.5 + 0.5 * sin(r * 18.0 - uTime * 2.2);
        vec3 deepTurq = vec3(0.08, 0.52, 0.58);
        vec3 glowCyan = vec3(0.32, 0.92, 0.86);
        vec3 travertine = vec3(0.76, 0.72, 0.62);
        vec3 col = mix(deepTurq, glowCyan, (1.0 - r * 0.6) * (0.55 + 0.45 * ripple));
        col = mix(col, travertine, rim * 0.82);
        float alpha = smoothstep(1.0, 0.82, r) * 0.94;
        gl_FragColor = vec4(col, alpha);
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
 * 7. UNDULATING NOCTURNAL CLOUD SEA (Cloud-Sea Overlook)
 * Advected billowing cloud blanket below the high alpine overlook ridge.
 */
export function createCloudSeaMesh(center: THREE.Vector3): {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  dispose: () => void;
} {
  const geo = new THREE.PlaneGeometry(96, 96, 48, 48);
  geo.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying float vCrest;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w1 = sin(wp.x * 0.11 - uTime * 0.35) * cos(wp.z * 0.09 + uTime * 0.22);
        float w2 = sin((wp.x + wp.z) * 0.18 - uTime * 0.52) * 0.5;
        float h = (w1 + w2) * 1.45;
        wp.y += h;
        vCrest = clamp(0.5 + h * 0.35, 0.0, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vCrest;
      void main() {
        vec3 trough = vec3(0.16, 0.24, 0.36);
        vec3 crest = vec3(0.76, 0.86, 0.96);
        vec3 col = mix(trough, crest, smoothstep(0.18, 0.88, vCrest));
        gl_FragColor = vec4(col, 0.84);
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
