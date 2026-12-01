import { useState } from 'react';
import {
  Bookmark,
  Check,
  FilePlus2,
  GitCompareArrows,
  MessageSquare,
  Wind,
} from 'lucide-react';
import type { AqiStandard, CityAqiRecord } from '../types/aqi';
import {
  classifyAqi,
  formatCityLocalTime,
  formatCoordinates,
  getDisplayAqiValue,
  getEnvironmentMood,
  WHO_GUIDELINES,
} from '../utils/aqi';
import { AnimatedGirl2D } from './AnimatedGirl2D';
import { AtmosphericGauge } from './AtmosphericGauge';
import { EnvironmentAtmosphere } from './EnvironmentAtmosphere';

interface CitySpotlightProps {
  record: CityAqiRecord | null;
  standard: AqiStandard;
  isLoading: boolean;
  isPinned: boolean;
  isInCompare: boolean;
  isLoggingSnapshot: boolean;
  onTogglePin: () => void;
  onToggleCompare: () => void;
  onOpenAdvisor: () => void;
  onLogSnapshot: (notes?: string) => Promise<void>;
}

export function CitySpotlight({
  record,
  standard,
  isLoading,
  isPinned,
  isInCompare,
  isLoggingSnapshot,
  onTogglePin,
  onToggleCompare,
  onOpenAdvisor,
  onLogSnapshot,
}: CitySpotlightProps) {
  const [showNoteComposer, setShowNoteComposer] = useState(false);
  const [noteText, setNoteText] = useState('');

  if (isLoading && !record) {
    return (
      <section className="glass-panel rounded-3xl p-7 animate-pulse">
        <div className="h-7 w-48 rounded-lg bg-slate-200/70" />
        <div className="mt-2 h-4 w-72 rounded-lg bg-slate-200/60" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[260px_1fr]">
          <div className="mx-auto h-56 w-56 rounded-full bg-slate-200/60" />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-24 rounded-2xl bg-slate-200/50" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (!record) {
    return (
      <section className="glass-panel rounded-3xl p-8 text-center text-sm text-slate-600">
        Select or search any city above to inspect its real-time atmospheric profile.
      </section>
    );
  }

  const { city, current } = record;
  const displayAqi = getDisplayAqiValue(current, standard);
  const tier = classifyAqi(displayAqi, standard);
  const mood = getEnvironmentMood(current.usAqi);
  const localTime = formatCityLocalTime(city.timezone);

  const pollutants = [
    {
      key: 'pm25',
      label: WHO_GUIDELINES.pm25.label,
      fullName: WHO_GUIDELINES.pm25.fullName,
      value: current.pm25,
      limit: WHO_GUIDELINES.pm25.limit,
      unit: WHO_GUIDELINES.pm25.unit,
    },
    {
      key: 'pm10',
      label: WHO_GUIDELINES.pm10.label,
      fullName: WHO_GUIDELINES.pm10.fullName,
      value: current.pm10,
      limit: WHO_GUIDELINES.pm10.limit,
      unit: WHO_GUIDELINES.pm10.unit,
    },
    {
      key: 'o3',
      label: WHO_GUIDELINES.o3.label,
      fullName: WHO_GUIDELINES.o3.fullName,
      value: current.o3,
      limit: WHO_GUIDELINES.o3.limit,
      unit: WHO_GUIDELINES.o3.unit,
    },
    {
      key: 'no2',
      label: WHO_GUIDELINES.no2.label,
      fullName: WHO_GUIDELINES.no2.fullName,
      value: current.no2,
      limit: WHO_GUIDELINES.no2.limit,
      unit: WHO_GUIDELINES.no2.unit,
    },
    {
      key: 'so2',
      label: WHO_GUIDELINES.so2.label,
      fullName: WHO_GUIDELINES.so2.fullName,
      value: current.so2,
      limit: WHO_GUIDELINES.so2.limit,
      unit: WHO_GUIDELINES.so2.unit,
    },
    {
      key: 'co',
      label: WHO_GUIDELINES.co.label,
      fullName: WHO_GUIDELINES.co.fullName,
      value: current.co,
      limit: WHO_GUIDELINES.co.limit,
      unit: WHO_GUIDELINES.co.unit,
    },
  ];

  const moodCardRing =
    mood === 'greenery'
      ? 'border-emerald-700/15'
      : mood === 'semi-danger'
        ? 'border-amber-700/25'
        : 'border-rose-700/30';

  const handleConfirmLog = async (e: React.FormEvent) => {
    e.preventDefault();
    await onLogSnapshot(noteText.trim() || undefined);
    setNoteText('');
    setShowNoteComposer(false);
  };

  return (
    <section className={`glass-panel rounded-3xl p-6 sm:p-8 ${moodCardRing}`}>
      {/* Header row: City identity + actions */}
      <div className="flex flex-col gap-4 border-b border-slate-900/6 pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-950 text-balance">
            {city.name}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
            <span>{[city.admin1, city.country].filter(Boolean).join(', ')}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{localTime} local</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {formatCoordinates(city.latitude, city.longitude)}
            </span>
            {city.elevation !== undefined && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{Math.round(city.elevation)} m elev</span>
              </>
            )}
            {current.sourceLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-teal-800 font-medium">
                  {current.stationName
                    ? `${current.sourceLabel} (${current.stationName})`
                    : current.sourceLabel}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenAdvisor}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-800 px-3.5 py-2 text-xs font-medium text-white transition-colors duration-150 hover:bg-teal-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ask Advisor</span>
          </button>

          <button
            type="button"
            onClick={() => setShowNoteComposer((prev) => !prev)}
            className="glass-panel-soft inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-700 hover:text-slate-950 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Log Reading</span>
          </button>

          <button
            type="button"
            onClick={onTogglePin}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              isPinned
                ? 'bg-teal-900/10 text-teal-900'
                : 'glass-panel-soft text-slate-700 hover:text-slate-950'
            }`}
          >
            {isPinned ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isPinned ? 'Saved' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleCompare}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              isInCompare
                ? 'bg-slate-900 text-white'
                : 'glass-panel-soft text-slate-700 hover:text-slate-950'
            }`}
          >
            <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isInCompare ? 'Comparing' : 'Compare'}</span>
          </button>
        </div>
      </div>

      {/* Inline Reading Log Composer */}
      {showNoteComposer && (
        <form
          onSubmit={handleConfirmLog}
          className="mt-4 glass-panel-soft flex flex-col gap-2.5 rounded-2xl p-3.5 sm:flex-row sm:items-center"
        >
          <input
            type="text"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            maxLength={240}
            placeholder={`Optional note for ${city.name} (e.g. "Morning run" or "Clear sky")…`}
            aria-label="Reading snapshot note"
            className="flex-1 bg-transparent text-xs text-slate-900 placeholder:text-slate-500 focus:outline-none"
          />
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowNoteComposer(false)}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoggingSnapshot}
              className="rounded-xl bg-teal-800 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-teal-900 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isLoggingSnapshot ? 'Saving…' : 'Save Snapshot'}
            </button>
          </div>
        </form>
      )}

      {/* Dynamic Environment Scenery Banner (<50 Greenery, 50-100 Semi-Danger, >100 Danger) */}
      <div className="mt-5">
        <EnvironmentAtmosphere
          mood={mood}
          usAqi={current.usAqi}
          cityName={city.name}
        />
      </div>

      {/* Main split: Live AQI Gauge + 2D Animated Character beside it */}
      <div className="mt-6 flex flex-col items-center justify-center gap-6 sm:flex-row sm:items-center sm:justify-start sm:gap-10">
        <div className="flex flex-col items-center">
          <AtmosphericGauge metrics={current} standard={standard} />
          <div className="mt-2.5 flex items-center gap-3 text-xs text-slate-500 font-mono tabular-nums">
            <span>UV {current.uvIndex.toFixed(1)}</span>
            <span aria-hidden="true">·</span>
            <span>Dust {current.dust.toFixed(0)} µg/m³</span>
            <span aria-hidden="true">·</span>
            <span>AOD {current.aod.toFixed(2)}</span>
          </div>
        </div>

        <AnimatedGirl2D
          cityName={city.name}
          liveUsAqi={current.usAqi}
        />
      </div>

      {/* 6-Pollutant Hairline Grid */}
      <div className="mt-6 grid grid-cols-1 divide-y divide-slate-900/6 sm:grid-cols-2 lg:grid-cols-3 sm:divide-y-0 sm:gap-px sm:rounded-2xl sm:overflow-hidden sm:bg-slate-900/6">
          {pollutants.map((item) => {
            const pct = Math.min(Math.round((item.value / item.limit) * 100), 200);
            const barWidth = Math.min(pct, 100);
            const overGuideline = item.value > item.limit;

            return (
              <div
                key={item.key}
                className="bg-white/62 px-4 py-3.5 transition-colors duration-150 hover:bg-white/80"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800">{item.label}</span>
                  <span className="text-[11px] text-slate-500 truncate">{item.fullName}</span>
                </div>

                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-1">
                    <span className="font-mono text-xl font-semibold text-slate-950 tabular-nums">
                      {item.value >= 100 ? Math.round(item.value) : item.value.toFixed(1)}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">{item.unit}</span>
                  </div>

                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      overGuideline ? 'text-amber-800 font-medium' : 'text-slate-500'
                    }`}
                  >
                    {pct}% WHO 24h
                  </span>
                </div>

                <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-slate-900/8">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(barWidth, 4)}%`,
                      backgroundColor: overGuideline ? tier.ringColor : '#0F766E',
                    }}
                  />
                </div>
              </div>
            );
          })}
      </div>

      {/* Calm Respiratory & Atmospheric Guidance Strip */}
      <div className="mt-7 grid gap-6 border-t border-slate-900/6 pt-6 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <Wind className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            <span>Outdoor Activity</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{tier.outdoorAdvice}</p>
        </div>
        <div>
          <div className="text-xs font-semibold text-slate-800">Indoor Ventilation</div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{tier.ventilationAdvice}</p>
        </div>
        <div>
          <div className="text-xs font-semibold text-slate-800">Sensitive Groups</div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{tier.sensitiveAdvice}</p>
        </div>
      </div>
    </section>
  );
}
