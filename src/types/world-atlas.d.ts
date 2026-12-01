declare module 'world-atlas/countries-110m.json' {
  import type { Topology, GeometryCollection } from 'topojson-specification';
  const atlas: Topology<{
    countries: GeometryCollection;
    land: GeometryCollection;
  }>;
  export default atlas;
}
