import type { FrameTelemetry } from '../engine/types';

interface FrameTimeGraphProps {
  telemetry: FrameTelemetry;
  targetFpsHint: number;
  height?: number;
}

export function FrameTimeGraph({ telemetry, targetFpsHint, height = 180 }: FrameTimeGraphProps) {
  const width = 640;
  const padTop = 18;
  const padBottom = 24;
  const padLeft = 40;
  const padRight = 12;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const history = telemetry.historyMs.length > 1 ? telemetry.historyMs : [16.6, 16.6];
  const maxVal = Math.max(33.3, ...history) * 1.08;

  const targetMs = 1000 / Math.max(30, targetFpsHint);
  const yForMs = (ms: number) => padTop + chartH - (Math.min(ms, maxVal) / maxVal) * chartH;

  const points = history
    .map((ms, i) => {
      const x = padLeft + (i / Math.max(1, history.length - 1)) * chartW;
      const y = yForMs(ms);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const areaPoints = `${padLeft},${padTop + chartH} ${points} ${padLeft + chartW},${padTop + chartH}`;

  const refLines = [
    { ms: 8.33, label: '8.3ms (120Hz)', color: 'rgba(167, 139, 250, 0.25)' },
    { ms: 16.67, label: '16.7ms (60Hz)', color: 'rgba(52, 211, 153, 0.35)' },
    { ms: 33.33, label: '33.3ms (30Hz)', color: 'rgba(251, 191, 36, 0.28)' },
  ];

  return (
    <div className="w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block select-none"
        role="img"
        aria-label={`Live frame-time graph showing average ${telemetry.avgFrameTimeMs} milliseconds per frame`}
      >
        <defs>
          <linearGradient id="cxFrameFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(124, 58, 237, 0.42)" />
            <stop offset="100%" stopColor="rgba(124, 58, 237, 0.02)" />
          </linearGradient>
        </defs>

        {refLines.map((line) => {
          if (line.ms > maxVal) return null;
          const y = yForMs(line.ms);
          return (
            <g key={line.label}>
              <line
                x1={padLeft}
                y1={y}
                x2={padLeft + chartW}
                y2={y}
                stroke={line.color}
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <text
                x={padLeft - 6}
                y={y + 3}
                textAnchor="end"
                fill="#9f96b8"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {line.ms.toFixed(0)}
              </text>
            </g>
          );
        })}

        {/* Target hint line */}
        {targetMs <= maxVal && Math.abs(targetMs - 16.67) > 1 && Math.abs(targetMs - 8.33) > 1 && (
          <line
            x1={padLeft}
            y1={yForMs(targetMs)}
            x2={padLeft + chartW}
            y2={yForMs(targetMs)}
            stroke="rgba(196, 181, 253, 0.45)"
            strokeWidth="1"
          />
        )}

        <polygon points={areaPoints} fill="url(#cxFrameFill)" />
        <polyline
          points={points}
          fill="none"
          stroke="#a78bfa"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        <text
          x={padLeft}
          y={height - 6}
          fill="#7f7698"
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
        >
          Oldest sample ({history.length} frames)
        </text>
        <text
          x={padLeft + chartW}
          y={height - 6}
          textAnchor="end"
          fill="#7f7698"
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
        >
          Live ({telemetry.frameTimeMs.toFixed(1)} ms)
        </text>
      </svg>
    </div>
  );
}
