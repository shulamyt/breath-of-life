import type * as THREE from 'three';
import { OBJExporter } from 'three/examples/jsm/exporters/OBJExporter.js';

/** הקבוצה שמיוצאת ל-OBJ (מבנים וקווים בלבד, בלי רקע וקרקע). */
let massing: THREE.Group | null = null;

export function registerMassing(group: THREE.Group | null): void {
  massing = group;
}

/** מחזיר את המודל כמחרוזת OBJ, או null אם אין מה לייצא. */
export function exportObj(): string | null {
  if (!massing || massing.children.length === 0) return null;
  return new OBJExporter().parse(massing);
}
