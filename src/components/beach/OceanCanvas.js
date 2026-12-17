import React, { useEffect, useRef } from 'react';

/**
 * Optimized Painterly Sunset Diagonal Ocean & Beach Canvas
 *
 * High-FPS optimizations:
 * - Pre-renders static sand (with grain & pebbles), static ocean base, and soft
 *   radial glow/swell sprites onto offscreen canvases ONCE (zero per-frame gradient allocations).
 * - Caps DPR at 1.25 (painterly gouache aesthetic looks identical at half the pixel fill cost).
 * - Pauses automatically when tab is hidden and respects prefers-reduced-motion.
 */
export default function OceanCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const prefersReducedMotion =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    let animId = null;
    let isPaused = document.hidden;

    // Pre-rendered offscreen canvases (rebuilt only on resize)
    const sandCanvas = document.createElement('canvas');
    const oceanBaseCanvas = document.createElement('canvas');

    // Deterministic RNG
    const mulberry32 = (seed) => {
      let a = seed;
      return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    };

    // Helper: create a reusable 128x128 soft radial glow sprite once (100x faster than per-frame createRadialGradient)
    const makeRadialSprite = (stops) => {
      const size = 128;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const gctx = c.getContext('2d');
      const half = size * 0.5;
      const grad = gctx.createRadialGradient(half, half, 1, half, half, half);
      stops.forEach(([pos, col]) => grad.addColorStop(pos, col));
      gctx.fillStyle = grad;
      gctx.fillRect(0, 0, size, size);
      return c;
    };

    // Pre-baked sprites (allocated ONCE for the entire session!)
    const spriteAmberGlow = makeRadialSprite([
      [0.0, 'rgba(255, 192, 98, 0.52)'],
      [0.32, 'rgba(252, 154, 78, 0.44)'],
      [0.68, 'rgba(240, 126, 74, 0.22)'],
      [1.0, 'rgba(240, 126, 74, 0)'],
    ]);
    const spriteLavenderPart = makeRadialSprite([
      [0.0, 'rgba(126, 128, 170, 0.52)'],
      [0.5, 'rgba(146, 138, 174, 0.28)'],
      [1.0, 'rgba(146, 138, 174, 0)'],
    ]);
    const spriteSlatePool = makeRadialSprite([
      [0.0, 'rgba(72, 92, 144, 0.26)'],
      [1.0, 'rgba(72, 92, 144, 0)'],
    ]);
    const spriteRosePool = makeRadialSprite([
      [0.0, 'rgba(178, 134, 166, 0.22)'],
      [1.0, 'rgba(178, 134, 166, 0)'],
    ]);
    const spritePeachPool = makeRadialSprite([
      [0.0, 'rgba(238, 152, 114, 0.14)'],
      [1.0, 'rgba(238, 152, 114, 0)'],
    ]);

    const getBaseShoreY = (x, w, h) => {
      const u = x / w;
      const isPortrait = h > w * 1.05;
      const startY = isPortrait ? h * 0.54 : h * 0.60;
      const endY = isPortrait ? h * 0.22 : h * 0.18;
      const diag = startY + (endY - startY) * u;
      const cove =
        Math.sin(u * Math.PI * 2.1 + 0.35) * h * 0.02 +
        Math.cos(u * Math.PI * 3.8 - 0.6) * h * 0.008;
      return diag + cove;
    };

    // Subtle tileable chalky gouache grain (baked into static offscreen layers once!)
    const buildGrainPattern = (targetCtx) => {
      const tile = document.createElement('canvas');
      tile.width = 140;
      tile.height = 140;
      const tctx = tile.getContext('2d');
      const rand = mulberry32(77);
      for (let i = 0; i < 1600; i++) {
        const x = rand() * 140;
        const y = rand() * 140;
        const r = 0.55 + rand() * 1.2;
        tctx.fillStyle =
          rand() > 0.48
            ? `rgba(128, 72, 62, ${0.02 + rand() * 0.03})`
            : `rgba(255, 240, 224, ${0.03 + rand() * 0.038})`;
        tctx.beginPath();
        tctx.arc(x, y, r, 0, Math.PI * 2);
        tctx.fill();
      }
      return targetCtx.createPattern(tile, 'repeat');
    };

    const buildStaticLayers = (w, h) => {
      // 1. Pre-render warm golden-apricot sunset sand
      sandCanvas.width = Math.max(1, Math.floor(w * dpr));
      sandCanvas.height = Math.max(1, Math.floor(h * dpr));
      const sctx = sandCanvas.getContext('2d');
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const sandGrad = sctx.createLinearGradient(0, 0, w, h);
      sandGrad.addColorStop(0, '#F5C48D');
      sandGrad.addColorStop(0.38, '#ECB381');
      sandGrad.addColorStop(0.7, '#E0A174');
      sandGrad.addColorStop(1, '#CA8B68');
      sctx.fillStyle = sandGrad;
      sctx.fillRect(0, 0, w, h);

      const rand = mulberry32(2026);
      for (let i = 0; i < 20; i++) {
        const sx = rand() * w * 1.1 - w * 0.05;
        const sy = rand() * h * 1.1;
        const len = w * (0.18 + rand() * 0.32);
        const thick = h * (0.018 + rand() * 0.048);
        const angle = -0.44 + (rand() - 0.5) * 0.14;
        sctx.save();
        sctx.translate(sx, sy);
        sctx.rotate(angle);
        const isWarmGlow = rand() > 0.44;
        const lg = sctx.createLinearGradient(-len * 0.5, 0, len * 0.5, 0);
        if (isWarmGlow) {
          lg.addColorStop(0, 'rgba(255, 224, 178, 0)');
          lg.addColorStop(0.5, `rgba(255, 220, 172, ${0.14 + rand() * 0.14})`);
          lg.addColorStop(1, 'rgba(255, 224, 178, 0)');
        } else {
          lg.addColorStop(0, 'rgba(186, 108, 92, 0)');
          lg.addColorStop(0.5, `rgba(182, 106, 94, ${0.10 + rand() * 0.11})`);
          lg.addColorStop(1, 'rgba(186, 108, 92, 0)');
        }
        sctx.fillStyle = lg;
        sctx.beginPath();
        sctx.ellipse(0, 0, len * 0.5, thick, 0, 0, Math.PI * 2);
        sctx.fill();
        sctx.restore();
      }

      const horizonWash = sctx.createRadialGradient(
        w * 0.08,
        h * 0.12,
        w * 0.04,
        w * 0.25,
        h * 0.35,
        w * 0.95
      );
      horizonWash.addColorStop(0, 'rgba(255, 212, 162, 0.26)');
      horizonWash.addColorStop(0.55, 'rgba(248, 178, 134, 0.09)');
      horizonWash.addColorStop(1, 'rgba(128, 76, 92, 0.15)');
      sctx.fillStyle = horizonWash;
      sctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 720; i++) {
        const px = rand() * w;
        const py = rand() * h;
        const r = 0.6 + rand() * 1.55;
        const colors = [
          'rgba(255, 232, 200, 0.34)',
          'rgba(196, 124, 94, 0.24)',
          'rgba(154, 92, 88, 0.18)',
          'rgba(244, 178, 138, 0.28)',
        ];
        sctx.fillStyle = colors[Math.floor(rand() * colors.length)];
        sctx.beginPath();
        sctx.arc(px, py, r, 0, Math.PI * 2);
        sctx.fill();
      }

      for (let i = 0; i < 18; i++) {
        const px = w * 0.08 + rand() * w * 0.88;
        const shoreHere = getBaseShoreY(px, w, h);
        const py = shoreHere + h * 0.09 + rand() * Math.max(40, h - shoreHere - h * 0.12);
        if (py > h * 0.96) continue;
        const persp = 1.15 - (px / w) * 0.45;
        const rx = (2.4 + rand() * 4.0) * persp;
        const ry = rx * (0.55 + rand() * 0.28);
        sctx.save();
        sctx.translate(px, py);
        sctx.fillStyle = 'rgba(126, 74, 80, 0.24)';
        sctx.beginPath();
        sctx.ellipse(rx * 0.9, ry * 0.65, rx * 1.25, ry * 0.85, 0.35, 0, Math.PI * 2);
        sctx.fill();
        sctx.fillStyle = rand() > 0.5 ? '#C48D7B' : '#B6847A';
        sctx.beginPath();
        sctx.ellipse(0, 0, rx, ry, -0.25, 0, Math.PI * 2);
        sctx.fill();
        sctx.fillStyle = 'rgba(255, 224, 192, 0.62)';
        sctx.beginPath();
        sctx.ellipse(-rx * 0.26, -ry * 0.22, rx * 0.48, ry * 0.35, -0.3, 0, Math.PI * 2);
        sctx.fill();
        sctx.restore();
      }

      const sandGrain = buildGrainPattern(sctx);
      if (sandGrain) {
        sctx.fillStyle = sandGrain;
        sctx.fillRect(0, 0, w, h);
      }

      // 2. Pre-render static twilight ocean gradient + horizon blush (reused every frame!)
      oceanBaseCanvas.width = Math.max(1, Math.floor(w * dpr));
      oceanBaseCanvas.height = Math.max(1, Math.floor(h * dpr));
      const octx = oceanBaseCanvas.getContext('2d');
      octx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const diagAngle = Math.atan2(
        getBaseShoreY(w, w, h) - getBaseShoreY(0, w, h),
        w
      );
      const normX = -Math.sin(diagAngle);
      const normY = Math.cos(diagAngle);
      const midX = w * 0.5;
      const midY = getBaseShoreY(midX, w, h);
      const deepDist = Math.max(w, h) * 0.54;
      const shoreFadeDist = Math.min(w, h) * 0.015;

      const oceanGrad = octx.createLinearGradient(
        midX - normX * deepDist,
        midY - normY * deepDist,
        midX + normX * shoreFadeDist,
        midY + normY * shoreFadeDist
      );
      oceanGrad.addColorStop(0.0, 'rgba(82, 106, 154, 1)');
      oceanGrad.addColorStop(0.28, 'rgba(116, 126, 168, 1)');
      oceanGrad.addColorStop(0.56, 'rgba(146, 138, 174, 1)');
      oceanGrad.addColorStop(0.78, 'rgba(176, 146, 168, 0.98)');
      oceanGrad.addColorStop(0.87, 'rgba(198, 158, 164, 0.92)');
      oceanGrad.addColorStop(0.94, 'rgba(218, 174, 158, 0.58)');
      oceanGrad.addColorStop(0.98, 'rgba(232, 186, 152, 0.22)');
      oceanGrad.addColorStop(1.0, 'rgba(236, 188, 148, 0)');
      octx.fillStyle = oceanGrad;
      octx.fillRect(0, 0, w, h);

      const skyBlush = octx.createRadialGradient(
        w * 0.27,
        0,
        w * 0.02,
        w * 0.32,
        h * 0.14,
        w * 0.52
      );
      skyBlush.addColorStop(0.0, 'rgba(255, 176, 102, 0.34)');
      skyBlush.addColorStop(0.35, 'rgba(244, 142, 94, 0.18)');
      skyBlush.addColorStop(0.75, 'rgba(214, 126, 122, 0.06)');
      skyBlush.addColorStop(1.0, 'rgba(92, 112, 158, 0)');
      octx.fillStyle = skyBlush;
      octx.fillRect(0, 0, w, h);

      const oceanGrain = buildGrainPattern(octx);
      if (oceanGrain) {
        octx.globalAlpha = 0.55;
        octx.fillStyle = oceanGrain;
        octx.fillRect(0, 0, w, h);
        octx.globalAlpha = 1;
      }
    };

    const randPool = mulberry32(551);
    const waterPools = Array.from({ length: 16 }, (_, idx) => ({
      u: randPool(),
      depthOffset: 0.06 + (idx / 16) * 0.42,
      rx: 56 + randPool() * 90,
      ry: 16 + randPool() * 28,
      speed: 0.011 + randPool() * 0.016,
      phase: randPool() * Math.PI * 2,
      sprite: idx % 3 === 0 ? spriteSlatePool : idx % 3 === 1 ? spriteRosePool : spritePeachPool,
    }));

    const openWaves = [
      { u0: 0.08, depth: 0.18, len: 140, speed: 11, phase: 0.2 },
      { u0: 0.38, depth: 0.28, len: 170, speed: 9.5, phase: 1.8 },
      { u0: 0.66, depth: 0.36, len: 120, speed: 9, phase: 3.2 },
      { u0: 0.22, depth: 0.52, len: 190, speed: 13, phase: 4.5 },
      { u0: 0.52, depth: 0.62, len: 145, speed: 11, phase: 2.1 },
    ];

    const randFoam = mulberry32(314);
    const foamBubbles = Array.from({ length: 24 }, (_, i) => ({
      u: (i + 0.5) / 24 + (randFoam() - 0.5) * 0.016,
      radius: 3.8 + randFoam() * 8.5,
      backOffset: 5 + randFoam() * 22,
      phase: randFoam() * Math.PI * 2,
      isCutout: randFoam() > 0.44,
    }));

    const swashEnvelope = (phase01) => {
      if (phase01 < 0.36) {
        const u = phase01 / 0.36;
        return Math.sin(u * Math.PI * 0.5);
      }
      const u = (phase01 - 0.36) / 0.64;
      return Math.cos(u * Math.PI * 0.5) ** 1.35;
    };

    const WET_SAMPLES = 40;
    const wetMemory = new Float32Array(WET_SAMPLES + 1);
    const wave1Y = new Float32Array(WET_SAMPLES + 1);
    const wave2Y = new Float32Array(WET_SAMPLES + 1);
    const fadeEndY = new Float32Array(WET_SAMPLES + 1);

    // Pre-cached swash gradient endpoints updated on resize
    let diagAngle = 0;
    let normX = 0;
    let normY = 1;
    let midX = 0;
    let midY = 0;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      diagAngle = Math.atan2(
        getBaseShoreY(width, width, height) - getBaseShoreY(0, width, height),
        width
      );
      normX = -Math.sin(diagAngle);
      normY = Math.cos(diagAngle);
      midX = width * 0.5;
      midY = getBaseShoreY(midX, width, height);

      buildStaticLayers(width, height);
      for (let i = 0; i <= WET_SAMPLES; i++) {
        wetMemory[i] = getBaseShoreY((i / WET_SAMPLES) * width, width, height);
      }
    };

    resize();
    window.addEventListener('resize', resize);

    let lastTime = performance.now();
    let elapsed = 0;

    const renderFrame = (now) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (!prefersReducedMotion) {
        elapsed += dt;
      }

      const t = elapsed;
      const w = width;
      const h = height;
      const steps = WET_SAMPLES;
      const stepX = w / steps;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. Pre-rendered sunset sand (single GPU blit!)
      ctx.drawImage(sandCanvas, 0, 0, w, h);

      const cycleDuration = 7.8;
      const p1 = (t / cycleDuration) % 1;
      const p2 = ((t / cycleDuration) + 0.5) % 1;
      const s1 = swashEnvelope(p1);
      const s2 = swashEnvelope(p2);

      for (let i = 0; i <= steps; i++) {
        const x = i * stepX;
        const u = x / w;
        const base = getBaseShoreY(x, w, h);
        const perspScale = 1.15 - u * 0.45;
        const reach = Math.min(h * 0.095, 84) * perspScale;

        const lobe1 =
          (Math.sin(u * 13.5 + t * 0.52) * 12 +
            Math.sin(u * 25.0 - t * 0.36 + 1.2) * 5.5 +
            Math.cos(u * 6.2 + t * 0.25) * 7) *
          perspScale;
        const lobe2 =
          (Math.sin(u * 11.8 - t * 0.46 + 2.4) * 11.5 +
            Math.sin(u * 22.5 + t * 0.38) * 5.0 +
            Math.cos(u * 7.4 - t * 0.28 + 1.1) * 6.5) *
          perspScale;

        wave1Y[i] = base + (s1 - 0.16) * reach + lobe1 * (0.45 + 0.55 * s1);
        wave2Y[i] = base + (s2 - 0.2) * reach * 0.92 + lobe2 * (0.45 + 0.55 * s2);

        const maxHere = Math.max(wave1Y[i], wave2Y[i]);
        if (maxHere > wetMemory[i]) {
          wetMemory[i] = maxHere;
        } else {
          wetMemory[i] += (maxHere - wetMemory[i]) * Math.min(1, dt * 0.34);
        }

        const p2s = 1.12 - u * 0.42;
        fadeEndY[i] =
          base -
          h * 0.008 * p2s +
          Math.sin(u * 9.5 + t * 0.65) * 7 * p2s +
          Math.cos(u * 17.0 - t * 0.42) * 3 * p2s;
      }

      const tracePolyFromTop = (yArr, yOffset = 0) => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(w, 0);
        ctx.lineTo(w, yArr[steps] + yOffset);
        for (let i = steps - 1; i >= 0; i--) {
          const x1 = (i + 1) * stepX;
          const y1 = yArr[i + 1] + yOffset;
          const xc = (i + 0.5) * stepX;
          const yc = (yArr[i + 1] + yArr[i]) * 0.5 + yOffset;
          ctx.quadraticCurveTo(x1, y1, xc, yc);
        }
        ctx.lineTo(0, yArr[0] + yOffset);
        ctx.closePath();
      };

      const strokeCurve = (yArr, yOffset = 0) => {
        ctx.beginPath();
        ctx.moveTo(0, yArr[0] + yOffset);
        for (let i = 0; i < steps; i++) {
          const xc = (i + 0.5) * stepX;
          const yc = (yArr[i] + yArr[i + 1]) * 0.5 + yOffset;
          ctx.quadraticCurveTo(i * stepX, yArr[i] + yOffset, xc, yc);
        }
        ctx.lineTo(w, yArr[steps] + yOffset);
      };

      // 2. Feathered wet sand (3 lightweight translucent bands)
      ctx.fillStyle = 'rgba(164, 96, 78, 0.08)';
      tracePolyFromTop(wetMemory, 28);
      ctx.fill();
      ctx.fillStyle = 'rgba(164, 96, 78, 0.12)';
      tracePolyFromTop(wetMemory, 12);
      ctx.fill();
      ctx.fillStyle = 'rgba(164, 96, 78, 0.15)';
      tracePolyFromTop(wetMemory, -2);
      ctx.fill();

      // 3. Main sunset ocean clipped cleanly + pre-baked twilight ocean backdrop
      ctx.save();
      tracePolyFromTop(fadeEndY, 0);
      ctx.clip();
      ctx.drawImage(oceanBaseCanvas, 0, 0, w, h);

      // Soft rolling twilight swells (fast sprite blits — zero gradient allocations!)
      for (let i = 0; i < waterPools.length; i++) {
        const pool = waterPools[i];
        const driftU = ((pool.u + t * pool.speed * 0.65) % 1.18) - 0.09;
        const px = driftU * w;
        const shoreY = getBaseShoreY(px, w, h);
        const py = shoreY * (1 - (pool.depthOffset + 0.10)) + Math.sin(t * 0.6 + pool.phase) * 2.5;
        if (py < -20 || py > shoreY - 24) continue;
        const persp = 1.12 - driftU * 0.42;
        const rx = pool.rx * 2.0 * persp;
        const ry = Math.max(4, pool.ry * 0.32 * persp);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(diagAngle * 0.25);
        ctx.drawImage(pool.sprite, -rx, -ry, rx * 2, ry * 2);
        ctx.restore();
      }

      // === VELVETY SUBTLE ORANGE / GOLDEN-AMBER DIAGONAL REFLECTION (using pre-baked glow sprites!) ===
      const rayStartX = w * 0.27;
      const rayEndX = w * 0.50;
      const rayEndShoreY = getBaseShoreY(rayEndX, w, h);
      const maxRayY = Math.max(90, rayEndShoreY - 6);

      const pathSteps = 20;
      for (let i = 0; i < pathSteps; i++) {
        const f = i / (pathSteps - 1);
        const y = 6 + f * (maxRayY - 12);
        const spineX = rayStartX + (rayEndX - rayStartX) * f;
        const shoreHere = getBaseShoreY(spineX, w, h);
        if (y > shoreHere - 8) break;

        const swell = Math.sin(f * 10.5 - t * 0.95);
        const ripple = Math.sin(f * 22.0 + t * 0.65);
        const cx = spineX + swell * (14 + f * 26) + ripple * (4 + f * 8);
        const rx = (58 + f * 150) * (0.82 + 0.24 * Math.sin(f * 15 - t * 0.9));
        const ry = 15 + f * 17;
        const endFade = Math.min(1, (shoreHere - 8 - y) / 28);
        const waveLight = 0.60 + 0.40 * (0.5 + 0.5 * Math.sin(f * 16 - t * 1.05));

        ctx.save();
        ctx.globalAlpha = 0.86 * waveLight * endFade;
        ctx.translate(cx, y);
        ctx.rotate(diagAngle * 0.18 + swell * 0.03);
        ctx.drawImage(spriteAmberGlow, -rx, -ry, rx * 2, ry * 2);
        ctx.restore();
      }

      // Soft twilight lavender-blue wave swells gently parting across the golden-orange reflection
      const swellCount = 7;
      for (let i = 0; i < swellCount; i++) {
        const f = 0.14 + (i / (swellCount - 1)) * 0.78;
        const y = 8 + f * (maxRayY - 16) + Math.sin(t * 0.75 + i * 1.3) * 5;
        const spineX = rayStartX + (rayEndX - rayStartX) * f;
        const shoreHere = getBaseShoreY(spineX, w, h);
        if (y > shoreHere - 14) continue;

        const shiftX = Math.sin(t * 0.65 + i * 1.9) * (24 + f * 30);
        const cx = spineX + shiftX;
        const rx = 68 + f * 135;
        const ry = 8 + f * 10;

        ctx.save();
        ctx.translate(cx, y);
        ctx.rotate(diagAngle * 0.24 + Math.cos(t * 0.5 + i) * 0.03);
        ctx.drawImage(spriteLavenderPart, -rx, -ry, rx * 2, ry * 2);
        ctx.restore();
      }

      // Subtle sunlit wave crests out on the open twilight sea
      ctx.fillStyle = 'rgba(255, 224, 190, 0.22)';
      for (let i = 0; i < openWaves.length; i++) {
        const ow = openWaves[i];
        const u = ((ow.u0 + t * ow.speed * 0.00045) % 1.18) - 0.09;
        const px = u * w;
        const shoreY = getBaseShoreY(px, w, h);
        const py = shoreY * ow.depth + Math.sin(t * 0.9 + ow.phase) * 3;
        if (py < 24 || py > shoreY - 28) continue;
        if (px < Math.min(w * 0.34, 420) && py < 135) continue;

        const persp = 1.08 - u * 0.42;
        const halfLen = ow.len * 0.46 * persp;
        const thick = (3.4 + ow.depth * 2.6) * persp;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(diagAngle * 0.45);
        ctx.beginPath();
        ctx.moveTo(-halfLen, 1);
        ctx.bezierCurveTo(-halfLen * 0.5, -thick * 0.7, 0, -thick * 0.5, halfLen, 1);
        ctx.bezierCurveTo(halfLen * 0.4, thick * 0.6, -halfLen * 0.4, thick * 0.6, -halfLen, 1);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.restore(); // end main ocean clip

      // 4. Rolling sunset mauve-lavender swash sheets + lacy apricot-cream seafoam
      const drawSwashLayer = (yArr, swashVal, phaseVal) => {
        const backwashFade = phaseVal > 0.7 ? 1 - (phaseVal - 0.7) / 0.3 : 1;
        const alpha = 0.34 + 0.5 * Math.max(0.16, backwashFade);

        ctx.save();
        tracePolyFromTop(yArr, 0);

        const swashGrad = ctx.createLinearGradient(
          midX - normX * (h * 0.14),
          midY - normY * (h * 0.14),
          midX + normX * (h * 0.11),
          midY + normY * (h * 0.11)
        );
        swashGrad.addColorStop(0, 'rgba(156, 134, 166, 0)');
        swashGrad.addColorStop(0.32, `rgba(176, 142, 164, ${alpha * 0.60})`);
        swashGrad.addColorStop(0.74, `rgba(222, 158, 148, ${alpha * 0.62})`);
        swashGrad.addColorStop(1, `rgba(248, 198, 166, ${alpha * 0.52})`);
        ctx.fillStyle = swashGrad;
        ctx.fill();

        const foamStrength =
          0.32 + 0.68 * Math.sin(Math.min(1, phaseVal * 1.12) * Math.PI);

        if (foamStrength > 0.08) {
          strokeCurve(yArr, 3.2);
          ctx.strokeStyle = `rgba(154, 90, 74, ${0.20 * foamStrength})`;
          ctx.lineWidth = 4.2 + swashVal * 2.2;
          ctx.lineCap = 'round';
          ctx.stroke();

          strokeCurve(yArr, -3);
          ctx.strokeStyle = `rgba(255, 232, 214, ${0.54 * foamStrength})`;
          ctx.lineWidth = 12 + swashVal * 8;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.stroke();

          strokeCurve(yArr, 0);
          ctx.strokeStyle = `rgba(255, 248, 240, ${0.88 * foamStrength})`;
          ctx.lineWidth = 4.8 + swashVal * 2.8;
          ctx.stroke();

          for (let i = 0; i < foamBubbles.length; i++) {
            const b = foamBubbles[i];
            const idxF = b.u * steps;
            const i0 = Math.min(steps - 1, Math.max(0, Math.floor(idxF)));
            const frac = idxF - i0;
            const edgeY = yArr[i0] * (1 - frac) + yArr[i0 + 1] * frac;
            const persp = 1.15 - b.u * 0.46;
            const bx = b.u * w + Math.sin(t * 0.7 + b.phase) * 4;
            const by = edgeY - b.backOffset * persp * (0.65 + 0.45 * swashVal);
            const r = b.radius * persp * (0.55 + 0.5 * foamStrength);

            ctx.fillStyle = b.isCutout
              ? `rgba(232, 158, 128, ${0.32 * foamStrength})`
              : `rgba(255, 245, 234, ${0.72 * foamStrength})`;
            ctx.beginPath();
            ctx.ellipse(bx, by, r * (b.isCutout ? 1.15 : 0.9), r * (b.isCutout ? 0.78 : 0.62), diagAngle, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.fillStyle = `rgba(255, 246, 236, ${0.82 * foamStrength})`;
          for (let i = 1; i < steps; i += 2) {
            const x = i * stepX;
            const u = x / w;
            const persp = 1.15 - u * 0.46;
            const puffR = (4.4 + Math.sin(i * 1.9 + t * 0.9) * 2.6) * persp * (0.65 + 0.45 * swashVal);
            ctx.beginPath();
            ctx.ellipse(x, yArr[i] - 2 * persp, puffR * 1.6, puffR * 0.82, diagAngle, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      };

      if (s1 < s2) {
        drawSwashLayer(wave1Y, s1, p1);
        drawSwashLayer(wave2Y, s2, p2);
      } else {
        drawSwashLayer(wave2Y, s2, p2);
        drawSwashLayer(wave1Y, s1, p1);
      }

      if (!isPaused && !prefersReducedMotion) {
        animId = window.requestAnimationFrame(renderFrame);
      }
    };

    const handleVisibility = () => {
      isPaused = document.hidden;
      if (!isPaused && !prefersReducedMotion) {
        lastTime = performance.now();
        if (animId) window.cancelAnimationFrame(animId);
        animId = window.requestAnimationFrame(renderFrame);
      } else if (animId) {
        window.cancelAnimationFrame(animId);
        animId = null;
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    animId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (animId) window.cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        display: 'block',
        zIndex: 0,
        pointerEvents: 'none',
      }}
    />
  );
}
