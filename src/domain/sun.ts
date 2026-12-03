/** קריית מלאכי (קירוב). */
export const SITE = { lat: 31.73, lon: 34.75 } as const;

export interface SunPosition {
  /** גובה השמש מעל האופק, ברדיאנים. שלילי = מתחת לאופק. */
  readonly alt: number;
  /** כיוון מהצפון, בכיוון השעון, ברדיאנים. */
  readonly az: number;
}

const JERUSALEM = 'Asia/Jerusalem';

/** הפרש השעון בשעות בין UTC לשעון ישראל ברגע נתון (כולל שעון קיץ). */
function jerusalemOffsetHours(ms: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: JERUSALEM,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(ms));
  const get = (type: string): number => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return (asUtc - ms) / 3_600_000;
}

/** שעת UTC (בשעות) עבור תאריך YYYY-MM-DD ושעה מקומית בישראל. */
function utcHoursFor(y: number, m: number, d: number, localHour: number): number {
  const dayStart = Date.UTC(y, m - 1, d);
  const guess = dayStart + localHour * 3_600_000;
  const utcMs = guess - jerusalemOffsetHours(guess) * 3_600_000;
  return (utcMs - dayStart) / 3_600_000;
}

/** מיקום השמש בקריית מלאכי לתאריך ושעה מקומית (אלגוריתם קירוב, דיוק של כ-0.5°). */
export function sunPosition(dateStr: string, localHour: number): SunPosition {
  const parts = dateStr.split('-').map(Number);
  const [y = 1970, m = 1, d = 1] = parts;
  const utcHours = utcHoursFor(y, m, d, localHour);
  const n = Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 864e5);
  const B = (2 * Math.PI * (n - 81)) / 364;
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const solar = utcHours + SITE.lon / 15 + eot / 60;
  const H = ((solar - 12) * 15 * Math.PI) / 180;
  const decl = ((-23.44 * Math.PI) / 180) * Math.cos((2 * Math.PI * (n + 10)) / 365);
  const phi = (SITE.lat * Math.PI) / 180;
  const sinAlt = Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(H);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
  const cosAz = (Math.sin(decl) - Math.sin(phi) * sinAlt) / (Math.cos(phi) * Math.cos(alt));
  let az = Math.acos(Math.max(-1, Math.min(1, cosAz)));
  if (H > 0) az = 2 * Math.PI - az;
  return { alt, az };
}

/** שעה עשרונית -> "HH:MM". */
export function formatHour(h: number): string {
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
