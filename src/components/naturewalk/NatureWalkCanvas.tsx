'use client';

import { useRouter } from 'next/navigation';
import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ForestEngine,
  HUD_CELL_CSS_DESKTOP,
} from '@/lib/naturewalk/ForestEngine';
import { HudGrid } from '@/lib/naturewalk/hudGrid';
import type { ForestHudState } from '@/lib/naturewalk/types';
import { ProceduralMapModal } from './ProceduralMapModal';

const INITIAL_HUD: ForestHudState = {
  isPlaying: false,
  zone: 'pines',
  zoneIndex: 0,
  zoneLabel: '',
  weatherLabel: 'MOONLIT MIST',
  activeFormula: 'DOMAIN WARP · f(p) = fbm(p+fbm(p))  [elev=+0.0m]',
  secondaryFormula:
    'GPU WIND WAVE · Δp = u·y¹·³⁵sin(kx−ωt)  [vx=+0.6, vz=+0.2, 1.00×]',
  formulas: [
    'DOMAIN WARP · f(p) = fbm(p+fbm(p))  [elev=+0.0m]',
    'GPU WIND WAVE · Δp = u·y¹·³⁵sin(kx−ωt)  [vx=+0.6, vz=+0.2, 1.00×]',
  ],
  musicLine: 'D MAJ9 · ENO[5.3∥7.9∥13.7s] · NO PERC · CLEAR',
  streamLine: 'pos=(0.0, 0.0, 0.0) elev=+0.0m | wind=1.4m/s | cell=9.0px',
  progress: 0,
  loopCount: 1,
  soundEnabled: true,
  soundActive: false,
  beatPulse: 0,
  cellSizeCss: 9.0,
  hudCellCss: HUD_CELL_CSS_DESKTOP,
  hudCols: 128,
  hudRows: 72,
  isCompact: false,
};

export function NatureWalkCanvas() {
  const router = useRouter();
  const stageRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ForestEngine | null>(null);

  // Touch drag-to-look vs short tap-to-pause tracking (+ synthetic click dedup for iOS Safari)
  const lastTouchEndRef = useRef(0);
  const touchRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    startTime: number;
    moved: boolean;
  } | null>(null);

  const [hud, setHud] = useState<ForestHudState>(INITIAL_HUD);
  const [entered, setEntered] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [zenFullscreen, setZenFullscreen] = useState(false);
  const [mapSeed, setMapSeed] = useState(1);
  const [safeTopPx, setSafeTopPx] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new ForestEngine(canvas, (nextHud) => {
      setHud(nextHud);
    });
    engineRef.current = engine;

    // Measure CSS safe-area-inset-top for iPhone Dynamic Island / notch
    const measureSafeTop = () => {
      const probe = document.createElement('div');
      probe.style.cssText =
        'position:fixed;top:0;left:0;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none;';
      document.body.appendChild(probe);
      const px = probe.getBoundingClientRect().height || 0;
      document.body.removeChild(probe);
      setSafeTopPx(px);
      engine.setSafeAreaTop(px);
    };
    measureSafeTop();

    const handleResize = () => {
      measureSafeTop();
      engine.resize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', handleResize);

    // iOS Safari requires touchend/click (not just pointerdown) to reliably unlock Web Audio,
    // and suspends/interrupts AudioContext when switching apps or locking the screen.
    const handleTouchUnlock = () => {
      engine.unlockAudio();
    };
    const handleVisibilityResume = () => {
      if (document.visibilityState === 'visible') {
        engine.unlockAudio();
      }
    };
    window.addEventListener('touchend', handleTouchUnlock, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityResume);

    const hintTimer = window.setTimeout(() => {
      engine.setShowInitialHint(false);
    }, 5500);

    return () => {
      window.clearTimeout(hintTimer);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('touchend', handleTouchUnlock);
      document.removeEventListener('visibilitychange', handleVisibilityResume);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setMapOpen(mapOpen);
    if (mapOpen) {
      engineRef.current?.setHudHover(null);
    }
  }, [mapOpen]);

  useEffect(() => {
    engineRef.current?.setZenFullscreen(zenFullscreen);
  }, [zenFullscreen]);

  // Keep Zen Fullscreen state synced if the user exits native OS fullscreen via browser gesture/Esc
  useEffect(() => {
    const onFsChange = () => {
      const fsEl =
        document.fullscreenElement ||
        (document as Document & { webkitFullscreenElement?: Element })
          .webkitFullscreenElement;
      if (!fsEl) {
        setZenFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  const handleToggleFullscreen = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    engineRef.current?.unlockAudio();
    setZenFullscreen((prev) => {
      const next = !prev;
      const el = stageRef.current as
        | (HTMLElement & {
            webkitRequestFullscreen?: () => Promise<void> | void;
          })
        | null;
      const doc = document as Document & {
        webkitFullscreenElement?: Element;
        webkitExitFullscreen?: () => Promise<void> | void;
      };
      if (next) {
        if (el?.requestFullscreen) {
          el.requestFullscreen().catch(() => {});
        } else if (el?.webkitRequestFullscreen) {
          try {
            el.webkitRequestFullscreen();
          } catch {
            // iOS Safari falls back smoothly to Zen Fullscreen
          }
        }
        window.scrollTo(0, 1);
      } else {
        if (doc.fullscreenElement && doc.exitFullscreen) {
          doc.exitFullscreen().catch(() => {});
        } else if (doc.webkitFullscreenElement && doc.webkitExitFullscreen) {
          try {
            doc.webkitExitFullscreen();
          } catch {
            // ignore
          }
        }
      }
      return next;
    });
  }, []);

  const handleEnterWalk = useCallback(
    (withSound: boolean, e?: React.MouseEvent) => {
      e?.stopPropagation();
      if (entered) return;
      lastTouchEndRef.current = performance.now();
      setEntered(true);
      engineRef.current?.enterWalk(withSound);
    },
    [entered],
  );

  const handleTogglePlay = useCallback(() => {
    if (!entered || mapOpen) return;
    engineRef.current?.setShowInitialHint(false);
    engineRef.current?.togglePlay();
  }, [entered, mapOpen]);

  const handleToggleSound = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    engineRef.current?.toggleSound();
  }, []);

  const handleToggleMap = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    engineRef.current?.unlockAudio();
    setMapOpen((prev) => {
      if (!prev) {
        setMapSeed((s) => s + 1 + Math.floor(Math.random() * 97));
      }
      return !prev;
    });
  }, []);

  const handleExitToArt = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      router.push('/art');
    },
    [router],
  );

  const handleJumpZone = useCallback(
    (zoneIndex: number) => {
      engineRef.current?.jumpToZone(zoneIndex, mapSeed);
      setMapOpen(false);
    },
    [mapSeed],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!entered) {
        if (e.code === 'Space' || e.key === 'Enter') {
          e.preventDefault();
          handleEnterWalk(true);
        } else if (e.key === 'Escape') {
          router.push('/art');
        }
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        if (!mapOpen) {
          engineRef.current?.setShowInitialHint(false);
          engineRef.current?.togglePlay();
        }
      } else if (e.key === 'g' || e.key === 'G') {
        handleToggleMap();
      } else if (e.key === 'm' || e.key === 'M') {
        engineRef.current?.toggleSound();
      } else if (e.key === 'f' || e.key === 'F') {
        handleToggleFullscreen();
      } else if (e.key === 'n' || e.key === 'N') {
        engineRef.current?.mutateWorld();
      } else if (e.key === 'Escape') {
        if (mapOpen) {
          setMapOpen(false);
        } else if (zenFullscreen) {
          handleToggleFullscreen();
        } else {
          router.push('/art');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    entered,
    handleEnterWalk,
    handleToggleFullscreen,
    handleToggleMap,
    mapOpen,
    router,
    zenFullscreen,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!entered || mapOpen) return;
    engineRef.current?.unlockAudio();
    if (e.pointerType === 'touch') {
      touchRef.current = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        startTime: performance.now(),
        moved: false,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!entered || mapOpen) return;
    if (e.pointerType === 'touch') {
      const t = touchRef.current;
      if (!t || t.id !== e.pointerId) return;
      const dx = e.clientX - t.lastX;
      const dy = e.clientY - t.lastY;
      t.lastX = e.clientX;
      t.lastY = e.clientY;
      if (Math.hypot(e.clientX - t.startX, e.clientY - t.startY) > 18) {
        t.moved = true;
      }
      if (t.moved) {
        engineRef.current?.onTouchDragLook(
          dx / Math.max(240, window.innerWidth),
          dy / Math.max(240, window.innerHeight),
        );
      }
      return;
    }
    engineRef.current?.onPointerMove(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!entered || mapOpen) return;
    if (e.pointerType === 'touch') {
      engineRef.current?.unlockAudio();
      lastTouchEndRef.current = performance.now();
      const t = touchRef.current;
      touchRef.current = null;
      if (!t || t.id !== e.pointerId) return;
      const elapsed = performance.now() - t.startTime;
      if (!t.moved && elapsed < 420) {
        handleTogglePlay();
      } else {
        engineRef.current?.releaseTouchLook();
      }
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') {
      lastTouchEndRef.current = performance.now();
      touchRef.current = null;
      engineRef.current?.releaseTouchLook();
    }
  };

  // Exact pixel-centered accessible hit-targets aligned over WebGL ASCII [ MAP ], [ SOUND ], [ FULL ], [ INFO ], [ ART ]
  const cell = hud.hudCellCss || HUD_CELL_CSS_DESKTOP;
  const compact = hud.isCompact;
  const marginCells = compact ? 1 : 2;
  const gapCells = compact ? 1 : 2;
  const { mapLabel, soundLabel, fullLabel, infoLabel, exitLabel } =
    HudGrid.getButtonLabels(
      mapOpen,
      hud.soundEnabled,
      hud.soundActive,
      compact,
      zenFullscreen,
    );

  const hitTop = Math.max(0, safeTopPx + cell * 0.2);
  const hitHeight = compact ? 44 : Math.max(28, cell * 2.6);

  const exitWidth = Math.max(compact ? 38 : 0, (exitLabel.length + 1) * cell);
  const infoWidth = Math.max(compact ? 32 : 0, (infoLabel.length + 1) * cell);
  const fullWidth = Math.max(compact ? 32 : 0, (fullLabel.length + 1) * cell);
  const soundWidth = Math.max(compact ? 34 : 0, (soundLabel.length + 1) * cell);
  const mapWidth = Math.max(compact ? 42 : 0, (mapLabel.length + 1) * cell);

  // Clean functional order with [ FULL ] / [+] pinned at the far top-right corner:
  // [ MAP ] [ SOUND ] [ INFO ] [ ART ] [ FULL ]
  const fullCenterFromRight = (marginCells + fullLabel.length * 0.5) * cell;
  const exitCenterFromRight =
    (marginCells + fullLabel.length + gapCells + exitLabel.length * 0.5) * cell;
  const infoCenterFromRight =
    (marginCells +
      fullLabel.length +
      gapCells +
      exitLabel.length +
      gapCells +
      infoLabel.length * 0.5) *
    cell;
  const soundCenterFromRight =
    (marginCells +
      fullLabel.length +
      gapCells +
      exitLabel.length +
      gapCells +
      infoLabel.length +
      gapCells +
      soundLabel.length * 0.5) *
    cell;
  const mapCenterFromRight =
    (marginCells +
      fullLabel.length +
      gapCells +
      exitLabel.length +
      gapCells +
      infoLabel.length +
      gapCells +
      soundLabel.length +
      gapCells +
      mapLabel.length * 0.5) *
    cell;

  const fullRight = Math.max(2, fullCenterFromRight - fullWidth * 0.5);
  const exitRight = Math.max(
    fullRight + fullWidth + 1,
    exitCenterFromRight - exitWidth * 0.5,
  );
  const infoRight = Math.max(
    exitRight + exitWidth + 1,
    infoCenterFromRight - infoWidth * 0.5,
  );
  const soundRight = Math.max(
    infoRight + infoWidth + 1,
    soundCenterFromRight - soundWidth * 0.5,
  );
  const mapRight = Math.max(
    soundRight + soundWidth + 1,
    mapCenterFromRight - mapWidth * 0.5,
  );
  // Pre-entry [ ART ] button sits at the far top-right corner
  const entryExitRight = Math.max(
    2,
    (marginCells + exitLabel.length * 0.5) * cell - exitWidth * 0.5,
  );

  // Exact pixel-aligned invisible accessible hitboxes over WebGL ASCII threshold cells
  const topRowOffset = Math.round(safeTopPx / cell);
  const entryLayout = HudGrid.getEntryLayout(
    hud.hudCols || 128,
    hud.hudRows || 72,
    topRowOffset,
    compact,
  );
  const entryBtnH = Math.max(44, cell * 3.0);

  return (
    <main
      ref={stageRef}
      id="main-content"
      tabIndex={-1}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && entered && !mapOpen) {
          handleTogglePlay();
        }
      }}
      onClick={(e) => {
        if (!entered) return;
        // Ignore synthetic click events fired after touch pointerUp on iOS Safari / Android
        if (performance.now() - lastTouchEndRef.current < 500) return;
        if ((e.nativeEvent as PointerEvent).pointerType === 'touch') return;
        handleTogglePlay();
      }}
      className="nw-stage"
    >
      <canvas ref={canvasRef} className="nw-canvas" />

      {!entered && (
        <>
          <button
            type="button"
            aria-label="Back to Art index"
            onClick={handleExitToArt}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseEnter={() => engineRef.current?.setHudHover('exit')}
            onMouseLeave={() => engineRef.current?.setHudHover(null)}
            onFocus={() => engineRef.current?.setHudHover('exit')}
            onBlur={() => engineRef.current?.setHudHover(null)}
            style={{
              top: `${hitTop}px`,
              right: `${entryExitRight}px`,
              width: `${exitWidth}px`,
              height: `${hitHeight}px`,
            }}
            className="nw-hitbox"
          >
            {entryLayout.exitLabel}
          </button>

          <button
            type="button"
            aria-label="Enter Nature Walk with sound"
            onClick={(e) => handleEnterWalk(true, e)}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseEnter={() => engineRef.current?.setHudHover('enter-sound')}
            onMouseLeave={() => engineRef.current?.setHudHover(null)}
            onFocus={() => engineRef.current?.setHudHover('enter-sound')}
            onBlur={() => engineRef.current?.setHudHover(null)}
            style={{
              top: `${(entryLayout.soundRow + 0.5) * cell - entryBtnH * 0.5}px`,
              left: `${(entryLayout.soundCol - 1) * cell}px`,
              width: `${(entryLayout.soundLabel.length + 2) * cell}px`,
              height: `${entryBtnH}px`,
            }}
            className="nw-hitbox"
          >
            {entryLayout.soundLabel}
          </button>

          <button
            type="button"
            aria-label="Enter Nature Walk silently"
            onClick={(e) => handleEnterWalk(false, e)}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseEnter={() => engineRef.current?.setHudHover('enter-silent')}
            onMouseLeave={() => engineRef.current?.setHudHover(null)}
            onFocus={() => engineRef.current?.setHudHover('enter-silent')}
            onBlur={() => engineRef.current?.setHudHover(null)}
            style={{
              top: `${(entryLayout.silentRow + 0.5) * cell - entryBtnH * 0.5}px`,
              left: `${(entryLayout.silentCol - 1) * cell}px`,
              width: `${(entryLayout.silentLabel.length + 2) * cell}px`,
              height: `${entryBtnH}px`,
            }}
            className="nw-hitbox"
          >
            {entryLayout.silentLabel}
          </button>
        </>
      )}

      {entered && !zenFullscreen && (
        <>
          <button
            type="button"
            aria-label={mapOpen ? 'Close Map' : 'Open Map'}
            onClick={handleToggleMap}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseEnter={() => engineRef.current?.setHudHover('map')}
            onMouseLeave={() => engineRef.current?.setHudHover(null)}
            onFocus={() => engineRef.current?.setHudHover('map')}
            onBlur={() => engineRef.current?.setHudHover(null)}
            style={{
              top: `${hitTop}px`,
              right: `${mapRight}px`,
              width: `${mapWidth}px`,
              height: `${hitHeight}px`,
            }}
            className="nw-hitbox"
          >
            {mapLabel}
          </button>

          <button
            type="button"
            aria-label={hud.soundEnabled ? 'Mute Sound' : 'Enable Sound'}
            onClick={handleToggleSound}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseEnter={() => engineRef.current?.setHudHover('sound')}
            onMouseLeave={() => engineRef.current?.setHudHover(null)}
            onFocus={() => engineRef.current?.setHudHover('sound')}
            onBlur={() => engineRef.current?.setHudHover(null)}
            style={{
              top: `${hitTop}px`,
              right: `${soundRight}px`,
              width: `${soundWidth}px`,
              height: `${hitHeight}px`,
            }}
            className="nw-hitbox"
          >
            {soundLabel}
          </button>
        </>
      )}

      {entered && (
        <button
          type="button"
          aria-label={zenFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          onClick={handleToggleFullscreen}
          onPointerDown={(e) => e.stopPropagation()}
          onMouseEnter={() => engineRef.current?.setHudHover('full')}
          onMouseLeave={() => engineRef.current?.setHudHover(null)}
          onFocus={() => engineRef.current?.setHudHover('full')}
          onBlur={() => engineRef.current?.setHudHover(null)}
          style={{
            top: `${hitTop}px`,
            right: `${fullRight}px`,
            width: `${fullWidth}px`,
            height: `${hitHeight}px`,
          }}
          className="nw-hitbox"
        >
          {fullLabel}
        </button>
      )}

      {entered && !zenFullscreen && (
        <>
          <button
            type="button"
            aria-label="Field Guide & Info"
            onClick={(e) => {
              e.stopPropagation();
              router.push('/art/naturewalk/info');
            }}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseEnter={() => engineRef.current?.setHudHover('info')}
            onMouseLeave={() => engineRef.current?.setHudHover(null)}
            onFocus={() => engineRef.current?.setHudHover('info')}
            onBlur={() => engineRef.current?.setHudHover(null)}
            style={{
              top: `${hitTop}px`,
              right: `${infoRight}px`,
              width: `${infoWidth}px`,
              height: `${hitHeight}px`,
            }}
            className="nw-hitbox"
          >
            {infoLabel}
          </button>

          <button
            type="button"
            aria-label="Back to Art index"
            onClick={handleExitToArt}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseEnter={() => engineRef.current?.setHudHover('exit')}
            onMouseLeave={() => engineRef.current?.setHudHover(null)}
            onFocus={() => engineRef.current?.setHudHover('exit')}
            onBlur={() => engineRef.current?.setHudHover(null)}
            style={{
              top: `${hitTop}px`,
              right: `${exitRight}px`,
              width: `${exitWidth}px`,
              height: `${hitHeight}px`,
            }}
            className="nw-hitbox"
          >
            {exitLabel}
          </button>
        </>
      )}

      <ProceduralMapModal
        open={mapOpen}
        seed={mapSeed}
        currentZoneIndex={hud.zoneIndex}
        progress={hud.progress}
        onSelectZone={handleJumpZone}
        onClose={() => setMapOpen(false)}
      />
    </main>
  );
}
