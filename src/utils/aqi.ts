import type {
  AirQualityMetrics,
  AqiClassification,
  AqiStandard,
  AqiTierKey,
  CityGeo,
} from '../types/aqi';

export const WHO_GUIDELINES = {
  pm25: { limit: 15, unit: 'µg/m³', label: 'PM2.5', fullName: 'Fine Particulate Matter' },
  pm10: { limit: 45, unit: 'µg/m³', label: 'PM10', fullName: 'Coarse Particulate Matter' },
  o3: { limit: 100, unit: 'µg/m³', label: 'O₃', fullName: 'Ground-Level Ozone' },
  no2: { limit: 25, unit: 'µg/m³', label: 'NO₂', fullName: 'Nitrogen Dioxide' },
  so2: { limit: 40, unit: 'µg/m³', label: 'SO₂', fullName: 'Sulphur Dioxide' },
  co: { limit: 4000, unit: 'µg/m³', label: 'CO', fullName: 'Carbon Monoxide' },
} as const;

export const AQI_CLASSIFICATIONS: Record<AqiTierKey, AqiClassification> = {
  good: {
    key: 'good',
    label: 'Good',
    shortLabel: 'Good',
    rangeText: '0–50',
    accentHex: '#0F766E',
    textClass: 'text-teal-800',
    softBgClass: 'bg-teal-500/10',
    ringColor: '#0D9488',
    outdoorAdvice: 'Ideal conditions for prolonged outdoor exercise, cycling, and open-air leisure.',
    ventilationAdvice: 'Keep windows open to circulate fresh ambient air indoors.',
    sensitiveAdvice: 'Minimal respiratory risk across all age and sensitivity groups.',
  },
  moderate: {
    key: 'moderate',
    label: 'Moderate',
    shortLabel: 'Moderate',
    rangeText: '51–100',
    accentHex: '#B45309',
    textClass: 'text-amber-800',
    softBgClass: 'bg-amber-500/12',
    ringColor: '#D97706',
    outdoorAdvice: 'Acceptable for outdoor activity; pace high-exertion workouts near busy roads.',
    ventilationAdvice: 'Morning and evening ventilation windows are generally favorable.',
    sensitiveAdvice: 'Unusually sensitive individuals should monitor symptoms during prolonged exertion.',
  },
  sensitive: {
    key: 'sensitive',
    label: 'Sensitive Groups',
    shortLabel: 'Sensitive',
    rangeText: '101–150',
    accentHex: '#C2410C',
    textClass: 'text-orange-800',
    softBgClass: 'bg-orange-500/12',
    ringColor: '#EA580C',
    outdoorAdvice: 'Shorten intense outdoor workouts and favor parks away from traffic corridors.',
    ventilationAdvice: 'Limit cross-ventilation during peak afternoon hours; run HEPA filtration if available.',
    sensitiveAdvice: 'People with asthma, children, and older adults should reduce sustained outdoor exertion.',
  },
  unhealthy: {
    key: 'unhealthy',
    label: 'Unhealthy',
    shortLabel: 'Unhealthy',
    rangeText: '151–200',
    accentHex: '#B91C1C',
    textClass: 'text-rose-800',
    softBgClass: 'bg-rose-500/12',
    ringColor: '#E11D48',
    outdoorAdvice: 'Move strenuous training indoors; choose low-exertion walks with an N95/FFP2 mask if needed.',
    ventilationAdvice: 'Close exterior windows and switch indoor air purifiers to medium-high.',
    sensitiveAdvice: 'Sensitive groups should remain indoors and keep rescue inhalers accessible.',
  },
  veryUnhealthy: {
    key: 'veryUnhealthy',
    label: 'Very Unhealthy',
    shortLabel: 'Very Unhealthy',
    rangeText: '201–300',
    accentHex: '#7E22CE',
    textClass: 'text-purple-900',
    softBgClass: 'bg-purple-500/12',
    ringColor: '#9333EA',
    outdoorAdvice: 'Avoid outdoor physical activity and minimize time spent outdoors.',
    ventilationAdvice: 'Seal windows and doors; recirculate indoor air with HEPA filtration.',
    sensitiveAdvice: 'Everyone may experience irritation; sensitive groups should strictly remain indoors.',
  },
  hazardous: {
    key: 'hazardous',
    label: 'Hazardous',
    shortLabel: 'Hazardous',
    rangeText: '301+',
    accentHex: '#881337',
    textClass: 'text-rose-950',
    softBgClass: 'bg-rose-900/14',
    ringColor: '#9F1239',
    outdoorAdvice: 'Remain indoors; postpone all outdoor activities until atmospheric dispersion improves.',
    ventilationAdvice: 'Keep windows sealed and run continuous indoor air filtration.',
    sensitiveAdvice: 'Health alert: everyone is advised to avoid outdoor exposure.',
  },
};

type Breakpoint = [number, number, number, number];

function interpolateBreakpoints(concentration: number, breakpoints: Breakpoint[]): number {
  if (!Number.isFinite(concentration) || concentration <= 0) return 0;
  for (const [cLow, cHigh, iLow, iHigh] of breakpoints) {
    if (concentration <= cHigh) {
      return Math.round(((iHigh - iLow) / (cHigh - cLow)) * (concentration - cLow) + iLow);
    }
  }
  const last = breakpoints[breakpoints.length - 1];
  const [, cHigh, iLow, iHigh] = last;
  return Math.min(
    500,
    Math.round(iHigh + ((concentration - cHigh) / Math.max(cHigh, 1)) * (iHigh - iLow)),
  );
}

// US EPA May 2024 Revised AQI Breakpoints (instantaneous/hourly pollutant concentrations)
const US_PM25_BP: Breakpoint[] = [
  [0, 9.0, 0, 50],
  [9.0, 35.4, 51, 100],
  [35.4, 55.4, 101, 150],
  [55.4, 125.4, 151, 200],
  [125.4, 225.4, 201, 300],
  [225.4, 325.4, 301, 400],
  [325.4, 500.4, 401, 500],
];

const US_PM10_BP: Breakpoint[] = [
  [0, 54, 0, 50],
  [54, 154, 51, 100],
  [154, 254, 101, 150],
  [254, 354, 151, 200],
  [354, 424, 201, 300],
  [424, 504, 301, 400],
  [504, 604, 401, 500],
];

const US_O3_PPB_BP: Breakpoint[] = [
  [0, 54, 0, 50],
  [54, 70, 51, 100],
  [70, 85, 101, 150],
  [85, 105, 151, 200],
  [105, 200, 201, 300],
];

const US_NO2_PPB_BP: Breakpoint[] = [
  [0, 53, 0, 50],
  [53, 100, 51, 100],
  [100, 360, 101, 150],
  [360, 649, 151, 200],
  [649, 1249, 201, 300],
];

const US_SO2_PPB_BP: Breakpoint[] = [
  [0, 35, 0, 50],
  [35, 75, 51, 100],
  [75, 185, 101, 150],
  [185, 304, 151, 200],
];

const US_CO_PPM_BP: Breakpoint[] = [
  [0, 4.4, 0, 50],
  [4.4, 9.4, 51, 100],
  [9.4, 12.4, 101, 150],
  [12.4, 15.4, 151, 200],
];

export function computeUsAqi2024(p: {
  pm25?: number;
  pm10?: number;
  o3?: number;
  no2?: number;
  so2?: number;
  co?: number;
}): number {
  const subs = [
    interpolateBreakpoints(p.pm25 ?? 0, US_PM25_BP),
    interpolateBreakpoints(p.pm10 ?? 0, US_PM10_BP),
    interpolateBreakpoints((p.o3 ?? 0) * 0.509, US_O3_PPB_BP),
    interpolateBreakpoints((p.no2 ?? 0) * 0.532, US_NO2_PPB_BP),
    interpolateBreakpoints((p.so2 ?? 0) * 0.382, US_SO2_PPB_BP),
    interpolateBreakpoints((p.co ?? 0) / 1145, US_CO_PPM_BP),
  ];
  return Math.max(...subs, 0);
}

// Official Indian CPCB NAQI Breakpoints (used by CPCB & aqi.in India scale)
const IN_PM25_BP: Breakpoint[] = [
  [0, 30, 0, 50],
  [30, 60, 51, 100],
  [60, 90, 101, 200],
  [90, 120, 201, 300],
  [120, 250, 301, 400],
  [250, 500, 401, 500],
];

const IN_PM10_BP: Breakpoint[] = [
  [0, 50, 0, 50],
  [50, 100, 51, 100],
  [100, 250, 101, 200],
  [250, 350, 201, 300],
  [350, 430, 301, 400],
  [430, 600, 401, 500],
];

const IN_NO2_BP: Breakpoint[] = [
  [0, 40, 0, 50],
  [40, 80, 51, 100],
  [80, 180, 101, 200],
  [180, 280, 201, 300],
  [280, 400, 301, 400],
  [400, 800, 401, 500],
];

const IN_O3_BP: Breakpoint[] = [
  [0, 50, 0, 50],
  [50, 100, 51, 100],
  [100, 168, 101, 200],
  [168, 208, 201, 300],
  [208, 748, 301, 400],
  [748, 1000, 401, 500],
];

const IN_SO2_BP: Breakpoint[] = [
  [0, 40, 0, 50],
  [40, 80, 51, 100],
  [80, 380, 101, 200],
  [380, 800, 201, 300],
  [800, 1600, 301, 400],
];

const IN_CO_MG_BP: Breakpoint[] = [
  [0, 1.0, 0, 50],
  [1.0, 2.0, 51, 100],
  [2.0, 10.0, 101, 200],
  [10.0, 17.0, 201, 300],
  [17.0, 34.0, 301, 400],
  [34.0, 60.0, 401, 500],
];

export function computeIndianNaqi(p: {
  pm25?: number;
  pm10?: number;
  o3?: number;
  no2?: number;
  so2?: number;
  co?: number;
}): number {
  const subs = [
    interpolateBreakpoints(p.pm25 ?? 0, IN_PM25_BP),
    interpolateBreakpoints(p.pm10 ?? 0, IN_PM10_BP),
    interpolateBreakpoints(p.o3 ?? 0, IN_O3_BP),
    interpolateBreakpoints(p.no2 ?? 0, IN_NO2_BP),
    interpolateBreakpoints(p.so2 ?? 0, IN_SO2_BP),
    interpolateBreakpoints((p.co ?? 0) / 1000, IN_CO_MG_BP),
  ];
  return Math.max(...subs, 0);
}

export function classifyUsAqi(value: number): AqiClassification {
  if (value <= 50) return AQI_CLASSIFICATIONS.good;
  if (value <= 100) return AQI_CLASSIFICATIONS.moderate;
  if (value <= 150) return AQI_CLASSIFICATIONS.sensitive;
  if (value <= 200) return AQI_CLASSIFICATIONS.unhealthy;
  if (value <= 300) return AQI_CLASSIFICATIONS.veryUnhealthy;
  return AQI_CLASSIFICATIONS.hazardous;
}

export function classifyInAqi(value: number): AqiClassification {
  if (value <= 50) return { ...AQI_CLASSIFICATIONS.good, label: 'Good', shortLabel: 'Good', rangeText: '0–50' };
  if (value <= 100) return { ...AQI_CLASSIFICATIONS.moderate, label: 'Satisfactory', shortLabel: 'Satisfactory', rangeText: '51–100' };
  if (value <= 200) return { ...AQI_CLASSIFICATIONS.sensitive, label: 'Moderate', shortLabel: 'Moderate', rangeText: '101–200' };
  if (value <= 300) return { ...AQI_CLASSIFICATIONS.unhealthy, label: 'Poor', shortLabel: 'Poor', rangeText: '201–300' };
  if (value <= 400) return { ...AQI_CLASSIFICATIONS.veryUnhealthy, label: 'Very Poor', shortLabel: 'Very Poor', rangeText: '301–400' };
  return { ...AQI_CLASSIFICATIONS.hazardous, label: 'Severe', shortLabel: 'Severe', rangeText: '401+' };
}

export function classifyEuAqi(value: number): AqiClassification {
  if (value <= 20) return { ...AQI_CLASSIFICATIONS.good, rangeText: '0–20' };
  if (value <= 40) return { ...AQI_CLASSIFICATIONS.moderate, label: 'Fair', shortLabel: 'Fair', rangeText: '21–40' };
  if (value <= 60) return { ...AQI_CLASSIFICATIONS.sensitive, label: 'Moderate', shortLabel: 'Moderate', rangeText: '41–60' };
  if (value <= 80) return { ...AQI_CLASSIFICATIONS.unhealthy, label: 'Poor', shortLabel: 'Poor', rangeText: '61–80' };
  if (value <= 100) return { ...AQI_CLASSIFICATIONS.veryUnhealthy, label: 'Very Poor', shortLabel: 'Very Poor', rangeText: '81–100' };
  return { ...AQI_CLASSIFICATIONS.hazardous, label: 'Extremely Poor', shortLabel: 'Extreme', rangeText: '100+' };
}

export function getDisplayAqiValue(metrics: AirQualityMetrics, standard: AqiStandard): number {
  if (standard === 'us') return Math.round(metrics.usAqi);
  if (standard === 'in') {
    return Math.round(
      metrics.inAqi ??
        computeIndianNaqi({
          pm25: metrics.pm25,
          pm10: metrics.pm10,
          o3: metrics.o3,
          no2: metrics.no2,
          so2: metrics.so2,
          co: metrics.co,
        }),
    );
  }
  return Math.round(metrics.euAqi);
}

export function getStandardLabel(standard: AqiStandard): string {
  if (standard === 'us') return 'US AQI';
  if (standard === 'in') return 'IN NAQI';
  return 'EU AQI';
}

export function classifyAqi(value: number, standard: AqiStandard): AqiClassification {
  if (standard === 'us') return classifyUsAqi(value);
  if (standard === 'in') return classifyInAqi(value);
  return classifyEuAqi(value);
}

export function getDominantPollutant(metrics: AirQualityMetrics): {
  label: string;
  value: number;
  ratio: number;
} {
  const candidates = [
    { label: 'PM2.5', value: metrics.pm25, ratio: metrics.pm25 / WHO_GUIDELINES.pm25.limit },
    { label: 'PM10', value: metrics.pm10, ratio: metrics.pm10 / WHO_GUIDELINES.pm10.limit },
    { label: 'O₃', value: metrics.o3, ratio: metrics.o3 / WHO_GUIDELINES.o3.limit },
    { label: 'NO₂', value: metrics.no2, ratio: metrics.no2 / WHO_GUIDELINES.no2.limit },
    { label: 'SO₂', value: metrics.so2, ratio: metrics.so2 / WHO_GUIDELINES.so2.limit },
  ];
  candidates.sort((a, b) => b.ratio - a.ratio);
  return candidates[0];
}

export function formatCoordinates(lat: number, lon: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}°${latDir}, ${Math.abs(lon).toFixed(2)}°${lonDir}`;
}

export function formatCityLocalTime(timezone?: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: timezone || 'UTC',
    }).format(new Date());
  } catch {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'UTC',
    }).format(new Date());
  }
}

export function buildCityId(city: Pick<CityGeo, 'name' | 'latitude' | 'longitude'>): string {
  const slug = city.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${slug}-${city.latitude.toFixed(2)}-${city.longitude.toFixed(2)}`;
}

export type EnvironmentMood = 'greenery' | 'semi-danger' | 'danger';

export function getEnvironmentMood(usAqi: number): EnvironmentMood {
  if (usAqi < 50) return 'greenery';
  if (usAqi <= 100) return 'semi-danger';
  return 'danger';
}
