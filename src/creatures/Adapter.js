import * as THREE from 'three';
import { Dragon } from './custom/Dragon.js';
import { RobotDog } from './custom/RobotDog.js';
import { Mantis } from './custom/Mantis.js';
import { Butterfly } from './custom/Butterfly.js';
import { Android } from './custom/Android.js';
import { Alien } from './custom/Alien.js';
import { Ufo } from './custom/Ufo.js';
import { idleClipId } from './clips.js';

const CUSTOM_CLASSES = { dragon: Dragon, robot: RobotDog, mantis: Mantis, butterfly: Butterfly, android: Android, alien: Alien, ufo: Ufo };

const GAIT_ORDER = ['walk', 'trot', 'canter', 'gallop', 'sprint', 'bound', 'halfbound', 'run', 'scuttle', 'slither', 'crawl', 'hop', 'shuffle'];
const ACTION_ORDER = ['roar', 'attack', 'hit', 'pounce', 'strike', 'burst', 'groom', 'greet', 'rear', 'playbow', 'scurry', 'croak', 'stalk', 'sniff', 'listen', 'dig', 'box', 'periscope', 'binky', 'alert', 'bleat', 'grunt', 'frolic', 'loaf', 'knead', 'slowblink', 'swish', 'shake', 'moo', 'chew', 'lick', 'wallow', 'root'];

export function clipLabel(id) {
  if (id === 'idle') return 'Idle';
  const special = { playbow: 'Play bow', slowblink: 'Slow blink', standup: 'Stand up' };
  if (special[id]) return special[id];
  return id.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
}

export function fmt(n) {
  return Math.round(n).toLocaleString('en-US');
}

export class Adapter {
  constructor(recipe, opts = {}) {
    this._groundHeight = (opts && typeof opts.groundHeight === 'function') ? opts.groundHeight : ((x, z) => 0);
    this.recipe = recipe;
    this.kind = recipe.source === 'library' ? 'library' : 'custom';
    this.group = new THREE.Group();
    this.group.name = 'creature-adapter';
    this.overlay = new THREE.Group();
    this.overlay.visible = false;
    this.overlay.renderOrder = 40;
    this.skeletonVisible = false;
    this.weightsOn = false;
    this.stage = 'final';
    this.overlayBuilt = false;
    this.treadmill = false;
    this.clipMap = new Map();
    this.clips = [];
    this.oneShotUntil = 0;
    this.currentClip = 'idle';
    this.clock = 0;
    this.onDone = null;
  }

  async init({ worker = true, ground = null, water = null, position = null, heading = 0, onProgress = null } = {}) {
    const rec = this.recipe;
    if (rec.source === 'library') {
      // Lazy-load the procedural-animals core so species modules are fetched on demand
      // instead of being bundled into the initial index chunk.
      const [{ createAnimal, setWorkerFactory }, AnimalWorkerMod] = await Promise.all([
        import('../../vendor/procedural-animals/src/index.js'),
        import('../animal.worker.js?worker'),
      ]);
      try { setWorkerFactory(() => new AnimalWorkerMod.default()); } catch (err) { console.warn('Worker factory unavailable, builds will run on the main thread.', err); }
      const opts = {
        ...rec.options, ground: ground || (() => 0), worker, onProgress: onProgress || undefined,
      };
      if (water) opts.water = water;
      if (position) opts.position = position;
      opts.heading = heading;
      let animal;
      try {
        animal = await createAnimal(rec.species, opts);
      } catch (err) {
        console.warn('[adapter] worker build failed, retrying on main thread', err);
        animal = await createAnimal(rec.species, { ...opts, worker: false });
      }
      this.animal = animal;
      this.group.add(animal.object);
      this.buildLibraryInfo();
      this.buildLibraryClips();
      this.buildLibraryOverlay();
      this.applyStage('final');
    } else {
      let c;
      if (rec.custom === 'photo') {
        const { buildPhotoCreature } = await import('./custom/PhotoCreature.js');
        c = buildPhotoCreature(rec.options || {});
      } else if (rec.custom === 'glb') {
        const { buildGlbCreature } = await import('./custom/GlbCreature.js');
        c = await buildGlbCreature(rec.options || {});
      } else if (rec.custom === 'modular') {
        const { buildCreature } = await import('../creatures/builder.js');
        c = buildCreature(rec.options || {});
      } else {
        const Cls = CUSTOM_CLASSES[rec.custom];
        c = new Cls(rec.options || {});
      }
      this.creature = c;
      if (this.creature) this.creature.terrainHeight = this._groundHeight;
      this.group.add(c.root);
      this._physY = 0; this._physVy = 0; this._targetX = 0; this._targetZ = 0;
      this.clips = c.clips.map((cl) => ({ ...cl }));
      c.clips.forEach((cl) => this.clipMap.set(cl.id, cl));
      this.currentClip = idleClipId(this.clips);
      this.info = {
        radius: c.info.radius, center: c.info.center.clone(), camAz: c.info.camAz ?? 0.62, camEl: c.info.camEl ?? 0.26,
        flyY: c.info.flyY || 0, bbox: c.info.bbox || null,
        heightCm: c.info.heightCm || 0, lengthCm: c.info.lengthCm || 0, widthCm: c.info.widthCm || 0,
      };
      this.stats = { ...c.stats, strands: 0, bones: c.stats.joints };
      this.group.add(this.overlay);
    this.applyStage('final');
    }
    if (rec.colorOverride) this.applyColorOverride(rec.colorOverride);
    return this;
  }

  // ------------------------------------------------------------------ library data
  buildLibraryInfo() {
    const a = this.animal, d = a.data;
    const pos = d.pos;
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9;
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i], y = pos[i + 1], z = pos[i + 2];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    const center = new THREE.Vector3((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
    const ex = maxX - minX, ey = maxY - minY, ez = maxZ - minZ;
    const radius = Math.max(0.18, 0.5 * Math.sqrt(ex * ex + ey * ey + ez * ez) * 0.74);
    const swimmer = this.recipe.species === 'fish' || this.recipe.species === 'shark';
    this.info = {
      radius, center,
      camAz: this.recipe.species === 'snake' ? 0.85 : 0.62,
      camEl: 0.24,
      flyY: 0, bbox: { minX, maxX, minY, maxY, minZ, maxZ, ex, ey, ez },
      heightCm: ey * 100, lengthCm: ez * 100, widthCm: ex * 100, swimmer,
    };
    const s = a.stats;
    const strands = Math.round(s.vertices * 2.1 + s.triangles * 0.42);
    this.stats = { triangles: s.triangles, joints: s.bones, vertices: s.vertices, strands, parts: 0 };
    this.totalClips = a.gaits.length + Math.max(1, a.actions.length - 1);
  }

  buildLibraryClips() {
    const a = this.animal;
    const clips = [];
    clips.push({ id: 'idle', label: 'Idle', kind: 'idle' });
    const gaitNames = [...a.gaits].sort((x, y) => {
      const ix = GAIT_ORDER.indexOf(x), iy = GAIT_ORDER.indexOf(y);
      return (ix < 0 ? 99 : ix) - (iy < 0 ? 99 : iy);
    });
    const pickedGaits = gaitNames.slice(0, 4);
    for (const g of pickedGaits) {
      const speed = a.gears?.[g] ?? 1.6;
      clips.push({ id: g, label: clipLabel(g), kind: 'move', speed, gait: g });
    }
    // action clips: highlight characteristic actions first
    const avail = a.actions.filter((n) => !['idle', 'stand', 'death', 'sit', 'lie', 'sleep', 'eat', 'drink', 'jump', 'takeoff', 'land', 'perch', 'glide', 'flap'].includes(n));
    const ordered = [];
    for (const n of ACTION_ORDER) if (avail.includes(n)) ordered.push(n);
    for (const n of avail) if (!ordered.includes(n)) ordered.push(n);
    for (const n of ordered.slice(0, 7)) {
      clips.push({ id: n, label: clipLabel(n), kind: 'action', action: n, duration: 2.4 });
    }
    this.clips = clips;
    this.clipMap.clear();
    clips.forEach((c) => this.clipMap.set(c.id, c));
  }

  buildLibraryOverlay() {
    const a = this.animal;
    const sk = a.render.skeleton;
    const defs = sk.defs;
    const boneCount = defs.length;
    this.overlayInfo = [];
    const linePos = new Float32Array(boneCount * 6);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
    this.overlayLineGeo = lineGeo;
    this.overlayMat = new THREE.LineBasicMaterial({ color: 0xfff1dd, transparent: true, opacity: 0.96, depthTest: false });
    const lines = new THREE.LineSegments(lineGeo, this.overlayMat);
    lines.frustumCulled = false;
    lines.renderOrder = 41;
    this.overlay.add(lines);

    const jointGeo = new THREE.SphereGeometry(1, 10, 8);
    const jointRadius = THREE.MathUtils.clamp(this.info.radius * 0.026, 0.016, 0.06);
    for (let i = 0; i < boneCount; i++) {
      const def = defs[i];
      const head = a.data.joints[def.headJ], tail = a.data.joints[def.tailJ];
      const len = Math.hypot(tail[0] - head[0], tail[1] - head[1], tail[2] - head[2]);
      this.overlayInfo.push({ bone: sk.bones[i], len: len * 0.9 });
      // colour by region + side
      const nm = (def.name || '').toLowerCase();
      let color = 0xffb066;
      if (/tail/.test(nm)) color = 0xff8c58;
      else if (/head|skull|jaw|ear|eye|muzzle|neck/.test(nm)) color = 0xffd18a;
      else if (/spine|chest|pelvis|hips|root|body|rib|sternum/.test(nm)) color = 0x9fe3ff;
      else if (/wing|feather|scap|pri|sec|tert|alula/.test(nm)) color = 0xb08cff;
      else if (/leg|thigh|shin|calf|paw|hoof|foot|toe|forearm|arm|ankle|knee|hock|stifle|shoulder|hip|femur|tibia|metat|digit|fetlock|carpus|tarsus|flipper|fin|dorsal|caudal|pectoral|pelvic/.test(nm)) color = 0x58c9ee;
      else if (/L$|l$|_L|Left/.test(def.name || '')) color = 0x58c9ee;
      else if (/R$|r$|_R|Right/.test(def.name || '')) color = 0x6f8df2;
      const mat = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.98 });
      const s = new THREE.Mesh(jointGeo, mat);
      s.scale.setScalar(jointRadius);
      s.renderOrder = 42;
      s.frustumCulled = false;
      s.userData.overlayJoint = true;
      this.overlay.add(s);
      this.overlayInfo.push({ joint: s });
    }
    this.group.add(this.overlay);
    this.overlayBuilt = true;
    this.overlay.visible = false;
  }

  updateLibraryOverlay() {
    if (!this.overlayBuilt) return;
    const arr = this.overlayLineGeo.attributes.position.array;
    const bones = this.overlayInfo.filter((x) => x.bone);
    const e = _m.elements;
    for (let i = 0; i < bones.length; i++) {
      const { bone, len } = bones[i];
      bone.matrixWorld.toArray(e);
      const ox = e[12], oy = e[13], oz = e[14];
      const yx = e[4], yy = e[5], yz = e[6];
      arr[i * 6] = ox; arr[i * 6 + 1] = oy; arr[i * 6 + 2] = oz;
      arr[i * 6 + 3] = ox + yx * len; arr[i * 6 + 4] = oy + yy * len; arr[i * 6 + 5] = oz + yz * len;
    }
    this.overlayLineGeo.attributes.position.needsUpdate = true;
    const joints = this.overlayInfo.filter((x) => x.joint);
    for (let i = 0; i < joints.length; i++) {
      const b = bones[i].bone;
      b.matrixWorld.toArray(e);
      joints[i].joint.position.set(e[12], e[13], e[14]);
    }
  }

  /** Apply a render-quality tier (coat detail + motion LOD for library animals). */
  applyQuality(q, transition = 0) {
    if (!q) return;
    this.qualityTier = q.coat;
    if (this.kind === 'library' && this.animal) {
      try {
        this.animal.render?.setQuality?.(q.coat, { transition });
        this.animal.setLod?.(q.lod || 0);
      } catch (err) { /* quality is optional */ }
    }
    if (this.kind === 'custom' && this.creature?.setCoatQuality) {
      try { this.creature.setCoatQuality(q.coat); } catch (err) { /* quality is optional */ }
    }
  }

  // ------------------------------------------------------------------ stage / inspection views
  applyStage(rep, { skeleton = false, weights = false, wire = false } = {}) {
    this.stage = rep;
    if (this.kind === 'custom') {
      let r = rep;
      if (r === 'albedo' || r === 'skin' || r === 'coat' || r === 'details') r = 'final';
      if (r === 'rigging') r = 'weights';
      let extra = { rep: r, skeleton, weights };
      if (rep === 'final' || rep === 'skin' || rep === 'coat' || rep === 'details') {
        extra = { rep: 'final', skeleton: skeleton || false, weights: weights || false };
      }
      if (wire && rep === 'final') extra.rep = 'wireframe';
      this.creature.applyView(extra);
      return;
    }
    // library
    const a = this.animal, r = a.render;
    const clearDebug = () => { r.setDebug('weights', false); r.setDebug('material', false); r.setDebug('albedo', false); };
    let hideMeshes = false, showOverlay = false, debugMode = null, coverings = true;
    switch (rep) {
      case 'skeleton': hideMeshes = true; showOverlay = true; coverings = false; break;
      case 'rigging': hideMeshes = true; showOverlay = true; coverings = false; break;
      case 'volume': hideMeshes = false; showOverlay = false; debugMode = 'albedo'; coverings = false; break;
      case 'weights': hideMeshes = false; showOverlay = true; debugMode = 'weights'; coverings = false; break;
      case 'wireframe': hideMeshes = false; showOverlay = true; debugMode = 'material'; coverings = false; break;
      case 'skin': hideMeshes = false; showOverlay = false; debugMode = null; coverings = false; break;
      case 'details': hideMeshes = false; showOverlay = false; debugMode = null; coverings = false; break;
      case 'coat': hideMeshes = false; showOverlay = false; debugMode = null; coverings = true; break;
      case 'final': default: break;
    }
    if (rep === 'final' || rep === 'coat') {
      if (weights) { debugMode = 'weights'; showOverlay = true; coverings = false; }
      if (skeleton) { showOverlay = true; if (!weights) { hideMeshes = true; coverings = false; } }
      if (wire) { debugMode = 'material'; hideMeshes = false; showOverlay = true; coverings = false; }
    }
    // apply to the animal
    clearDebug();
    if (debugMode) r.setDebug(debugMode, true);
    r.setCoverings(coverings);
    for (const child of a.object.children) {
      if (child.userData && child.userData.overlayJoint) continue;
      // keep attachment points (non-render helpers) as they are; hide renderables only
      if (child.isMesh || (child.isGroup && child.name !== undefined)) child.visible = !hideMeshes;
    }
    // eyes & membranes are among the children; groups too. Hide everything renderable when hideMeshes.
    if (this.overlayBuilt) {
      this.overlay.visible = showOverlay;
      for (const c of this.overlay.children) c.visible = showOverlay;
    }
    this.skeletonVisible = showOverlay;
    this.weightsOn = !!weights || debugMode === 'weights';
  }

  setSkeletonOverlay(on) {
    this.skeletonToggle = on;
  }

  // ------------------------------------------------------------------ clips / motion
  setClip(id, { heading = 0 } = {}) {
    this.clock = 0;
    this.currentClip = id;
    this.treadmill = false;
    this.lastActionPromise = null;
    if (this.kind === 'custom') {
      const c = this.clipMap.get(id);
      if (!c) return null;
      this.creature.setClip(id, { restart: c.kind === 'action' });
      const jumpStat = (this.creature && this.creature._stats && this.creature._stats.jump) || 1;
      if (id === 'fly') this._physVy = 8 * jumpStat;
      else if (id === 'jump') this._physVy = 6.5 * jumpStat;
      return c;
    }
    const a = this.animal;
    const c = this.clipMap.get(id);
    if (!c) return null;
    if (c.kind === 'idle') {
      a.stopAction(); a.stop();
      this.group.position.set(0, 0, 0);
    } else if (c.kind === 'move') {
      a.stopAction();
      this.treadmill = true;
      a.move({ speed: c.speed, heading: 0, gait: c.gait });
    } else if (c.kind === 'action') {
      a.stop();
      a.stopAction();
      this.lastActionPromise = a.play(c.action);
      this.group.position.set(0, 0, 0);
    }
    return c;
  }

  /** Play-tab driving: custom creatures get root transforms, library animals use follow(). */
  drive(pos, vel, heading, speed) {
    if (this.kind === 'library') {
      this.animal.follow(pos, vel, { heading });
      return;
    }
    // Store horizontal target; vertical motion is integrated in update() with gravity.
    this._targetX = pos.x;
    this._targetZ = pos.z;
    this._heading = heading;
    this.creature.root.rotation.y = heading;
    if (this.creature._lookTarget) {
      this.creature._lookTarget.set(
        this._targetX + Math.sin(heading) * 5,
        this._physY + 1,
        this._targetZ + Math.cos(heading) * 5
      );
    }
  }

  playAction(name) {
    if (this.kind === 'library') {
      return this.animal.play(name);
    }
    // Wings turn a jump into a glide.
    let action = name;
    if (name === 'jump' && this.creature._hasWings && this.clipMap && this.clipMap.has('fly')) action = 'fly';
    const c = this.clipMap.get(action);
    if (c) { this.creature.setClip(action, { restart: true }); this.currentClip = action; this.clock = 0; }
    const jumpStat = (this.creature && this.creature._stats && this.creature._stats.jump) || 1;
    if (action === 'fly') this._physVy = 8 * jumpStat;
    else if (action === 'jump') this._physVy = 6.5 * jumpStat;
    return Promise.resolve('done');
  }

  applyColorOverride(hex) {
    const color = new THREE.Color(hex);
    const skip = (name) => /eye|claw|tooth|tongue|nose|hoof|horn/i.test(name || '');
    this.group.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      if (skip(o.name) || skip(o.material?.name)) return;
      const geo = o.geometry;
      const verts = geo?.attributes?.position?.count || 0;
      // Tint only substantial meshes (body/coat); skip tiny parts like eyes/claws.
      if (verts < 200) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m && m.color) m.color.copy(color);
      }
    });
  }

  update(dt) {
    this.clock += dt;
    if (this.kind === 'custom') {
      const clip = this.creature.currentClip;
      const GRAVITY = clip === 'fly' ? 4 : 14;
      this._physVy -= GRAVITY * dt;
      this._physY += this._physVy * dt;
      // Terrain collision: clamp to ground plane.
      if (this._physY <= 0) { this._physY = 0; this._physVy = 0; }
      this.creature.root.position.set(this._targetX, this._physY, this._targetZ);
      // Damage trigger: entering water/hazards.
      if (this._physY < -0.1 && this.creature && typeof this.creature.takeHit === 'function') {
        if (!this._lastHit || (this.clock - this._lastHit) > 1.0) {
          this._lastHit = this.clock;
          this.creature.takeHit(10);
        }
      }
      this.creature.update(dt);
      return;
    }
    // finish one-shot action -> go back to idle after its nominal duration
    this.animal.update(dt);
    if (this.treadmill) {
      const p = this.animal.position;
      this.group.position.set(-p.x, 0, -p.z);
    }
    if (this.overlay.visible) this.updateLibraryOverlay();
  }

  idleForStudio() {
    if (this.kind === 'library') {
      this.animal.stopAction(); this.animal.stop();
      this.treadmill = false; this.group.position.set(0, 0, 0);
    } else {
      const idle = idleClipId(this.clips);
      this.creature.setClip(idle, { restart: true });
      this.currentClip = idle;
      return idle;
    }
    this.currentClip = 'idle';
  }

  dispose() {
    if (this.kind === 'library') {
      try { this.animal.dispose(); } catch (e) { /* ignore */ }
      this.overlay.traverse((o) => {
        if (o.isMesh) { o.geometry?.dispose?.(); o.material?.dispose?.(); }
      });
      this.overlayLineGeo?.dispose?.();
      this.overlayMat?.dispose?.();
    } else {
      this.creature?.dispose?.();
    }
    this.group.removeFromParent();
    this.group.clear();
  }
}

const _m = new THREE.Matrix4();

export async function createAdapter(recipe, opts) {
  const a = new Adapter(recipe, opts);
  await a.init(opts);
  return a;
}
