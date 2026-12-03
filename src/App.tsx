import { useEffect } from 'react';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { PlanView } from './components/PlanView';
import { SceneView } from './components/SceneView';
import { ImageDialog } from './components/ImageDialog';
import { MapDialog } from './components/MapDialog';
import { startAutosave, restoreFromDb } from './state/persistence';
import { useStore } from './state/store';

/** שורש האפליקציה: פריסה, שמירה אוטומטית, ומקשי Escape. */
export default function App() {
  useEffect(() => {
    const stop = startAutosave();
    void restoreFromDb();
    return stop;
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      const s = useStore.getState();
      if (s.imageDialogOpen || s.mapDialogOpen) return;
      if (s.calib) s.cancelCalib();
      else if (s.copySrc) s.setCopy(false);
      else if (s.geoMode) s.cancelGeo();
      else s.select(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <>
      <Header />
      <main className="layout">
        <Sidebar />
        <PlanView />
        <SceneView />
      </main>
      <ImageDialog />
      <MapDialog />
    </>
  );
}
