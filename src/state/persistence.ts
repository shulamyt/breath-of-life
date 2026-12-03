import { useStore, type AppState, type BgLayer } from './store';
import type { Building, GeoPoint, OsmBuilding, Affine } from '../domain/types';
import { isProjectFile, type ProjectFile } from '../domain/project';
import { blobToDataUrl, loadImageSource } from './image';

const DB_NAME = 'massing';
const STORE = 'kv';
const KEY = 'project';
const DEBOUNCE_MS = 400;

/** מה שנשמר בדפדפן ובקובץ הפרויקט. תמונות תצ"א ומוזאיקות לא נשמרות. */
export interface Snapshot {
  readonly dxf: string | null;
  readonly scale: number;
  readonly rot: number;
  readonly buildings: readonly Building[];
  readonly image: Blob | null;
  readonly bg: { readonly A: Affine; readonly opacity: number } | null;
  readonly geo: { readonly pts: readonly GeoPoint[] } | null;
  readonly osm: readonly OsmBuilding[];
}

export function takeSnapshot(s: AppState): Snapshot {
  return {
    dxf: s.dxfText,
    scale: s.scale,
    rot: s.rot,
    buildings: s.buildings,
    image: s.image?.blob ?? null,
    bg: s.bg && s.bg.src === 'shot' ? { A: s.bg.A, opacity: s.bg.opacity } : null,
    geo: s.geo ? { pts: s.geo.pts } : null,
    osm: s.osm,
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore(STORE);
    };
    r.onsuccess = () => {
      resolve(r.result);
    };
    r.onerror = () => {
      reject(r.error ?? new Error('IndexedDB לא זמין'));
    };
  });
}

async function dbPut(key: string, val: unknown): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(val, key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('כתיבה נכשלה'));
    };
  });
}

async function dbGet(key: string): Promise<unknown> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const q = tx.objectStore(STORE).get(key);
    q.onsuccess = () => {
      db.close();
      resolve(q.result);
    };
    q.onerror = () => {
      db.close();
      reject(q.error ?? new Error('קריאה נכשלה'));
    };
  });
}

/** האם הערך שנקרא מ-IndexedDB נראה כמו Snapshot. */
export function isSnapshotLike(v: unknown): v is Snapshot {
  return typeof v === 'object' && v !== null && ('dxf' in v || 'image' in v);
}

/** מחליף את מצב הפרויקט מתוך Snapshot. */
export async function applySnapshot(snap: Snapshot): Promise<void> {
  const store = useStore.getState();
  store.setRestoring(true);
  try {
    store.resetProject();
    if (snap.dxf) store.restoreDxf(snap.dxf, snap.scale, snap.rot);
    useStore.setState({ buildings: [...snap.buildings], osm: [...snap.osm], terrain: null });
    if (snap.geo && snap.geo.pts.length >= 3) store.setGeoFromPts(snap.geo.pts);
    if (snap.image) {
      const img = await loadImageSource(snap.image);
      const bg: BgLayer | null = snap.bg ? { img: img.el, A: snap.bg.A, opacity: snap.bg.opacity, src: 'shot' } : null;
      useStore.setState({ image: img, bg });
    }
    store.setStatus(snap.dxf ? 'הפרויקט נטען' : store.status);
  } finally {
    store.setRestoring(false);
    scheduleSave();
  }
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

/** שומר את הפרויקט בדפדפן אחרי השהיה קצרה. */
export function scheduleSave(): void {
  if (useStore.getState().restoring) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    dbPut(KEY, takeSnapshot(useStore.getState()))
      .then(() => {
        useStore.getState().setSaveState('נשמר אוטומטית');
      })
      .catch(() => {
        useStore.getState().setSaveState('השמירה האוטומטית לא זמינה');
      });
  }, DEBOUNCE_MS);
}

/** מאזין לשינויים בנתוני הפרויקט בלבד (לא למבט, להובר או לחלונות). */
export function startAutosave(): () => void {
  let prev = useStore.getState();
  return useStore.subscribe((s) => {
    const changed =
      s.dxfText !== prev.dxfText ||
      s.scale !== prev.scale ||
      s.rot !== prev.rot ||
      s.buildings !== prev.buildings ||
      s.image !== prev.image ||
      s.bg !== prev.bg ||
      s.geo !== prev.geo ||
      s.osm !== prev.osm;
    prev = s;
    if (changed) scheduleSave();
  });
}

/** שחזור בעת פתיחת הדף. שגיאות לא עוצרות את הטעינה. */
export async function restoreFromDb(): Promise<void> {
  try {
    const raw = await dbGet(KEY);
    if (isSnapshotLike(raw)) {
      await applySnapshot(raw);
      useStore.getState().setSaveState('שוחזר הפרויקט השמור');
    }
  } catch {
    useStore.getState().setSaveState('שמירה אוטומטית לא זמינה בדפדפן הזה');
  }
}

/** מחיקת השמירה האוטומטית. */
export async function clearSavedProject(): Promise<void> {
  await dbPut(KEY, null);
}

/** יצירת קובץ פרויקט להורדה (JSON). */
export async function toProjectFile(snap: Snapshot): Promise<ProjectFile> {
  return {
    format: 'massing-project',
    v: 1,
    dxf: snap.dxf,
    scale: snap.scale,
    rot: snap.rot,
    buildings: snap.buildings,
    bg: snap.bg,
    geo: snap.geo,
    osm: snap.osm,
    image: snap.image ? await blobToDataUrl(snap.image) : null,
  };
}

/** קריאת קובץ פרויקט שנפתח ידנית. */
export async function fromProjectFile(file: unknown): Promise<Snapshot> {
  if (!isProjectFile(file)) throw new Error('זה לא קובץ פרויקט של הכלי');
  const image = file.image ? await (await fetch(file.image)).blob() : null;
  return {
    dxf: file.dxf,
    scale: file.scale,
    rot: file.rot,
    buildings: file.buildings,
    image,
    bg: file.bg as Snapshot['bg'],
    geo: file.geo,
    osm: file.osm,
  };
}
