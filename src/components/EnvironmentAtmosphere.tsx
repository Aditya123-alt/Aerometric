import { AlertTriangle, ShieldAlert, Trees } from 'lucide-react';
import type { EnvironmentMood } from '../utils/aqi';

interface EnvironmentAtmosphereProps {
  mood: EnvironmentMood;
  usAqi: number;
  cityName: string;
}

export function EnvironmentAtmosphere({
  mood,
  usAqi,
  cityName,
}: EnvironmentAtmosphereProps) {
  const roundedAqi = Math.round(usAqi);

  if (mood === 'greenery') {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-emerald-800/12 bg-gradient-to-br from-emerald-50/85 via-teal-50/65 to-white/75 px-5 py-4">
        <div className="relative z-10 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-700/12 text-emerald-800">
              <Trees className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <div className="text-xs font-semibold text-emerald-950">
                Clean Canopy Atmosphere · US AQI {roundedAqi} (Below 50)
              </div>
              <p className="mt-0.5 text-xs text-emerald-900/80">
                {cityName} enjoys crisp, breathable air ideal for parks, trails, and lush outdoor time.
              </p>
            </div>
          </div>
        </div>

        {/* Lush botanical trees & greenery vector horizon */}
        <svg
          viewBox="0 0 640 88"
          aria-hidden="true"
          className="mt-3 h-16 w-full rounded-xl bg-gradient-to-b from-emerald-100/40 to-emerald-200/45"
          preserveAspectRatio="xMidYMax slice"
        >
          {/* Soft rolling green hills */}
          <path
            d="M0 72 Q 110 46 230 66 T 470 58 T 640 66 L 640 88 L 0 88 Z"
            fill="#A7F3D0"
            fillOpacity="0.55"
          />
          <path
            d="M0 78 Q 160 56 320 74 T 640 70 L 640 88 L 0 88 Z"
            fill="#6EE7B7"
            fillOpacity="0.45"
          />

          {/* Botanical pine & broadleaf trees */}
          <g className="tree-sway">
            <rect x="52" y="56" width="3.5" height="22" rx="1.5" fill="#065F46" />
            <polygon points="54,22 38,58 70,58" fill="#059669" fillOpacity="0.85" />
            <polygon points="54,32 41,62 67,62" fill="#047857" fillOpacity="0.9" />
          </g>

          <g className="tree-sway-delayed">
            <rect x="95" y="50" width="4" height="28" rx="2" fill="#065F46" />
            <circle cx="97" cy="44" r="14" fill="#10B981" fillOpacity="0.82" />
            <circle cx="88" cy="48" r="10" fill="#059669" fillOpacity="0.82" />
            <circle cx="106" cy="49" r="9.5" fill="#34D399" fillOpacity="0.78" />
          </g>

          <g className="tree-sway">
            <rect x="148" y="58" width="3" height="20" rx="1.5" fill="#065F46" />
            <polygon points="149.5,28 137,60 162,60" fill="#047857" fillOpacity="0.88" />
          </g>

          <g className="tree-sway-delayed">
            <rect x="276" y="53" width="3.5" height="24" rx="1.5" fill="#065F46" />
            <circle cx="278" cy="46" r="12" fill="#34D399" fillOpacity="0.8" />
            <circle cx="269" cy="50" r="8.5" fill="#10B981" fillOpacity="0.85" />
          </g>

          <g className="tree-sway">
            <rect x="404" y="52" width="4" height="26" rx="2" fill="#065F46" />
            <polygon points="406,18 390,54 422,54" fill="#059669" fillOpacity="0.88" />
            <polygon points="406,29 392,60 420,60" fill="#047857" fillOpacity="0.92" />
          </g>

          <g className="tree-sway-delayed">
            <rect x="462" y="54" width="4" height="24" rx="2" fill="#065F46" />
            <circle cx="464" cy="45" r="14" fill="#10B981" fillOpacity="0.82" />
            <circle cx="454" cy="50" r="9" fill="#059669" fillOpacity="0.85" />
            <circle cx="474" cy="49" r="10" fill="#34D399" fillOpacity="0.8" />
          </g>

          <g className="tree-sway">
            <rect x="536" y="56" width="3.5" height="22" rx="1.5" fill="#065F46" />
            <polygon points="538,24 524,58 552,58" fill="#047857" fillOpacity="0.86" />
          </g>

          <g className="tree-sway-delayed">
            <rect x="582" y="52" width="3.5" height="26" rx="1.5" fill="#065F46" />
            <circle cx="584" cy="46" r="12" fill="#059669" fillOpacity="0.82" />
            <circle cx="593" cy="50" r="8.5" fill="#34D399" fillOpacity="0.78" />
          </g>

          {/* Calm fresh breeze lines */}
          <path
            d="M195 24 Q 230 18 262 24"
            fill="none"
            stroke="#047857"
            strokeOpacity="0.25"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M326 28 Q 354 22 380 28"
            fill="none"
            stroke="#047857"
            strokeOpacity="0.22"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  if (mood === 'semi-danger') {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-amber-700/22 bg-gradient-to-br from-amber-50/88 via-orange-50/55 to-white/75 px-5 py-4">
        <div className="relative z-10 flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-600/15 text-amber-800">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs font-semibold text-amber-950">
              Semi-Danger Caution · US AQI {roundedAqi} (50–100 Range)
            </div>
            <p className="mt-0.5 text-xs text-amber-900/85">
              Moderate suspended particulates detected in {cityName}. Sensitive groups should limit prolonged outdoor exertion.
            </p>
          </div>
        </div>

        {/* Semi-danger amber haze horizon */}
        <svg
          viewBox="0 0 640 72"
          aria-hidden="true"
          className="mt-3 h-12 w-full rounded-xl bg-gradient-to-b from-amber-100/45 to-amber-200/45"
          preserveAspectRatio="xMidYMax slice"
        >
          <path
            d="M0 54 Q 160 36 320 50 T 640 46 L 640 72 L 0 72 Z"
            fill="#FCD34D"
            fillOpacity="0.42"
          />
          <path
            d="M0 60 Q 200 48 400 58 T 640 54 L 640 72 L 0 72 Z"
            fill="#F59E0B"
            fillOpacity="0.28"
          />
          {/* Subtle drifting particulate dots */}
          {[74, 156, 224, 312, 410, 495, 568].map((cx, i) => (
            <circle
              key={cx}
              cx={cx}
              cy={20 + (i % 3) * 10}
              r={i % 2 === 0 ? 2.2 : 1.6}
              fill="#B45309"
              fillOpacity="0.38"
            />
          ))}
        </svg>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-rose-700/28 bg-gradient-to-br from-rose-50/90 via-red-50/60 to-white/75 px-5 py-4">
      <div className="relative z-10 flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-700/15 text-rose-800">
          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
        </div>
        <div>
          <div className="text-xs font-semibold text-rose-950">
            Danger Alert · Elevated Pollution US AQI {roundedAqi} (Above 100)
          </div>
          <p className="mt-0.5 text-xs text-rose-900/90">
            High air pollution in {cityName}. Minimize outdoor exposure, close windows, and use N95/FFP2 masks or HEPA filtration.
          </p>
        </div>
      </div>

      {/* Danger dense smog / particulate horizon */}
      <svg
        viewBox="0 0 640 72"
        aria-hidden="true"
        className="mt-3 h-12 w-full rounded-xl bg-gradient-to-b from-rose-100/55 to-rose-200/50"
        preserveAspectRatio="xMidYMax slice"
      >
        <path
          d="M0 44 Q 160 28 320 42 T 640 36 L 640 72 L 0 72 Z"
          fill="#FB7185"
          fillOpacity="0.32"
        />
        <path
          d="M0 54 Q 180 42 360 52 T 640 48 L 640 72 L 0 72 Z"
          fill="#E11D48"
          fillOpacity="0.24"
        />
        {[48, 108, 178, 240, 304, 368, 432, 502, 578].map((cx, i) => (
          <circle
            key={cx}
            cx={cx}
            cy={16 + (i % 3) * 11}
            r={i % 2 === 0 ? 2.6 : 2}
            fill="#9F1239"
            fillOpacity="0.45"
          />
        ))}
      </svg>
    </div>
  );
}
