import { useEffect, useState } from 'react';
import { Moon, Sun, Sunrise, X } from 'lucide-react';
import type { AqiStandard, CityAqiRecord } from '../types/aqi';
import { classifyAqi, getDisplayAqiValue, getStandardLabel } from '../utils/aqi';

interface WelcomeGreetingProps {
  userName?: string | null;
  selectedRecord: CityAqiRecord | null;
  standard: AqiStandard;
  onDismiss: () => void;
}

type DayPeriod = 'morning' | 'afternoon' | 'evening';

function getDayPeriod(date: Date): { period: DayPeriod; label: string } {
  const hour = date.getHours();
  if (hour < 12) {
    return { period: 'morning', label: 'Good morning' };
  }
  if (hour < 17) {
    return { period: 'afternoon', label: 'Good afternoon' };
  }
  return { period: 'evening', label: 'Good evening' };
}

export function WelcomeGreeting({
  userName,
  selectedRecord,
  standard,
  onDismiss,
}: WelcomeGreetingProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const { period, label: timeGreeting } = getDayPeriod(now);
  const displayName = userName ? userName.split(' ')[0] : null;
  const heading = displayName
    ? `${timeGreeting}, ${displayName} — Welcome to Aerometric`
    : `${timeGreeting} — Welcome to Aerometric`;

  const todayFormatted = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(now);

  let summaryText =
    'Search any city or state below to see live air quality readings alongside the animated reaction.';

  if (selectedRecord) {
    const val = getDisplayAqiValue(selectedRecord.current, standard);
    const tier = classifyAqi(val, standard);
    const scaleLabel = getStandardLabel(standard);
    summaryText = `${selectedRecord.city.name} is currently ${val} ${scaleLabel} (${tier.label}). ${
      selectedRecord.current.usAqi <= 50
        ? 'Crisp, breathable air right now — ideal for outdoor time.'
        : selectedRecord.current.usAqi <= 100
          ? 'Moderate particulates detected — keep an eye on prolonged outdoor exertion.'
          : 'Elevated pollution levels — an N95 mask is recommended outdoors.'
    }`;
  }

  return (
    <section
      aria-label="Welcome Greeting"
      className="glass-panel rounded-3xl px-5 py-4 sm:px-6 flex items-start justify-between gap-4"
    >
      <div className="flex items-start gap-3.5 min-w-0">
        <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-teal-800/10 text-teal-800">
          {period === 'morning' && <Sunrise className="h-5 w-5" aria-hidden="true" />}
          {period === 'afternoon' && <Sun className="h-5 w-5" aria-hidden="true" />}
          {period === 'evening' && <Moon className="h-5 w-5" aria-hidden="true" />}
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h2 className="font-display text-base sm:text-lg font-semibold tracking-tight text-slate-950 text-balance">
              {heading}
            </h2>
            <span className="text-xs text-slate-500">{todayFormatted}</span>
          </div>
          <p className="mt-1 text-xs sm:text-[13px] leading-relaxed text-slate-600">
            {summaryText}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss welcome greeting"
        className="rounded-xl p-2 text-slate-400 hover:text-slate-800 hover:bg-slate-900/5 transition-colors shrink-0 cursor-pointer"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </section>
  );
}
