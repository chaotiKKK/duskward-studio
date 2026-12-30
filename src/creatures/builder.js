import { faces, torsos, detailFace } from './forms.js';
import * as THREE from 'three';
import { ModularCreature } from './custom/Modular.js';
import {
  surfaceMat, normalizeAssembly, bodyGeo, headGeo, legGeo, armGeo, wingGeo, hornGeo, tailGeo, finGeo,
  resolveHornColor, resolveEyeColor,
} from './parts.js';
import { taperedTubeGeometry } from './custom/utils.js';

const mesh = (geo, mat, name) => {
  const m = new THREE.Mesh(geo, mat);
  if (name) m.name = name;
  return m;
};

// Shared low-poly shapes for coat details (fins, tufts, rivets).
const TUFT_GEO = new THREE.ConeGeometry(1, 1, 6);
TUFT_GEO.translate(0, 0.5, 0);
TUFT_GEO.userData.shared = true;
const BLADE_GEO = new THREE.ConeGeometry(1, 1, 4);
BLADE_GEO.translate(0, 0.5, 0);
BLADE_GEO.userData.shared = true;
const RIVET_GEO = new THREE.SphereGeometry(1, 8, 6);
RIVET_GEO.userData.shared = true;

function pad(group, mat, name, x, y, z, rx, ry, rz) {
  const m = mesh(new THREE.SphereGeometry(1, 18, 12), mat, name);
  m.position.set(x, y, z);
  m.scale.set(rx, ry, rz);
  group.add(m);
  return m;
}

function digits(group, mat, clawMat, x, y, z, r, claws) {
  for (let i = -1; i <= 1; i++) {
    const forward = z + r * (i ? .68 : .86);
    const toe = pad(group, mat, 'digit', x + i*r*.63, y, forward, r*.39, r*.36, r*.66);
    toe.rotation.y = i*.18;
    if (claws) {
      const nail = new THREE.ConeGeometry(.22*r, .89*r, 16, 8);
      const p = nail.attributes.position;
      for (let j = 0; j < p.count; j++) p.setZ(j, p.getZ(j) + .21*r*(p.getY(j)/(.89*r)+.5)**2);
      nail.computeVertexNormals();
      const claw = mesh(nail, clawMat, 'claw');
      claw.rotation.x = Math.PI/2;
      claw.position.set(x+i*r*.71, y, forward+.79*r);
      group.add(claw);
    }
  }
}

function tendril(g, mat, name, origin, end, bow, radius) {
  const start = new THREE.Vector3(...origin), tip = new THREE.Vector3(...end);
  const mid = start.clone().lerp(tip,.5).add(new THREE.Vector3(...bow));
  const curve = new THREE.QuadraticBezierCurve3(start,mid,tip);
  const geo = new THREE.TubeGeometry(curve,16,radius,12,false);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i=0; i<=16; i++) {
    const center = curve.getPointAt(i/16);
    for (let j=0; j<=12; j++) {
      const k=i*13+j;
      v.fromBufferAttribute(p,k).lerp(center,(i/16)**1.5);
      p.setXYZ(k,v.x,v.y,v.z);
    }
  }
  geo.computeVertexNormals();
  g.add(mesh(geo,mat,name));
}

function makeLeg(kind, len, t, mat, darkMat, hornMat, side, front) {
  const g = new THREE.Group();
  g.add(mesh(legGeo(len, t, kind, side, front), mat, 'leg'));
  if (kind === 'insect' || kind === 'crab') {
    const crab = kind === 'crab';
    const splay = crab ? 1.25 : 1.12;
    const lat = (tt) => side * len * splay * (1.65 * tt - 1.21 * (Math.sqrt((tt - .36) ** 2 + .0036) - .365));
    const bend = (tt) => -.68 * Math.sin(Math.PI * tt) * t;
    pad(g, crab ? hornMat : darkMat, 'tarsus', lat(1), -len+.22*t, .42*t, .36*t, .22*t, .8*t);
    if (crab) {
      pad(g, hornMat, 'leg joint', lat(.36), -len * .36, bend(.36), .36 * t, .36 * t, .36 * t);
      pad(g, hornMat, 'leg joint', lat(.7), -len * .7, bend(.7), .3 * t, .3 * t, .3 * t);
    }
  }
  const x = side * len * .12;
  if (kind === 'root' || kind === 'talon') {
    const root = kind === 'root';
    for (let i=-1; i<=1; i++) {
      tendril(g,root ? mat : hornMat,kind,[x,-len+.84*t,0],
        [x+i*t*(root?1.7:1),-len,(i===0?2.3:1.55)*t],
        [i*t*.36,(root?-.45:.93)*t,0],.39*t);
    }
  } else if (kind === 'webbed') {
    pad(g,mat,'web',x,-len+.3*t,1.08*t,1.56*t,.3*t,1.64*t);
    for(let i=-1;i<=1;i++) tendril(g,darkMat,'ray',[x,-len+.4*t,0],[x+i*t*1.43,-len+.26*t,(i?2:2.92)*t],[0,.2*t,0],.14*t);
  } else if (kind === 'piston') {
    for(const f of [.28,.66]) {
      const ring=mesh(new THREE.CylinderGeometry(t*1.32,t*1.2,len*.21,24),darkMat,'sleeve');
      ring.position.set(x*f,-len*f,0);
      g.add(ring);
    }
    pad(g,darkMat,'sole',x,-len+.42*t,.36*t,t,.42*t,1.54*t);
  } else if (kind === 'hoof') {
    const hoof = pad(g, hornMat, 'hoof', x, -len+.4*t, .26*t, .9*t, .78*t, 1.12*t);
    const p = hoof.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, Math.max(-.4/.78, p.getY(i)));
    hoof.geometry.computeVertexNormals();
    const groove = mesh(new THREE.BoxGeometry(.12 * t, .5 * t, .9 * t), darkMat, 'hoof split');
    groove.position.set(x, -len + .44 * t, .52 * t);
    g.add(groove);
  } else if (['paw', 'claw', 'stubby', 'thin', 'jointed'].includes(kind)) {
    const r = Math.min(t, len*.25);
    pad(g, mat, 'paw', x, -len+.55*r, .32*r, 1.03*r, .55*r, 1.12*r);
    digits(g, mat, hornMat, x, -len+.36*r, .39*r, r, kind === 'claw');
    pad(g, darkMat, 'pad', x, -len+.22*r, .3*r, .7*r, .2*r, .66*r);
    if (kind === 'jointed') pad(g, mat, 'knee', x, -len * .45, .07 * len, .55 * t, .55 * t, .55 * t);
  } else if (kind === 'column') {
    const r = Math.min(t * 1.1, len * .3);
    pad(g, mat, 'sole', x, -len + .48 * r, .3 * r, 1.25 * r, .48 * r, 1.3 * r);
    for (let i = -1; i <= 1; i++) pad(g, hornMat, 'nail', x + i * r * .62, -len + .34 * r, .98 * r, .34 * r, .34 * r, .44 * r);
  } else if (kind === 'avian') {
    const cuff = mesh(new THREE.CylinderGeometry(t * 1.15, t * .95, len * .16, 10), hornMat, 'scales cuff');
    cuff.position.set(x, -len * .5, .06 * t);
    g.add(cuff);
    for (let i = -1; i <= 1; i++) {
      tendril(g, hornMat, 'talon', [x, -len + .84 * t, 0],
        [x + i * t * 1.0, -len + .5 * t, (i === 0 ? 2.3 : 1.55) * t],
        [i * t * .36, .93 * t, 0], .39 * t);
    }
  }
  return g;
}

function makeArm(kind, len, thick, mat, darkMat, hornMat, accentMat) {
  const g = new THREE.Group();
  g.add(mesh(armGeo(len, thick, kind === 'vine' ? 'tentacle' : kind), mat, 'arm'));
  const r = thick;
  if (kind === 'pincer') {
    for (const sign of [-1,1]) tendril(g,darkMat,'pincer',[0,-len+.65*r,.45*r],
      [sign*.22*r,-len-1.6*r,2*r],[sign*2.35*r,0,.24*r],r*.62);
  } else if (kind === 'blade') {
    const blade = pad(g,hornMat,'blade',0,-len,.84*r,.23*r,2.38*r,1.15*r);
    blade.rotation.x = -.52;
  } else if (kind === 'paddle') {
    pad(g,mat,'paddle',0,-len,.46*r,1.58*r,2.05*r,.43*r);
  } else if (kind === 'vine') {
    for (let i=1;i<=5;i++) {
      const f=i*.16, sign=i%2?1:-1;
      pad(g,mat,'leaf',sign*.82*r,-len*f,1.15*r*Math.sin(2.15*Math.PI*f),1.2*r,.44*r,.2*r).rotation.z=sign*.55;
    }
  } else if (kind === 'scythe') {
    const blade = mesh(new THREE.ConeGeometry(r * .85, r * 5.2, 8), hornMat, 'scythe');
    blade.scale.z = .3;
    blade.position.set(0, -len - r * 1.6, r * .5);
    blade.rotation.x = -.75;
    g.add(blade);
  } else if (kind === 'club') {
    pad(g, hornMat, 'club', 0, -len - r * .5, .2 * r, 1.7 * r, 1.9 * r, 1.7 * r);
  } else if (kind === 'wing') {
    for (let i = 0; i < 4; i++) {
      const k = i - 1.5;
      const feather = mesh(new THREE.ConeGeometry(r * .5, r * (3.6 - Math.abs(k) * .5), 6), accentMat, 'wing feather');
      feather.scale.z = .22;
      feather.position.set(k * r * .35, -len + r * .2, r * .5);
      feather.rotation.z = k * .3;
      feather.rotation.x = Math.PI;
      g.add(feather);
    }
  }
  if (kind === 'claws') digits(g, mat, hornMat, 0, -len+.43*thick, .64*thick, thick, true);
  return g;
}

function makeWing(kind, span, mat, membraneMat, hornMat, accentMat) {
  const g = new THREE.Group();
  const membrane = kind === 'insect' || kind === 'fairy' || kind === 'moth' || kind === 'dragon';
  const m = mesh(wingGeo(span, kind), membrane ? membraneMat : mat, 'wing');
  g.add(m);
  if (kind === 'insect' || kind === 'fairy' || kind === 'moth') {
    const m2 = mesh(wingGeo(span * 0.68, kind), membraneMat, 'wing');
    m2.position.set(0, -span * 0.04, span * 0.42);
    m2.rotation.y = -0.55;
    g.add(m2);
  }
  if (kind === 'dragon') {
    tendril(g, hornMat, 'wing finger', [0, 0, -span * .04], [0, span * .15, -span * .56], [0, span * .06, 0], span * .022);
    tendril(g, hornMat, 'wing finger', [0, 0, -span * .04], [0, span * .07, -span * .93], [0, span * .05, 0], span * .018);
    tendril(g, hornMat, 'wing finger', [0, 0, -span * .04], [0, -span * .07, -span * .63], [0, span * .03, 0], span * .016);
  }
  if (kind === 'moth') {
    for (const z of [-span * .44, -span * .2]) {
      const ring = mesh(new THREE.SphereGeometry(span * .13, 14, 10), hornMat, 'eyespot');
      ring.scale.set(.12, 1, 1);
      ring.position.set(.03, 0, z);
      g.add(ring);
      const core = mesh(new THREE.SphereGeometry(span * .07, 12, 8), accentMat, 'eyespot');
      core.scale.set(.16, 1, 1);
      core.position.set(.045, 0, z);
      g.add(core);
    }
  }
  return g;
}

function addEyes(head, kind, hs, headShape, eyeMat, accent, pupilMat, glintMat) {
  if (kind === 'none') return [];
  const out = [];
  const zFront = hs * (headShape === 'long' ? 1.02 : headShape === 'beaked' ? 0.86 : headShape === 'blocky' ? 0.88 : 0.8);
  const profile = faces[headShape];
  const xSide = profile ? hs*profile[0]*(headShape==='frog'?.48:.39) : hs * (headShape === 'blocky' ? 0.42 : 0.32);
  const ySide = hs * (headShape==='frog' ? .42 : .17);
  const r = kind === 'big' ? hs * 0.28 : kind === 'multi' ? hs * 0.13 : hs * 0.19;
  const decorate = (eye, radius) => {
    if (kind === 'glow' || !pupilMat) return;
    const pr = radius * .52;
    const pupil = mesh(new THREE.SphereGeometry(pr, 12, 8), pupilMat, 'pupil');
    pupil.position.set(0, 0, radius * .62);
    pupil.scale.set(.88, 1.05, .5);
    eye.add(pupil);
    if (glintMat) {
      const glint = mesh(new THREE.SphereGeometry(pr * .34, 8, 6), glintMat, 'glint');
      glint.position.set(-pr * .34, pr * .42, radius * .96);
      eye.add(glint);
    }
  };
  if (kind === 'stalk') {
    for (const side of [-1, 1]) {
      const g = new THREE.Group();
      g.position.set(side * hs * 0.3, hs * 0.32, hs * 0.42);
      g.rotation.x = -0.45;
      g.rotation.z = -side * 0.25;
      const stalk = mesh(new THREE.CylinderGeometry(hs * 0.06, hs * 0.08, hs * 0.7, 8), eyeMat, 'ear');
      stalk.position.y = hs * 0.35;
      g.add(stalk);
      const ball = mesh(new THREE.SphereGeometry(hs * 0.2, 16, 12), eyeMat, 'eye');
      ball.position.y = hs * 0.74;
      decorate(ball, hs * 0.2);
      g.add(ball);
      head.add(g);
      out.push(ball);
    }
    return out;
  }
  const spots = kind === 'multi'
    ? [[-xSide, hs * 0.2], [xSide, hs * 0.2], [-xSide * 0.65, -hs * 0.08], [xSide * 0.65, -hs * 0.08]]
    : [[-xSide, ySide], [xSide, ySide]];
  for (const [x, y] of spots) {
    const eye = mesh(new THREE.SphereGeometry(r, 16, 12), eyeMat, 'eye');
    const hit = new THREE.Raycaster(new THREE.Vector3(x,y,hs*3),new THREE.Vector3(0,0,-1))
      .intersectObject(head,false)[0];
    const z = headShape==='frog' ? hs*.75 : hit?.point.z ?? zFront;
    eye.position.set(x,y,z + r*.08);
    if (kind === 'slit') eye.scale.set(0.55, 1.2, 0.55);
    if (kind === 'glow') eye.userData.glow = true;
    decorate(eye, r);
    head.add(eye);
    out.push(eye);
  }
  return out;
}

function addEars(head, kind, hs, mat, accentMat, hornMat, lenK = 1) {
  if (kind === 'none') return [];
  const out = [];
  const L = Math.max(.2, Number(lenK) || 1);
  for (const side of [-1, 1]) {
    let ear;
    const x = side * hs * 0.55;
    const y = hs * 0.6;
    if (kind === 'pointed') {
      const h = hs * .77 * L;
      ear = mesh(new THREE.ConeGeometry(hs * .32, h, 24), mat, 'ear');
      ear.scale.z=.59;
      ear.position.set(x, y + hs * (.385 * L - .095), -hs*.04);
      const inner=mesh(new THREE.ConeGeometry(hs*.21,hs*.5*L,20),accentMat,'inner-ear');
      inner.scale.z=.36;
      inner.position.set(0,hs*.015*L,hs*.145);
      ear.add(inner);
      ear.rotation.z = -side * 0.25;
    } else if (kind === 'long') {
      ear = mesh(new THREE.SphereGeometry(hs * 0.22, 14, 10), mat, 'ear');
      ear.scale.set(0.65, 2.6 * L, 0.65);
      ear.position.set(side * hs * 0.38, y - hs * .022 + hs * .286 * L, -hs * 0.05);
      ear.rotation.z = -side * 0.22;
    } else if (kind === 'round') {
      ear = mesh(new THREE.SphereGeometry(hs * 0.25, 14, 10), mat, 'ear');
      ear.position.set(x, y + hs * (0.08 + (L - 1) * .16), -hs * 0.04);
      ear.scale.set(1, Math.max(.55, L), 0.65);
    } else if (kind === 'tufted') {
      ear = new THREE.Group();
      const cone = mesh(new THREE.ConeGeometry(hs * 0.16, hs * 0.5 * L, 10), mat, 'ear');
      cone.position.y = hs * 0.25 * L;
      ear.add(cone);
      const tuft = mesh(new THREE.SphereGeometry(hs * 0.11, 10, 8), accentMat, 'ear');
      tuft.position.y = hs * 0.5 * L + hs * .07;
      ear.add(tuft);
      ear.position.set(x, y, -hs * 0.04);
      ear.rotation.z = -side * 0.25;
    } else if (kind === 'bat') {
      ear = mesh(new THREE.ConeGeometry(hs * 0.3, hs * 0.55 * L, 8), mat, 'ear');
      ear.scale.set(1, 1, 0.3);
      ear.position.set(x, y + hs * (0.18 + .275 * (L - 1)), -hs * 0.04);
      ear.rotation.z = -side * 0.45;
    } else if (kind === 'droopy') {
      const h = hs * .62 * L;
      ear = mesh(new THREE.SphereGeometry(hs * .26, 16, 12), mat, 'ear');
      ear.scale.set(.55, h / (hs * .52), .95);
      ear.position.set(x * 1.02, y + hs * .22 - h * .42, -hs * .02);
      ear.rotation.z = side * .24;
      const inner = mesh(new THREE.SphereGeometry(hs * .17, 12, 10), accentMat, 'inner-ear');
      inner.scale.set(.35, h / (hs * .34) * .78, .78);
      inner.position.set(0, -.02 * h, hs * .09);
      ear.add(inner);
    } else if (kind === 'fan') {
      const h = hs * .68 * L;
      ear = mesh(new THREE.ConeGeometry(hs * .82, h, 16), mat, 'ear');
      ear.scale.z = .16;
      ear.position.set(side * hs * .8, y + h * .3, -hs * .05);
      ear.rotation.z = -side * .58;
      const inner = mesh(new THREE.ConeGeometry(hs * .58, h * .72, 14), accentMat, 'inner-ear');
      inner.scale.z = .24;
      inner.position.y = -h * .11;
      inner.position.z = hs * .05;
      ear.add(inner);
    } else if (kind === 'spiky') {
      ear = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const h = hs * (.34 + i * .1) * L;
        const spike = mesh(new THREE.ConeGeometry(hs * .11, h, 8), hornMat, 'ear spike');
        spike.position.set((i - 1) * hs * .16, hs * .18 + h * .3, -hs * .04 + i * hs * .1);
        spike.rotation.z = (i - 1) * -.32;
        spike.rotation.x = -.18 + i * .14;
        ear.add(spike);
      }
      ear.position.set(x, y, 0);
    } else {
      ear = mesh(new THREE.ConeGeometry(hs * 0.22, hs * 0.6 * L, 8), accentMat, 'ear');
      ear.scale.set(0.45, 1, 1.3);
      ear.position.set(side * hs * 0.4, y + hs * (0.2 + .3 * (L - 1)), -hs * 0.1);
      ear.rotation.x = -0.35;
    }
    head.add(ear);
    out.push(ear);
  }
  return out;
}

function addHorns(head, kind, hs, hornMat, darkMat, lenK = 1, frontZ = hs) {
  const out = [];
  if (kind === 'none') return out;
  const L = Math.max(.2, Number(lenK) || 1);
  const add = (geo, x, y, z, rz = 0, rx = 0) => {
    const m = mesh(geo, hornMat, 'horn');
    m.position.set(x, y, z);
    m.rotation.z = rz;
    m.rotation.x = rx;
    head.add(m);
    out.push(m);
    return m;
  };
  const ring = (parent, y, radius, rz = 0) => {
    const r = mesh(new THREE.TorusGeometry(radius, Math.max(.008, radius * .16), 6, 14), darkMat, 'horn ring');
    r.rotation.x = Math.PI / 2;
    r.rotation.z = rz;
    r.position.y = y;
    parent.add(r);
    return r;
  };
  const ringed = (m, h, radius) => {
    for (let i = 1; i <= 3; i++) {
      const t = i / 4;
      ring(m, h * t, radius * (1 - t) * .96 + .008);
    }
    return m;
  };
  if (kind === 'small') {
    add(hornGeo(hs * 0.85 * L, hs * 0.16), 0, hs * 0.7, -hs * 0.05);
  } else if (kind === 'large') {
    const h = hs * 1.7 * L;
    for (const side of [-1, 1]) {
      const horn = ringed(add(hornGeo(h, hs * 0.2), side * hs * 0.34, hs * 0.7, -hs * 0.05, -side * 0.35), h, hs * .2);
      const tip = mesh(new THREE.SphereGeometry(hs * 0.1, 8, 6), darkMat, 'horn');
      tip.position.y = h;
      horn.add(tip);
    }
  } else if (kind === 'curved') {
    for (const side of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * hs * 0.5, hs * 0.5 * L, 0),
        new THREE.Vector3(side * hs * 0.78, hs * 1.02 * L, -hs * 0.12),
        new THREE.Vector3(side * hs * 0.55, hs * 1.32 * L, -hs * 0.36),
      ]);
      const m = mesh(new THREE.TubeGeometry(curve, 16, hs * 0.13, 8, false), hornMat, 'horn');
      m.position.set(side * hs * 0.32, hs * 0.66, 0);
      head.add(m);
      out.push(m);
      for (let i = 1; i <= 2; i++) {
        const ringMesh = mesh(new THREE.TorusGeometry(hs * .13 * 1.04, hs * .022, 6, 14), darkMat, 'horn ring');
        ringMesh.position.set(side * hs * (.32 + .34 * i * .5), hs * (.66 + .3 * i * .62 * L), -hs * .04 * i);
        ringMesh.rotation.z = -side * .62;
        ringMesh.rotation.x = Math.PI / 2 - .35;
        head.add(ringMesh);
      }
    }
  } else if (kind === 'antlers') {
    for (const side of [-1, 1]) {
      const g = new THREE.Group();
      const main = mesh(new THREE.CylinderGeometry(hs * 0.07, hs * 0.1, hs * 1.5 * L, 8), hornMat, 'horn');
      main.position.y = hs * 0.75 * L;
      g.add(main);
      const b1 = mesh(new THREE.CylinderGeometry(hs * 0.05, hs * 0.07, hs * 0.7 * L, 7), hornMat, 'horn');
      b1.position.set(side * hs * 0.2, hs * 0.8 * L, 0);
      b1.rotation.z = side * 0.8;
      g.add(b1);
      const b2 = mesh(new THREE.CylinderGeometry(hs * 0.04, hs * 0.06, hs * 0.55 * L, 7), hornMat, 'horn');
      b2.position.set(side * hs * 0.28, hs * 1.2 * L, 0);
      b2.rotation.z = -side * 0.6;
      g.add(b2);
      g.position.set(side * hs * 0.3, hs * 0.66, -hs * 0.05);
      g.rotation.z = -side * 0.3;
      head.add(g);
      out.push(g);
    }
  } else if (kind === 'spikes') {
    for (let i = 0; i < 5; i++) {
      const k = i - 2;
      const len = hs * (0.55 - Math.abs(k) * 0.08) * L;
      add(hornGeo(len, hs * 0.13), k * hs * 0.26, hs * 0.66, -hs * 0.02, -k * 0.12);
    }
  } else if (kind === 'crown') {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const len = hs * (i % 2 === 0 ? 0.75 : 0.5) * L;
      add(hornGeo(len, hs * 0.1), Math.cos(a) * hs * 0.46, hs * 0.62, Math.sin(a) * hs * 0.46, -Math.cos(a) * 0.25);
    }
  } else if (kind === 'unicorn') {
    const h = hs * 2.0 * L;
    ringed(add(hornGeo(h, hs * 0.15), 0, hs * 0.6, hs * 0.12), h, hs * .15);
  } else if (kind === 'ram') {
    for (const side of [-1, 1]) {
      const R0 = hs * .42 * L;
      const cx = side * hs * .38, cy = hs * .7, cz = -hs * .05;
      const pts = [];
      for (let i = 0; i <= 12; i++) {
        const a = (i / 12) * Math.PI * 1.7;
        pts.push(new THREE.Vector3(
          cx + side * Math.sin(a) * hs * .18,
          cy - Math.sin(a) * R0,
          cz - (1 - Math.cos(a)) * R0 * .95
        ));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const m = mesh(new THREE.TubeGeometry(curve, 22, hs * .115, 8, false), hornMat, 'horn');
      head.add(m);
      out.push(m);
      const baseRing = mesh(new THREE.TorusGeometry(hs * .125, hs * .026, 6, 14), darkMat, 'horn ring');
      baseRing.rotation.x = Math.PI / 2 - .3;
      baseRing.position.set(cx, cy + hs * .03, cz);
      head.add(baseRing);
      for (const idx of [3, 6]) {
        const tan = pts[idx + 1].clone().sub(pts[idx - 1]).normalize();
        const ringMesh = mesh(new THREE.TorusGeometry(hs * .12, hs * .024, 6, 14), darkMat, 'horn ring');
        ringMesh.position.copy(pts[idx]);
        ringMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
        head.add(ringMesh);
      }
    }
  } else if (kind === 'rhino') {
    const h = hs * 1.05 * L;
    ringed(add(hornGeo(h, hs * .19), 0, hs * .08, frontZ * .93, 0, .38), h, hs * .19);
  } else if (kind === 'swept') {
    for (const side of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * hs * .12, hs * .5 * L, -hs * .22 * L),
        new THREE.Vector3(side * hs * .18, hs * .86 * L, -hs * .62 * L),
        new THREE.Vector3(side * hs * .12, hs * 1.02 * L, -hs * 1.0 * L),
      ]);
      const m = mesh(new THREE.TubeGeometry(curve, 18, hs * .12, 8, false), hornMat, 'horn');
      m.position.set(side * hs * .3, hs * .66, -hs * .04);
      head.add(m);
      out.push(m);
    }
  } else if (kind === 'forked') {
    for (const side of [-1, 1]) {
      const g = new THREE.Group();
      const h = hs * 1.15 * L;
      g.add(mesh(hornGeo(h, hs * .14), hornMat, 'horn'));
      for (const s2 of [-1, 1]) {
        const prong = mesh(hornGeo(h * .5, hs * .085), hornMat, 'horn prong');
        prong.position.y = h * .58;
        prong.rotation.z = s2 * .48;
        g.add(prong);
      }
      g.position.set(side * hs * .3, hs * .68, -hs * .04);
      g.rotation.z = -side * .12;
      head.add(g);
      out.push(g);
    }
  }
  return out;
}

function addBack(group, kind, bs, mat, accentMat, hornMat, extent = null) {
  const out = [];
  if (kind === 'none') return out;
  const ey = extent ? extent.y : bs * .42;
  const ez = extent ? extent.z : bs * .8;
  const topY = bs * .5 + ey;
  if (kind === 'spikes') {
    for (let i = 0; i < 6; i++) {
      const k = i - 2.5;
      const len = bs * (0.3 - Math.abs(k) * 0.025);
      const m = mesh(hornGeo(len, bs * 0.07), hornMat, 'back');
      m.position.set(0, bs * 0.88, k * bs * 0.16 - bs * 0.05);
      group.add(m);
      out.push(m);
    }
  } else if (kind === 'shell') {
    const g = new THREE.SphereGeometry(bs * 0.52, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const m = mesh(g, accentMat, 'back');
    m.position.set(0, bs * 0.54, -bs * 0.06);
    m.scale.set(1.15, 0.85, 1.02);
    group.add(m);
    out.push(m);
  } else if (kind === 'mane') {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const m = mesh(new THREE.SphereGeometry(bs * 0.15, 10, 8), accentMat, 'back');
      m.position.set(Math.cos(a) * bs * 0.42, bs * 0.55 + Math.sin(a) * bs * 0.4, bs * 0.3);
      m.scale.set(1, 1, 0.8);
      group.add(m);
      out.push(m);
    }
  } else if (kind === 'frill') {
    const cy = bs * 0.74, cz = bs * 0.2;
    for (let i = 0; i < 7; i++) {
      const a = -1.05 + (i / 6) * 2.1;
      const m = mesh(hornGeo(bs * 0.46, bs * 0.09), accentMat, 'back');
      m.position.set(0, cy, cz);
      m.rotation.z = a;
      group.add(m);
      out.push(m);
    }
  } else if (kind === 'plates') {
    for (let i = 0; i < 4; i++) {
      const s = 1 - Math.abs(i - 1.5) * 0.16;
      const m = mesh(new THREE.BoxGeometry(bs * 0.06, bs * 0.34 * s, bs * 0.26), hornMat, 'back');
      m.position.set(0, bs * 0.9, -bs * 0.3 + i * bs * 0.2);
      m.rotation.y = 0.25;
      group.add(m);
      out.push(m);
    }
  } else if (kind === 'fins') {
    const m = mesh(finGeo(bs * 0.75, bs * 0.42), accentMat, 'back');
    m.position.set(0, bs * 0.86, -bs * 0.34);
    group.add(m);
    out.push(m);
  } else if (kind === 'sail') {
    const m = mesh(finGeo(ez * 1.1, bs * 0.8), accentMat, 'back');
    m.position.set(0, topY - ey * 0.18, ez * 0.35);
    group.add(m);
    out.push(m);
  } else if (kind === 'crest') {
    for (let i = 0; i < 6; i++) {
      const k = i - 2.5;
      const h = bs * (0.5 - Math.abs(k) * 0.05);
      const m = mesh(hornGeo(h, bs * 0.07), accentMat, 'back');
      m.scale.z = .38;
      m.position.set(0, topY - ey * 0.14, k * ez * 0.17);
      m.rotation.x = -.42;
      group.add(m);
      out.push(m);
    }
  } else if (kind === 'armor') {
    for (let i = 0; i < 4; i++) {
      const s = 1 - Math.abs(i - 1.5) * 0.14;
      const g = new THREE.SphereGeometry(bs * 0.26 * s, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
      const m = mesh(g, hornMat, 'back');
      m.position.set(0, topY - ey * 0.08, ez * (0.42 - i * 0.28));
      const widthScale = extent ? (extent.x * 1.5) / (bs * 0.52 * s) : 1.2;
      m.scale.set(widthScale, 0.85, 1.05);
      group.add(m);
      out.push(m);
    }
  }
  return out;
}

function addTail(group, kind, bs, mat, darkMat, accentMat, hornMat, lenK = 1) {
  if (!kind || kind === 'none') return null;
  const g = new THREE.Group();
  const thick = bs * 0.06;
  const L = Math.max(.2, Number(lenK) || 1);
  let len = kind === 'long' ? bs * 1.2 : kind === 'short' ? bs * 0.6 : bs * 1.0;
  if (kind === 'tentacle') len = bs * 1.35;
  if (kind === 'whip') len = bs * 1.55;
  if (kind === 'plume') len = bs * 0.95;
  if (kind === 'scorpion') len = bs * 0.95;
  len *= L;
  if (kind === 'tentacle') {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.1, len * 0.3),
      new THREE.Vector3(0, -0.05, len * 0.6),
      new THREE.Vector3(0, -0.2, len * 0.85),
      new THREE.Vector3(0, -0.35, len),
    ]);
    g.add(mesh(new THREE.TubeGeometry(curve, 22, thick * 0.95, 10, false), mat, 'tail'));
  } else if (kind === 'fin') {
    const m = mesh(finGeo(len * 0.75, bs * 0.42), accentMat, 'tail');
    g.add(m);
  } else if (kind === 'whip') {
    g.add(mesh(tailGeo(len, thick * .45), mat, 'tail'));
    const tip = mesh(new THREE.ConeGeometry(thick * .5, bs * .16, 8), hornMat, 'tail tip');
    tip.position.set(0, -0.16, len * .97);
    tip.rotation.x = Math.PI / 2;
    g.add(tip);
  } else if (kind === 'paddle') {
    g.add(mesh(tailGeo(len * .9, thick), mat, 'tail'));
    const paddle = pad(g, accentMat, 'paddle', 0, -0.13, len * .9, thick * 3.2, thick * .7, bs * .2);
    paddle.rotation.x = .15;
  } else if (kind === 'plume') {
    g.add(mesh(tailGeo(len * .45, thick * .7), mat, 'tail'));
    for (let i = 0; i < 7; i++) {
      const k = i - 3;
      const f = mesh(new THREE.ConeGeometry(bs * .055, len * .72, 6), accentMat, 'tail feather');
      f.scale.z = .22;
      f.position.set(k * bs * .018, -0.1 * len * .45, len * .34);
      f.rotation.set(Math.PI / 2 - .14, k * .17, 0);
      g.add(f);
    }
  } else if (kind === 'scorpion') {
    const R = bs * .62 * L;
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const a = -.25 + (i / 14) * 2.6;
      pts.push(new THREE.Vector3(0, (Math.sin(a) - Math.sin(-.25)) * R, (Math.cos(a) - Math.cos(-.25)) * R));
    }
    const geo = taperedTubeGeometry(pts, (t) => bs * (.095 - t * .05), { segments: 26, radial: 8 });
    g.add(mesh(geo, mat, 'tail'));
    const tip = pts[pts.length - 1];
    pad(g, hornMat, 'tail bulb', 0, tip.y - bs * .02, tip.z + bs * .02, bs * .065, bs * .06, bs * .075);
    const sting = mesh(new THREE.ConeGeometry(bs * .035, bs * .26, 8), hornMat, 'stinger');
    sting.position.set(0, tip.y - bs * .09, tip.z + bs * .08);
    sting.rotation.x = -2.05;
    g.add(sting);
  } else if (kind === 'multi') {
    for (const k of [-1, 0, 1]) {
      const m = mesh(tailGeo(len, thick * .62), mat, 'tail');
      m.rotation.y = k * .42;
      m.rotation.x = k === 0 ? 0 : k * .1;
      g.add(m);
    }
  } else if (kind === 'bushy' || kind === 'club' || kind === 'spiked') {
    const base = mesh(tailGeo(len, kind === 'bushy' ? thick * 2.1 : thick), mat, 'tail');
    g.add(base);
    const end = (y, z) => new THREE.Vector3(0, y, z);
    if (kind === 'bushy') {
      const tuft = mesh(new THREE.SphereGeometry(bs * 0.2, 16, 12), accentMat, 'tail');
      tuft.position.copy(end(-0.12, len * 0.92));
      tuft.scale.set(1, 1, 1.35);
      g.add(tuft);
      const tuft2 = mesh(new THREE.SphereGeometry(bs * 0.13, 12, 10), accentMat, 'tail');
      tuft2.position.copy(end(-0.02, len * 0.72));
      g.add(tuft2);
    } else if (kind === 'club') {
      const club = mesh(new THREE.SphereGeometry(bs * 0.17, 16, 12), hornMat, 'tail');
      club.position.copy(end(-0.14, len * 0.94));
      g.add(club);
    } else if (kind === 'spiked') {
      for (let i = 0; i < 4; i++) {
        const t = 0.35 + i * 0.17;
        const spike = mesh(new THREE.ConeGeometry(bs * 0.045, bs * 0.22, 8), hornMat, 'tail');
        spike.position.set(0, 0.12, len * t);
        g.add(spike);
      }
    }
  } else {
    g.add(mesh(tailGeo(len, thick), mat, 'tail'));
  }
  g.position.set(0, bs * 0.46, -bs * 0.46);
  g.rotation.y = Math.PI;
  g.rotation.x = 0.25;
  group.add(g);
  return g;
}

function addExtras(head, kind, hs, mat, accentMat, darkMat, hornMat) {
  const out = [];
  if (!kind || kind === 'none') return out;
  head.geometry.computeBoundingBox();
  const bb = head.geometry.boundingBox;
  const hw = Math.max(Math.abs(bb.min.x), Math.abs(bb.max.x));
  const front = bb.max.z, bottom = bb.min.y, top = bb.max.y;
  if (kind === 'tusks') {
    for (const side of [-1, 1]) {
      const tusk = new THREE.Group();
      tendril(tusk, hornMat, 'tusk', [0, 0, 0], [side * hs * .06, hs * .56, hs * .2], [side * hs * .3, hs * .16, hs * .2], hs * .095);
      tusk.position.set(side * hw * .5, bottom * .5, front * .72);
      head.add(tusk);
      out.push(tusk);
    }
  } else if (kind === 'whiskers') {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        tendril(head, darkMat, 'whisker',
          [side * hw * .34, -hs * .04 + (i - 1) * hs * .06, front * .88],
          [side * hw * 1.18, (i - 1) * hs * .16, front * .62 - i * hs * .1],
          [side * hs * .1, (i - 1) * hs * .1, hs * .06], hs * .018);
        out.push(head.children[head.children.length - 1]);
      }
    }
  } else if (kind === 'cheeks') {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const t = mesh(TUFT_GEO, mat, 'cheek tuft');
        const len = hs * (.34 + i * .06);
        t.scale.set(hs * .1, len, hs * .1);
        t.position.set(side * hw * (.7 + i * .04), bottom * .42 + (1 - i) * hs * .1, front * (.2 + i * .08));
        t.rotation.z = side * (1.15 - i * .22);
        t.rotation.x = .25;
        head.add(t);
        out.push(t);
      }
    }
  } else if (kind === 'beard') {
    for (let i = 0; i < 5; i++) {
      const k = i - 2;
      const t = mesh(TUFT_GEO, mat, 'beard tuft');
      t.scale.set(hs * .075, hs * (.3 - Math.abs(k) * .045), hs * .075);
      t.position.set(k * hs * .1, bottom * .92, front * (.42 + (2 - Math.abs(k)) * .08));
      t.rotation.x = 2.85;
      t.rotation.z = -k * .14;
      head.add(t);
      out.push(t);
    }
  } else if (kind === 'antennae') {
    for (const side of [-1, 1]) {
      tendril(head, darkMat, 'antenna', [side * hs * .2, top * .8, front * .18],
        [side * hs * .85, top + hs * .9, front * .5], [side * hs * .25, hs * .55, hs * .1], hs * .028);
      out.push(head.children[head.children.length - 1]);
      const tip = mesh(new THREE.SphereGeometry(hs * .07, 8, 6), accentMat, 'antenna tip');
      tip.position.set(side * hs * .85, top + hs * .9, front * .5);
      head.add(tip);
      out.push(tip);
    }
  }
  return out;
}

function addCoatDetails({ group, cfg, mats, bs, body, head, headSize, extent, parts, legBase }) {
  const surface = cfg.surface;
  const coatGroup = new THREE.Group();
  coatGroup.name = 'coat-details';
  const addShape = (geo, mat, name, x, y, z, sx, sy, sz, rx, ry, rz) => {
    const m = mesh(geo, mat, name);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, ry, rz);
    coatGroup.add(m);
    return m;
  };
  const bodyY = body.position.y;
  const top = bodyY + extent.y, bottom = bodyY - extent.y;
  const front = extent.z;
  const tailTip = () => {
    if (!parts.tail) return null;
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(parts.tail);
    if (box.isEmpty()) return null;
    const p = new THREE.Vector3(0, (box.min.y + box.max.y) * .42, box.min.z + bs * .03);
    return group.worldToLocal(p);
  };
  if (surface === 'fur' || surface === 'hair') {
    for (let i = 0; i < 5; i++) {
      const k = i - 2;
      addShape(TUFT_GEO, mats.mat, 'chest ruff', k * extent.x * .22, bodyY - extent.y * .15, front * .82,
        bs * .055, bs * .2, bs * .055, 1.95, 0, k * .16);
    }
    if (head) {
      const hy = head.position.y, hz = head.position.z;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 2; i++) {
          addShape(TUFT_GEO, mats.mat, 'cheek ruff', side * headSize * (.72 + i * .1), hy - headSize * (.06 + i * .1), hz + headSize * (.22 - i * .06),
            headSize * .09, headSize * (.32 - i * .06), headSize * .09, .3, 0, side * (1.25 - i * .25));
        }
      }
    }
    for (const leg of parts.legs || []) {
      addShape(TUFT_GEO, mats.mat, 'leg ruff', leg.position.x, leg.position.y - legBase * .8, leg.position.z,
        bs * .045, bs * .15, bs * .045, 0, 0, Math.sign(leg.position.x || 1) * .35);
    }
    if (parts.tail && ['short', 'long', 'whip', 'tentacle', 'multi'].includes(cfg.tail)) {
      const tip = tailTip();
      if (tip) addShape(TUFT_GEO, mats.mat, 'tail tuft', tip.x, tip.y, tip.z, bs * .075, bs * .26, bs * .075, -2.55, 0, 0);
    }
  } else if (surface === 'feathers') {
    const span = bs * 1.15 * cfg.wingSpan;
    if (['bird', 'dragon', 'moth'].includes(cfg.wings)) {
      for (const w of parts.wings || []) {
        const side = w.position.x < 0 ? -1 : 1;
        for (let i = 0; i < 4; i++) {
          const t = (i + 1) / 4;
          addShape(BLADE_GEO, mats.mat, 'wing feather', side * (bs * .3 + span * .55 * t), w.position.y - span * .04 - i * span * .015, w.position.z - span * .28 - t * span * .58,
            span * .1, span * .26, span * .02, -2.35, side * (.35 - i * .12), side * .2);
        }
      }
    }
    if (parts.tail) {
      const tip = tailTip();
      if (tip) {
        for (let i = 0; i < 5; i++) {
          const k = i - 2;
          addShape(BLADE_GEO, mats.mat, 'tail feather', tip.x + k * bs * .03, tip.y, tip.z, bs * .07, bs * .32, bs * .018, -2.3, k * .24, 0);
        }
      }
    }
    if (head) {
      for (let i = 0; i < 3; i++) {
        const k = i - 1;
        addShape(BLADE_GEO, mats.mat, 'head crest', head.position.x + k * headSize * .12, head.position.y + headSize * .82, head.position.z - headSize * .08,
          headSize * .1, headSize * .38, headSize * .02, -.9, 0, k * -.32);
      }
    }
  } else if (surface === 'scales') {
    for (let i = 0; i < 5; i++) {
      addShape(RIVET_GEO, mats.accentMat, 'belly plate', 0, bottom + bs * .02, extent.z * (.42 - i * .22),
        extent.x * .5, bs * .045, extent.z * .1, 0, 0, 0);
    }
    if (cfg.back === 'none') {
      for (let i = 0; i < 5; i++) {
        addShape(BLADE_GEO, mats.hornMat, 'dorsal scute', 0, top - bs * .02, extent.z * (.42 - i * .2),
          bs * .07, bs * .16, bs * .03, -.5, 0, 0);
      }
    }
  } else if (surface === 'chitin') {
    if (cfg.back === 'none') {
      for (let i = 0; i < 3; i++) {
        addShape(RIVET_GEO, mats.hornMat, 'back shell', 0, top - extent.y * .22, extent.z * (.3 - i * .32),
          extent.x * .72, extent.y * .28, extent.z * .16, 0, 0, 0);
      }
    }
  } else if (surface === 'metal') {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        addShape(RIVET_GEO, mats.hornMat, 'rivet', side * extent.x * .9, bodyY + extent.y * (.35 - i * .3), extent.z * .1,
          bs * .03, bs * .03, bs * .03, 0, 0, 0);
      }
    }
  }
  group.add(coatGroup);
  return coatGroup;
}

export function buildCreature(cfg = {}) {
  const c = normalizeAssembly(cfg);
  const {
    color, accent, surface, pattern, bodySize, body: bodyShape, head: headShape,
    eyes, ears, horns, extras, legsType, legs, armsType, arms, wings, tail, back,
  } = c;
  const headSize = (c.headSize || .45 * c.bodySize) * c.headScale;
  const bs = bodySize;

  const materials = {
    stone:[0x817e78,.98,.02], copper:[0xd27745,.33,.74], iron:[0x828c98,.45,.77],
    plant:[0x65a743,.76,0], robotic:[0x96a6b8,.24,.68], crystal:[0x8eddf3,.11,.25],
    gold:[0xffbf43,.27,.8], wood:[0x854826,.93,0],
  };
  const elements = {fire:0xff4909,water:0x168cff,air:0xbceeff,earth:0xbb7128,ice:0x54faff,
    lightning:0xb278ff,lava:0xff2800,shadow:0x52238f,light:0xffed91};
  let coatColor;
  try { coatColor = new THREE.Color(color); } catch (_) { coatColor = new THREE.Color('#8a6a4a'); }
  if (materials[c.substance]) coatColor.lerp(new THREE.Color(materials[c.substance][0]), .88);
  if (c.elemental) coatColor.lerp(new THREE.Color(elements[c.element]), .35);
  const mat = surfaceMat('#' + coatColor.getHexString(), surface, { pattern, accent });
  if (materials[c.substance]) {
    const [,rough,metal] = materials[c.substance];
    mat.roughness=rough; mat.metalness=metal;
    mat.flatShading=['stone','crystal'].includes(c.substance);
  }
  if (c.elemental) {
    mat.emissive.setHex(elements[c.element]);
    mat.emissiveIntensity=.33*c.intensity;
  }
  const accentMat = surfaceMat(accent, (surface === 'fur' || surface === 'hair') ? 'smooth' : surface, { pattern: 'none' });
  let darkColor, accentColor;
  try { darkColor = new THREE.Color(color).multiplyScalar(0.45); } catch (_) { darkColor = new THREE.Color('#3a2c20'); }
  try { accentColor = new THREE.Color(accent); } catch (_) { accentColor = new THREE.Color('#efe0bd'); }
  const darkMat = new THREE.MeshStandardMaterial({ color: darkColor, roughness: 0.55, metalness: 0.1 });
  const hornColor = new THREE.Color(resolveHornColor(c));
  const hornMat = new THREE.MeshStandardMaterial({ color: hornColor, roughness: 0.42, metalness: 0.08 });
  const eyeHex = resolveEyeColor(c);
  const eyeMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(eyeHex), roughness: 0.12, metalness: 0.2 });
  if (eyes === 'glow') {
    eyeMat.emissive = new THREE.Color(eyeHex);
    eyeMat.emissiveIntensity = 1.1;
  }
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0e, roughness: 0.22, metalness: 0.05 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const membraneMat = new THREE.MeshStandardMaterial({
    color: accentColor, roughness: 0.5, metalness: 0.05,
    transparent: wings === 'insect' || wings === 'fairy' || wings === 'moth', opacity: wings === 'insect' || wings === 'fairy' || wings === 'moth' ? 0.82 : 1,
  });

  const creature = new ModularCreature({ size: 1 });
  const group = creature.model;
  const parts = { legs: [], arms: [], wings: [], horns: [], eyes: [], ears: [], back: [], extras: [] };

  // Body
  const body = mesh(bodyGeo(bs, bodyShape, c.bodyLength), mat, 'body');
  body.position.set(0, bs * 0.5, 0);
  group.add(body);
  parts.body = body;
  creature._baseBodyY = bs * 0.5;

  // Head
  const head = mesh(headGeo(headSize, headShape), mat, 'head');
  body.geometry.computeBoundingBox();
  const extent = body.geometry.boundingBox.max;
  const customBody = Object.hasOwn(torsos,bodyShape);
  head.position.set(0, bs*.5 + extent.y*.48 + headSize*.42, extent.z*.79);
  if (customBody && headSize > 0) {
    pad(group,mat,'neck',0,bs*.5+extent.y*.37,extent.z*.63,
      Math.min(headSize*.71,extent.x*.71),extent.y*.36+headSize*.33,extent.z*.28);
  }
  if (Object.hasOwn(faces,headShape)) detailFace(head,headShape,headSize,mat,darkMat,accentMat,pad,tendril,hornMat);
  group.add(head);
  parts.head = head;

  parts.eyes = addEyes(head, eyes, headSize, headShape, eyeMat, accent, pupilMat, glintMat);
  parts.ears = addEars(head, ears, headSize, mat, accentMat, hornMat, c.earLength);
  head.geometry.computeBoundingBox();
  parts.horns = addHorns(head, horns, headSize, hornMat, darkMat, c.hornLength, head.geometry.boundingBox.max.z);
  parts.extras = addExtras(head, extras, headSize, mat, accentMat, darkMat, hornMat);

  if (headShape === 'beaked') {
    const beak = mesh(new THREE.ConeGeometry(headSize * 0.28, headSize * 0.9, 12), hornMat, 'beak');
    beak.position.set(0, -headSize * 0.02, headSize * 1.2);
    beak.rotation.x = Math.PI / 2;
    head.add(beak);
  } else if (headShape === 'insect') {
    for (const side of [-1, 1]) {
      const g = new THREE.Group();
      g.position.set(side * headSize * 0.26, headSize * 0.6, headSize * 0.1);
      g.rotation.x = 0.5;
      g.rotation.z = -side * 0.35;
      const stalk = mesh(new THREE.CylinderGeometry(headSize * 0.03, headSize * 0.04, headSize * 0.95, 6), darkMat, 'ear');
      stalk.position.y = headSize * 0.48;
      g.add(stalk);
      const tip = mesh(new THREE.SphereGeometry(headSize * 0.09, 8, 6), accentMat, 'ear');
      tip.position.y = headSize * 1.0;
      g.add(tip);
      head.add(g);
      parts.ears.push(g);
    }
  }

  // Legs
  const legCount = Math.max(0, Math.min(12, Math.round(Number(legs) || 0)));
  const legLenK = legsType === 'stubby' ? 0.55 : (legsType === 'thin' || legsType === 'insect') ? 1.08 : 1;
  // Pivot sits one leg length above the ground, so feet rest on the ground at y = 0.
  const legBase = bs * c.legLength * (legsType === 'stubby' ? .41 : .61 * legLenK);
  const pairs = legCount / 2;
  const surfaceX = (y,z,fallback) => {
    if (!customBody) return fallback;
    const hit = new THREE.Raycaster(new THREE.Vector3(bs*3,y,z),new THREE.Vector3(-1,0,0))
      .intersectObject(body,false)[0];
    return hit?.point.x ?? fallback;
  };
  for (let i = 0; i < legCount; i++) {
    const side = i % 2 ? 1 : -1;
    const pair = Math.floor(i / 2);
    const row = pairs <= 1 ? 0 : 1 - 2*pair/(pairs-1);
    const z = row * (pairs > 2 ? .72 : .51);
    const legStyle = c.legPairs[pair] || legsType;
    const thicknessFactor = legStyle === 'stubby' ? 1.55 : legStyle === 'column' ? 1.35 : ['thin','insect','crab','avian'].includes(legStyle) ? .62 : 1;
    const width = Math.min(bs*.08*thicknessFactor*c.legWidth, extent.z * 1.25 / Math.max(1,pairs-1) / 3);
    const leg = makeLeg(legStyle, legBase, width, mat, darkMat, hornMat, side, row > 0);
    leg.position.set(side * .82 * surfaceX(-extent.y*.25,z*extent.z,extent.x*Math.sqrt(1-z*z)), legBase, z*extent.z);
    leg.userData.phase = ((i + pair) % 2) * Math.PI;
    group.add(leg);
    parts.legs.push(leg);
  }

  // Arms
  const armCount = Math.max(0, Math.min(6, Math.round(Number(arms) || 0)));
  for (let i = 0; i < armCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const idx = Math.floor(i / 2);
    const armStyle = c.armPairs[idx] || armsType;
    const armLen = bs * c.armLength * (['long','tentacle','vine','wing'].includes(armStyle) ? .92 : armStyle === 'claws' ? .72 : armStyle === 'scythe' ? .82 : armStyle === 'club' ? .64 : .55);
    const arm = makeArm(armStyle, armLen, bs * .07 * c.armWidth, mat, darkMat, hornMat, accentMat);
    const y = (.38 + idx*.19) * extent.y;
    arm.position.set(side * .9 * surfaceX(y,bs*.02,extent.x*Math.sqrt(1-(y/extent.y)**2)), bs*.5 + y, bs*.02);
    arm.rotation.z = side * 0.32;
    arm.userData.phase = i * 0.7;
    group.add(arm);
    parts.arms.push(arm);
  }

  // Wings
  if (wings && wings !== 'none') {
    for (const side of [-1, 1]) {
      const w = makeWing(wings, bs * 1.15 * c.wingSpan, mat, membraneMat, hornMat, accentMat);
      w.position.set(side * bs * 0.28, bs * 0.84, -bs * 0.1);
      w.rotation.y = side > 0 ? 0 : Math.PI;
      w.scale.x = side;
      group.add(w);
      parts.wings.push(w);
    }
  }

  // Tail
  parts.tail = addTail(group, tail, bs, mat, darkMat, accentMat, hornMat, c.tailLength);

  // Back & extras
  if (parts.tail) parts.tail.position.z = -extent.z*.88;
  parts.back = addBack(group, back, bs, mat, accentMat, hornMat, extent);

  // Lift the whole torso assembly together, keeping the foot pivots fixed.
  if (legCount) {
    const lift = Math.max(0, legBase + extent.y*.32 - bs*.5);
    for (const child of group.children) if (!parts.legs.includes(child)) child.position.y += lift;
    creature._baseBodyY = body.position.y;
  }
  // Attach distinctive details to the torso so breathing carries them along.
  if (c.elemental) {
    const energy = new THREE.MeshStandardMaterial({color:elements[c.element],emissive:elements[c.element],
      emissiveIntensity:c.intensity,roughness:.27});
    for(let i=-3;i<=3;i++) {
      const u=i*.21, y=extent.y*Math.sqrt(1-u*u), z=-extent.z*.32;
      const h=bs*(.15+.12*Math.cos(i*1.7)**2)*c.intensity;
      if (['water','air'].includes(c.element)) {
        pad(body,energy,'droplet',u*extent.x,y,z,bs*.054,h*.64,bs*.062);
      } else {
        tendril(body,energy,'crest',[u*extent.x,y*.8,z],[u*extent.x*1.18,y+h,z-h*.43],
          [Math.sin(i)*h*.4,0,h*.32],bs*.084);
      }
    }
  }
  for(const sign of [-1,1]) {
    if (c.substance==='plant' || c.metabolism==='photosynthetic') {
      for(let j=0;j<3;j++) pad(body,mat,'frond',sign*extent.x*.76,extent.y*.5,-j*bs*.11,
        bs*.32,bs*.054,bs*.1).rotation.z=sign*(.48+j*.18);
    }
    if (c.metabolism==='anaerobic' || c.substance==='robotic' || c.metabolism==='synthetic') {
      for(let j=-1;j<=1;j++) pad(body,darkMat,c.metabolism==='anaerobic'?'vesicle':'vent',
        sign*extent.x*.97,0,j*extent.z*.22,bs*.054,bs*.108,bs*.036).rotation.x=.32;
    }
  }
  // Coat details (tufts, feather tips, plates, rivets) follow the chosen face coat.
  const coatGroup = addCoatDetails({
    group, cfg: c, mats: { mat, accentMat, hornMat }, bs, body, head, headSize, extent, parts, legBase,
  });
  parts.coatExtras = coatGroup;
  creature.parts = parts;
  creature._hasWings = parts.wings.length > 0;
  creature._bodySize = bs;

  const hornAtk = { none: 0, small: 0.2, large: 0.5, curved: 0.42, antlers: 0.45, spikes: 0.32, crown: 0.38, unicorn: 0.4,
    ram: 0.45, rhino: 0.4, swept: 0.42, forked: 0.45 }[horns] || 0;
  const tailAtk = { none: 0, short: 0, long: 0.1, bushy: 0.05, club: 0.16, spiked: 0.2, fin: 0.05, tentacle: 0.12,
    whip: 0.08, paddle: 0.05, plume: 0.05, scorpion: 0.24, multi: 0.08 }[tail] || 0;
  const legSpeedK = { paw: 1, hoof: 1.04, claw: 1.02, thin: 1.12, stubby: 0.9, insect: 1.12, fin: 0.95,
    avian: 1.06, crab: 1.04, column: 0.95, jointed: 1.02 }[legsType] || 1;
  const bodySpeed = { round: 0, long: 0.07, stocky: -0.04, blob: -0.06, boxy: -0.02, tubed: 0.04,
    serpent: 0.05, crab: -0.02, avian: 0.02, toad: -0.03, bat: 0.03, arachnid: 0.01 }[bodyShape] || 0;
  const wingJump = wings === 'fairy' ? 0.35 : (wings && wings !== 'none') ? 0.25 : 0;
  creature._stats = {
    speed: 0.8 + legCount * 0.05 * legSpeedK + (parts.wings.length > 0 ? 0.1 : 0) + bodySpeed,
    jump: 1 + wingJump + (legCount >= 6 ? 0.1 : 0) + (legsType === 'claw' ? 0.08 : 0),
    attack: 1 + hornAtk + (armCount > 0 ? (armsType === 'claws' ? 0.22 : 0.15) : 0) + tailAtk + (back === 'spikes' ? 0.15 : 0),
  };
  creature._stats.speed = Math.min(1.7, creature._stats.speed);
  creature._maxHealth = Math.round(84 + bs * 36 + (bodyShape === 'stocky' ? 8 : 0) + (back === 'shell' ? 10 : 0));
  creature._health = creature._maxHealth;
  if (Array.isArray(creature.clips)) {
    for (const cl of creature.clips) {
      if (cl.kind === 'move') cl.speed = (cl.speed || 1.4) * creature._stats.speed;
    }
  }
  creature._bodyRadius = bs * 0.575;
  creature._legLength = legBase;
  creature.name = c.name || 'Creature';
  creature.calcStats();
  creature.collectMeshes();
  return creature;
}
