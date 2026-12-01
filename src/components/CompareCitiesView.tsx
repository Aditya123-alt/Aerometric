import { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { AqiStandard, CityAqiRecord, CityGeo } from '../types/aqi';
import { classifyAqi, computeIndianNaqi, getDisplayAqiValue, getStandardLabel } from '../utils/aqi';

interface CompareCitiesViewProps {
  compareRecords: CityAqiRecord[];
  allRecords: CityAqiRecord[];
  standard: AqiStandard;
  onAddCity: (city: CityGeo) => void;
  onRemoveCity: (cityId: string) => void;
  onInspectCity: (city: CityGeo) => void;
}

const LINE_COLORS = ['#0F766E', '#2563EB', '#D97706', '#9333EA'];

export function CompareCitiesView({
  compareRecords,
  allRecords,
  standard,
  onAddCity,
  onRemoveCity,
  onInspectCity,
}: CompareCitiesViewProps) {
  const [selectedAddId, setSelectedAddId] = useState('');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const availableToAdd = useMemo(() => {
    const activeIds = new Set(compareRecords.map((r) => r.city.id));
    return allRecords
      .filter((r) => !activeIds.has(r.city.id))
      .sort((a, b) => a.city.name.localeCompare(b.city.name));
  }, [allRecords, compareRecords]);

  // Build aligned 48-hour forecast slice for comparison chart
  const alignedSeries = useMemo(() => {
    return compareRecords.map((rec, idx) => {
      const points = (rec.hourly ?? []).slice(12, 56).map((pt) => ({
        time: pt.time,
        value: standard === 'us' ? pt.usAqi : standard === 'in' ? pt.inAqi : pt.euAqi,
      }));
      return {
        record: rec,
        color: LINE_COLORS[idx % LINE_COLORS.length],
        points,
      };
    });
  }, [compareRecords, standard]);

  const maxPoints = Math.max(...alignedSeries.map((s) => s.points.length), 0);
  const yMax = useMemo(() => {
    let maxVal = 60;
    for (const s of alignedSeries) {
      for (const p of s.points) {
        if (p.value > maxVal) maxVal = p.value;
      }
    }
    return Math.ceil(maxVal * 1.15);
  }, [alignedSeries]);

  const width = 820;
  const height = 240;
  const padLeft = 44;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 32;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const getX = (i: number) =>
    padLeft + (i / Math.max(maxPoints - 1, 1)) * plotW;
  const getY = (val: number) =>
    padTop + plotH - (val / yMax) * plotH;

  const handleQuickAdd = () => {
    if (!selectedAddId) return;
    const match = allRecords.find((r) => r.city.id === selectedAddId);
    if (match) {
      onAddCity(match.city);
      setSelectedAddId('');
    }
  };

  return (
    <section className="space-y-6">
      <div className="glass-panel rounded-3xl p-6 sm:p-8">
        <div className="flex flex-col gap-4 border-b border-slate-900/6 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-950">
              Atmospheric City Comparison
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Compare up to 4 cities side-by-side · Search any city globally or add from tracked regions below
            </p>
          </div>

          {compareRecords.length < 4 && availableToAdd.length > 0 && (
            <div className="flex items-center gap-2">
              <select
                value={selectedAddId}
                onChange={(e) => setSelectedAddId(e.target.value)}
                aria-label="Choose city to add to comparison"
                className="glass-panel-soft rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700/25"
              >
                <option value="">Add tracked city…</option>
                {availableToAdd.map((rec) => (
                  <option key={rec.city.id} value={rec.city.id}>
                    {rec.city.name}, {rec.city.country}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleQuickAdd}
                disabled={!selectedAddId}
                className="inline-flex items-center gap-1 rounded-xl bg-teal-800 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-900 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add</span>
              </button>
            </div>
          )}
        </div>

        {compareRecords.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No cities selected for comparison. Use “Compare” on any city or add one above.
          </div>
        ) : (
          <>
            {/* Active comparison header strip */}
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {compareRecords.map((rec, idx) => {
                const aqi = getDisplayAqiValue(rec.current, standard);
                const tier = classifyAqi(aqi, standard);
                const lineColor = LINE_COLORS[idx % LINE_COLORS.length];

                return (
                  <div
                    key={rec.city.id}
                    className="glass-panel-soft rounded-2xl p-4 flex flex-col justify-between"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onInspectCity(rec.city)}
                        className="text-left cursor-pointer group"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: lineColor }}
                            aria-hidden="true"
                          />
                          <span className="font-display text-sm font-semibold text-slate-950 group-hover:text-teal-800 transition-colors">
                            {rec.city.name}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">{rec.city.country}</div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onRemoveCity(rec.city.id)}
                        aria-label={`Remove ${rec.city.name} from comparison`}
                        className="rounded-lg p-1 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-4 flex items-baseline justify-between">
                      <span className="font-mono text-3xl font-semibold text-slate-950 tabular-nums">
                        {aqi}
                      </span>
                      <span className={`text-xs font-medium ${tier.textClass}`}>{tier.label}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Overlaid forecast curves */}
            {maxPoints > 2 && (
              <div className="mt-7 border-t border-slate-900/6 pt-6">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-medium text-slate-800">
                    Overlaid 44-Hour {getStandardLabel(standard)} Forecast
                  </span>
                  {hoverIdx !== null && alignedSeries[0]?.points[hoverIdx] && (
                    <span className="font-mono tabular-nums">
                      {new Date(alignedSeries[0].points[hoverIdx].time).toLocaleString('en-US', {
                        weekday: 'short',
                        hour: 'numeric',
                        minute: '2-digit',
                        hour12: true,
                      })}
                      {' · '}
                      {alignedSeries
                        .map((s) => `${s.record.city.name}: ${Math.round(s.points[hoverIdx]?.value ?? 0)}`)
                        .join(' · ')}
                    </span>
                  )}
                </div>

                <svg
                  viewBox={`0 0 ${width} ${height}`}
                  className="mt-3 h-auto w-full cursor-crosshair select-none"
                  onMouseLeave={() => setHoverIdx(null)}
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const relX = ((e.clientX - rect.left) / rect.width) * width;
                    const ratio = Math.min(Math.max((relX - padLeft) / plotW, 0), 1);
                    setHoverIdx(Math.round(ratio * (maxPoints - 1)));
                  }}
                >
                  {[0, Math.round(yMax / 2), yMax].map((tick) => (
                    <g key={tick}>
                      <line
                        x1={padLeft}
                        y1={getY(tick)}
                        x2={width - padRight}
                        y2={getY(tick)}
                        stroke="rgba(15, 23, 42, 0.07)"
                      />
                      <text
                        x={padLeft - 8}
                        y={getY(tick) + 3.5}
                        textAnchor="end"
                        className="fill-slate-400 font-mono text-[10px]"
                      >
                        {tick}
                      </text>
                    </g>
                  ))}

                  {alignedSeries.map((s) => {
                    if (s.points.length < 2) return null;
                    const d = s.points
                      .map(
                        (pt, i) =>
                          `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(pt.value).toFixed(1)}`,
                      )
                      .join(' ');
                    return (
                      <path
                        key={s.record.city.id}
                        d={d}
                        fill="none"
                        stroke={s.color}
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    );
                  })}

                  {hoverIdx !== null && (
                    <line
                      x1={getX(hoverIdx)}
                      y1={padTop}
                      x2={getX(hoverIdx)}
                      y2={padTop + plotH}
                      stroke="rgba(15, 23, 42, 0.25)"
                      strokeWidth="1"
                    />
                  )}
                </svg>
              </div>
            )}

            {/* Side-by-side pollutant comparison table */}
            <div className="mt-6 overflow-x-auto border-t border-slate-900/6 pt-5">
              <table className="w-full min-w-[560px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-900/8 text-slate-500">
                    <th className="py-2.5 pr-4 font-medium">Metric</th>
                    {compareRecords.map((rec) => (
                      <th key={rec.city.id} className="py-2.5 px-3 text-right font-semibold text-slate-900">
                        {rec.city.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/6 font-mono tabular-nums text-slate-700">
                  <tr>
                    <td className="py-2.5 pr-4 font-sans text-slate-600">US AQI</td>
                    {compareRecords.map((r) => (
                      <td key={r.city.id} className="py-2.5 px-3 text-right font-semibold text-slate-950">
                        {Math.round(r.current.usAqi)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-sans text-slate-600">IN NAQI</td>
                    {compareRecords.map((r) => (
                      <td key={r.city.id} className="py-2.5 px-3 text-right font-semibold text-slate-950">
                        {Math.round(
                          r.current.inAqi ??
                            computeIndianNaqi({
                              pm25: r.current.pm25,
                              pm10: r.current.pm10,
                              o3: r.current.o3,
                              no2: r.current.no2,
                              so2: r.current.so2,
                              co: r.current.co,
                            }),
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-sans text-slate-600">EU CAQI</td>
                    {compareRecords.map((r) => (
                      <td key={r.city.id} className="py-2.5 px-3 text-right font-semibold text-slate-950">
                        {Math.round(r.current.euAqi)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-sans text-slate-600">PM2.5 (µg/m³)</td>
                    {compareRecords.map((r) => (
                      <td key={r.city.id} className="py-2.5 px-3 text-right">
                        {r.current.pm25.toFixed(1)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-sans text-slate-600">PM10 (µg/m³)</td>
                    {compareRecords.map((r) => (
                      <td key={r.city.id} className="py-2.5 px-3 text-right">
                        {r.current.pm10.toFixed(1)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-sans text-slate-600">Ozone O₃ (µg/m³)</td>
                    {compareRecords.map((r) => (
                      <td key={r.city.id} className="py-2.5 px-3 text-right">
                        {r.current.o3.toFixed(0)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-sans text-slate-600">NO₂ (µg/m³)</td>
                    {compareRecords.map((r) => (
                      <td key={r.city.id} className="py-2.5 px-3 text-right">
                        {r.current.no2.toFixed(1)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-sans text-slate-600">UV Index</td>
                    {compareRecords.map((r) => (
                      <td key={r.city.id} className="py-2.5 px-3 text-right">
                        {r.current.uvIndex.toFixed(1)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
