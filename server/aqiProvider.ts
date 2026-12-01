import type { AirQualityMetrics, HourlyPoint } from '../src/types/aqi.ts';
import { computeIndianNaqi, computeUsAqi2024 } from '../src/utils/aqi.ts';

const OPEN_METEO_AQI_BASE = 'https://air-quality-api.open-meteo.com/v1/air-quality';

const CURRENT_FIELDS = [
  'us_aqi',
  'european_aqi',
  'pm2_5',
  'pm10',
  'nitrogen_dioxide',
  'ozone',
  'sulphur_dioxide',
  'carbon_monoxide',
  'uv_index',
  'dust',
  'aerosol_optical_depth',
].join(',');

const HOURLY_FIELDS = [
  'us_aqi',
  'european_aqi',
  'pm2_5',
  'pm10',
  'ozone',
  'nitrogen_dioxide',
].join(',');

interface OpenMeteoCurrent {
  time?: string;
  us_aqi?: number | null;
  european_aqi?: number | null;
  pm2_5?: number | null;
  pm10?: number | null;
  nitrogen_dioxide?: number | null;
  ozone?: number | null;
  sulphur_dioxide?: number | null;
  carbon_monoxide?: number | null;
  uv_index?: number | null;
  dust?: number | null;
  aerosol_optical_depth?: number | null;
}

export interface OpenMeteoPayload {
  latitude: number;
  longitude: number;
  elevation?: number;
  timezone?: string;
  current?: OpenMeteoCurrent;
  hourly?: {
    time: string[];
    us_aqi?: (number | null)[];
    european_aqi?: (number | null)[];
    pm2_5?: (number | null)[];
    pm10?: (number | null)[];
    ozone?: (number | null)[];
    nitrogen_dioxide?: (number | null)[];
  };
}

interface GroundStationOverride {
  usAqi?: number;
  inAqi?: number;
  pm25?: number;
  pm10?: number;
  o3?: number;
  no2?: number;
  so2?: number;
  co?: number;
  observedAt?: string;
  sourceLabel: string;
  stationName?: string;
}

const CACHE_TTL_MS = 3 * 60 * 1000;
const stationCache = new Map<string, { expiresAt: number; value: GroundStationOverride | null }>();

function cacheKey(lat: number, lon: number): string {
  return `${lat.toFixed(2)},${lon.toFixed(2)}`;
}

async function fetchAqiInStation(lat: number, lon: number): Promise<GroundStationOverride | null> {
  const apiKey = process.env.AQI_IN_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const params = new URLSearchParams({
      lat: lat.toFixed(4),
      lon: lon.toFixed(4),
    });
    const res = await fetch(`https://apiserver.aqi.in/api/v1/getLocation?${params.toString()}`, {
      headers: {
        'x-api-key': apiKey,
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;

    const json = (await res.json()) as Record<string, unknown>;
    const data = (json.data ?? json) as Record<string, unknown>;
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

    const usAqi = num(data.aqi) ?? num(data.us_aqi);
    const inAqi = num(data.in_aqi) ?? num(data.naqi);
    const pm25 = num(data.pm25) ?? num(data.pm2_5);
    const pm10 = num(data.pm10);

    if (usAqi === undefined && inAqi === undefined && pm25 === undefined) {
      return null;
    }

    return {
      usAqi,
      inAqi,
      pm25,
      pm10,
      o3: num(data.o3) ?? num(data.ozone),
      no2: num(data.no2),
      so2: num(data.so2),
      co: num(data.co),
      observedAt: typeof data.updated_at === 'string' ? data.updated_at : undefined,
      sourceLabel: 'AQI.in Live Station',
      stationName:
        typeof data.location === 'string'
          ? data.location
          : typeof data.city === 'string'
            ? data.city
            : undefined,
    };
  } catch {
    return null;
  }
}

async function fetchWaqiStation(lat: number, lon: number): Promise<GroundStationOverride | null> {
  const token = process.env.WAQI_API_TOKEN?.trim();
  if (!token) return null;

  try {
    const url = `https://api.waqi.info/feed/geo:${lat.toFixed(4)};${lon.toFixed(4)}/?token=${encodeURIComponent(token)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;

    const json = (await res.json()) as {
      status?: string;
      data?: {
        aqi?: number | string;
        city?: { name?: string };
        time?: { iso?: string };
      };
    };

    if (json.status !== 'ok' || !json.data) return null;
    const rawAqi = Number(json.data.aqi);
    if (!Number.isFinite(rawAqi) || rawAqi < 0) return null;

    return {
      usAqi: Math.round(rawAqi),
      observedAt: json.data.time?.iso,
      sourceLabel: 'WAQI Ground Station',
      stationName: json.data.city?.name,
    };
  } catch {
    return null;
  }
}

async function getGroundStationOverride(
  lat: number,
  lon: number,
): Promise<GroundStationOverride | null> {
  const hasAnyStationKey = Boolean(
    process.env.AQI_IN_API_KEY?.trim() || process.env.WAQI_API_TOKEN?.trim(),
  );
  if (!hasAnyStationKey) return null;

  const key = cacheKey(lat, lon);
  const cached = stationCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  let result = await fetchAqiInStation(lat, lon);
  if (!result) {
    result = await fetchWaqiStation(lat, lon);
  }

  stationCache.set(key, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    value: result,
  });

  return result;
}

export function buildMetrics(
  raw?: OpenMeteoCurrent,
  station?: GroundStationOverride | null,
): AirQualityMetrics {
  const pm25 = station?.pm25 ?? raw?.pm2_5 ?? 0;
  const pm10 = station?.pm10 ?? raw?.pm10 ?? 0;
  const o3 = station?.o3 ?? raw?.ozone ?? 0;
  const no2 = station?.no2 ?? raw?.nitrogen_dioxide ?? 0;
  const so2 = station?.so2 ?? raw?.sulphur_dioxide ?? 0;
  const co = station?.co ?? raw?.carbon_monoxide ?? 0;

  const computedUsAqi = computeUsAqi2024({ pm25, pm10, o3, no2, so2, co });
  const computedInAqi = computeIndianNaqi({ pm25, pm10, o3, no2, so2, co });

  const usAqi =
    station?.usAqi !== undefined
      ? Math.round(station.usAqi)
      : computedUsAqi > 0
        ? computedUsAqi
        : Math.round(raw?.us_aqi ?? 0);

  const inAqi =
    station?.inAqi !== undefined
      ? Math.round(station.inAqi)
      : computedInAqi > 0
        ? computedInAqi
        : usAqi;

  return {
    usAqi,
    inAqi,
    euAqi: Math.round(raw?.european_aqi ?? 0),
    pm25,
    pm10,
    no2,
    o3,
    so2,
    co,
    uvIndex: raw?.uv_index ?? 0,
    dust: raw?.dust ?? 0,
    aod: raw?.aerosol_optical_depth ?? 0,
    observedAt: station?.observedAt ?? raw?.time ?? new Date().toISOString(),
    sourceLabel: station?.sourceLabel ?? 'Open-Meteo CAMS · EPA 2024',
    stationName: station?.stationName,
  };
}

export async function fetchServerBatchAqi(
  coords: Array<{ latitude: number; longitude: number }>,
): Promise<
  Array<{
    elevation?: number;
    timezone?: string;
    current: AirQualityMetrics;
  }>
> {
  if (coords.length === 0) return [];

  const lats = coords.map((c) => c.latitude.toFixed(4)).join(',');
  const lons = coords.map((c) => c.longitude.toFixed(4)).join(',');

  const params = new URLSearchParams({
    latitude: lats,
    longitude: lons,
    current: CURRENT_FIELDS,
    timezone: 'auto',
  });

  const response = await fetch(`${OPEN_METEO_AQI_BASE}?${params.toString()}`, {
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    throw new Error('Failed to load live atmospheric telemetry.');
  }

  const json = await response.json();
  const list: OpenMeteoPayload[] = Array.isArray(json) ? json : [json];

  const stationOverrides = await Promise.all(
    coords.map((c) => getGroundStationOverride(c.latitude, c.longitude)),
  );

  return coords.map((_, idx) => {
    const payload = list[idx];
    return {
      elevation: payload?.elevation,
      timezone: payload?.timezone,
      current: buildMetrics(payload?.current, stationOverrides[idx]),
    };
  });
}

export async function fetchServerDetailedAqi(latitude: number, longitude: number): Promise<{
  elevation?: number;
  timezone?: string;
  current: AirQualityMetrics;
  hourly: HourlyPoint[];
}> {
  const params = new URLSearchParams({
    latitude: latitude.toFixed(4),
    longitude: longitude.toFixed(4),
    current: CURRENT_FIELDS,
    hourly: HOURLY_FIELDS,
    past_days: '1',
    forecast_days: '2',
    timezone: 'auto',
  });

  const [omRes, station] = await Promise.all([
    fetch(`${OPEN_METEO_AQI_BASE}?${params.toString()}`, {
      signal: AbortSignal.timeout(10000),
    }),
    getGroundStationOverride(latitude, longitude),
  ]);

  if (!omRes.ok) {
    throw new Error('Failed to load detailed atmospheric telemetry.');
  }

  const payload = (await omRes.json()) as OpenMeteoPayload;
  const hourly: HourlyPoint[] = [];

  if (payload.hourly?.time) {
    const len = payload.hourly.time.length;
    for (let i = 0; i < len; i += 1) {
      const pm25 = payload.hourly.pm2_5?.[i] ?? 0;
      const pm10 = payload.hourly.pm10?.[i] ?? 0;
      const o3 = payload.hourly.ozone?.[i] ?? 0;
      const no2 = payload.hourly.nitrogen_dioxide?.[i] ?? 0;

      const computedUs = computeUsAqi2024({ pm25, pm10, o3, no2 });
      const computedIn = computeIndianNaqi({ pm25, pm10, o3, no2 });

      hourly.push({
        time: payload.hourly.time[i],
        usAqi: computedUs > 0 ? computedUs : Math.round(payload.hourly.us_aqi?.[i] ?? 0),
        inAqi: computedIn,
        euAqi: Math.round(payload.hourly.european_aqi?.[i] ?? 0),
        pm25,
        pm10,
        o3,
        no2,
      });
    }
  }

  return {
    elevation: payload.elevation,
    timezone: payload.timezone,
    current: buildMetrics(payload.current, station),
    hourly,
  };
}
