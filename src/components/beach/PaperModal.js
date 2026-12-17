import React, { useEffect, useState, useCallback, useRef } from 'react';
import './PaperModal.scss';

function makeRng(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Ultra-lightweight smooth 3D paper-unfold / paper-crumple animation.
 * - Zero wireframe mesh lines (solid softly shaded organic paper facets only).
 * - Compact 6x5 organic perturbed mesh (60 facets) + capped DPR 1.25 for silky 60 FPS.
 */
function runCrumpleAnimation(canvas, targetRect, mode, onProgress, onComplete) {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    onComplete();
    return () => {};
  }

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
  canvas.width = Math.max(1, Math.floor(vw * dpr));
  canvas.height = Math.max(1, Math.floor(vh * dpr));
  canvas.style.width = `${vw}px`;
  canvas.style.height = `${vh}px`;

  const COLS = 6;
  const ROWS = 5;
  const rand = makeRng(mode === 'opening' ? 8421 : 3197);

  const centerX = targetRect.left + targetRect.width * 0.5;
  const centerY = targetRect.top + targetRect.height * 0.5;
  const rectW = targetRect.width;
  const rectH = targetRect.height;
  const wadRadius = Math.min(rectW, rectH) * 0.18;

  const vertices = [];
  for (let r = 0; r <= ROWS; r++) {
    for (let c = 0; c <= COLS; c++) {
      const isEdgeX = c === 0 || c === COLS;
      const isEdgeY = r === 0 || r === ROWS;
      // Perturb interior vertices slightly so folds feel organic, NEVER like a regular grid
      const u = isEdgeX ? c / COLS : c / COLS + (rand() - 0.5) * (0.36 / COLS);
      const v = isEdgeY ? r / ROWS : r / ROWS + (rand() - 0.5) * (0.36 / ROWS);

      let fx = (u - 0.5) * rectW;
      let fy = (v - 0.5) * rectH;
      if (isEdgeX && isEdgeY) {
        fx *= 0.98;
        fy *= 0.98;
      }

      const radialDist = Math.hypot(u - 0.5, v - 0.5) * 1.42;
      const angle = Math.atan2(v - 0.5, u - 0.5) + (rand() - 0.5) * 0.7;
      const foldR = wadRadius * (0.35 + radialDist * 0.75) * (0.75 + rand() * 0.5);

      const cx = Math.cos(angle) * foldR + (rand() - 0.5) * wadRadius * 0.45;
      const cy = Math.sin(angle) * foldR + (rand() - 0.5) * wadRadius * 0.45;
      const ridgeSign = (c + r) % 2 === 0 ? 1 : -1;
      const cz = ridgeSign * (34 + rand() * 76) + (rand() - 0.5) * 52;

      const midZ = -ridgeSign * (24 + rand() * 44);
      const midShiftX = (rand() - 0.5) * rectW * 0.10;
      const midShiftY = (rand() - 0.5) * rectH * 0.10;
      const delay = Math.min(0.22, radialDist * 0.15 + rand() * 0.06);

      vertices.push({ fx, fy, cx, cy, cz, midZ, midShiftX, midShiftY, delay });
    }
  }

  const triangles = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i00 = r * (COLS + 1) + c;
      const i10 = i00 + 1;
      const i01 = (r + 1) * (COLS + 1) + c;
      const i11 = i01 + 1;
      if ((r + c) % 2 === 0) {
        triangles.push([i00, i10, i11], [i00, i11, i01]);
      } else {
        triangles.push([i00, i10, i01], [i10, i11, i01]);
      }
    }
  }

  const lx = -0.42;
  const ly = -0.48;
  const lz = 0.77;

  const duration = mode === 'opening' ? 580 : 460;
  const startTime = performance.now();
  let rafId = null;
  let cancelled = false;

  const projected = new Array(vertices.length);
  const triDrawList = new Array(triangles.length);

  const easeOutCubic = (x) => 1 - (1 - x) ** 3;
  const easeInCubic = (x) => x * x * x;

  const drawFrame = (now) => {
    if (cancelled) return;
    const rawP = Math.min(1, (now - startTime) / duration);
    onProgress(rawP);

    const globalUnfold = mode === 'opening' ? rawP : 1 - rawP;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);

    let masterAlpha = 1;
    if (mode === 'opening') {
      if (rawP < 0.1) masterAlpha = rawP / 0.1;
      else if (rawP > 0.82) masterAlpha = Math.max(0, 1 - (rawP - 0.82) / 0.18);
    } else {
      if (rawP < 0.08) masterAlpha = rawP / 0.08;
      else if (rawP > 0.78) masterAlpha = Math.max(0, 1 - (rawP - 0.78) / 0.22);
    }

    const tumbleAmount = 1 - easeOutCubic(globalUnfold);
    const rotZ = (mode === 'opening' ? -0.34 : 0.38) * tumbleAmount;
    const rotY = (mode === 'opening' ? -0.42 : 0.45) * tumbleAmount;
    const rotX = (mode === 'opening' ? 0.30 : -0.28) * tumbleAmount;

    const cosZ = Math.cos(rotZ);
    const sinZ = Math.sin(rotZ);
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);

    for (let i = 0; i < vertices.length; i++) {
      const vt = vertices[i];
      let localU;
      if (mode === 'opening') {
        const adj = Math.max(0, Math.min(1, (rawP - vt.delay) / (1 - vt.delay)));
        localU = easeOutCubic(adj);
      } else {
        const closeDelay = (0.22 - vt.delay) * 0.65;
        const adj = Math.max(0, Math.min(1, (rawP - closeDelay) / (1 - closeDelay)));
        localU = 1 - easeInCubic(adj);
      }

      const crumple = 1 - localU;
      const midArc = Math.sin(localU * Math.PI);

      const x = vt.fx * localU + vt.cx * crumple + vt.midShiftX * midArc * 0.45;
      const y = vt.fy * localU + vt.cy * crumple + vt.midShiftY * midArc * 0.45;
      const z = vt.cz * crumple + vt.midZ * midArc * 0.55;

      const x1 = x * cosZ - y * sinZ;
      const y1 = x * sinZ + y * cosZ;
      const x2 = x1 * cosY + z * sinY;
      const z2 = -x1 * sinY + z * cosY;
      const y3 = y1 * cosX - z2 * sinX;
      const z3 = y1 * sinX + z2 * cosX;

      const focal = 1100;
      const scale = focal / (focal - z3);
      projected[i] = {
        x: x2,
        y: y3,
        z: z3,
        sx: centerX + x2 * scale,
        sy: centerY + y3 * scale,
      };
    }

    const crumpleStrength = Math.max(0, 1 - easeOutCubic(globalUnfold));
    for (let i = 0; i < triangles.length; i++) {
      const [ia, ib, ic] = triangles[i];
      const A = projected[ia];
      const B = projected[ib];
      const C = projected[ic];

      const abx = B.x - A.x;
      const aby = B.y - A.y;
      const abz = B.z - A.z;
      const acx = C.x - A.x;
      const acy = C.y - A.y;
      const acz = C.z - A.z;

      let nx = aby * acz - abz * acy;
      let ny = abz * acx - abx * acz;
      let nz = abx * acy - aby * acx;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;

      // Soft natural paper shading — NO harsh wireframe lines!
      const dot = Math.abs(nx * lx + ny * ly + nz * lz);
      const litShade = 0.72 + 0.28 * dot;
      const flatBlend = 1 - crumpleStrength;
      const shade = litShade * (1 - flatBlend * 0.88) + 0.992 * (flatBlend * 0.88);

      const rCol = Math.round(Math.min(255, 255 * shade));
      const gCol = Math.round(Math.min(255, 254 * shade));
      const bCol = Math.round(Math.min(255, 252 * (shade + (1 - shade) * 0.05)));

      triDrawList[i] = {
        A,
        B,
        C,
        avgZ: (A.z + B.z + C.z) / 3,
        fill: `rgb(${rCol},${gCol},${bCol})`,
      };
    }

    triDrawList.sort((t1, t2) => t1.avgZ - t2.avgZ);

    ctx.save();
    ctx.globalAlpha = masterAlpha;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 0.8;
    for (let i = 0; i < triDrawList.length; i++) {
      const tri = triDrawList[i];
      ctx.beginPath();
      ctx.moveTo(tri.A.sx, tri.A.sy);
      ctx.lineTo(tri.B.sx, tri.B.sy);
      ctx.lineTo(tri.C.sx, tri.C.sy);
      ctx.closePath();
      ctx.fillStyle = tri.fill;
      ctx.fill();
      // Same-color seam fill ONLY (zero dark triangle net / wireframe lines!)
      ctx.strokeStyle = tri.fill;
      ctx.stroke();
    }
    ctx.restore();

    if (rawP < 1) {
      rafId = window.requestAnimationFrame(drawFrame);
    } else {
      ctx.clearRect(0, 0, vw, vh);
      onComplete();
    }
  };

  rafId = window.requestAnimationFrame(drawFrame);

  return () => {
    cancelled = true;
    if (rafId) window.cancelAnimationFrame(rafId);
  };
}

export default function PaperModal({ isOpen, title, ariaLabel, onClose, children }) {
  const [phase, setPhase] = useState(isOpen ? 'opening' : 'closed');
  const [sheetVisible, setSheetVisible] = useState(false);
  const sheetRef = useRef(null);
  const canvasRef = useRef(null);
  const cleanupRef = useRef(null);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (!isOpen) return undefined;

    setPhase('opening');
    setSheetVisible(false);

    if (prefersReducedMotion) {
      setSheetVisible(true);
      setPhase('open');
      return undefined;
    }

    const frameId = window.requestAnimationFrame(() => {
      const sheetEl = sheetRef.current;
      const canvasEl = canvasRef.current;
      if (!sheetEl || !canvasEl) {
        setSheetVisible(true);
        setPhase('open');
        return;
      }
      const rect = sheetEl.getBoundingClientRect();
      if (cleanupRef.current) cleanupRef.current();
      cleanupRef.current = runCrumpleAnimation(
        canvasEl,
        rect,
        'opening',
        (p) => {
          if (p >= 0.72) {
            setSheetVisible(true);
          }
        },
        () => {
          setSheetVisible(true);
          setPhase('open');
        }
      );
    });

    return () => {
      window.cancelAnimationFrame(frameId);
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
    };
  }, [isOpen, prefersReducedMotion]);

  const triggerClose = useCallback(() => {
    if (phase === 'closing' || phase === 'closed') return;

    if (prefersReducedMotion) {
      setSheetVisible(false);
      setPhase('closed');
      onClose();
      return;
    }

    const sheetEl = sheetRef.current;
    const canvasEl = canvasRef.current;
    const rect = sheetEl ? sheetEl.getBoundingClientRect() : null;

    setPhase('closing');
    setSheetVisible(false);

    if (!rect || !canvasEl) {
      setPhase('closed');
      onClose();
      return;
    }

    if (cleanupRef.current) cleanupRef.current();
    cleanupRef.current = runCrumpleAnimation(
      canvasEl,
      rect,
      'closing',
      () => {},
      () => {
        setPhase('closed');
        onClose();
      }
    );
  }, [phase, prefersReducedMotion, onClose]);

  useEffect(() => {
    if (phase === 'closed') return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') triggerClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [phase, triggerClose]);

  if (phase === 'closed' && !isOpen) return null;

  const hasTitle = Boolean(title && title.trim());

  return (
    <div
      className={`paperBackdrop ${phase === 'closing' ? 'closing' : ''}`}
      onClick={triggerClose}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel || title || 'Sección del portafolio'}
    >
      <canvas
        ref={canvasRef}
        className={`crumpleCanvas ${phase === 'open' ? 'hidden' : ''}`}
        aria-hidden="true"
      />

      <div
        ref={sheetRef}
        className={`paperSheet ${sheetVisible ? 'visible' : 'hiddenSheet'}`}
        onClick={(e) => e.stopPropagation()}
      >
        {hasTitle ? (
          <header className="paperTopBar">
            <h2 className="paperTitle">{title}</h2>
            <button
              type="button"
              className="paperCloseBtn"
              onClick={triggerClose}
              aria-label="Cerrar"
              title="Cerrar"
            >
              ✕
            </button>
          </header>
        ) : (
          <button
            type="button"
            className="paperCloseBtn floatingClose"
            onClick={triggerClose}
            aria-label="Cerrar"
            title="Cerrar"
          >
            ✕
          </button>
        )}

        <div className={`paperContent ${!hasTitle ? 'noHeaderPadding' : ''}`}>
          <div className="modalOriginalScope">{children}</div>
        </div>
      </div>
    </div>
  );
}
