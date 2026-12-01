import { useMemo, useState } from 'react';
import type { AqiStandard, HourlyPoint } from '../types/aqi';
import { classifyAqi, getStandardLabel, WHO_GUIDELINES } from '../utils/aqi';

type ChartMetric = 'aqi' | 'pm25' | 'pm10' | 'o3' | 'no2';

interface HourlyTrajectoryChartProps {
  hourly: HourlyPoint[];
  standard: AqiStandard;
  cityName: string;
}

const METRIC_OPTIONS: { id: ChartMetric; label: string; unit: string }[] = [
  { id: 'aqi', label: 'AQI Index', unit: 'index' },
  { id: 'pm25', label: 'PM2.5', unit: 'µg/m³' },
  { id: 'pm10', label: 'PM10', unit: 'µg/m³' },
  { id: 'o3', label: 'Ozone (O₃)', unit: 'µg/m³' },
  { id: 'no2', label: 'NO₂', unit: 'µg/m³' },
];

export function HourlyTrajectoryChart({
  hourly,
  standard,
  cityName,
}: HourlyTrajectoryChartProps) {
  const [metric, setMetric] = useState<ChartMetric>('aqi');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const series = useMemo(() => {
    // Take 48 points centered around current hour (last 18h + next 30h) if available
    const sliced = hourly.slice(6, 54);
    const list = sliced.length > 0 ? sliced : hourly;

    return list.map((point) => {
      let value = 0;
      if (metric === 'aqi') {
        value = standard === 'us' ? point.usAqi : standard === 'in' ? point.inAqi : point.euAqi;
      } else {
        value = point[metric];
      }
      return {
        ...point,
        value: Number(value.toFixed(1)),
      };
    });
  }, [hourly, metric, standard]);

  const nowIndex = useMemo(() => {
    const now = Date.now();
    let bestIdx = Math.floor(series.length / 3);
    let minDiff = Infinity;
    series.forEach((pt, idx) => {
      const diff = Math.abs(new Date(pt.time).getTime() - now);
      if (diff < minDiff) {
        minDiff = diff;
        bestIdx = idx;
      }
    });
    return bestIdx;
  }, [series]);

  if (series.length === 0) {
    return (
      <div className="glass-panel rounded-3xl p-6 text-sm text-slate-500">
        Hourly trajectory data is currently unavailable for {cityName}.
      </div>
    );
  }

  const width = 760;
  const height = 228;
  const padLeft = 44;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const guidelineValue =
    metric === 'pm25'
      ? WHO_GUIDELINES.pm25.limit
      : metric === 'pm10'
        ? WHO_GUIDELINES.pm10.limit
        : metric === 'o3'
          ? WHO_GUIDELINES.o3.limit
          : metric === 'no2'
            ? WHO_GUIDELINES.no2.limit
            : standard === 'us' || standard === 'in'
              ? 50
              : 20;

  const rawMax = Math.max(...series.map((d) => d.value), guidelineValue * 1.25, 10);
  const yMax = Math.ceil(rawMax * 1.15);

  const getX = (index: number) =>
    padLeft + (index / Math.max(series.length - 1, 1)) * plotW;
  const getY = (value: number) =>
    padTop + plotH - (value / yMax) * plotH;

  const linePath = series
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${getY(pt.value).toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${getX(series.length - 1).toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${getX(0).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const activeIdx = hoverIdx !== null ? hoverIdx : nowIndex;
  const activePoint = series[Math.min(Math.max(activeIdx, 0), series.length - 1)];
  const activeTier =
    metric === 'aqi' ? classifyAqi(activePoint.value, standard) : null;

  const formatHourLabel = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
  };

  const formatFullStamp = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleString('en-US', {
      weekday: 'short',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const selectedMetricMeta = METRIC_OPTIONS.find((m) => m.id === metric)!;
  const yTicks = [0, Math.round(yMax / 2), yMax];
  const guideY = getY(guidelineValue);
  const nowX = getX(nowIndex);

  return (
    <section className="glass-panel rounded-3xl p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-900">
            48-Hour Atmospheric Trajectory
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {cityName} · Past 18h observed & next 30h dispersion forecast
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Pollutant trajectory metric"
          className="glass-panel-soft inline-flex flex-wrap items-center gap-1 rounded-xl p-1"
        >
          {METRIC_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={metric === opt.id}
              onClick={() => setMetric(opt.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                metric === opt.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live scrub readout */}
      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-900/6 pb-3 text-xs">
        <div className="flex items-baseline gap-2.5">
          <span className="font-mono text-2xl font-semibold text-slate-950 tabular-nums">
            {metric === 'aqi' ? Math.round(activePoint.value) : activePoint.value.toFixed(1)}
          </span>
          <span className="font-mono text-xs text-slate-500">
            {metric === 'aqi' ? getStandardLabel(standard) : selectedMetricMeta.unit}
          </span>
          {activeTier && (
            <span className={`font-medium ${activeTier.textClass}`}>
              · {activeTier.label}
            </span>
          )}
        </div>

        <div className="font-mono text-xs text-slate-500 tabular-nums">
          {hoverIdx !== null ? 'Selected' : 'Current window'} · {formatFullStamp(activePoint.time)}
        </div>
      </div>

      {/* SVG interactive chart */}
      <div className="mt-3 w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full select-none touch-pan-y cursor-crosshair"
          onMouseLeave={() => setHoverIdx(null)}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = ((e.clientX - rect.left) / rect.width) * width;
            const ratio = Math.min(Math.max((relX - padLeft) / plotW, 0), 1);
            const idx = Math.round(ratio * (series.length - 1));
            setHoverIdx(idx);
          }}
        >
          <defs>
            <linearGradient id="trajectoryAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0D9488" stopOpacity="0.26" />
              <stop offset="100%" stopColor="#0D9488" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Y axis grid lines */}
          {yTicks.map((tick) => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="rgba(15, 23, 42, 0.07)"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-400 font-mono text-[10px]"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Reference WHO / Good threshold hairline */}
          {guideY >= padTop && guideY <= padTop + plotH && (
            <g>
              <line
                x1={padLeft}
                y1={guideY}
                x2={width - padRight}
                y2={guideY}
                stroke="#0F766E"
                strokeOpacity="0.35"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <text
                x={width - padRight}
                y={guideY - 5}
                textAnchor="end"
                className="fill-teal-800/75 font-mono text-[9.5px]"
              >
                {metric === 'aqi' ? 'Good threshold' : `WHO 24h (${guidelineValue})`}
              </text>
            </g>
          )}

          {/* Now marker */}
          <line
            x1={nowX}
            y1={padTop}
            x2={nowX}
            y2={padTop + plotH}
            stroke="rgba(15, 23, 42, 0.22)"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
          <text
            x={nowX + 4}
            y={padTop + 10}
            className="fill-slate-500 font-mono text-[9.5px]"
          >
            Now
          </text>

          {/* Area & Line */}
          <path d={areaPath} fill="url(#trajectoryAreaGrad)" />
          <path
            d={linePath}
            fill="none"
            stroke="#0F766E"
            strokeWidth="2.25"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Interactive hover hairline & dot */}
          <line
            x1={getX(activeIdx)}
            y1={padTop}
            x2={getX(activeIdx)}
            y2={padTop + plotH}
            stroke="#0F766E"
            strokeOpacity="0.4"
            strokeWidth="1"
          />
          <circle
            cx={getX(activeIdx)}
            cy={getY(activePoint.value)}
            r="4.5"
            fill="#FFFFFF"
            stroke="#0F766E"
            strokeWidth="2.5"
          />

          {/* X-axis timestamps */}
          {[0, Math.floor(series.length * 0.25), Math.floor(series.length * 0.5), Math.floor(series.length * 0.75), series.length - 1].map(
            (idx) => {
              const pt = series[idx];
              if (!pt) return null;
              return (
                <text
                  key={idx}
                  x={getX(idx)}
                  y={height - 10}
                  textAnchor={idx === 0 ? 'start' : idx === series.length - 1 ? 'end' : 'middle'}
                  className="fill-slate-500 font-mono text-[10px]"
                >
                  {formatHourLabel(pt.time)}
                </text>
              );
            },
          )}
        </svg>
      </div>
    </section>
  );
}
