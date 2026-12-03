import * as THREE from 'three';
import { demHeightAt } from '../domain/terrain';
import { boundsOf } from '../domain/polygon';
import type { Building, GeoCalib, OsmBuilding, PlanPoly } from '../domain/types';
import type { BgLayer, TerrainLayer } from '../state/store';

const FLOOR_COLOR_LIGHT = 0.03;
const FLOOR_COLOR_DARK = -0.06;
const PLAN_LINE_Y = 0.02;
const OVERLAY_Y = 0.03;
const TERRAIN_GRID = 120;

/** מוחק גיאומטריה וחומרים של עץ אובייקטים (כולל מפות טקסטורה). */
export function disposeObject(obj: THREE.Object3D): void {
  obj.traverse((c) => {
    // לא כל Object3D הוא Mesh; רק לחלק מהם יש geometry/material
    const { geometry, material } = c as Partial<THREE.Mesh>;
    geometry?.dispose();
    if (Array.isArray(material)) {
      material.forEach(disposeMaterial);
    } else if (material) {
      disposeMaterial(material);
    }
  });
}

function disposeMaterial(m: THREE.Material): void {
  const withMap = m as THREE.Material & { map?: THREE.Texture | null };
  withMap.map?.dispose();
  m.dispose();
}

/** קווי התוכנית (כבישים, גבולות, כל הפוליליינים) על הקרקע. */
export function buildPlanLines(plan: readonly PlanPoly[]): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.LineBasicMaterial({ color: '#94a3b8' });
  for (const p of plan) {
    if (p.pts.length < 2) continue;
    const pts = p.pts.map((q) => new THREE.Vector3(q.x, PLAN_LINE_Y, -q.y));
    if (p.closed) pts.push(pts[0]!.clone());
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
  }
  return group;
}

function extrudeFloor(shape: THREE.Shape, depth: number, y: number): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, y, 0);
  return geo;
}

/**
 * מבני המשתמשת (קומה-קומה) ומבני OSM (גוף אחד לכל מבנה).
 * הקבוצה הזו נכללת בייצוא OBJ.
 */
export function buildMassing(
  plan: readonly PlanPoly[],
  buildings: readonly Building[],
  osm: readonly OsmBuilding[],
  edges: boolean,
): THREE.Group {
  const group = new THREE.Group();
  const edgeMat = new THREE.LineBasicMaterial({ color: '#0f172a' });

  for (const b of buildings) {
    const p = plan[b.poly];
    if (!p || !p.closed) continue;
    const shape = new THREE.Shape(p.pts.map((q) => new THREE.Vector2(q.x, q.y)));
    for (let f = 0; f < b.floors; f++) {
      const geo = extrudeFloor(shape, b.h, b.base + f * b.h);
      const col = new THREE.Color(b.color);
      col.offsetHSL(0, 0, f % 2 ? FLOOR_COLOR_DARK : FLOOR_COLOR_LIGHT);
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.7, metalness: 0 }));
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      const lines = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), edgeMat);
      lines.userData['edge'] = true;
      lines.visible = edges;
      group.add(lines);
    }
  }

  const osmMat = new THREE.MeshStandardMaterial({ color: '#c9b79c', roughness: 0.9, metalness: 0 });
  for (const o of osm) {
    if (o.pts.length < 3) continue;
    const shape = new THREE.Shape(o.pts.map((q) => new THREE.Vector2(q.x, q.y)));
    const mesh = new THREE.Mesh(extrudeFloor(shape, o.h, o.base), osmMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/** שטח התלת-מימד: כל התוכנית, ותיבת המבנים (אם יש). */
export interface SceneBounds {
  readonly all: THREE.Box3;
  readonly buildings: THREE.Box3 | null;
}

export function computeBounds(plan: readonly PlanPoly[], buildings: readonly Building[], osm: readonly OsmBuilding[]): SceneBounds {
  const flat = (polys: readonly PlanPoly[]): { x0: number; y0: number; x1: number; y1: number } => {
    const pts = polys.flatMap((p) => p.pts);
    return boundsOf(pts);
  };
  const a = flat(plan);
  const all = new THREE.Box3(new THREE.Vector3(a.x0, 0, -a.y1), new THREE.Vector3(a.x1, 1, -a.y0));
  const bl = buildings
    .map((b) => plan[b.poly])
    .filter((p): p is PlanPoly => p !== undefined && p.closed);
  if (bl.length === 0) return { all, buildings: null };
  const bb = flat(bl);
  const maxH = Math.max(1, ...buildings.map((b) => b.base + b.floors * b.h), ...osm.map((o) => o.base + o.h));
  return {
    all,
    buildings: new THREE.Box3(new THREE.Vector3(bb.x0, 0, -bb.y1), new THREE.Vector3(bb.x1, maxH, -bb.y0)),
  };
}

/** מישור על הקרקע עם הצילום, מעוות לפי הכיול. */
export function buildBgPlane(bg: BgLayer, W: number, H: number): THREE.Mesh {
  const A = bg.A;
  const corners: [number, number][] = [
    [0, 0],
    [W, 0],
    [W, H],
    [0, H],
  ];
  const pos: number[] = [];
  const uv: number[] = [];
  for (const [u, v] of corners) {
    const x = A.a * u + A.b * v + A.c;
    const y = A.d * u + A.e * v + A.f;
    pos.push(x, OVERLAY_Y, -y);
    uv.push(u / W, 1 - v / H);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const tex = new THREE.Texture(bg.img);
  tex.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: bg.opacity, side: THREE.DoubleSide, depthWrite: false });
  return new THREE.Mesh(geo, mat);
}

/** שטח טופוגרפי עם תצ"א על גבי הקרקע. הגבהים יחסיים לנקודת העוגן. */
export function buildTerrain(t: TerrainLayer, geo: GeoCalib): THREE.Mesh {
  const A = t.A;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const N = TERRAIN_GRID;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const fu = i / (N - 1);
      const fv = j / (N - 1);
      const u = fu * t.aW;
      const v = fv * t.aH;
      const x = A.a * u + A.b * v + A.c;
      const y = A.d * u + A.e * v + A.f;
      pos.push(x, demHeightAt(t.dem, geo, x, y) - t.h0, -y);
      uv.push(fu, 1 - fv);
    }
  }
  for (let j = 0; j < N - 1; j++) {
    for (let i = 0; i < N - 1; i++) {
      const a = j * N + i;
      const b = a + 1;
      const c = a + N;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geom.setIndex(idx);
  geom.computeVertexNormals();
  const tex = new THREE.Texture(t.aerialCanvas);
  tex.needsUpdate = true;
  const mesh = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0, side: THREE.DoubleSide }));
  mesh.receiveShadow = true;
  return mesh;
}

/** כיוון מהמטרה אל השמש בעולם התלת-מימד (צפון התוכנית = -Z). */
export function sunVector(alt: number, az: number): THREE.Vector3 {
  return new THREE.Vector3(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt));
}

/** רשת קרקע וצל קרקע מתחת למבנים (כשאין טופוגרפיה). */
export function buildGround(box: THREE.Box3): { grid: THREE.GridHelper; ground: THREE.Mesh } {
  const c = box.getCenter(new THREE.Vector3());
  const s = box.getSize(new THREE.Vector3());
  const div = Math.min(300, Math.max(10, Math.ceil(Math.max(s.x, s.z) / 10)));
  const grid = new THREE.GridHelper(div * 10, div, '#334155', '#1e293b');
  grid.position.set(c.x, 0, c.z);
  const size = Math.max(s.x, s.z, 20) * 2 + s.y * 8;
  const geo = new THREE.PlaneGeometry(size, size);
  geo.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#d6dde6', roughness: 1, metalness: 0 }));
  ground.position.set(c.x, -0.02, c.z);
  ground.receiveShadow = true;
  return { grid, ground };
}
