import * as THREE from 'three';
import { ForestZone, WeatherMood } from './types';
import { TransientWeatherEvent } from './weatherEngine';
import {
  BIOME_CORPUS,
  HAIKU_TORIAWASE_PAIRS,
  MOOD_CORPUS,
  SITUATIONAL_CONTEXT_CORPUS,
  SITUATIONAL_WEATHER_CORPUS,
} from './wordCorpus';

// 32x16 (512-slot) Multi-Script, Directional & HUD Monospace Glyph Atlas
// 0..255  : 1-byte addressable core ASCII + Directional + Full Alphanumeric/Math/HUD (for tWords & tHud)
//   0..31   : Core ASCII + block/stipple density ramp (32)
//   32..47  : Directional 3D surface strokes (16: 5 horiz, 5 vert, 6 slope/curve)
//   48..83  : Compact legacy bank slots (36)
//   84..109 : Uppercase A-Z (26)
//   110..135: Lowercase a-z (26)
//   136..145: Digits 0-9 (10)
//   146..177: ASCII punctuation & operators (32)
//   178..241: Extended Math, Subscripts, Superscripts & HUD symbols (64)
//   242..255: Padding to exact slot 256 (14)
// 256..399: 6 Rich 24-Step Density-Ordered Cross-Script Environmental Texture Banks (GLSL-addressed)
//   256..279: Bank 1 — East Asian Nature Strokes (24)
//   280..303: Bank 2 — Greek & Mathematical (24)
//   304..327: Bank 3 — Cyrillic & Timber Grain (24)
//   328..351: Bank 4 — Hangul Jamo & Geometric (24)
//   352..375: Bank 5 — Braille Stipple & Nordic Runes (24)
//   376..399: Bank 6 — Calligraphic & Structural Strokes (24)
export const DENSITY_RAMP = " ·'`^,:;!i~-+?][}{)(|/\\tvx░▒▓#%@";
export const DIRECTIONAL_STROKES = '─═╌≈∿│║┃┆╎╱╲╭╮╰╯';
export const BANK_EAST_ASIAN_COMPACT = '・ノツミ川山木水火雨雪風';
export const BANK_GREEK_COMPACT = '·δλξπσφψωΔΛΩ';
export const BANK_CYRILLIC_COMPACT = '·глдтпчшфщжЖ';
export const ATLAS_UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const ATLAS_LOWER = 'abcdefghijklmnopqrstuvwxyz';
export const ATLAS_DIGITS = '0123456789';
export const ATLAS_PUNCT = '!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~';
export const ATLAS_MATH_HUD =
  'ƒ₁₂₃₄∂∇ΣπωθΔαβλτ·×−≈∝∥‖⁻⁰¹²³⁴⁵⁶⁷⁸⁹⁽⁾ʸʷⁿᵢ₀ₓᵞᵗηξμσφγκεδ½°♪●◉∘░▒▓─│';

// Expanded 24-step density-ordered cross-script banks (slots 256..399)
export const BANK1_EAST_ASIAN_24 =
  '・ノツミ川山木林森水泉波火炎雨霧雲雪霜風竹苔石影';
export const BANK2_GREEK_24 = '·αβγδεζηθικλμξπρστφχψωΔΩ';
export const BANK3_CYRILLIC_24 = '·гдзжийклмнпртфцчшщъыюяЖ';
export const BANK4_HANGUL_24 = '·ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㅏㅓㅗㅜㅡㅣ╬▓█';
export const BANK5_BRAILLE_RUNIC_24 = '⠁⠃⠇⠏⠟⠿⣿ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛉᛊᛏᛒ';
export const BANK6_CALLIGRAPHIC_24 = '·∘∙∶∷∼∽≋╌╍┄┅┈┉╱╲╳╭╮╰╯◈❖█';

export const ATLAS_UPPER_START = 84;
export const ATLAS_UPPER_END = 109;

const BASE_256_ARRAY: string[] = Array.from(
  DENSITY_RAMP +
    DIRECTIONAL_STROKES +
    BANK_EAST_ASIAN_COMPACT +
    BANK_GREEK_COMPACT +
    BANK_CYRILLIC_COMPACT +
    ATLAS_UPPER +
    ATLAS_LOWER +
    ATLAS_DIGITS +
    ATLAS_PUNCT +
    ATLAS_MATH_HUD,
).slice(0, 256);
while (BASE_256_ARRAY.length < 256) BASE_256_ARRAY.push(' ');

const EXTENDED_BANKS_ARRAY: string[] = Array.from(
  BANK1_EAST_ASIAN_24 +
    BANK2_GREEK_24 +
    BANK3_CYRILLIC_24 +
    BANK4_HANGUL_24 +
    BANK5_BRAILLE_RUNIC_24 +
    BANK6_CALLIGRAPHIC_24,
).slice(0, 256);

export const ATLAS_CHARS_ARRAY: string[] = [
  ...BASE_256_ARRAY,
  ...EXTENDED_BANKS_ARRAY,
].slice(0, 512);

export const ATLAS_CHARS = ATLAS_CHARS_ARRAY.join('');

// Guaranteed ASCII/basic-monospace fallbacks if the user's OS lacks a Unicode glyph (zero tofu!)
export const GLYPH_FALLBACKS: Record<string, string> = {
  '·': '.',
  '∘': 'o',
  '∙': '.',
  '∶': ':',
  '∷': ':',
  '∼': '~',
  '∽': '~',
  '≋': '~',
  '░': ':',
  '▒': '%',
  '▓': '#',
  '█': '#',
  '╬': '+',
  '╳': 'x',
  '◈': '*',
  '❖': '*',
  '─': '-',
  '═': '=',
  '╌': '-',
  '╍': '=',
  '┄': '-',
  '┅': '-',
  '┈': '-',
  '┉': '-',
  '≈': '~',
  '∿': '~',
  '│': '|',
  '║': '|',
  '┃': '|',
  '┆': ':',
  '╎': ':',
  '╱': '/',
  '╲': '\\',
  '╭': '/',
  '╮': '\\',
  '╰': '\\',
  '╯': '/',
  '・': '.',
  ノ: '/',
  ツ: '~',
  ミ: '=',
  川: '|',
  山: '^',
  木: 'T',
  林: 'M',
  森: '#',
  水: '~',
  泉: 'o',
  波: '~',
  火: '*',
  炎: '#',
  雨: ':',
  霧: '%',
  雲: '~',
  雪: '*',
  霜: ':',
  風: '#',
  竹: '|',
  苔: '%',
  石: 'o',
  影: '#',
  α: 'a',
  β: 'B',
  γ: 'y',
  δ: 'd',
  ε: 'e',
  ζ: 'z',
  η: 'n',
  θ: '0',
  ι: 'i',
  κ: 'k',
  λ: 'l',
  μ: 'u',
  ξ: 'x',
  π: 'p',
  ρ: 'p',
  σ: 's',
  τ: 't',
  φ: 'f',
  χ: 'x',
  ψ: 'y',
  ω: 'w',
  Δ: 'A',
  Λ: 'V',
  Ω: 'O',
  г: 'r',
  д: 'd',
  з: '3',
  ж: 'x',
  Ж: 'X',
  и: 'u',
  й: 'u',
  к: 'k',
  л: 'n',
  м: 'm',
  н: 'H',
  п: 'n',
  р: 'p',
  т: 't',
  ф: 'o',
  ц: 'u',
  ч: 'u',
  ш: 'w',
  щ: 'w',
  ъ: 'b',
  ы: 'b',
  ю: 'o',
  я: 'R',
  ㄱ: '7',
  ㄴ: 'L',
  ㄷ: '[',
  ㄹ: 'S',
  ㅁ: 'O',
  ㅂ: 'H',
  ㅅ: '^',
  ㅇ: 'o',
  ㅈ: '^',
  ㅊ: '*',
  ㅋ: '7',
  ㅌ: 'E',
  ㅍ: 'H',
  ㅎ: 'o',
  ㅏ: '|',
  ㅓ: '|',
  ㅗ: '+',
  ㅜ: 'T',
  ㅡ: '-',
  ㅣ: '|',
  '⠁': '.',
  '⠃': ':',
  '⠇': '|',
  '⠏': 'i',
  '⠟': '%',
  '⠿': '#',
  '⣿': '@',
  ᚠ: 'F',
  ᚢ: 'n',
  ᚦ: 'p',
  ᚨ: 'F',
  ᚱ: 'R',
  ᚲ: '<',
  ᚷ: 'X',
  ᚹ: 'P',
  ᚺ: 'H',
  ᚾ: '+',
  ᛁ: '|',
  ᛃ: 's',
  ᛇ: 'I',
  ᛉ: 'Y',
  ᛊ: 'S',
  ᛏ: 'T',
  ᛒ: 'B',
  ƒ: 'f',
  '₁': '1',
  '₂': '2',
  '₃': '3',
  '₄': '4',
  '∂': 'd',
  '∇': 'V',
  Σ: 'E',
  '×': 'x',
  '−': '-',
  '∝': '~',
  '∥': '|',
  '‖': '|',
  '⁻': '-',
  '⁰': '0',
  '¹': '1',
  '²': '2',
  '³': '3',
  '⁴': '4',
  '⁵': '5',
  '⁶': '6',
  '⁷': '7',
  '⁸': '8',
  '⁹': '9',
  '⁽': '(',
  '⁾': ')',
  ʸ: 'y',
  ʷ: 'w',
  ⁿ: 'n',
  ᵢ: 'i',
  '₀': '0',
  ₓ: 'x',
  ᵞ: 'g',
  ᵗ: 't',
  '½': '/',
  '°': 'o',
  '♪': '*',
  '●': '*',
  '◉': 'O',
};

// Precomputed O(1) char -> atlas index map for 1-byte WordField & HudGrid (0..255)
const CHAR_TO_INDEX_MAP = new Map<string, number>();
for (let i = Math.min(255, BASE_256_ARRAY.length - 1); i >= 0; i--) {
  // Prefer the dedicated alphanumeric/punct/HUD slots (84..255) over density/bank slots
  if (i >= ATLAS_UPPER_START || !CHAR_TO_INDEX_MAP.has(BASE_256_ARRAY[i])) {
    CHAR_TO_INDEX_MAP.set(BASE_256_ARRAY[i], i);
  }
}
CHAR_TO_INDEX_MAP.set(' ', 0);

/** Maps any character (case-preserving for HUD, or uppercase for poetry) into 0..255 */
export function charToAtlasIndex(ch: string, preserveCase = false): number {
  if (ch === ' ') return 0;
  const key = preserveCase ? ch : ch.toUpperCase();
  const exact = CHAR_TO_INDEX_MAP.get(key);
  if (exact !== undefined) return exact;
  const upper = CHAR_TO_INDEX_MAP.get(ch.toUpperCase());
  if (upper !== undefined) return upper;
  const fb = GLYPH_FALLBACKS[ch];
  if (fb) {
    const fbIdx = CHAR_TO_INDEX_MAP.get(fb);
    if (fbIdx !== undefined) return fbIdx;
  }
  return 0;
}

// Context-matched native 1:1 ASCII math equations (reduced incidence ~7% in-scene)
const ZONE_EQUATIONS: Record<ForestZone, string[]> = {
  pines: ['FBM(P+FBM(P))', 'R=R0*0.66^N', 'DO/DT=W+K*SIN(DO)'],
  clearing: ['V=S+A+C', 'R=A*EXP(B*O)', 'DV=O(U-V)DT+SDW'],
  downs: ['H=A*FBM(P)+B*SIN', 'Y=A*SIN(KX-WT)'],
  peaks: ['R=1-ABS(FBM(P))', 'U(Y)=U*LN(Y/Z0)'],
  canyon: ['S(Y)=SIN(2Y)+FBM', 'DV=O(U-V)DT+SDW'],
  caldera: ['T=T0*EXP(-AY)*FBM', 'V(R)=1-(R/R0)^N', 'Y=V0*T-0.5*G*T^2'],
  cavern: ['E(T)=E0*EXP(-GT)', 'R=R0*EXP(-K*Z)'],
  bayou: ['Y=A*COSH(X/A)', 'F=F0+(1-F0)(1-C)^5'],
  steppe: ['Y=A*SIN(KX-WT)', 'M=-2.5*LOG10(F)'],
  dunes: ['H=A*SIN(KX+ASIN)', 'Q=K*(U-UT)^3'],
  cove: ['Y=SUM(A*COS(KX-WT))', 'F=F0+(1-F0)(1-C)^5'],
  watchers: ['DV=O(U-V)DT+SDW', 'Y=A*COSH(X/A)'],
  bamboo: ['YK=L*(1-EXP(-AK))', 'Y=A*SIN(KX-WT)'],
  saltflats: ['MIN||P-CI||', 'F=F0+(1-F0)(1-C)^5'],
  willow: ['Z(S)=-K*S^2', 'DO/DT=W+K*SIN(DO)'],
  redwood: ['R(O)=R0(1+E*COS(MO))', 'I(O)=(1-G^2)/(1+G^2)^1.5'],
  glacier: ['I=I0*EXP(-A*D)', 'R=R0*EXP(-K*Z)'],
  springs: ['DT/DT+U*NT=KN^2T', 'MIN||P-CI||'],
  seastacks: ['Y=SUM(A*COS(KX-WT))', 'FBM(P+FBM(P))'],
  ruins: ["H'=H-L*FBM(2P)", 'Y=A*COSH(X/A)'],
  birch: ["O''+GO'+W^2*SIN(O)", 'R=R0*0.66^N'],
  moor: ['R(O)=A*EXP(B*O)', 'H=A*FBM(P)+B*SIN'],
  fungi: ['DU/DT=DN^2U-UV^2', 'DZ/DT=VB+FBM(P)'],
  cloudsea: ['YC=A*FBM(X-VT,Z)', 'M=-2.5*LOG10(F)'],
  ocean: ['N=SUM(A*COS(KX-WT))', 'W=SQRT(G*K)', 'Y=V0*T-0.5*G*T^2'],
  jungleriver: ['O(S)=O0*COS(2PI*S/L)', 'DU/DT+(U*N)U=CURL'],
  lagoon: ['IC=1/ABS(DET(J))', 'R(T)=R0(1+A*SIN(WT))'],
  waterfall: ['Y=H0-0.5*G*T^2', 'J0(KR)*EXP(-GT)'],
  quarry: ['H=DH*FLOOR(H/DH)', '||NH||<=TAN(34)'],
};

const WEATHER_EQUATIONS: Record<TransientWeatherEvent, string[]> = {
  calm: ['DO/DT=W+K*SIN(DO)', 'FBM(P+FBM(P))'],
  'rain-squall': ['U(Y)=U*LN(Y/Z0)', 'V=V_WIND+V_TERM'],
  'snow-flurry': ['X=A*SIN(WT)+CURL', 'VT=K*R^0.5'],
  blizzard: ['U(Y)=U*LN(Y/Z0)', 'DU=O(U0-U)DT+SDW'],
  'fog-bank': ['T(Y)=S0*EXP(-B*Y)'],
  'mist-surge': ['DC/DT+V*NC=DN^2C'],
  'heat-lightning': ['I(T)=A*EXP(-T/T0)'],
  'pollen-updraft': ['DZ/DT=VB+FBM(P)'],
  'falling-leaves': ["O''+GO'+W^2*SIN(O)"],
  'volcanic-embers': ['DZ/DT=VB+FBM(P)', 'V(R)=1-(R/R0)^N'],
  'ocean-storm': ['N=SUM(A*COS(KX-WT))', 'J=1-SUM(Q*K*A*COS)'],
  'monsoon-shower': ['U(Y)=U*LN(Y/Z0)', 'V=V_WIND+V_TERM'],
  sandstorm: ['Q=C*(R/G)*(U*-UT)*U*^2', 'DU=O(U0-U)DT+SDW'],
  'diamond-dust': ['UK=SQRT(GH*SIN/CD)', 'I(T)=CRYSTAL-DRIFT'],
  'sea-spray': ['DF/DR~U10^3.41', 'N=SUM(A*COS(KX-WT))'],
  'ash-fall': ['WS=SQRT(4GDPR/3CDRA)', 'DZ/DT=VB+FBM(P)'],
};

const IMPERFECTION_GLYPHS = [3, 5, 6, 8, 9, 10, 11, 13, 15, 20, 21, 22];

type TransitionStyle = 'crystallize-lr' | 'center-bloom' | 'rain-settle';

interface ActiveWord {
  text: string;
  originZone: ForestZone;
  x: number;
  y: number;
  vx: number;
  vy: number;
  bobAmp: number;
  bobFreq: number;
  age: number;
  lifetime: number;
  isEerie: boolean;
  isFormula: boolean;
  seed: number;
  offsetCharIdx: number;
  offsetDir: number;
  style: TransitionStyle;
  unraveling: boolean;
}

export interface WordFieldContext {
  delta: number;
  zone: ForestZone;
  weather: WeatherMood;
  transientEvent: TransientWeatherEvent;
  effectiveUnease: number;
  loopCount: number;
  elevation: number;
  windX: number;
  isStill: boolean;
  cameraTurnX: number;
  anomalyVisible: boolean;
  enabled: boolean;
  frequency: number;
}

export class WordField {
  width = 128;
  height = 72;
  data: Uint8Array;
  texture: THREE.DataTexture;

  private words: ActiveWord[] = [];
  private recentHistory: string[] = [];
  private spawnTimer = 0.25;
  private lastZone: ForestZone = 'pines';
  private rasterAccum = 0; // Throttle DataTexture upload to ~24Hz for 60 FPS smoothness
  private slideBurstTime = 0;
  private slideBurstVx = 0;
  private slideBurstVy = 0;
  // Queued second half of a spatial haiku toriawase pair (arrives ~1.25s later across open ma!)
  private pendingHaiku: {
    text: string;
    delay: number;
    originZone: ForestZone;
    targetQuadrantX: number; // 0 = left, 1 = right
    targetQuadrantY: number; // 0 = top, 1 = bottom
  } | null = null;

  constructor(cols = 128, rows = 72) {
    this.width = Math.max(24, cols);
    this.height = Math.max(16, rows);
    this.data = new Uint8Array(this.width * this.height * 4);
    this.texture = this.createTexture(this.data, this.width, this.height);
  }

  /** Triggers a cohesive stationary-grid Poetic Text Slide glitch */
  triggerTextSlide(dirX: number, dirY: number, duration = 0.55) {
    this.slideBurstTime = duration;
    this.slideBurstVx = dirX * 14.0;
    this.slideBurstVy = dirY * 6.5;
  }

  getActiveCount(): number {
    return this.words.length;
  }

  /** Returns an atlas character index from a currently visible haiku word (for Typographic Haiku Bleed!) */
  getActiveHaikuCharIndex(): number {
    for (let i = 0; i < this.words.length; i++) {
      const w = this.words[i];
      if (!w.isFormula && w.text.length >= 3) {
        const ch = w.text[Math.floor(Math.random() * w.text.length)];
        const idx = charToAtlasIndex(ch);
        if (idx >= ATLAS_UPPER_START && idx <= ATLAS_UPPER_END) return idx;
      }
    }
    return ATLAS_UPPER_START + 12; // 'M' fallback
  }

  private createTexture(
    data: Uint8Array,
    width: number,
    height: number,
  ): THREE.DataTexture {
    const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }

  resize(cols: number, rows: number): THREE.DataTexture {
    const nextW = Math.max(24, Math.min(420, cols));
    const nextH = Math.max(16, Math.min(260, rows));
    if (nextW === this.width && nextH === this.height) {
      return this.texture;
    }
    const scaleX = nextW / this.width;
    const scaleY = nextH / this.height;
    for (const w of this.words) {
      w.x *= scaleX;
      w.y *= scaleY;
    }
    this.width = nextW;
    this.height = nextH;
    this.data = new Uint8Array(this.width * this.height * 4);
    this.texture.dispose();
    this.texture = this.createTexture(this.data, this.width, this.height);
    return this.texture;
  }

  private pickFreshFrom(pool: string[]): string {
    if (pool.length === 0) return 'quiet';
    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = pool[Math.floor(Math.random() * pool.length)];
      if (!this.recentHistory.includes(candidate)) {
        return candidate;
      }
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  private pickGenerativeItem(ctx: WordFieldContext): {
    text: string;
    isEerie: boolean;
    isFormula: boolean;
  } {
    const {
      zone,
      weather,
      transientEvent,
      effectiveUnease,
      loopCount,
      elevation,
      isStill,
      anomalyVisible,
    } = ctx;
    const roll = Math.random();

    // Reduced in-landscape math equation incidence (~7%) since top-left HUD & bottom code stream show math
    if (roll < 0.07) {
      const useWeatherEq = transientEvent !== 'calm' && Math.random() < 0.65;
      const list = useWeatherEq
        ? WEATHER_EQUATIONS[transientEvent]
        : ZONE_EQUATIONS[zone];
      const text = list[Math.floor(Math.random() * list.length)];
      return { text, isEerie: false, isFormula: true };
    }

    // 16% chance to spawn an intentional SIMULTANEOUS ECHO of a poetic word already visible on screen
    const livePoetic = this.words.filter((w) => !w.isFormula && !w.unraveling);
    if (livePoetic.length > 0 && roll < 0.23) {
      const liveWord =
        livePoetic[Math.floor(Math.random() * livePoetic.length)];
      return {
        text: liveWord.text,
        isEerie: liveWord.isEerie || Math.random() < effectiveUnease * 0.5,
        isFormula: false,
      };
    }

    // 22% active situational weather pool (strongly reflective when weather is active)
    if (transientEvent !== 'calm' && roll < 0.45) {
      const wPool =
        SITUATIONAL_WEATHER_CORPUS[transientEvent] ??
        SITUATIONAL_WEATHER_CORPUS.calm;
      return {
        text: this.pickFreshFrom(wPool),
        isEerie:
          transientEvent === 'blizzard' ||
          transientEvent === 'fog-bank' ||
          transientEvent === 'heat-lightning',
        isFormula: false,
      };
    }

    // 16% environmental situation pool (stillness, altitude, cavern, water, clear sky, wildlife/anomaly)
    if (roll < 0.61) {
      if (isStill && Math.random() < 0.55) {
        return {
          text: this.pickFreshFrom(SITUATIONAL_CONTEXT_CORPUS.stillness),
          isEerie: false,
          isFormula: false,
        };
      }
      if (zone === 'cavern') {
        return {
          text: this.pickFreshFrom(SITUATIONAL_CONTEXT_CORPUS.subterranean),
          isEerie: Math.random() < 0.45,
          isFormula: false,
        };
      }
      if (elevation > 3.2) {
        return {
          text: this.pickFreshFrom(SITUATIONAL_CONTEXT_CORPUS.highAltitude),
          isEerie: Math.random() < 0.35,
          isFormula: false,
        };
      }
      if (zone === 'bayou' || zone === 'cove') {
        return {
          text: this.pickFreshFrom(SITUATIONAL_CONTEXT_CORPUS.nearWater),
          isEerie: Math.random() < 0.3,
          isFormula: false,
        };
      }
      if (anomalyVisible || Math.random() < 0.35) {
        return {
          text: this.pickFreshFrom(SITUATIONAL_CONTEXT_CORPUS.wildlifeNearby),
          isEerie: anomalyVisible,
          isFormula: false,
        };
      }
      return {
        text: this.pickFreshFrom(SITUATIONAL_CONTEXT_CORPUS.clearNightSky),
        isEerie: false,
        isFormula: false,
      };
    }

    // 9% ambient mood or loop-act motif
    if (roll < 0.7) {
      if (Math.random() < 0.5) {
        return {
          text: this.pickFreshFrom(MOOD_CORPUS[weather]),
          isEerie: weather === 'violet-eclipse',
          isFormula: false,
        };
      }
      const actPool =
        loopCount <= 1
          ? SITUATIONAL_CONTEXT_CORPUS.act0
          : loopCount === 2
            ? SITUATIONAL_CONTEXT_CORPUS.act1
            : SITUATIONAL_CONTEXT_CORPUS.act2;
      return {
        text: this.pickFreshFrom(actPool),
        isEerie: loopCount >= 2 && Math.random() < 0.5,
        isFormula: false,
      };
    }

    // 30%+ rich 10x biome-specific calm/eerie lexicon
    const zPool = BIOME_CORPUS[zone];
    const eerieChance = Math.min(
      0.82,
      effectiveUnease * 0.7 + loopCount * 0.06,
    );
    const isEerie = Math.random() < eerieChance;
    const list = isEerie ? zPool.eerie : zPool.calm;
    return {
      text: this.pickFreshFrom(list),
      isEerie,
      isFormula: false,
    };
  }

  private spawnAtRegion(
    text: string,
    isEerie: boolean,
    isFormula: boolean,
    ctx: WordFieldContext,
    quadX?: number,
    quadY?: number,
  ) {
    const maxX = Math.max(4, this.width - text.length - 4);
    const minY = 6;
    const maxY = Math.max(8, this.height - 5);

    const loX = quadX === 1 ? Math.min(maxX, this.width * 0.52) : 4;
    const hiX =
      quadX === 0
        ? Math.max(loX + 2, Math.min(maxX, this.width * 0.48 - text.length))
        : maxX;
    const loY = quadY === 1 ? Math.min(maxY, this.height * 0.54) : minY;
    const hiY = quadY === 0 ? Math.max(loY + 2, this.height * 0.44) : maxY;

    let chosenX = loX + Math.random() * Math.max(1, hiX - loX);
    let chosenY = loY + Math.random() * Math.max(1, hiY - loY);

    for (let attempt = 0; attempt < 22; attempt++) {
      const cx = loX + Math.random() * Math.max(1, hiX - loX);
      const cy = loY + Math.random() * Math.max(1, hiY - loY);
      let isolated = true;
      for (const existing of this.words) {
        const dx = Math.abs(cx - existing.x);
        const dy = Math.abs(cy - existing.y);
        if (dx < 14 && dy < 5) {
          isolated = false;
          break;
        }
      }
      if (isolated) {
        chosenX = cx;
        chosenY = cy;
        break;
      }
    }

    if (!isFormula) {
      this.recentHistory.push(text);
      if (this.recentHistory.length > 44) this.recentHistory.shift();
    }

    const breezeDir =
      Math.abs(ctx.windX) > 0.2
        ? Math.sign(ctx.windX)
        : Math.random() < 0.65
          ? 1
          : -1;
    const vx = breezeDir * (0.45 + Math.random() * 0.85) + ctx.windX * 0.38;
    const vy = (Math.random() - 0.5) * 0.22;

    const hasOffset =
      !isFormula &&
      Math.random() < 0.32 &&
      text.length >= 4 &&
      !text.includes(' ');
    const offsetCharIdx = hasOffset
      ? 1 + Math.floor(Math.random() * (text.length - 2))
      : -1;

    const styleRoll = Math.random();
    const style: TransitionStyle =
      styleRoll < 0.48
        ? 'crystallize-lr'
        : styleRoll < 0.8
          ? 'center-bloom'
          : 'rain-settle';

    this.words.push({
      text,
      originZone: ctx.zone,
      x: chosenX,
      y: chosenY,
      vx,
      vy,
      bobAmp: isFormula ? 0.2 : 0.36 + Math.random() * 0.55,
      bobFreq: 0.48 + Math.random() * 0.5,
      age: 0,
      lifetime: 7.4 + Math.random() * 3.8,
      isEerie,
      isFormula,
      seed: Math.random() * 100,
      offsetCharIdx,
      offsetDir: Math.random() < 0.5 ? -1 : 1,
      style,
      unraveling: false,
    });
  }

  private spawnIsolatedWord(ctx: WordFieldContext) {
    // ~36% chance to spawn a classical/contemporary Haiku Toriawase spatial pair across open negative space (ma)!
    if (!this.pendingHaiku && Math.random() < 0.36) {
      const biomePairs = HAIKU_TORIAWASE_PAIRS[ctx.zone] ?? [];
      const univPairs = HAIKU_TORIAWASE_PAIRS.universal ?? [];
      const pool =
        biomePairs.length > 0 && Math.random() < 0.72 ? biomePairs : univPairs;
      if (pool.length > 0) {
        const [macroImg, microTurn] =
          pool[Math.floor(Math.random() * pool.length)];
        const qX = Math.random() < 0.5 ? 0 : 1;
        this.spawnAtRegion(macroImg, false, false, ctx, qX, 0);
        this.pendingHaiku = {
          text: microTurn,
          delay: 1.25, // quiet breath pause (kire) before the juxtaposed micro turn appears!
          originZone: ctx.zone,
          targetQuadrantX: 1 - qX,
          targetQuadrantY: 1,
        };
        return;
      }
    }

    const { text, isEerie, isFormula } = this.pickGenerativeItem(ctx);
    this.spawnAtRegion(text, isEerie, isFormula, ctx);
  }

  update(ctx: WordFieldContext) {
    if (!ctx.enabled) {
      if (this.words.length > 0) {
        this.words = [];
        this.data.fill(0);
        this.texture.needsUpdate = true;
      }
      return;
    }

    // Detect biome crossing: gently unravel outgoing biome words so new biome poetry emerges cleanly
    if (ctx.zone !== this.lastZone) {
      this.lastZone = ctx.zone;
      for (const w of this.words) {
        if (w.originZone !== ctx.zone && !w.unraveling) {
          w.unraveling = true;
          w.lifetime = Math.min(w.lifetime, w.age + 1.45);
          w.vx += (Math.random() - 0.5) * 2.2;
        }
      }
      this.spawnTimer = Math.min(this.spawnTimer, 0.12);
    }

    // Deliver queued second half of a spatial haiku pair across open negative space (ma)
    if (this.pendingHaiku) {
      this.pendingHaiku.delay -= ctx.delta;
      if (this.pendingHaiku.delay <= 0) {
        const h = this.pendingHaiku;
        this.pendingHaiku = null;
        if (h.originZone === ctx.zone) {
          this.spawnAtRegion(
            h.text,
            false,
            false,
            ctx,
            h.targetQuadrantX,
            h.targetQuadrantY,
          );
        }
      }
    }

    // Rich poetic constellation: up to 20 simultaneous isolated kigo & haiku cuts
    this.spawnTimer -= ctx.delta * ctx.frequency;
    if (this.spawnTimer <= 0 && this.words.length < 20) {
      this.spawnIsolatedWord(ctx);
      this.spawnTimer = 0.48 + Math.random() * 0.44;
    }

    // Decay Poetic Text Slide burst
    const sliding = this.slideBurstTime > 0;
    if (sliding) {
      this.slideBurstTime = Math.max(0, this.slideBurstTime - ctx.delta);
    }

    for (let i = this.words.length - 1; i >= 0; i--) {
      const w = this.words[i];
      w.age += ctx.delta;
      if (w.age >= w.lifetime) {
        this.words.splice(i, 1);
        continue;
      }

      // Subtle motion parallax from pointer/camera steering & wind + optional Poetic Text Slide
      const burstMask = sliding && i % 2 === 0 ? 1.0 : 0.0;
      w.x +=
        (w.vx - ctx.cameraTurnX * 1.45 + this.slideBurstVx * burstMask) *
        ctx.delta;
      w.y += (w.vy + this.slideBurstVy * burstMask) * ctx.delta;
    }

    // Throttle DataTexture rasterization & GPU upload to 24Hz (huge CPU/GPU win, imperceptible on ASCII grid)
    this.rasterAccum += ctx.delta;
    if (this.rasterAccum < 1 / 24 && !sliding) {
      return;
    }
    this.rasterAccum = 0;
    this.data.fill(0);

    for (let i = 0; i < this.words.length; i++) {
      const w = this.words[i];
      const t = w.age / w.lifetime;
      const baseRow = Math.round(
        w.y + Math.sin(w.age * w.bobFreq + w.seed) * w.bobAmp,
      );
      const startCol = Math.round(w.x);
      const len = w.text.length;

      // Faint trailing stipple ghost behind sliding poetic words
      if (sliding && i % 2 === 0 && !w.isFormula) {
        const trailCol = startCol - Math.sign(this.slideBurstVx || 1);
        if (
          trailCol >= 0 &&
          trailCol < this.width &&
          baseRow >= 0 &&
          baseRow < this.height
        ) {
          const tp = (baseRow * this.width + trailCol) * 4;
          if (90 > this.data[tp + 1]) {
            this.data[tp] = 6; // ':' stipple ghost
            this.data[tp + 1] = 90;
            this.data[tp + 2] = 0;
            this.data[tp + 3] = 255;
          }
        }
      }

      for (let c = 0; c < len; c++) {
        const col = startCol + c;
        if (col < 0 || col >= this.width) continue;

        const targetIdx = charToAtlasIndex(w.text[c]);
        if (targetIdx === 0) continue;

        // Per-character transition envelope depending on style
        let charInOffset: number;
        let charOutOffset: number;
        let settleDrop = 0;

        if (w.style === 'center-bloom') {
          const distFromCenter =
            Math.abs(c - (len - 1) * 0.5) / Math.max(1, len * 0.5);
          charInOffset = distFromCenter * 0.16;
          charOutOffset = (1 - distFromCenter) * 0.16;
        } else if (w.style === 'rain-settle') {
          const frac = c / Math.max(1, len);
          charInOffset = frac * 0.15;
          charOutOffset = frac * 0.15;
          const settleProgress = THREE.MathUtils.clamp(
            (t - charInOffset) / 0.16,
            0,
            1,
          );
          settleDrop = Math.round((1 - settleProgress) * -2.0);
        } else {
          const frac = c / Math.max(1, len);
          charInOffset = frac * 0.16;
          charOutOffset = (1 - frac) * 0.16;
        }

        const localIn = THREE.MathUtils.clamp((t - charInOffset) / 0.17, 0, 1);
        const localOut = THREE.MathUtils.clamp(
          (1 - t - charOutOffset) / 0.22,
          0,
          1,
        );
        const presence = Math.min(localIn, localOut);
        if (presence <= 0.02) continue;

        const row =
          baseRow + settleDrop + (c === w.offsetCharIdx ? w.offsetDir : 0);
        if (row < 0 || row >= this.height) continue;

        let glyphIdx = targetIdx;

        // Crystallize in & erode out through ambient ASCII density glyphs
        if (!w.isFormula) {
          const impTick = Math.floor(w.age * 2.8 + w.seed * 0.3 + c * 1.7);
          const impRoll = Math.abs(
            Math.sin(w.seed * 19.3 + c * 31.7 + impTick * 12.9),
          );

          if (presence < 0.42 || w.unraveling) {
            // Crystallizing from or eroding back into ASCII density dust
            if (impRoll > presence * 1.65) {
              glyphIdx = 1 + Math.floor(impRoll * 9);
            }
          } else {
            if (impRoll > 0.968) {
              if (impRoll > 0.986) continue;
              glyphIdx = 1;
            } else if (impRoll > 0.928) {
              glyphIdx =
                IMPERFECTION_GLYPHS[
                  Math.floor(impRoll * 100) % IMPERFECTION_GLYPHS.length
                ];
            }
          }
        }

        const alphaByte = Math.round(
          THREE.MathUtils.clamp(presence * 255, 0, 255),
        );
        const pIdx = (row * this.width + col) * 4;
        if (alphaByte >= this.data[pIdx + 1]) {
          this.data[pIdx] = glyphIdx;
          this.data[pIdx + 1] = alphaByte;
          this.data[pIdx + 2] = w.isFormula ? 128 : w.isEerie ? 255 : 0;
          this.data[pIdx + 3] = 255;
        }
      }
    }

    this.texture.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
  }
}
