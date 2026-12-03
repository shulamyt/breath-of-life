import { useRef, type ChangeEvent } from 'react';
import { exportObj } from '../three/exporter';
import { downloadBlob } from '../state/image';
import { clearSavedProject, fromProjectFile, applySnapshot, scheduleSave, takeSnapshot, toProjectFile } from '../state/persistence';
import { useStore } from '../state/store';

/** כותרת: טעינת קבצים, קנה מידה וסיבוב, ייצוא ושמירה. */
export function Header() {
  const dxfInput = useRef<HTMLInputElement>(null);
  const projInput = useRef<HTMLInputElement>(null);
  const scale = useStore((s) => s.scale);
  const rot = useStore((s) => s.rot);
  const hasBuildings = useStore((s) => s.buildings.length > 0);
  const status = useStore((s) => s.status);
  const saveState = useStore((s) => s.saveState);

  const onDxf = async (e: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (/\.dwg$/i.test(f.name)) {
      window.alert('קובץ DWG לא נתמך בדפדפן. ב-AutoCAD: File → Save As → DXF, ואז פתחו את קובץ ה-DXF.');
      return;
    }
    try {
      useStore.getState().loadDxf(await f.text(), f.name);
      scheduleSave();
    } catch (err) {
      window.alert(`שגיאה בקריאת הקובץ: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const onScale = (e: ChangeEvent<HTMLInputElement>): void => {
    const v = Number(e.target.value);
    if (!(v > 0)) {
      window.alert('מכפיל יחידות חייב להיות מספר חיובי');
      return;
    }
    useStore.getState().setScale(v);
  };

  const onRot = (e: ChangeEvent<HTMLInputElement>): void => {
    const v = Number(e.target.value);
    if (Number.isFinite(v)) useStore.getState().setRot(v);
  };

  const onExport = (): void => {
    const text = exportObj();
    if (text === null) return;
    downloadBlob(new Blob([text], { type: 'text/plain' }), 'massing.obj');
  };

  const onSaveProject = async (): Promise<void> => {
    try {
      const file = await toProjectFile(takeSnapshot(useStore.getState()));
      downloadBlob(new Blob([JSON.stringify(file)], { type: 'application/json' }), 'project.massing.json');
    } catch (err) {
      window.alert(`שגיאה בשמירת הפרויקט: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const onOpenProject = async (e: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const snap = await fromProjectFile(JSON.parse(await f.text()) as unknown);
      await applySnapshot(snap);
    } catch (err) {
      window.alert(`שגיאה בפתיחת הפרויקט: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const onReset = async (): Promise<void> => {
    if (!window.confirm('למחוק את הפרויקט השמור בדפדפן ולהתחיל מחדש?')) return;
    try {
      await clearSavedProject();
    } finally {
      window.location.reload();
    }
  };

  return (
    <header>
      <h1>מודל נפחי מ-AutoCAD</h1>
      <label className="btn primary" htmlFor="dxf-file">
        פתח קובץ DXF
      </label>
      <input type="file" id="dxf-file" accept=".dxf" ref={dxfInput} onChange={(e) => void onDxf(e)} />
      <span className="muted">מכפיל יחידות:</span>
      <input key={`s-${scale}`} type="number" defaultValue={scale} step="any" min="0.000001" onBlur={onScale} />
      <span className="muted" title="הסיבוב מיושר אוטומטית בעת הטעינה; אפשר לשנות ידנית">סיבוב (מעלות):</span>
      <input key={`r-${rot.toFixed(3)}`} type="number" defaultValue={rot.toFixed(1)} step="0.1" onBlur={onRot} />
      <button className="btn" onClick={onExport} disabled={!hasBuildings}>
        ייצא OBJ ל-SketchUp
      </button>
      <button className="btn" onClick={() => void onSaveProject()}>
        שמור קובץ פרויקט
      </button>
      <label className="btn" htmlFor="proj-file">
        פתח קובץ פרויקט
      </label>
      <input type="file" id="proj-file" accept=".json,application/json" ref={projInput} onChange={(e) => void onOpenProject(e)} />
      <button className="btn danger" onClick={() => void onReset()}>
        איפוס
      </button>
      <span className="muted">{saveState}</span>
      <span id="status" className="muted">
        {status}
      </span>
    </header>
  );
}
