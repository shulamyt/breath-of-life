import type { Building, GeoPoint, OsmBuilding } from './types';

/** קובץ פרויקט שנשמר ונטען ידנית (JSON). */
export interface ProjectFile {
  readonly format: 'massing-project';
  readonly v: 1;
  readonly dxf: string | null;
  readonly scale: number;
  readonly rot: number;
  readonly buildings: readonly Building[];
  readonly bg: { readonly A: unknown; readonly opacity: number } | null;
  readonly geo: { readonly pts: readonly GeoPoint[] } | null;
  readonly osm: readonly OsmBuilding[];
  /** תמונת צילום מסך כ-data URL (או null). */
  readonly image: string | null;
}

export function isProjectFile(v: unknown): v is ProjectFile {
  return typeof v === 'object' && v !== null && (v as { format?: unknown }).format === 'massing-project';
}
