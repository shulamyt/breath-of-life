import { geoBoxOfRect, mosaicAffine, pickZoom } from '../domain/geo';
import { demHeightAt, type DemData } from '../domain/terrain';
import { AERIAL_TILES, buildMosaic, DEM_TILES } from '../domain/tiles';
import { osmBBoxForRect, osmBuildingsQuery, osmToBuildings, type OsmElement } from '../domain/osm';
import { boundsOf } from '../domain/polygon';
import type { Rect } from '../domain/types';
import { allPlanBounds, useStore, type TerrainLayer } from './store';

const PAD_AERIAL = 50;
const PAD_OSM = 150;
const OSM_MAX_AREA = 4e6;

/** מלבן התוכנית הנוכחית (כל החלקות). */
function drawingRect(): Rect | null {
  const b = allPlanBounds(useStore.getState().plan);
  return b;
}

/** טוען תצ"א וגבהים לכל השרטוט ומציג אותם כרקע ובתלת-מימד. */
export async function loadAerial(): Promise<void> {
  const s = useStore.getState();
  const geo = s.geo;
  const rect = drawingRect();
  if (!geo || !rect) throw new Error('צריך עוגן גיאוגרפי ושרטוט');
  const bb = geoBoxOfRect(geo, {
    x0: rect.x0 - PAD_AERIAL,
    y0: rect.y0 - PAD_AERIAL,
    x1: rect.x1 + PAD_AERIAL,
    y1: rect.y1 + PAD_AERIAL,
  });
  const zA = pickZoom(bb, 19, 10);
  const aerial = await buildMosaic(bb, zA, AERIAL_TILES);
  const zD = pickZoom(bb, 15, 8);
  const demMosaic = await buildMosaic(bb, zD, DEM_TILES);
  const data = demMosaic.canvas.getContext('2d')?.getImageData(0, 0, demMosaic.W, demMosaic.H).data;
  if (!data) throw new Error('הדפדפן לא מאפשר קריאת גבהים');
  const dem: DemData = { z: demMosaic.z, W: demMosaic.W, H: demMosaic.H, px0: demMosaic.px0, py0: demMosaic.py0, data };
  const A = mosaicAffine(geo, aerial);
  const anchor = geo.pts[0]!;
  const h0 = demHeightAt(dem, geo, anchor.ax, anchor.ay);
  const terrain: TerrainLayer = { dem, A, aW: aerial.W, aH: aerial.H, aerialCanvas: aerial.canvas, h0 };
  useStore.setState({
    terrain,
    image: { el: aerial.canvas, w: aerial.W, h: aerial.H, blob: null },
    bg: { img: aerial.canvas, A, opacity: s.bg?.opacity ?? 0.6, src: 'mosaic' },
    calib: null,
    status: 'תצ"א וטופוגרפיה נטענו',
  });
}

/** טוען מבנים מ-OpenStreetMap לאזור המבנים (או לכל השרטוט). */
export async function loadOsm(): Promise<number> {
  const s = useStore.getState();
  const geo = s.geo;
  if (!geo) throw new Error('צריך עוגן גיאוגרפי');
  const rect = s.buildings.length > 0 ? boundsOfBuildings() : drawingRect();
  if (!rect) throw new Error('אין שרטוט');
  const pad = s.buildings.length > 0 ? PAD_OSM : 0;
  const bb = osmBBoxForRect(geo, rect, pad);
  const area = (rect.x1 - rect.x0 + 2 * pad) * (rect.y1 - rect.y0 + 2 * pad);
  if (area > OSM_MAX_AREA && !window.confirm(`האזור גדול (כ-${(area / 1e6).toFixed(1)} קמ"ר) וההורדה עשויה להיות כבדה. להמשיך?`)) {
    return 0;
  }
  const url = `https://overpass-api.de/api/interpreter?${new URLSearchParams({ data: osmBuildingsQuery(bb) }).toString()}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`שרת OSM החזיר שגיאה ${res.status}`);
  const json = (await res.json()) as { elements?: OsmElement[] };
  const terrain = s.terrain;
  const baseAt = (x: number, y: number): number => (terrain ? demHeightAt(terrain.dem, geo, x, y) - terrain.h0 : 0);
  const list = osmToBuildings(json.elements ?? [], geo, s.osmFloors, baseAt);
  useStore.setState({ osm: list, status: `נטענו ${list.length} מבנים מ-OpenStreetMap (© OSM contributors, ODbL)` });
  return list.length;
}

/** תיבה שמכסה את כל המבנים של המשתמשת. */
function boundsOfBuildings(): Rect | null {
  const s = useStore.getState();
  const pts = s.buildings.flatMap((b) => s.plan[b.poly]?.pts ?? []);
  if (pts.length === 0) return null;
  return boundsOf(pts);
}

