import * as THREE from 'three';

/**
 * Shared base for the hand-sculpted procedural showpieces (dragon, clockwork hound,
 * praying mantis, monarch butterfly). They expose the same small presentation API as the
 * skinned library animals so the studio pipeline can replay build stages for all of them.
 */
export class CustomCreature {
  constructor({ clips = [], radius = 1, center = new THREE.Vector3(0, 0.5, 0), flyY = 0, size = 1 } = {}) {
    this.root = new THREE.Group();
    this.root.name = 'creature-root';
    this.size = size;
    if (size !== 1) this.root.scale.setScalar(size);
    this.model = new THREE.Group();
    this.root.add(this.model);
    this.root.userData.creature = this;
    this.clips = clips;
    this.info = { radius: radius * size, center: center.clone().multiplyScalar(size), flyY: flyY * size };
    this.rigPoints = [];
    this.rigBones = [];
    this.rigColors = {};
    this.time = 0;
    this.currentClip = 'idle';
    this.clipTime = 0;
    this.actionPulse = 0;
    this.motionSpeed = 0;
    this.disposables = [];
    this.meshes = [];
    this.fxGroups = [];
    this._clipless = true;

    this.clayMat = new THREE.MeshStandardMaterial({ color: 0x9ba1ad, roughness: 0.62, metalness: 0.05 });
    this.wireMat = new THREE.MeshBasicMaterial({ color: 0x65d8f2, wireframe: true, transparent: true, opacity: 0.9 });
    this.skeletonGroup = new THREE.Group();
    this.skeletonGroup.visible = false;
    this.skeletonGroup.renderOrder = 30;
    this.model.add(this.skeletonGroup);
    this.skeletonVisible = false;
    this.weightsOn = false;
    this.rep = 'final';
    this.extraDetailGroups = [];
  }

  /** Register every renderable mesh under the model (call after construction). */
  collectMeshes() {
    this.meshes.length = 0;
    this.model.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      if (o.userData.noStage) return;
      o.castShadow = true;
      o.receiveShadow = true;
      o.userData.origMat = o.material;
      this.meshes.push(o);
    });
    this.buildSkeletonDisplay();
  }

  buildSkeletonDisplay() {
    while (this.skeletonGroup.children.length) {
      const c = this.skeletonGroup.children.pop();
      c.geometry?.dispose?.();
      if (c.material && c.material !== this.skeletonMat) c.material.dispose?.();
    }
    if (!this.rigPoints.length) return;
    const pts = this.rigPoints.map((p) => (p.isVector3 ? p.clone() : new THREE.Vector3(p[0], p[1], p[2])));
    const pos = [];
    this.rigBones.forEach(([a, b]) => {
      const pa = pts[a], pb = pts[b];
      if (!pa || !pb) return;
      pos.push(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.skeletonMat = this.skeletonMat || new THREE.LineBasicMaterial({ color: 0xfff0d8, transparent: true, opacity: 0.98, depthTest: false });
    const lines = new THREE.LineSegments(geo, this.skeletonMat);
    lines.renderOrder = 30;
    lines.frustumCulled = false;
    this.skeletonGroup.add(lines);

    const jointGeo = new THREE.SphereGeometry(1, 12, 8);
    const col = new THREE.Color();
    pts.forEach((p, i) => {
      let color = 0xffb066;
      const n = this.rigPointNames?.[i] || '';
      if (/^FL|^HL/.test(n)) color = 0x4fc3e8;
      else if (/^FR|^HR/.test(n)) color = 0x5c86ef;
      else if (/^wing|^finger/.test(n)) color = 0xb08cff;
      else if (/^tail/.test(n)) color = 0xff8c58;
      else if (/^head|^jaw/.test(n)) color = 0xffd18a;
      const mat = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.98 });
      const s = new THREE.Mesh(jointGeo, mat);
      s.position.copy(p);
      s.scale.setScalar(this.jointSize || 0.035);
      s.renderOrder = 31;
      s.userData.noStage = true;
      this.skeletonGroup.add(s);
    });
    jointGeo.userData.shared = true;
    this.skeletonGroup.visible = false;
  }

  /** Presentation used by the studio build replay and inspect toggles. */
  applyView({ rep = 'final', skeleton = false, weights = false } = {}) {
    this.rep = rep;
    this.weightsOn = weights;
    const showSkeleton = skeleton || weights || rep === 'skeleton' || rep === 'weights';
    this.skeletonGroup.visible = showSkeleton && this.rigPoints.length > 0;
    const hideModel = rep === 'skeleton';
    // depthTest false lines need a high render order; keep the group visible for stage skeleton
    this.model.traverse((o) => {
      if (!o.isMesh) return;
      if (o.userData.noStage || o.userData.fx) return;
      o.visible = !hideModel;
    });
    const useClay = rep === 'volume' || rep === 'weights' || rep === 'chassis';
    const useWire = rep === 'wireframe' || weights || rep === 'rigging';
    for (const m of this.meshes) {
      const orig = m.userData.origMat;
      if (!orig) continue;
      if (useClay) {
        m.material = this.clayMat;
      } else if (useWire && rep === 'wireframe') {
        m.material = this.wireMat;
      } else if (weights) {
        m.material = this.wireMat;
      } else {
        m.material = orig;
      }
      if (m.material && m.material !== this.clayMat && m.material !== this.wireMat && 'wireframe' in m.material) {
        m.material.wireframe = false;
      }
      if (rep === 'volume' || rep === 'chassis') m.material = this.clayMat;
    }
    // extra detail layers (wing dust, embers, etc.) only appear once the model is complete
    const final = rep === 'final';
    this.effectsEnabled = final;
    for (const g of this.extraDetailGroups) g.visible = final;
    for (const g of this.fxGroups) g.visible = final;
    this.applyRepExtras(rep);
  }

  /**
   * Count triangles/parts and fit the camera info to the real mesh bounds. Every
   * hand-built creature calls this after construction so tall or wide builds are
   * never cropped, and so plan stats match the rendered geometry.
   */
  calcStats({ frame = true } = {}) {
    let tris = 0, parts = 0;
    const fx = new Set(this.fxGroups || []);
    const isFx = (o) => { for (let p = o; p; p = p.parent) if (fx.has(p)) return true; return false; };
    const box = new THREE.Box3();
    const tmp = new THREE.Box3();
    this.root.updateMatrixWorld(true);
    this.root.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      if (o.userData.noStage || isFx(o)) return;
      parts++;
      const g = o.geometry;
      const n = g.index ? g.index.count : g.attributes.position?.count || 0;
      tris += Math.floor(n / 3);
      if (!g.boundingBox) g.computeBoundingBox();
      if (g.boundingBox) {
        tmp.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
        box.union(tmp);
      }
    });
    this.stats = { triangles: tris, joints: this.rigPoints.length, parts, shells: 0 };
    if (frame && !box.isEmpty()) {
      const c = box.getCenter(new THREE.Vector3());
      const sz = box.getSize(new THREE.Vector3());
      const halfH = sz.y * 0.5;
      const horiz = 0.5 * Math.hypot(sz.x, sz.z);
      this.info.center.copy(c);
      // Fit the full height with margin, and the horizontal footprint for a 4:3 window.
      this.info.radius = Math.max(0.25, halfH * 1.25, horiz * 0.95);
      this.info.heightCm = sz.y * 100;
      this.info.lengthCm = sz.z * 100;
      this.info.widthCm = sz.x * 100;
      this.info.bbox = { minX: box.min.x, maxX: box.max.x, minY: box.min.y, maxY: box.max.y, minZ: box.min.z, maxZ: box.max.z };
    }
    return this.stats;
  }

  applyRepExtras(_rep) {}
  setFxVisible(on) {
    this.effectsEnabled = on;
    for (const g of this.fxGroups) g.visible = on;
  }

  setClip(id, { restart = false } = {}) {
    if (this.currentClip === id && !restart) return;
    this.currentClip = id;
    this.clipTime = 0;
    this.onClipStart?.(id);
  }

  update(dt) {
    this.time += dt;
    this.clipTime += dt;
  }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse((o) => {
      if (o.isMesh) {
        if (!o.geometry.userData?.shared) o.geometry.dispose?.();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (!m) continue;
          if (m.userData?.sharedMat) continue;
          for (const k of ['map', 'bumpMap', 'roughnessMap', 'alphaMap', 'emissiveMap']) {
            const tex = m[k];
            if (tex && !tex.userData?.cached) tex.dispose?.();
          }
          m.dispose?.();
        }
      }
    });
    for (const d of this.disposables) d?.dispose?.();
  }
}

export function makeRootRig() {
  return { points: [], names: [], bones: [] };
}
