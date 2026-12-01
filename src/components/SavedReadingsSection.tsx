import { Trash2 } from 'lucide-react';
import type { SavedSnapshotRecord } from '../services/userStorageApi';
import type { AqiStandard } from '../types/aqi';
import { classifyAqi, computeIndianNaqi, getStandardLabel } from '../utils/aqi';

interface SavedReadingsSectionProps {
  snapshots: SavedSnapshotRecord[];
  standard: AqiStandard;
  isSignedIn: boolean;
  isLoading: boolean;
  onSignIn: () => void;
  onDeleteSnapshot: (id: number) => void;
}

export function SavedReadingsSection({
  snapshots,
  standard,
  isSignedIn,
  isLoading,
  onSignIn,
  onDeleteSnapshot,
}: SavedReadingsSectionProps) {
  return (
    <section className="glass-panel rounded-3xl p-6 sm:p-8">
      <div className="flex flex-col gap-3 border-b border-slate-900/6 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-950">
            Saved Reading History
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Archive atmospheric snapshots from any city to track changes over time
          </p>
        </div>

        {!isSignedIn && (
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center justify-center rounded-xl bg-teal-800 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign in with Google
          </button>
        )}
      </div>

      {!isSignedIn ? (
        <div className="py-8 text-center text-xs text-slate-600">
          Sign in with your Google account to sync your saved cities and reading history across sessions.
        </div>
      ) : isLoading ? (
        <div className="py-8 text-center text-xs text-slate-500">
          Loading your saved reading history…
        </div>
      ) : snapshots.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-500">
          No readings logged yet. Open any city and click “Log Reading” to save a snapshot.
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-900/8 text-[11px] font-medium text-slate-500">
                <th className="py-2.5 pr-4">City</th>
                <th className="py-2.5 px-3 text-right">{getStandardLabel(standard)}</th>
                <th className="py-2.5 px-3">Condition</th>
                <th className="py-2.5 px-3 text-right">PM2.5</th>
                <th className="py-2.5 px-3">Notes</th>
                <th className="py-2.5 px-3 text-right">Recorded</th>
                <th className="py-2.5 pl-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/6 text-xs">
              {snapshots.map((item) => {
                const aqiVal =
                  standard === 'us'
                    ? item.usAqi
                    : standard === 'in'
                      ? computeIndianNaqi({ pm25: item.pm25, pm10: item.pm10, o3: item.o3, no2: item.no2 })
                      : item.euAqi;
                const tier = classifyAqi(aqiVal, standard);
                const stamp = new Date(item.recordedAt).toLocaleString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                });

                return (
                  <tr key={item.id} className="hover:bg-white/45 transition-colors">
                    <td className="py-3 pr-4">
                      <div className="font-medium text-slate-950">{item.cityName}</div>
                      <div className="text-[11px] text-slate-500">{item.country}</div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-slate-950 tabular-nums">
                      {aqiVal}
                    </td>
                    <td className="py-3 px-3">
                      <span className={`font-medium ${tier.textClass}`}>{tier.label}</span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums">
                      {item.pm25.toFixed(1)} µg/m³
                    </td>
                    <td className="py-3 px-3 text-slate-600 max-w-[200px] truncate">
                      {item.notes || '—'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {stamp}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteSnapshot(item.id)}
                        aria-label={`Delete reading for ${item.cityName}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:text-rose-700 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
