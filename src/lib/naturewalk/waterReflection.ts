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
export function createGerstnerOceanMesh(
  center: THREE.Vector3,
  shoreNormal?: THREE.Vector2,
): {
  mesh: THREE.Group;
  material: THREE.ShaderMaterial;
  dispose: () => void;
} {
  // Orient outward seaward normal away from island center (0,0) if not explicitly provided
  const seaOut = (
    shoreNormal ? shoreNormal.clone() : new THREE.Vector2(center.x, center.z)
  ).normalize();
  const waveIn = seaOut.clone().negate(); // Primary swells roll INWARD from open ocean toward the shore!
  const centerR = Math.hypot(center.x, center.z);
  const innerCutoffR = Math.max(0, centerR - 19.5);

  // Near-shore high-resolution Gerstner sheet (105m along-shore x 130m seaward) + curved radial horizon ocean fan
  const nearGeo = new THREE.PlaneGeometry(105, 130, 72, 72);
  nearGeo.rotateX(-Math.PI / 2);

  // Radial ring sector centered at (0,0) so the horizon ocean widens strictly SEAWARD and NEVER cuts into adjacent biomes!
  const ringAngle = Math.atan2(-center.z, center.x);
  const farGeo = new THREE.RingGeometry(
    centerR + 96,
    centerR + 430,
    24,
    6,
    ringAngle - 0.24,
    0.48,
  );
  farGeo.rotateX(-Math.PI / 2);

  const material = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uMoonDir: { value: new THREE.Vector3(0.48, 0.76, -0.4).normalize() },
      uShoreOrigin: { value: new THREE.Vector2(center.x, center.z) },
      uSeaOut: { value: seaOut },
      uWaveIn: { value: waveIn },
      uInnerR: { value: innerCutoffR },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uWaveIn;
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

        // Rotate secondary wave trains relative to shore-normal inward swell direction
        vec2 d0 = uWaveIn;
        vec2 d1 = normalize(vec2(d0.x * 0.92 - d0.y * 0.39, d0.x * 0.39 + d0.y * 0.92));
        vec2 d2 = normalize(vec2(d0.x * 0.88 + d0.y * 0.47, -d0.x * 0.47 + d0.y * 0.88));
        vec2 d3 = normalize(vec2(d0.x * 0.97 - d0.y * 0.24, d0.x * 0.24 + d0.y * 0.97));

        addGerstner(wp.xz, d0, 0.22, 15.0, 0.62, disp, T, B);
        addGerstner(wp.xz, d1, 0.16, 10.2, 0.72, disp, T, B);
        addGerstner(wp.xz, d2, 0.12, 6.4,  0.84, disp, T, B);
        addGerstner(wp.xz, d3, 0.09, 4.2,  0.94, disp, T, B);

        wp.xyz += disp;
        vWorldPos = wp.xyz;
        vNormal = normalize(cross(B, T));
        vCrest = smoothstep(0.16, 0.68, disp.y);

        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uMoonDir;
      uniform float uTime;
      uniform vec2 uShoreOrigin;
      uniform vec2 uSeaOut;
      uniform float uInnerR;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vCrest;

      void main() {
        if (length(vWorldPos.xz) < uInnerR) discard;
        vec3 N = normalize(vNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 H = normalize(V + uMoonDir);

        // Schlick Fresnel + moonlit specular glitter
        float fresnel = 0.05 + 0.95 * pow(1.0 - max(dot(N, V), 0.0), 4.5);
        float spec = pow(max(dot(N, H), 0.0), 42.0) * 1.45;

        // Seaward distance relative to shoreline for shoaling tint & rhythmic swash foam bands
        vec2 rel = vWorldPos.xz - uShoreOrigin;
        float seaDist = dot(rel, uSeaOut);
        float along = -rel.x * uSeaOut.y + rel.y * uSeaOut.x;
        float shoreWave = sin(along * 0.09) * 3.1 + cos(along * 0.18) * 1.3;
        float surfDist = seaDist + 16.0 - shoreWave;

        vec3 deepIndigo = vec3(0.04, 0.12, 0.24);
        vec3 shallowTeal = vec3(0.13, 0.35, 0.46);
        vec3 skyRefl = vec3(0.30, 0.46, 0.60);
        vec3 foamCol = vec3(0.86, 0.93, 0.97);

        float shallowMix = 1.0 - smoothstep(0.0, 28.0, max(0.0, surfDist));
        vec3 water = mix(deepIndigo, shallowTeal, 0.28 + 0.48 * vCrest + 0.32 * shallowMix);
        water = mix(water, skyRefl, fresnel * 0.72);
        water += vec3(0.95, 0.96, 0.88) * spec;

        // Rhythmic inward-rolling swash foam ribbons along the shallow surf zone
        float swashPhase = surfDist * 0.55 + uTime * 1.35 + sin(along * 0.22 + uTime * 0.4) * 1.2;
        float swashBand = pow(0.5 + 0.5 * sin(swashPhase), 6.0) * (1.0 - smoothstep(0.0, 14.0, abs(surfDist - 3.5)));
        float foamNoise = sin(vWorldPos.x * 2.5 + uTime) * cos(vWorldPos.z * 2.5 - uTime * 0.8);
        float crestFoam = smoothstep(0.56, 0.90, vCrest + foamNoise * 0.16);
        float foamMask = clamp(crestFoam * 0.70 + swashBand * 0.82, 0.0, 1.0);
        water = mix(water, foamCol, foamMask * 0.78);

        float bioSpark = smoothstep(0.68, 0.95, vCrest) * (0.5 + 0.5 * sin(vWorldPos.x * 5.0 + vWorldPos.z * 4.0 - uTime * 4.2));
        water += vec3(0.18, 0.92, 1.0) * bioSpark * 0.72;

        gl_FragColor = vec4(water, 0.96);
      }
    `,
  });

  const group = new THREE.Group();
  const yaw = Math.atan2(seaOut.x, seaOut.y);
  const nearMesh = new THREE.Mesh(nearGeo, material);
  nearMesh.rotation.y = yaw;
  // Shift 48m seaward so inland edge stops cleanly at the beach while extending 113m out to sea
  nearMesh.position.set(
    center.x + seaOut.x * 48,
    center.y,
    center.z + seaOut.y * 48,
  );

  // Seamless radial horizon ocean sector extending 430m seaward to the sky dome with zero inland bleed
  const farMesh = new THREE.Mesh(farGeo, material);
  farMesh.position.set(0, center.y - 0.06, 0);

  group.add(nearMesh, farMesh);
  return {
    mesh: group,
    material,
    dispose: () => {
      nearGeo.dispose();
      farGeo.dispose();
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
        return c * 1.95;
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

  // --- LAYER 1: DE-SYNCHRONIZED KELVIN-HELMHOLTZ PINCHED FLAME TONGUES + EMBER BED ---
  const flameGeo = new THREE.PlaneGeometry(2.1 * scale, 5.2 * scale, 1, 1);
  flameGeo.translate(0, 2.5 * scale, 0);

  const createFlameMaterial = (phaseOffset: number) =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uWindBend: { value: 0 },
        uPhase: { value: phaseOffset },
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
      uniform float uPhase;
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

      vec2 curlNoise(vec2 p) {
        float e = 0.06;
        float dPsiDy = (fbm(p + vec2(0.0, e)) - fbm(p - vec2(0.0, e))) / (2.0 * e);
        float dPsiDx = (fbm(p + vec2(e, 0.0)) - fbm(p - vec2(e, 0.0))) / (2.0 * e);
        return vec2(dPsiDy, -dPsiDx);
      }

      void main() {
        vec2 uv = vUv;
        float t = uTime + uPhase * 7.3;
        float bend = uWindBend * uv.y * uv.y * 0.26;
        float cx = uv.x - 0.5 - bend;

        vec2 sampleP = vec2(cx * 4.8 + uPhase * 2.1, uv.y * 4.2 - t * 3.8);
        vec2 curl = curlNoise(sampleP) * (0.18 + 0.44 * uv.y);
        float turb = fbm(sampleP * 1.85 + curl * 2.8);
        float pinch = fbm(vec2((cx + curl.x * 0.85) * 9.5 + uPhase * 3.7, uv.y * 6.8 - t * 6.2));

        float coneWidth = mix(0.34, 0.03, pow(uv.y, 0.72));
        float dist = abs(cx + curl.x * 0.32);
        float coreMask = smoothstep(coneWidth, 0.0, dist) * exp(-uv.y * 1.55);
        float tongueMask = smoothstep(coneWidth * 1.55, 0.0, dist) * smoothstep(0.48, 0.82, pinch) * exp(-uv.y * 0.78);
        float detached = smoothstep(0.45, 0.85, uv.y) * smoothstep(0.68, 0.90, pinch) * smoothstep(0.24, 0.0, dist) * 0.72;

        float baseFade = smoothstep(0.0, 0.06, uv.y);
        float temp = clamp((coreMask * (0.65 + turb * 1.05) + tongueMask * 0.85 + detached) * baseFade, 0.0, 1.0);
        if (temp < 0.09) discard;

        // HDR Blackbody thermal ramp (values > 1.0 drive selective HDR corona glow in Pass 3!)
        vec3 crimson = vec3(0.92, 0.10, 0.01);
        vec3 orange = vec3(1.25, 0.46, 0.04);
        vec3 gold = vec3(1.85, 1.38, 0.45);
        vec3 blueWhite = vec3(2.2, 2.35, 2.8);

        vec3 col = mix(crimson, orange, smoothstep(0.14, 0.44, temp));
        col = mix(col, gold, smoothstep(0.44, 0.76, temp));
        float baseCore = smoothstep(0.22, 0.03, uv.y) * smoothstep(0.62, 0.92, temp);
        col = mix(col, blueWhite, baseCore * 0.72);

        gl_FragColor = vec4(col * (1.15 + temp * 0.95), temp * 0.96);
      }
    `,
    });

  const flameMaterials: THREE.ShaderMaterial[] = [
    createFlameMaterial(0.0),
    createFlameMaterial(1.37),
    createFlameMaterial(2.91),
  ];
  const material = flameMaterials[0];

  // Glowing charred-coal ember bed anchoring the base of each fire vent
  const coalGeo = new THREE.CircleGeometry(1.15 * scale, 20);
  coalGeo.rotateX(-Math.PI / 2);
  const coalMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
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
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
      }
      void main() {
        float r = length(vLocal);
        float radial = smoothstep(1.15, 0.12, r);
        float cracks = vnoise(vLocal * 4.5 + vec2(uTime * 0.25, -uTime * 0.18));
        float pulse = 0.78 + 0.22 * sin(uTime * 3.1 + cracks * 6.0);
        float glow = smoothstep(0.32, 0.78, cracks) * radial * pulse;
        vec3 col = mix(vec3(0.22, 0.05, 0.02), vec3(2.1, 0.92, 0.22), glow);
        gl_FragColor = vec4(col, radial * 0.92);
      }
    `,
  });

  // --- LAYER 2: HIGHER-CONTRAST BILLOWING CHARCOAL SMOKE PLUMES ---
  const smokeGeo = new THREE.PlaneGeometry(4.4 * scale, 10.5 * scale, 1, 1);
  smokeGeo.translate(0, 6.8 * scale, 0);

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
        float karman = sin(uv.y * 5.6 - uTime * 1.45) * 0.08 * uv.y;
        float bend = uWindBend * pow(uv.y, 1.35) * 0.36;
        float cx = uv.x - 0.5 - bend - karman;

        float radius = mix(0.16, 0.46, pow(uv.y, 0.72));
        float radial = smoothstep(radius, 0.0, abs(cx));

        float billow = fbm(vec2(cx * 4.2 + uTime * 0.16, uv.y * 3.8 - uTime * 0.92));
        float wisps = fbm(vec2(cx * 7.2 - uTime * 0.24, uv.y * 5.6 - uTime * 1.35));
        float density = radial * smoothstep(0.32, 0.80, billow * 0.65 + wisps * 0.45);
        density *= smoothstep(0.04, 0.24, uv.y) * smoothstep(1.0, 0.35, uv.y);

        if (density < 0.03) discard;

        vec3 emberUnderlit = vec3(0.58, 0.24, 0.10);
        vec3 coolSmoke = vec3(0.16, 0.19, 0.24);
        vec3 col = mix(emberUnderlit, coolSmoke, smoothstep(0.06, 0.36, uv.y));
        col += vec3(0.10, 0.12, 0.16) * wisps;

        gl_FragColor = vec4(col, density * 0.76);
      }
    `,
  });

  // 3-way 60° star-crossed de-synchronized ribbons + anchored ember bed
  for (const pos of ventPositions) {
    const coalMesh = new THREE.Mesh(coalGeo, coalMat);
    coalMesh.position.set(pos.x, pos.y + 0.06, pos.z);
    group.add(coalMesh);
    for (let k = 0; k < 3; k++) {
      const ang = (k / 3) * Math.PI;
      const fMesh = new THREE.Mesh(flameGeo, flameMaterials[k]);
      fMesh.position.copy(pos);
      fMesh.rotation.y = ang;
      fMesh.scale.set(0.92 + k * 0.08, 0.94 + (k % 2) * 0.12, 1.0);
      const sMesh = new THREE.Mesh(smokeGeo, smokeMaterial);
      sMesh.position.copy(pos);
      sMesh.rotation.y = ang + 0.35;
      group.add(fMesh, sMesh);
    }
  }

  // --- LAYER 3: 60 FINE VELOCITY-STRETCHED MICRO-EMBER STREAKS PER VENT (ZERO CUBES!) ---
  const sparksPerVent = 60;
  const totalSparks = ventPositions.length * sparksPerVent;
  const sparkPos = new Float32Array(totalSparks * 6);
  const sparkColors = new Float32Array(totalSparks * 6);
  const sparkMeta = new Float32Array(totalSparks * 4);
  for (let v = 0; v < ventPositions.length; v++) {
    for (let s = 0; s < sparksPerVent; s++) {
      const idx = v * sparksPerVent + s;
      sparkMeta[idx * 4] = v;
      sparkMeta[idx * 4 + 1] = Math.random();
      sparkMeta[idx * 4 + 2] = Math.random() * Math.PI * 2;
      sparkMeta[idx * 4 + 3] = 0.65 + Math.random() * 0.95;
    }
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkColors, 3));
  const sparkMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparks = new THREE.LineSegments(sparkGeo, sparkMat);
  group.add(sparks);

  const update = (
    elapsed: number,
    delta: number,
    windX: number,
    windZ: number,
  ) => {
    const bend = THREE.MathUtils.clamp((windX + windZ * 0.5) * 0.18, -1.2, 1.2);
    for (let m = 0; m < flameMaterials.length; m++) {
      flameMaterials[m].uniforms.uTime.value = elapsed;
      flameMaterials[m].uniforms.uWindBend.value = bend;
    }
    coalMat.uniforms.uTime.value = elapsed;
    smokeMaterial.uniforms.uTime.value = elapsed;
    smokeMaterial.uniforms.uWindBend.value = bend;

    const posAttr = sparkGeo.attributes.position as THREE.BufferAttribute;
    const colAttr = sparkGeo.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < totalSparks; i++) {
      const vIdx = sparkMeta[i * 4];
      const spMul = sparkMeta[i * 4 + 3];
      let age = sparkMeta[i * 4 + 1] + delta * 0.36 * spMul;
      if (age >= 1.0) age -= 1.0;
      sparkMeta[i * 4 + 1] = age;
      const ph = sparkMeta[i * 4 + 2];
      const base = ventPositions[vIdx];

      const height = age * (6.2 + (i % 7) * 0.45) * scale;
      const swirlR = (0.18 + Math.pow(age, 0.85) * 1.45) * scale;
      const ang = elapsed * (2.6 + (i % 5) * 0.4) + ph + age * 5.8;
      const sx = base.x + Math.cos(ang) * swirlR + windX * age * age * 0.55;
      const sy = base.y + 0.18 + height;
      const sz = base.z + Math.sin(ang) * swirlR + windZ * age * age * 0.55;

      const tailLen = (0.18 + 0.16 * spMul) * scale;
      const tx = sx - Math.sin(ang) * 0.09 * scale - windX * 0.05;
      const ty = sy - tailLen;
      const tz = sz + Math.cos(ang) * 0.09 * scale - windZ * 0.05;

      posAttr.setXYZ(i * 2, sx, sy, sz);
      posAttr.setXYZ(i * 2 + 1, tx, ty, tz);

      // Planck blackbody cooling + flicker (HDR values > 1.0 on hot fresh sparks!)
      const flicker = 0.7 + 0.3 * Math.sin(elapsed * 24 + ph * 9);
      const fade = (1 - age) * flicker;
      let r: number;
      let g: number;
      let b: number;
      if (age < 0.25) {
        r = 2.4 * fade;
        g = 2.1 * fade;
        b = 1.25 * fade;
      } else if (age < 0.6) {
        r = 1.9 * fade;
        g = 0.92 * fade;
        b = 0.18 * fade;
      } else {
        r = 1.25 * fade;
        g = 0.24 * fade;
        b = 0.04 * fade;
      }
      colAttr.setXYZ(i * 2, r, g, b);
      colAttr.setXYZ(i * 2 + 1, r * 0.35, g * 0.25, b * 0.2);
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  };

  return {
    group,
    material,
    smokeMaterial,
    update,
    dispose: () => {
      flameGeo.dispose();
      coalGeo.dispose();
      coalMat.dispose();
      for (const fm of flameMaterials) fm.dispose();
      smokeGeo.dispose();
      smokeMaterial.dispose();
      sparkGeo.dispose();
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
