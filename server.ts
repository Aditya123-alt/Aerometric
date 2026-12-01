import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  type Content,
  type FunctionDeclaration,
  GoogleGenAI,
  Type,
} from '@google/genai';
import {
  createAqiSnapshot,
  deleteAqiSnapshot,
  deleteSavedCity,
  getUserSavedCities,
  getUserSnapshots,
  upsertSavedCity,
} from './src/db/repository.ts';
import { type AuthRequest, requireAuth } from './src/middleware/auth.ts';
import { fetchServerBatchAqi, fetchServerDetailedAqi } from './server/aqiProvider.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const lookupCityAqiDeclaration: FunctionDeclaration = {
  name: 'lookup_city_aqi',
  description:
    'Fetches real-time air quality index (US AQI, EU AQI) and key pollutants (PM2.5, PM10, Ozone, NO2, SO2, CO, UV, Dust) for any city, town, state, province, or country in the world.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      cityName: {
        type: Type.STRING,
        description:
          'Any city, town, state, or country name to look up, e.g. "Tokyo", "California", "Zermatt, Switzerland", "India".',
      },
    },
    required: ['cityName'],
  },
};

async function fetchLiveCityAqiForTool(placeQuery: string) {
  const trimmed = placeQuery.trim().slice(0, 120);
  const parts = trimmed
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  const primaryTerm = parts[0] || trimmed;
  const qualifiers = parts.slice(1).map((q) => q.toLowerCase());

  const geoParams = new URLSearchParams({
    name: primaryTerm,
    count: '10',
    language: 'en',
    format: 'json',
  });

  let match:
    | {
        name: string;
        country?: string;
        admin1?: string;
        latitude: number;
        longitude: number;
      }
    | undefined;

  const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${geoParams.toString()}`);
  if (geoRes.ok) {
    const geoJson = (await geoRes.json()) as {
      results?: Array<{
        name: string;
        country?: string;
        admin1?: string;
        latitude: number;
        longitude: number;
      }>;
    };
    const results = geoJson.results ?? [];
    if (qualifiers.length > 0) {
      match =
        results.find((r) => {
          const hay = `${r.admin1 ?? ''} ${r.country ?? ''}`.toLowerCase();
          return qualifiers.every((q) => hay.includes(q));
        }) ?? results[0];
    } else {
      match = results[0];
    }
  }

  // Fallback to Nominatim if Open-Meteo missed a small town, state, or multi-word region
  if (!match) {
    const nomParams = new URLSearchParams({
      q: trimmed,
      format: 'jsonv2',
      addressdetails: '1',
      limit: '1',
      'accept-language': 'en',
    });
    const nomRes = await fetch(
      `https://nominatim.openstreetmap.org/search?${nomParams.toString()}`,
      { headers: { 'User-Agent': 'aerometric-air-observatory/1.0' } },
    );
    if (nomRes.ok) {
      const nomList = (await nomRes.json()) as Array<{
        lat: string;
        lon: string;
        name?: string;
        display_name: string;
        address?: { country?: string; state?: string };
      }>;
      const top = nomList[0];
      if (top && Number.isFinite(Number(top.lat)) && Number.isFinite(Number(top.lon))) {
        match = {
          name: top.name || top.display_name.split(',')[0]?.trim() || trimmed,
          country: top.address?.country,
          admin1: top.address?.state,
          latitude: Number(top.lat),
          longitude: Number(top.lon),
        };
      }
    }
  }

  if (!match) {
    return { found: false, message: `No matching location found for "${placeQuery}".` };
  }

  try {
    const detailed = await fetchServerDetailedAqi(match.latitude, match.longitude);
    const c = detailed.current;
    return {
      found: true,
      city: match.name,
      country: match.country ?? '',
      usAqi: Math.round(c.usAqi),
      inAqi: Math.round(c.inAqi),
      euAqi: Math.round(c.euAqi),
      pm25: Number(c.pm25.toFixed(1)),
      pm10: Number(c.pm10.toFixed(1)),
      o3: Number(c.o3.toFixed(1)),
      no2: Number(c.no2.toFixed(1)),
      so2: Number(c.so2.toFixed(1)),
      co: Number(c.co.toFixed(1)),
      uvIndex: Number(c.uvIndex.toFixed(1)),
      dust: Number(c.dust.toFixed(1)),
      sourceLabel: c.sourceLabel,
      stationName: c.stationName,
    };
  } catch {
    return { found: false, message: 'Air quality service temporarily unavailable.' };
  }
}

interface IncomingHistoryItem {
  role: 'user' | 'model';
  text: string;
}

interface AskAgentBody {
  question?: unknown;
  history?: unknown;
  selectedContext?: {
    cityName?: string;
    country?: string;
    usAqi?: number;
    euAqi?: number;
    pm25?: number;
    pm10?: number;
    o3?: number;
    no2?: number;
    so2?: number;
    co?: number;
    uvIndex?: number;
    dust?: number;
    tierLabel?: string;
  };
  globalSnapshot?: {
    trackedCount?: number;
    cleanestCity?: string;
    cleanestAqi?: number;
    highestCity?: string;
    highestAqi?: number;
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // Public live air quality telemetry proxy routes (AQI.in / WAQI / Open-Meteo + EPA 2024 & IN NAQI)
  app.post('/api/aqi/batch', async (req, res) => {
    const rawCoords = (req.body as { coords?: unknown })?.coords;
    if (!Array.isArray(rawCoords) || rawCoords.length === 0 || rawCoords.length > 50) {
      res.status(400).json({ error: 'Provide between 1 and 50 coordinate pairs.' });
      return;
    }

    const coords: Array<{ latitude: number; longitude: number }> = [];
    for (const item of rawCoords) {
      const lat = Number((item as { latitude?: unknown })?.latitude);
      const lon = Number((item as { longitude?: unknown })?.longitude);
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        lat < -90 ||
        lat > 90 ||
        lon < -180 ||
        lon > 180
      ) {
        res.status(400).json({ error: 'Invalid geographic coordinates provided.' });
        return;
      }
      coords.push({ latitude: lat, longitude: lon });
    }

    try {
      const results = await fetchServerBatchAqi(coords);
      res.json({ results });
    } catch (error) {
      res.status(502).json({
        error: (error as Error).message || 'Unable to load live global air quality data.',
      });
    }
  });

  app.post('/api/aqi/city', async (req, res) => {
    const body = (req.body ?? {}) as { latitude?: unknown; longitude?: unknown };
    const lat = Number(body.latitude);
    const lon = Number(body.longitude);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      res.status(400).json({ error: 'Invalid geographic coordinates provided.' });
      return;
    }

    try {
      const result = await fetchServerDetailedAqi(lat, lon);
      res.json(result);
    } catch (error) {
      res.status(502).json({
        error: (error as Error).message || 'Unable to load detailed atmospheric telemetry.',
      });
    }
  });

  // Authenticated user saved cities endpoints
  app.get('/api/saved-cities', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await getUserSavedCities(req.dbUserId!);
      res.json({ cities: rows });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message || 'Failed to load saved cities.' });
    }
  });

  app.post('/api/saved-cities', requireAuth, async (req: AuthRequest, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const cityId = typeof body.cityId === 'string' ? body.cityId.trim().slice(0, 140) : '';
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
    const country = typeof body.country === 'string' ? body.country.trim().slice(0, 120) : '';
    const latitude = typeof body.latitude === 'number' ? body.latitude : Number.NaN;
    const longitude = typeof body.longitude === 'number' ? body.longitude : Number.NaN;

    if (!cityId || !name || !country || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      res.status(400).json({ error: 'Invalid city details provided.' });
      return;
    }

    try {
      const saved = await upsertSavedCity(req.dbUserId!, {
        cityId,
        name,
        country,
        admin1: typeof body.admin1 === 'string' ? body.admin1.trim().slice(0, 120) : undefined,
        continent:
          typeof body.continent === 'string' ? body.continent.trim().slice(0, 40) : undefined,
        latitude,
        longitude,
        elevation: typeof body.elevation === 'number' ? body.elevation : undefined,
        timezone: typeof body.timezone === 'string' ? body.timezone.trim().slice(0, 80) : undefined,
      });
      res.status(201).json({ city: saved });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message || 'Failed to save city.' });
    }
  });

  app.delete('/api/saved-cities/:cityId', requireAuth, async (req: AuthRequest, res) => {
    const cityId = typeof req.params.cityId === 'string' ? req.params.cityId.trim() : '';
    if (!cityId) {
      res.status(400).json({ error: 'City identifier is required.' });
      return;
    }

    try {
      await deleteSavedCity(req.dbUserId!, cityId);
      res.json({ deleted: true });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message || 'Failed to remove saved city.' });
    }
  });

  // Authenticated user AQI reading snapshots endpoints
  app.get('/api/snapshots', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await getUserSnapshots(req.dbUserId!);
      res.json({ snapshots: rows });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message || 'Failed to load reading logs.' });
    }
  });

  app.post('/api/snapshots', requireAuth, async (req: AuthRequest, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const cityId = typeof body.cityId === 'string' ? body.cityId.trim().slice(0, 140) : '';
    const cityName = typeof body.cityName === 'string' ? body.cityName.trim().slice(0, 120) : '';
    const country = typeof body.country === 'string' ? body.country.trim().slice(0, 120) : '';
    const usAqi = typeof body.usAqi === 'number' ? body.usAqi : Number.NaN;
    const euAqi = typeof body.euAqi === 'number' ? body.euAqi : Number.NaN;
    const pm25 = typeof body.pm25 === 'number' ? body.pm25 : Number.NaN;
    const pm10 = typeof body.pm10 === 'number' ? body.pm10 : Number.NaN;
    const o3 = typeof body.o3 === 'number' ? body.o3 : Number.NaN;
    const no2 = typeof body.no2 === 'number' ? body.no2 : Number.NaN;
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 240) : undefined;

    if (
      !cityId ||
      !cityName ||
      !country ||
      !Number.isFinite(usAqi) ||
      !Number.isFinite(euAqi) ||
      !Number.isFinite(pm25) ||
      !Number.isFinite(pm10) ||
      !Number.isFinite(o3) ||
      !Number.isFinite(no2)
    ) {
      res.status(400).json({ error: 'Invalid air quality reading values.' });
      return;
    }

    try {
      const created = await createAqiSnapshot(req.dbUserId!, {
        cityId,
        cityName,
        country,
        usAqi,
        euAqi,
        pm25,
        pm10,
        o3,
        no2,
        notes,
      });
      res.status(201).json({ snapshot: created });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message || 'Failed to log reading.' });
    }
  });

  app.delete('/api/snapshots/:id', requireAuth, async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid reading ID.' });
      return;
    }

    try {
      await deleteAqiSnapshot(req.dbUserId!, id);
      res.json({ deleted: true });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message || 'Failed to delete reading.' });
    }
  });

  // Gemini AI Air Advisor endpoint
  app.post('/api/ask-agent', async (req, res) => {
    const body = (req.body ?? {}) as AskAgentBody;
    const rawQuestion = typeof body.question === 'string' ? body.question.trim() : '';

    if (!rawQuestion) {
      res.status(400).json({ error: 'Please enter a question to ask the Air Advisor.' });
      return;
    }

    if (rawQuestion.length > 1500) {
      res.status(400).json({ error: 'Question is too long. Please keep it under 1500 characters.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    try {
      const ai = getGeminiClient();

      const sanitizedHistory: IncomingHistoryItem[] = Array.isArray(body.history)
        ? body.history
            .filter(
              (item): item is IncomingHistoryItem =>
                Boolean(item) &&
                (item.role === 'user' || item.role === 'model') &&
                typeof item.text === 'string' &&
                item.text.trim().length > 0,
            )
            .slice(-10)
            .map((item) => ({
              role: item.role,
              text: item.text.trim().slice(0, 1500),
            }))
        : [];

      const ctx = body.selectedContext;
      const snap = body.globalSnapshot;

      const contextLines: string[] = [];
      if (ctx?.cityName) {
        contextLines.push(
          `Currently inspected city: ${ctx.cityName}${ctx.country ? `, ${ctx.country}` : ''}.`,
          `Live readings: US AQI ${ctx.usAqi ?? 'N/A'} (${ctx.tierLabel ?? 'N/A'}), EU AQI ${ctx.euAqi ?? 'N/A'}, PM2.5 ${ctx.pm25 ?? 'N/A'} µg/m³, PM10 ${ctx.pm10 ?? 'N/A'} µg/m³, Ozone (O3) ${ctx.o3 ?? 'N/A'} µg/m³, NO2 ${ctx.no2 ?? 'N/A'} µg/m³, SO2 ${ctx.so2 ?? 'N/A'} µg/m³, CO ${ctx.co ?? 'N/A'} µg/m³, UV Index ${ctx.uvIndex ?? 'N/A'}, Dust ${ctx.dust ?? 'N/A'} µg/m³.`,
        );
      }
      if (snap?.trackedCount) {
        contextLines.push(
          `Global watchlist snapshot (${snap.trackedCount} cities): Cleanest tracked is ${snap.cleanestCity} (US AQI ${snap.cleanestAqi}), highest observed is ${snap.highestCity} (US AQI ${snap.highestAqi}).`,
        );
      }

      const systemInstruction = [
        'You are Aerometric Air Advisor, a calm, scientifically grounded atmospheric health and air-quality assistant.',
        'Keep responses concise (usually 2–4 short paragraphs or crisp bullet points), practical, and easy to read.',
        'Reference the live telemetry provided below when answering about the active city, and use the lookup_city_aqi tool whenever the user asks about a different city anywhere in the world.',
        'Explain pollutant numbers clearly against WHO 2021 daily guidelines (PM2.5: 15 µg/m³, PM10: 45 µg/m³, O3: 100 µg/m³, NO2: 25 µg/m³) and US AQI tiers (<50 Good/Clean Greenery, 50–100 Moderate Semi-Danger Caution, >100 Danger/Unhealthy).',
        'Do not use raw HTML. Plain text or clean markdown bullet points are fine.',
        contextLines.length > 0 ? `\nCurrent App Context:\n${contextLines.join('\n')}` : '',
      ].join(' ');

      const contents: Content[] = [
        ...sanitizedHistory.map((h) => ({
          role: h.role,
          parts: [{ text: h.text }],
        })),
        {
          role: 'user',
          parts: [{ text: rawQuestion }],
        },
      ];

      const lookedUpCities: string[] = [];
      let response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents,
        config: {
          systemInstruction,
          tools: [{ functionDeclarations: [lookupCityAqiDeclaration] }],
        },
      });

      let round = 0;
      while (response.functionCalls && response.functionCalls.length > 0 && round < 3) {
        round += 1;
        const previousContent = response.candidates?.[0]?.content;
        if (!previousContent) break;

        contents.push(previousContent);

        const responseParts = [];
        for (const call of response.functionCalls) {
          if (call.name === 'lookup_city_aqi') {
            const cityArg =
              typeof call.args?.cityName === 'string' ? call.args.cityName : '';
            const toolResult = await fetchLiveCityAqiForTool(cityArg);
            if (toolResult.found && toolResult.city) {
              lookedUpCities.push(
                toolResult.country
                  ? `${toolResult.city}, ${toolResult.country}`
                  : toolResult.city,
              );
            }
            responseParts.push({
              functionResponse: {
                id: call.id,
                name: 'lookup_city_aqi',
                response: toolResult,
              },
            });
          }
        }

        if (responseParts.length === 0) break;

        contents.push({
          role: 'user',
          parts: responseParts,
        });

        response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents,
          config: {
            systemInstruction,
            tools: [{ functionDeclarations: [lookupCityAqiDeclaration] }],
          },
        });
      }

      const answer =
        response.text?.trim() ||
        'I was unable to generate an atmospheric summary right now. Please try rephrasing your question.';

      res.json({
        answer,
        lookedUpCities: Array.from(new Set(lookedUpCities)),
      });
    } catch (error) {
      const errObj = error as { status?: number; message?: string };
      const msg = errObj?.message || 'Unable to process your question right now.';
      const status =
        errObj?.status && errObj.status >= 400 && errObj.status < 600
          ? errObj.status
          : 500;

      if (msg.includes('API_KEY_INVALID') || status === 403 || status === 400) {
        res.status(status).json({
          error:
            'Please check your GEMINI_API_KEY configuration in the Settings > Secrets panel.',
        });
        return;
      }

      if (status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Gemini API rate limit reached. Please wait a moment and try again.',
        });
        return;
      }

      res.status(status).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Aerometric server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Aerometric server:', err);
  process.exit(1);
});
