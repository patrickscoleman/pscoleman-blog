'use client';

import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { fbm2D } from '@/lib/naturewalk/fractalGeometry';
import { Map3DRenderer } from '@/lib/naturewalk/mapRenderer';
import {
  getProceduralZoneDescription,
  getProceduralZoneName,
  ZONE_LIST,
  type ZoneMeta,
} from '@/lib/naturewalk/types';

interface ProceduralMapModalProps {
  open: boolean;
  seed: number;
  currentZoneIndex: number;
  progress: number;
  onSelectZone: (zoneIndex: number) => void;
  onClose: () => void;
}

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface MapNode {
  meta: ZoneMeta;
  proceduralName: string;
  col: number;
  row: number;
  pctX: number;
  pctY: number;
}

export function ProceduralMapModal({
  open,
  seed,
  currentZoneIndex,
  onSelectZone,
  onClose,
}: ProceduralMapModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<Map3DRenderer | null>(null);
  const initialZoneRef = useRef(currentZoneIndex);
  initialZoneRef.current = currentZoneIndex;
  const mapTouchRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const lastMapTouchEndRef = useRef(0);
  const [dims, setDims] = useState({ w: 1280, h: 800 });
  const [hoveredZone, setHoveredZone] = useState<number | null>(null);
  const [selectedZone, setSelectedZone] = useState<number | null>(null);
  const [indexOpen, setIndexOpen] = useState(false);
  const [projectedPins, setProjectedPins] = useState<
    { pctX: number; pctY: number }[] | null
  >(null);

  useEffect(() => {
    if (!open) {
      setSelectedZone(null);
      setHoveredZone(null);
      setIndexOpen(false);
      return;
    }
    setDims({ w: window.innerWidth, h: window.innerHeight });
  }, [open]);

  const isMobile = dims.w < 768;
  const cols = 160;
  const rows = 90;
  const seaLevel = 0.31;

  const mapData = useMemo(() => {
    const rng = createRng(seed * 7919 + 137);
    const noiseOffX = rng() * 60;
    const noiseOffY = rng() * 60;
    const moistOffX = rng() * 60 + 25;
    const moistOffY = rng() * 60 - 15;

    const spineAngle = rng() * Math.PI;
    const spineCos = Math.cos(spineAngle);
    const spineSin = Math.sin(spineAngle);
    const spineOffset = (rng() - 0.5) * 0.25;
    const windCos = Math.cos(spineAngle + Math.PI * 0.5);
    const windSin = Math.sin(spineAngle + Math.PI * 0.5);

    const elevGrid = new Float32Array(cols * rows);
    const moistGrid = new Float32Array(cols * rows);
    const belowSea = new Uint8Array(cols * rows);
    const isTrueOcean = new Uint8Array(cols * rows);
    const isLakeOrRiver = new Uint8Array(cols * rows);

    for (let r = 0; r < rows; r++) {
      const ny = (r / (rows - 1)) * 2 - 1;
      for (let c = 0; c < cols; c++) {
        const nx = (c / (cols - 1)) * 2 - 1;
        const idx = r * cols + c;

        const radial = Math.hypot(nx * 0.9, ny * 1.02);
        const coastWarp =
          fbm2D(c * 0.038 + noiseOffX, r * 0.055 + noiseOffY, 3) * 0.44;
        const islandMask = Math.max(
          0,
          1.06 - Math.pow(Math.max(0, radial + coastWarp * 0.45), 1.82),
        );

        const distToSpine = Math.abs(
          nx * spineCos + ny * spineSin - spineOffset,
        );
        const ridge = Math.exp(-(distToSpine * distToSpine) / 0.14) * 0.44;

        const baseNoise =
          0.5 + 0.5 * fbm2D(c * 0.048 + noiseOffX, r * 0.072 + noiseOffY, 3);
        const e = Math.max(
          0,
          Math.min(1, islandMask * (0.28 + baseNoise * 0.52 + ridge)),
        );
        elevGrid[idx] = e;
        belowSea[idx] = e < seaLevel ? 1 : 0;

        const windSide = nx * windCos + ny * windSin;
        const mNoise =
          0.5 + 0.5 * fbm2D(c * 0.045 + moistOffX, r * 0.065 + moistOffY, 2);
        moistGrid[idx] = Math.max(
          0,
          Math.min(1, mNoise * 0.65 + (0.5 + windSide * 0.42) * 0.35),
        );
      }
    }

    const queue: number[] = [];
    for (let c = 0; c < cols; c++) {
      for (const r of [0, rows - 1]) {
        const i = r * cols + c;
        if (belowSea[i] && !isTrueOcean[i]) {
          isTrueOcean[i] = 1;
          queue.push(i);
        }
      }
    }
    for (let r = 0; r < rows; r++) {
      for (const c of [0, cols - 1]) {
        const i = r * cols + c;
        if (belowSea[i] && !isTrueOcean[i]) {
          isTrueOcean[i] = 1;
          queue.push(i);
        }
      }
    }
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      const cr = Math.floor(cur / cols);
      const cc = cur % cols;
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const ni = nr * cols + nc;
        if (belowSea[ni] && !isTrueOcean[ni]) {
          isTrueOcean[ni] = 1;
          queue.push(ni);
        }
      }
    }
    for (let i = 0; i < cols * rows; i++) {
      if (belowSea[i] && !isTrueOcean[i]) isLakeOrRiver[i] = 1;
    }

    const peakCells: number[] = [];
    for (let r = 6; r < rows - 6; r++) {
      for (let c = 8; c < cols - 8; c++) {
        if (elevGrid[r * cols + c] > 0.7) peakCells.push(r * cols + c);
      }
    }
    for (let rv = 0; rv < 5 && peakCells.length > 0; rv++) {
      let cur = peakCells[Math.floor(rng() * peakCells.length)];
      for (let step = 0; step < 90; step++) {
        const cr = Math.floor(cur / cols);
        const cc = cur % cols;
        if (isTrueOcean[cur]) break;
        isLakeOrRiver[cur] = 1;
        let bestNext = -1;
        let bestE = elevGrid[cur];
        for (const [dc, dr] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nc = cc + dc;
          const nr = cr + dr;
          if (nc <= 1 || nc >= cols - 2 || nr <= 1 || nr >= rows - 2) continue;
          const ni = nr * cols + nc;
          if (elevGrid[ni] < bestE) {
            bestE = elevGrid[ni];
            bestNext = ni;
          }
        }
        if (bestNext < 0) break;
        cur = bestNext;
      }
    }

    type CellCand = { c: number; r: number; e: number; m: number };
    const deepOceanPool: CellCand[] = [];
    const coastalShorePool: CellCand[] = [];
    const riverPool: CellCand[] = [];
    const highlandPool: CellCand[] = [];
    const inlandPool: CellCand[] = [];

    for (let r = 6; r < rows - 6; r++) {
      for (let c = 8; c < cols - 8; c++) {
        const idx = r * cols + c;
        const eNorm = Math.max(0, (elevGrid[idx] - seaLevel) / (1 - seaLevel));
        const m = moistGrid[idx];

        if (isTrueOcean[idx]) {
          let nearLand = false;
          for (let dr = -3; dr <= 3 && !nearLand; dr++) {
            for (let dc = -4; dc <= 4; dc++) {
              const ni = (r + dr) * cols + (c + dc);
              if (ni >= 0 && ni < cols * rows && !isTrueOcean[ni]) {
                nearLand = true;
                break;
              }
            }
          }
          if (!nearLand) deepOceanPool.push({ c, r, e: 0, m: 1 });
          continue;
        }

        let touchesTrueOcean = false;
        for (let dr = -2; dr <= 2 && !touchesTrueOcean; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const ni = (r + dr) * cols + (c + dc);
            if (ni >= 0 && ni < cols * rows && isTrueOcean[ni]) {
              touchesTrueOcean = true;
              break;
            }
          }
        }

        const cand = { c, r, e: eNorm, m };
        if (touchesTrueOcean) {
          coastalShorePool.push(cand);
        } else {
          if (eNorm > 0.52) highlandPool.push(cand);
          if (isLakeOrRiver[idx]) riverPool.push(cand);
          inlandPool.push(cand);
        }
      }
    }

    const priorityOrder = (z: ZoneMeta) =>
      z.id === 'ocean'
        ? 0
        : z.climateCoastal
          ? 1
          : z.climateElev > 0.72
            ? 2
            : 3;
    const orderedZones = [...ZONE_LIST].sort((a, b) => {
      const pa = priorityOrder(a);
      const pb = priorityOrder(b);
      return pa !== pb ? pa - pb : rng() - 0.5;
    });

    const placedNodes: MapNode[] = [];
    const minSpacing = Math.min(cols, rows) * 0.15;

    const pickFromPool = (pool: CellCand[], meta: ZoneMeta): CellCand => {
      const activePool = pool.length > 0 ? pool : inlandPool;
      let bestScore = Infinity;
      let best = activePool[
        Math.floor(rng() * Math.max(1, activePool.length))
      ] ?? {
        c: Math.floor(cols * 0.5),
        r: Math.floor(rows * 0.5),
        e: 0.5,
        m: 0.5,
      };
      const samples = Math.min(130, activePool.length);
      for (let k = 0; k < samples; k++) {
        const cand = activePool[Math.floor(rng() * activePool.length)];
        let crowd = 0;
        for (const p of placedNodes) {
          const d = Math.hypot((cand.c - p.col) * 0.65, cand.r - p.row);
          if (d < minSpacing) crowd += (minSpacing - d) * 4.2 + 2.8;
        }
        const score =
          Math.abs(cand.e - meta.climateElev) * 2.1 +
          Math.abs(cand.m - meta.climateMoisture) * 1.5 +
          crowd +
          rng() * 0.35;
        if (score < bestScore) {
          bestScore = score;
          best = cand;
        }
      }
      return best;
    };

    for (const meta of orderedZones) {
      let chosen: CellCand;
      if (meta.id === 'ocean') {
        chosen = pickFromPool(deepOceanPool, meta);
      } else if (meta.climateCoastal) {
        chosen = pickFromPool(coastalShorePool, meta);
      } else if (meta.climateElev > 0.72) {
        chosen = pickFromPool(highlandPool, meta);
      } else if (
        (meta.id === 'waterfall' ||
          meta.id === 'jungleriver' ||
          meta.id === 'bayou' ||
          meta.id === 'willow') &&
        riverPool.length > 10
      ) {
        chosen = pickFromPool(riverPool, meta);
      } else {
        chosen = pickFromPool(inlandPool, meta);
      }
      placedNodes.push({
        meta,
        proceduralName: getProceduralZoneName(meta.id, seed),
        col: chosen.c,
        row: chosen.r,
        pctX: 8 + ((chosen.c + 0.5) / cols) * 84,
        pctY: 12 + ((chosen.r + 0.5) / rows) * 72,
      });
    }

    const nodes: MapNode[] = new Array(ZONE_LIST.length);
    for (const nd of placedNodes) nodes[nd.meta.index] = nd;

    const zoneGrid = new Int8Array(cols * rows);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        if (isTrueOcean[idx]) {
          zoneGrid[idx] = -1;
          continue;
        }
        const wx =
          c + fbm2D(c * 0.06 + noiseOffX, r * 0.08 + noiseOffY, 2) * 5.0;
        const wy =
          r + fbm2D(c * 0.06 - noiseOffY, r * 0.08 + noiseOffX, 2) * 3.4;
        let bestZ = 0;
        let bestDSq = Infinity;
        for (let z = 0; z < nodes.length; z++) {
          if (nodes[z].meta.id === 'ocean') continue;
          const dx = (wx - nodes[z].col) * 0.65;
          const dy = wy - nodes[z].row;
          const dSq = dx * dx + dy * dy;
          if (dSq < bestDSq) {
            bestDSq = dSq;
            bestZ = z;
          }
        }
        zoneGrid[idx] = bestZ;
      }
    }

    return { elevGrid, zoneGrid, isTrueOcean, isLakeOrRiver, nodes };
  }, [seed]);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const initIdx = initialZoneRef.current;
    const curNode = mapData.nodes[initIdx] ?? mapData.nodes[0];
    const calNode =
      mapData.nodes.find((n) => n.meta.id === 'caldera') ?? mapData.nodes[0];
    const lagNode =
      mapData.nodes.find((n) => n.meta.id === 'lagoon') ?? mapData.nodes[0];

    const mapRenderer = new Map3DRenderer(canvas, {
      cols,
      rows,
      seaLevel,
      elevGrid: mapData.elevGrid,
      zoneGrid: mapData.zoneGrid,
      isTrueOcean: mapData.isTrueOcean,
      isLakeOrRiver: mapData.isLakeOrRiver,
      currentNodeU: (curNode.col + 0.5) / cols,
      currentNodeV: (curNode.row + 0.5) / rows,
      calderaU: (calNode.col + 0.5) / cols,
      calderaV: (calNode.row + 0.5) / rows,
      lagoonU: (lagNode.col + 0.5) / cols,
      lagoonV: (lagNode.row + 0.5) / rows,
    });
    mapRenderer.setState(null, initIdx);
    rendererRef.current = mapRenderer;
    const projectAll = () => {
      setProjectedPins(
        mapData.nodes.map((nd) =>
          mapRenderer.projectUvToPct(
            (nd.col + 0.5) / cols,
            (nd.row + 0.5) / rows,
          ),
        ),
      );
    };
    projectAll();
    const onResize = () => {
      setDims({ w: window.innerWidth, h: window.innerHeight });
      mapRenderer.resize(window.innerWidth, window.innerHeight);
      projectAll();
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      mapRenderer.dispose();
      rendererRef.current = null;
    };
  }, [open, mapData]);

  useEffect(() => {
    const active = selectedZone ?? hoveredZone;
    rendererRef.current?.setState(active, currentZoneIndex);
  }, [hoveredZone, selectedZone, currentZoneIndex]);

  if (!open) return null;

  const getZoneFromClient = (
    clientX: number,
    clientY: number,
    rect: DOMRect,
  ): number | null => {
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -(((clientY - rect.top) / rect.height) * 2 - 1);
    const picked = rendererRef.current?.pickUvAtNdc(ndcX, ndcY);
    const u = picked
      ? picked.u
      : Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const v = picked
      ? picked.v
      : Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const c = Math.max(0, Math.min(cols - 1, Math.floor(u * cols)));
    const r = Math.max(0, Math.min(rows - 1, Math.floor(v * rows)));
    const z = mapData.zoneGrid[r * cols + c];
    if (z >= 0) return z;
    const oceanIdx = ZONE_LIST.findIndex((zm) => zm.id === 'ocean');
    return oceanIdx >= 0 ? oceanIdx : 0;
  };

  const focusIdx = selectedZone ?? hoveredZone ?? currentZoneIndex;
  const focusNode = mapData.nodes[focusIdx] ?? mapData.nodes[0];
  const focusNote = focusNode
    ? getProceduralZoneDescription(focusNode.meta.id, seed)
    : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="3D Relief Continent Chart"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          if (indexOpen) {
            setIndexOpen(false);
          } else {
            onClose();
          }
        } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          setSelectedZone(
            (prev) => ((prev ?? currentZoneIndex) + 1) % ZONE_LIST.length,
          );
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          setSelectedZone(
            (prev) =>
              ((prev ?? currentZoneIndex) - 1 + ZONE_LIST.length) %
              ZONE_LIST.length,
          );
        } else if (e.key === 'Enter' && selectedZone !== null) {
          e.preventDefault();
          onSelectZone(selectedZone);
        }
      }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className="nw-map-overlay"
    >
      <div className="nw-map-surface">
        <canvas
          ref={canvasRef}
          tabIndex={0}
          aria-label="Interactive 3D terrain map — hover or tap a region to inspect, click or confirm to travel"
          onPointerDown={(e) => {
            if (e.pointerType === 'touch') {
              mapTouchRef.current = {
                id: e.pointerId,
                startX: e.clientX,
                startY: e.clientY,
                moved: false,
              };
            }
          }}
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
            rendererRef.current?.setPointerTilt(nx, ny);
            if (e.pointerType === 'touch') {
              const t = mapTouchRef.current;
              if (
                t &&
                t.id === e.pointerId &&
                Math.hypot(e.clientX - t.startX, e.clientY - t.startY) > 16
              ) {
                t.moved = true;
              }
              return;
            }
            setHoveredZone(getZoneFromClient(e.clientX, e.clientY, rect));
          }}
          onPointerUp={(e) => {
            if (e.pointerType === 'touch') {
              lastMapTouchEndRef.current = performance.now();
              const t = mapTouchRef.current;
              mapTouchRef.current = null;
              if (t && t.id === e.pointerId && !t.moved) {
                const z = getZoneFromClient(
                  e.clientX,
                  e.clientY,
                  e.currentTarget.getBoundingClientRect(),
                );
                if (z !== null) {
                  // Two-step touch ergonomics: first tap inspects, second tap on same region travels!
                  if (selectedZone === z) {
                    onSelectZone(z);
                  } else {
                    setSelectedZone(z);
                  }
                }
              }
            }
          }}
          onPointerLeave={() => {
            rendererRef.current?.setPointerTilt(0, 0);
            setHoveredZone(null);
          }}
          onClick={(e) => {
            if (performance.now() - lastMapTouchEndRef.current < 450) return;
            const z = getZoneFromClient(
              e.clientX,
              e.clientY,
              e.currentTarget.getBoundingClientRect(),
            );
            if (z !== null) onSelectZone(z);
          }}
          style={{ width: `${dims.w}px`, height: `${dims.h}px` }}
          className="nw-map-canvas"
        />

        <div className="nw-map-topbar">
          <div className="nw-map-topbar-left">
            <span className="nw-map-title">
              ● CHART #{String((seed * 137) % 9973).padStart(4, '0')}
            </span>
            <span className="nw-map-subtitle">
              · 29 REALMS · {isMobile ? 'TAP TO INSPECT' : 'CLICK TO TRAVEL'}
            </span>
          </div>
          <div className="nw-map-topbar-right">
            <span className="nw-map-compass" style={{ opacity: 0.55 }}>
              N↑
            </span>
            <button
              type="button"
              aria-label={indexOpen ? 'Hide Realm Index' : 'Show Realm Index'}
              onClick={(e) => {
                e.stopPropagation();
                setIndexOpen((v) => !v);
              }}
              className="nw-map-close"
            >
              {indexOpen ? '[ CHART ]' : '[ INDEX ]'}
            </button>
            <button
              type="button"
              aria-label="Close Map"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              className="nw-map-close"
            >
              {isMobile ? '[X]' : '[ CLOSE ]'}
            </button>
          </div>
        </div>

        {/* Decluttered 3D-projected ASCII waypoint markers: single glyphs at rest, full name only for focused/current */}
        {!indexOpen &&
          mapData.nodes.map((nd, idx) => {
            const isCurrent = nd.meta.index === currentZoneIndex;
            const isFocused = nd.meta.index === (selectedZone ?? hoveredZone);
            const showLabel =
              isFocused ||
              (isCurrent && selectedZone === null && hoveredZone === null);
            const proj = projectedPins?.[idx];
            const px = Math.max(6, Math.min(94, proj ? proj.pctX : nd.pctX));
            const py = Math.max(11, Math.min(84, proj ? proj.pctY : nd.pctY));
            return (
              <button
                key={nd.meta.id}
                type="button"
                aria-label={`${nd.proceduralName} (${nd.meta.label})`}
                onMouseEnter={() => setHoveredZone(nd.meta.index)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (isMobile && selectedZone !== nd.meta.index) {
                    setSelectedZone(nd.meta.index);
                  } else {
                    onSelectZone(nd.meta.index);
                  }
                }}
                style={{
                  left: `${px}%`,
                  top: `${py}%`,
                  color: showLabel ? '#eef5ef' : nd.meta.mapColorAccent,
                }}
                className={`nw-map-pin ${showLabel ? 'nw-map-pin--active' : ''}`}
              >
                {showLabel ? '[ ' : ''}
                <span
                  className="nw-map-pin-sym"
                  style={{ color: nd.meta.mapColorAccent }}
                >
                  {isCurrent ? '◎' : nd.meta.mapSymbol}
                </span>
                {showLabel ? nd.proceduralName : ''}
                {showLabel ? ' ]' : ''}
              </button>
            );
          })}

        {/* Calm monochrome ASCII Realm Index overlay (toggled by [ INDEX ]) */}
        {indexOpen && (
          <div className="nw-map-index">
            <div className="nw-map-index-head">
              ─── 29 REALMS · SELECT TO TRAVEL ───
            </div>
            <div className="nw-map-index-grid">
              {mapData.nodes.map((nd) => {
                const isCurrent = nd.meta.index === currentZoneIndex;
                return (
                  <button
                    key={`idx-${nd.meta.id}`}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectZone(nd.meta.index);
                    }}
                    className={`nw-map-index-item${isCurrent ? ' nw-map-index-item--current' : ''}`}
                  >
                    <span style={{ color: nd.meta.mapColorAccent }}>
                      {isCurrent ? '◎' : nd.meta.mapSymbol}
                    </span>{' '}
                    <span>{nd.proceduralName}</span>
                    <span className="nw-map-index-canon">{nd.meta.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="nw-map-bottombar">
          <div className="nw-map-readout">
            <span className="nw-map-readout-name">
              <span style={{ color: focusNode.meta.mapColorAccent }}>
                {focusNode.meta.index === currentZoneIndex
                  ? '◎'
                  : focusNode.meta.mapSymbol}
              </span>{' '}
              {focusNode.proceduralName}
            </span>
            <span className="nw-map-readout-note">· {focusNote}</span>
          </div>
          {selectedZone !== null && selectedZone !== currentZoneIndex ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectZone(selectedZone);
              }}
              className="nw-map-travel-btn"
            >
              [ TRAVEL → {focusNode.proceduralName} ]
            </button>
          ) : (
            <span className="nw-map-hint">
              {isMobile
                ? 'TAP REGION TO INSPECT · [ INDEX ] FOR ALL 29'
                : '◎ HERE · CLICK REGION OR [ INDEX ] TO TRAVEL'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
