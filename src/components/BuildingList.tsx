import { useStore } from '../state/store';

/** רשימת המבנים בתוכנית, עם סיכומי שטח ונפח. */
export function BuildingList() {
  const buildings = useStore((s) => s.buildings);
  const plan = useStore((s) => s.plan);
  const osmCount = useStore((s) => s.osm.length);
  const hasPlan = plan.length > 0;

  let built = 0;
  let volume = 0;
  const rows = buildings.flatMap((b) => {
    const p = plan[b.poly];
    if (!p) return [];
    built += p.area * b.floors;
    volume += p.area * b.floors * b.h;
    return [{ b, area: p.area }];
  });

  return (
    <>
      <h2>מבנים בתוכנית</h2>
      <ul id="list">
        {rows.map(({ b, area }) => (
          <li key={b.poly} onClick={() => { useStore.getState().select(b.poly); }}>
            <span className="dot" style={{ background: b.color }} />
            <span className="txt">
              {b.floors} קומות × {b.h.toFixed(1)} מ' · שטח קומה {area.toFixed(1)} מ"ר
              <br />
              <span className="muted">גובה כולל {(b.base + b.floors * b.h).toFixed(1)} מ'</span>
            </span>
            <button
              className="btn danger"
              onClick={(e) => {
                e.stopPropagation();
                useStore.getState().removeBuilding(b.poly);
              }}
            >
              מחק
            </button>
          </li>
        ))}
      </ul>
      {buildings.length === 0 && <p className="muted">עדיין אין מבנים.</p>}
      <h2>סיכום</h2>
      <div className="sum muted">
        {hasPlan ? (
          <>
            מבנים: {buildings.length}
            <br />
            שטח בנוי כולל: {built.toFixed(1)} מ"ר
            <br />
            נפח כולל: {volume.toFixed(1)} מ"ק
            {osmCount > 0 && (
              <>
                <br />
                מבני OSM: {osmCount}
              </>
            )}
          </>
        ) : (
          '—'
        )}
      </div>
    </>
  );
}
