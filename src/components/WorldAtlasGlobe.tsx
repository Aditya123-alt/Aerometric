import { useEffect, useMemo, useRef, useState } from 'react';
import { geoGraticule10, geoNaturalEarth1, geoOrthographic, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import countriesAtlas from 'world-atlas/countries-110m.json';
import { Globe, Map as MapIcon, RotateCcw } from 'lucide-react';
import type { AqiStandard, CityAqiRecord, CityGeo } from '../types/aqi';
import { AQI_CLASSIFICATIONS, classifyAqi, getDisplayAqiValue, getStandardLabel } from '../utils/aqi';

interface WorldAtlasGlobeProps {
  records: CityAqiRecord[];
  selectedCityId: string | null;
  standard: AqiStandard;
  onSelectCity: (city: CityGeo) => void;
  compact?: boolean;
}

type ProjectionMode = 'globe' | 'flat';

export function WorldAtlasGlobe({
  records,
  selectedCityId,
  standard,
  onSelectCity,
  compact = false,
}: WorldAtlasGlobeProps) {
  const [mode, setMode] = useState<ProjectionMode>('globe');
  const [rotation, setRotation] = useState<[number, number, number]>([-15, -22, 0]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const dragState = useRef<{ active: boolean; x: number; y: number; rot: [number, number, number] }>({
    active: false,
    x: 0,
    y: 0,
    rot: [-15, -22, 0],
  });

  // Smoothly orient globe toward newly selected city
  useEffect(() => {
    if (!selectedCityId || mode !== 'globe') return;
    const target = records.find((r) => r.city.id === selectedCityId);
    if (!target) return;
    setRotation([
      -target.city.longitude,
      Math.max(-60, Math.min(60, -target.city.latitude * 0.72)),
      0,
    ]);
  }, [selectedCityId, mode]); // intentionally omit records so refresh doesn't yank user's drag

  const landGeo = useMemo(() => {
    return feature(countriesAtlas, countriesAtlas.objects.countries);
  }, []);

  const graticule = useMemo(() => geoGraticule10(), []);

  const width = compact ? 520 : 880;
  const height = compact ? 420 : 500;

  const projection = useMemo(() => {
    if (mode === 'globe') {
      return geoOrthographic()
        .scale(compact ? 182 : 218)
        .translate([width / 2, height / 2])
        .rotate(rotation)
        .clipAngle(90);
    }
    return geoNaturalEarth1()
      .scale(compact ? 96 : 162)
      .translate([width / 2, height / 2 + 12]);
  }, [mode, rotation, width, height, compact]);

  const pathGenerator = useMemo(() => geoPath(projection), [projection]);

  const projectedMarkers = useMemo(() => {
    return records
      .map((rec) => {
        // Check visibility on orthographic front hemisphere
        if (mode === 'globe') {
          const centerLon = -rotation[0];
          const centerLat = -rotation[1];
          const toRad = Math.PI / 180;
          const dLon = (rec.city.longitude - centerLon) * toRad;
          const lat1 = centerLat * toRad;
          const lat2 = rec.city.latitude * toRad;
          const cosC =
            Math.sin(lat1) * Math.sin(lat2) +
            Math.cos(lat1) * Math.cos(lat2) * Math.cos(dLon);
          if (cosC < 0.02) return null;
        }

        const coords = projection([rec.city.longitude, rec.city.latitude]);
        if (!coords) return null;

        const aqi = getDisplayAqiValue(rec.current, standard);
        const tier = classifyAqi(aqi, standard);

        return {
          record: rec,
          x: coords[0],
          y: coords[1],
          aqi,
          tier,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [records, projection, mode, rotation, standard]);

  const hoveredMarker = projectedMarkers.find((m) => m.record.city.id === hoveredId) ?? null;

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (mode !== 'globe') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragState.current = {
      active: true,
      x: e.clientX,
      y: e.clientY,
      rot: rotation,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragState.current.active || mode !== 'globe') return;
    const dx = e.clientX - dragState.current.x;
    const dy = e.clientY - dragState.current.y;
    const sensitivity = 0.32;
    setRotation([
      dragState.current.rot[0] + dx * sensitivity,
      Math.max(-65, Math.min(65, dragState.current.rot[1] - dy * sensitivity)),
      0,
    ]);
  };

  const handlePointerUp = () => {
    dragState.current.active = false;
  };

  const legendTiers = [
    AQI_CLASSIFICATIONS.good,
    AQI_CLASSIFICATIONS.moderate,
    AQI_CLASSIFICATIONS.sensitive,
    AQI_CLASSIFICATIONS.unhealthy,
    AQI_CLASSIFICATIONS.veryUnhealthy,
  ];

  return (
    <section className="glass-panel rounded-3xl p-6 flex flex-col justify-between">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Global Atmospheric Atlas
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {mode === 'globe'
              ? 'Drag to rotate globe · Click any city beacon to inspect'
              : 'Equirectangular view · Click any city beacon to inspect'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="glass-panel-soft inline-flex items-center gap-1 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setMode('globe')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'globe'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Globe</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('flat')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'flat'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Flat Atlas</span>
            </button>
          </div>

          {mode === 'globe' && (
            <button
              type="button"
              onClick={() => setRotation([-15, -22, 0])}
              aria-label="Reset globe orientation"
              className="glass-panel-soft rounded-xl p-2 text-slate-600 hover:text-slate-950 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="relative mt-4 flex items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-b from-sky-50/60 to-teal-50/40 border border-white/70">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className={`w-full h-auto select-none ${
            mode === 'globe' ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
          }`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <defs>
            <radialGradient id="globeSphereFill" cx="38%" cy="34%" r="68%">
              <stop offset="0%" stopColor="#F8FCFE" />
              <stop offset="65%" stopColor="#E1EEF4" />
              <stop offset="100%" stopColor="#CFE2EC" />
            </radialGradient>
          </defs>

          {mode === 'globe' && (
            <circle
              cx={width / 2}
              cy={height / 2}
              r={compact ? 182 : 218}
              fill="url(#globeSphereFill)"
              stroke="rgba(15, 23, 42, 0.1)"
              strokeWidth="1"
            />
          )}

          {/* Graticule grid */}
          <path
            d={pathGenerator(graticule) ?? ''}
            fill="none"
            stroke="rgba(15, 23, 42, 0.05)"
            strokeWidth="0.7"
          />

          {/* Landmasses */}
          <path
            d={pathGenerator(landGeo) ?? ''}
            fill="rgba(255, 255, 255, 0.88)"
            stroke="rgba(100, 116, 139, 0.28)"
            strokeWidth="0.7"
          />

          {/* Live city AQI beacons */}
          {projectedMarkers.map((marker) => {
            const isSelected = marker.record.city.id === selectedCityId;
            const isHovered = marker.record.city.id === hoveredId;

            return (
              <g
                key={marker.record.city.id}
                transform={`translate(${marker.x}, ${marker.y})`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredId(marker.record.city.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectCity(marker.record.city);
                }}
              >
                {isSelected && (
                  <circle
                    r={14}
                    fill={marker.tier.ringColor}
                    fillOpacity="0.16"
                    stroke={marker.tier.ringColor}
                    strokeWidth="1.2"
                  />
                )}
                <circle
                  r={isSelected || isHovered ? 6.5 : 4.5}
                  fill={marker.tier.ringColor}
                  stroke="#FFFFFF"
                  strokeWidth="1.6"
                />
                {(!compact || isSelected || isHovered) && (
                  <text
                    y={-10}
                    textAnchor="middle"
                    className="fill-slate-800 text-[10px] font-medium pointer-events-none"
                    style={{ paintOrder: 'stroke', stroke: 'rgba(255,255,255,0.85)', strokeWidth: 3 }}
                  >
                    {marker.record.city.name}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Clean hover overlay */}
        {hoveredMarker && (
          <div className="pointer-events-none absolute left-4 bottom-4 glass-panel rounded-xl px-3.5 py-2 text-xs">
            <div className="font-semibold text-slate-900">
              {hoveredMarker.record.city.name}, {hoveredMarker.record.city.country}
            </div>
            <div className="mt-0.5 flex items-center gap-2 font-mono tabular-nums text-slate-600">
              <span className="font-semibold text-slate-900">
                {hoveredMarker.aqi} {getStandardLabel(standard)}
              </span>
              <span aria-hidden="true">·</span>
              <span className={hoveredMarker.tier.textClass}>{hoveredMarker.tier.label}</span>
            </div>
          </div>
        )}
      </div>

      {/* Explicit semantic legend (text + color) */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-900/6 pt-3.5 text-[11px] text-slate-600">
        {legendTiers.map((tier) => (
          <div key={tier.key} className="flex items-center gap-1.5 whitespace-nowrap">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
              style={{ backgroundColor: tier.ringColor }}
              aria-hidden="true"
            />
            <span className="font-medium text-slate-700">{tier.shortLabel}</span>
            <span className="font-mono text-slate-400 tabular-nums">{tier.rangeText}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
