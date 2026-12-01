import { useMemo, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  DoorClosed,
  DoorOpen,
  Fan,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Wind,
} from 'lucide-react';
import type { AirQualityMetrics } from '../types/aqi';
import { getEnvironmentMood, WHO_GUIDELINES } from '../utils/aqi';

export interface PrecautionItem {
  id: string;
  action: string;
  reason: string;
  driver: string;
  priority: 'high' | 'moderate' | 'low';
  icon: 'mask' | 'window-closed' | 'window-open' | 'purifier' | 'exercise' | 'corridor' | 'uv' | 'safe';
}

export function buildHealthPrecautions(metrics: AirQualityMetrics): PrecautionItem[] {
  const items: PrecautionItem[] = [];
  const usAqi = Math.round(metrics.usAqi);

  // 1. Mask guidance driven by PM2.5 / US AQI / Dust
  if (usAqi > 100 || metrics.pm25 > 35.4 || metrics.dust > 80) {
    items.push({
      id: 'wear-n95',
      action: 'Wear N95 / FFP2 mask outdoors',
      reason: 'Fine particles can enter deep airways during outdoor exposure.',
      driver: `PM2.5 ${metrics.pm25.toFixed(1)} µg/m³ · US AQI ${usAqi}`,
      priority: 'high',
      icon: 'mask',
    });
  } else if (usAqi >= 50 || metrics.pm25 > WHO_GUIDELINES.pm25.limit) {
    items.push({
      id: 'mask-sensitive',
      action: 'Consider mask for sensitive groups',
      reason: 'Moderate particulate load may irritate asthma or sensitive lungs.',
      driver: `PM2.5 ${metrics.pm25.toFixed(1)} µg/m³ · WHO limit ${WHO_GUIDELINES.pm25.limit}`,
      priority: 'moderate',
      icon: 'mask',
    });
  }

  // 2. Window & indoor ventilation guidance
  if (usAqi > 100 || metrics.pm25 > 25 || metrics.dust > 50 || metrics.pm10 > 60) {
    items.push({
      id: 'close-windows',
      action: 'Keep windows closed',
      reason: 'Prevent outdoor particulates and dust from settling indoors.',
      driver: `PM10 ${metrics.pm10.toFixed(1)} µg/m³ · Dust ${metrics.dust.toFixed(0)} µg/m³`,
      priority: 'high',
      icon: 'window-closed',
    });
  } else if (usAqi >= 50) {
    items.push({
      id: 'selective-vent',
      action: 'Ventilate briefly off-peak',
      reason: 'Limit open windows during heavy traffic or afternoon haze.',
      driver: `US AQI ${usAqi}`,
      priority: 'moderate',
      icon: 'window-closed',
    });
  } else {
    items.push({
      id: 'open-windows',
      action: 'Open windows for fresh air',
      reason: 'Ambient outdoor air is cleaner than typical indoor stagnation.',
      driver: `US AQI ${usAqi} · Clean canopy range`,
      priority: 'low',
      icon: 'window-open',
    });
  }

  // 3. HEPA filtration when particulates exceed WHO 24h guidelines
  if (
    metrics.pm25 > WHO_GUIDELINES.pm25.limit ||
    metrics.pm10 > WHO_GUIDELINES.pm10.limit ||
    usAqi > 75
  ) {
    items.push({
      id: 'hepa-purifier',
      action: 'Run HEPA air purifier indoors',
      reason: 'Active filtration reduces indoor PM2.5 concentration steadily.',
      driver: `PM2.5 ${metrics.pm25.toFixed(1)} µg/m³`,
      priority: usAqi > 100 ? 'high' : 'moderate',
      icon: 'purifier',
    });
  }

  // 4. Ground-level Ozone (O3) timing guidance
  if (metrics.o3 > WHO_GUIDELINES.o3.limit) {
    items.push({
      id: 'ozone-timing',
      action: 'Avoid midday outdoor exertion',
      reason: 'Ground-level ozone peaks under afternoon sun and irritates airways.',
      driver: `O₃ ${metrics.o3.toFixed(0)} µg/m³ · WHO limit ${WHO_GUIDELINES.o3.limit}`,
      priority: metrics.o3 > 140 ? 'high' : 'moderate',
      icon: 'exercise',
    });
  }

  // 5. Nitrogen Dioxide (NO2) roadway guidance
  if (metrics.no2 > WHO_GUIDELINES.no2.limit) {
    items.push({
      id: 'avoid-traffic',
      action: 'Avoid busy roadway corridors',
      reason: 'Traffic-related NO₂ concentrates along dense streets and intersections.',
      driver: `NO₂ ${metrics.no2.toFixed(1)} µg/m³ · WHO limit ${WHO_GUIDELINES.no2.limit}`,
      priority: metrics.no2 > 50 ? 'high' : 'moderate',
      icon: 'corridor',
    });
  }

  // 6. UV Index caution
  if (metrics.uvIndex >= 6) {
    items.push({
      id: 'uv-shield',
      action: 'Use SPF 30+ and UV eyewear',
      reason: 'Elevated UV radiation compounds respiratory fatigue outdoors.',
      driver: `UV Index ${metrics.uvIndex.toFixed(1)}`,
      priority: 'moderate',
      icon: 'uv',
    });
  }

  // 7. Clean outdoor exercise affirmation when below 50 and no elevated gases
  if (usAqi < 50 && metrics.o3 <= WHO_GUIDELINES.o3.limit && metrics.no2 <= WHO_GUIDELINES.no2.limit) {
    items.push({
      id: 'outdoor-safe',
      action: 'Safe for outdoor exercise',
      reason: 'All tracked particulates and gases remain within comfortable limits.',
      driver: `PM2.5 ${metrics.pm25.toFixed(1)} · O₃ ${metrics.o3.toFixed(0)} µg/m³`,
      priority: 'low',
      icon: 'safe',
    });
  }

  return items.slice(0, 4);
}

function PrecautionIcon({ icon, priority }: { icon: PrecautionItem['icon']; priority: PrecautionItem['priority'] }) {
  const colorClass =
    priority === 'high'
      ? 'text-rose-800 bg-rose-700/12'
      : priority === 'moderate'
        ? 'text-amber-800 bg-amber-600/14'
        : 'text-emerald-800 bg-emerald-700/12';

  const IconComp =
    icon === 'mask'
      ? ShieldAlert
      : icon === 'window-closed'
        ? DoorClosed
        : icon === 'window-open'
          ? DoorOpen
          : icon === 'purifier'
            ? Fan
            : icon === 'exercise'
              ? Activity
              : icon === 'corridor'
                ? Wind
                : icon === 'uv'
                  ? Sun
                  : ShieldCheck;

  return (
    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${colorClass}`}>
      <IconComp className="h-3.5 w-3.5" aria-hidden="true" />
    </span>
  );
}

interface HealthPrecautionsModuleProps {
  cityName: string;
  metrics: AirQualityMetrics;
  onAskAboutPrecaution: (question: string) => void;
}

export function HealthPrecautionsModule({
  cityName,
  metrics,
  onAskAboutPrecaution,
}: HealthPrecautionsModuleProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  const precautions = useMemo(() => buildHealthPrecautions(metrics), [metrics]);
  const mood = getEnvironmentMood(metrics.usAqi);

  const headerAccent =
    mood === 'greenery'
      ? 'text-emerald-900'
      : mood === 'semi-danger'
        ? 'text-amber-950'
        : 'text-rose-950';

  return (
    <section
      aria-label="Recommended Health Precautions"
      className="border-b border-slate-900/8 bg-white/38 px-5 py-3.5"
    >
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 text-left cursor-pointer"
      >
        <div className="min-w-0">
          <div className={`text-xs font-semibold ${headerAccent}`}>
            Health Precautions · {cityName}
          </div>
          <div className="text-[11px] text-slate-500">
            Based on live AQI {Math.round(metrics.usAqi)} and pollutant mix
          </div>
        </div>

        <span className="rounded-lg p-1 text-slate-500 hover:text-slate-900">
          {isExpanded ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
      </button>

      {isExpanded && (
        <div className="mt-3 space-y-2">
          {precautions.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                onAskAboutPrecaution(
                  `In ${cityName}, why is "${item.action}" recommended given ${item.driver}?`,
                )
              }
              title="Click to ask the advisor for details"
              className="glass-panel-soft flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/80 cursor-pointer"
            >
              <PrecautionIcon icon={item.icon} priority={item.priority} />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-slate-900">{item.action}</div>
                <div className="mt-0.5 text-[11px] leading-snug text-slate-600">
                  {item.reason}
                </div>
                <div className="mt-1 font-mono text-[10px] text-slate-500 tabular-nums">
                  {item.driver}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
