import * as THREE from 'three';

// Builds a self-contained three.js subtree for a creature and converts it to a
// binary glTF (GLB) with a skeleton and baked animation clips.
// - Library animals: a real SkinnedMesh bound to the procedural skeleton, plus
//   every dock clip (idle, gaits, actions) baked to bone TRS tracks.
// - Custom creatures: the animated part hierarchy is copied and each clip is
//   baked to node TRS tracks, plus a named reference skeleton built from the
//   creature's rig points and bones.

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const BAKE_FPS = 20;

function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function cleanName(name) {
  return String(name || 'Creature').replace(/[^\w\- ]+/g, '').trim() || 'Creature';
}

function safeName(name, fallback = 'node') {
  const s = String(name || '').replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
  return s || fallback;
}

function uniqueName(base, used) {
  let name = base;
  let i = 2;
  while (used.has(name)) name = `${base}_${i++}`;
  used.add(name);
  return name;
}

function libraryColors(animal) {
  const d = animal.data;
  const nV = d.nV;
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
      cr = darkNose[0] * (1 - leatherTint) + r * leatherTint;
      cg = darkNose[1] * (1 - leatherTint) + g * leatherTint;
      cb = darkNose[2] * (1 - leatherTint) + b * leatherTint;
    } else if (mat === 2) {
      cr = darkSkin[0]; cg = darkSkin[1]; cb = darkSkin[2];
    } else if (mat === 3) {
      cr = mouthColor[0]; cg = mouthColor[1]; cb = mouthColor[2];
    }

    const spot = smoothstep(0.02, -0.02, coat[o]) * Math.max(0, pat[o + 3]);
    if (spot > 0) {
      cr += (pat[o] - cr) * spot;
      cg += (pat[o + 1] - cg) * spot;
      cb += (pat[o + 2] - cb) * spot;
    }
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
  return colors;
}

function buildLibrarySkeleton(animal, root) {
  const sk = animal.render.skeleton;
  const defs = sk.defs;
  const used = new Set();
  const index = new Map();
  const bones = defs.map((def, i) => {
    index.set(def.name, i);
    const bone = new THREE.Bone();
    bone.name = uniqueName(safeName(def.name, `bone_${i}`), used);
    return bone;
  });
  defs.forEach((def, i) => {
    const pi = def.parent !== null && def.parent !== undefined && index.has(def.parent) ? index.get(def.parent) : -1;
    const local = new THREE.Matrix4();
    if (pi >= 0) local.copy(sk.bind[pi]).invert().multiply(sk.bind[i]);
    else local.copy(sk.bind[i]);
    local.decompose(bones[i].position, bones[i].quaternion, bones[i].scale);
    if (pi >= 0) bones[pi].add(bones[i]);
  });
  const armature = new THREE.Group();
  armature.name = 'Armature';
  defs.forEach((def, i) => {
    const hasParent = def.parent !== null && def.parent !== undefined && index.has(def.parent);
    if (!hasParent) armature.add(bones[i]);
  });
  root.add(armature);
  const skeleton = new THREE.Skeleton(bones, sk.bind.map((m) => m.clone().invert()));
  return { bones, skeleton, index, defs, bind: sk.bind };
}

function buildLibraryRoot(adapter, recipe) {
  const animal = adapter.animal;
  const d = animal.data;
  const nV = d.nV;
  const colors = libraryColors(animal);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(d.pos.slice(), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(d.nrm.slice(), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from(d.skinIndex), 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from(d.skinWeight), 4));
  geo.setIndex(new THREE.BufferAttribute(d.index.slice(), 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.78, metalness: 0.02, side: THREE.DoubleSide,
  });
  const body = new THREE.SkinnedMesh(geo, mat);
  body.name = cleanName(recipe.name);
  body.castShadow = true;
  body.receiveShadow = true;

  const root = new THREE.Group();
  root.name = cleanName(recipe.name);
  const skel = buildLibrarySkeleton(animal, root);
  root.add(body);
  body.bind(skel.skeleton, new THREE.Matrix4());

  // Simple glossy eye spheres from the build data, attached to the head bone so they
  // follow the head animation.
  if (Array.isArray(d.eyes)) {
    let headIdx = -1;
    for (let i = 0; i < skel.defs.length; i++) {
      if (/head|skull/i.test(skel.defs[i].name || '') && !/headJ|tail/.test(skel.defs[i].name || '')) { headIdx = i; break; }
    }
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x080808, roughness: 0.14, metalness: 0.08 });
    const invHead = headIdx >= 0 ? new THREE.Matrix4().copy(skel.bind[headIdx]).invert() : null;
    const eyeParent = headIdx >= 0 ? skel.bones[headIdx] : root;
    d.eyes.forEach((e, i) => {
      if (!e || !e.c || !e.spec) return;
      const rad = Math.max(0.003, (e.spec.r || 0.01) * (e.scale || 1) * 1.1);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(rad, 14, 10), eyeMat);
      eye.name = `eye_${i}`;
      if (invHead) {
        const p = new THREE.Vector3(e.c[0], e.c[1], e.c[2]).applyMatrix4(invHead);
        eye.position.copy(p);
      } else {
        eye.position.set(e.c[0], e.c[1], e.c[2]);
      }
      eyeParent.add(eye);
    });
  }

  return { root, owned: true, skel };
}

function makeTracks(name, times, values) {
  // values: { pos: number[][], quat: number[][], scale: number[][] }
  const tracks = [];
  const n = times.length;
  if (!n) return tracks;
  const hasPos = values.pos.some((p) => p.some((v, k) => Math.abs(v - values.pos[0][k]) > 1e-4));
  const hasScale = values.scale.some((p) => p.some((v, k) => Math.abs(v - values.scale[0][k]) > 1e-4));
  const hasQuat = values.quat.some((q) => {
    const q0 = values.quat[0];
    const dot = Math.abs(q[0] * q0[0] + q[1] * q0[1] + q[2] * q0[2] + q[3] * q0[3]);
    return dot < 0.99999;
  });
  if (hasPos) {
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) arr.set(values.pos[i], i * 3);
    tracks.push(new THREE.VectorKeyframeTrack(`${name}.position`, times, arr));
  }
  if (hasQuat) {
    const arr = new Float32Array(n * 4);
    const prev = [values.quat[0][0], values.quat[0][1], values.quat[0][2], values.quat[0][3]];
    for (let i = 0; i < n; i++) {
      const q = values.quat[i];
      const dot = q[0] * prev[0] + q[1] * prev[1] + q[2] * prev[2] + q[3] * prev[3];
      const s = dot < 0 ? -1 : 1;
      arr[i * 4] = q[0] * s; arr[i * 4 + 1] = q[1] * s; arr[i * 4 + 2] = q[2] * s; arr[i * 4 + 3] = q[3] * s;
      prev[0] = arr[i * 4]; prev[1] = arr[i * 4 + 1]; prev[2] = arr[i * 4 + 2]; prev[3] = arr[i * 4 + 3];
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, arr));
  }
  if (hasScale) {
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) arr.set(values.scale[i], i * 3);
    tracks.push(new THREE.VectorKeyframeTrack(`${name}.scale`, times, arr));
  }
  return tracks;
}

function bakeLibraryAnimations(adapter, skel) {
  const animal = adapter.animal;
  const liveSk = animal.render.skeleton;
  const nB = skel.bones.length;
  const parent = skel.defs.map((def) => {
    if (def.parent === null || def.parent === undefined) return -1;
    const i = skel.index.get(def.parent);
    return i === undefined ? -1 : i;
  });
  const defs = adapter.clips || [];
  const clips = [];
  const prevClip = adapter.currentClip;
  const dt = 1 / BAKE_FPS;
  const invParent = new THREE.Matrix4();
  const local = new THREE.Matrix4();
  const world = skel.bones.map(() => new THREE.Matrix4());
  const tmpPos = new THREE.Vector3(), tmpQuat = new THREE.Quaternion(), tmpScale = new THREE.Vector3();

  const resetAnimal = () => {
    try { animal.stopAction(); } catch (e) { /* ignore */ }
    try { animal.stop(); } catch (e) { /* ignore */ }
    try { animal.velocity?.set(0, 0, 0); animal.position?.set(0, 0, 0); } catch (e) { /* ignore */ }
    try { if (animal.motion?.input) { animal.motion.input.follow = null; animal.motion.input.target = null; animal.motion.input.look = null; } } catch (e) { /* ignore */ }
    try { liveSk.bones.forEach((b, i) => b.matrixWorld.copy(liveSk.bind[i])); } catch (e) { /* ignore */ }
  };

  for (const clip of defs) {
    const kind = clip.kind || 'idle';
    const dur = kind === 'action' ? (clip.duration || 2.4) : kind === 'move' ? 2.0 : 2.0;
    resetAnimal();
    let warm = 0;
    try {
      if (kind === 'move') {
        animal.move({ speed: clip.speed || 1.6, heading: 0, gait: clip.gait });
        warm = 0.7;
      } else if (kind === 'action') {
        animal.stop(); animal.stopAction();
        animal.play(clip.action || clip.id);
      } else {
        animal.move({ speed: 0, heading: 0 });
        warm = 0.25;
      }
    } catch (e) { console.warn('[glb] clip setup failed', clip.id, e); }
    try { animal.position?.set(0, 0, 0); animal.velocity?.set(0, 0, 0); } catch (e) { /* ignore */ }
    for (let t = 0; t < warm; t += dt) animal.update(dt);
    const startPos = animal.position ? animal.position.clone() : new THREE.Vector3();
    const frames = Math.max(2, Math.round(dur * BAKE_FPS) + 1);
    const times = new Float32Array(frames);
    for (let i = 0; i < frames; i++) times[i] = +(i * dt).toFixed(4);
    const records = Array.from({ length: nB }, () => ({ pos: [], quat: [], scale: [] }));

    for (let f = 0; f < frames; f++) {
      if (f > 0) animal.update(dt);
      const driftX = animal.position ? animal.position.x - startPos.x : 0;
      const driftZ = animal.position ? animal.position.z - startPos.z : 0;
      for (let i = 0; i < nB; i++) {
        world[i].copy(liveSk.bones[i].matrixWorld);
        // keep every clip in place horizontally; vertical jump/pounce lift stays
        world[i].elements[12] -= driftX;
        world[i].elements[14] -= driftZ;
        if (parent[i] >= 0) {
          invParent.copy(world[parent[i]]).invert();
          local.multiplyMatrices(invParent, world[i]);
        } else {
          local.copy(world[i]);
        }
        local.decompose(tmpPos, tmpQuat, tmpScale);
        records[i].pos.push([tmpPos.x, tmpPos.y, tmpPos.z]);
        records[i].quat.push([tmpQuat.x, tmpQuat.y, tmpQuat.z, tmpQuat.w]);
        records[i].scale.push([tmpScale.x, tmpScale.y, tmpScale.z]);
      }
    }
    const tracks = [];
    for (let i = 0; i < nB; i++) tracks.push(...makeTracks(skel.bones[i].name, times, records[i]));
    clips.push(new THREE.AnimationClip(safeName(clip.id, `clip_${clips.length}`), dur, tracks));
  }

  // Restore the live animal to the clip it was showing.
  try {
    resetAnimal();
    adapter.setClip(prevClip, { heading: 0 });
    adapter.group.position.set(0, 0, 0);
  } catch (e) { /* ignore */ }
  return clips;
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

function buildRigArmature(creature, parent, used) {
  const pts = (creature.rigPoints || []).map((p) => (p && p.isVector3 ? p.clone() : new THREE.Vector3(p[0], p[1], p[2])));
  if (!pts.length) return null;
  const names = creature.rigPointNames || [];
  const adj = pts.map(() => []);
  for (const [a, b] of creature.rigBones || []) {
    if (!pts[a] || !pts[b] || a === b) continue;
    adj[a].push(b); adj[b].push(a);
  }
  const seen = new Uint8Array(pts.length);
  const par = new Int32Array(pts.length).fill(-1);
  const order = [];
  for (let s = 0; s < pts.length; s++) {
    if (seen[s]) continue;
    seen[s] = 1;
    const q = [s];
    while (q.length) {
      const u = q.shift();
      order.push(u);
      for (const v of adj[u]) {
        if (seen[v]) continue;
        seen[v] = 1; par[v] = u; q.push(v);
      }
    }
  }
  const arm = new THREE.Group();
  arm.name = 'Skeleton';
  const nodes = new Map();
  for (const i of order) {
    const n = new THREE.Object3D();
    n.name = uniqueName(`rig_${i}_${safeName(names[i], 'joint')}`, used);
    nodes.set(i, n);
  }
  for (const i of order) {
    const n = nodes.get(i);
    if (par[i] >= 0) {
      n.position.copy(pts[i]).sub(pts[par[i]]);
      nodes.get(par[i]).add(n);
    } else {
      n.position.copy(pts[i]);
      arm.add(n);
    }
  }
  parent.add(arm);
  return arm;
}

function buildCustomRoot(adapter, recipe) {
  const creature = adapter.creature;
  const src = creature.root;
  src.updateMatrixWorld(true);
  const matCache = new Map();
  const used = new Set();
  const nodeMap = new Map();
  let nid = 0;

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
      mesh.name = uniqueName(o.name ? safeName(o.name) : `mesh_${nid++}`, used);
      mesh.position.copy(o.position);
      mesh.quaternion.copy(o.quaternion);
      mesh.scale.copy(o.scale);
      mesh.castShadow = o.castShadow;
      mesh.receiveShadow = o.receiveShadow;
      nodeMap.set(o, mesh);
      return mesh;
    }
    const group = new THREE.Group();
    group.name = uniqueName(o.name ? safeName(o.name) : `group_${nid++}`, used);
    group.position.copy(o.position);
    group.quaternion.copy(o.quaternion);
    group.scale.copy(o.scale);
    for (const child of o.children) {
      const c = copyNode(child);
      if (c) group.add(c);
    }
    if (group.children.length === 0) return null;
    nodeMap.set(o, group);
    return group;
  };

  const root = new THREE.Group();
  root.name = cleanName(recipe.name);
  const inner = copyNode(src);
  if (inner) root.add(inner);

  // Reference skeleton in bind pose, placed in the same local space as the model.
  if (inner) {
    const modelCopy = nodeMap.get(creature.model) || inner;
    buildRigArmature(creature, modelCopy, used);
  }

  const entries = [];
  for (const [srcNode, copy] of nodeMap) {
    if (srcNode.isMesh || copy.isMesh) entries.push({ src: srcNode, node: copy });
    else entries.push({ src: srcNode, node: copy });
  }
  return { root, owned: false, entries };
}

function bakeCustomAnimations(adapter, entries) {
  const creature = adapter.creature;
  const defs = adapter.clips || [];
  const clips = [];
  const prevClip = creature.currentClip;
  const dt = 1 / BAKE_FPS;
  const tmpPos = new THREE.Vector3(), tmpQuat = new THREE.Quaternion(), tmpScale = new THREE.Vector3();

  const record = (clip) => {
    const kind = clip.kind || 'idle';
    const dur = clip.duration || (kind === 'move' ? 2.0 : 2.4);
    try { creature.setClip(clip.id, { restart: true }); } catch (e) { /* ignore */ }
    creature.update(0);
    const frames = Math.max(2, Math.round(dur * BAKE_FPS) + 1);
    const times = new Float32Array(frames);
    for (let i = 0; i < frames; i++) times[i] = +(i * dt).toFixed(4);
    const records = entries.map(() => ({ pos: [], quat: [], scale: [] }));
    for (let f = 0; f < frames; f++) {
      if (f > 0) creature.update(dt);
      for (let i = 0; i < entries.length; i++) {
        const n = entries[i].src;
        tmpPos.copy(n.position); tmpQuat.copy(n.quaternion); tmpScale.copy(n.scale);
        const rec = records[i];
        rec.pos.push([tmpPos.x, tmpPos.y, tmpPos.z]);
        rec.quat.push([tmpQuat.x, tmpQuat.y, tmpQuat.z, tmpQuat.w]);
        rec.scale.push([tmpScale.x, tmpScale.y, tmpScale.z]);
      }
    }
    const tracks = [];
    for (let i = 0; i < entries.length; i++) tracks.push(...makeTracks(entries[i].node.name, times, records[i]));
    return new THREE.AnimationClip(safeName(clip.id, `clip_${clips.length}`), dur, tracks);
  };

  for (const clip of defs) {
    try { clips.push(record(clip)); } catch (e) { console.warn('[glb] custom bake failed', clip.id, e); }
  }
  try {
    creature.setClip(prevClip, { restart: true });
    creature.update(0);
  } catch (e) { /* ignore */ }
  return clips;
}

/** Build a GLB ArrayBuffer for the current studio adapter. */
export async function exportCreatureGLB(adapter, recipe) {
  if (!adapter) throw new Error('No creature is loaded.');
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  let root, owned, animations = [];
  if (adapter.kind === 'library') {
    const built = buildLibraryRoot(adapter, recipe);
    root = built.root; owned = built.owned;
    animations = bakeLibraryAnimations(adapter, built.skel);
  } else {
    const built = buildCustomRoot(adapter, recipe);
    root = built.root; owned = built.owned;
    animations = bakeCustomAnimations(adapter, built.entries);
  }
  root.updateMatrixWorld(true);
  try {
    const exporter = new GLTFExporter();
    const out = await exporter.parseAsync(root, { binary: true, onlyVisible: true, animations });
    return out;
  } finally {
    if (owned) {
      const seenMat = new Set();
      const seenGeo = new Set();
      root.traverse((o) => {
        if (!o.isMesh && !o.isSkinnedMesh) return;
        if (o.geometry && !seenGeo.has(o.geometry)) { seenGeo.add(o.geometry); o.geometry.dispose?.(); }
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) if (m && !seenMat.has(m)) { seenMat.add(m); m.dispose?.(); }
      });
    }
  }
}
