import { faces, torsos, detailFace } from './forms.js';
import * as THREE from 'three';
import { ModularCreature } from './custom/Modular.js';
import {
  surfaceMat, normalizeAssembly, bodyGeo, headGeo, legGeo, armGeo, wingGeo, hornGeo, tailGeo, finGeo,
} from './parts.js';

const mesh = (geo, mat, name) => {
  const m = new THREE.Mesh(geo, mat);
  if (name) m.name = name;
  return m;
};

function pad(group, mat, name, x, y, z, rx, ry, rz) {
  const m = mesh(new THREE.SphereGeometry(1, 18, 12), mat, name);
  m.position.set(x, y, z);
  m.scale.set(rx, ry, rz);
  group.add(m);
  return m;
}

function digits(group, mat, darkMat, x, y, z, r, claws) {
  for (let i = -1; i <= 1; i++) {
    const forward = z + r * (i ? .68 : .86);
    const toe = pad(group, mat, 'digit', x + i*r*.63, y, forward, r*.39, r*.36, r*.66);
    toe.rotation.y = i*.18;
    if (claws) {
      const nail = new THREE.ConeGeometry(.22*r, .89*r, 16, 8);
      const p = nail.attributes.position;
      for (let j = 0; j < p.count; j++) p.setZ(j, p.getZ(j) + .21*r*(p.getY(j)/(.89*r)+.5)**2);
      nail.computeVertexNormals();
      const claw = mesh(nail, darkMat, 'claw');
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

function makeLeg(kind, len, t, mat, darkMat, side, front) {
  const g = new THREE.Group();
  g.add(mesh(legGeo(len, t, kind, side, front), mat, 'leg'));
  if (kind === 'insect') {
    const tip = side * len * 1.12 * (1.65 - 1.21*(Math.sqrt(.64**2 + .0036) - .365));
    pad(g, darkMat, 'tarsus', tip, -len+.22*t, .42*t, .36*t, .22*t, .8*t);
  }
  const x = side * len * .12;
  if (kind === 'root' || kind === 'talon') {
    const root = kind === 'root';
    for (let i=-1; i<=1; i++) {
      tendril(g,root ? mat : darkMat,kind,[x,-len+.84*t,0],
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
    const hoof = pad(g, darkMat, 'hoof', x, -len+.4*t, .26*t, .9*t, .78*t, 1.12*t);
    const p = hoof.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, Math.max(-.4/.78, p.getY(i)));
    hoof.geometry.computeVertexNormals();
  } else if (['paw', 'claw', 'stubby', 'thin'].includes(kind)) {
    const r = Math.min(t, len*.25);
    pad(g, mat, 'paw', x, -len+.55*r, .32*r, 1.03*r, .55*r, 1.12*r);
    digits(g, mat, darkMat, x, -len+.36*r, .39*r, r, kind === 'claw');
  }
  return g;
}

function makeArm(kind, len, thick, mat, darkMat) {
  const g = new THREE.Group();
  g.add(mesh(armGeo(len, thick, kind === 'vine' ? 'tentacle' : kind), mat, 'arm'));
  const r = thick;
  if (kind === 'pincer') {
    for (const sign of [-1,1]) tendril(g,darkMat,'pincer',[0,-len+.65*r,.45*r],
      [sign*.22*r,-len-1.6*r,2*r],[sign*2.35*r,0,.24*r],r*.62);
  } else if (kind === 'blade') {
    const blade = pad(g,darkMat,'blade',0,-len,.84*r,.23*r,2.38*r,1.15*r);
    blade.rotation.x = -.52;
  } else if (kind === 'paddle') {
    pad(g,mat,'paddle',0,-len,.46*r,1.58*r,2.05*r,.43*r);
  } else if (kind === 'vine') {
    for (let i=1;i<=5;i++) {
      const f=i*.16, sign=i%2?1:-1;
      pad(g,mat,'leaf',sign*.82*r,-len*f,1.15*r*Math.sin(2.15*Math.PI*f),1.2*r,.44*r,.2*r).rotation.z=sign*.55;
    }
  }
  if (kind === 'claws') digits(g, mat, darkMat, 0, -len+.43*thick, .64*thick, thick, true);
  return g;
}

function makeWing(kind, span, mat, membraneMat) {
  const g = new THREE.Group();
  const m = mesh(wingGeo(span, kind), kind === 'insect' || kind === 'fairy' ? membraneMat : mat, 'wing');
  g.add(m);
  if (kind === 'insect' || kind === 'fairy') {
    const m2 = mesh(wingGeo(span * 0.68, kind), membraneMat, 'wing');
    m2.position.set(0, -span * 0.04, span * 0.42);
    m2.rotation.y = -0.55;
    g.add(m2);
  }
  return g;
}

function addEyes(head, kind, hs, headShape, eyeMat, accent) {
  if (kind === 'none') return [];
  const out = [];
  const zFront = hs * (headShape === 'long' ? 1.02 : headShape === 'beaked' ? 0.86 : headShape === 'blocky' ? 0.88 : 0.8);
  const profile = faces[headShape];
  const xSide = profile ? hs*profile[0]*(headShape==='frog'?.48:.39) : hs * (headShape === 'blocky' ? 0.42 : 0.32);
  const ySide = hs * (headShape==='frog' ? .42 : .17);
  const r = kind === 'big' ? hs * 0.28 : kind === 'multi' ? hs * 0.13 : hs * 0.19;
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
    head.add(eye);
    out.push(eye);
  }
  return out;
}

function addEars(head, kind, hs, mat, accentMat) {
  if (kind === 'none') return [];
  const out = [];
  for (const side of [-1, 1]) {
    let ear;
    const x = side * hs * 0.55;
    const y = hs * 0.6;
    if (kind === 'pointed') {
      ear = mesh(new THREE.ConeGeometry(hs * .32, hs * .77, 24), mat, 'ear');
      ear.scale.z=.59;
      ear.position.set(x, y + hs*.29, -hs*.04);
      const inner=mesh(new THREE.ConeGeometry(hs*.21,hs*.5,20),accentMat,'inner-ear');
      inner.scale.z=.36;
      inner.position.set(0,hs*.015,hs*.145);
      ear.add(inner);
      ear.rotation.z = -side * 0.25;
    } else if (kind === 'long') {
      ear = mesh(new THREE.SphereGeometry(hs * 0.22, 14, 10), mat, 'ear');
      ear.scale.set(0.65, 2.6, 0.65);
      ear.position.set(side * hs * 0.38, y + hs * 0.55, -hs * 0.05);
      ear.rotation.z = -side * 0.22;
    } else if (kind === 'round') {
      ear = mesh(new THREE.SphereGeometry(hs * 0.25, 14, 10), mat, 'ear');
      ear.position.set(x, y + hs * 0.08, -hs * 0.04);
      ear.scale.set(1, 1, 0.65);
    } else if (kind === 'tufted') {
      ear = new THREE.Group();
      const cone = mesh(new THREE.ConeGeometry(hs * 0.16, hs * 0.5, 10), mat, 'ear');
      cone.position.y = hs * 0.25;
      ear.add(cone);
      const tuft = mesh(new THREE.SphereGeometry(hs * 0.11, 10, 8), accentMat, 'ear');
      tuft.position.y = hs * 0.52;
      ear.add(tuft);
      ear.position.set(x, y, -hs * 0.04);
      ear.rotation.z = -side * 0.25;
    } else if (kind === 'bat') {
      ear = mesh(new THREE.ConeGeometry(hs * 0.3, hs * 0.55, 8), mat, 'ear');
      ear.scale.set(1, 1, 0.3);
      ear.position.set(x, y + hs * 0.18, -hs * 0.04);
      ear.rotation.z = -side * 0.45;
    } else {
      ear = mesh(new THREE.ConeGeometry(hs * 0.22, hs * 0.6, 8), accentMat, 'ear');
      ear.scale.set(0.45, 1, 1.3);
      ear.position.set(side * hs * 0.4, y + hs * 0.2, -hs * 0.1);
      ear.rotation.x = -0.35;
    }
    head.add(ear);
    out.push(ear);
  }
  return out;
}

function addHorns(head, kind, hs, mat, darkMat) {
  const out = [];
  if (kind === 'none') return out;
  const add = (geo, x, y, z, rz = 0) => {
    const m = mesh(geo, mat, 'horn');
    m.position.set(x, y, z);
    m.rotation.z = rz;
    head.add(m);
    out.push(m);
    return m;
  };
  if (kind === 'small') {
    add(hornGeo(hs * 0.85, hs * 0.16), 0, hs * 0.7, -hs * 0.05);
  } else if (kind === 'large') {
    add(hornGeo(hs * 1.7, hs * 0.2), -hs * 0.34, hs * 0.7, -hs * 0.05, 0.35);
    add(hornGeo(hs * 1.7, hs * 0.2), hs * 0.34, hs * 0.7, -hs * 0.05, -0.35);
  } else if (kind === 'curved') {
    for (const side of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * hs * 0.5, hs * 0.5, 0),
        new THREE.Vector3(side * hs * 0.78, hs * 1.02, -hs * 0.12),
        new THREE.Vector3(side * hs * 0.55, hs * 1.32, -hs * 0.36),
      ]);
      const m = mesh(new THREE.TubeGeometry(curve, 16, hs * 0.13, 8, false), mat, 'horn');
      m.position.set(side * hs * 0.32, hs * 0.66, 0);
      head.add(m);
      out.push(m);
    }
  } else if (kind === 'antlers') {
    for (const side of [-1, 1]) {
      const g = new THREE.Group();
      const main = mesh(new THREE.CylinderGeometry(hs * 0.07, hs * 0.1, hs * 1.5, 8), mat, 'horn');
      main.position.y = hs * 0.75;
      g.add(main);
      const b1 = mesh(new THREE.CylinderGeometry(hs * 0.05, hs * 0.07, hs * 0.7, 7), mat, 'horn');
      b1.position.set(0, hs * 0.8, 0);
      b1.rotation.z = side * 0.8;
      b1.position.x = side * hs * 0.2;
      g.add(b1);
      const b2 = mesh(new THREE.CylinderGeometry(hs * 0.04, hs * 0.06, hs * 0.55, 7), mat, 'horn');
      b2.position.set(side * hs * 0.28, hs * 1.2, 0);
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
      const len = hs * (0.55 - Math.abs(k) * 0.08);
      add(hornGeo(len, hs * 0.13), k * hs * 0.26, hs * 0.66, -hs * 0.02, -k * 0.12);
    }
  } else if (kind === 'crown') {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const len = hs * (i % 2 === 0 ? 0.75 : 0.5);
      add(hornGeo(len, hs * 0.1), Math.cos(a) * hs * 0.46, hs * 0.62, Math.sin(a) * hs * 0.46, -Math.cos(a) * 0.25);
    }
  } else if (kind === 'unicorn') {
    add(hornGeo(hs * 2.0, hs * 0.15), 0, hs * 0.6, hs * 0.12, 0);
  }
  // dark tips accent for large horns
  if (kind === 'large') {
    for (const h of out) {
      const tip = mesh(new THREE.SphereGeometry(hs * 0.1, 8, 6), darkMat, 'horn');
      tip.position.y = hs * 1.7;
      h.add(tip);
    }
  }
  return out;
}

function addBack(group, kind, bs, mat, accentMat) {
  const out = [];
  if (kind === 'none') return out;
  if (kind === 'spikes') {
    for (let i = 0; i < 6; i++) {
      const k = i - 2.5;
      const len = bs * (0.3 - Math.abs(k) * 0.025);
      const m = mesh(hornGeo(len, bs * 0.07), accentMat, 'back');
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
      const m = mesh(new THREE.BoxGeometry(bs * 0.06, bs * 0.34 * s, bs * 0.26), accentMat, 'back');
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
  }
  return out;
}

function addTail(group, kind, bs, mat, darkMat, accentMat) {
  if (!kind || kind === 'none') return null;
  const g = new THREE.Group();
  const thick = bs * 0.06;
  let len = kind === 'long' ? bs * 1.2 : kind === 'short' ? bs * 0.6 : bs * 1.0;
  if (kind === 'tentacle') len = bs * 1.35;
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
      const club = mesh(new THREE.SphereGeometry(bs * 0.17, 16, 12), darkMat, 'tail');
      club.position.copy(end(-0.14, len * 0.94));
      g.add(club);
    } else if (kind === 'spiked') {
      for (let i = 0; i < 4; i++) {
        const t = 0.35 + i * 0.17;
        const spike = mesh(new THREE.ConeGeometry(bs * 0.045, bs * 0.22, 6), darkMat, 'tail');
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

export function buildCreature(cfg = {}) {
  const c = normalizeAssembly(cfg);
  const {
    color, accent, surface, pattern, bodySize, body: bodyShape, head: headShape,
    eyes, ears, horns, legsType, legs, armsType, arms, wings, tail, back,
  } = c;
  const headSize = (c.headSize || .45 * c.bodySize) * c.headScale;
  const bs = bodySize;

  const mat = surfaceMat(color, surface, { pattern, accent });
  const materials = {
    stone:[0x817e78,.98,.02], copper:[0xd27745,.33,.74], iron:[0x828c98,.45,.77],
    plant:[0x65a743,.76,0], robotic:[0x96a6b8,.24,.68], crystal:[0x8eddf3,.11,.25],
    gold:[0xffbf43,.27,.8], wood:[0x854826,.93,0],
  };
  if (materials[c.substance]) {
    const [tint,rough,metal] = materials[c.substance];
    mat.color.lerp(new THREE.Color(tint),.88);
    mat.roughness=rough; mat.metalness=metal;
    mat.flatShading=['stone','crystal'].includes(c.substance);
  }
  const elements = {fire:0xff4909,water:0x168cff,air:0xbceeff,earth:0xbb7128,ice:0x54faff,
    lightning:0xb278ff,lava:0xff2800,shadow:0x52238f,light:0xffed91};
  if (c.elemental) {
    mat.emissive.setHex(elements[c.element]);
    mat.emissiveIntensity=.33*c.intensity;
    mat.color.lerp(mat.emissive,.35);
  }
  const accentMat = surfaceMat(accent, (surface === 'fur' || surface === 'hair') ? 'smooth' : surface, { pattern: 'none' });
  let darkColor, accentColor;
  try { darkColor = new THREE.Color(color).multiplyScalar(0.45); } catch (_) { darkColor = new THREE.Color('#3a2c20'); }
  try { accentColor = new THREE.Color(accent); } catch (_) { accentColor = new THREE.Color('#efe0bd'); }
  const darkMat = new THREE.MeshStandardMaterial({ color: darkColor, roughness: 0.55, metalness: 0.1 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x121216, roughness: 0.12, metalness: 0.2 });
  if (eyes === 'glow') {
    eyeMat.color.copy(accentColor);
    eyeMat.emissive = accentColor.clone();
    eyeMat.emissiveIntensity = 1.1;
  }
  const membraneMat = new THREE.MeshStandardMaterial({
    color: accentColor, roughness: 0.5, metalness: 0.05,
    transparent: wings === 'insect' || wings === 'fairy', opacity: wings === 'insect' || wings === 'fairy' ? 0.82 : 1,
  });

  const creature = new ModularCreature({ size: 1 });
  const group = creature.model;
  const parts = { legs: [], arms: [], wings: [], horns: [], eyes: [], ears: [], back: [] };

  // Body
  const body = mesh(bodyGeo(bs, bodyShape), mat, 'body');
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
  if (Object.hasOwn(faces,headShape)) detailFace(head,headShape,headSize,mat,darkMat,accentMat,pad,tendril);
  group.add(head);
  parts.head = head;

  parts.eyes = addEyes(head, eyes, headSize, headShape, eyeMat, accent);
  parts.ears = addEars(head, ears, headSize, mat, accentMat);
  parts.horns = addHorns(head, horns, headSize, mat, darkMat);

  if (headShape === 'beaked') {
    const beak = mesh(new THREE.ConeGeometry(headSize * 0.28, headSize * 0.9, 12), accentMat, 'beak');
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
    const thicknessFactor = legStyle === 'stubby' ? 1.55 : ['thin','insect'].includes(legStyle) ? .62 : 1;
    const width = Math.min(bs*.08*thicknessFactor*c.legWidth, extent.z * 1.25 / Math.max(1,pairs-1) / 3);
    const leg = makeLeg(legStyle, legBase, width, mat, darkMat, side, row > 0);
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
    const armLen = bs * c.armLength * (['long','tentacle','vine'].includes(armStyle) ? .92 : armStyle === 'claws' ? .72 : .55);
    const arm = makeArm(armStyle, armLen, bs * .07 * c.armWidth, mat, darkMat);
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
      const w = makeWing(wings, bs * 1.15, mat, membraneMat);
      w.position.set(side * bs * 0.28, bs * 0.84, -bs * 0.1);
      w.rotation.y = side > 0 ? 0 : Math.PI;
      w.scale.x = side;
      group.add(w);
      parts.wings.push(w);
    }
  }

  // Tail
  parts.tail = addTail(group, tail, bs, mat, darkMat, accentMat);

  // Back & extras
  if (parts.tail) parts.tail.position.z = -extent.z*.88;
  parts.back = addBack(group, back, bs, mat, accentMat);
  parts.extras = parts.back;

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
  creature.parts = parts;
  creature._hasWings = parts.wings.length > 0;
  creature._bodySize = bs;

  const hornAtk = { none: 0, small: 0.2, large: 0.5, curved: 0.42, antlers: 0.45, spikes: 0.32, crown: 0.38, unicorn: 0.4 }[horns] || 0;
  const tailAtk = { none: 0, short: 0, long: 0.1, bushy: 0.05, club: 0.16, spiked: 0.2, fin: 0.05, tentacle: 0.12 }[tail] || 0;
  const legSpeedK = { paw: 1, hoof: 1.04, claw: 1.02, thin: 1.12, stubby: 0.9, insect: 1.12, fin: 0.95 }[legsType] || 1;
  const bodySpeed = { round: 0, long: 0.07, stocky: -0.04, blob: -0.06, boxy: -0.02, tubed: 0.04 }[bodyShape] || 0;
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
