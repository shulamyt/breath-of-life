import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { useStore } from '../state/store';
import { drawBigImage } from './planDraw';

interface View {
  k: number;
  ox: number;
  oy: number;
}

/** חלון הצילום המוגדל: זום והזזה, ובחירת נקודת כיול. */
export function ImageDialog() {
  const open = useStore((s) => s.imageDialogOpen);
  const image = useStore((s) => s.image);
  const calibActive = useStore((s) => s.calib !== null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const vz = useRef<View>({ k: 1, ox: 0, oy: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number; moved: boolean } | null>(null);

  const redraw = (): void => {
    const c = canvasRef.current;
    const img = useStore.getState().image;
    if (!c || !img) return;
    drawBigImage(c, img.el, img.w, img.h, vz.current, useStore.getState().calib?.imgPts ?? []);
  };

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && image) {
      if (!d.open) {
        const W = Math.round(Math.min(window.innerWidth * 0.94, 1400));
        const H = Math.round(Math.min(window.innerHeight * 0.72, 900));
        const c = canvasRef.current;
        if (c) {
          c.width = W;
          c.height = H;
          c.style.width = `${W}px`;
          c.style.height = `${H}px`;
        }
        const k = Math.min(W / image.w, H / image.h);
        vz.current = { k, ox: (W - image.w * k) / 2, oy: (H - image.h * k) / 2 };
        d.showModal();
      }
      redraw();
    } else if (d.open) {
      d.close();
    }
    // redraw משתמש בערכים מהמצב העדכני ולכן לא נכלל בתלויות
     
  }, [open, image]);

  useEffect(() => {
    redraw();
     
  }, [calibActive]);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const onWheel = (e: WheelEvent): void => {
      e.preventDefault();
      const r = c.getBoundingClientRect();
      const mx = e.clientX - r.left;
      const my = e.clientY - r.top;
      const v = vz.current;
      const ix = (mx - v.ox) / v.k;
      const iy = (my - v.oy) / v.k;
      const k = v.k * Math.exp(-e.deltaY * 0.0015);
      vz.current = { k, ox: mx - ix * k, oy: my - iy * k };
      redraw();
    };
    c.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      c.removeEventListener('wheel', onWheel);
    };
    // redraw משתמש בערכים מהמצב העדכני ולכן לא נכלל בתלויות
     
  }, []);

  const onDown = (e: ReactPointerEvent<HTMLCanvasElement>): void => {
    drag.current = { x: e.clientX, y: e.clientY, ox: vz.current.ox, oy: vz.current.oy, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onMove = (e: ReactPointerEvent<HTMLCanvasElement>): void => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.hypot(dx, dy) > 4) d.moved = true;
    if (d.moved) {
      vz.current = { ...vz.current, ox: d.ox + dx, oy: d.oy + dy };
      redraw();
    }
  };

  const onUp = (e: ReactPointerEvent<HTMLCanvasElement>): void => {
    const d = drag.current;
    drag.current = null;
    const s = useStore.getState();
    if (!d || d.moved || !s.calib || !s.image) return;
    const r = e.currentTarget.getBoundingClientRect();
    const u = (e.clientX - r.left - vz.current.ox) / vz.current.k;
    const v = (e.clientY - r.top - vz.current.oy) / vz.current.k;
    if (u < 0 || v < 0 || u > s.image.w || v > s.image.h) return;
    s.calibAddImagePoint(u, v);
    s.setImageDialog(false);
  };

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      onClose={() => {
        useStore.getState().setImageDialog(false);
      }}
    >
      <div className="modal-head">
        <b>{calibActive ? 'בחרו נקודה בצילום' : 'הצילום המוגדל'}</b>
        <span className="muted">גלגל: זום · גרירה: הזזה{calibActive ? ' · קליק: בחירת נקודה' : ''}</span>
        <button className="btn" style={{ marginInlineStart: 'auto' }} onClick={() => { useStore.getState().setImageDialog(false); }}>
          סגור
        </button>
      </div>
      <canvas ref={canvasRef} style={{ display: 'block', cursor: calibActive ? 'crosshair' : 'grab' }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} />
    </dialog>
  );
}
