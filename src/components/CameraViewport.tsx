import { useEffect, useRef, useState } from 'react';
import { getBindingKey, normalizeKeyName } from '../engine/inputLogic';
import type { CameraConfig, InputConfig, PerformanceConfig, VisualConfig } from '../engine/types';

interface CameraViewportProps {
  camera: CameraConfig;
  input: InputConfig;
  visuals: VisualConfig;
  performance: PerformanceConfig;
  onCameraChange: (patch: Partial<CameraConfig>) => void;
  onReset: () => void;
  compact?: boolean;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface BoxLandmark {
  cx: number;
  cy: number;
  cz: number;
  sx: number;
  sy: number;
  sz: number;
  stroke: string;
  fill: string;
}

const SCENE_BOXES: BoxLandmark[] = [
  // Architectural reference blocks for testing FOV, perspective, zoom, and freecam motion
  { cx: 0, cy: 1.5, cz: -14, sx: 2.6, sy: 3.0, sz: 2.6, stroke: 'rgba(167, 139, 250, 0.72)', fill: 'rgba(109, 40, 217, 0.16)' },
  { cx: -6.5, cy: 2.2, cz: -18, sx: 2.2, sy: 4.4, sz: 2.2, stroke: 'rgba(196, 181, 253, 0.45)', fill: 'rgba(76, 29, 149, 0.12)' },
  { cx: 6.5, cy: 1.9, cz: -17, sx: 2.4, sy: 3.8, sz: 2.4, stroke: 'rgba(196, 181, 253, 0.45)', fill: 'rgba(76, 29, 149, 0.12)' },
  { cx: -11, cy: 3.0, cz: -28, sx: 3.0, sy: 6.0, sz: 3.0, stroke: 'rgba(139, 92, 246, 0.35)', fill: 'rgba(59, 7, 100, 0.12)' },
  { cx: 11, cy: 2.6, cz: -29, sx: 3.2, sy: 5.2, sz: 3.2, stroke: 'rgba(139, 92, 246, 0.35)', fill: 'rgba(59, 7, 100, 0.12)' },
  { cx: 0, cy: 0.75, cz: -8, sx: 1.4, sy: 1.5, sz: 1.4, stroke: 'rgba(233, 213, 255, 0.6)', fill: 'rgba(124, 58, 237, 0.18)' },
  { cx: -4, cy: 0.6, cz: -10, sx: 1.0, sy: 1.2, sz: 1.0, stroke: 'rgba(167, 139, 250, 0.45)', fill: 'rgba(91, 33, 182, 0.14)' },
  { cx: 4, cy: 0.9, cz: -11, sx: 1.1, sy: 1.8, sz: 1.1, stroke: 'rgba(167, 139, 250, 0.45)', fill: 'rgba(91, 33, 182, 0.14)' },
  // Distant arch pillars
  { cx: -4.5, cy: 3.5, cz: -36, sx: 1.8, sy: 7.0, sz: 1.8, stroke: 'rgba(196, 181, 253, 0.25)', fill: 'rgba(46, 16, 101, 0.10)' },
  { cx: 4.5, cy: 3.5, cz: -36, sx: 1.8, sy: 7.0, sz: 1.8, stroke: 'rgba(196, 181, 253, 0.25)', fill: 'rgba(46, 16, 101, 0.10)' },
];

const BOX_EDGES: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 0],
  [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

export function CameraViewport({
  camera,
  input,
  visuals,
  performance,
  onCameraChange,
  onReset,
  compact = false,
}: CameraViewportProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraRef = useRef(camera);
  const inputRef = useRef(input);
  const visualsRef = useRef(visuals);
  const perfRef = useRef(performance);
  const onChangeRef = useRef(onCameraChange);
  const onResetRef = useRef(onReset);

  cameraRef.current = camera;
  inputRef.current = input;
  visualsRef.current = visuals;
  perfRef.current = performance;
  onChangeRef.current = onCameraChange;
  onResetRef.current = onReset;

  const simRef = useRef({
    yaw: 0,
    pitch: -0.05,
    targetYaw: 0,
    targetPitch: -0.05,
    posX: 0,
    posY: 2.2,
    posZ: 0,
    currentFov: camera.baseFov / Math.max(1, camera.zoomLevel),
    dragging: false,
    lastX: 0,
    lastY: 0,
    keys: new Set<string>(),
  });

  const [isDragging, setIsDragging] = useState(false);
  const [readout, setReadout] = useState({ fov: camera.fov, yaw: 0, pitch: -3, posZ: 0 });
  const readoutTickRef = useRef(0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = normalizeKeyName(e.key);
      simRef.current.keys.add(key);

      const freecamKey = normalizeKeyName(getBindingKey(inputRef.current.bindings, 'freecamToggle'));
      const resetKey = normalizeKeyName(getBindingKey(inputRef.current.bindings, 'cameraReset'));
      const scopeKey = normalizeKeyName(getBindingKey(inputRef.current.bindings, 'scopeToggle'));

      if (key === freecamKey) {
        onChangeRef.current({ freecamEnabled: !cameraRef.current.freecamEnabled });
      } else if (key === resetKey) {
        simRef.current.targetYaw = 0;
        simRef.current.targetPitch = -0.05;
        simRef.current.posX = 0;
        simRef.current.posY = 2.2;
        simRef.current.posZ = 0;
        onResetRef.current();
      } else if (key === scopeKey) {
        onChangeRef.current({ scopeEnabled: !cameraRef.current.scopeEnabled });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = normalizeKeyName(e.key);
      simRef.current.keys.delete(key);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = globalThis.performance.now();

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const dprCap = perfRef.current.profile === 'POTATO' ? 1 : Math.min(2, window.devicePixelRatio || 1);
      const nextW = Math.max(1, Math.round(rect.width * dprCap));
      const nextH = Math.max(1, Math.round(rect.height * dprCap));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
    };

    const project = (
      p: Vec3,
      camPos: Vec3,
      cosY: number,
      sinY: number,
      cosP: number,
      sinP: number,
      focal: number,
      halfW: number,
      halfH: number
    ): { x: number; y: number; z: number } | null => {
      const dx = p.x - camPos.x;
      const dy = p.y - camPos.y;
      const dz = p.z - camPos.z;

      // Rotate yaw around Y
      const rx = dx * cosY - dz * sinY;
      const rz1 = dx * sinY + dz * cosY;

      // Rotate pitch around X
      const ry = dy * cosP - rz1 * sinP;
      const rz = dy * sinP + rz1 * cosP;

      // Camera looks down -Z
      const depth = -rz;
      if (depth <= 0.4) return null;

      return {
        x: halfW + (rx / depth) * focal,
        y: halfH - (ry / depth) * focal,
        z: depth,
      };
    };

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const cam = cameraRef.current;
      const inp = inputRef.current;
      const sim = simRef.current;

      if (perfRef.current.pausePreviewWhenHidden && document.hidden) {
        rafId = requestAnimationFrame(render);
        return;
      }

      resizeCanvas();

      // Freecam movement using user's actual remapped bindings
      if (cam.freecamEnabled) {
        const fwdKey = normalizeKeyName(getBindingKey(inp.bindings, 'forward'));
        const backKey = normalizeKeyName(getBindingKey(inp.bindings, 'backward'));
        const leftKey = normalizeKeyName(getBindingKey(inp.bindings, 'left'));
        const rightKey = normalizeKeyName(getBindingKey(inp.bindings, 'right'));
        const sprintKey = normalizeKeyName(getBindingKey(inp.bindings, 'sprint'));

        const speed = 7.5 * cam.freecamSpeed * (sim.keys.has(sprintKey) ? 1.85 : 1) * dt;
        let moveZ = 0;
        let moveX = 0;
        if (sim.keys.has(fwdKey)) moveZ += 1;
        if (sim.keys.has(backKey)) moveZ -= 1;
        if (sim.keys.has(leftKey)) moveX -= 1;
        if (sim.keys.has(rightKey)) moveX += 1;

        if (moveX !== 0 || moveZ !== 0) {
          const forwardX = -Math.sin(sim.yaw);
          const forwardZ = -Math.cos(sim.yaw);
          const sideX = Math.cos(sim.yaw);
          const sideZ = -Math.sin(sim.yaw);
          sim.posX = Math.max(-18, Math.min(18, sim.posX + (forwardX * moveZ + sideX * moveX) * speed));
          sim.posZ = Math.max(-24, Math.min(14, sim.posZ + (forwardZ * moveZ + sideZ * moveX) * speed));
        }
      }

      // Frame-delta-aware exponential smoothing (real motion damping, never fake FPS)
      const alpha =
        cam.smoothing <= 0
          ? 1
          : 1 - Math.pow(Math.min(0.95, cam.smoothing), perfRef.current.cameraDeltaSmoothing ? dt * 60 : 1);

      sim.yaw += (sim.targetYaw - sim.yaw) * alpha;
      sim.pitch += (sim.targetPitch - sim.pitch) * alpha;

      const targetFov = Math.max(cam.minFov, Math.min(cam.maxFov, cam.baseFov / Math.max(1, cam.zoomLevel)));
      sim.currentFov += (targetFov - sim.currentFov) * alpha;

      const w = canvas.width;
      const h = canvas.height;
      const halfW = w / 2;
      const halfH = h / 2;
      const fovRad = (sim.currentFov * Math.PI) / 180;
      const focal = halfH / Math.tan(fovRad / 2);

      const camPos: Vec3 = {
        x: sim.posX + cam.offsetX,
        y: Math.max(0.6, sim.posY + cam.offsetY),
        z: sim.posZ + cam.offsetZ,
      };

      const cosY = Math.cos(-sim.yaw);
      const sinY = Math.sin(-sim.yaw);
      const cosP = Math.cos(-sim.pitch);
      const sinP = Math.sin(-sim.pitch);

      // Background obsidian + deep purple atmospheric gradient
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#07050c');
      bg.addColorStop(0.52, '#120b22');
      bg.addColorStop(1, '#090710');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle horizon glow
      const horizonY = halfH + Math.tan(sim.pitch) * focal;
      const hGlow = ctx.createRadialGradient(halfW, horizonY, 0, halfW, horizonY, w * 0.52);
      hGlow.addColorStop(0, 'rgba(124, 58, 237, 0.2)');
      hGlow.addColorStop(1, 'rgba(124, 58, 237, 0)');
      ctx.fillStyle = hGlow;
      ctx.fillRect(0, 0, w, h);

      // Perspective ground grid
      ctx.lineWidth = Math.max(1, w / 900);
      for (let gx = -24; gx <= 24; gx += 3) {
        const p1 = project({ x: gx, y: 0, z: 4 }, camPos, cosY, sinY, cosP, sinP, focal, halfW, halfH);
        const p2 = project({ x: gx, y: 0, z: -48 }, camPos, cosY, sinY, cosP, sinP, focal, halfW, halfH);
        if (p1 && p2) {
          ctx.strokeStyle = gx === 0 ? 'rgba(167, 139, 250, 0.32)' : 'rgba(167, 139, 250, 0.12)';
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
      }
      for (let gz = 0; gz >= -48; gz -= 3) {
        const p1 = project({ x: -24, y: 0, z: gz }, camPos, cosY, sinY, cosP, sinP, focal, halfW, halfH);
        const p2 = project({ x: 24, y: 0, z: gz }, camPos, cosY, sinY, cosP, sinP, focal, halfW, halfH);
        if (p1 && p2) {
          const fade = Math.max(0.04, 1 - Math.abs(gz) / 56);
          ctx.strokeStyle = `rgba(167, 139, 250, ${(0.18 * fade).toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
      }

      // Draw architectural landmarks sorted back-to-front
      const sorted = [...SCENE_BOXES].sort((a, b) => {
        const da = Math.hypot(a.cx - camPos.x, a.cz - camPos.z);
        const db = Math.hypot(b.cx - camPos.x, b.cz - camPos.z);
        return db - da;
      });

      for (const box of sorted) {
        const hx = box.sx / 2;
        const hy = box.sy / 2;
        const hz = box.sz / 2;
        const verts: Vec3[] = [
          { x: box.cx - hx, y: box.cy - hy, z: box.cz - hz },
          { x: box.cx + hx, y: box.cy - hy, z: box.cz - hz },
          { x: box.cx + hx, y: box.cy + hy, z: box.cz - hz },
          { x: box.cx - hx, y: box.cy + hy, z: box.cz - hz },
          { x: box.cx - hx, y: box.cy - hy, z: box.cz + hz },
          { x: box.cx + hx, y: box.cy - hy, z: box.cz + hz },
          { x: box.cx + hx, y: box.cy + hy, z: box.cz + hz },
          { x: box.cx - hx, y: box.cy + hy, z: box.cz + hz },
        ];

        const proj = verts.map((v) => project(v, camPos, cosY, sinY, cosP, sinP, focal, halfW, halfH));
        if (proj.some((p) => !p)) continue;

        const pts = proj as Array<{ x: number; y: number; z: number }>;

        // Subtle front face fill
        ctx.fillStyle = box.fill;
        ctx.beginPath();
        ctx.moveTo(pts[4].x, pts[4].y);
        ctx.lineTo(pts[5].x, pts[5].y);
        ctx.lineTo(pts[6].x, pts[6].y);
        ctx.lineTo(pts[7].x, pts[7].y);
        ctx.closePath();
        ctx.fill();

        // Crisp edges
        ctx.strokeStyle = box.stroke;
        ctx.lineWidth = Math.max(1, w / 820);
        ctx.beginPath();
        for (const [a, b] of BOX_EDGES) {
          ctx.moveTo(pts[a].x, pts[a].y);
          ctx.lineTo(pts[b].x, pts[b].y);
        }
        ctx.stroke();
      }

      if (now - readoutTickRef.current > 120) {
        readoutTickRef.current = now;
        setReadout({
          fov: Math.round(sim.currentFov * 10) / 10,
          yaw: Math.round((sim.yaw * 180) / Math.PI),
          pitch: Math.round((sim.pitch * 180) / Math.PI),
          posZ: Math.round(camPos.z * 10) / 10,
        });
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    simRef.current.dragging = true;
    simRef.current.lastX = e.clientX;
    simRef.current.lastY = e.clientY;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!simRef.current.dragging) return;
    const dx = e.clientX - simRef.current.lastX;
    const dy = e.clientY - simRef.current.lastY;
    simRef.current.lastX = e.clientX;
    simRef.current.lastY = e.clientY;
    const sens = (e.pointerType === 'touch' ? camera.touchSensitivity : camera.mouseSensitivity) * 0.0045;
    const dir = camera.invertY ? 1 : -1;
    simRef.current.targetYaw -= dx * sens;
    simRef.current.targetPitch = Math.max(-0.9, Math.min(0.9, simRef.current.targetPitch + dy * sens * dir));
  };

  const handlePointerUp = () => {
    simRef.current.dragging = false;
    setIsDragging(false);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const zoomKey = normalizeKeyName(getBindingKey(input.bindings, 'zoomModifier'));
    if (camera.scopeEnabled || simRef.current.keys.has(zoomKey) || e.shiftKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? input.wheelZoomStep : -input.wheelZoomStep;
      const nextZoom = Math.max(1, Math.min(6, Math.round((camera.zoomLevel + delta) * 20) / 20));
      onCameraChange({ zoomLevel: nextZoom });
    }
  };

  const zoomModKey = getBindingKey(input.bindings, 'zoomModifier') || 'J';
  const freecamKey = getBindingKey(input.bindings, 'freecamToggle') || 'P';
  const resetKey = getBindingKey(input.bindings, 'cameraReset') || 'R';

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border border-[rgba(196,181,253,0.14)] bg-[#07050c] ${
        compact ? 'h-64' : 'h-[360px] lg:h-[420px]'
      }`}
    >
      <canvas
        ref={canvasRef}
        data-testid="camera-preview-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onWheel={handleWheel}
        className={`h-full w-full block touch-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      />

      {/* Visual-only Scope Overlay (zero aim assist / targeting) */}
      {camera.scopeEnabled && (
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
          style={{
            background: `radial-gradient(circle at center, transparent 27%, rgba(5,4,10,${(
              visuals.scopeVignette * 0.94
            ).toFixed(2)}) 54%)`,
          }}
          aria-hidden="true"
        >
          <div
            className="relative rounded-full"
            style={{
              width: compact ? 168 : 244,
              height: compact ? 168 : 244,
              border: `${visuals.scopeRingThickness}px solid rgba(167, 139, 250, ${visuals.scopeReticleOpacity})`,
              boxShadow: 'inset 0 0 24px rgba(8, 7, 13, 0.55)',
            }}
          >
            <div
              className="absolute left-0 right-0 top-1/2 -translate-y-1/2"
              style={{ height: 1, backgroundColor: `rgba(196, 181, 253, ${visuals.scopeReticleOpacity * 0.55})` }}
            />
            <div
              className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2"
              style={{ width: 1, backgroundColor: `rgba(196, 181, 253, ${visuals.scopeReticleOpacity * 0.55})` }}
            />
            {visuals.scopeShowMagnification && (
              <div className="absolute -bottom-7 left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-xs tabular-nums text-violet-200">
                {camera.zoomLevel.toFixed(1)}x · {readout.fov.toFixed(0)}° FOV
              </div>
            )}
          </div>
        </div>
      )}

      {/* Custom Crosshair Overlay */}
      {visuals.crosshairStyle !== 'off' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <div style={{ opacity: visuals.crosshairOpacity }} className="relative flex items-center justify-center">
            {visuals.crosshairStyle === 'dot' && (
              <span
                className="rounded-full"
                style={{
                  width: Math.max(3, visuals.crosshairSize * 0.45),
                  height: Math.max(3, visuals.crosshairSize * 0.45),
                  backgroundColor: visuals.crosshairColor,
                }}
              />
            )}
            {visuals.crosshairStyle === 'circle' && (
              <span
                className="rounded-full"
                style={{
                  width: visuals.crosshairSize * 2,
                  height: visuals.crosshairSize * 2,
                  border: `${visuals.crosshairThickness}px solid ${visuals.crosshairColor}`,
                }}
              />
            )}
            {visuals.crosshairStyle === 'cross' && (
              <>
                <span
                  style={{
                    position: 'absolute',
                    width: visuals.crosshairSize,
                    height: visuals.crosshairThickness,
                    right: visuals.crosshairGap,
                    backgroundColor: visuals.crosshairColor,
                  }}
                />
                <span
                  style={{
                    position: 'absolute',
                    width: visuals.crosshairSize,
                    height: visuals.crosshairThickness,
                    left: visuals.crosshairGap,
                    backgroundColor: visuals.crosshairColor,
                  }}
                />
                <span
                  style={{
                    position: 'absolute',
                    height: visuals.crosshairSize,
                    width: visuals.crosshairThickness,
                    bottom: visuals.crosshairGap,
                    backgroundColor: visuals.crosshairColor,
                  }}
                />
                <span
                  style={{
                    position: 'absolute',
                    height: visuals.crosshairSize,
                    width: visuals.crosshairThickness,
                    top: visuals.crosshairGap,
                    backgroundColor: visuals.crosshairColor,
                  }}
                />
              </>
            )}
            {visuals.crosshairStyle === 'brackets' && (
              <div
                className="relative"
                style={{ width: visuals.crosshairSize * 2.2, height: visuals.crosshairSize * 2.2 }}
              >
                <span
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    width: 6,
                    height: visuals.crosshairSize * 2.2,
                    borderLeft: `${visuals.crosshairThickness}px solid ${visuals.crosshairColor}`,
                    borderTop: `${visuals.crosshairThickness}px solid ${visuals.crosshairColor}`,
                    borderBottom: `${visuals.crosshairThickness}px solid ${visuals.crosshairColor}`,
                  }}
                />
                <span
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: 0,
                    width: 6,
                    height: visuals.crosshairSize * 2.2,
                    borderRight: `${visuals.crosshairThickness}px solid ${visuals.crosshairColor}`,
                    borderTop: `${visuals.crosshairThickness}px solid ${visuals.crosshairColor}`,
                    borderBottom: `${visuals.crosshairThickness}px solid ${visuals.crosshairColor}`,
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Minimal Personal HUD Readout */}
      {camera.showHud && visuals.hudVisible && (
        <div
          style={{ opacity: visuals.hudOpacity }}
          className="pointer-events-none absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-[#ded8ee]"
        >
          <div className="rounded-md bg-[#08070d]/75 px-2.5 py-1 backdrop-blur-sm border border-[rgba(196,181,253,0.14)]">
            FOV {readout.fov.toFixed(1)}° · Zoom {camera.zoomLevel.toFixed(1)}× · Smooth {camera.smoothing.toFixed(2)}
          </div>
          <div className="rounded-md bg-[#08070d]/75 px-2.5 py-1 backdrop-blur-sm border border-[rgba(196,181,253,0.14)]">
            {camera.freecamEnabled ? 'Freecam On' : 'Orbit Preview'} · Yaw {readout.yaw}° · Pitch {readout.pitch}°
          </div>
        </div>
      )}

      {/* Bottom Interactive Hint */}
      {input.showKeyPrompts && (
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#b4abc9]">
          <span className="rounded-md bg-[#08070d]/70 px-2.5 py-1 backdrop-blur-sm">
            Drag to look · {zoomModKey}+Wheel zoom · {freecamKey} freecam · {resetKey} reset
          </span>
          {camera.scopeEnabled && (
            <span className="rounded-md bg-[#08070d]/70 px-2.5 py-1 text-violet-200 backdrop-blur-sm">
              Visual-only scope (no targeting)
            </span>
          )}
        </div>
      )}
    </div>
  );
}
