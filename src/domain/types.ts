/** נקודה דו-מימדית. */
export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

/** מיפוי אפיני: x' = a·x + b·y + c,  y' = d·x + e·y + f. */
export interface Affine {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
  readonly e: number;
  readonly f: number;
}

/** פוליליין כפי שנקרא מה-DXF, ביחידות הציור המקוריות. */
export interface RawPoly {
  readonly pts: readonly Vec2[];
  readonly closed: boolean;
}

/** פוליליין בתוכנית: נקודות במטרים, אחרי מכפיל היחידות והסיבוב. */
export interface PlanPoly {
  readonly pts: readonly Vec2[];
  readonly closed: boolean;
  /** שטח במ"ר (0 לקווים פתוחים). */
  readonly area: number;
}

/** מבנה שהמשתמשת הגדירה על חלקה. */
export interface Building {
  readonly poly: number;
  readonly floors: number;
  readonly h: number;
  readonly base: number;
  readonly color: string;
}

/** מבנה שנטען מ-OpenStreetMap: גוף אחד בגובה מחושב. */
export interface OsmBuilding {
  readonly pts: readonly Vec2[];
  readonly h: number;
  readonly base: number;
}

/** נקודת עוגן: מקום בתוכנית (מטרים) וגם קואורדינטות גיאוגרפיות של אותו מקום. */
export interface GeoPoint {
  readonly ax: number;
  readonly ay: number;
  readonly lat: number;
  readonly lon: number;
}

/** עוגן גיאוגרפי מחושב. M: תוכנית -> מטרים מקומיים (מזרח, צפון). inv: ההופכי. */
export interface GeoCalib {
  readonly lat0: number;
  readonly lon0: number;
  readonly M: Affine;
  readonly inv: Affine;
  readonly pts: readonly GeoPoint[];
  readonly rms: number;
}

export interface LatLon {
  readonly lat: number;
  readonly lon: number;
}

export interface GeoBBox {
  readonly lat0: number;
  readonly lat1: number;
  readonly lon0: number;
  readonly lon1: number;
}

export interface Rect {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** מקור רקע: צילום מסך שהמשתמשת כיילה, או מוזאיקת תצ"א שנטענה מהסביבה (לא נשמרת). */
export type BgSource = 'shot' | 'mosaic';

export interface View2D {
  readonly ox: number;
  readonly oy: number;
  readonly k: number;
}
