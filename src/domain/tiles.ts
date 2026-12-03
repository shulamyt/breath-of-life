import type { GeoBBox } from './types';
import { TILE, tileRange } from './geo';

export type TileUrl = (z: number, x: number, y: number) => string;

/** שירות תצ"א: Esri World Imagery (תצוגה בלבד, עם קרדיט). */
export const AERIAL_TILES: TileUrl = (z, x, y) =>
  `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;

/** שירות גבהים: Terrarium (AWS Open Data). */
export const DEM_TILES: TileUrl = (z, x, y) =>
  `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;

export interface Mosaic {
  readonly canvas: HTMLCanvasElement;
  readonly z: number;
  readonly W: number;
  readonly H: number;
  readonly px0: number;
  readonly py0: number;
}

function loadTile(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => {
      resolve(im);
    };
    im.onerror = () => {
      resolve(null);
    };
    im.src = url;
  });
}

/** מרכיב מוזאיקה מכל האריחים שמכסים את התיבה. */
export async function buildMosaic(bb: GeoBBox, z: number, url: TileUrl): Promise<Mosaic> {
  const r = tileRange(bb, z);
  const nx = r.tx1 - r.tx0 + 1;
  const ny = r.ty1 - r.ty0 + 1;
  const canvas = document.createElement('canvas');
  canvas.width = nx * TILE;
  canvas.height = ny * TILE;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('הדפדפן לא תומך בקנבס');
  const jobs: Promise<void>[] = [];
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      jobs.push(
        loadTile(url(z, r.tx0 + i, r.ty0 + j)).then((im) => {
          if (im) g.drawImage(im, i * TILE, j * TILE);
        }),
      );
    }
  }
  await Promise.all(jobs);
  return { canvas, z, W: canvas.width, H: canvas.height, px0: r.tx0 * TILE, py0: r.ty0 * TILE };
}
