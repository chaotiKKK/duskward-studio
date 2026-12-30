import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildCreature } from '../src/creatures/builder.js';
import { legGeo, armGeo } from '../src/creatures/parts.js';

test('organic limbs have finite, smooth, continuous normals across UV seams', () => {
  for (const geo of [legGeo(), armGeo(), armGeo(.8, .1, 'tentacle')]) {
    const {position, normal} = geo.attributes;
    assert.ok(position.array.every(Number.isFinite));
    const a = new THREE.Vector3(), b = a.clone();
    const stride = geo.parameters.widthSegments + 1;
    for (let i = 0; i < position.count; i++) {
      a.fromBufferAttribute(normal, i);
      assert.ok(Math.abs(a.length()-1) < .0001);
      if (i % stride === 0) assert.ok(a.distanceTo(b.fromBufferAttribute(normal, i+stride-1)) < .00001);
    }
  }
});

for (const legsType of ['paw','claw','hoof','thin','stubby','insect','fin','avian','crab','column','jointed']) {
  test(legsType + ' legs are mirrored, grounded and stable in motion', () => {
    for (const [body, legs, armsType] of [['long',4,'short'],['stocky',2,'claws'],['tubed',6,'long'],['round',12,'tentacle']]) {
      const c = buildCreature({body, legs, legsType, arms:2, armsType, pattern:'none'});
      assert.equal(c.parts.legs.length, legs);
      for (let i=0; i<legs; i+=2) {
        const [a,b] = c.parts.legs.slice(i,i+2);
        assert.equal(a.position.x, -b.position.x);
        assert.equal(a.position.z, b.position.z);
        assert.notEqual(a.userData.phase, b.userData.phase);
        const box = new THREE.Box3().setFromObject(a,true);
        assert.ok(Math.abs(box.min.y)<.00001, String(box.min.y));
        assert.ok(box.intersectsBox(new THREE.Box3().setFromObject(c.parts.body)));
      }
      for (const clip of ['idle','walk','run','jump']) {
        c.currentClip = clip;
        for (let i=0; i<20; i++) c.update(1/60);
        c.root.updateMatrixWorld(true);
        c.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
      }
    }
  });
}
import {normalizeAssembly, traits, PART_SLOTS} from '../src/creatures/parts.js';
import {partsStudioHTML} from '../src/partsStudio.js';
test('pair overrides and element settings survive JSON and build all new variants',()=>{
  const values = key => PART_SLOTS.find(s=>s.id===key).items.map(it=>it.value);
  const legs=values('legsType'), arms=values('armsType');
  for(let i=0;i<legs.length;i++){
    const cfg=normalizeAssembly({legs:4,arms:4,elemental:true,element:traits.element[i%9],
      substance:traits.substance[i%9],metabolism:traits.metabolism[i%4],
      legPairs:[legs[i],'paw'],armPairs:[arms[i%arms.length],'short'],legWidth:.75,armLength:1.15});
    assert.deepEqual(normalizeAssembly(JSON.parse(JSON.stringify(cfg))),cfg);
    const c=buildCreature(cfg);
    assert.ok(c.parts.body.material.emissiveIntensity>0);
    assert.ok(c.root.getObjectByName('crest') || c.root.getObjectByName('droplet'));
    c.root.traverse(o=>{if(o.geometry)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))});
    assert.match(partsStudioHTML({cfg}),/id="cr-elemental" checked/);
  }
});
test('legacy and invalid creature dimensions stay bounded',()=>{
  const cfg=normalizeAssembly({armWidth:Infinity,legLength:-7,substance:'invalid',legPairs:['invalid']});
  assert.equal(cfg.armWidth,1);
  assert.equal(cfg.legLength,.65);
  assert.equal(cfg.substance,'natural');
  assert.equal(cfg.legPairs[0],'');
  assert.equal(cfg.elemental,false);
});
