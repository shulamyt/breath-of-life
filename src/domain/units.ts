/** מטרים לכל יחידה לפי קוד $INSUNITS של AutoCAD. */
export const UNIT_TO_M: Readonly<Record<number, number>> = {
  1: 0.0254,
  2: 0.3048,
  4: 0.001,
  5: 0.01,
  6: 1,
};

/** קורא את קוד היחידות מכותרת הקובץ. מחזיר 0 אם לא מוגדר. */
export function readInsUnits(text: string): number {
  const m = /\$INSUNITS\s*\r?\n\s*70\s*\r?\n\s*(\d+)/.exec(text);
  return m?.[1] ? Number(m[1]) : 0;
}
