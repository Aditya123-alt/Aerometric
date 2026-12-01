import type {
  AirQualityMetrics,
  CityAqiRecord,
  CityGeo,
  Continent,
  HourlyPoint,
} from '../types/aqi';
import { buildCityId, computeIndianNaqi, computeUsAqi2024 } from '../utils/aqi';

const AIR_QUALITY_BASE = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const GEOCODING_BASE = 'https://geocoding-api.open-meteo.com/v1/search';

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

interface OpenMeteoCurrentPayload {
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

interface OpenMeteoSingleResponse {
  latitude: number;
  longitude: number;
  elevation?: number;
  timezone?: string;
  current?: OpenMeteoCurrentPayload;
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

interface GeocodingApiResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  country?: string;
  country_code?: string;
  admin1?: string;
  admin2?: string;
  feature_code?: string;
  population?: number;
  timezone?: string;
}

interface NominatimResult {
  place_id: number;
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
  addresstype?: string;
  type?: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    hamlet?: string;
    suburb?: string;
    county?: string;
    state?: string;
    region?: string;
    country?: string;
  };
}

function classifyFeatureCode(code?: string, population?: number): string {
  if (!code) return 'Place';
  if (code.startsWith('PCLI') || code === 'PCL' || code === 'TERR') return 'Country';
  if (code === 'ADM1' || code === 'ADM1H') return 'State';
  if (code === 'ADM2' || code === 'ADM3' || code === 'ADM4') return 'Region';
  if (code === 'PPLC' || code === 'PPLA' || code === 'PPLA2') return 'City';
  if (code === 'PPL' || code === 'PPLX' || code === 'PPLL') {
    if (population && population >= 100000) return 'City';
    return 'Town';
  }
  return 'Place';
}

function formatNominatimType(addresstype?: string): string {
  if (!addresstype) return 'Place';
  const map: Record<string, string> = {
    country: 'Country',
    state: 'State',
    province: 'State',
    region: 'Region',
    county: 'District',
    city: 'City',
    town: 'Town',
    village: 'Town',
    hamlet: 'Town',
    suburb: 'District',
    municipality: 'Town',
  };
  return map[addresstype.toLowerCase()] || 'Place';
}

function inferContinent(timezone?: string, lat?: number, lon?: number): Continent {
  if (timezone) {
    if (timezone.startsWith('Asia/')) return 'Asia';
    if (timezone.startsWith('Europe/') || timezone.startsWith('Atlantic/Reykjavik')) return 'Europe';
    if (timezone.startsWith('America/')) return 'Americas';
    if (timezone.startsWith('Africa/')) return 'Africa';
    if (timezone.startsWith('Australia/') || timezone.startsWith('Pacific/')) return 'Oceania';
  }
  if (lon !== undefined && lon < -30) return 'Americas';
  if (lat !== undefined && lat < -10 && lon !== undefined && lon > 110) return 'Oceania';
  if (lat !== undefined && lat < 35 && lon !== undefined && lon > -20 && lon < 52) return 'Africa';
  if (lon !== undefined && lon >= 52) return 'Asia';
  return 'Europe';
}

function parseCurrentMetrics(raw?: OpenMeteoCurrentPayload): AirQualityMetrics {
  const pm25 = raw?.pm2_5 ?? 0;
  const pm10 = raw?.pm10 ?? 0;
  const no2 = raw?.nitrogen_dioxide ?? 0;
  const o3 = raw?.ozone ?? 0;
  const so2 = raw?.sulphur_dioxide ?? 0;
  const co = raw?.carbon_monoxide ?? 0;

  const computedUs = computeUsAqi2024({ pm25, pm10, o3, no2, so2, co });
  const computedIn = computeIndianNaqi({ pm25, pm10, o3, no2, so2, co });

  return {
    usAqi: computedUs > 0 ? computedUs : Math.round(raw?.us_aqi ?? 0),
    inAqi: computedIn,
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
    observedAt: raw?.time ?? new Date().toISOString(),
    sourceLabel: 'Open-Meteo CAMS · EPA 2024',
  };
}

export async function searchGlobalCities(query: string, signal?: AbortSignal): Promise<CityGeo[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const parts = trimmed
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  const primaryTerm = parts[0] || trimmed;
  const qualifiers = parts.slice(1).map((q) => q.toLowerCase());

  const params = new URLSearchParams({
    name: primaryTerm,
    count: '24',
    language: 'en',
    format: 'json',
  });

  const seen = new Set<string>();
  const mapped: CityGeo[] = [];

  try {
    const response = await fetch(`${GEOCODING_BASE}?${params.toString()}`, { signal });
    if (response.ok) {
      const data = (await response.json()) as { results?: GeocodingApiResult[] };
      const rawResults = data.results ?? [];

      // If comma qualifiers were entered (e.g., "Austin, Texas"), prioritize matching admin/country
      const scored = rawResults
        .map((item) => {
          const hay = `${item.admin1 ?? ''} ${item.admin2 ?? ''} ${item.country ?? ''}`.toLowerCase();
          const qualifierMatches = qualifiers.filter((q) => hay.includes(q)).length;
          return { item, qualifierMatches };
        })
        .filter((entry) => qualifiers.length === 0 || entry.qualifierMatches > 0 || rawResults.length <= 3)
        .sort((a, b) => b.qualifierMatches - a.qualifierMatches);

      for (const { item } of scored) {
        const placeType = classifyFeatureCode(item.feature_code, item.population);
        const countryLabel =
          item.country || (placeType === 'Country' ? item.name : item.country_code || 'International');
        const city: CityGeo = {
          id: buildCityId({
            name: item.name,
            latitude: item.latitude,
            longitude: item.longitude,
          }),
          name: item.name,
          country: countryLabel,
          admin1: item.admin1 || item.admin2,
          placeType,
          continent: inferContinent(item.timezone, item.latitude, item.longitude),
          latitude: item.latitude,
          longitude: item.longitude,
          elevation: item.elevation,
          population: item.population,
          timezone: item.timezone,
        };

        const dedupeKey = `${city.name.toLowerCase()}|${city.country.toLowerCase()}|${city.admin1?.toLowerCase() ?? ''}`;
        if (!seen.has(dedupeKey)) {
          seen.add(dedupeKey);
          mapped.push(city);
        }
      }
    }
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
  }

  // Fallback / enrich with OpenStreetMap Nominatim for towns, states, counties, or full multi-word queries
  if (mapped.length < 4) {
    try {
      const nomParams = new URLSearchParams({
        q: trimmed,
        format: 'jsonv2',
        addressdetails: '1',
        limit: '10',
        'accept-language': 'en',
      });
      const nomRes = await fetch(`https://nominatim.openstreetmap.org/search?${nomParams.toString()}`, {
        signal,
      });
      if (nomRes.ok) {
        const nomList = (await nomRes.json()) as NominatimResult[];
        for (const item of nomList) {
          const lat = Number(item.lat);
          const lon = Number(item.lon);
          if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;

          const addr = item.address ?? {};
          const displayNameFirst = item.display_name.split(',')[0]?.trim();
          const placeName =
            item.name ||
            addr.city ||
            addr.town ||
            addr.village ||
            addr.state ||
            addr.country ||
            displayNameFirst ||
            trimmed;
          const placeType = formatNominatimType(item.addresstype || item.type);
          const country = addr.country || (placeType === 'Country' ? placeName : 'International');
          const admin1 =
            placeType === 'State'
              ? undefined
              : addr.state || addr.region || addr.county;

          const city: CityGeo = {
            id: buildCityId({ name: placeName, latitude: lat, longitude: lon }),
            name: placeName,
            country,
            admin1,
            placeType,
            continent: inferContinent(undefined, lat, lon),
            latitude: lat,
            longitude: lon,
          };

          const dedupeKey = `${city.name.toLowerCase()}|${city.country.toLowerCase()}|${city.admin1?.toLowerCase() ?? ''}`;
          if (!seen.has(dedupeKey)) {
            seen.add(dedupeKey);
            mapped.push(city);
          }
        }
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw err;
    }
  }

  return mapped.slice(0, 14);
}

export async function fetchBatchCityAqi(cities: CityGeo[]): Promise<CityAqiRecord[]> {
  if (cities.length === 0) return [];

  try {
    const serverRes = await fetch('/api/aqi/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        coords: cities.map((c) => ({ latitude: c.latitude, longitude: c.longitude })),
      }),
    });
    if (serverRes.ok) {
      const data = (await serverRes.json()) as {
        results: Array<{
          elevation?: number;
          timezone?: string;
          current: AirQualityMetrics;
        }>;
      };
      if (Array.isArray(data.results) && data.results.length === cities.length) {
        return cities.map((city, idx) => {
          const item = data.results[idx];
          return {
            city: {
              ...city,
              elevation: city.elevation ?? item.elevation,
              timezone: city.timezone ?? item.timezone,
            },
            current: item.current,
          };
        });
      }
    }
  } catch {
    // Fall back to direct Open-Meteo client query if server route is unavailable
  }

  const lats = cities.map((c) => c.latitude.toFixed(4)).join(',');
  const lons = cities.map((c) => c.longitude.toFixed(4)).join(',');

  const params = new URLSearchParams({
    latitude: lats,
    longitude: lons,
    current: CURRENT_FIELDS,
    timezone: 'auto',
  });

  const response = await fetch(`${AIR_QUALITY_BASE}?${params.toString()}`);
  if (!response.ok) {
    throw new Error('Failed to load live global air quality data.');
  }

  const json = await response.json();
  const list: OpenMeteoSingleResponse[] = Array.isArray(json) ? json : [json];

  return cities.map((city, idx) => {
    const payload = list[idx];
    return {
      city: {
        ...city,
        elevation: city.elevation ?? payload?.elevation,
        timezone: city.timezone ?? payload?.timezone,
      },
      current: parseCurrentMetrics(payload?.current),
    };
  });
}

export async function fetchCityDetailedAqi(city: CityGeo): Promise<CityAqiRecord> {
  try {
    const serverRes = await fetch('/api/aqi/city', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        latitude: city.latitude,
        longitude: city.longitude,
      }),
    });
    if (serverRes.ok) {
      const data = (await serverRes.json()) as {
        elevation?: number;
        timezone?: string;
        current: AirQualityMetrics;
        hourly: HourlyPoint[];
      };
      return {
        city: {
          ...city,
          elevation: city.elevation ?? data.elevation,
          timezone: city.timezone ?? data.timezone,
        },
        current: data.current,
        hourly: data.hourly,
      };
    }
  } catch {
    // Fall back to direct Open-Meteo client query if server route is unavailable
  }

  const params = new URLSearchParams({
    latitude: city.latitude.toFixed(4),
    longitude: city.longitude.toFixed(4),
    current: CURRENT_FIELDS,
    hourly: HOURLY_FIELDS,
    past_days: '1',
    forecast_days: '2',
    timezone: 'auto',
  });

  const response = await fetch(`${AIR_QUALITY_BASE}?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch atmospheric telemetry for ${city.name}.`);
  }

  const payload = (await response.json()) as OpenMeteoSingleResponse;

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
    city: {
      ...city,
      elevation: city.elevation ?? payload.elevation,
      timezone: city.timezone ?? payload.timezone,
    },
    current: parseCurrentMetrics(payload.current),
    hourly,
  };
}

export async function reverseLocateCoordinates(
  latitude: number,
  longitude: number,
): Promise<CityGeo> {
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude.toFixed(
      4,
    )}&longitude=${longitude.toFixed(4)}&localityLanguage=en`;
    const res = await fetch(url);
    if (res.ok) {
      const data = (await res.json()) as {
        city?: string;
        locality?: string;
        principalSubdivision?: string;
        countryName?: string;
        continent?: string;
      };
      const name = data.city || data.locality || data.principalSubdivision || 'Your Location';
      const country = data.countryName || 'Local Coordinates';
      let continent: Continent = inferContinent(undefined, latitude, longitude);
      if (data.continent) {
        if (data.continent.includes('Asia')) continent = 'Asia';
        else if (data.continent.includes('Europe')) continent = 'Europe';
        else if (data.continent.includes('America')) continent = 'Americas';
        else if (data.continent.includes('Africa')) continent = 'Africa';
        else if (data.continent.includes('Oceania') || data.continent.includes('Australia')) {
          continent = 'Oceania';
        }
      }
      return {
        id: buildCityId({ name, latitude, longitude }),
        name,
        country,
        admin1: data.principalSubdivision,
        continent,
        latitude,
        longitude,
      };
    }
  } catch {
    // Fall back gracefully to direct coordinate telemetry
  }

  return {
    id: buildCityId({ name: 'local-station', latitude, longitude }),
    name: 'Local Station',
    country: 'Your Coordinates',
    continent: inferContinent(undefined, latitude, longitude),
    latitude,
    longitude,
  };
}
