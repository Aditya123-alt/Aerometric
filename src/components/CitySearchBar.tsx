import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Clock,
  LogIn,
  LogOut,
  MessageSquare,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { searchGlobalCities } from '../services/airQualityApi';
import type { AqiStandard, CityGeo } from '../types/aqi';
import { formatCoordinates } from '../utils/aqi';

const RECENT_SEARCHES_KEY = 'aetheris_recent_searches_v1';
const MAX_RECENT_SEARCHES = 6;

function loadRecentSearches(): CityGeo[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_RECENT_SEARCHES) : [];
  } catch {
    return [];
  }
}

interface CitySearchBarProps {
  standard: AqiStandard;
  onStandardChange: (standard: AqiStandard) => void;
  onSelectCity: (city: CityGeo) => void;
  onRefreshAll: () => void;
  onOpenAdvisor: () => void;
  isRefreshing: boolean;
  trackedCount: number;
  lastUpdatedLabel: string;
  userEmail: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function CitySearchBar({
  standard,
  onStandardChange,
  onSelectCity,
  onRefreshAll,
  onOpenAdvisor,
  isRefreshing,
  trackedCount,
  lastUpdatedLabel,
  userEmail,
  onSignIn,
  onSignOut,
}: CitySearchBarProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CityGeo[]>([]);
  const [recentSearches, setRecentSearches] = useState<CityGeo[]>(loadRecentSearches);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(recentSearches));
    } catch {
      // Ignore storage quota issues
    }
  }, [recentSearches]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearchError(null);
      setIsSearching(false);
      setHighlightedIdx(-1);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);
      try {
        const cities = await searchGlobalCities(trimmed, controller.signal);
        setResults(cities);
        setIsOpen(true);
        setHighlightedIdx(cities.length > 0 ? 0 : -1);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setSearchError('Unable to reach global city directory.');
          setResults([]);
        }
      } finally {
        setIsSearching(false);
      }
    }, 240);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const showingRecent = query.trim().length < 2;
  const activeList = showingRecent ? recentSearches : results;

  const handleChoose = (city: CityGeo) => {
    setRecentSearches((prev) => [
      city,
      ...prev.filter((item) => item.id !== city.id),
    ].slice(0, MAX_RECENT_SEARCHES));

    onSelectCity(city);
    setQuery('');
    setResults([]);
    setIsOpen(false);
    setHighlightedIdx(-1);
  };

  const handleRemoveRecent = (cityId: string) => {
    setRecentSearches((prev) => prev.filter((item) => item.id !== cityId));
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || activeList.length === 0) {
      if (event.key === 'Escape') setIsOpen(false);
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % activeList.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIdx((prev) => (prev <= 0 ? activeList.length - 1 : prev - 1));
    } else if (event.key === 'Enter' && highlightedIdx >= 0 && activeList[highlightedIdx]) {
      event.preventDefault();
      handleChoose(activeList[highlightedIdx]);
    } else if (event.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div ref={containerRef} className="relative flex-1 max-w-2xl">
        <div className="glass-panel flex items-center gap-3 rounded-2xl px-4 py-2.5 transition-shadow duration-150 focus-within:ring-2 focus-within:ring-teal-700/25">
          <Search className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onFocus={() => setIsOpen(true)}
            onClick={() => setIsOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search any city, town, state, or country — Tokyo, California, Zermatt, India…"
            aria-label="Search any city, town, state, or country"
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setResults([]);
                setIsOpen(true);
              }}
              aria-label="Clear search"
              className="rounded-lg p-1 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {isOpen && (
          <div
            role="listbox"
            className="glass-panel absolute left-0 right-0 top-[calc(100%+8px)] z-40 max-h-80 overflow-y-auto rounded-2xl py-1.5 shadow-xl"
          >
            {showingRecent ? (
              <>
                <div className="flex items-center justify-between px-4 py-2 border-b border-slate-900/6">
                  <span className="text-[11px] font-medium text-slate-500">
                    Recent Searches
                  </span>
                  {recentSearches.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setRecentSearches([])}
                      className="text-[11px] font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
                    >
                      Clear all
                    </button>
                  )}
                </div>

                {recentSearches.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-slate-500">
                    No recent searches yet. Type any city, town, state, or country name.
                  </div>
                ) : (
                  recentSearches.map((city, idx) => {
                    const isActive = idx === highlightedIdx;
                    const locationParts = [
                      city.placeType,
                      city.admin1,
                      city.country !== city.name ? city.country : undefined,
                    ].filter(Boolean);
                    return (
                      <div
                        key={city.id}
                        role="option"
                        aria-selected={isActive}
                        onMouseEnter={() => setHighlightedIdx(idx)}
                        className={`flex items-center justify-between gap-2 px-4 py-2.5 transition-colors duration-100 ${
                          isActive ? 'bg-teal-900/6' : 'hover:bg-slate-900/4'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleChoose(city)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                        >
                          <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-slate-900">
                              {city.name}
                            </div>
                            <div className="truncate text-xs text-slate-500">
                              {locationParts.join(' · ')}
                            </div>
                          </div>
                        </button>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="hidden sm:inline font-mono text-xs tabular-nums text-slate-500">
                            {formatCoordinates(city.latitude, city.longitude)}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveRecent(city.id);
                            }}
                            aria-label={`Remove ${city.name} from recent searches`}
                            className="rounded-lg p-1 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </>
            ) : (
              <>
                {isSearching && (
                  <div className="px-4 py-3 text-xs text-slate-500">
                    Searching cities, towns, states, and countries…
                  </div>
                )}

                {!isSearching && searchError && (
                  <div className="px-4 py-3 text-xs text-rose-700">{searchError}</div>
                )}

                {!isSearching && !searchError && results.length === 0 && (
                  <div className="px-4 py-3 text-xs text-slate-500">
                    No matching locations found for “{query}”. Try another city, town, state, or country.
                  </div>
                )}

                {!isSearching &&
                  results.map((city, idx) => {
                    const isActive = idx === highlightedIdx;
                    const metaParts = [
                      city.placeType,
                      [city.admin1, city.country !== city.name ? city.country : undefined]
                        .filter(Boolean)
                        .join(', '),
                      city.elevation !== undefined ? `${Math.round(city.elevation)} m elev` : undefined,
                    ].filter(Boolean);
                    return (
                      <button
                        key={`${city.id}-${idx}`}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onMouseEnter={() => setHighlightedIdx(idx)}
                        onClick={() => handleChoose(city)}
                        className={`flex w-full items-center justify-between gap-4 px-4 py-2.5 text-left transition-colors duration-100 cursor-pointer ${
                          isActive ? 'bg-teal-900/6' : 'hover:bg-slate-900/4'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-slate-900">
                            {city.name}
                          </div>
                          <div className="truncate text-xs text-slate-500">
                            {metaParts.join(' · ')}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 text-xs font-mono tabular-nums text-slate-500">
                          <span>{formatCoordinates(city.latitude, city.longitude)}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                        </div>
                      </button>
                    );
                  })}
              </>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="text-xs text-slate-600 whitespace-nowrap">
          <span className="font-mono tabular-nums font-medium text-slate-800">{trackedCount}</span>{' '}
          cities active
          <span className="mx-2 text-slate-400" aria-hidden="true">·</span>
          <span>Updated {lastUpdatedLabel}</span>
        </div>

        <div
          role="group"
          aria-label="Air Quality Scale"
          className="glass-panel-soft inline-flex items-center gap-1 rounded-xl p-1"
        >
          <button
            type="button"
            onClick={() => onStandardChange('us')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              standard === 'us'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            US EPA
          </button>
          <button
            type="button"
            onClick={() => onStandardChange('in')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              standard === 'in'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            IN NAQI
          </button>
          <button
            type="button"
            onClick={() => onStandardChange('eu')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              standard === 'eu'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            EU CAQI
          </button>
        </div>

        <button
          type="button"
          onClick={onRefreshAll}
          disabled={isRefreshing}
          aria-label="Refresh live global readings"
          className="glass-panel-soft inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-700 hover:text-slate-950 transition-colors duration-150 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>

        <button
          type="button"
          onClick={onOpenAdvisor}
          className="glass-panel-soft inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-teal-900 hover:bg-white/80 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <MessageSquare className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
          <span>Ask Advisor</span>
        </button>

        {userEmail ? (
          <button
            type="button"
            onClick={onSignOut}
            title={`Signed in as ${userEmail} — Click to sign out`}
            className="glass-panel-soft inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-700 hover:text-slate-950 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="max-w-[140px] truncate">{userEmail}</span>
            <LogOut className="h-3.5 w-3.5 text-slate-500 shrink-0" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="glass-panel-soft inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-white/80 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogIn className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            <span>Sign in</span>
          </button>
        )}
      </div>
    </div>
  );
}
