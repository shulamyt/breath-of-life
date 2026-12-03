import { SelectionPanel } from './SelectionPanel';
import { BuildingList } from './BuildingList';
import { GeoPanel } from './GeoPanel';
import { SunPanel } from './SunPanel';
import { ImagePanel } from './ImagePanel';

/** החלונית הימנית: כל הפאנלים של הכלי. */
export function Sidebar() {
  return (
    <aside>
      <SelectionPanel />
      <BuildingList />
      <GeoPanel />
      <SunPanel />
      <ImagePanel />
    </aside>
  );
}
