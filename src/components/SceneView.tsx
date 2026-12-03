import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { sunPosition } from '../domain/sun';
import { useStore } from '../state/store';
import { buildBgPlane, buildGround, buildMassing, buildPlanLines, buildTerrain, computeBounds, sunVector } from '../three/sceneBuild';
import { registerMassing } from '../three/exporter';
import { Viewer, type ViewKind } from '../three/viewer';

const VIEW_BUTTONS: readonly { kind: ViewKind; label: string; all?: boolean }[] = [
  { kind: 'top', label: 'מלמעלה' },
  { kind: 'front', label: 'מלפנים' },
  { kind: 'side', label: 'מהצד' },
  { kind: 'iso', label: 'איזומטרי' },
  { kind: 'iso', label: 'כל התוכנית', all: true },
];

/** תלת-מימד: מבנים, קווים, רקע, טופוגרפיה, צללים ומבטים. */
export function SceneView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewerRef = useRef<Viewer | null>(null);
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const hasViewed = useRef(false);

  const plan = useStore((s) => s.plan);
  const buildings = useStore((s) => s.buildings);
  const osm = useStore((s) => s.osm);
  const edges = useStore((s) => s.edges);
  const bg = useStore((s) => s.bg);
  const geo = useStore((s) => s.geo);
  const terrain = useStore((s) => s.terrain);
  const terrainOn = useStore((s) => s.terrainOn);
  const sunDate = useStore((s) => s.sunDate);
  const sunHour = useStore((s) => s.sunHour);
  const shadows = useStore((s) => s.shadows);

  const bounds = useMemo(() => computeBounds(plan, buildings, osm), [plan, buildings, osm]);
  const terrainShown = Boolean(terrain && geo && terrainOn);

  // יצירת הרנדרר פעם אחת, ושחרור בעת יציאה
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const v = new Viewer(c);
    viewerRef.current = v;
    setViewer(v);
    v.resize();
    const ro = new ResizeObserver(() => {
      v.resize();
    });
    ro.observe(c);
    return () => {
      ro.disconnect();
      v.dispose();
      viewerRef.current = null;
      setViewer(null);
    };
  }, []);

  // מבנים, קווים, קרקע ורשת
  useEffect(() => {
    const v = viewerRef.current;
    if (!v) return;
    const group = buildMassing(plan, buildings, osm, edges);
    group.add(buildPlanLines(plan));
    v.setSlot('content', group);
    registerMassing(group);
    const { grid, ground } = buildGround(bounds.all);
    v.setSlot('grid', grid);
    v.setSlot('ground', terrainShown ? null : ground);
    if (!hasViewed.current) {
      hasViewed.current = true;
      v.setView('iso', bounds.buildings ?? bounds.all);
    }
  }, [plan, buildings, osm, edges, bounds, terrainShown]);

  // צילום מסך כשכבת רקע בתלת-מימד
  useEffect(() => {
    const v = viewerRef.current;
    if (!v) return;
    if (!bg) {
      v.setSlot('bg', null);
      return;
    }
    const el = bg.img;
    const w = 'naturalWidth' in el ? el.naturalWidth : el.width;
    const h = 'naturalHeight' in el ? el.naturalHeight : el.height;
    v.setSlot('bg', buildBgPlane(bg, w, h));
  }, [bg, viewer]);

  // טופוגרפיה ותצ"א
  useEffect(() => {
    const v = viewerRef.current;
    if (!v) return;
    v.setSlot('terrain', terrain && geo && terrainOn ? buildTerrain(terrain, geo) : null);
  }, [terrain, geo, terrainOn]);

  // שמש וצללים
  useEffect(() => {
    const v = viewerRef.current;
    if (!v || !sunDate) return;
    const { alt, az } = sunPosition(sunDate, sunHour);
    const box = bounds.buildings ?? bounds.all;
    const c = box.getCenter(new THREE.Vector3());
    const bs = box.getSize(new THREE.Vector3());
    const R = bs.length() / 2 + 10 + bs.y * 4;
    v.applySun(c, sunVector(alt, az), R, alt, shadows);
  }, [sunDate, sunHour, shadows, bounds]);

  return (
    <section className="pane dark" id="pane3d">
      <span className="tag" style={{ background: 'rgba(15,23,42,.85)', color: '#e2e8f0' }}>
        תלת-מימד
      </span>
      <div className="tools">
        {VIEW_BUTTONS.map((b) => (
          <button
            key={b.label}
            className="btn"
            onClick={() => {
              const v = viewerRef.current;
              if (!v) return;
              const box = b.all ? bounds.all : (bounds.buildings ?? bounds.all);
              v.setView(b.kind, box);
            }}
          >
            {b.label}
          </button>
        ))}
        <label>
          <input type="checkbox" checked={edges} onChange={(e) => { useStore.getState().setEdges(e.target.checked); }} /> קווי קומות
        </label>
      </div>
      <div className="hint">עכבר שמאל: סיבוב · גלגל: זום · עכבר ימין: הזזה</div>
      <canvas ref={canvasRef} />
    </section>
  );
}
