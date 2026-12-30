import test from 'node:test';
import assert from 'node:assert/strict';
import {PART_SLOTS,normalizeAssembly,bodyGeo,headGeo} from '../src/creatures/parts.js';
import {buildCreature} from '../src/creatures/builder.js';
const choices = id => PART_SLOTS.find(slot=>slot.id===id).items.map(it=>it.value);
const heads=choices('head'), bodies=choices('body');
test('shape catalog has unique ids and valid mesh attributes',()=>{
  for(const [ids,make,min] of [[heads,headGeo,26],[bodies,bodyGeo,22]]){
    assert.ok(ids.length>=min);
    assert.equal(new Set(ids).size,ids.length);
    for(const id of ids){
      const geo=make(1,id);
      for(const attr of Object.values(geo.attributes)) assert.ok(attr.array.every(Number.isFinite),id);
      geo.dispose();
    }
  }
});
test('all head and torso combinations persist and work with the builder',()=>{
  for(const head of heads) for(const body of bodies){
    const c=normalizeAssembly(JSON.parse(JSON.stringify({head,body})));
    assert.equal(c.head,head);
    assert.equal(c.body,body);
  }
  for(const [i,head] of heads.entries()){
    const model=buildCreature({head,body:bodies[i%bodies.length],eyes:'multi',arms:2});
    assert.equal(model.parts.eyes.length,4);
    model.update(1/60);
    model.root.updateMatrixWorld(true);
    model.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
    model.dispose();
  }
});
