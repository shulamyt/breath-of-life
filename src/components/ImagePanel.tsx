import { useEffect, useRef, type ChangeEvent } from 'react';
import { loadImageSource } from '../state/image';
import { useStore, type CalibState } from '../state/store';
import { drawThumbnail } from './planDraw';

function calibMessage(calib: CalibState | null, hasBg: boolean): string {
  if (!calib) {
    return hasBg ? 'הכיול פעיל. אפשר לכוונן שקיפות או לכייל מחדש.' : 'לחצו "התחל כיול" ואז בחרו נקודות מזוהות בצילום ובתוכנית. נדרשות לפחות 3.';
  }
  const n = calib.imgPts.length;
  if (calib.awaitPlan) return `נקודה ${n} בצילום. עכשיו לחצו על אותו מקום בתוכנית (בחלון הדו-מימד).`;
  const k = calib.planPts.length;
  if (k === 0) return 'לחצו על התצלום הקטן כדי לפתוח אותו בגודל מלא, ובחרו נקודה מזוהה.';
  return `נקודה ${k} נקלטה. ${k >= 3 ? 'אפשר להחיל, או להוסיף עוד נקודות לדיוק.' : 'בחרו נקודה נוספת בצילום.'}`;
}

/** צילום מסך: טעינה, תצוגה ממוזערת, כיול ושקיפות. */
export function ImagePanel() {
  const thumbRef = useRef<HTMLCanvasElement>(null);
  const image = useStore((s) => s.image);
  const bg = useStore((s) => s.bg);
  const calib = useStore((s) => s.calib);

  useEffect(() => {
    const c = thumbRef.current;
    if (!c || !image) return;
    drawThumbnail(c, image.el, image.w, image.h, calib?.imgPts ?? []);
  }, [image, calib]);

  const onFile = async (e: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      useStore.getState().setImage(await loadImageSource(f));
    } catch (err) {
      window.alert(err instanceof Error ? err.message : String(err));
    }
  };

  const onApply = (): void => {
    const err = useStore.getState().calibApply();
    if (err) window.alert(err);
  };

  return (
    <>
      <h2>צילום מסך (שכבת רקע)</h2>
      <div className="box">
        <label className="btn primary" htmlFor="imgFile">
          טען צילום מסך
        </label>
        <input type="file" id="imgFile" accept="image/*" onChange={(e) => void onFile(e)} />
        {image && (
          <div style={{ marginTop: 10 }}>
            <canvas
              ref={thumbRef}
              title="לחצו להגדלה"
              style={{ width: '100%', display: 'block', cursor: 'zoom-in', border: '1px solid #cbd5e1', borderRadius: 6 }}
              onClick={() => { useStore.getState().setImageDialog(true); }}
            />
            <p className="muted" style={{ margin: '8px 0' }}>
              {calibMessage(calib, bg !== null)}
            </p>
            <div className="row">
              {!calib && (
                <button className="btn primary" onClick={() => { useStore.getState().startCalib(); }}>
                  התחל כיול
                </button>
              )}
              {calib && (
                <>
                  <button className="btn" onClick={() => { useStore.getState().calibUndo(); }}>
                    בטל נקודה
                  </button>
                  <button
                    className="btn primary"
                    disabled={Math.min(calib.imgPts.length, calib.planPts.length) < 3}
                    onClick={onApply}
                  >
                    החל
                  </button>
                  <button className="btn" onClick={() => { useStore.getState().cancelCalib(); }}>
                    ביטול
                  </button>
                </>
              )}
            </div>
            {bg && (
              <div className="field" style={{ marginTop: 10 }}>
                שקיפות
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={bg.opacity}
                  onChange={(e) => { useStore.getState().setOpacity(Number(e.target.value)); }}
                />
              </div>
            )}
            <button className="btn danger" style={{ width: '100%', marginTop: 10 }} onClick={() => { useStore.getState().setImage(null); }}>
              הסר צילום
            </button>
          </div>
        )}
      </div>
    </>
  );
}
