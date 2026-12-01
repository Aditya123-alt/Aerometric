import { useMemo, useState } from 'react';
import { ArrowUpDown, BookmarkMinus } from 'lucide-react';
import type { AqiStandard, CityAqiRecord, CityGeo, Continent } from '../types/aqi';
import { classifyAqi, getDisplayAqiValue, getStandardLabel } from '../utils/aqi';

interface GlobalCityDirectoryProps {
  records: CityAqiRecord[];
  selectedCityId: string | null;
  pinnedCityIds: Set<string>;
  standard: AqiStandard;
  onSelectCity: (city: CityGeo) => void;
  onUnpinCity: (cityId: string) => void;
}

type ContinentFilter = 'All' | Continent;
type TierFilter = 'all' | 'good' | 'moderate' | 'elevated';
type SortMode = 'cleanest' | 'highest' | 'name';

const CONTINENTS: ContinentFilter[] = ['All', 'Asia', 'Europe', 'Americas', 'Africa', 'Oceania'];

export function GlobalCityDirectory({
  records,
  selectedCityId,
  pinnedCityIds,
  standard,
  onSelectCity,
  onUnpinCity,
}: GlobalCityDirectoryProps) {
  const [continent, setContinent] = useState<ContinentFilter>('All');
  const [tierFilter, setTierFilter] = useState<TierFilter>('all');
  const [sortBy, setSortBy] = useState<SortMode>('cleanest');
  const [localFilter, setLocalFilter] = useState('');

  const filtered = useMemo(() => {
    const query = localFilter.trim().toLowerCase();

    const list = records.filter((rec) => {
      if (continent !== 'All' && rec.city.continent !== continent) return false;

      if (query) {
        const hay = `${rec.city.name} ${rec.city.country} ${rec.city.admin1 ?? ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }

      const val = getDisplayAqiValue(rec.current, standard);
      const tier = classifyAqi(val, standard);
      if (tierFilter === 'good' && tier.key !== 'good') return false;
      if (tierFilter === 'moderate' && tier.key !== 'moderate') return false;
      if (tierFilter === 'elevated' && (tier.key === 'good' || tier.key === 'moderate')) return false;

      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'name') return a.city.name.localeCompare(b.city.name);
      const aVal = getDisplayAqiValue(a.current, standard);
      const bVal = getDisplayAqiValue(b.current, standard);
      return sortBy === 'cleanest' ? aVal - bVal : bVal - aVal;
    });

    return list;
  }, [records, continent, tierFilter, sortBy, localFilter, standard]);

  return (
    <section className="glass-panel rounded-3xl p-6 sm:p-8">
      <div className="flex flex-col gap-4 border-b border-slate-900/6 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-950">
            Global City Air Quality Index
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Live atmospheric readings across tracked world capitals and your saved cities · Click any row to inspect
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={localFilter}
            onChange={(e) => setLocalFilter(e.target.value)}
            placeholder="Filter tracked list…"
            aria-label="Filter tracked cities"
            className="glass-panel-soft rounded-xl px-3.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-700/25"
          />

          <button
            type="button"
            onClick={() =>
              setSortBy((prev) =>
                prev === 'cleanest' ? 'highest' : prev === 'highest' ? 'name' : 'cleanest',
              )
            }
            className="glass-panel-soft inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Sort: {sortBy === 'cleanest' ? 'Cleanest Air' : sortBy === 'highest' ? 'Highest AQI' : 'A–Z'}
            </span>
          </button>
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 glass-panel-soft rounded-xl p-1">
          {CONTINENTS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setContinent(item)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                continent === item
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item === 'All' ? 'All Regions' : item}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 glass-panel-soft rounded-xl p-1 self-start">
          {(
            [
              { id: 'all', label: 'All Levels' },
              { id: 'good', label: 'Good' },
              { id: 'moderate', label: 'Moderate' },
              { id: 'elevated', label: 'Elevated' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTierFilter(t.id)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tierFilter === t.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Clean aligned table */}
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-900/8 text-[11px] font-medium text-slate-500">
              <th className="py-3 pr-4">City & Country</th>
              <th className="py-3 px-3">Region</th>
              <th className="py-3 px-3 text-right">{getStandardLabel(standard)}</th>
              <th className="py-3 px-3">Condition</th>
              <th className="py-3 px-3 text-right">PM2.5</th>
              <th className="py-3 px-3 text-right">PM10</th>
              <th className="py-3 px-3 text-right">O₃</th>
              <th className="py-3 pl-3 text-right">NO₂</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-900/6 text-sm">
            {filtered.map((rec) => {
              const aqi = getDisplayAqiValue(rec.current, standard);
              const tier = classifyAqi(aqi, standard);
              const isSelected = rec.city.id === selectedCityId;
              const isPinned = pinnedCityIds.has(rec.city.id);

              return (
                <tr
                  key={rec.city.id}
                  onClick={() => onSelectCity(rec.city)}
                  className={`transition-colors duration-100 cursor-pointer ${
                    isSelected ? 'bg-teal-900/7' : 'hover:bg-white/55'
                  }`}
                >
                  <td className="py-3.5 pr-4">
                    <div className="flex items-center gap-2">
                      <div>
                        <div className="font-medium text-slate-950">{rec.city.name}</div>
                        <div className="text-xs text-slate-500">{rec.city.country}</div>
                      </div>
                      {isPinned && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onUnpinCity(rec.city.id);
                          }}
                          title="Remove from saved cities"
                          aria-label={`Remove ${rec.city.name} from saved cities`}
                          className="ml-1 rounded-lg p-1 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                        >
                          <BookmarkMinus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-3 text-xs text-slate-600">
                    {rec.city.continent ?? 'Global'}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono font-semibold text-slate-950 tabular-nums">
                    {aqi}
                  </td>
                  <td className="py-3.5 px-3">
                    <span className={`text-xs font-medium ${tier.textClass}`}>{tier.label}</span>
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                    {rec.current.pm25.toFixed(1)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                    {rec.current.pm10.toFixed(1)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                    {rec.current.o3.toFixed(0)}
                  </td>
                  <td className="py-3.5 pl-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                    {rec.current.no2.toFixed(1)}
                  </td>
                </tr>
              );
            })}

            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="py-10 text-center text-xs text-slate-500">
                  No cities match the active region or air quality filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
