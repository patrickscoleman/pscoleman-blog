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
  | 'waterfall'
  | 'quarry';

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
    label: 'FOREST CLEARING',
    shortCode: 'GLADE',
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
    label: 'GLACIAL CREVASSE',
    shortCode: 'GLACIER',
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
    label: 'SANDSTONE CANYON',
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
    label: 'JADE BAMBOO GROVE',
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
    label: 'SEQUOIA CATHEDRAL',
    shortCode: 'SEQUOIA',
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
    label: 'LIMESTONE CAVERN',
    shortCode: 'CAVERN',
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
    label: 'CYPRESS BAYOU',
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
    label: 'SENTINEL GROVE',
    shortCode: 'SENTINELS',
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
    label: 'OPEN OCEAN',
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
  {
    id: 'quarry',
    label: 'FLOODED QUARRY',
    shortCode: 'QUARRY',
    uneaseBias: 0.14,
    fogHex: '#151b22',
    skyTopHex: '#070c16',
    skyHorizonHex: '#283340',
    mapSymbol: '◫',
    mapColorPrimary: '#7892a8',
    mapColorAccent: '#c8dce8',
    openHorizon: true,
    isCave: false,
    climateElev: 0.6,
    climateMoisture: 0.42,
    climateCoastal: false,
  },
];

export const ZONE_COUNT = RAW_ZONES.length; // 29 biomes

// Multi-template procedural naturalist toponymy (~3,500+ non-repeating place names across 28 biomes!)
interface ZoneToponymyPool {
  adj: string[];
  noun: string[];
  epithet: string[];
  notes: string[];
}

const ZONE_NAME_POOLS: Record<ForestZone, ZoneToponymyPool> = {
  pines: {
    adj: [
      'NEEDLE-CARPETED',
      'RESIN-SCENTED',
      'HEMLOCK',
      'CONIFER',
      'DUSKWOOD',
      'MOSS-FLOORED',
      'TIMBERLINE',
      'QUIET',
    ],
    noun: [
      'PINEWOOD',
      'CEDAR HOLLOW',
      'FIR REACH',
      'SPRUCE STAND',
      'CONIFER VALE',
      'BOREAL WOODS',
    ],
    epithet: [
      'THE TROTTING FOX',
      'SILVER NEEDLES',
      'NIGHT OWLS',
      'DEEP HEMLOCKS',
    ],
    notes: [
      'Conifer needle floor, trotting woodland fox & drumming woodpeckers',
      'Tall spruce and hemlock canopy with occasional autumn mist or snowfall',
      'Mossy pine trails lit by fireflies and soft nocturnal owls overhead',
    ],
  },
  clearing: {
    adj: [
      'PINE-RINGED',
      'STAGWOOD',
      'SOLSTICE',
      'OPEN-SKY',
      'FERN-BORDERED',
      'DEW-LIT',
      'WOODLAND',
      'MEADOW',
    ],
    noun: [
      'CLEARING',
      'FOREST GLADE',
      'MEADOW RING',
      'OPENING',
      'PASTURE GLADE',
      'CAIRN MEADOW',
    ],
    epithet: [
      'THE GRAZING STAG',
      'MOSSY MONOLITHS',
      'NIGHT FLOCKS',
      'WILD ASTERS',
    ],
    notes: [
      'Pine-ringed woodland glade with grazing stag, asters & a mossy stone circle',
      'Open forest meadow where night flocks wheel beneath the moon',
      'Dewy clearing framed by tall conifers, lavender tufts & ancient cairns',
    ],
  },
  downs: {
    adj: [
      'ROLLING',
      'CHALK-RIDGE',
      'CLOVER',
      'WIND-COMBED',
      'UPLAND',
      'GREEN-CREST',
      'ASTER-STREWN',
      'SWEEPING',
    ],
    noun: [
      'DOWNS',
      'MEADOW HILLS',
      'PASTURE CREST',
      'CHALK UPLANDS',
      'GRASSLAND VALE',
      'GREEN RIDGES',
    ],
    epithet: [
      'VOGEL DAISIES',
      'DUSK SWALLOWS',
      'BREEZE-SWEPT HILLS',
      'HOVERING HUMMINGBIRDS',
    ],
    notes: [
      'Broad rolling meadow hills, phyllotaxis wildflower drifts & banking swallows',
      'Moonlit pasture crests with hovering hummingbirds and warm clover breezes',
      'Sweeping upland ridges broken by cool shadowed vales and asters',
    ],
  },
  peaks: {
    adj: [
      'ALPINE',
      'RIDGED',
      'SNOW-CROWNED',
      'KRUMMHOLZ',
      'GRANITE',
      'HIGH-PASS',
      'WIND-SCULPTED',
      'SUBALPINE',
    ],
    noun: [
      'PEAKS',
      'GRANITE SPIRES',
      'RIDGE PASS',
      'SUMMIT CRAGS',
      'ALPINE SADDLE',
      'SNOWLINE',
    ],
    epithet: [
      'KATABATIC WINDS',
      'SNOW-CAPPED PINES',
      'SOARING EAGLES',
      'ICE CRYSTALS',
    ],
    notes: [
      'Ridged granite peaks, snow-capped krummholz pines & katabatic ice crystals',
      'High alpine treeline transitioning from subalpine heather to sheer crags',
      'Thin mountain air swept by snow flurries, blizzards & soaring hawks',
    ],
  },
  cloudsea: {
    adj: [
      'CLOUD-SEA',
      'INVERSION',
      'STRATOSPHERE',
      'SUMMIT-ISLE',
      'VAPOR-RIM',
      'HIGH-ALTITUDE',
      'SKYLINE',
      'ABOVE-CLOUD',
    ],
    noun: [
      'OVERLOOK',
      'CLOUD PROMONTORY',
      'VAPOR SHORE',
      'RIDGE CREST',
      'SKY BALCONY',
      'INVERSION DECK',
    ],
    epithet: [
      'DRIFTING CLOUDS',
      'DISTANT SPIRES',
      'DIAMOND DUST',
      'THE CLOUD HORIZON',
    ],
    notes: [
      'High mountain overlook perched above a slow-rolling sea of moonlit clouds',
      'Exposed alpine ridge islands piercing a silver inversion layer',
      'Crisp upper-atmosphere air with diamond dust and wide starry horizons',
    ],
  },
  glacier: {
    adj: [
      'GLACIAL',
      'SERAC',
      'BLUE-ICE',
      'CREVASSE',
      'FIRN-ARCH',
      'CERULEAN',
      'SUBGLACIAL',
      'CRYSTAL-VAULT',
    ],
    noun: [
      'CREVASSE',
      'ICE VAULT',
      'GLACIER ARCH',
      'SERAC CORRIDOR',
      'FROST GALLERY',
      'ICE GORGE',
    ],
    epithet: [
      'COMPRESSED ICE',
      'GLACIAL MELTWATER',
      'KATABATIC SPINDRIFT',
      'BLUE SERACS',
    ],
    notes: [
      'Arched blue-ice crevasse illuminated by refracted moonlight & diamond dust',
      'Towering sculpted glacial vaults with katabatic ice-crystal spindrift',
      'Frozen serac passage humming with deep sub-glacial resonance',
    ],
  },
  springs: {
    adj: [
      'TRAVERTINE',
      'GEOTHERMAL',
      'STEAM-VEILED',
      'SINTER',
      'MINERAL',
      'TURQUOISE',
      'THERMAL',
      'CALCIUM-RIM',
    ],
    noun: [
      'SPRINGS',
      'GEYSER TERRACES',
      'MINERAL POOLS',
      'SINTER BASINS',
      'THERMAL FLATS',
      'VAPOR TERRACE',
    ],
    epithet: ['ERUPTING GEYSERS', 'WARM VAPOR', 'SILICA POOLS', 'RISING STEAM'],
    notes: [
      'Steaming turquoise travertine terraces and periodic ballistic geyser plumes',
      'Warm mineral basins shrouded in drifting geothermal mist',
      'Silica-rimmed hot springs pulsing with subsurface hydrothermal rhythm',
    ],
  },
  caldera: {
    adj: [
      'OBSIDIAN',
      'BASALT',
      'SCORIA',
      'MAGMA-VEINED',
      'CINDER',
      'FISSURED',
      'VOLCANIC',
      'TEPHRA',
    ],
    noun: [
      'CALDERA',
      'LAVA BASIN',
      'BASALT FISSURES',
      'CRATER RIM',
      'MAGMA HEARTH',
      'ASH FIELD',
    ],
    epithet: [
      'MOLTEN BASALT',
      'FALLING TEPHRA',
      'RISING EMBERS',
      'THE CRATER FLOOR',
    ],
    notes: [
      'Black basalt fissures, slow-creeping Bingham lava & drifting volcanic ash',
      'Incandescent crater vents sending Planck-blackbody ember streaks skyward',
      'Cracked obsidian terrain lit by periodic magma surges and dry lightning',
    ],
  },
  canyon: {
    adj: [
      'STRATIFIED',
      'WEATHERED',
      'SEDIMENTARY',
      'SANDSTONE',
      'LIMESTONE-BAND',
      'DESERT-VARNISH',
      'UMBER',
      'CLAYSTONE',
    ],
    noun: [
      'CANYON',
      'MESA GORGE',
      'BUTTE CHASM',
      'SANDSTONE CORRIDOR',
      'RIMROCK PASS',
      'ARROYO',
    ],
    epithet: [
      'STEPPED MESAS',
      'SOARING HAWKS',
      'ANCIENT STRATA',
      'DUST SQUALLS',
    ],
    notes: [
      'Stepped sandstone mesas, desert-varnish cliffs & thermal-soaring hawks',
      'Layered umber claystone and pale limestone strata carved by ancient water',
      'Dry canyon corridor lined with silver-sage agaves and occasional dust storms',
    ],
  },
  dunes: {
    adj: [
      'AEOLIAN',
      'BARCHAN',
      'WIND-RIPPLED',
      'SILICA',
      'SHIFTING',
      'NIGHT-DESERT',
      'ERG',
      'CRESCENT',
    ],
    noun: [
      'DUNES',
      'SAND SEA',
      'SILICA ERG',
      'DUNE CRESTS',
      'DESERT DRIFTS',
      'WIND RIDGES',
    ],
    epithet: [
      'SALTATION WINDS',
      'DARTING LIZARDS',
      'DRY LIGHTNING',
      'SINGING SANDS',
    ],
    notes: [
      'Wind-rippled barchan dunes, darting desert lizards & occasional sandstorms',
      'Wide arid erg under clear starlight with dry horizon heat lightning',
      'Sweeping silica ridges shaped by Bagnold saltation wind gusts',
    ],
  },
  saltflats: {
    adj: [
      'POLYGONAL',
      'CRYSTALLINE',
      'MIRROR-CRUST',
      'ALKALI',
      'PLAYA',
      'EVAPORITE',
      'STAR-REFLECTING',
      'BRINE-DRIED',
    ],
    noun: [
      'SALT FLATS',
      'HEXAGON BASIN',
      'ALKALI PLAYA',
      'SALT PAN',
      'MIRROR PLAIN',
      'CRUST EXPANSE',
    ],
    epithet: [
      'VORONOI CRUSTS',
      'THE SKY MIRROR',
      'DISTANT MIRAGES',
      'SILENT HORIZONS',
    ],
    notes: [
      'Hexagonal Voronoi salt-crust basin mirroring the nocturnal sky',
      'Vast flat alkali playa with crystalline ridges and skimming coastal terns',
      'Boundless evaporite expanse swept by dry desert gusts and heat lightning',
    ],
  },
  steppe: {
    adj: [
      'WIND-SWEPT',
      'TALLGRASS',
      'PRAIRIE',
      'OPEN-PLAIN',
      'GOLDEN-SEDGE',
      'WIDE-SKY',
      'SAVANNA',
      'HORIZON',
    ],
    noun: [
      'STEPPE',
      'GRASSLAND SEA',
      'PRAIRIE FLATS',
      'SEDGE PLAIN',
      'TALLGRASS REACH',
      'OPEN PLAINS',
    ],
    epithet: [
      'WAVING SEDGE',
      'BANKING SWALLOWS',
      'PRAIRIE WINDS',
      'DISTANT BEACONS',
    ],
    notes: [
      'Endless waves of tallgrass sedge, wild asters & agile dusk swallows',
      'Wide-open prairie plains crossed by dry gusts and occasional dust squalls',
      'Moonlit grassland sea stretching toward distant silhouetted ridges',
    ],
  },
  moor: {
    adj: [
      'HEATHER',
      'LAVENDER',
      'AMETHYST',
      'PEAT-RIDGE',
      'WILDFLOWER',
      'HIGHLAND-HEATH',
      'VIOLET-BLOOM',
      'UPLAND',
    ],
    noun: [
      'MOOR',
      'HEATHER HILLS',
      'HEATHLAND',
      'MOORLAND RIDGE',
      'BRACKEN HEATH',
      'FLOWER UPLANDS',
    ],
    epithet: [
      'FIBONACCI LAVENDER',
      'HOVERING HUMMINGBIRDS',
      'THOMAS DRIFTS',
      'PEAT MISTS',
    ],
    notes: [
      'Fibonacci-whorled lavender and heather drifts swaying in upland winds',
      'Purple moorland ridges visited by iridescent hovering hummingbirds',
      'Mist-kissed peat hills carpeted with wildflower colonies and bracken',
    ],
  },
  birch: {
    adj: [
      'SILVER-BARK',
      'AUTUMN',
      'PAPERY',
      'AMBER-LEAF',
      'OCHRE',
      'COPPICE',
      'GOLD-CANOPY',
      'WHITE-TRUNK',
    ],
    noun: [
      'BIRCHWOOD',
      'GLADE',
      'LEAF GROVE',
      'BIRCH HOLLOW',
      'COPSE',
      'AUTUMN STAND',
    ],
    epithet: [
      'TUMBLING LEAVES',
      'WHITE TRUNKS',
      'WOODPECKER DRUMS',
      'AMBER DUSK',
    ],
    notes: [
      'Pale papery birch trunks, fluttering autumn leaves & drumming woodpeckers',
      'Golden-amber woodland glade with meadow asters and banking swallows',
      'Crisp silver-barked copse glowing softly beneath nocturnal moonlight',
    ],
  },
  bamboo: {
    adj: [
      'JADE-CULM',
      'LANTERN-LIT',
      'SWAYING',
      'CANTILEVER',
      'CELADON',
      'ARCHING',
      'NODE-RINGED',
      'KYOTO-MIST',
    ],
    noun: [
      'BAMBOO GROVE',
      'CULM AISLE',
      'BAMBOO HOLLOW',
      'CANE SANCTUARY',
      'GREEN CORRIDOR',
      'STALK PATH',
    ],
    epithet: [
      'PAPER LANTERNS',
      'ARCHING CULMS',
      'MOON LILIES',
      'WIND-BENT CANES',
    ],
    notes: [
      'Euler-Bernoulli arching jade bamboo culms lit by intimate paper lanterns',
      'Quiet segmented bamboo corridor with cupped moon-lilies & woodpeckers',
      'Swaying celadon stalks rustling gently in traveling wind waves',
    ],
  },
  redwood: {
    adj: [
      'COAST-SEQUOIA',
      'FLUTED-BARK',
      'TOWERING',
      'CATHEDRAL',
      'OLD-GROWTH',
      'CEDAR-DUFF',
      'GIANT',
      'CANOPY-SHAFT',
    ],
    noun: [
      'SEQUOIA NAVE',
      'REDWOOD GROVE',
      'TIMBER CATHEDRAL',
      'GIANT STAND',
      'FOREST NAVE',
      'REDWOOD HALL',
    ],
    epithet: [
      'ANCIENT SEQUOIAS',
      'FLUTED TRUNKS',
      'FERN UNDERSTORY',
      'DAPPLED SHAFTS',
    ],
    notes: [
      'Towering fluted cinnamon-bark sequoias rising above a lush fern floor',
      'Cathedral-scale old-growth timber nave pierced by delicate silver light',
      'Quiet giant grove echoing with distant woodpeckers and soft monsoon rain',
    ],
  },
  fungi: {
    adj: [
      'MYCELIUM',
      'PHOSPHOR',
      'SPORE-LIT',
      'BIOLUMINESCENT',
      'GILL-CAP',
      'TURING-SPOTTED',
      'LUMINOUS',
      'DAMP-WOOD',
    ],
    noun: [
      'FUNGAL GROTTO',
      'SPORE GARDEN',
      'MUSHROOM HOLLOW',
      'MYCELIUM GLADE',
      'TOADSTOOL DELL',
      'CAP SANCTUARY',
    ],
    epithet: [
      'GLOWING MYCELIUM',
      'DRIFTING SPORES',
      'LUNA MOTHS',
      'PHOSPHOR CAPS',
    ],
    notes: [
      'Giant Turing-patterned luminous fungi, pulsing mycelium veins & spore plumes',
      'Damp phosphorescent woodland hollow frequented by swallowtail luna moths',
      'Softly glowing gill-caps illuminating mossy logs and floating silk spores',
    ],
  },
  cavern: {
    adj: [
      'KARST',
      'LIMESTONE',
      'DRIPSTONE',
      'STALACTITE',
      'SUBTERRANEAN',
      'QUARTZ-VEINED',
      'ECHOING',
      'VAULTED',
    ],
    noun: [
      'CAVERN',
      'DRIPSTONE VAULT',
      'KARST CHAMBER',
      'GLOWWORM GROTTO',
      'SPELEOTHEM HALL',
      'UNDERGROUND PASS',
    ],
    epithet: [
      'ECHOLOCATING BATS',
      'CALCIUM DRIPS',
      'QUARTZ VEINS',
      'DEEP ECHOES',
    ],
    notes: [
      'Vaulted limestone cavern lined with stalactites, quartz & jinking cave bats',
      'Sheltered subterranean karst hall glowing with faint mineral luminescence',
      'Still underground dripstone passage untouched by surface wind or weather',
    ],
  },
  ruins: {
    adj: [
      'SUNKEN',
      'MOSS-DRAPED',
      'VOUSSOIR',
      'OVERGROWN',
      'WEATHERED-STONE',
      'FORGOTTEN',
      'IVY-CLAD',
      'COLONNADED',
    ],
    noun: [
      'RUINS',
      'AQUEDUCT ARCHES',
      'STONE COURTYARD',
      'COLONNADE',
      'CLOISTER',
      'SANCTUARY WALLS',
    ],
    epithet: [
      'CRUMBLING ARCHES',
      'MOON LILIES',
      'OVERGROWN STONE',
      'QUIET VINES',
    ],
    notes: [
      'Weathered voussoir stone arches draped in catenary vines and moon-lilies',
      'Moss-covered sunken colonnade softened by drifting evening mist',
      'Forgotten courtyard reclaimed by ferns, fireflies and woodland birds',
    ],
  },
  willow: {
    adj: [
      'WEEPING',
      'CURTAIN-BOUGH',
      'BACKWATER',
      'SILK-DRAPED',
      'LOTUS-RIMMED',
      'RIVERBANK',
      'DROOPING',
      'STILL-WATER',
    ],
    noun: [
      'WILLOW MARSH',
      'SLOUGH',
      'WILLOW BANK',
      'LOTUS BASIN',
      'CREEK BEND',
      'WETLAND MIRROR',
    ],
    epithet: [
      'FLOATING LOTUSES',
      'DIVING KINGFISHERS',
      'PERCHING DRAGONFLIES',
      'TRAILING BOUGHS',
    ],
    notes: [
      'Trailing weeping willow curtains, floating Fibonacci lotuses & dragonflies',
      'Still marshy backwater patrolled by cobalt diving kingfishers',
      'Moon-lily banks and reflective creek pools veiled in soft advection mist',
    ],
  },
  bayou: {
    adj: [
      'BLACKWATER',
      'TANNIN',
      'SPANISH-MOSS',
      'SOUTHERN',
      'KNEE-ROOTED',
      'BALD-CYPRESS',
      'MIRROR-SWAMP',
      'HUMID',
    ],
    noun: [
      'BAYOU',
      'CYPRESS SLOUGH',
      'BACKWATER',
      'SWAMP MIRROR',
      'MARSH CHANNEL',
      'WETLAND BASIN',
    ],
    epithet: [
      'GLIDING GATORS',
      'LEAPING FROGS',
      'HANGING MOSS',
      'WATER LILIES',
    ],
    notes: [
      'Blackwater cypress knees, hanging Spanish moss, gliding gators & leaping frogs',
      'Reflective southern swamp dotted with floating lotuses and kingfishers',
      'Humid wetland mirror alive with skimming dragonflies and evening mist',
    ],
  },
  cove: {
    adj: [
      'TIDAL',
      'SILVER-SURF',
      'SHINGLE',
      'CRESCENT',
      'COASTAL',
      'SPRAY-KISSED',
      'NIGHT-TIDE',
      'SHELTERED',
    ],
    noun: [
      'COVE',
      'SHINGLE SHORE',
      'MOONLIT BEACH',
      'TIDAL BAY',
      'SANDY INLET',
      'HARBOR ARC',
    ],
    epithet: ['GERSTNER WAVES', 'SKIMMING TERNS', 'NIGHT HERONS', 'SALT SPRAY'],
    notes: [
      'Gerstner ocean swells rolling onto pale coastal sand beneath soaring herons',
      'Sheltered crescent inlet skimmed by forked-tail terns and sea spray',
      'Open nocturnal shoreline washed by rhythmic tidal surf and coastal mist',
    ],
  },
  seastacks: {
    adj: [
      'BASALT',
      'WAVE-CUT',
      'SPRAY-SWEPT',
      'TIDAL',
      'BREAKER',
      'CLIFF-ARCH',
      'SALINE',
      'STORM-CARVED',
    ],
    noun: [
      'SEA STACKS',
      'COASTAL PILLARS',
      'OCEAN ARCHES',
      'BREAKER SPIRES',
      'HEADLAND ROCKS',
      'TIDE MONOLITHS',
    ],
    epithet: [
      'BREAKING SWELLS',
      'WHITECAP SPRAY',
      'COASTAL TERNS',
      'BASALT ARCHES',
    ],
    notes: [
      'Wave-cut basalt sea stacks battered by whitecap sea spray and ocean swells',
      'Dramatic coastal rock pillars ringed by wave-skimming terns',
      'Salt-swept headland arches rising straight out of nocturnal surf',
    ],
  },
  watchers: {
    adj: [
      'SENTINEL',
      'CLOAKED',
      'MONOLITH-SHADOW',
      'VIGIL',
      'STILL-AIR',
      'DUSK-VEILED',
      'SILENT',
      'TWILIGHT',
    ],
    noun: [
      'SENTINEL GROVE',
      'VIGIL AISLE',
      'SANCTUARY',
      'SHADOWED WALK',
      'WATCHER WOOD',
      'HUSHED CORRIDOR',
    ],
    epithet: [
      'THE STILL SENTINELS',
      'SILENT FIGURES',
      'FALLING LEAVES',
      'THE LONG VIGIL',
    ],
    notes: [
      'Hushed woodland aisle watched by motionless cloaked sentinel figures',
      'Liminal dusk-veiled corridor where fog gathers and leaves drift slowly',
      'Quiet ancient sanctuary of shadowed trunks and peripheral stillness',
    ],
  },
  ocean: {
    adj: [
      'PELAGIC',
      'MID-SEA',
      'ABYSSAL',
      'DEEP-SWELL',
      'OPEN-WATER',
      'SILVER-CREST',
      'BLUE-WATER',
      'OFFSHORE',
    ],
    noun: [
      'OPEN OCEAN',
      'DEEP SWELL',
      'NIGHT CROSSING',
      'PELAGIC EXPANSE',
      'SEA HORIZON',
      'OFFSHORE REACH',
    ],
    epithet: [
      'BREACHING WHALES',
      'PORPOISING DOLPHINS',
      'SOARING ALBATROSS',
      'JONSWAP SWELLS',
    ],
    notes: [
      'Open pelagic JONSWAP swells, breaching humpback whale & porpoising dolphins',
      'Boundless night sea patrolled by dynamic-soaring wandering albatross',
      'Deep offshore waters whipped by whitecap sea spray and ocean storms',
    ],
  },
  jungleriver: {
    adj: [
      'CANOPY-ARCHED',
      'MEANDERING',
      'RAINFOREST',
      'LIANA-DRAPED',
      'EMERALD',
      'TROPICAL',
      'OXBOW',
      'MONSOON',
    ],
    noun: [
      'JUNGLE RIVER',
      'RAINFOREST BEND',
      'LIANA CHANNEL',
      'RIVER CORRIDOR',
      'CANOPY STREAM',
      'TROPICAL REACH',
    ],
    epithet: [
      'DIVING KINGFISHERS',
      'FLOATING LOTUSES',
      'MONSOON SHOWERS',
      'HANGING LIANAS',
    ],
    notes: [
      'Meandering rainforest river lined with lianas, lotuses & diving kingfishers',
      'Lush tropical channel visited by iridescent hummingbirds and dragonflies',
      'Humid emerald waterway swept by warm monsoon showers and rising mist',
    ],
  },
  lagoon: {
    adj: [
      'CAUSTIC-LIT',
      'TURQUOISE',
      'REEF-SHELTERED',
      'ATOLL',
      'CORAL-RIMMED',
      'SHALLOW',
      'TRANSLUCENT',
      'BIOLUMINESCENT',
    ],
    noun: [
      'CORAL LAGOON',
      'REEF ATOLL',
      'CRYSTAL SHALLOWS',
      'MANTA BAY',
      'LAGOON BASIN',
      'STAGHORN REEF',
    ],
    epithet: [
      'GLIDING MANTAS',
      'MOON JELLYFISH',
      'STAGHORN CORAL',
      'OPTICAL CAUSTICS',
    ],
    notes: [
      'Caustic-lit coral lagoon with undulating manta rays & pulsing moon jellyfish',
      'Sheltered turquoise atoll framed by staghorn reefs and floating lotuses',
      'Clear bioluminescent shallows skimmed by coastal terns and sea spray',
    ],
  },
  waterfall: {
    adj: [
      'PLUNGING',
      'SILVER-VEIL',
      'CASCADING',
      'SPRAY-FILLED',
      'THUNDERING',
      'CLIFF-DROP',
      'MIST-SHROUDED',
      'TORRENT',
    ],
    noun: [
      'WATERFALL GORGE',
      'CASCADE BASIN',
      'PLUNGE POOL',
      'FALLS CHASM',
      'CATARACT',
      'SPRAY GORGE',
    ],
    epithet: [
      'PLUNGING WATERS',
      'RISING SPRAY',
      'DIVING KINGFISHERS',
      'MOSSY CLIFFS',
    ],
    notes: [
      'Sheer gorge walls framing a thundering waterfall and mist-filled plunge pool',
      'Mossy cataract basin patrolled by diving kingfishers and warm spray',
      'Silver-veiled cascade roaring into dark stone pools under monsoon rain',
    ],
  },
  quarry: {
    adj: [
      'FLOODED',
      'BENCHED',
      'CUT-SLATE',
      'GRANITE-WALL',
      'DRILL-SCARRED',
      'OVERGROWN',
      'MINERAL-TEAL',
      'RECLAIMED',
    ],
    noun: [
      'ROCK QUARRY',
      'SLATE PIT',
      'GRANITE BASIN',
      'STONE WORKINGS',
      'QUARRY BENCH',
      'EXCAVATION',
    ],
    epithet: [
      'THE MINERAL POOL',
      'CUT GRANITE',
      'CLIFF BIRCHES',
      'TALUS SCREE',
    ],
    notes: [
      'Stepped cut-granite benches, talus scree & a deep mineral-teal flooded pool',
      'Abandoned slate quarry reclaimed by cliff birches, catenary vines & moon-lilies',
      'Sheer blasted rock walls patrolled by rim-soaring hawks and diving kingfishers',
    ],
  },
};

export function getProceduralZoneName(id: ForestZone, seed: number): string {
  const pool = ZONE_NAME_POOLS[id];
  if (!pool) return ZONE_BY_ID[id]?.label ?? id.toUpperCase();
  const h = Math.abs(
    Math.imul(seed ^ ((ZONE_BY_ID[id]?.index ?? 0) * 2654435761), 1597334677),
  );
  const template = h % 4;
  const noun = pool.noun[Math.floor(h / 7) % pool.noun.length];

  if (template === 3) {
    const epithet = pool.epithet[Math.floor(h / 29) % pool.epithet.length];
    return `${noun} OF ${epithet}`;
  }

  // Pick a non-duplicate modifier so words like "CYPRESS CYPRESS" never appear
  const nounWords = new Set(noun.split(/[\s-]+/));
  let adjIdx = Math.floor(h / 13) % pool.adj.length;
  for (let tries = 0; tries < pool.adj.length; tries++) {
    const cand = pool.adj[(adjIdx + tries) % pool.adj.length];
    const candWords = cand.split(/[\s-]+/);
    if (!candWords.some((w) => w.length > 3 && nounWords.has(w))) {
      adjIdx = (adjIdx + tries) % pool.adj.length;
      break;
    }
  }
  return `${pool.adj[adjIdx]} ${noun}`;
}

export function getProceduralZoneDescription(
  id: ForestZone,
  seed: number,
): string {
  const pool = ZONE_NAME_POOLS[id];
  if (!pool || pool.notes.length === 0) return '';
  const h = Math.abs(
    Math.imul(
      (seed + 97) ^ ((ZONE_BY_ID[id]?.index ?? 0) * 2246822519),
      3266489917,
    ),
  );
  return pool.notes[h % pool.notes.length];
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

const OCEAN_NEIGHBORS = new Set<ForestZone>(['cove', 'seastacks', 'lagoon']);
const CALDERA_ALLOWED = new Set<ForestZone>([
  'springs',
  'canyon',
  'dunes',
  'saltflats',
  'quarry',
  'cavern',
  'peaks',
  'steppe',
  'ruins',
]);
const GLACIER_FORBIDDEN = new Set<ForestZone>([
  'dunes',
  'caldera',
  'lagoon',
  'jungleriver',
  'ocean',
  'cove',
  'seastacks',
  'bayou',
  'willow',
  'saltflats',
  'bamboo',
  'fungi',
]);
const CLOUDSEA_FORBIDDEN = new Set<ForestZone>([
  'dunes',
  'caldera',
  'lagoon',
  'jungleriver',
  'ocean',
  'cove',
  'bayou',
  'willow',
  'saltflats',
]);
const WET_TROPICAL = new Set<ForestZone>([
  'jungleriver',
  'bayou',
  'willow',
  'lagoon',
]);
const WET_TROPICAL_FORBIDDEN = new Set<ForestZone>([
  'dunes',
  'saltflats',
  'caldera',
  'glacier',
  'cloudsea',
  'peaks',
]);

export function isValidBiomeTransition(a: ForestZone, b: ForestZone): boolean {
  if (a === b) return false;
  if (a === 'ocean' || b === 'ocean') {
    const other = a === 'ocean' ? b : a;
    if (!OCEAN_NEIGHBORS.has(other)) return false;
  }
  if (a === 'caldera' || b === 'caldera') {
    const other = a === 'caldera' ? b : a;
    if (!CALDERA_ALLOWED.has(other)) return false;
  }
  if (a === 'glacier' || b === 'glacier') {
    const other = a === 'glacier' ? b : a;
    if (GLACIER_FORBIDDEN.has(other)) return false;
  }
  if (a === 'cloudsea' || b === 'cloudsea') {
    const other = a === 'cloudsea' ? b : a;
    if (CLOUDSEA_FORBIDDEN.has(other)) return false;
  }
  if (WET_TROPICAL.has(a) && WET_TROPICAL_FORBIDDEN.has(b)) return false;
  if (WET_TROPICAL.has(b) && WET_TROPICAL_FORBIDDEN.has(a)) return false;
  return true;
}

const RAW_ZONE_BY_ID: Record<
  ForestZone,
  Omit<ZoneMeta, 'index' | 'progressStart' | 'progressMid'>
> = RAW_ZONES.reduce(
  (acc, z) => {
    acc[z.id] = z;
    return acc;
  },
  {} as Record<
    ForestZone,
    Omit<ZoneMeta, 'index' | 'progressStart' | 'progressMid'>
  >,
);

function biomeTransitionCost(a: ForestZone, b: ForestZone): number {
  const za = RAW_ZONE_BY_ID[a];
  const zb = RAW_ZONE_BY_ID[b];
  let cost =
    Math.abs(za.climateElev - zb.climateElev) * 1.15 +
    Math.abs(za.climateMoisture - zb.climateMoisture) * 1.15;
  if (za.climateCoastal && zb.climateCoastal) cost -= 0.35;
  return cost;
}

/**
 * Generates a fresh, ecologically valid 29-biome closed Hamiltonian cycle using
 * randomized Warnsdorff construction + valid 2-opt segment mixing, updating ZONE_LIST
 * and ZONE_BY_ID in-place so the entire 3D world, terrain ecotones, and 3D map stay in sync.
 */
export function randomizeBiomeOrder(seed: number): ForestZone[] {
  let s = seed >>> 0 || 1;
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const allIds = RAW_ZONES.map((z) => z.id);
  const adj = new Map<ForestZone, ForestZone[]>();
  for (const a of allIds) {
    adj.set(
      a,
      allIds.filter((b) => isValidBiomeTransition(a, b)),
    );
  }

  let bestCycle: ForestZone[] | null = null;
  for (let attempt = 0; attempt < 48 && !bestCycle; attempt++) {
    // Start at 'ocean' so its strict coastal entry/exit pair is locked immediately
    const start: ForestZone = 'ocean';
    const oceanNbs = [...(adj.get(start) ?? [])];
    // Pick random exit neighbor for the closing wrap-around edge
    const endIdx = Math.floor(rand() * oceanNbs.length);
    const closingTarget = oceanNbs[endIdx];
    const entryNbs = oceanNbs.filter((n) => n !== closingTarget);
    const firstStep = entryNbs[Math.floor(rand() * entryNbs.length)];

    const visited = new Set<ForestZone>([start, firstStep]);
    const path: ForestZone[] = [start, firstStep];

    let steps = 0;
    const backtrack = (curr: ForestZone): boolean => {
      if (++steps > 1400) return false;
      if (path.length === allIds.length) {
        return curr === closingTarget && isValidBiomeTransition(curr, start);
      }
      const needLast = path.length === allIds.length - 1;
      const candidates = (adj.get(curr) ?? []).filter((n) => {
        if (visited.has(n)) return false;
        if (!needLast && n === closingTarget) return false;
        if (needLast && n !== closingTarget) return false;
        return true;
      });
      if (candidates.length === 0) return false;

      // Warnsdorff degree + climate smoothness + seeded randomness
      const scored = candidates.map((n) => {
        const deg = (adj.get(n) ?? []).filter((m) => !visited.has(m)).length;
        const score =
          deg * 0.8 + biomeTransitionCost(curr, n) * 1.4 + rand() * 3.2;
        return { n, score };
      });
      scored.sort((x, y) => x.score - y.score);

      for (const { n } of scored) {
        visited.add(n);
        path.push(n);
        if (backtrack(n)) return true;
        path.pop();
        visited.delete(n);
      }
      return false;
    };

    if (backtrack(firstStep)) {
      bestCycle = path;
    }
  }

  // Fallback to canonical order if all attempts exhausted
  const cycle = bestCycle ?? [...allIds];

  // Valid 2-opt segment reversals to maximize ordering variety while respecting every boundary rule
  const n = cycle.length;
  for (let iter = 0; iter < 140; iter++) {
    const i = Math.floor(rand() * n);
    const j = (i + 2 + Math.floor(rand() * (n - 3))) % n;
    if (i >= j || j - i < 2 || (i === 0 && j === n - 1)) continue;
    const a = cycle[i];
    const b = cycle[(i + 1) % n];
    const c = cycle[j];
    const d = cycle[(j + 1) % n];
    if (!isValidBiomeTransition(a, c) || !isValidBiomeTransition(b, d)) {
      continue;
    }
    const oldCost = biomeTransitionCost(a, b) + biomeTransitionCost(c, d);
    const newCost = biomeTransitionCost(a, c) + biomeTransitionCost(b, d);
    if (newCost <= oldCost + 0.45) {
      let l = i + 1;
      let r = j;
      while (l < r) {
        const tmp = cycle[l];
        cycle[l] = cycle[r];
        cycle[r] = tmp;
        l++;
        r--;
      }
    }
  }

  // Random cyclic rotation + 50% direction reversal
  const rot = Math.floor(rand() * n);
  const rotated = cycle.slice(rot).concat(cycle.slice(0, rot));
  if (rand() < 0.5) rotated.reverse();

  // Apply in-place so all ES module consumers see the fresh order immediately
  ZONE_LIST.length = 0;
  for (let idx = 0; idx < rotated.length; idx++) {
    const raw = RAW_ZONE_BY_ID[rotated[idx]];
    const meta: ZoneMeta = {
      ...raw,
      index: idx,
      progressStart: idx / ZONE_COUNT,
      progressMid: (idx + 0.5) / ZONE_COUNT,
    };
    ZONE_LIST.push(meta);
    ZONE_BY_ID[meta.id] = meta;
  }

  return rotated;
}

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
  /** Exact WebGL HUD grid dimensions in character cells */
  hudCols: number;
  hudRows: number;
  /** True on narrow phone screens (< 640px) */
  isCompact: boolean;
}
