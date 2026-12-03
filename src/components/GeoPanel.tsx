import { loadAerial, loadOsm } from '../state/loaders';
import { useStore } from '../state/store';

async function runSafe(fn: () => Promise<void>): Promise<void> {
  try {
    useStore.getState().setStatus('טוען...');
    await fn();
  } catch (err) {
    window.alert(`שגיאה: ${err instanceof Error ? err.message : String(err)}`);
    useStore.getState().setStatus('הטעינה נכשלה');
  }
}

/** עוגן גיאוגרפי, טעינת תצ"א/טופוגרפיה, ומבני OSM. */
export function GeoPanel() {
  const geo = useStore((s) => s.geo);
  const geoMode = useStore((s) => s.geoMode);
  const geoPts = useStore((s) => s.geoPts);
  const osmFloors = useStore((s) => s.osmFloors);
  const terrainOn = useStore((s) => s.terrainOn);
  const hasGeo = geo !== null;
  const n = geoPts.length;
  const active = geoMode !== null;

  const onFinish = (): void => {
    const err = useStore.getState().finishGeo();
    if (err) {
      window.alert(`${err}. בחרו נקודות רחוקות זו מזו ולא על קו ישר.`);
      return;
    }
    const g = useStore.getState().geo;
    if (g && g.rms > 3) {
      window.alert(`העוגן נקבע, אבל הסטייה הממוצעת היא ${g.rms.toFixed(2)} מ'. אם זה נראה לא נכון, בטלו וקבעו מחדש בנקודות מדויקות יותר.`);
    }
  };

  const msg =
    geoMode === 'plan'
      ? `נקודה ${n + 1}: לחצו בתוכנית על מקום מזוהה`
      : geoMode === 'map'
        ? `נקודה ${n + 1}: לחצו במפה על אותו מקום`
        : '';

  return (
    <>
      <h2>מפה חיצונית</h2>
      <div className="box">
        <p className="muted" style={{ margin: '0 0 8px' }}>
          עוגן גיאוגרפי: <span>{geo ? `${geo.pts.length} נקודות, סטייה ממוצעת ${geo.rms.toFixed(2)} מ'` : 'לא מוגדר'}</span>
        </p>
        {!active && (
          <button className="btn primary" style={{ width: '100%' }} onClick={() => { useStore.getState().startGeo(); }}>
            קבע עוגן (3 נקודות לפחות)
          </button>
        )}
        {active && (
          <div style={{ marginTop: 8 }}>
            <p className="muted" style={{ margin: '0 0 6px' }}>
              {msg}
            </p>
            <div className="row">
              <button className="btn primary" disabled={n < 3} onClick={onFinish}>
                סיים עוגן
              </button>
              <button className="btn" onClick={() => { useStore.getState().cancelGeo(); }}>
                בטל
              </button>
            </div>
          </div>
        )}
        <div className="field" style={{ marginTop: 10 }}>
          קומות ברירת מחדל למבני OSM
          <input
            type="number"
            value={osmFloors}
            min={1}
            max={60}
            step={1}
            onChange={(e) => { useStore.getState().setOsmFloors(Number(e.target.value)); }}
          />
        </div>
        <button className="btn" style={{ width: '100%' }} disabled={!hasGeo} onClick={() => void runSafe(loadAerial)}>
          טען תצ"א וטופוגרפיה לאזור
        </button>
        <label className="row" style={{ marginTop: 6 }}>
          <input type="checkbox" checked={terrainOn} onChange={(e) => { useStore.getState().setTerrainOn(e.target.checked); }} /> הצג טופוגרפיה
        </label>
        <button
          className="btn"
          style={{ width: '100%', marginTop: 6 }}
          disabled={!hasGeo}
          onClick={() =>
            void runSafe(async () => {
              const count = await loadOsm();
              useStore.getState().setStatus(`נטענו ${count} מבני OSM`);
            })
          }
        >
          טען מבנים מ-OpenStreetMap
        </button>
        <p className="muted" style={{ margin: '8px 0 0', fontSize: 12 }}>
          תצ"א: Esri World Imagery (בדקו את התנאים לשימוש). גבהים: AWS Terrain Tiles (Terrarium). מבנים: © OpenStreetMap contributors, ODbL.
        </p>
        <p className="muted" style={{ margin: '6px 0 0', fontSize: 12 }}>
          התצלומים לא נשמרים בפרויקט. בכל פתיחה צריך ללחוץ שוב על "טען תצ"א". העוגן והמבנים כן נשמרים.
        </p>
      </div>
    </>
  );
}
