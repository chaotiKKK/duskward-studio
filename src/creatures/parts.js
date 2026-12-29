import * as THREE from 'three';

export const SURFACES = {
  fur: { roughness: 0.85, metalness: 0.0, colorMul: 1.0, bump: 0.02 },
  hair: { roughness: 0.7, metalness: 0.0, colorMul: 1.05, bump: 0.01 },
  scales: { roughness: 0.4, metalness: 0.15, colorMul: 0.95, bump: 0.06 },
  feathers: { roughness: 0.6, metalness: 0.0, colorMul: 1.1, bump: 0.03 },
};

export function surfaceMat(color, surface = 'fur') {
  const s = SURFACES[surface] || SURFACES.fur;
  const c = new THREE.Color(color);
  c.multiplyScalar(s.colorMul);
  return new THREE.MeshStandardMaterial({ color: c, roughness: s.roughness, metalness: s.metalness });
}

export function bodyGeo(size = 1) {
  const g = new THREE.SphereGeometry(size * 0.5, 40, 28);
  g.scale(1.15, 0.82, 1.05);
  return g;
}

export function headGeo(size = 0.45) {
  const g = new THREE.SphereGeometry(size, 32, 22);
  g.scale(1.0, 0.88, 0.92);
  return g;
}

export function legGeo(length = 1, thickness = 0.12) {
  const g = new THREE.CylinderGeometry(thickness * 0.75, thickness * 1.05, length, 18, 6);
  g.translate(0, -length / 2, 0);
  return g;
}

export function armGeo(length = 0.8, thickness = 0.1) {
  const g = new THREE.CylinderGeometry(thickness * 0.7, thickness * 1.0, length, 16, 5);
  g.translate(0, -length / 2, 0);
  return g;
}

export function wingGeo(span = 1.2) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(span * 0.35, span * 0.22, span * 0.85, 0.05);
  shape.quadraticCurveTo(span * 0.4, -span * 0.12, 0, 0);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 });
  g.rotateY(Math.PI / 2);
  return g;
}

export function hornGeo(length = 0.4, thickness = 0.06) {
  const g = new THREE.ConeGeometry(thickness, length, 16, 6);
  g.translate(0, length / 2, 0);
  return g;
}

export function tailGeo(length = 1, thickness = 0.1) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.08, length * 0.35),
    new THREE.Vector3(0, -0.06, length * 0.7),
    new THREE.Vector3(0, -0.15, length),
  ]);
  const g = new THREE.TubeGeometry(curve, 24, thickness, 12, false);
  return g;
}

export const PARTS = {
  body: ['round', 'long', 'stocky'],
  legs: { min: 0, max: 12 },
  arms: { min: 0, max: 6 },
  wings: ['none', 'bat', 'bird', 'insect'],
  horns: ['none', 'small', 'large'],
  tail: ['none', 'short', 'long'],
  surface: ['fur', 'hair', 'scales', 'feathers'],
};