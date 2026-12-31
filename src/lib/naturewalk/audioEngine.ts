import { ForestZone } from './types';

export interface AudioMetrics {
  beatPulse: number; // 0..1 gentle organic pulse
  breathWave: number; // 0..1 slow meditative breathing wave
  shimmerEnergy: number;
  isRunning: boolean;
  musicLine: string; // live algorithmic music telemetry for top-left HUD
}

interface MusicalMode {
  name: string;
  droneRoots: [number, number, number];
  scaleNotes: number[];
  chimeNotes: number[];
}

// 6 warm, luminous, consonant harmonic modes (reduced dissonance, gently upbeat & dreamlike!)
const MUSICAL_MODES: MusicalMode[] = [
  {
    name: 'D MAJ9',
    droneRoots: [73.42, 110.0, 146.83],
    scaleNotes: [146.83, 164.81, 185.0, 220.0, 246.94, 293.66, 329.63],
    chimeNotes: [329.63, 369.99, 440.0, 493.88, 587.33],
  },
  {
    name: 'F LYDIAN',
    droneRoots: [87.31, 130.81, 174.61],
    scaleNotes: [174.61, 196.0, 220.0, 261.63, 293.66, 329.63, 392.0],
    chimeNotes: [392.0, 440.0, 523.25, 587.33, 659.25],
  },
  {
    name: 'C MAJ9',
    droneRoots: [65.41, 98.0, 130.81],
    scaleNotes: [130.81, 146.83, 164.81, 196.0, 220.0, 246.94, 293.66],
    chimeNotes: [329.63, 392.0, 440.0, 493.88, 587.33],
  },
  {
    name: 'A DORIAN',
    droneRoots: [55.0, 82.41, 110.0],
    scaleNotes: [110.0, 123.47, 130.81, 164.81, 196.0, 220.0, 246.94],
    chimeNotes: [329.63, 392.0, 440.0, 493.88, 587.33],
  },
  {
    name: 'B♭ LYDIAN',
    droneRoots: [58.27, 87.31, 116.54],
    scaleNotes: [116.54, 130.81, 146.83, 174.61, 196.0, 233.08, 261.63],
    chimeNotes: [293.66, 349.23, 392.0, 466.16, 523.25],
  },
  {
    name: 'G PENTATONIC',
    droneRoots: [73.42, 98.0, 146.83],
    scaleNotes: [146.83, 164.81, 196.0, 220.0, 246.94, 293.66, 329.63],
    chimeNotes: [392.0, 440.0, 493.88, 587.33, 659.25],
  },
];

// Per-biome musical DNA across all 28 realms
const BIOME_MODE_INDEX: Record<ForestZone, number> = {
  pines: 0,
  clearing: 1,
  downs: 2,
  peaks: 1,
  cloudsea: 1,
  glacier: 3,
  springs: 2,
  caldera: 4,
  canyon: 4,
  dunes: 4,
  saltflats: 1,
  steppe: 2,
  moor: 0,
  birch: 5,
  bamboo: 5,
  redwood: 0,
  fungi: 0,
  cavern: 3,
  ruins: 3,
  willow: 5,
  bayou: 5,
  cove: 2,
  seastacks: 0,
  watchers: 3,
  ocean: 1,
  jungleriver: 5,
  lagoon: 2,
  waterfall: 0,
  quarry: 3,
};

type TapeAlteration = 'CLEAR' | 'OTHER-ROOM' | 'DISINTEGRATE';

interface PrimeTapeLoop {
  period: number; // mutually prime loop length in seconds (Eno Music for Airports style)
  timer: number;
  noteIdx: number;
  octave: number;
  pan: number;
  decayFactor: number; // 1 = pristine, <1 = Basinski disintegration dropouts
}

// Bjorklund / Euclidean rhythm generator E(k, n)
function buildEuclideanPattern(pulses: number, steps: number): boolean[] {
  const pat: boolean[] = [];
  for (let i = 0; i < steps; i++) {
    pat.push(
      Math.floor(((i + 1) * pulses) / steps) > Math.floor((i * pulses) / steps),
    );
  }
  return pat;
}

const EUCLIDEAN_PRESETS: {
  label: string;
  pattern: boolean[];
  stepSec: number;
}[] = [
  { label: 'E(3,8)', pattern: buildEuclideanPattern(3, 8), stepSec: 0.42 },
  { label: 'E(5,13)', pattern: buildEuclideanPattern(5, 13), stepSec: 0.36 },
  { label: 'E(4,11)', pattern: buildEuclideanPattern(4, 11), stepSec: 0.4 },
];

export class ForestAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private spaceFilter: BiquadFilterNode | null = null; // "Other Room" muffle + gentle space shaping
  private glitchShaper: WaveShaperNode | null = null;
  private padFilter: BiquadFilterNode | null = null;
  private padGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private padOscs: OscillatorNode[] = [];

  // Dynamic biome & weather nature channels
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private surfGain: GainNode | null = null;
  private surfFilter: BiquadFilterNode | null = null;
  private rumbleGain: GainNode | null = null;
  private stepNoiseBuffer: AudioBuffer | null = null;

  private enabled = true;
  private paused = false;
  private volume = 0.72;
  private silentAudioEl: HTMLAudioElement | null = null;
  private iosRouteUnlocked = false;
  private onStateChange: ((running: boolean) => void) | null = null;
  private modeIndex = 0;
  private zone: ForestZone = 'pines';
  private isPlayingWalk = true;
  private unease = 0.4;
  private mouseX = 0;
  private mouseY = 0;
  private rainLevel = 0;
  private snowLevel = 0;
  private blizzardLevel = 0;
  private fogLevel = 0;
  private windGust = 1.0;

  // Brian Eno polymetric prime-length tape loops (freshly seeded every session!)
  private tapeLoops: PrimeTapeLoop[] = [];
  private sessionSeed = Math.floor(Math.random() * 9999);

  // William Basinski / "Another Room" slow space alteration state
  private alteration: TapeAlteration = 'CLEAR';
  private alterationTimer = 26 + Math.random() * 18;
  private glitchDistortTimer = 0;

  // Rare meditative Euclidean light percussion (silent ~70% of the time!)
  private percActive = false;
  private percStateTimer = 38 + Math.random() * 34;
  private percPresetIdx = 0;
  private percStepIdx = 0;
  private percStepAccum = 0;

  // Clocks & ambient SFX cooldowns
  private clockSec = 0;
  private beatPulse = 0;
  private shimmerEnergy = 0;
  private lastInteractiveChimeTime = 0;
  private cricketCooldown = 2.5;
  private biomeSfxCooldown = 3.5;

  constructor() {
    // 5 livelier mutually prime-length Eno tape loops with fresh random phase offsets
    const periods = [5.3, 7.9, 11.3, 13.7, 19.1];
    this.tapeLoops = periods.map((p, i) => ({
      period: p,
      timer: 0.8 + Math.random() * (p * 0.7),
      noteIdx: Math.floor(Math.random() * 7),
      octave: i >= 3 ? 2 : 1,
      pan: ((i % 2 === 0 ? -1 : 1) * (0.25 + i * 0.14)) % 0.85,
      decayFactor: 1.0,
    }));
  }

  setOnStateChange(cb: (running: boolean) => void) {
    this.onStateChange = cb;
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (enabled && this.ctx && this.ctx.state !== 'running') {
      this.ctx
        .resume()
        .then(() => {
          this.updateMasterGain();
          this.onStateChange?.(this.ctx?.state === 'running');
        })
        .catch(() => {});
    }
    this.updateMasterGain();
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    this.updateMasterGain();
  }

  setMode(modeIdx: number) {
    const next =
      ((modeIdx % MUSICAL_MODES.length) + MUSICAL_MODES.length) %
      MUSICAL_MODES.length;
    if (next === this.modeIndex) return;
    this.modeIndex = next;
    this.retunePad();
  }

  setWeatherLevels(
    rain: number,
    snow: number,
    blizzard = 0,
    fog = 0,
    windGust = 1.0,
  ) {
    this.rainLevel = Math.max(0, Math.min(1, rain));
    this.snowLevel = Math.max(0, Math.min(1, snow));
    this.blizzardLevel = Math.max(0, Math.min(1, blizzard));
    this.fogLevel = Math.max(0, Math.min(1, fog));
    this.windGust = Math.max(0.2, Math.min(3.5, windGust));
    if (this.ctx && this.rainGain && this.ctx.state === 'running') {
      this.rainGain.gain.setTargetAtTime(
        0.0001 + this.rainLevel * 0.055,
        this.ctx.currentTime,
        0.45,
      );
    }
  }

  setState(
    zone: ForestZone,
    isPlayingWalk: boolean,
    unease: number,
    mouseX: number,
    mouseY: number,
  ) {
    if (zone !== this.zone) {
      this.zone = zone;
      // Smoothly shift musical DNA to match the newly entered biome!
      const targetMode = BIOME_MODE_INDEX[zone] ?? 0;
      if (targetMode !== this.modeIndex) {
        this.modeIndex = targetMode;
        this.retunePad();
      }
    }
    this.isPlayingWalk = isPlayingWalk;
    this.unease = unease;
    this.mouseX = mouseX;
    this.mouseY = mouseY;

    if (this.ctx && this.padFilter) {
      const now = this.ctx.currentTime;
      const baseCutoff = isPlayingWalk ? 520 : 360;
      const mouseLift = (mouseY + 1) * 0.5 * 340;
      const cutoff = Math.max(260, Math.min(1150, baseCutoff + mouseLift));
      this.padFilter.frequency.setTargetAtTime(cutoff, now, 0.35);
    }
  }

  private makeSoftClipCurve(amount: number): Float32Array<ArrayBuffer> {
    const n = 256;
    const curve = new Float32Array(new ArrayBuffer(n * 4));
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((1 + amount) * x) / (1 + amount * Math.abs(x));
    }
    return curve;
  }

  /** Switch iOS Safari into Media Playback route so sound works even with the physical Silent switch on */
  private unlockIosAudioSession() {
    try {
      const nav = navigator as Navigator & {
        audioSession?: { type: string };
      };
      if (nav.audioSession && nav.audioSession.type !== 'playback') {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // AudioSession API not supported on this browser
    }
    if (!this.iosRouteUnlocked && typeof Audio !== 'undefined') {
      try {
        // Minimal 44-byte silent PCM WAV unlocks iOS WebKit playback route during a touch/click gesture
        const silentWav =
          'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
        const el = this.silentAudioEl ?? new Audio(silentWav);
        el.setAttribute('playsinline', '');
        el.volume = 0.01;
        this.silentAudioEl = el;
        const p = el.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            this.iosRouteUnlocked = true;
          }).catch(() => {});
        }
      } catch {
        // Ignore if blocked
      }
    }
  }

  unlock(): boolean {
    this.unlockIosAudioSession();

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return false;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      ctx.onstatechange = () => {
        this.updateMasterGain();
        this.onStateChange?.(ctx.state === 'running');
      };

      // Master bus -> Space Filter ("Another Room" muffle) -> Mild Glitch Shaper -> Gentle Compressor -> Destination
      const master = ctx.createGain();
      master.gain.value = 0.0001;

      const spaceFilter = ctx.createBiquadFilter();
      spaceFilter.type = 'lowpass';
      spaceFilter.frequency.value = 14000;
      spaceFilter.Q.value = 0.5;
      this.spaceFilter = spaceFilter;

      const shaper = ctx.createWaveShaper();
      shaper.curve = this.makeSoftClipCurve(0.0);
      this.glitchShaper = shaper;

      // Gentle dynamics compressor + makeup gain keeps music & chimes audible on tiny phone speakers without clipping
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -20;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.01;
      comp.release.value = 0.25;

      const makeup = ctx.createGain();
      makeup.gain.value = 1.45;

      master.connect(spaceFilter);
      spaceFilter.connect(shaper);
      shaper.connect(comp);
      comp.connect(makeup);
      makeup.connect(ctx.destination);
      this.masterGain = master;

      // Lush Eno-style spacious stereo echo tail
      const delay = ctx.createDelay(2.2);
      delay.delayTime.value = 0.88;
      const delayFb = ctx.createGain();
      delayFb.gain.value = 0.44;
      const delayFilter = ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 1350;
      delay.connect(delayFilter);
      delayFilter.connect(delayFb);
      delayFb.connect(delay);
      delayFilter.connect(master);
      this.delayNode = delay;

      // Warm pacific sine/triangle pad (higher cutoff + upper harmonic so phone speakers reproduce it richly)
      const padFilter = ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.value = 520;
      padFilter.Q.value = 0.7;

      const padGain = ctx.createGain();
      padGain.gain.value = 0.16;
      padFilter.connect(padGain);
      padGain.connect(master);
      this.padFilter = padFilter;
      this.padGain = padGain;

      const mode = MUSICAL_MODES[this.modeIndex];
      const padFreqs = [...mode.droneRoots, mode.droneRoots[0] * 2];
      this.padOscs = padFreqs.map((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        osc.detune.value = (idx - 1.5) * 4.2;
        const g = ctx.createGain();
        g.gain.value = idx === 0 ? 0.38 : idx === 3 ? 0.16 : 0.24;
        osc.connect(g);
        g.connect(padFilter);
        osc.start();
        return osc;
      });

      // Shared pink-tinted noise buffer for wind, rain, surf, footsteps, eruptions
      const bufLen = ctx.sampleRate * 3;
      const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let b0 = 0,
        b1 = 0,
        b2 = 0;
      for (let i = 0; i < bufLen; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.06) * 0.7;
      }
      this.stepNoiseBuffer = noiseBuf;

      // 1. Wind channel
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 280;
      windFilter.Q.value = 1.4;
      const windGain = ctx.createGain();
      windGain.gain.value = 0.025;
      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      windSrc.start();
      this.windFilter = windFilter;
      this.windGain = windGain;

      // 2. Rain channel
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = noiseBuf;
      rainSrc.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'highpass';
      rainFilter.frequency.value = 1400;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.0001;
      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      rainSrc.start();
      this.rainGain = rainGain;

      // 3. Ocean surf channel (Moonlit Cove & Sea Stacks)
      const surfSrc = ctx.createBufferSource();
      surfSrc.buffer = noiseBuf;
      surfSrc.loop = true;
      const surfFilter = ctx.createBiquadFilter();
      surfFilter.type = 'lowpass';
      surfFilter.frequency.value = 340;
      const surfGain = ctx.createGain();
      surfGain.gain.value = 0.0001;
      surfSrc.connect(surfFilter);
      surfFilter.connect(surfGain);
      surfGain.connect(master);
      surfSrc.start();
      this.surfFilter = surfFilter;
      this.surfGain = surfGain;

      // 4. Geothermal / Glacier / Singing-Sand sub-bass channel
      const rumbleOsc = ctx.createOscillator();
      rumbleOsc.type = 'sine';
      rumbleOsc.frequency.value = 46;
      const rumbleGain = ctx.createGain();
      rumbleGain.gain.value = 0.0001;
      rumbleOsc.connect(rumbleGain);
      rumbleGain.connect(master);
      rumbleOsc.start();
      this.rumbleGain = rumbleGain;
    }

    if (this.ctx.state !== 'running') {
      // Synchronous 1-sample silent buffer wake-up required by strict mobile WebKit
      try {
        const wakeBuf = this.ctx.createBuffer(1, 1, 22050);
        const wakeSrc = this.ctx.createBufferSource();
        wakeSrc.buffer = wakeBuf;
        wakeSrc.connect(this.ctx.destination);
        wakeSrc.start(0);
      } catch {
        // Ignore
      }
      this.ctx
        .resume()
        .then(() => {
          this.updateMasterGain();
          this.onStateChange?.(this.ctx?.state === 'running');
        })
        .catch(() => {});
    }
    this.updateMasterGain();
    return this.ctx.state === 'running';
  }

  setPaused(paused: boolean) {
    if (this.paused === paused) return;
    this.paused = paused;
    this.updateMasterGain();
  }

  private updateMasterGain() {
    if (!this.ctx || !this.masterGain) return;
    const pauseDip = this.paused ? 0.56 : 1.0;
    const target = this.enabled
      ? Math.max(0.0001, this.volume * 0.62 * pauseDip)
      : 0.0001;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
  }

  private retunePad() {
    if (!this.ctx || this.padOscs.length === 0) return;
    const now = this.ctx.currentTime;
    const mode = MUSICAL_MODES[this.modeIndex];
    this.padOscs.forEach((osc, idx) => {
      const targetFreq =
        idx === 3
          ? mode.droneRoots[0] * 2
          : (mode.droneRoots[idx] ?? mode.droneRoots[0]);
      osc.frequency.setTargetAtTime(targetFreq, now, 1.8);
    });
  }

  private triggerEnoTapeNote(loop: PrimeTapeLoop) {
    if (!this.ctx || !this.masterGain || !this.delayNode || !this.enabled)
      return;
    if (this.ctx.state !== 'running') return;

    // Basinski disintegration dropout chance during DISINTEGRATE arc
    if (this.alteration === 'DISINTEGRATE' && Math.random() < 0.28) return;

    const now = this.ctx.currentTime;
    const mode = MUSICAL_MODES[this.modeIndex];
    const baseFreq =
      mode.scaleNotes[loop.noteIdx % mode.scaleNotes.length] * loop.octave;

    // Gentle Basinski wow/flutter pitch drift (+-4 cents, nostalgic rather than sour)
    const wowCents =
      this.alteration === 'DISINTEGRATE'
        ? Math.sin(this.clockSec * 1.8 + loop.period) * 4.0 +
          (Math.random() - 0.5) * 2.5
        : (Math.random() - 0.5) * 1.8;

    const osc = this.ctx.createOscillator();
    osc.type =
      this.zone === 'peaks' ||
      this.zone === 'glacier' ||
      this.zone === 'saltflats'
        ? 'sine'
        : this.zone === 'caldera' || this.zone === 'watchers'
          ? 'triangle'
          : 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.detune.setValueAtTime(wowCents, now);

    const env = this.ctx.createGain();
    const peak = (0.042 + (loop.octave === 1 ? 0.018 : 0)) * loop.decayFactor;
    const attack = 0.65 + Math.random() * 0.6;
    const release = 3.2 + Math.random() * 2.2;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, now + attack + release);

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(
      -0.85,
      Math.min(0.85, loop.pan + this.mouseX * 0.2),
    );

    osc.connect(env);
    env.connect(panner);
    panner.connect(this.masterGain);
    panner.connect(this.delayNode);
    osc.start(now);
    osc.stop(now + attack + release + 0.1);

    // Slowly mutate note index occasionally so loops evolve organically
    if (Math.random() < 0.35) {
      loop.noteIdx =
        (loop.noteIdx + (Math.random() < 0.5 ? 1 : 2)) % mode.scaleNotes.length;
    }
  }

  private triggerSoftPercussion(stepIdx: number) {
    if (!this.ctx || !this.masterGain || !this.delayNode || !this.enabled)
      return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const isAccent = stepIdx === 0;
    // Whisper-soft muted kalimba / wood-clave / brushed shaker
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const startF = isAccent ? 185 : 310 + (stepIdx % 3) * 45;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(startF * 0.62, now + 0.085);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(isAccent ? 0.032 : 0.018, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = ((stepIdx % 5) - 2) * 0.18;

    osc.connect(gain);
    gain.connect(panner);
    panner.connect(this.masterGain);
    panner.connect(this.delayNode);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /** Tailored whisper-quiet sonic counterpart matched to each V16 glitch family */
  triggerGlitchSfx(kind: string) {
    if (
      !this.ctx ||
      !this.masterGain ||
      !this.enabled ||
      this.ctx.state !== 'running'
    )
      return;
    const now = this.ctx.currentTime;

    if (kind === 'paper-fade' || kind === 'rustle' || kind === 'ink-bleed') {
      // Soft rice-paper / charcoal brush rustle
      if (this.stepNoiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.stepNoiseBuffer;
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = kind === 'ink-bleed' ? 720 : 1850;
        f.Q.value = 1.6;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.014, now + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
        src.connect(f);
        f.connect(g);
        g.connect(this.masterGain);
        src.start(now, Math.random(), 0.4);
      }
      return;
    }

    if (kind === 'lunar-split' || kind === 'edge-prism') {
      // Delicate dew-on-glass harmonic glint
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const f = 980 + Math.random() * 440;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.06, now + 0.32);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.011, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      osc.connect(g);
      if (this.delayNode) g.connect(this.delayNode);
      else g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.45);
      return;
    }

    if (kind === 'palimpsest' || kind === 'wave-drift' || kind === 'echo') {
      // Subtle warm tape-flutter shimmer
      this.glitchDistortTimer = 0.28;
      if (this.glitchShaper)
        this.glitchShaper.curve = this.makeSoftClipCurve(1.4);
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.linearRampToValueAtTime(252, now + 0.35);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.012, now + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.48);
      return;
    }

    // Quiet loom / typewriter tick for slide-h, slide-v, text-slide, glyph-echo
    this.glitchDistortTimer = 0.26;
    if (this.glitchShaper)
      this.glitchShaper.curve = this.makeSoftClipCurve(1.6);
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const freq = kind === 'slide-h' ? 520 : kind === 'slide-v' ? 390 : 640;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.58, now + 0.055);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.012, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  /** Haunting resonant FM humpback whale song (Pelagic Deep) */
  triggerWhaleSong() {
    if (
      !this.ctx ||
      !this.delayNode ||
      !this.enabled ||
      this.ctx.state !== 'running'
    )
      return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(245, now + 1.1);
    osc.frequency.exponentialRampToValueAtTime(128, now + 2.9);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.036, now + 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 3.1);
    osc.connect(g);
    g.connect(this.delayNode);
    osc.start(now);
    osc.stop(now + 3.2);
  }

  /** Superheated geothermal geyser steam-jet roar (Geothermal Springs) */
  triggerGeyserJet() {
    if (!this.ctx || !this.masterGain || !this.stepNoiseBuffer || !this.enabled)
      return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.stepNoiseBuffer;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(420, now);
    f.frequency.linearRampToValueAtTime(1350, now + 1.6);
    f.frequency.linearRampToValueAtTime(520, now + 5.8);
    f.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.068, now + 1.1);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 6.4);
    src.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 6.6);
  }

  /** Periodic Obsidian Caldera fissure eruption: sub-bass thump + ember crackle */
  triggerVolcanicEruption() {
    if (
      !this.ctx ||
      !this.masterGain ||
      !this.enabled ||
      this.ctx.state !== 'running'
    )
      return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(68, now);
    sub.frequency.exponentialRampToValueAtTime(30, now + 1.6);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
    sub.connect(g);
    g.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 2.0);
  }

  /** Rare psychedelic skyscape shimmering detuned chord wash */
  triggerPsychedelicWash() {
    if (
      !this.ctx ||
      !this.delayNode ||
      !this.enabled ||
      this.ctx.state !== 'running'
    )
      return;
    const now = this.ctx.currentTime;
    const mode = MUSICAL_MODES[this.modeIndex];
    const base = mode.chimeNotes[0] ?? 329.63;
    [1, 1.25, 1.505].forEach((ratio) => {
      if (!this.ctx || !this.delayNode) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * ratio, now);
      osc.frequency.linearRampToValueAtTime(base * ratio * 1.03, now + 3.2);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.018, now + 1.2);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 3.5);
      osc.connect(g);
      g.connect(this.delayNode);
      osc.start(now);
      osc.stop(now + 3.6);
    });
  }

  triggerThresholdChime() {
    if (!this.ctx || !this.delayNode || !this.masterGain || !this.enabled)
      return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const mode = MUSICAL_MODES[this.modeIndex];
    const root = mode.chimeNotes[0] ?? 329.63;
    [root, root * 1.5].forEach((f, idx) => {
      if (!this.ctx || !this.delayNode || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + idx * 0.06);
      g.gain.linearRampToValueAtTime(0.032, now + idx * 0.06 + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 1.4);
      osc.connect(g);
      g.connect(this.delayNode);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 1.5);
    });
  }

  triggerInteractiveChime(pan = 0) {
    if (!this.ctx || !this.delayNode || !this.masterGain || !this.enabled)
      return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastInteractiveChimeTime < 1.1) return;
    this.lastInteractiveChimeTime = now;

    const mode = MUSICAL_MODES[this.modeIndex];
    const freq =
      mode.chimeNotes[Math.floor(Math.random() * mode.chimeNotes.length)];
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.032, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
    const p = this.ctx.createStereoPanner();
    p.pan.value = Math.max(-0.85, Math.min(0.85, pan));
    osc.connect(g);
    g.connect(p);
    p.connect(this.delayNode);
    p.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.7);
    this.shimmerEnergy = 1.0;
  }

  triggerFootstep() {
    if (!this.ctx || !this.masterGain || !this.stepNoiseBuffer || !this.enabled)
      return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.stepNoiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value =
      this.zone === 'peaks' || this.zone === 'glacier'
        ? 950
        : this.zone === 'cove' ||
            this.zone === 'bayou' ||
            this.zone === 'saltflats'
          ? 720
          : 440;
    filter.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.016, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 1.5, 0.14);
  }

  triggerOwlCall() {
    if (
      !this.ctx ||
      !this.delayNode ||
      !this.enabled ||
      this.ctx.state !== 'running'
    )
      return;
    const now = this.ctx.currentTime;
    [0, 0.55].forEach((offset, i) => {
      if (!this.ctx || !this.delayNode) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const f = i === 0 ? 390 : 340;
      osc.frequency.setValueAtTime(f, now + offset);
      osc.frequency.exponentialRampToValueAtTime(f * 0.88, now + offset + 0.35);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.linearRampToValueAtTime(0.024, now + offset + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.42);
      osc.connect(g);
      g.connect(this.delayNode);
      osc.start(now + offset);
      osc.stop(now + offset + 0.45);
    });
  }

  triggerWingRustle() {
    if (!this.ctx || !this.masterGain || !this.stepNoiseBuffer || !this.enabled)
      return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.stepNoiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1100;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.015, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    src.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random(), 0.18);
  }

  triggerDistantThunder() {
    if (!this.ctx || !this.masterGain || !this.stepNoiseBuffer || !this.enabled)
      return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.stepNoiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 120;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
    src.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    src.start(now, 0, 3.0);
  }

  triggerFrogCroak() {
    if (
      !this.ctx ||
      !this.masterGain ||
      !this.enabled ||
      this.ctx.state !== 'running'
    )
      return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.08);
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 520;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.022, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  private triggerBiomeMicroSfx() {
    if (!this.ctx || !this.delayNode || !this.masterGain || !this.enabled)
      return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (this.zone === 'cavern') {
      // Reverberant cave water drop OR faint bat sonar chirp
      const isBat = Math.random() < 0.35;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(
        isBat ? 3400 : 1250 + Math.random() * 500,
        now,
      );
      osc.frequency.exponentialRampToValueAtTime(
        isBat ? 1600 : 900,
        now + (isBat ? 0.045 : 0.09),
      );
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.016, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      osc.connect(g);
      g.connect(this.delayNode);
      osc.start(now);
      osc.stop(now + 0.13);
    } else if (this.zone === 'bamboo') {
      // Hollow woody bamboo clack in wind
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640 + Math.random() * 140, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.022, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      osc.connect(g);
      g.connect(this.delayNode);
      osc.start(now);
      osc.stop(now + 0.07);
    } else if (this.zone === 'glacier') {
      // Deep crystalline glacier ice groan
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.linearRampToValueAtTime(74, now + 1.1);
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 260;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.025, now + 0.4);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.3);
      osc.connect(f);
      f.connect(g);
      g.connect(this.delayNode);
      osc.start(now);
      osc.stop(now + 1.4);
    } else if (this.zone === 'springs') {
      // Soft rising bubble pop
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.08);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.018, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
      osc.connect(g);
      g.connect(this.delayNode);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (this.zone === 'cove' || this.zone === 'seastacks') {
      // Distant seabird call
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1480, now);
      osc.frequency.exponentialRampToValueAtTime(1020, now + 0.28);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.014, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
      osc.connect(g);
      g.connect(this.delayNode);
      osc.start(now);
      osc.stop(now + 0.35);
    } else if (
      this.zone === 'pines' ||
      this.zone === 'downs' ||
      this.zone === 'bayou' ||
      this.zone === 'steppe' ||
      this.zone === 'willow' ||
      this.zone === 'moor'
    ) {
      // Subtle night cricket pulse when dry
      if (this.rainLevel < 0.15 && this.snowLevel < 0.1) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(3800 + Math.random() * 400, now);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.008, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.065);
      }
    }
  }

  update(delta: number): AudioMetrics {
    this.clockSec += delta;

    // 1. Advance Brian Eno mutually-prime polymetric tape loops
    for (const loop of this.tapeLoops) {
      loop.timer -= delta;
      if (loop.timer <= 0) {
        loop.timer = loop.period;
        this.beatPulse = Math.min(1.0, this.beatPulse + 0.65);
        this.triggerEnoTapeNote(loop);
      }
    }

    // 2. Slow space/tape alteration arc (CLEAR <-> OTHER-ROOM <-> DISINTEGRATE)
    this.alterationTimer -= delta;
    if (this.alterationTimer <= 0) {
      if (this.alteration !== 'CLEAR' && Math.random() < 0.65) {
        this.alteration = 'CLEAR';
        this.alterationTimer = 28 + Math.random() * 24;
      } else {
        this.alteration = Math.random() < 0.52 ? 'OTHER-ROOM' : 'DISINTEGRATE';
        this.alterationTimer = 18 + Math.random() * 16;
      }
    }

    // Smoothly apply "Another Room" low-pass wall muffle & warm "under-shelter" pause filter
    if (this.ctx && this.spaceFilter && this.ctx.state === 'running') {
      let targetSpaceFreq =
        this.alteration === 'OTHER-ROOM'
          ? 340
          : this.alteration === 'DISINTEGRATE'
            ? 3200
            : 14000;
      if (this.paused) {
        targetSpaceFreq = Math.min(targetSpaceFreq, 1100);
      }
      this.spaceFilter.frequency.setTargetAtTime(
        targetSpaceFreq,
        this.ctx.currentTime,
        this.paused ? 0.32 : 1.1,
      );
    }

    // Decay brief mild glitch distortion back to clean
    if (this.glitchDistortTimer > 0) {
      this.glitchDistortTimer -= delta;
      if (this.glitchDistortTimer <= 0 && this.glitchShaper) {
        this.glitchShaper.curve = this.makeSoftClipCurve(0.0);
      }
    }

    // 3. Rare meditative Euclidean light percussion (silent ~70% of the time!)
    this.percStateTimer -= delta;
    if (this.percStateTimer <= 0) {
      this.percActive = !this.percActive;
      if (this.percActive) {
        this.percPresetIdx = Math.floor(
          Math.random() * EUCLIDEAN_PRESETS.length,
        );
        this.percStepIdx = 0;
        this.percStateTimer = 22 + Math.random() * 18; // brief gentle visit
      } else {
        this.percStateTimer = 55 + Math.random() * 55; // long beatless ambient stretches
      }
    }
    if (this.percActive) {
      const preset = EUCLIDEAN_PRESETS[this.percPresetIdx];
      this.percStepAccum += delta;
      if (this.percStepAccum >= preset.stepSec) {
        this.percStepAccum -= preset.stepSec;
        if (preset.pattern[this.percStepIdx]) {
          this.triggerSoftPercussion(this.percStepIdx);
          this.beatPulse = Math.min(1, this.beatPulse + 0.35);
        }
        this.percStepIdx = (this.percStepIdx + 1) % preset.pattern.length;
      }
    }

    this.beatPulse *= Math.exp(-delta * 2.6);
    this.shimmerEnergy *= Math.exp(-delta * 2.2);
    const breathWave = 0.5 + 0.5 * Math.sin(this.clockSec * 0.52);

    // 4. Periodic biome-specific ambient micro-SFX
    this.biomeSfxCooldown -= delta;
    if (this.biomeSfxCooldown <= 0) {
      this.triggerBiomeMicroSfx();
      this.biomeSfxCooldown = 1.8 + Math.random() * 3.4;
    }

    // 5. Continuous environmental soundscapes (wind, surf, geothermal/singing sand)
    if (this.ctx && this.ctx.state === 'running') {
      const now = this.ctx.currentTime;
      if (this.padGain) {
        this.padGain.gain.setTargetAtTime(0.1 + breathWave * 0.05, now, 0.25);
      }
      if (this.windGain && this.windFilter) {
        const gust =
          this.windGust * (0.78 + 0.22 * Math.sin(this.clockSec * 0.42));
        const fogMuffle = 1 - this.fogLevel * 0.42;
        const inCave = this.zone === 'cavern' || this.zone === 'glacier';
        const baseFreq =
          this.zone === 'peaks' || this.zone === 'cloudsea'
            ? 460 + gust * 220
            : this.zone === 'dunes' ||
                this.zone === 'canyon' ||
                this.zone === 'steppe'
              ? 310 + gust * 150
              : 185 + gust * 135;
        const windFreq = (baseFreq + this.blizzardLevel * 520) * fogMuffle;
        const windAmp = inCave
          ? 0.005
          : (this.zone === 'peaks' ||
            this.zone === 'cloudsea' ||
            this.zone === 'steppe'
              ? 0.044
              : 0.026) +
            this.blizzardLevel * 0.068;
        this.windFilter.frequency.setTargetAtTime(windFreq, now, 0.35);
        this.windGain.gain.setTargetAtTime(
          inCave ? 0.004 : Math.min(0.14, (0.014 + gust * windAmp) * fogMuffle),
          now,
          0.35,
        );
      }

      if (this.surfGain && this.surfFilter) {
        const coastal =
          this.zone === 'cove' ||
          this.zone === 'seastacks' ||
          this.zone === 'ocean' ||
          this.zone === 'waterfall';
        const waveSwell = 0.5 + 0.5 * Math.sin(this.clockSec * 0.88);
        const level =
          this.zone === 'waterfall'
            ? 0.072
            : this.zone === 'ocean'
              ? 0.036 + waveSwell * 0.074
              : coastal
                ? 0.024 + waveSwell * 0.064
                : 0.0001;
        this.surfGain.gain.setTargetAtTime(level, now, 0.6);
        this.surfFilter.frequency.setTargetAtTime(
          this.zone === 'waterfall' ? 740 : 220 + waveSwell * 520,
          now,
          0.4,
        );
      }

      if (this.rumbleGain) {
        const deepZone =
          this.zone === 'caldera' ||
          this.zone === 'dunes' ||
          this.zone === 'glacier';
        const throb = 0.72 + 0.28 * Math.sin(this.clockSec * 0.58);
        this.rumbleGain.gain.setTargetAtTime(
          deepZone ? (this.zone === 'caldera' ? 0.08 : 0.032) * throb : 0.0001,
          now,
          0.6,
        );
      }
    }

    const modeName = MUSICAL_MODES[this.modeIndex].name;
    const percTag = this.percActive
      ? EUCLIDEAN_PRESETS[this.percPresetIdx].label
      : 'NO PERC';
    const fxTag = this.glitchDistortTimer > 0 ? 'GLITCH-FX' : this.alteration;
    const musicLine = `${modeName} · ENO[5.3∥7.9∥13.7s] · ${percTag} · ${fxTag} · #${this.sessionSeed}`;

    return {
      beatPulse: this.beatPulse,
      breathWave,
      shimmerEnergy: this.shimmerEnergy,
      isRunning: Boolean(
        this.ctx && this.ctx.state === 'running' && this.enabled,
      ),
      musicLine,
    };
  }

  /** Subtle water entry/exit plop & dive splash (rising resonant bubble chirp + filtered spray) */
  triggerWaterSplash(intensity = 1.0) {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const amp = Math.min(1.4, Math.max(0.3, intensity));

    // Resonant bubble plop: rising sine chirp f0 -> 2.25*f0
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const f0 = 180 + Math.random() * 140;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 2.25, now + 0.085);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.026 * amp, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);

    // Soft filtered water spray hiss
    const len = Math.floor(this.ctx.sampleRate * 0.28);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100 + Math.random() * 450, now);
    bp.Q.value = 1.8;
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.linearRampToValueAtTime(0.018 * amp, now + 0.03);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.26 * amp);
    src.connect(bp);
    bp.connect(sg);
    sg.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.28);
  }

  /** Rhythmic 16Hz woody woodpecker drumming burst on hollow timber */
  triggerWoodpeckerDrum() {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const taps = 5 + Math.floor(Math.random() * 4);
    const interval = 0.062; // ~16 Hz
    for (let i = 0; i < taps; i++) {
      const t = now + i * interval;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const pitch = 520 + Math.random() * 90;
      osc.frequency.setValueAtTime(pitch, t);
      osc.frequency.exponentialRampToValueAtTime(pitch * 0.45, t + 0.025);
      const decay = 1 - i * 0.08;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.022 * decay, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.04);
    }
  }

  /** Whisper-quiet distant bird call (kingfisher rattle / canyon hawk whistle / nightjar trill) */
  triggerDistantBirdCall(kind: 'kingfisher' | 'hawk' | 'swallow' = 'hawk') {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    if (kind === 'hawk') {
      osc.frequency.setValueAtTime(2150, now);
      osc.frequency.exponentialRampToValueAtTime(1420, now + 0.55);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.012, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.66);
    } else {
      const notes = kind === 'kingfisher' ? 4 : 3;
      for (let i = 0; i < notes; i++) {
        const t = now + i * 0.09;
        const o = this.ctx.createOscillator();
        const ng = this.ctx.createGain();
        o.type = 'sine';
        const f = kind === 'kingfisher' ? 2800 - i * 160 : 1850 + i * 140;
        o.frequency.setValueAtTime(f, t);
        o.frequency.exponentialRampToValueAtTime(f * 0.86, t + 0.065);
        ng.gain.setValueAtTime(0.0001, t);
        ng.gain.linearRampToValueAtTime(0.01, t + 0.012);
        ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
        o.connect(ng);
        ng.connect(this.masterGain);
        o.start(t);
        o.stop(t + 0.085);
      }
      osc.disconnect();
    }
  }

  dispose() {
    if (this.silentAudioEl) {
      this.silentAudioEl.pause();
      this.silentAudioEl = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
