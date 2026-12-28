import * as THREE from 'three';

// Builds a clean, self-contained three.js subtree for a creature and converts it to a
// binary glTF (GLB). Library animals use a dual-quaternion shader coat, so their export
// is a static mesh with per-vertex colours sampled from the coat data. Custom creatures
// are cloned with their standard/physical materials and procedural textures.

const clamp01 = (x) => Math.max(0, Math.min(1, x));

function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function cleanName(name) {
  return String(name || 'Creature').replace(/[^\w\- ]+/g, '').trim() || 'Creature';
}

function buildLibraryRoot(adapter, recipe) {
  const animal = adapter.animal;
  const d = animal.data;
  const nV = d.nV;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(d.pos.slice(), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(d.nrm.slice(), 3));
  geo.setIndex(new THREE.BufferAttribute(d.index.slice(), 1));

  const colors = new Float32Array(nV * 3);
  const tint = d.tint;
  const coat = d.coat;
  const pat = d.pat;

  const sp = animal.species;
  const hint = sp ? (typeof sp.render === 'function' ? sp.render(d.params) : sp.render) || {} : {};
  const markColor = hint.markColor || [0.016, 0.0105, 0.0075];
  const leatherTint = Math.max(+hint.leatherTint || 0, hint.noseTint ? 1 : 0);
  const darkNose = [0.05, 0.042, 0.04];
  const darkSkin = [0.012, 0.01, 0.01];
  const mouthColor = [0.25, 0.08, 0.08];

  for (let i = 0; i < nV; i++) {
    const o = i * 4;
    const r = tint[o], g = tint[o + 1], b = tint[o + 2];
    const mat = Math.floor(tint[o + 3] + 0.5);
    let cr = r, cg = g, cb = b;

    if (mat === 1) {
      // nose leather: dark by default, tinted when the species asks for leatherTint / noseTint
      cr = darkNose[0] * (1 - leatherTint) + r * leatherTint;
      cg = darkNose[1] * (1 - leatherTint) + g * leatherTint;
      cb = darkNose[2] * (1 - leatherTint) + b * leatherTint;
    } else if (mat === 2) {
      cr = darkSkin[0]; cg = darkSkin[1]; cb = darkSkin[2];
    } else if (mat === 3) {
      cr = mouthColor[0]; cg = mouthColor[1]; cb = mouthColor[2];
    }

    // coat pattern spots (negative pattern values lie inside the pattern colour)
    const spot = smoothstep(0.02, -0.02, coat[o]) * Math.max(0, pat[o + 3]);
    if (spot > 0) {
      cr += (pat[o] - cr) * spot;
      cg += (pat[o + 1] - cg) * spot;
      cb += (pat[o + 2] - cb) * spot;
    }
    // crisp facial marks (tear lines, eye rims, lips, tail rings)
    const mark = smoothstep(0.02, -0.02, coat[o + 1]);
    if (mark > 0) {
      cr += (markColor[0] - cr) * mark;
      cg += (markColor[1] - cg) * mark;
      cb += (markColor[2] - cb) * mark;
    }

    colors[i * 3] = clamp01(cr);
    colors[i * 3 + 1] = clamp01(cg);
    colors[i * 3 + 2] = clamp01(cb);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.78, metalness: 0.02, side: THREE.DoubleSide,
  });
  const body = new THREE.Mesh(geo, mat);
  body.name = cleanName(recipe.name);
  body.castShadow = true;
  body.receiveShadow = true;

  const root = new THREE.Group();
  root.name = cleanName(recipe.name);
  root.add(body);

  // Simple glossy eye spheres from the build data, for viewers that show the GLB alone.
  if (Array.isArray(d.eyes)) {
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x080808, roughness: 0.14, metalness: 0.08 });
    d.eyes.forEach((e, i) => {
      if (!e || !e.c || !e.spec) return;
      const rad = Math.max(0.003, (e.spec.r || 0.01) * (e.scale || 1) * 1.1);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(rad, 14, 10), eyeMat);
      eye.name = `eye-${i}`;
      eye.position.set(e.c[0], e.c[1], e.c[2]);
      root.add(eye);
    });
  }

  return { root, owned: true };
}

function exportSafeMaterial(src, cache) {
  if (!src) return new THREE.MeshStandardMaterial({ color: 0x9ba1ad, roughness: 0.7 });
  if (cache.has(src)) return cache.get(src);
  let m;
  if (src.isMeshStandardMaterial || src.isMeshPhysicalMaterial || src.isMeshBasicMaterial) {
    m = src.clone();
    if ('map' in m) m.map = src.map || null;
    if (src.isMeshStandardMaterial || src.isMeshPhysicalMaterial) {
      if (src.emissiveMap) m.emissiveMap = src.emissiveMap;
      if (src.roughnessMap) m.roughnessMap = src.roughnessMap;
      if (src.normalMap) m.normalMap = src.normalMap;
    }
  } else {
    m = new THREE.MeshStandardMaterial({
      color: src.color ? src.color.clone() : new THREE.Color(0x9ba1ad),
      roughness: 0.65,
      metalness: 0.1,
    });
    if (src.map) m.map = src.map;
    if (src.emissive) { m.emissive.copy(src.emissive); m.emissiveIntensity = src.emissiveIntensity ?? 1; }
    m.transparent = !!src.transparent;
    m.opacity = src.opacity ?? 1;
  }
  m.wireframe = false;
  cache.set(src, m);
  return m;
}

function buildCustomRoot(adapter, recipe) {
  const creature = adapter.creature;
  const src = creature.root;
  src.updateMatrixWorld(true);
  const matCache = new Map();

  const makeExportMaterial = (orig) => Array.isArray(orig)
    ? orig.map((x) => exportSafeMaterial(x, matCache))
    : exportSafeMaterial(orig, matCache);

  const copyNode = (o) => {
    if (o.isPoints || o.isLine || o.isLineSegments || o.isSprite || o.isLight || o.isCamera) return null;
    if (o.isMesh) {
      const orig = o.material;
      const single = Array.isArray(orig) ? null : orig;
      const overlay = o.userData.noStage || (single && single.isMeshBasicMaterial && single.depthTest === false);
      const debugMat = single && (single.wireframe === true || single === creature.wireMat || single === creature.clayMat);
      if (overlay || debugMat) return null;
      let mesh;
      if (o.isInstancedMesh) {
        mesh = new THREE.InstancedMesh(o.geometry, makeExportMaterial(orig), o.count);
        mesh.instanceMatrix.copy(o.instanceMatrix);
      } else {
        mesh = new THREE.Mesh(o.geometry, makeExportMaterial(orig));
      }
      mesh.name = o.name || '';
      mesh.position.copy(o.position);
      mesh.quaternion.copy(o.quaternion);
      mesh.scale.copy(o.scale);
      mesh.castShadow = o.castShadow;
      mesh.receiveShadow = o.receiveShadow;
      return mesh;
    }
    const group = new THREE.Group();
    group.name = o.name || '';
    group.position.copy(o.position);
    group.quaternion.copy(o.quaternion);
    group.scale.copy(o.scale);
    for (const child of o.children) {
      const c = copyNode(child);
      if (c) group.add(c);
    }
    if (group.children.length === 0) return null;
    return group;
  };

  const root = new THREE.Group();
  root.name = cleanName(recipe.name);
  // keep the creature root's own transform (size scaling), copied as a child so the GLB root stays clean
  const inner = copyNode(src);
  if (inner) root.add(inner);
  root.updateMatrixWorld(true);
  return { root, owned: false };
}

/** Build a GLB ArrayBuffer for the current studio adapter. */
export async function exportCreatureGLB(adapter, recipe) {
  if (!adapter) throw new Error('No creature is loaded.');
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const built = adapter.kind === 'library' ? buildLibraryRoot(adapter, recipe) : buildCustomRoot(adapter, recipe);
  const { root, owned } = built;
  root.updateMatrixWorld(true);
  try {
    const exporter = new GLTFExporter();
    const out = await exporter.parseAsync(root, { binary: true, onlyVisible: true });
    return out;
  } finally {
    if (owned) {
      const seenMat = new Set();
      root.traverse((o) => {
        if (!o.isMesh) return;
        o.geometry?.dispose?.();
        if (o.material && !seenMat.has(o.material)) { seenMat.add(o.material); o.material.dispose?.(); }
      });
    }
  }
}
