import { useEffect, useState } from 'react';
import { buildingOn } from '../domain/plan';
import { useStore } from '../state/store';

const DEFAULT_FLOOR_H = 3.2;

/** בחירת חלקה והגדרת מבנה עליה (קומות, גובה קומה, בסיס), והעתקה. */
export function SelectionPanel() {
  const sel = useStore((s) => s.sel);
  const plan = useStore((s) => s.plan);
  const buildings = useStore((s) => s.buildings);
  const copySrc = useStore((s) => s.copySrc);
  const existing = sel >= 0 ? buildingOn(buildings, sel) : undefined;
  const area = sel >= 0 ? plan[sel]?.area : undefined;

  const [floors, setFloors] = useState('1');
  const [fh, setFh] = useState(String(DEFAULT_FLOOR_H));
  const [base, setBase] = useState('0');

  useEffect(() => {
    setFloors(String(existing?.floors ?? 1));
    setFh(String(existing?.h ?? DEFAULT_FLOOR_H));
    setBase(String(existing?.base ?? 0));
  }, [sel, existing?.floors, existing?.h, existing?.base]);

  if (sel < 0) {
    return (
      <>
        <h2>חלקה / מבנה נבחר</h2>
        <div className="box">
          <div className="muted">לחצו על חלקה בתוכנית (משמאל)</div>
        </div>
      </>
    );
  }

  const onAdd = (): void => {
    const f = Math.round(Number(floors));
    const h = Number(fh);
    const b = Number(base);
    if (!(f >= 1 && f <= 300) || !(h >= 0.1 && h <= 50) || !Number.isFinite(b)) {
      window.alert('בדקו את הערכים: קומות 1–300, גובה קומה 0.1–50 מטר');
      return;
    }
    useStore.getState().addBuilding(f, h, b);
  };

  const copyActive = copySrc !== null;
  const copyDisabled = !copyActive && !existing;

  return (
    <>
      <h2>חלקה / מבנה נבחר</h2>
      <div className="box">
        <div>{area !== undefined ? `שטח החלקה: ${area.toFixed(1)} מ"ר` : ''}</div>
        <div style={{ marginTop: 10 }}>
          <div className="field">
            מספר קומות
            <input type="number" value={floors} min={1} max={300} step={1} onChange={(e) => { setFloors(e.target.value); }} />
          </div>
          <div className="field">
            גובה קומה (מטר)
            <input type="number" value={fh} min={0.1} max={50} step={0.1} onChange={(e) => { setFh(e.target.value); }} />
          </div>
          <div className="field">
            גובה בסיס מעל 0 (מטר)
            <input type="number" value={base} min={-100} max={1000} step={0.1} onChange={(e) => { setBase(e.target.value); }} />
          </div>
          <div className="row">
            <button className="btn primary" onClick={onAdd}>
              {existing ? 'עדכן מבנה' : 'הוסף מבנה'}
            </button>
            <button className="btn" onClick={() => { useStore.getState().select(-1); }}>
              ביטול
            </button>
          </div>
        </div>
      </div>
      <button
        className="btn"
        style={{ width: '100%', marginTop: 8 }}
        disabled={copyDisabled}
        onClick={() => { useStore.getState().setCopy(!copyActive); }}
      >
        {copyActive ? 'בטל העתקה' : 'העתק מבנה לחלקה אחרת'}
      </button>
      <p className="muted" style={{ margin: '8px 0 0' }}>
        העתקה: בחרו בניין, לחצו על "העתק", ואז על החלקות שבהן תרצו את אותו מבנה (בצורת החלקה החדשה). Esc לביטול.
      </p>
      <p className="muted" style={{ margin: '8px 0 0' }}>
        טיפ: אם מוצגים מספר חלקות חופפות, לחצו עם <b>Shift</b> כדי לבחור את החלקה הגדולה ביותר שמכילה את הנקודה.
      </p>
    </>
  );
}
