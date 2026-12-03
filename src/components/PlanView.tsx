import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { fitView, screenToWorld } from '../domain/plan';
import { allPlanBounds, useStore } from '../state/store';
import { drawPlan, hitTest } from './planDraw';

interface Drag {
  readonly x: number;
  readonly y: number;
  readonly ox: number;
  readonly oy: number;
  moved: boolean;
}

/** תוכנית דו-מימדית: הצגה, זום והזזה, בחירה, העתקה וסימון נקודות לכיול ולעוגן. */
export function PlanView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<Drag | null>(null);
  const [tick, setTick] = useState(0);

  const plan = useStore((s) => s.plan);
  const buildings = useStore((s) => s.buildings);
  const osm = useStore((s) => s.osm);
  const sel = useStore((s) => s.sel);
  const hover = useStore((s) => s.hover);
  const bg = useStore((s) => s.bg);
  const calib = useStore((s) => s.calib);
  const view = useStore((s) => s.view);
  const fitTick = useStore((s) => s.fitTick);
  const geoMode = useStore((s) => s.geoMode);
  const copySrc = useStore((s) => s.copySrc);

  // התאמת מבט לשרטוט בכל טעינה או שינוי מכפיל/סיבוב
  useEffect(() => {
    const c = canvasRef.current;
    const b = allPlanBounds(useStore.getState().plan);
    if (!c || !b) return;
    useStore.getState().setView(fitView(b.x0, b.y0, b.x1, b.y1, c.clientWidth, c.clientHeight));
  }, [fitTick]);

  // ציור מחדש כששינוי גודל הקנבס
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ro = new ResizeObserver(() => {
      setTick((t) => t + 1);
    });
    ro.observe(c);
    return () => {
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !view) return;
    drawPlan(c, { plan, buildings, osm, sel, hover, bg, calib, view });
  }, [plan, buildings, osm, sel, hover, bg, calib, view, tick]);

  // זום בגלגל העכבר (לא פסיבי, כדי לאפשר preventDefault)
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const onWheel = (e: WheelEvent): void => {
      e.preventDefault();
      const v = useStore.getState().view;
      if (!v) return;
      const r = c.getBoundingClientRect();
      const mx = e.clientX - r.left;
      const my = e.clientY - r.top;
      const w = screenToWorld(v, mx, my);
      const k = v.k * Math.exp(-e.deltaY * 0.001);
      useStore.getState().setView({ k, ox: mx - w.x * k, oy: my + w.y * k });
    };
    c.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      c.removeEventListener('wheel', onWheel);
    };
  }, []);

  const local = (e: ReactPointerEvent<HTMLCanvasElement>): { mx: number; my: number } => {
    const r = e.currentTarget.getBoundingClientRect();
    return { mx: e.clientX - r.left, my: e.clientY - r.top };
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>): void => {
    const v = useStore.getState().view;
    if (!v) return;
    drag.current = { x: e.clientX, y: e.clientY, ox: v.ox, oy: v.oy, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>): void => {
    const s = useStore.getState();
    const v = s.view;
    const d = drag.current;
    if (d && v) {
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (Math.hypot(dx, dy) > 4) d.moved = true;
      if (d.moved) s.setView({ ...v, ox: d.ox + dx, oy: d.oy + dy });
      return;
    }
    if (!v) return;
    const { mx, my } = local(e);
    s.setHover(hitTest(s.plan, v, mx, my, false));
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLCanvasElement>): void => {
    const d = drag.current;
    drag.current = null;
    const s = useStore.getState();
    const v = s.view;
    if (!d || d.moved || !v) return;
    const { mx, my } = local(e);
    const i = hitTest(s.plan, v, mx, my, e.shiftKey);
    const w = screenToWorld(v, mx, my);
    if (s.geoMode === 'plan') s.geoPlanPick(w.x, w.y);
    else if (s.calib) {
      if (s.calib.awaitPlan) s.calibAddPlanPoint(w.x, w.y);
    } else if (s.copySrc) {
      if (i >= 0) s.copyBuildingTo(i);
    } else {
      s.select(i);
    }
  };

  const onDoubleClick = (e: ReactPointerEvent<HTMLCanvasElement>): void => {
    const s = useStore.getState();
    const v = s.view;
    if (!v) return;
    const { mx, my } = local(e);
    const w = screenToWorld(v, mx, my);
    const k = v.k * 2;
    s.setView({ k, ox: mx - w.x * k, oy: my + w.y * k });
  };

  const crosshair = geoMode === 'plan' || (calib?.awaitPlan ?? false) || copySrc !== null;

  return (
    <section className="pane" id="pane2d">
      <span className="tag">תוכנית (דו-מימד)</span>
      <div className="tools">
        <button className="btn" onClick={() => { useStore.getState().requestFit(); }}>
          התאם תצוגה
        </button>
      </div>
      <div className="hint">גלגל: זום · גרירה: הזזה · קליק: בחירה · דאבל-קליק: הגדלה</div>
      <canvas
        ref={canvasRef}
        style={{ cursor: crosshair ? 'crosshair' : 'default' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={() => {
          useStore.getState().setHover(-1);
        }}
        onDoubleClick={onDoubleClick}
      />
    </section>
  );
}
