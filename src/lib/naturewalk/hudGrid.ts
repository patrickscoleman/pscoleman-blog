import * as THREE from 'three';
import { charToAtlasIndex } from './words';

export type HudHoverTarget =
  | 'map'
  | 'sound'
  | 'full'
  | 'info'
  | 'exit'
  | 'enter-sound'
  | 'enter-silent'
  | null;

export interface HudRenderInput {
  hasEntered: boolean;
  isPlaying: boolean;
  mapOpen: boolean;
  zenFullscreen: boolean;
  compact: boolean;
  topRowOffset: number;
  zoneLabel: string;
  loopCount: number;
  weatherLabel: string;
  formulas: string[];
  musicLine: string;
  streamLine: string;
  soundEnabled: boolean;
  soundActive: boolean;
  beatPulse: number;
  hoverTarget: HudHoverTarget;
  showInitialHint: boolean;
}

const ROLE_ACCENT = 1;
const ROLE_META = 2;
const ROLE_FORMULA = 3;
const ROLE_MUSIC = 4;
const ROLE_CODE = 5;
const ROLE_BUTTON = 6;
const ROLE_HOVER = 7;

const SUBSCRIPTS = ['₁', '₂', '₃', '₄'];

/**
 * 1:1 WebGL ASCII-Layer HUD Grid (`tHud` DataTexture).
 * Adapts seamlessly between full desktop telemetry and compact mobile phone layout
 * while respecting safe-area top insets (Dynamic Island / notch).
 */
export class HudGrid {
  width = 128;
  height = 72;
  data: Uint8Array;
  texture: THREE.DataTexture;

  private lastSignature = '';

  constructor(cols = 128, rows = 72) {
    this.width = Math.max(32, cols);
    this.height = Math.max(18, rows);
    this.data = new Uint8Array(this.width * this.height * 4);
    this.texture = this.createTexture(this.data, this.width, this.height);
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
    const nextW = Math.max(32, Math.min(320, cols));
    const nextH = Math.max(18, Math.min(200, rows));
    if (nextW === this.width && nextH === this.height) {
      return this.texture;
    }
    this.width = nextW;
    this.height = nextH;
    this.data = new Uint8Array(this.width * this.height * 4);
    this.lastSignature = '';
    this.texture.dispose();
    this.texture = this.createTexture(this.data, this.width, this.height);
    return this.texture;
  }

  private setWash(col: number, row: number, washByte = 96) {
    if (col < 0 || col >= this.width || row < 0 || row >= this.height) return;
    const p = (row * this.width + col) * 4;
    if (this.data[p + 1] < washByte) {
      this.data[p + 1] = washByte;
      this.data[p + 3] = 255;
    }
  }

  private writeText(
    col: number,
    row: number,
    text: string,
    role: number,
    maxCol: number,
    alphaByte = 245,
    padWash = true,
  ): number {
    if (row < 0 || row >= this.height) return col;
    const chars = Array.from(text);
    const startCol = col;
    let curCol = col;

    if (padWash) {
      this.setWash(startCol - 1, row, 108);
    }

    for (let i = 0; i < chars.length; i++) {
      if (curCol >= maxCol || curCol >= this.width) break;
      const ch = chars[i];
      if (curCol >= 0) {
        const p = (row * this.width + curCol) * 4;
        if (ch === ' ') {
          if (this.data[p + 1] < 118) {
            this.data[p] = 0;
            this.data[p + 1] = 118;
            this.data[p + 2] = role;
            this.data[p + 3] = 255;
          }
        } else {
          const idx = charToAtlasIndex(ch, true);
          this.data[p] = idx;
          this.data[p + 1] = alphaByte;
          this.data[p + 2] = role;
          this.data[p + 3] = 255;
        }
      }
      curCol++;
    }

    if (padWash) {
      this.setWash(curCol, row, 108);
    }
    return curCol;
  }

  static getButtonLabels(
    mapOpen: boolean,
    soundEnabled: boolean,
    soundActive: boolean,
    compact = false,
    zenFullscreen = false,
  ): {
    mapLabel: string;
    soundLabel: string;
    fullLabel: string;
    infoLabel: string;
    exitLabel: string;
  } {
    if (compact) {
      return {
        mapLabel: mapOpen ? '[X]' : '[MAP]',
        soundLabel: soundEnabled ? (soundActive ? '[♪]' : '[♪]') : '[♪x]',
        fullLabel: zenFullscreen ? '[-]' : '[+]',
        infoLabel: '[i]',
        exitLabel: '[ART]',
      };
    }
    const mapLabel = mapOpen ? '[ CLOSE MAP ]' : '[ MAP ]';
    const soundLabel = soundEnabled
      ? soundActive
        ? '[ SOUND ON ]'
        : '[ SOUND ]'
      : '[ SOUND OFF ]';
    return {
      mapLabel,
      soundLabel,
      fullLabel: zenFullscreen ? '[ EXIT FULL ]' : '[ FULL ]',
      infoLabel: '[ INFO ]',
      exitLabel: '[ ART ]',
    };
  }

  static getEntryLayout(
    cols: number,
    rows: number,
    topRowOffset: number,
    compact: boolean,
  ): {
    topRow: number;
    marginX: number;
    exitLabel: string;
    exitCol: number;
    titleText: string;
    titleRow: number;
    titleCol: number;
    soundLabel: string;
    soundRow: number;
    soundCol: number;
    silentLabel: string;
    silentRow: number;
    silentCol: number;
  } {
    const topRow = Math.max(1, Math.min(8, 1 + topRowOffset));
    const marginX = compact ? 1 : 2;
    const exitLabel = compact ? '[ART]' : '[ ART ]';
    const exitCol = Math.max(2, cols - marginX - exitLabel.length);
    const centerRow = Math.max(6, Math.floor(rows * 0.46));
    const titleText = '● NATURE WALK';
    const soundLabel = '[ ENTER WITH SOUND ]';
    const silentLabel = '[ ENTER SILENTLY ]';
    return {
      topRow,
      marginX,
      exitLabel,
      exitCol,
      titleText,
      titleRow: centerRow - 3,
      titleCol: Math.max(1, Math.floor((cols - titleText.length) * 0.5)),
      soundLabel,
      soundRow: centerRow,
      soundCol: Math.max(1, Math.floor((cols - soundLabel.length) * 0.5)),
      silentLabel,
      silentRow: centerRow + 3,
      silentCol: Math.max(1, Math.floor((cols - silentLabel.length) * 0.5)),
    };
  }

  update(input: HudRenderInput) {
    const beatBucket = input.isPlaying && input.beatPulse > 0.35 ? 1 : 0;
    const sig = [
      this.width,
      this.height,
      input.hasEntered ? 1 : 0,
      input.compact ? 1 : 0,
      input.zenFullscreen ? 1 : 0,
      input.topRowOffset,
      input.isPlaying ? 1 : 0,
      input.mapOpen ? 1 : 0,
      input.zoneLabel,
      input.loopCount,
      input.weatherLabel,
      input.formulas.join('|'),
      input.musicLine,
      input.streamLine,
      input.soundEnabled ? 1 : 0,
      input.soundActive ? 1 : 0,
      beatBucket,
      input.hoverTarget ?? '',
      input.showInitialHint ? 1 : 0,
    ].join('§');

    if (sig === this.lastSignature) return;
    this.lastSignature = sig;

    this.data.fill(0);

    // Pre-entry Quiet Threshold rendered directly inside the WebGL ASCII grid (100% on-brand!)
    if (!input.hasEntered) {
      const L = HudGrid.getEntryLayout(
        this.width,
        this.height,
        input.topRowOffset,
        input.compact,
      );
      this.writeText(
        L.exitCol,
        L.topRow,
        L.exitLabel,
        input.hoverTarget === 'exit' ? ROLE_HOVER : ROLE_META,
        this.width - 1,
        input.hoverTarget === 'exit' ? 255 : 210,
      );
      // Soft dark cell-wash halo behind the threshold text so it reads calmly over any biome
      for (let r = L.titleRow - 1; r <= L.silentRow + 1; r++) {
        for (
          let c = Math.max(1, L.soundCol - 3);
          c <= Math.min(this.width - 2, L.soundCol + L.soundLabel.length + 2);
          c++
        ) {
          this.setWash(c, r, 118);
        }
      }
      this.writeText(
        L.titleCol,
        L.titleRow,
        L.titleText,
        ROLE_ACCENT,
        this.width - 1,
        245,
      );
      this.writeText(
        L.soundCol,
        L.soundRow,
        L.soundLabel,
        input.hoverTarget === 'enter-sound' ? ROLE_HOVER : ROLE_BUTTON,
        this.width - 1,
        255,
      );
      this.writeText(
        L.silentCol,
        L.silentRow,
        L.silentLabel,
        input.hoverTarget === 'enter-silent' ? ROLE_HOVER : ROLE_META,
        this.width - 1,
        input.hoverTarget === 'enter-silent' ? 250 : 190,
      );
      this.texture.needsUpdate = true;
      return;
    }

    const topRow = Math.max(1, Math.min(8, 1 + input.topRowOffset));
    const marginX = input.compact ? 1 : 2;
    const gap = input.compact ? 1 : 2;

    const { mapLabel, soundLabel, fullLabel, infoLabel, exitLabel } =
      HudGrid.getButtonLabels(
        input.mapOpen,
        input.soundEnabled,
        input.soundActive,
        input.compact,
        input.zenFullscreen,
      );

    // Zen Fullscreen mode: hide all HUD text & show only a minimal corner exit-fullscreen control!
    if (input.zenFullscreen && !input.mapOpen) {
      const fullCol = Math.max(2, this.width - marginX - fullLabel.length);
      this.writeText(
        fullCol,
        topRow,
        fullLabel,
        input.hoverTarget === 'full' ? ROLE_HOVER : ROLE_META,
        this.width - 1,
        input.hoverTarget === 'full' ? 255 : 195,
      );
      if (!input.isPlaying) {
        const pauseText = '[  PAUSED  ]';
        const pCol = Math.max(
          1,
          Math.floor((this.width - pauseText.length) * 0.5),
        );
        const pRow = Math.max(4, Math.floor(this.height * 0.5));
        for (let c = pCol - 2; c <= pCol + pauseText.length + 1; c++) {
          this.setWash(c, pRow - 1, 104);
          this.setWash(c, pRow + 1, 104);
        }
        this.writeText(pCol, pRow, pauseText, ROLE_BUTTON, this.width - 1, 255);
      }
      this.texture.needsUpdate = true;
      return;
    }

    // Clean functional order with [ FULL ] / [+] pinned at the far top-right corner:
    // [ MAP ] [ SOUND ] [ INFO ] [ ART ] [ FULL ]
    const fullCol = Math.max(2, this.width - marginX - fullLabel.length);
    const exitCol = Math.max(2, fullCol - gap - exitLabel.length);
    const infoCol = Math.max(2, exitCol - gap - infoLabel.length);
    const soundCol = Math.max(2, infoCol - gap - soundLabel.length);
    const mapCol = Math.max(2, soundCol - gap - mapLabel.length);

    this.writeText(
      mapCol,
      topRow,
      mapLabel,
      input.hoverTarget === 'map' ? ROLE_HOVER : ROLE_BUTTON,
      this.width - 1,
      input.hoverTarget === 'map' ? 255 : 235,
    );
    this.writeText(
      soundCol,
      topRow,
      soundLabel,
      input.hoverTarget === 'sound' ? ROLE_HOVER : ROLE_BUTTON,
      this.width - 1,
      input.hoverTarget === 'sound' ? 255 : 235,
    );
    this.writeText(
      infoCol,
      topRow,
      infoLabel,
      input.hoverTarget === 'info' ? ROLE_HOVER : ROLE_BUTTON,
      this.width - 1,
      input.hoverTarget === 'info' ? 255 : 230,
    );
    this.writeText(
      exitCol,
      topRow,
      exitLabel,
      input.hoverTarget === 'exit' ? ROLE_HOVER : ROLE_BUTTON,
      this.width - 1,
      input.hoverTarget === 'exit' ? 255 : 225,
    );
    this.writeText(
      fullCol,
      topRow,
      fullLabel,
      input.hoverTarget === 'full' ? ROLE_HOVER : ROLE_BUTTON,
      this.width - 1,
      input.hoverTarget === 'full' ? 255 : 230,
    );

    const maxHeaderCol = Math.max(14, mapCol - 2);
    const maxBodyCol = Math.max(24, this.width - marginX);

    const dotChar = beatBucket ? '◉' : '●';
    let curX = this.writeText(
      marginX,
      topRow,
      `${dotChar} ${input.zoneLabel}`,
      ROLE_ACCENT,
      maxHeaderCol,
      250,
    );
    if (!input.compact) {
      const loopStr = ` · LOOP ${String(input.loopCount).padStart(2, '0')} · ${input.weatherLabel}`;
      curX = this.writeText(
        curX,
        topRow,
        loopStr,
        ROLE_META,
        maxHeaderCol,
        218,
        false,
      );
      this.setWash(curX, topRow, 108);
    }

    let row = topRow + 1;
    if (input.compact) {
      // Compact mobile subtitle on row 2: LOOP 01 · WEATHER
      this.writeText(
        marginX + 1,
        row,
        `L${String(input.loopCount).padStart(2, '0')} · ${input.weatherLabel}`,
        ROLE_META,
        maxBodyCol,
        210,
      );
      row++;
    }

    const eqLimit = input.compact ? 2 : 4;
    const eqCount = Math.min(eqLimit, Math.max(1, input.formulas.length));
    for (let i = 0; i < eqCount; i++) {
      const prefix = `ƒ${SUBSCRIPTS[i] ?? String(i + 1)} `;
      this.writeText(
        marginX + 1,
        row,
        prefix + input.formulas[i],
        ROLE_FORMULA,
        maxBodyCol,
        226 - i * 8,
      );
      row++;
    }

    if (row < this.height - 4) {
      this.writeText(
        marginX + 1,
        row,
        `♪ ${input.musicLine}`,
        ROLE_MUSIC,
        maxBodyCol,
        206,
      );
      row++;
    }

    if (!input.compact && row < this.height - 3) {
      this.writeText(
        marginX + 1,
        row,
        `> ${input.streamLine}`,
        ROLE_CODE,
        maxBodyCol,
        192,
      );
    }

    if (!input.isPlaying && !input.mapOpen) {
      const pauseText = '[  PAUSED  ]';
      const pCol = Math.max(
        1,
        Math.floor((this.width - pauseText.length) * 0.5),
      );
      const pRow = Math.max(4, Math.floor(this.height * 0.5));
      for (let c = pCol - 2; c <= pCol + pauseText.length + 1; c++) {
        this.setWash(c, pRow - 1, 104);
        this.setWash(c, pRow + 1, 104);
      }
      this.writeText(pCol, pRow, pauseText, ROLE_BUTTON, this.width - 1, 255);
    }

    if (
      input.isPlaying &&
      input.showInitialHint &&
      !input.mapOpen &&
      this.height > 12
    ) {
      const hint = input.compact
        ? 'DRAG TO LOOK · TAP TO PAUSE'
        : 'CLICK TO PAUSE · [G] MAP · [M] SOUND';
      const hCol = Math.max(1, Math.floor((this.width - hint.length) * 0.5));
      const hRow = this.height - (input.compact ? 4 : 3);
      this.writeText(hCol, hRow, hint, ROLE_META, this.width - 1, 200);
    }

    this.texture.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
  }
}
