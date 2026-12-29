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
  const g = new THREE.SphereGeometry(size * 0.5, 24, 16);
  g.scale(1.1, 0.85, 1.0);
  return g;
}

export function headGeo(size = 0.45) {
  const g = new THREE.SphereGeometry(size, 20, 14);
  g.scale(1.0, 0.9, 0.95);
  return g;
}

export function legGeo(length = 1, thickness = 0.12) {
  const g = new THREE.CylinderGeometry(thickness, thickness * 0.7, length, 12);
  g.translate(0, -length / 2, 0);
  return g;
}

export function armGeo(length = 0.8, thickness = 0.1) {
  const g = new THREE.CylinderGeometry(thickness, thickness * 0.7, length, 10);
  g.translate(0, -length / 2, 0);
  return g;
}

export function wingGeo(span = 1.2) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(span * 0.4, span * 0.25, span * 0.9, 0);
  shape.quadraticCurveTo(span * 0.4, -span * 0.15, 0, 0);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false });
  g.rotateY(Math.PI / 2);
  return g;
}

export function hornGeo(length = 0.4, thickness = 0.06) {
  const g = new THREE.ConeGeometry(thickness, length, 8);
  g.translate(0, length / 2, 0);
  return g;
}

export function tailGeo(length = 1, thickness = 0.1) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.1, length * 0.4),
    new THREE.Vector3(0, -0.1, length * 0.8),
    new THREE.Vector3(0, -0.2, length),
  ]);
  const g = new THREE.TubeGeometry(curve, 12, thickness, 8, false);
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