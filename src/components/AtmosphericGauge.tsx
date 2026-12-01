import type { AirQualityMetrics, AqiStandard } from '../types/aqi';
import {
  classifyAqi,
  getDisplayAqiValue,
  getDominantPollutant,
  getStandardLabel,
  WHO_GUIDELINES,
} from '../utils/aqi';

interface AtmosphericGaugeProps {
  metrics: AirQualityMetrics;
  standard: AqiStandard;
}

export function AtmosphericGauge({ metrics, standard }: AtmosphericGaugeProps) {
  const displayValue = getDisplayAqiValue(metrics, standard);
  const classification = classifyAqi(displayValue, standard);
  const dominant = getDominantPollutant(metrics);

  const maxScale = standard === 'in' ? 400 : standard === 'us' ? 300 : 120;
  const clampedFraction = Math.min(Math.max(displayValue / maxScale, 0.03), 1);

  const size = 236;
  const center = size / 2;
  const radius = 92;
  const circumference = 2 * Math.PI * radius;
  const arcFraction = 0.78;
  const totalArcLength = circumference * arcFraction;
  const filledLength = totalArcLength * clampedFraction;

  // Radial segments representing normalized WHO guideline ratios of 5 primary pollutants
  const radialBars = [
    { label: 'PM2.5', ratio: metrics.pm25 / WHO_GUIDELINES.pm25.limit },
    { label: 'PM10', ratio: metrics.pm10 / WHO_GUIDELINES.pm10.limit },
    { label: 'O₃', ratio: metrics.o3 / WHO_GUIDELINES.o3.limit },
    { label: 'NO₂', ratio: metrics.no2 / WHO_GUIDELINES.no2.limit },
    { label: 'SO₂', ratio: metrics.so2 / WHO_GUIDELINES.so2.limit },
  ];

  return (
    <div className="relative flex flex-col items-center justify-center">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        {/* Calm ambient halo */}
        <div
          aria-hidden="true"
          className="absolute inset-5 rounded-full opacity-25 blur-2xl transition-colors duration-500"
          style={{ backgroundColor: classification.ringColor }}
        />

        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="overflow-visible"
          role="img"
          aria-label={`Air Quality Index ${displayValue}, ${classification.label}`}
        >
          <defs>
            <linearGradient id="aetherisGaugeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={classification.ringColor} stopOpacity="0.95" />
              <stop offset="100%" stopColor={classification.accentHex} stopOpacity="0.85" />
            </linearGradient>
          </defs>

          {/* Subtle inner reference ring */}
          <circle
            cx={center}
            cy={center}
            r={69}
            fill="rgba(255,255,255,0.45)"
            stroke="rgba(15,23,42,0.06)"
            strokeWidth="1"
          />

          {/* Subtle outer pollutant ticks */}
          {radialBars.map((bar, idx) => {
            const angleDeg = -210 + idx * 60;
            const angleRad = (angleDeg * Math.PI) / 180;
            const innerR = 104;
            const outerR = innerR + Math.min(Math.max(bar.ratio, 0.18), 1.4) * 10;
            const x1 = center + innerR * Math.cos(angleRad);
            const y1 = center + innerR * Math.sin(angleRad);
            const x2 = center + outerR * Math.cos(angleRad);
            const y2 = center + outerR * Math.sin(angleRad);
            return (
              <line
                key={bar.label}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={classification.ringColor}
                strokeOpacity={bar.ratio > 1 ? 0.8 : 0.38}
                strokeWidth="3"
                strokeLinecap="round"
              />
            );
          })}

          {/* Track arc */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="rgba(15, 23, 42, 0.08)"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${totalArcLength} ${circumference}`}
            transform={`rotate(129.5 ${center} ${center})`}
          />

          {/* Live AQI arc */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="url(#aetherisGaugeGrad)"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${filledLength} ${circumference}`}
            transform={`rotate(129.5 ${center} ${center})`}
            style={{ transition: 'stroke-dasharray 500ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-[11px] font-medium tracking-wide text-slate-500">
            {getStandardLabel(standard)}
          </span>
          <span className="mt-0.5 font-mono text-5xl font-semibold tracking-tight text-slate-950 tabular-nums">
            {displayValue}
          </span>
          <span
            className={`mt-1.5 text-sm font-semibold ${classification.textClass}`}
          >
            {classification.label}
          </span>
          <span className="mt-1 text-[11px] text-slate-500">
            Primary · {dominant.label}
          </span>
        </div>
      </div>
    </div>
  );
}
