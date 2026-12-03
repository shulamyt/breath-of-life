import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { disposeObject } from './sceneBuild';
import { applySunLight } from './sun';

export type ViewKind = 'top' | 'front' | 'side' | 'iso';

const DIRS: Record<ViewKind, readonly [number, number, number]> = {
  top: [0, 1, 0.0001],
  front: [0, 0.35, 1],
  side: [1, 0.35, 0],
  iso: [1, 0.8, 1],
};

/**
 * מעטפת על Three.js: רנדרר, מצלמה, תאורה והחלפת שכבות (תוכן, רקע, טופוגרפיה, קרקע).
 * כל שכבה מוחלפת לפי שם (slot), והישנה נמחקת.
 */
export class Viewer {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1e6);
  readonly renderer: THREE.WebGLRenderer;
  readonly controls: OrbitControls;
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x334155, 1.1);
  readonly sun = new THREE.DirectionalLight(0xffffff, 1.2);
  private readonly slots = new Map<string, THREE.Object3D>();
  private readonly canvas: HTMLCanvasElement;
  private raf = 0;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(window.devicePixelRatio || 1);
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.background = new THREE.Color('#0b1220');
    this.controls = new OrbitControls(this.camera, canvas);
    this.sun.shadow.mapSize.set(2048, 2048);
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.camera.position.set(100, 100, 100);
    this.loop();
  }

  /** התאמת גודל הקנבס לגודל התצוגה בפועל. */
  resize(): void {
    const W = this.canvas.clientWidth;
    const H = this.canvas.clientHeight;
    if (!W || !H) return;
    this.renderer.setSize(W, H, false);
    this.camera.aspect = W / H;
    this.camera.updateProjectionMatrix();
  }

  /** מחליף שכבה לפי שם. null מסיר את השכבה. */
  setSlot(name: string, obj: THREE.Object3D | null): void {
    const old = this.slots.get(name);
    if (old) {
      this.scene.remove(old);
      disposeObject(old);
      this.slots.delete(name);
    }
    if (obj) {
      this.scene.add(obj);
      this.slots.set(name, obj);
    }
  }

  /** מיקום המצלמה לפי כיוון מוגדר והקף של התיבה. */
  setView(kind: ViewKind, box: THREE.Box3): void {
    const c = box.getCenter(new THREE.Vector3());
    const s = box.getSize(new THREE.Vector3());
    const d = Math.max(s.x, s.y, s.z, 10) * 1.6;
    const dir = new THREE.Vector3(...DIRS[kind]).normalize();
    this.controls.target.copy(c);
    this.camera.position.copy(c).addScaledVector(dir, d);
    this.camera.near = Math.max(0.05, d / 1000);
    this.camera.far = d * 200;
    this.camera.updateProjectionMatrix();
    this.controls.update();
  }

  /** עדכון תאורת השמש והצללים. */
  applySun(target: THREE.Vector3, dir: THREE.Vector3, radius: number, alt: number, shadows: boolean): void {
    applySunLight({ light: this.sun, hemi: this.hemi, renderer: this.renderer }, { target, dir, radius, alt, shadows });
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.controls.dispose();
    for (const obj of this.slots.values()) disposeObject(obj);
    this.slots.clear();
    this.renderer.dispose();
  }

  private readonly loop = (): void => {
    if (this.disposed) return;
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.loop);
  };
}
