import { relations } from 'drizzle-orm';
import {
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const savedCities = pgTable(
  'saved_cities',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    cityId: text('city_id').notNull(),
    name: text('name').notNull(),
    country: text('country').notNull(),
    admin1: text('admin1'),
    continent: text('continent'),
    latitude: doublePrecision('latitude').notNull(),
    longitude: doublePrecision('longitude').notNull(),
    elevation: doublePrecision('elevation'),
    timezone: text('timezone'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('saved_cities_user_city_idx').on(table.userId, table.cityId),
  ],
);

export const aqiSnapshots = pgTable('aqi_snapshots', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  cityId: text('city_id').notNull(),
  cityName: text('city_name').notNull(),
  country: text('country').notNull(),
  usAqi: integer('us_aqi').notNull(),
  euAqi: integer('eu_aqi').notNull(),
  pm25: doublePrecision('pm25').notNull(),
  pm10: doublePrecision('pm10').notNull(),
  o3: doublePrecision('o3').notNull(),
  no2: doublePrecision('no2').notNull(),
  notes: text('notes'),
  recordedAt: timestamp('recorded_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  savedCities: many(savedCities),
  aqiSnapshots: many(aqiSnapshots),
}));

export const savedCitiesRelations = relations(savedCities, ({ one }) => ({
  user: one(users, {
    fields: [savedCities.userId],
    references: [users.id],
  }),
}));

export const aqiSnapshotsRelations = relations(aqiSnapshots, ({ one }) => ({
  user: one(users, {
    fields: [aqiSnapshots.userId],
    references: [users.id],
  }),
}));
