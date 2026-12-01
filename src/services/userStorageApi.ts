import type { CityGeo, Continent } from '../types/aqi';

export interface SavedSnapshotRecord {
  id: number;
  cityId: string;
  cityName: string;
  country: string;
  usAqi: number;
  euAqi: number;
  pm25: number;
  pm10: number;
  o3: number;
  no2: number;
  notes: string | null;
  recordedAt: string;
}

interface ApiSavedCityRow {
  cityId: string;
  name: string;
  country: string;
  admin1: string | null;
  continent: string | null;
  latitude: number;
  longitude: number;
  elevation: number | null;
  timezone: string | null;
}

export async function fetchUserSavedCities(token: string): Promise<CityGeo[]> {
  const res = await fetch('/api/saved-cities', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error('Unable to load your saved cities.');
  }
  const data = (await res.json()) as { cities: ApiSavedCityRow[] };
  return (data.cities ?? []).map((row) => ({
    id: row.cityId,
    name: row.name,
    country: row.country,
    admin1: row.admin1 ?? undefined,
    continent: (row.continent as Continent | null) ?? undefined,
    latitude: row.latitude,
    longitude: row.longitude,
    elevation: row.elevation ?? undefined,
    timezone: row.timezone ?? undefined,
    isPinned: true,
  }));
}

export async function saveUserCity(token: string, city: CityGeo): Promise<void> {
  const res = await fetch('/api/saved-cities', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      cityId: city.id,
      name: city.name,
      country: city.country,
      admin1: city.admin1,
      continent: city.continent,
      latitude: city.latitude,
      longitude: city.longitude,
      elevation: city.elevation,
      timezone: city.timezone,
    }),
  });
  if (!res.ok) {
    throw new Error('Unable to save city to your account.');
  }
}

export async function removeUserCity(token: string, cityId: string): Promise<void> {
  const res = await fetch(`/api/saved-cities/${encodeURIComponent(cityId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error('Unable to remove saved city.');
  }
}

export async function fetchUserSnapshots(token: string): Promise<SavedSnapshotRecord[]> {
  const res = await fetch('/api/snapshots', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error('Unable to load saved reading logs.');
  }
  const data = (await res.json()) as { snapshots: SavedSnapshotRecord[] };
  return data.snapshots ?? [];
}

export async function createUserSnapshot(
  token: string,
  payload: {
    cityId: string;
    cityName: string;
    country: string;
    usAqi: number;
    euAqi: number;
    pm25: number;
    pm10: number;
    o3: number;
    no2: number;
    notes?: string;
  },
): Promise<SavedSnapshotRecord> {
  const res = await fetch('/api/snapshots', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error('Unable to log reading.');
  }
  const data = (await res.json()) as { snapshot: SavedSnapshotRecord };
  return data.snapshot;
}

export async function deleteUserSnapshot(token: string, snapshotId: number): Promise<void> {
  const res = await fetch(`/api/snapshots/${snapshotId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error('Unable to delete reading.');
  }
}
