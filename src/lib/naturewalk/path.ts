import * as THREE from 'three';
import {
  ForestZone,
  ZONE_BY_ID,
  ZONE_COUNT,
  ZONE_LIST,
  ZoneMeta,
} from './types';
import {
  domainWarpedFbm2D,
  fbm2D,
  hydraulicErodedMountain2D,
  rollingDownsHill2D,
} from './fractalGeometry';

// 48 organic waypoints forming a grand ~2,540-unit closed loop (+45% longer biomes, ~90m each!)
// With identical normalized progress rate, you walk 45% faster through 3D space while staying in each biome the same time!
const WAYPOINTS: [number, number][] = (() => {
  const pts: [number, number][] = [];
  const count = 48;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const r = 398 + Math.sin(a * 3.0 + 0.4) * 28 + Math.cos(a * 5.0 - 0.7) * 16;
    pts.push([Math.sin(a) * r, Math.cos(a) * r]);
  }
  return pts;
})();

export interface ZoneBlend {
  primary: ForestZone;
  secondary: ForestZone;
  /** 0 = pure primary, up to 0.5 at exact biome ecotone seam */
  blendWeight: number;
}

export interface ForestPathData {
  curve: THREE.CatmullRomCurve3;
  samples: THREE.Vector3[];
  getTerrainHeight: (x: number, z: number) => number;
  getDistanceToPath: (x: number, z: number) => number;
  getTrailWidthAt: (x: number, z: number) => number;
  getZoneAtProgress: (t: number) => ZoneMeta;
  getZoneIndexAtXZ: (x: number, z: number) => number;
  getZoneIdAtXZ: (x: number, z: number) => ForestZone;
  getZoneBlendAtXZ: (x: number, z: number) => ZoneBlend;
  getPointForZone: (t: number) => THREE.Vector3;
  // Key biome landmark anchors
  clearingCenter: THREE.Vector3;
  calderaLavaCenter: THREE.Vector3;
  cavernCenter: THREE.Vector3;
  glacierCenter: THREE.Vector3;
  springsCenter: THREE.Vector3;
  bayouCenter: THREE.Vector3;
  willowCenter: THREE.Vector3;
  steppeCenter: THREE.Vector3;
  saltFlatsCenter: THREE.Vector3;
  coveOceanCenter: THREE.Vector3;
  seaStacksCenter: THREE.Vector3;
  ruinsCenter: THREE.Vector3;
  cloudSeaCenter: THREE.Vector3;
  oceanCenter: THREE.Vector3;
  jungleRiverCenter: THREE.Vector3;
  lagoonCenter: THREE.Vector3;
  waterfallCenter: THREE.Vector3;
  quarryCenter: THREE.Vector3;
}

export function createForestPath(): ForestPathData {
  const flatCurve = new THREE.CatmullRomCurve3(
    WAYPOINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    true,
    'catmullrom',
    0.5,
  );
  const sampleCount = 576;
  const flatSamples = flatCurve.getPoints(sampleCount);

  const getNearestSample = (x: number, z: number) => {
    let minSq = Infinity;
    let bestIdx = 0;
    for (let i = 0; i < flatSamples.length; i++) {
      const p = flatSamples[i];
      const dx = x - p.x;
      const dz = z - p.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minSq) {
        minSq = dSq;
        bestIdx = i;
      }
    }
    return { dist: Math.sqrt(minSq), idx: bestIdx, p: bestIdx / sampleCount };
  };

  const getZoneIndexAtXZ = (x: number, z: number): number => {
    const { p } = getNearestSample(x, z);
    return Math.min(ZONE_COUNT - 1, Math.floor(p * ZONE_COUNT));
  };

  const getZoneIdAtXZ = (x: number, z: number): ForestZone =>
    ZONE_LIST[getZoneIndexAtXZ(x, z)].id;

  /**
   * Natural fBM-perturbed Hermite smoothstep ecotone blending across outer 18% of every biome border.
   * Eliminates hard seams in terrain color & flora transitions!
   */
  const getZoneBlendAtXZ = (x: number, z: number): ZoneBlend => {
    const { p } = getNearestSample(x, z);
    // Perturb boundary slightly with 2D fBM so ecotones meander organically
    const warp = fbm2D(x * 0.045, z * 0.045, 2) * 0.004;
    const wp = (((p + warp) % 1) + 1) % 1;
    const scaled = wp * ZONE_COUNT;
    const idx = Math.min(ZONE_COUNT - 1, Math.floor(scaled));
    const localT = scaled - idx; // 0..1 within this biome

    const primary = ZONE_LIST[idx].id;
    const edgeBand = 0.18;
    if (localT < edgeBand) {
      const prevIdx = (idx - 1 + ZONE_COUNT) % ZONE_COUNT;
      const u = 1 - localT / edgeBand; // 0..1 approaching seam
      const w = u * u * (3 - 2 * u) * 0.5;
      return { primary, secondary: ZONE_LIST[prevIdx].id, blendWeight: w };
    }
    if (localT > 1 - edgeBand) {
      const nextIdx = (idx + 1) % ZONE_COUNT;
      const u = (localT - (1 - edgeBand)) / edgeBand;
      const w = u * u * (3 - 2 * u) * 0.5;
      return { primary, secondary: ZONE_LIST[nextIdx].id, blendWeight: w };
    }
    return { primary, secondary: primary, blendWeight: 0 };
  };

  const zoneMidPt = (id: ForestZone) =>
    flatCurve.getPointAt(ZONE_BY_ID[id].progressMid);
  const radialOut = (pt: THREE.Vector3, dist: number) => {
    const dir = pt.clone().setY(0).normalize();
    return pt.clone().addScaledVector(dir, dist);
  };

  const clearingPt = zoneMidPt('clearing');
  const downsPt = zoneMidPt('downs');
  const peaksPt = zoneMidPt('peaks');
  const cloudSeaPt = zoneMidPt('cloudsea');
  const glacierPt = zoneMidPt('glacier');
  const springsPt = zoneMidPt('springs');
  const calderaPt = zoneMidPt('caldera');
  const dunesPt = zoneMidPt('dunes');
  const saltFlatsPt = zoneMidPt('saltflats');
  const steppePt = zoneMidPt('steppe');
  const moorPt = zoneMidPt('moor');
  const cavernPt = zoneMidPt('cavern');
  const ruinsPt = zoneMidPt('ruins');
  const willowPt = zoneMidPt('willow');
  const bayouPt = zoneMidPt('bayou');
  const covePt = zoneMidPt('cove');
  const seaStacksPt = zoneMidPt('seastacks');
  const oceanPt = zoneMidPt('ocean');
  const jungleRiverPt = zoneMidPt('jungleriver');
  const lagoonPt = zoneMidPt('lagoon');
  const waterfallPt = zoneMidPt('waterfall');
  const quarryPt = zoneMidPt('quarry');

  const clearingAnchor = radialOut(clearingPt, -11);
  const lavaAnchor = radialOut(calderaPt, -7.5);
  const springsAnchor = radialOut(springsPt, -9);
  const bayouAnchor = radialOut(bayouPt, -13);
  const willowAnchor = radialOut(willowPt, -11);
  const coveOut = new THREE.Vector2(covePt.x, covePt.z).normalize();
  const stacksOut = new THREE.Vector2(seaStacksPt.x, seaStacksPt.z).normalize();
  const oceanOut = new THREE.Vector2(oceanPt.x, oceanPt.z).normalize();
  const lagoonOut = new THREE.Vector2(lagoonPt.x, lagoonPt.z).normalize();

  const oceanAnchor = radialOut(covePt, 22);
  const stacksAnchor = radialOut(seaStacksPt, 19);
  const waterfallAnchor = radialOut(waterfallPt, -13);
  const quarryAnchor = radialOut(quarryPt, -11.5);

  const rawBiomeHeight = (x: number, z: number): number => {
    let h =
      domainWarpedFbm2D(x * 0.013, z * 0.013) * 3.6 +
      fbm2D(x * 0.05 + 4.3, z * 0.05 - 2.1, 3) * 0.8;

    // Standing Stones granite ridge (+5.2m with subtle ridged granite outcrops)
    const dClear = Math.hypot(x - clearingPt.x, z - clearingPt.z);
    if (dClear < 52) {
      const m = Math.exp(-(dClear * dClear) / (34 * 34));
      h += m * (4.2 + hydraulicErodedMountain2D(x * 0.028, z * 0.028) * 3.2);
    }

    // Rolling Downs: anisotropic domain-warped pastoral hills & chalk escarpments (zero egg-carton!)
    const dDowns = Math.hypot(x - downsPt.x, z - downsPt.z);
    if (dDowns < 58) {
      const m = Math.exp(-(dDowns * dDowns) / (36 * 36));
      const hills = rollingDownsHill2D(x, z);
      h = THREE.MathUtils.lerp(h, hills, m * 0.84);
    }

    // Highland Peaks: Musgrave Ridged Multifractal + Analytical Hydraulic Erosion (+18m alpine arêtes!)
    const dPeaks = Math.hypot(x - peaksPt.x, z - peaksPt.z);
    if (dPeaks < 70) {
      const m = Math.exp(-(dPeaks * dPeaks) / (46 * 46));
      const ridgeH = hydraulicErodedMountain2D(x * 0.022, z * 0.022);
      h += m * (7.5 + ridgeH * 19.5);
    }

    // Cloud-Sea Overlook: towering eroded alpine summit above undulating cloud sea (+24m!)
    const dCloud = Math.hypot(x - cloudSeaPt.x, z - cloudSeaPt.z);
    if (dCloud < 72) {
      const m = Math.exp(-(dCloud * dCloud) / (48 * 48));
      const summitRidge = hydraulicErodedMountain2D(
        x * 0.02 + 4.2,
        z * 0.02 - 1.8,
      );
      h += m * (13.5 + summitRidge * 18.5);
    }

    // Glacial Ice Cave: high alpine glacial vault (+11.5m)
    const dGlac = Math.hypot(x - glacierPt.x, z - glacierPt.z);
    if (dGlac < 36) {
      const m = Math.exp(-(dGlac * dGlac) / (24 * 24));
      h = THREE.MathUtils.lerp(h, 11.5, m * 0.84);
    }

    // Geothermal Springs: highland terraced basin (+5.8m)
    const dSpr = Math.hypot(x - springsPt.x, z - springsPt.z);
    if (dSpr < 38) {
      const m = Math.exp(-(dSpr * dSpr) / (26 * 26));
      h = THREE.MathUtils.lerp(h, 5.8, m * 0.78);
    }

    // Obsidian Caldera: sunken lava channel (-3.2m)
    const dLava = Math.hypot(x - lavaAnchor.x, z - lavaAnchor.z);
    h -= Math.exp(-(dLava * dLava) / (18 * 18)) * 3.2;

    // Starlit Dunes: asymmetric Aeolian sand dunes
    const dDunes = Math.hypot(x - dunesPt.x, z - dunesPt.z);
    if (dDunes < 40) {
      const m = Math.exp(-(dDunes * dDunes) / (26 * 26));
      const ph = x * 0.14 + z * 0.09;
      const aeolian = Math.sin(ph + 0.55 * Math.sin(ph)) * 2.4 + 1.0;
      h = THREE.MathUtils.lerp(h, aeolian, m * 0.82);
    }

    // Mirror Salt Flats: mirror-flat basin (h ≈ 0.0)
    const dSalt = Math.hypot(x - saltFlatsPt.x, z - saltFlatsPt.z);
    if (dSalt < 40) {
      const m = Math.exp(-(dSalt * dSalt) / (26 * 26));
      h = THREE.MathUtils.lerp(h, 0.0, m * 0.96);
    }

    // Whispering Steppe: vast flat grassy prairie
    const dSteppe = Math.hypot(x - steppePt.x, z - steppePt.z);
    if (dSteppe < 42) {
      const m = Math.exp(-(dSteppe * dSteppe) / (28 * 28));
      h = THREE.MathUtils.lerp(
        h,
        fbm2D(x * 0.04, z * 0.04, 2) * 0.32,
        m * 0.92,
      );
    }

    // Lavender Moor: sweeping domain-warped violet-heather ridges
    const dMoor = Math.hypot(x - moorPt.x, z - moorPt.z);
    if (dMoor < 54) {
      const m = Math.exp(-(dMoor * dMoor) / (34 * 34));
      h = THREE.MathUtils.lerp(
        h,
        rollingDownsHill2D(x + 90, z - 60) * 0.72,
        m * 0.78,
      );
    }

    // Echoing Cavern: level subterranean floor (-1.5m)
    const dCavern = Math.hypot(x - cavernPt.x, z - cavernPt.z);
    if (dCavern < 30) {
      const m = Math.exp(-(dCavern * dCavern) / (20 * 20));
      h = THREE.MathUtils.lerp(h, -1.5, m * 0.85);
    }

    // Willow Marsh & Cypress Bayou: low wetland basins
    const dWillow = Math.hypot(x - willowAnchor.x, z - willowAnchor.z);
    h -= Math.exp(-(dWillow * dWillow) / (24 * 24)) * 3.4;

    const dBayou = Math.hypot(x - bayouAnchor.x, z - bayouAnchor.z);
    h -= Math.exp(-(dBayou * dBayou) / (26 * 26)) * 4.2;

    // Moonlit Cove & Spray-Swept Headlands: true oriented seaward Bruun equilibrium bathymetry
    // Seaward (radially outward) drops smoothly to -12m and NEVER rises back up; inland holds coastal dunes/bluffs!
    const coveDx = x - covePt.x;
    const coveDz = z - covePt.z;
    const coveSeaD = coveDx * coveOut.x + coveDz * coveOut.y;
    const coveLat = Math.abs(-coveDx * coveOut.y + coveDz * coveOut.x);
    if (coveLat < 68) {
      const latEnv = Math.exp(-(coveLat * coveLat) / (46 * 46));
      const shoreCurve =
        Math.sin(coveLat * 0.09) * 3.1 + Math.cos(coveLat * 0.18) * 1.3;
      const dSea = coveSeaD - (3.2 + shoreCurve);
      if (dSea > 0) {
        const bruun = -0.38 * dSea ** 0.67 - 1.05;
        const tSea = THREE.MathUtils.smoothstep(dSea, 0, 14);
        h = THREE.MathUtils.lerp(h, Math.max(-12.5, bruun), latEnv * tSea);
      } else if (coveSeaD < -5.5) {
        const inlandRise = THREE.MathUtils.smoothstep(-coveSeaD, 5.5, 22);
        h += latEnv * inlandRise * 2.4;
      }
    }

    const stDx = x - seaStacksPt.x;
    const stDz = z - seaStacksPt.z;
    const stSeaD = stDx * stacksOut.x + stDz * stacksOut.y;
    const stLat = Math.abs(-stDx * stacksOut.y + stDz * stacksOut.x);
    if (stLat < 66) {
      const latEnv = Math.exp(-(stLat * stLat) / (44 * 44));
      const shoreCurve =
        Math.cos(stLat * 0.11) * 3.4 + Math.sin(stLat * 0.21) * 1.4;
      const dSea = stSeaD - (2.8 + shoreCurve);
      if (dSea > 0) {
        const bruun = -0.46 * dSea ** 0.68 - 1.15;
        const tSea = THREE.MathUtils.smoothstep(dSea, 0, 13);
        h = THREE.MathUtils.lerp(h, Math.max(-13.0, bruun), latEnv * tSea);
      } else if (stSeaD < -5.5) {
        const inlandRise = THREE.MathUtils.smoothstep(-stSeaD, 5.5, 20);
        h += latEnv * inlandRise * 3.1;
      }
    }

    // Pelagic Deep Open Ocean: deep submerged seabed (-8.5m) extending all the way seaward
    const dPelagic = Math.hypot(x - oceanPt.x, z - oceanPt.z);
    const ocSeaD = (x - oceanPt.x) * oceanOut.x + (z - oceanPt.z) * oceanOut.y;
    if (dPelagic < 62 || ocSeaD > 0) {
      const ocLat = Math.abs(
        -(x - oceanPt.x) * oceanOut.y + (z - oceanPt.z) * oceanOut.x,
      );
      const radialM = Math.exp(-(dPelagic * dPelagic) / (38 * 38));
      const seaM =
        ocSeaD > 0
          ? Math.exp(-(ocLat * ocLat) / (58 * 58)) *
            THREE.MathUtils.smoothstep(ocSeaD, 0, 16)
          : 0;
      const m = Math.max(radialM, seaM);
      h = THREE.MathUtils.lerp(h, -8.5, m * 0.96);
    }

    // Emerald Jungle River & Coral Lagoon: gentle submerged river/lagoon beds (-2.8m, open to sea)
    const dJungle = Math.hypot(x - jungleRiverPt.x, z - jungleRiverPt.z);
    if (dJungle < 40) {
      const m = Math.exp(-(dJungle * dJungle) / (26 * 26));
      h = THREE.MathUtils.lerp(h, -2.2, m * 0.85);
    }
    const dLagoon = Math.hypot(x - lagoonPt.x, z - lagoonPt.z);
    const lagSeaD =
      (x - lagoonPt.x) * lagoonOut.x + (z - lagoonPt.z) * lagoonOut.y;
    if (dLagoon < 48 || lagSeaD > 4) {
      const lagLat = Math.abs(
        -(x - lagoonPt.x) * lagoonOut.y + (z - lagoonPt.z) * lagoonOut.x,
      );
      const radialM = Math.exp(-(dLagoon * dLagoon) / (30 * 30));
      const seaM =
        lagSeaD > 4
          ? Math.exp(-(lagLat * lagLat) / (46 * 46)) *
            THREE.MathUtils.smoothstep(lagSeaD, 4, 18)
          : 0;
      h = THREE.MathUtils.lerp(h, -2.8, Math.max(radialM, seaM) * 0.92);
    }

    // Misty Waterfall Gorge: sunken plunge pool (-2.5m) with steep gorge wall behind
    const dFalls = Math.hypot(x - waterfallAnchor.x, z - waterfallAnchor.z);
    if (dFalls < 24) {
      h -= Math.exp(-(dFalls * dFalls) / (16 * 16)) * 3.0;
    }

    // Flooded Rock Quarry: sunken groundwater pit (-3.2m) surrounded by stepped cut benches
    const dQuarry = Math.hypot(x - quarryAnchor.x, z - quarryAnchor.z);
    if (dQuarry < 26) {
      h -= Math.exp(-(dQuarry * dQuarry) / (17 * 17)) * 3.2;
    }

    return h;
  };

  const midCurve = new THREE.CatmullRomCurve3(
    WAYPOINTS.map(
      ([x, z]) => new THREE.Vector3(x, rawBiomeHeight(x, z) * 0.85, z),
    ),
    true,
    'catmullrom',
    0.5,
  );
  const midSamples = midCurve.getPoints(sampleCount);

  const getTrailWidthAt = (x: number, z: number): number => {
    const id = getZoneIdAtXZ(x, z);
    let baseW = 3.2;
    if (
      id === 'saltflats' ||
      id === 'steppe' ||
      id === 'dunes' ||
      id === 'cove'
    )
      baseW = 5.4;
    else if (
      id === 'downs' ||
      id === 'clearing' ||
      id === 'moor' ||
      id === 'seastacks'
    )
      baseW = 4.4;
    else if (id === 'canyon' || id === 'watchers' || id === 'cloudsea')
      baseW = 2.2;
    else if (
      id === 'cavern' ||
      id === 'glacier' ||
      id === 'caldera' ||
      id === 'bamboo'
    )
      baseW = 2.7;
    const n = fbm2D(x * 0.085 + 1.5, z * 0.085 - 3.2, 3);
    return Math.max(1.6, baseW + n * 1.15);
  };

  const getTerrainHeight = (x: number, z: number): number => {
    let h = rawBiomeHeight(x, z);
    const nearest = getNearestSample(x, z);
    const dist = nearest.dist;
    const id =
      ZONE_LIST[Math.min(ZONE_COUNT - 1, Math.floor(nearest.p * ZONE_COUNT))]
        .id;
    const trailW = getTrailWidthAt(x, z);

    // Steep towering walls in Canyon, Quarry, Peaks, Caldera, Watchers; drop-off sides on Cloud-Sea Overlook!
    if (
      (id === 'canyon' ||
        id === 'quarry' ||
        id === 'peaks' ||
        id === 'caldera' ||
        id === 'watchers') &&
      dist > trailW * 0.85 &&
      dist < 20
    ) {
      const bank = Math.sin(
        THREE.MathUtils.clamp((dist - trailW * 0.85) / 13.0, 0, 1) * Math.PI,
      );
      const lift =
        id === 'canyon'
          ? 6.5
          : id === 'quarry'
            ? 6.2
            : id === 'peaks'
              ? 5.2
              : id === 'caldera'
                ? 3.8
                : 2.6;
      if (id === 'quarry') {
        // Stepped cut-stone quarry benches: H = dh * floor(h / dh)
        const rawLift = bank * lift;
        const stepH = 1.55;
        const quant = Math.floor(rawLift / stepH) * stepH;
        const frac = (rawLift - quant) / stepH;
        h += quant + Math.pow(frac, 4.0) * stepH;
      } else {
        h += bank * lift;
      }
    } else if (id === 'cloudsea' && dist > trailW * 0.9 && dist < 28) {
      const drop = THREE.MathUtils.clamp((dist - trailW * 0.9) / 12.0, 0, 1);
      h -= drop * 6.5;
    }

    if (dist < trailW + 4.4) {
      const blend = 1 - Math.min(1, Math.max(0, (dist - trailW * 0.42) / 4.8));
      const smooth = blend * blend * (3 - 2 * blend);
      const microBump =
        id === 'saltflats' ? 0 : fbm2D(x * 0.32, z * 0.32, 2) * 0.12;
      h = THREE.MathUtils.lerp(
        h,
        midSamples[nearest.idx].y - 0.08 * smooth + microBump,
        smooth * 0.82,
      );
    }

    return h;
  };

  const finalCurve = new THREE.CatmullRomCurve3(
    WAYPOINTS.map(([x, z]) => new THREE.Vector3(x, getTerrainHeight(x, z), z)),
    true,
    'catmullrom',
    0.5,
  );
  const finalSamples = finalCurve.getPoints(sampleCount);

  const getDistanceToPath = (x: number, z: number): number =>
    getNearestSample(x, z).dist;

  const getZoneAtProgress = (t: number): ZoneMeta => {
    const p = ((t % 1) + 1) % 1;
    const idx = Math.min(ZONE_COUNT - 1, Math.floor(p * ZONE_COUNT));
    return ZONE_LIST[idx];
  };

  const mkAnchor = (v: THREE.Vector3, yOff = 0) =>
    new THREE.Vector3(v.x, getTerrainHeight(v.x, v.z) + yOff, v.z);

  return {
    curve: finalCurve,
    samples: finalSamples,
    getTerrainHeight,
    getDistanceToPath,
    getTrailWidthAt,
    getZoneAtProgress,
    getZoneIndexAtXZ,
    getZoneIdAtXZ,
    getZoneBlendAtXZ,
    getPointForZone: (t: number) => finalCurve.getPointAt(((t % 1) + 1) % 1),
    clearingCenter: mkAnchor(clearingAnchor, 0),
    calderaLavaCenter: mkAnchor(lavaAnchor, 1.15),
    cavernCenter: mkAnchor(cavernPt, 0),
    glacierCenter: mkAnchor(glacierPt, 0),
    springsCenter: mkAnchor(springsAnchor, 0.45),
    bayouCenter: mkAnchor(bayouAnchor, 1.15),
    willowCenter: mkAnchor(willowAnchor, 0.95),
    steppeCenter: mkAnchor(steppePt, 0),
    saltFlatsCenter: mkAnchor(saltFlatsPt, 0.04),
    coveOceanCenter: mkAnchor(oceanAnchor, 1.45),
    seaStacksCenter: mkAnchor(stacksAnchor, 1.35),
    ruinsCenter: mkAnchor(ruinsPt, 0),
    cloudSeaCenter: mkAnchor(cloudSeaPt, -3.2),
    oceanCenter: new THREE.Vector3(oceanPt.x, -1.6, oceanPt.z),
    jungleRiverCenter: new THREE.Vector3(
      jungleRiverPt.x,
      -0.75,
      jungleRiverPt.z,
    ),
    lagoonCenter: new THREE.Vector3(lagoonPt.x, -0.85, lagoonPt.z),
    waterfallCenter: mkAnchor(waterfallAnchor, 0.35),
    quarryCenter: mkAnchor(quarryAnchor, 0.45),
  };
}
