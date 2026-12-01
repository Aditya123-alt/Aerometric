import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { aqiSnapshots, savedCities, users } from './schema.ts';

export interface SavedCityInput {
  cityId: string;
  name: string;
  country: string;
  admin1?: string;
  continent?: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  timezone?: string;
}

export interface AqiSnapshotInput {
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
}

export async function getOrCreateUser(uid: string, email: string, displayName?: string) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          ...(displayName ? { displayName } : {}),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database query failed in getOrCreateUser:', error);
    throw new Error('Unable to sync user account. Please try again later.', { cause: error });
  }
}

export async function getUserSavedCities(userId: number) {
  try {
    return await db
      .select()
      .from(savedCities)
      .where(eq(savedCities.userId, userId))
      .orderBy(desc(savedCities.createdAt));
  } catch (error) {
    console.error('Database query failed in getUserSavedCities:', error);
    throw new Error('Unable to load saved cities. Please try again later.', { cause: error });
  }
}

export async function upsertSavedCity(userId: number, city: SavedCityInput) {
  try {
    const result = await db
      .insert(savedCities)
      .values({
        userId,
        cityId: city.cityId,
        name: city.name,
        country: city.country,
        admin1: city.admin1 ?? null,
        continent: city.continent ?? null,
        latitude: city.latitude,
        longitude: city.longitude,
        elevation: city.elevation ?? null,
        timezone: city.timezone ?? null,
      })
      .onConflictDoUpdate({
        target: [savedCities.userId, savedCities.cityId],
        set: {
          name: city.name,
          country: city.country,
          admin1: city.admin1 ?? null,
          continent: city.continent ?? null,
          elevation: city.elevation ?? null,
          timezone: city.timezone ?? null,
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database query failed in upsertSavedCity:', error);
    throw new Error('Unable to save city. Please try again later.', { cause: error });
  }
}

export async function deleteSavedCity(userId: number, cityId: string) {
  try {
    await db
      .delete(savedCities)
      .where(and(eq(savedCities.userId, userId), eq(savedCities.cityId, cityId)));
  } catch (error) {
    console.error('Database query failed in deleteSavedCity:', error);
    throw new Error('Unable to remove saved city. Please try again later.', { cause: error });
  }
}

export async function getUserSnapshots(userId: number) {
  try {
    return await db
      .select()
      .from(aqiSnapshots)
      .where(eq(aqiSnapshots.userId, userId))
      .orderBy(desc(aqiSnapshots.recordedAt))
      .limit(50);
  } catch (error) {
    console.error('Database query failed in getUserSnapshots:', error);
    throw new Error('Unable to load saved readings. Please try again later.', { cause: error });
  }
}

export async function createAqiSnapshot(userId: number, snapshot: AqiSnapshotInput) {
  try {
    const result = await db
      .insert(aqiSnapshots)
      .values({
        userId,
        cityId: snapshot.cityId,
        cityName: snapshot.cityName,
        country: snapshot.country,
        usAqi: Math.round(snapshot.usAqi),
        euAqi: Math.round(snapshot.euAqi),
        pm25: snapshot.pm25,
        pm10: snapshot.pm10,
        o3: snapshot.o3,
        no2: snapshot.no2,
        notes: snapshot.notes ?? null,
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database query failed in createAqiSnapshot:', error);
    throw new Error('Unable to save AQI reading. Please try again later.', { cause: error });
  }
}

export async function deleteAqiSnapshot(userId: number, snapshotId: number) {
  try {
    await db
      .delete(aqiSnapshots)
      .where(and(eq(aqiSnapshots.id, snapshotId), eq(aqiSnapshots.userId, userId)));
  } catch (error) {
    console.error('Database query failed in deleteAqiSnapshot:', error);
    throw new Error('Unable to delete saved reading. Please try again later.', { cause: error });
  }
}
