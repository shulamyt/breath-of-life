import { useEffect, useRef } from 'react';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useStore } from '../state/store';

const IMAGERY = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const LABELS = 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
const DEFAULT_CENTER: [number, number] = [31.73, 34.75];

/** מפה (לייצוא תצלום אוויר מ-Esri) לבחירת הנקודה המתאימה לנקודה שנבחרה בתוכנית. */
export function MapDialog() {
  const open = useStore((s) => s.mapDialogOpen);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      const el = mapRef.current;
      if (!el) return;
      if (!map.current) {
        const m = L.map(el);
        L.tileLayer(IMAGERY, { maxZoom: 19, attribution: 'Imagery © Esri, Maxar, Earthstar Geographics' }).addTo(m);
        L.tileLayer(LABELS, { maxZoom: 19, attribution: 'Labels © Esri' }).addTo(m);
        m.on('click', (e: L.LeafletMouseEvent) => {
          useStore.getState().geoMapPick(e.latlng.lat, e.latlng.lng);
        });
        map.current = m;
      }
      const s = useStore.getState();
      const last = s.geoPts.at(-1);
      const center: [number, number] = last ? [last.lat, last.lon] : s.geo ? [s.geo.lat0, s.geo.lon0] : DEFAULT_CENTER;
      map.current.setView(center, last || s.geo ? 18 : 16);
      map.current.invalidateSize();
    }, 50);
    return () => {
      clearTimeout(timer);
    };
  }, [open]);

  useEffect(() => {
    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      onClose={() => {
        useStore.getState().geoCancelPending();
      }}
    >
      <div className="modal-head">
        <b>לחצו במפה על אותו מקום שבחרתם בתוכנית</b>
        <span className="muted">גררו וזמו כדי לדייק</span>
        <button className="btn" style={{ marginInlineStart: 'auto' }} onClick={() => { useStore.getState().geoCancelPending(); }}>
          ביטול
        </button>
      </div>
      <div ref={mapRef} style={{ width: 'min(90vw, 900px)', height: '60vh' }} />
    </dialog>
  );
}
