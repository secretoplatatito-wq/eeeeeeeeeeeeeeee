import { useEffect, useRef, useState } from 'react';
import type { FrameTelemetry, PerformanceConfig } from '../engine/types';

interface PerfMemory {
  usedJSHeapSize: number;
  jsHeapSizeLimit: number;
}

const INITIAL_TELEMETRY: FrameTelemetry = {
  fps: 60,
  frameTimeMs: 16.6,
  avgFrameTimeMs: 16.6,
  low1PercentMs: 16.6,
  jitterMs: 0,
  memoryMb: null,
  memoryLimitMb: null,
  historyMs: [],
};

export function useFrameTelemetry(config: PerformanceConfig, enabled: boolean): FrameTelemetry {
  const [telemetry, setTelemetry] = useState<FrameTelemetry>(INITIAL_TELEMETRY);
  const samplesRef = useRef<number[]>([]);
  const lastTimeRef = useRef<number | null>(null);
  const lastPublishRef = useRef<number>(0);

  useEffect(() => {
    if (!enabled) return;

    let rafId = 0;
    const windowSize = Math.max(30, Math.min(180, config.sampleWindow));
    // POTATO lowers React UI update frequency to reduce overhead
    const publishIntervalMs =
      config.profile === 'POTATO'
        ? 450
        : config.profile === 'BALANCED'
          ? 240
          : config.profile === 'QUALITY'
            ? 140
            : 100;

    const tick = (now: number) => {
      if (config.pausePreviewWhenHidden && document.hidden) {
        lastTimeRef.current = now;
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (lastTimeRef.current !== null) {
        const dt = now - lastTimeRef.current;
        if (dt > 0 && dt < 250) {
          samplesRef.current.push(dt);
          if (samplesRef.current.length > windowSize) {
            samplesRef.current.shift();
          }
        }
      }
      lastTimeRef.current = now;

      if (now - lastPublishRef.current >= publishIntervalMs && samplesRef.current.length > 0) {
        lastPublishRef.current = now;
        const arr = samplesRef.current;
        const sum = arr.reduce((a, b) => a + b, 0);
        const avg = sum / arr.length;
        const sorted = [...arr].sort((a, b) => b - a);
        const lowIdx = Math.max(0, Math.floor(sorted.length * 0.01));
        const low1 = sorted[lowIdx] ?? avg;
        const variance = arr.reduce((acc, v) => acc + (v - avg) * (v - avg), 0) / arr.length;
        const jitter = Math.sqrt(variance);
        const last = arr[arr.length - 1];

        const mem = (performance as unknown as { memory?: PerfMemory }).memory;
        const memoryMb = mem ? Math.round((mem.usedJSHeapSize / (1024 * 1024)) * 10) / 10 : null;
        const memoryLimitMb = mem ? Math.round(mem.jsHeapSizeLimit / (1024 * 1024)) : null;

        setTelemetry({
          fps: avg > 0 ? Math.min(240, Math.round(1000 / avg)) : 0,
          frameTimeMs: Math.round(last * 10) / 10,
          avgFrameTimeMs: Math.round(avg * 10) / 10,
          low1PercentMs: Math.round(low1 * 10) / 10,
          jitterMs: Math.round(jitter * 100) / 100,
          memoryMb,
          memoryLimitMb,
          historyMs: [...arr],
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [enabled, config.profile, config.sampleWindow, config.pausePreviewWhenHidden]);

  return telemetry;
}
