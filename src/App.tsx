import { useCallback, useEffect, useMemo, useState } from 'react';
import { AirAdvisorPanel } from './components/AirAdvisorPanel';
import { CitySearchBar } from './components/CitySearchBar';
import { CitySpotlight } from './components/CitySpotlight';
import { CompareCitiesView } from './components/CompareCitiesView';
import { GlobalCityDirectory } from './components/GlobalCityDirectory';
import { HourlyTrajectoryChart } from './components/HourlyTrajectoryChart';
import { SavedReadingsSection } from './components/SavedReadingsSection';
import { TopBar, type AppSection } from './components/TopBar';
import { WelcomeGreeting } from './components/WelcomeGreeting';
import { WorldAtlasGlobe } from './components/WorldAtlasGlobe';
import { useAuth } from './context/AuthContext';
import { GLOBAL_BASELINE_CITIES } from './data/worldCities';
import {
  fetchBatchCityAqi,
  fetchCityDetailedAqi,
  reverseLocateCoordinates,
} from './services/airQualityApi';
import {
  createUserSnapshot,
  deleteUserSnapshot,
  fetchUserSavedCities,
  fetchUserSnapshots,
  removeUserCity,
  type SavedSnapshotRecord,
  saveUserCity,
} from './services/userStorageApi';
import type { AqiStandard, CityAqiRecord, CityGeo } from './types/aqi';
import { classifyAqi, getDisplayAqiValue, getEnvironmentMood } from './utils/aqi';

const STORAGE_PINNED_KEY = 'aetheris_pinned_cities_v1';

function loadLocalPinnedCities(): CityGeo[] {
  try {
    const raw = localStorage.getItem(STORAGE_PINNED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const { user, authError, signInWithGoogle, signOutUser, getFreshToken, clearAuthError } =
    useAuth();

  const [activeSection, setActiveSection] = useState<AppSection>('overview');
  const [standard, setStandard] = useState<AqiStandard>('us');

  const [pinnedCities, setPinnedCities] = useState<CityGeo[]>(loadLocalPinnedCities);
  const [snapshots, setSnapshots] = useState<SavedSnapshotRecord[]>([]);
  const [isLoadingSnapshots, setIsLoadingSnapshots] = useState(false);
  const [isLoggingSnapshot, setIsLoggingSnapshot] = useState(false);

  const [recordsMap, setRecordsMap] = useState<Record<string, CityAqiRecord>>({});
  const [selectedCityId, setSelectedCityId] = useState<string>(GLOBAL_BASELINE_CITIES[0].id);
  const [compareIds, setCompareIds] = useState<string[]>([
    GLOBAL_BASELINE_CITIES[0].id,
    GLOBAL_BASELINE_CITIES[2].id,
    GLOBAL_BASELINE_CITIES[4].id,
  ]);

  const [isAdvisorOpen, setIsAdvisorOpen] = useState(false);
  const [showGreeting, setShowGreeting] = useState(true);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const trackedCities = useMemo(() => {
    const map = new Map<string, CityGeo>();
    for (const c of GLOBAL_BASELINE_CITIES) map.set(c.id, c);
    for (const c of pinnedCities) map.set(c.id, c);
    return Array.from(map.values());
  }, [pinnedCities]);

  const pinnedIdSet = useMemo(() => new Set(pinnedCities.map((c) => c.id)), [pinnedCities]);

  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(STORAGE_PINNED_KEY, JSON.stringify(pinnedCities));
      } catch {
        // Ignore storage quota issues gracefully
      }
    }
  }, [pinnedCities, user]);

  const refreshGlobalFeed = useCallback(async (cities: CityGeo[]) => {
    setIsRefreshing(true);
    setStatusNotice(null);
    try {
      const batch = await fetchBatchCityAqi(cities);
      setRecordsMap((prev) => {
        const next = { ...prev };
        for (const item of batch) {
          const existingHourly = prev[item.city.id]?.hourly;
          next[item.city.id] = {
            ...item,
            hourly: existingHourly,
          };
        }
        return next;
      });
      setLastUpdated(new Date());
    } catch (err) {
      setStatusNotice((err as Error).message || 'Unable to refresh live atmospheric readings.');
    } finally {
      setIsInitialLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    refreshGlobalFeed(trackedCities);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load persisted cities & reading snapshots when signed in
  useEffect(() => {
    if (!user) {
      setSnapshots([]);
      return;
    }

    let cancelled = false;
    const syncAccountData = async () => {
      setIsLoadingSnapshots(true);
      try {
        const token = await getFreshToken();
        if (!token || cancelled) return;

        const [remoteCities, remoteSnapshots] = await Promise.all([
          fetchUserSavedCities(token),
          fetchUserSnapshots(token),
        ]);

        if (cancelled) return;
        setSnapshots(remoteSnapshots);

        if (remoteCities.length > 0) {
          setPinnedCities(remoteCities);
          refreshGlobalFeed([...GLOBAL_BASELINE_CITIES, ...remoteCities]);
        }
      } catch (err) {
        if (!cancelled) {
          setStatusNotice((err as Error).message || 'Unable to load your saved account data.');
        }
      } finally {
        if (!cancelled) setIsLoadingSnapshots(false);
      }
    };

    syncAccountData();
    return () => {
      cancelled = true;
    };
  }, [user, getFreshToken, refreshGlobalFeed]);

  const loadDetailedCity = useCallback(async (city: CityGeo) => {
    setIsDetailLoading(true);
    setStatusNotice(null);
    try {
      const detailed = await fetchCityDetailedAqi(city);
      setRecordsMap((prev) => ({
        ...prev,
        [city.id]: detailed,
      }));
    } catch (err) {
      setStatusNotice((err as Error).message || `Could not load hourly data for ${city.name}.`);
    } finally {
      setIsDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    const currentRecord = recordsMap[selectedCityId];
    if (currentRecord && !currentRecord.hourly) {
      loadDetailedCity(currentRecord.city);
    } else if (!currentRecord && !isInitialLoading) {
      const found = trackedCities.find((c) => c.id === selectedCityId);
      if (found) loadDetailedCity(found);
    }
  }, [selectedCityId, recordsMap, isInitialLoading, trackedCities, loadDetailedCity]);

  const handleSelectCity = useCallback(
    (city: CityGeo) => {
      setSelectedCityId(city.id);

      const isBaseline = GLOBAL_BASELINE_CITIES.some((c) => c.id === city.id);
      if (!isBaseline && !pinnedIdSet.has(city.id)) {
        setPinnedCities((prev) => [city, ...prev]);
        if (user) {
          getFreshToken().then((token) => {
            if (token) saveUserCity(token, city).catch(() => {});
          });
        }
      }

      if (!recordsMap[city.id]?.hourly) {
        loadDetailedCity(city);
      }

      if (activeSection === 'directory' || activeSection === 'compare') {
        setActiveSection('overview');
      }
    },
    [recordsMap, loadDetailedCity, activeSection, pinnedIdSet, user, getFreshToken],
  );

  const handleTogglePin = useCallback(
    async (city: CityGeo) => {
      const exists = pinnedIdSet.has(city.id);
      setPinnedCities((prev) =>
        exists ? prev.filter((c) => c.id !== city.id) : [city, ...prev],
      );

      if (user) {
        try {
          const token = await getFreshToken();
          if (!token) return;
          if (exists) {
            await removeUserCity(token, city.id);
          } else {
            await saveUserCity(token, city);
          }
        } catch (err) {
          setStatusNotice((err as Error).message || 'Unable to sync saved city.');
        }
      }
    },
    [pinnedIdSet, user, getFreshToken],
  );

  const handleLogSnapshot = useCallback(
    async (notes?: string) => {
      const record = recordsMap[selectedCityId];
      if (!record) return;

      if (!user) {
        setStatusNotice('Sign in with Google to save atmospheric reading logs to your account.');
        await signInWithGoogle();
        return;
      }

      setIsLoggingSnapshot(true);
      setStatusNotice(null);
      try {
        const token = await getFreshToken();
        if (!token) {
          throw new Error('Please sign in again to save this reading.');
        }
        const created = await createUserSnapshot(token, {
          cityId: record.city.id,
          cityName: record.city.name,
          country: record.city.country,
          usAqi: Math.round(record.current.usAqi),
          euAqi: Math.round(record.current.euAqi),
          pm25: Number(record.current.pm25.toFixed(1)),
          pm10: Number(record.current.pm10.toFixed(1)),
          o3: Number(record.current.o3.toFixed(1)),
          no2: Number(record.current.no2.toFixed(1)),
          notes,
        });
        setSnapshots((prev) => [created, ...prev]);
        setStatusNotice(`Saved reading snapshot for ${record.city.name}.`);
      } catch (err) {
        setStatusNotice((err as Error).message || 'Unable to save reading snapshot.');
      } finally {
        setIsLoggingSnapshot(false);
      }
    },
    [recordsMap, selectedCityId, user, signInWithGoogle, getFreshToken],
  );

  const handleDeleteSnapshot = useCallback(
    async (snapshotId: number) => {
      if (!user) return;
      try {
        const token = await getFreshToken();
        if (!token) return;
        await deleteUserSnapshot(token, snapshotId);
        setSnapshots((prev) => prev.filter((item) => item.id !== snapshotId));
      } catch (err) {
        setStatusNotice((err as Error).message || 'Unable to delete reading.');
      }
    },
    [user, getFreshToken],
  );

  const handleToggleCompare = useCallback(
    (city: CityGeo) => {
      setCompareIds((prev) => {
        if (prev.includes(city.id)) {
          return prev.filter((id) => id !== city.id);
        }
        if (prev.length >= 4) {
          return [...prev.slice(1), city.id];
        }
        return [...prev, city.id];
      });
      if (!recordsMap[city.id]?.hourly) {
        loadDetailedCity(city);
      }
    },
    [recordsMap, loadDetailedCity],
  );

  useEffect(() => {
    if (activeSection !== 'compare') return;
    compareIds.forEach((id) => {
      const rec = recordsMap[id];
      if (rec && !rec.hourly) {
        loadDetailedCity(rec.city);
      }
    });
  }, [activeSection, compareIds, recordsMap, loadDetailedCity]);

  const handleUseMyLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setStatusNotice('Geolocation is not supported in this browser. Search any city above.');
      return;
    }

    setIsLocating(true);
    setStatusNotice(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const city = await reverseLocateCoordinates(
            pos.coords.latitude,
            pos.coords.longitude,
          );
          await loadDetailedCity(city);
          setPinnedCities((prev) =>
            prev.some((c) => c.id === city.id) ? prev : [city, ...prev],
          );
          if (user) {
            const token = await getFreshToken();
            if (token) saveUserCity(token, city).catch(() => {});
          }
          setSelectedCityId(city.id);
          setActiveSection('overview');
        } catch {
          setStatusNotice('Unable to fetch air quality for your coordinates.');
        } finally {
          setIsLocating(false);
        }
      },
      () => {
        setIsLocating(false);
        setStatusNotice(
          'Location access was declined. You can search any city worldwide in the bar above.',
        );
      },
      { enableHighAccuracy: false, timeout: 8000 },
    );
  }, [loadDetailedCity, user, getFreshToken]);

  const allRecords = useMemo(() => Object.values(recordsMap), [recordsMap]);
  const selectedRecord = recordsMap[selectedCityId] ?? null;

  const compareRecords = useMemo(
    () =>
      compareIds
        .map((id) => recordsMap[id])
        .filter((r): r is CityAqiRecord => Boolean(r)),
    [compareIds, recordsMap],
  );

  const globalInsights = useMemo(() => {
    if (allRecords.length === 0) return null;
    const sorted = [...allRecords].sort(
      (a, b) =>
        getDisplayAqiValue(a.current, standard) - getDisplayAqiValue(b.current, standard),
    );
    const cleanest = sorted[0];
    const highest = sorted[sorted.length - 1];
    const mean = Math.round(
      allRecords.reduce((acc, r) => acc + getDisplayAqiValue(r.current, standard), 0) /
        allRecords.length,
    );
    return { cleanest, highest, mean };
  }, [allRecords, standard]);

  const advisorSnapshot = useMemo(() => {
    if (allRecords.length === 0) return undefined;
    const sortedByUs = [...allRecords].sort((a, b) => a.current.usAqi - b.current.usAqi);
    const cleanest = sortedByUs[0];
    const highest = sortedByUs[sortedByUs.length - 1];
    return {
      trackedCount: allRecords.length,
      cleanestCity: cleanest.city.name,
      cleanestAqi: Math.round(cleanest.current.usAqi),
      highestCity: highest.city.name,
      highestAqi: Math.round(highest.current.usAqi),
    };
  }, [allRecords]);

  const atmosphereClass = useMemo(() => {
    if (!selectedRecord) return 'atmosphere-greenery';
    const mood = getEnvironmentMood(selectedRecord.current.usAqi);
    if (mood === 'greenery') return 'atmosphere-greenery';
    if (mood === 'semi-danger') return 'atmosphere-semi-danger';
    return 'atmosphere-danger';
  }, [selectedRecord]);

  const lastUpdatedLabel = useMemo(() => {
    if (!lastUpdated) return 'just now';
    return lastUpdated.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
  }, [lastUpdated]);

  const activeBannerMessage = statusNotice || authError;

  return (
    <div className={`min-h-screen flex flex-col atmosphere-canvas ${atmosphereClass}`}>
      <TopBar
        activeSection={activeSection}
        onNavigate={setActiveSection}
        onUseMyLocation={handleUseMyLocation}
        isLocating={isLocating}
      />

      <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 sm:px-6 py-7 space-y-7">
        {showGreeting && (
          <WelcomeGreeting
            userName={user?.displayName ?? user?.email?.split('@')[0] ?? null}
            selectedRecord={selectedRecord}
            standard={standard}
            onDismiss={() => setShowGreeting(false)}
          />
        )}

        <CitySearchBar
          standard={standard}
          onStandardChange={setStandard}
          onSelectCity={handleSelectCity}
          onRefreshAll={() => refreshGlobalFeed(trackedCities)}
          onOpenAdvisor={() => setIsAdvisorOpen(true)}
          isRefreshing={isRefreshing}
          trackedCount={allRecords.length || trackedCities.length}
          lastUpdatedLabel={lastUpdatedLabel}
          userEmail={user?.email ?? null}
          onSignIn={signInWithGoogle}
          onSignOut={signOutUser}
        />

        {activeBannerMessage && (
          <div
            role="status"
            className="glass-panel-soft rounded-2xl px-4 py-3 text-xs text-slate-700 flex items-center justify-between gap-4"
          >
            <span>{activeBannerMessage}</span>
            <button
              type="button"
              onClick={() => {
                setStatusNotice(null);
                clearAuthError();
              }}
              className="text-slate-500 hover:text-slate-900 font-medium cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeSection === 'overview' && (
          <div className="space-y-7">
            <div className="grid items-stretch gap-7 xl:grid-cols-[1.28fr_0.92fr]">
              <CitySpotlight
                record={selectedRecord}
                standard={standard}
                isLoading={isInitialLoading || isDetailLoading}
                isPinned={selectedRecord ? pinnedIdSet.has(selectedRecord.city.id) : false}
                isInCompare={selectedRecord ? compareIds.includes(selectedRecord.city.id) : false}
                isLoggingSnapshot={isLoggingSnapshot}
                onTogglePin={() => selectedRecord && handleTogglePin(selectedRecord.city)}
                onToggleCompare={() => selectedRecord && handleToggleCompare(selectedRecord.city)}
                onOpenAdvisor={() => setIsAdvisorOpen(true)}
                onLogSnapshot={handleLogSnapshot}
              />

              <WorldAtlasGlobe
                records={allRecords}
                selectedCityId={selectedCityId}
                standard={standard}
                onSelectCity={handleSelectCity}
                compact
              />
            </div>

            {globalInsights && (
              <section
                aria-label="Global Atmospheric Summary"
                className="glass-panel rounded-3xl grid grid-cols-1 divide-y divide-slate-900/6 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
              >
                <button
                  type="button"
                  onClick={() => handleSelectCity(globalInsights.cleanest.city)}
                  className="p-5 text-left transition-colors hover:bg-white/45 cursor-pointer first:rounded-t-3xl lg:first:rounded-l-3xl lg:first:rounded-tr-none"
                >
                  <div className="text-xs text-slate-500">Cleanest Tracked Air</div>
                  <div className="mt-1.5 flex items-baseline justify-between gap-2">
                    <span className="font-display text-base font-semibold text-slate-950 truncate">
                      {globalInsights.cleanest.city.name}
                    </span>
                    <span className="font-mono text-xl font-semibold text-teal-800 tabular-nums">
                      {getDisplayAqiValue(globalInsights.cleanest.current, standard)}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    {globalInsights.cleanest.city.country} ·{' '}
                    {
                      classifyAqi(
                        getDisplayAqiValue(globalInsights.cleanest.current, standard),
                        standard,
                      ).label
                    }
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectCity(globalInsights.highest.city)}
                  className="p-5 text-left transition-colors hover:bg-white/45 cursor-pointer"
                >
                  <div className="text-xs text-slate-500">Highest Observed AQI</div>
                  <div className="mt-1.5 flex items-baseline justify-between gap-2">
                    <span className="font-display text-base font-semibold text-slate-950 truncate">
                      {globalInsights.highest.city.name}
                    </span>
                    <span className="font-mono text-xl font-semibold text-amber-800 tabular-nums">
                      {getDisplayAqiValue(globalInsights.highest.current, standard)}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    {globalInsights.highest.city.country} ·{' '}
                    {
                      classifyAqi(
                        getDisplayAqiValue(globalInsights.highest.current, standard),
                        standard,
                      ).label
                    }
                  </div>
                </button>

                <div className="p-5">
                  <div className="text-xs text-slate-500">Global Tracked Average</div>
                  <div className="mt-1.5 flex items-baseline justify-between gap-2">
                    <span className="font-display text-base font-semibold text-slate-950">
                      {allRecords.length} Cities
                    </span>
                    <span className="font-mono text-xl font-semibold text-slate-950 tabular-nums">
                      {globalInsights.mean}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    {standard === 'us'
                      ? 'US EPA 2024 Scale'
                      : standard === 'in'
                        ? 'Indian CPCB NAQI Scale'
                        : 'EU CAQI Scale'}{' '}
                    · {classifyAqi(globalInsights.mean, standard).label}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveSection('directory')}
                  className="p-5 text-left transition-colors hover:bg-white/45 cursor-pointer last:rounded-b-3xl lg:last:rounded-r-3xl lg:last:rounded-bl-none"
                >
                  <div className="text-xs text-slate-500">Saved Watchlist & Logs</div>
                  <div className="mt-1.5 flex items-baseline justify-between gap-2">
                    <span className="font-display text-base font-semibold text-slate-950">
                      {pinnedCities.length} Saved
                    </span>
                    <span className="font-mono text-xl font-semibold text-slate-950 tabular-nums">
                      {snapshots.length} logs
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-teal-800 font-medium">
                    View Global Index & History →
                  </div>
                </button>
              </section>
            )}

            {selectedRecord?.hourly && (
              <HourlyTrajectoryChart
                hourly={selectedRecord.hourly}
                standard={standard}
                cityName={selectedRecord.city.name}
              />
            )}
          </div>
        )}

        {activeSection === 'atlas' && (
          <WorldAtlasGlobe
            records={allRecords}
            selectedCityId={selectedCityId}
            standard={standard}
            onSelectCity={handleSelectCity}
          />
        )}

        {activeSection === 'directory' && (
          <div className="space-y-7">
            <GlobalCityDirectory
              records={allRecords}
              selectedCityId={selectedCityId}
              pinnedCityIds={pinnedIdSet}
              standard={standard}
              onSelectCity={handleSelectCity}
              onUnpinCity={(cityId) => {
                const target = pinnedCities.find((c) => c.id === cityId);
                if (target) handleTogglePin(target);
              }}
            />

            <SavedReadingsSection
              snapshots={snapshots}
              standard={standard}
              isSignedIn={Boolean(user)}
              isLoading={isLoadingSnapshots}
              onSignIn={signInWithGoogle}
              onDeleteSnapshot={handleDeleteSnapshot}
            />
          </div>
        )}

        {activeSection === 'compare' && (
          <CompareCitiesView
            compareRecords={compareRecords}
            allRecords={allRecords}
            standard={standard}
            onAddCity={handleToggleCompare}
            onRemoveCity={(id) =>
              setCompareIds((prev) => prev.filter((item) => item !== id))
            }
            onInspectCity={handleSelectCity}
          />
        )}
      </main>

      <footer className="mx-auto w-full max-w-[1360px] px-6 py-6 text-xs text-slate-500 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <span>Aerometric · Calm Global Air Quality Observatory</span>
        <span>
          {selectedRecord?.current.sourceLabel ?? 'Open-Meteo CAMS · EPA 2024'} · US EPA 2024, Indian CPCB NAQI & WHO 2021 standards
        </span>
      </footer>

      <AirAdvisorPanel
        isOpen={isAdvisorOpen}
        onClose={() => setIsAdvisorOpen(false)}
        selectedRecord={selectedRecord}
        globalSnapshot={advisorSnapshot}
      />
    </div>
  );
}
