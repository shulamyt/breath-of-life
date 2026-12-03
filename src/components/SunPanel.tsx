import { useEffect } from 'react';
import { formatHour, sunPosition } from '../domain/sun';
import { useStore } from '../state/store';

function today(): string {
  return new Date().toLocaleDateString('sv-SE');
}

/** שמש וצללים: תאריך, שעה וחשבון מיקום השמש. */
export function SunPanel() {
  const sunDate = useStore((s) => s.sunDate);
  const sunHour = useStore((s) => s.sunHour);
  const shadows = useStore((s) => s.shadows);

  useEffect(() => {
    if (!useStore.getState().sunDate) useStore.getState().setSunDate(today());
  }, []);

  let info = '';
  if (sunDate) {
    const { alt, az } = sunPosition(sunDate, sunHour);
    info =
      alt > 0
        ? `גובה השמש ${((alt * 180) / Math.PI).toFixed(1)}°, כיוון ${((az * 180) / Math.PI).toFixed(0)}° מהצפון`
        : 'השמש מתחת לאופק';
  }

  return (
    <>
      <h2>שמש וצללים</h2>
      <div className="box">
        <div className="field">
          תאריך
          <input type="date" value={sunDate} onChange={(e) => { useStore.getState().setSunDate(e.target.value); }} />
        </div>
        <div className="field">
          שעה: <b>{formatHour(sunHour)}</b>
          <input
            type="range"
            min={5}
            max={20}
            step={0.25}
            value={sunHour}
            onChange={(e) => { useStore.getState().setSunHour(Number(e.target.value)); }}
          />
        </div>
        <label className="row">
          <input type="checkbox" checked={shadows} onChange={(e) => { useStore.getState().setShadows(e.target.checked); }} /> הצג צללים
        </label>
        <p className="muted" style={{ margin: '8px 0 0' }}>
          {info}
        </p>
        <p className="muted" style={{ margin: '6px 0 0' }}>
          מיקום: קריית מלאכי (קירוב). צפון = למעלה בתוכנית.
        </p>
      </div>
    </>
  );
}
