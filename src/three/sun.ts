import type * as THREE from 'three';

export interface SunSettings {
  readonly light: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly renderer: THREE.WebGLRenderer;
}

/** עדכון התאורה וצללי השמש לפי גובה השמש וכיוונה. */
export function applySunLight(
  s: SunSettings,
  opts: { readonly target: THREE.Vector3; readonly dir: THREE.Vector3; readonly radius: number; readonly alt: number; readonly shadows: boolean },
): void {
  const day = opts.alt > 0;
  s.light.target.position.copy(opts.target);
  s.light.position.copy(opts.target).addScaledVector(opts.dir, opts.radius * 3);
  const cam = s.light.shadow.camera;
  cam.left = -opts.radius;
  cam.right = opts.radius;
  cam.top = opts.radius;
  cam.bottom = -opts.radius;
  cam.near = 0.5;
  cam.far = opts.radius * 8;
  cam.updateProjectionMatrix();
  s.renderer.shadowMap.enabled = opts.shadows;
  s.light.castShadow = opts.shadows;
  s.light.intensity = day ? 0.5 + 1.5 * Math.sin(opts.alt) : 0;
  s.hemi.intensity = day ? 0.6 + 0.5 * Math.sin(opts.alt) : 0.25;
}
