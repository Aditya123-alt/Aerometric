export type AqiStandard = 'us' | 'in' | 'eu';

export type Continent = 'Asia' | 'Europe' | 'Americas' | 'Africa' | 'Oceania';

export type AqiTierKey =
  | 'good'
  | 'moderate'
  | 'sensitive'
  | 'unhealthy'
  | 'veryUnhealthy'
  | 'hazardous';

export interface CityGeo {
  id: string;
  name: string;
  country: string;
  admin1?: string;
  placeType?: string;
  continent?: Continent;
  latitude: number;
  longitude: number;
  elevation?: number;
  population?: number;
  timezone?: string;
  isPinned?: boolean;
}

export interface AirQualityMetrics {
  usAqi: number;
  inAqi: number;
  euAqi: number;
  pm25: number;
  pm10: number;
  no2: number;
  o3: number;
  so2: number;
  co: number;
  uvIndex: number;
  dust: number;
  aod: number;
  observedAt: string;
  sourceLabel?: string;
  stationName?: string;
}

export interface HourlyPoint {
  time: string;
  usAqi: number;
  inAqi: number;
  euAqi: number;
  pm25: number;
  pm10: number;
  o3: number;
  no2: number;
}

export interface CityAqiRecord {
  city: CityGeo;
  current: AirQualityMetrics;
  hourly?: HourlyPoint[];
}

export interface AqiClassification {
  key: AqiTierKey;
  label: string;
  shortLabel: string;
  rangeText: string;
  accentHex: string;
  textClass: string;
  softBgClass: string;
  ringColor: string;
  outdoorAdvice: string;
  ventilationAdvice: string;
  sensitiveAdvice: string;
}
