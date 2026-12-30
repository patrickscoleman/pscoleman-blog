export type ForestZone =
  | 'pines'
  | 'clearing'
  | 'downs'
  | 'peaks'
  | 'canyon'
  | 'caldera'
  | 'cavern'
  | 'bayou'
  | 'steppe'
  | 'dunes'
  | 'cove'
  | 'watchers'
  | 'bamboo'
  | 'saltflats'
  | 'willow'
  | 'redwood'
  | 'glacier'
  | 'springs'
  | 'seastacks'
  | 'ruins'
  | 'birch'
  | 'moor'
  | 'fungi'
  | 'cloudsea'
  | 'ocean'
  | 'jungleriver'
  | 'lagoon'
  | 'waterfall';

export type WeatherMood =
  | 'moonlit-mist'
  | 'spore-bloom'
  | 'silver-rain'
  | 'amber-dusk'
  | 'violet-eclipse'
  | 'frost-veil';

export interface ZoneMeta {
  id: ForestZone;
  index: number;
  label: string;
  shortCode: string;
  progressStart: number;
  progressMid: number;
  uneaseBias: number;
  fogHex: string;
  skyTopHex: string;
  skyHorizonHex: string;
  mapSymbol: string;
  mapColorPrimary: string;
  mapColorAccent: string;
  openHorizon: boolean;
  isCave: boolean;
  /** Whittaker biogeographical niche for realistic randomized procedural map placement */
  climateElev: number; // 0 = sea-level/basin, 1 = alpine peak
  climateMoisture: number; // 0 = arid rain-shadow, 1 = wet marsh/coast
  climateCoastal: boolean; // anchors near ocean shore
}

const RAW_ZONES: Omit<ZoneMeta, 'index' | 'progressStart' | 'progressMid'>[] = [
  {
    id: 'pines',
    label: 'WHISPERING PINES',
    shortCode: 'PINES',
    uneaseBias: 0.05,
    fogHex: '#132224',
    skyTopHex: '#060c17',
    skyHorizonHex: '#1e3438',
    mapSymbol: '▲',
    mapColorPrimary: '#3fa86b',
    mapColorAccent: '#8be0a4',
    openHorizon: false,
    isCave: false,
    climateElev: 0.48,
    climateMoisture: 0.62,
    climateCoastal: false,
  },
  {
    id: 'clearing',
    label: 'THE STANDING STONES',
    shortCode: 'STONES',
    uneaseBias: 0.2,
    fogHex: '#16242c',
    skyTopHex: '#070f1d',
    skyHorizonHex: '#243a44',
    mapSymbol: '◈',
    mapColorPrimary: '#7ec8cc',
    mapColorAccent: '#d4f7f5',
    openHorizon: true,
    isCave: false,
    climateElev: 0.62,
    climateMoisture: 0.45,
    climateCoastal: false,
  },
  {
    id: 'downs',
    label: 'ROLLING DOWNS',
    shortCode: 'HILLS',
    uneaseBias: 0.04,
    fogHex: '#152620',
    skyTopHex: '#060e1a',
    skyHorizonHex: '#243f35',
    mapSymbol: '⌒',
    mapColorPrimary: '#6ec468',
    mapColorAccent: '#c8e688',
    openHorizon: true,
    isCave: false,
    climateElev: 0.42,
    climateMoisture: 0.56,
    climateCoastal: false,
  },
  {
    id: 'peaks',
    label: 'HIGHLAND PEAKS',
    shortCode: 'PEAKS',
    uneaseBias: 0.12,
    fogHex: '#1f3242',
    skyTopHex: '#071326',
    skyHorizonHex: '#3a5a74',
    mapSymbol: '❄',
    mapColorPrimary: '#88c8f2',
    mapColorAccent: '#eef9ff',
    openHorizon: true,
    isCave: false,
    climateElev: 0.92,
    climateMoisture: 0.55,
    climateCoastal: false,
  },
  {
    id: 'cloudsea',
    label: 'CLOUD-SEA OVERLOOK',
    shortCode: 'CLOUDS',
    uneaseBias: 0.08,
    fogHex: '#1e2e40',
    skyTopHex: '#050b1c',
    skyHorizonHex: '#425e7c',
    mapSymbol: '☁',
    mapColorPrimary: '#a8d2f4',
    mapColorAccent: '#f4faff',
    openHorizon: true,
    isCave: false,
    climateElev: 0.98,
    climateMoisture: 0.65,
    climateCoastal: false,
  },
  {
    id: 'glacier',
    label: 'GLACIAL ICE CAVE',
    shortCode: 'ICE',
    uneaseBias: 0.24,
    fogHex: '#0c1f30',
    skyTopHex: '#040c16',
    skyHorizonHex: '#183e5c',
    mapSymbol: '❖',
    mapColorPrimary: '#58d4f4',
    mapColorAccent: '#d8faff',
    openHorizon: false,
    isCave: true,
    climateElev: 0.85,
    climateMoisture: 0.72,
    climateCoastal: false,
  },
  {
    id: 'springs',
    label: 'GEOTHERMAL SPRINGS',
    shortCode: 'SPRINGS',
    uneaseBias: 0.06,
    fogHex: '#142a2e',
    skyTopHex: '#061018',
    skyHorizonHex: '#264e54',
    mapSymbol: '♨',
    mapColorPrimary: '#46d8c8',
    mapColorAccent: '#c8fff6',
    openHorizon: true,
    isCave: false,
    climateElev: 0.68,
    climateMoisture: 0.76,
    climateCoastal: false,
  },
  {
    id: 'caldera',
    label: 'OBSIDIAN CALDERA',
    shortCode: 'LAVA',
    uneaseBias: 0.42,
    fogHex: '#2d130e',
    skyTopHex: '#16070a',
    skyHorizonHex: '#5c2010',
    mapSymbol: '△',
    mapColorPrimary: '#ff5e28',
    mapColorAccent: '#ffd664',
    openHorizon: true,
    isCave: false,
    climateElev: 0.82,
    climateMoisture: 0.18,
    climateCoastal: false,
  },
  {
    id: 'canyon',
    label: 'RED-ROCK CANYON',
    shortCode: 'CANYON',
    uneaseBias: 0.18,
    fogHex: '#1b1c22',
    skyTopHex: '#0a0d1c',
    skyHorizonHex: '#2e2b2c',
    mapSymbol: '▥',
    mapColorPrimary: '#9a7e64',
    mapColorAccent: '#c4b299',
    openHorizon: true,
    isCave: false,
    climateElev: 0.54,
    climateMoisture: 0.14,
    climateCoastal: false,
  },
  {
    id: 'dunes',
    label: 'STARLIT DUNES',
    shortCode: 'DESERT',
    uneaseBias: 0.14,
    fogHex: '#221a18',
    skyTopHex: '#0b0c1c',
    skyHorizonHex: '#3e2c24',
    mapSymbol: '∿',
    mapColorPrimary: '#e0ad60',
    mapColorAccent: '#f8d898',
    openHorizon: true,
    isCave: false,
    climateElev: 0.34,
    climateMoisture: 0.08,
    climateCoastal: false,
  },
  {
    id: 'saltflats',
    label: 'MIRROR SALT FLATS',
    shortCode: 'SALT',
    uneaseBias: 0.06,
    fogHex: '#1c2430',
    skyTopHex: '#060b18',
    skyHorizonHex: '#38465a',
    mapSymbol: '◈',
    mapColorPrimary: '#c4d8e8',
    mapColorAccent: '#f4f8ff',
    openHorizon: true,
    isCave: false,
    climateElev: 0.24,
    climateMoisture: 0.12,
    climateCoastal: false,
  },
  {
    id: 'steppe',
    label: 'WHISPERING STEPPE',
    shortCode: 'PLAINS',
    uneaseBias: 0.06,
    fogHex: '#1a221c',
    skyTopHex: '#060b18',
    skyHorizonHex: '#2d3b2e',
    mapSymbol: '″',
    mapColorPrimary: '#b6c266',
    mapColorAccent: '#e8e49c',
    openHorizon: true,
    isCave: false,
    climateElev: 0.36,
    climateMoisture: 0.3,
    climateCoastal: false,
  },
  {
    id: 'moor',
    label: 'LAVENDER MOOR',
    shortCode: 'MOOR',
    uneaseBias: 0.1,
    fogHex: '#1c182a',
    skyTopHex: '#090718',
    skyHorizonHex: '#342848',
    mapSymbol: '✿',
    mapColorPrimary: '#a678d8',
    mapColorAccent: '#e4c6ff',
    openHorizon: true,
    isCave: false,
    climateElev: 0.56,
    climateMoisture: 0.48,
    climateCoastal: false,
  },
  {
    id: 'birch',
    label: 'AUTUMN BIRCH GLADE',
    shortCode: 'BIRCH',
    uneaseBias: 0.05,
    fogHex: '#221c18',
    skyTopHex: '#0a0a16',
    skyHorizonHex: '#443222',
    mapSymbol: '*',
    mapColorPrimary: '#e2a246',
    mapColorAccent: '#ffe294',
    openHorizon: false,
    isCave: false,
    climateElev: 0.46,
    climateMoisture: 0.54,
    climateCoastal: false,
  },
  {
    id: 'bamboo',
    label: 'BAMBOO HOLLOW',
    shortCode: 'BAMBOO',
    uneaseBias: 0.08,
    fogHex: '#10241e',
    skyTopHex: '#050e12',
    skyHorizonHex: '#1f4234',
    mapSymbol: '‖',
    mapColorPrimary: '#58c87e',
    mapColorAccent: '#c8f8b8',
    openHorizon: false,
    isCave: false,
    climateElev: 0.38,
    climateMoisture: 0.78,
    climateCoastal: false,
  },
  {
    id: 'redwood',
    label: 'REDWOOD CATHEDRAL',
    shortCode: 'REDWOOD',
    uneaseBias: 0.1,
    fogHex: '#151210',
    skyTopHex: '#08090c',
    skyHorizonHex: '#26211b',
    mapSymbol: '╿',
    mapColorPrimary: '#8e5a42',
    mapColorAccent: '#64b278',
    openHorizon: false,
    isCave: false,
    climateElev: 0.44,
    climateMoisture: 0.84,
    climateCoastal: false,
  },
  {
    id: 'fungi',
    label: 'MUSHROOM GROTTO',
    shortCode: 'FUNGI',
    uneaseBias: 0.22,
    fogHex: '#121e28',
    skyTopHex: '#060a14',
    skyHorizonHex: '#1c3846',
    mapSymbol: '☂',
    mapColorPrimary: '#56e4c4',
    mapColorAccent: '#f088d8',
    openHorizon: false,
    isCave: false,
    climateElev: 0.3,
    climateMoisture: 0.88,
    climateCoastal: false,
  },
  {
    id: 'cavern',
    label: 'ECHOING CAVERN',
    shortCode: 'CAVE',
    uneaseBias: 0.36,
    fogHex: '#0a0d16',
    skyTopHex: '#04050a',
    skyHorizonHex: '#0c1220',
    mapSymbol: '∩',
    mapColorPrimary: '#9a74f0',
    mapColorAccent: '#64f0ff',
    openHorizon: false,
    isCave: true,
    climateElev: 0.64,
    climateMoisture: 0.6,
    climateCoastal: false,
  },
  {
    id: 'ruins',
    label: 'SUNKEN RUINS',
    shortCode: 'RUINS',
    uneaseBias: 0.26,
    fogHex: '#142022',
    skyTopHex: '#070c12',
    skyHorizonHex: '#24383a',
    mapSymbol: '∏',
    mapColorPrimary: '#7ca89e',
    mapColorAccent: '#c2e4d8',
    openHorizon: false,
    isCave: false,
    climateElev: 0.22,
    climateMoisture: 0.78,
    climateCoastal: false,
  },
  {
    id: 'willow',
    label: 'WEEPING WILLOW MARSH',
    shortCode: 'WILLOW',
    uneaseBias: 0.14,
    fogHex: '#122424',
    skyTopHex: '#050d14',
    skyHorizonHex: '#203e3c',
    mapSymbol: '¥',
    mapColorPrimary: '#5cc498',
    mapColorAccent: '#b8f2d2',
    openHorizon: false,
    isCave: false,
    climateElev: 0.18,
    climateMoisture: 0.9,
    climateCoastal: false,
  },
  {
    id: 'bayou',
    label: 'THE CYPRESS BAYOU',
    shortCode: 'BAYOU',
    uneaseBias: 0.28,
    fogHex: '#112420',
    skyTopHex: '#050f12',
    skyHorizonHex: '#1c3a32',
    mapSymbol: '≈',
    mapColorPrimary: '#3ba892',
    mapColorAccent: '#92d88e',
    openHorizon: false,
    isCave: false,
    climateElev: 0.15,
    climateMoisture: 0.95,
    climateCoastal: false,
  },
  {
    id: 'cove',
    label: 'MOONLIT COVE',
    shortCode: 'BEACH',
    uneaseBias: 0.06,
    fogHex: '#101e2c',
    skyTopHex: '#050d1c',
    skyHorizonHex: '#223b50',
    mapSymbol: '≋',
    mapColorPrimary: '#4c96e0',
    mapColorAccent: '#e2f4ff',
    openHorizon: true,
    isCave: false,
    climateElev: 0.12,
    climateMoisture: 0.85,
    climateCoastal: true,
  },
  {
    id: 'seastacks',
    label: 'TIDAL SEA STACKS',
    shortCode: 'STACKS',
    uneaseBias: 0.16,
    fogHex: '#121f2e',
    skyTopHex: '#060d1c',
    skyHorizonHex: '#263e54',
    mapSymbol: '∏',
    mapColorPrimary: '#588cc8',
    mapColorAccent: '#c8e6ff',
    openHorizon: true,
    isCave: false,
    climateElev: 0.16,
    climateMoisture: 0.82,
    climateCoastal: true,
  },
  {
    id: 'watchers',
    label: "THE WATCHERS' GROVE",
    shortCode: 'WATCHERS',
    uneaseBias: 0.58,
    fogHex: '#141020',
    skyTopHex: '#080512',
    skyHorizonHex: '#221830',
    mapSymbol: '‡',
    mapColorPrimary: '#9a64b8',
    mapColorAccent: '#d498e8',
    openHorizon: false,
    isCave: false,
    climateElev: 0.5,
    climateMoisture: 0.66,
    climateCoastal: false,
  },
  {
    id: 'ocean',
    label: 'THE PELAGIC DEEP',
    shortCode: 'OCEAN',
    uneaseBias: 0.1,
    fogHex: '#0b1a2c',
    skyTopHex: '#040a18',
    skyHorizonHex: '#1b3652',
    mapSymbol: '≈',
    mapColorPrimary: '#2e78c8',
    mapColorAccent: '#9ee2ff',
    openHorizon: true,
    isCave: false,
    climateElev: 0.02,
    climateMoisture: 1.0,
    climateCoastal: true,
  },
  {
    id: 'jungleriver',
    label: 'EMERALD JUNGLE RIVER',
    shortCode: 'JUNGLE',
    uneaseBias: 0.08,
    fogHex: '#0e261c',
    skyTopHex: '#040f0c',
    skyHorizonHex: '#1a4232',
    mapSymbol: '∿',
    mapColorPrimary: '#32b878',
    mapColorAccent: '#a4f6c8',
    openHorizon: false,
    isCave: false,
    climateElev: 0.24,
    climateMoisture: 0.96,
    climateCoastal: false,
  },
  {
    id: 'lagoon',
    label: 'CORAL LAGOON',
    shortCode: 'LAGOON',
    uneaseBias: 0.04,
    fogHex: '#0c242e',
    skyTopHex: '#050d1a',
    skyHorizonHex: '#1c4856',
    mapSymbol: '◎',
    mapColorPrimary: '#38c8d8',
    mapColorAccent: '#b8fff8',
    openHorizon: true,
    isCave: false,
    climateElev: 0.08,
    climateMoisture: 0.92,
    climateCoastal: true,
  },
  {
    id: 'waterfall',
    label: 'MISTY WATERFALL GORGE',
    shortCode: 'FALLS',
    uneaseBias: 0.06,
    fogHex: '#142632',
    skyTopHex: '#06101c',
    skyHorizonHex: '#28485c',
    mapSymbol: '║',
    mapColorPrimary: '#58b4e4',
    mapColorAccent: '#e6f8ff',
    openHorizon: false,
    isCave: false,
    climateElev: 0.66,
    climateMoisture: 0.88,
    climateCoastal: false,
  },
];

export const ZONE_COUNT = RAW_ZONES.length; // 28 biomes

// Non-deterministic procedural poetic place-name generator (~500+ combinations across 28 biomes!)
const ZONE_NAME_POOLS: Record<ForestZone, { adj: string[]; noun: string[] }> = {
  pines: {
    adj: ['WHISPERING', 'VELVET', 'SILVER', 'MISTED', 'HUSHED', 'DUSKWOOD'],
    noun: [
      'PINES',
      'CEDAR HOLLOW',
      'NEEDLE REACH',
      'HEMLOCK WOOD',
      'FIR SANCTUARY',
    ],
  },
  clearing: {
    adj: ['STANDING', 'ANCIENT', 'LUNAR', 'SILENT', 'MERIDIAN'],
    noun: ['STONES', 'MONOLITH RING', 'GRANITE CIRCLE', 'AXIS CLEARING'],
  },
  downs: {
    adj: ['ROLLING', 'EMERALD', 'BREEZE-SWEPT', 'VELVET', 'MEADOW'],
    noun: ['DOWNS', 'CLOVER HILLS', 'PASTURE CREST', 'UPLAND VALE'],
  },
  peaks: {
    adj: ['HIGHLAND', 'FROST-CROWN', 'STARLIT', 'GLACIER', 'SILVER'],
    noun: ['PEAKS', 'ALPINE SPIRES', 'RIDGE PASS', 'SUMMIT CRAGS'],
  },
  cloudsea: {
    adj: ['CLOUD-SEA', 'CELESTIAL', 'FLOATING', 'STRATOSPHERE'],
    noun: ['OVERLOOK', 'VAPOR RIDGE', 'SKYLINE CREST', 'SUMMIT SHORE'],
  },
  glacier: {
    adj: ['GLACIAL', 'SAPPHIRE', 'CRYSTAL', 'FROZEN'],
    noun: ['ICE CAVE', 'FROST VAULT', 'CERULEAN GROTTO', 'ICE CHAMBER'],
  },
  springs: {
    adj: ['GEOTHERMAL', 'STEAMING', 'TURQUOISE', 'VAPOR-RIM'],
    noun: ['SPRINGS', 'GEYSER TERRACE', 'TRAVERTINE POOLS', 'MINERAL BASINS'],
  },
  caldera: {
    adj: ['OBSIDIAN', 'MOLTEN', 'CINDER', 'INCANDESCENT'],
    noun: ['CALDERA', 'BASALT FISSURES', 'MAGMA HEARTH', 'VOLCANIC RIM'],
  },
  canyon: {
    adj: ['RED-ROCK', 'OCHRE', 'STRATIFIED', 'SANDSTONE'],
    noun: ['CANYON', 'TERRACOTTA GORGE', 'MESA CHASM', 'ECHO CORRIDOR'],
  },
  dunes: {
    adj: ['STARLIT', 'AEOLIAN', 'SHIFTING', 'MIDNIGHT'],
    noun: ['DUNES', 'SILICA ERG', 'DESERT CRESTS', 'SAND SEA'],
  },
  saltflats: {
    adj: ['MIRROR', 'CRYSTALLINE', 'INFINITE', 'STAR-SHEET'],
    noun: ['SALT FLATS', 'HEXAGON BASIN', 'SILVER PLAIN', 'SKY MIRROR'],
  },
  steppe: {
    adj: ['WHISPERING', 'ENDLESS', 'STARLIT', 'OPEN'],
    noun: ['STEPPE', 'PRAIRIE SEA', 'TALLGRASS PLAIN', 'HORIZON FLATS'],
  },
  moor: {
    adj: ['LAVENDER', 'VIOLET', 'NOCTURNAL', 'MISTED'],
    noun: ['MOOR', 'HEATHER HILLS', 'INDIGO HEATH', 'WILDFLOWER RIDGE'],
  },
  birch: {
    adj: ['AUTUMN', 'SILVER-BARK', 'GOLDEN', 'AMBER'],
    noun: ['BIRCH GLADE', 'LEAF GROVE', 'OCHRE WOODS', 'BIRCH HOLLOW'],
  },
  bamboo: {
    adj: ['BIOLUMINESCENT', 'JADE', 'LANTERN', 'SWAYING'],
    noun: ['BAMBOO HOLLOW', 'CANE GROVE', 'REED SANCTUARY', 'GREEN AISLE'],
  },
  redwood: {
    adj: ['REDWOOD', 'ANCIENT', 'TOWERING', 'MIST-SHAFT'],
    noun: ['CATHEDRAL', 'SEQUOIA NAVE', 'GIANT GROVE', 'TIMBER HALL'],
  },
  fungi: {
    adj: ['MUSHROOM', 'PHOSPHOR', 'LUMINOUS', 'MYCELIUM'],
    noun: ['GROTTO', 'SPORE GARDEN', 'FUNGAL HOLLOW', 'GLOWING GLADE'],
  },
  cavern: {
    adj: ['ECHOING', 'SUBTERRANEAN', 'LIMESTONE', 'QUARTZ'],
    noun: ['CAVERN', 'DRIPSTONE VAULT', 'GLOWWORM GROTTO', 'DEEP CHAMBER'],
  },
  ruins: {
    adj: ['SUNKEN', 'OVERGROWN', 'FORGOTTEN', 'MOSS-DRAPED'],
    noun: ['RUINS', 'COLONNADE', 'AQUEDUCT ARCHES', 'STONE COURTYARD'],
  },
  willow: {
    adj: ['WEEPING', 'SILK-DRAPED', 'MISTY', 'LANTERN'],
    noun: ['WILLOW MARSH', 'BACKWATER SLOUGH', 'CURTAIN CREEK', 'LOTUS BASIN'],
  },
  bayou: {
    adj: ['THE CYPRESS', 'TANNIN', 'SPANISH-MOSS', 'SOUTHERN'],
    noun: ['BAYOU', 'MIRROR SWAMP', 'CYPRESS SLOUGH', 'BACKWATER'],
  },
  cove: {
    adj: ['MOONLIT', 'SILVER-SURF', 'TIDAL', 'BIOLUMINESCENT'],
    noun: ['COVE', 'SHINGLE SHORE', 'NIGHT BEACH', 'HARBOR BAY'],
  },
  seastacks: {
    adj: ['TIDAL', 'BASALT', 'SPRAY-SWEPT', 'MOONLIT'],
    noun: ['SEA STACKS', 'COASTAL PILLARS', 'OCEAN ARCHES', 'BREAKER SPIRES'],
  },
  watchers: {
    adj: ["THE WATCHERS'", 'SHADOWED', 'ANCIENT', 'HUSHED'],
    noun: ['GROVE', 'TIMBER AISLE', 'SILENT CANOPY', 'DEEP WOODS'],
  },
  ocean: {
    adj: ['THE PELAGIC', 'MOONLIT', 'STARLIT', 'ABYSSAL', 'SILVER-CREST'],
    noun: ['DEEP', 'OPEN OCEAN', 'MID-SEA SWELL', 'NIGHT CROSSING'],
  },
  jungleriver: {
    adj: ['EMERALD', 'MEANDERING', 'CANOPY', 'NOCTURNAL'],
    noun: [
      'JUNGLE RIVER',
      'RAINFOREST BEND',
      'LIANA CHANNEL',
      'MORPHOS STREAM',
    ],
  },
  lagoon: {
    adj: ['BIOLUMINESCENT', 'TURQUOISE', 'CAUSTIC', 'SHELTERED'],
    noun: ['CORAL LAGOON', 'REEF ATOLL', 'JELLYFISH BAY', 'CRYSTAL SHALLOWS'],
  },
  waterfall: {
    adj: ['MISTY', 'PLUNGING', 'SILVER-VEIL', 'THUNDERING'],
    noun: ['WATERFALL GORGE', 'CASCADE BASIN', 'PLUNGE FALLS', 'SPRAY CHASM'],
  },
};

export function getProceduralZoneName(id: ForestZone, seed: number): string {
  const pool = ZONE_NAME_POOLS[id];
  if (!pool) return ZONE_BY_ID[id]?.label ?? id.toUpperCase();
  const h = Math.abs(
    Math.imul(seed ^ ((ZONE_BY_ID[id]?.index ?? 0) * 2654435761), 1597334677),
  );
  const adj = pool.adj[h % pool.adj.length];
  const noun = pool.noun[Math.floor(h / 13) % pool.noun.length];
  return `${adj} ${noun}`;
}

export const ZONE_LIST: ZoneMeta[] = RAW_ZONES.map((z, idx) => ({
  ...z,
  index: idx,
  progressStart: idx / ZONE_COUNT,
  progressMid: (idx + 0.5) / ZONE_COUNT,
}));

export const ZONE_BY_ID: Record<ForestZone, ZoneMeta> = ZONE_LIST.reduce(
  (acc, z) => {
    acc[z.id] = z;
    return acc;
  },
  {} as Record<ForestZone, ZoneMeta>,
);

export interface WeatherDefinition {
  id: WeatherMood;
  label: string;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogMultiplier: number;
  moonElevation: number;
  rainIntensity: number;
  pollenIntensity: number;
  glowBoost: number;
  windBias: number;
  musicalModeIndex: number;
}

export const WEATHER_MOODS: Record<WeatherMood, WeatherDefinition> = {
  'moonlit-mist': {
    id: 'moonlit-mist',
    label: 'MOONLIT MIST',
    skyTop: '#060c17',
    skyHorizon: '#1e3438',
    fogColor: '#142428',
    fogMultiplier: 1.0,
    moonElevation: 84,
    rainIntensity: 0.0,
    pollenIntensity: 0.14,
    glowBoost: 1.05,
    windBias: 0.95,
    musicalModeIndex: 0,
  },
  'spore-bloom': {
    id: 'spore-bloom',
    label: 'SPORE BLOOM',
    skyTop: '#051014',
    skyHorizon: '#193832',
    fogColor: '#112824',
    fogMultiplier: 0.94,
    moonElevation: 74,
    rainIntensity: 0.0,
    pollenIntensity: 0.55,
    glowBoost: 1.45,
    windBias: 0.78,
    musicalModeIndex: 1,
  },
  'silver-rain': {
    id: 'silver-rain',
    label: 'SILVER RAIN',
    skyTop: '#070c14',
    skyHorizon: '#23303d',
    fogColor: '#19242e',
    fogMultiplier: 1.18,
    moonElevation: 66,
    rainIntensity: 0.85,
    pollenIntensity: 0.0,
    glowBoost: 0.95,
    windBias: 1.3,
    musicalModeIndex: 2,
  },
  'amber-dusk': {
    id: 'amber-dusk',
    label: 'AMBER DUSK',
    skyTop: '#0e0c1a',
    skyHorizon: '#3c2620',
    fogColor: '#261a18',
    fogMultiplier: 0.96,
    moonElevation: 54,
    rainIntensity: 0.0,
    pollenIntensity: 0.3,
    glowBoost: 1.2,
    windBias: 0.85,
    musicalModeIndex: 1,
  },
  'violet-eclipse': {
    id: 'violet-eclipse',
    label: 'VIOLET ECLIPSE',
    skyTop: '#0a0614',
    skyHorizon: '#281b38',
    fogColor: '#1b1328',
    fogMultiplier: 1.1,
    moonElevation: 92,
    rainIntensity: 0.0,
    pollenIntensity: 0.25,
    glowBoost: 1.4,
    windBias: 1.05,
    musicalModeIndex: 3,
  },
  'frost-veil': {
    id: 'frost-veil',
    label: 'FROST VEIL',
    skyTop: '#061020',
    skyHorizon: '#2f485c',
    fogColor: '#203342',
    fogMultiplier: 1.06,
    moonElevation: 80,
    rainIntensity: 0.14,
    pollenIntensity: 0.35,
    glowBoost: 1.15,
    windBias: 1.05,
    musicalModeIndex: 0,
  },
};

export const WEATHER_LIST: WeatherMood[] = [
  'moonlit-mist',
  'spore-bloom',
  'silver-rain',
  'amber-dusk',
  'violet-eclipse',
  'frost-veil',
];

export interface ForestHudState {
  isPlaying: boolean;
  zone: ForestZone;
  zoneIndex: number;
  zoneLabel: string;
  weatherLabel: string;
  activeFormula: string;
  secondaryFormula: string;
  /** Up to 4 simultaneous live math equations (f1..f4) rendered directly in the WebGL ASCII HUD */
  formulas: string[];
  musicLine: string;
  streamLine: string;
  progress: number;
  loopCount: number;
  soundEnabled: boolean;
  soundActive: boolean;
  beatPulse: number;
  /** Current CSS pixel size of one ASCII cell (for 1:1 invisible accessible button hitboxes) */
  cellSizeCss: number;
  /** Fixed locked HUD cell size (7.5px on compact phone, 9.5px on desktop) */
  hudCellCss: number;
  /** True on narrow phone screens (< 640px) */
  isCompact: boolean;
}
