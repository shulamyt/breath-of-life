import type { Affine, Vec2 } from './types';

/** פותר מערכת 3x3 בשיטת גאוס עם בחירת ציר מרבי. null אם סינגולרית. */
export function solve3(m: readonly (readonly number[])[], b: readonly number[]): [number, number, number] | null {
  const a: number[][] = m.map((row, i) => [...row, b[i] ?? 0]);
  for (let i = 0; i < 3; i++) {
    let p = i;
    for (let r = i + 1; r < 3; r++) {
      if (Math.abs(a[r]![i]!) > Math.abs(a[p]![i]!)) p = r;
    }
    [a[i], a[p]] = [a[p]!, a[i]!];
    const pivot = a[i]![i]!;
    if (Math.abs(pivot) < 1e-12) return null;
    for (let r = 0; r < 3; r++) {
      if (r === i) continue;
      const f = a[r]![i]! / pivot;
      for (let c = i; c < 4; c++) a[r]![c] = a[r]![c]! - f * a[i]![c]!;
    }
  }
  return [a[0]![3]! / a[0]![0]!, a[1]![3]! / a[1]![1]!, a[2]![3]! / a[2]![2]!];
}

/**
 * מיפוי אפיני שמתאים בריבועים הפחותים בין from ל-to. דורש 3 נקודות לפחות.
 * עם בדיוק 3 נקודות המיפוי מדויק לחלוטין (אין שארית לבדיקה).
 */
export function fitAffine(from: readonly Vec2[], to: readonly Vec2[]): Affine | null {
  if (from.length < 3 || from.length !== to.length) return null;
  const M = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const bx = [0, 0, 0];
  const by = [0, 0, 0];
  from.forEach((p, k) => {
    const t = to[k]!;
    const row = [p.x, p.y, 1];
    for (let i = 0; i < 3; i++) {
      bx[i] = bx[i]! + row[i]! * t.x;
      by[i] = by[i]! + row[i]! * t.y;
      for (let j = 0; j < 3; j++) {
        M[i]![j] = M[i]![j]! + row[i]! * row[j]!;
      }
    }
  });
  const r1 = solve3(M, bx);
  const r2 = solve3(M, by);
  if (!r1 || !r2) return null;
  return { a: r1[0], b: r1[1], c: r1[2], d: r2[0], e: r2[1], f: r2[2] };
}

export function applyAffine(A: Affine, x: number, y: number): Vec2 {
  return { x: A.a * x + A.b * y + A.c, y: A.d * x + A.e * y + A.f };
}

/** ההופכי של מיפוי אפיני. null אם לא הפיך. */
export function invertAffine(A: Affine): Affine | null {
  const det = A.a * A.e - A.b * A.d;
  if (Math.abs(det) < 1e-12) return null;
  return {
    a: A.e / det,
    b: -A.b / det,
    c: (A.b * A.f - A.e * A.c) / det,
    d: -A.d / det,
    e: A.a / det,
    f: (A.d * A.c - A.a * A.f) / det,
  };
}
