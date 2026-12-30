import test from 'node:test';
import assert from 'node:assert/strict';
import {PART_SLOTS,normalizeAssembly,bodyGeo,headGeo,surfaceMat,resolveHornColor,resolveEyeColor} from '../src/creatures/parts.js';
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
test('new expansion fields normalize, clamp and resolve colors',()=>{
  const d=normalizeAssembly({});
  assert.equal(d.bodyLength,1); assert.equal(d.extras,'none');
  assert.equal(d.hornColor,''); assert.equal(d.eyeColor,'');
  const c=normalizeAssembly({bodyLength:9,tailLength:0,hornLength:'x',earLength:-3,wingSpan:99,hornColor:'#ABC',eyeColor:'red',extras:'tusks'});
  assert.equal(c.bodyLength,1.6); assert.equal(c.tailLength,.5); assert.equal(c.hornLength,1);
  assert.equal(c.earLength,.5); assert.equal(c.wingSpan,1.6);
  assert.equal(c.hornColor,'#aabbcc'); assert.equal(c.eyeColor,''); assert.equal(c.extras,'tusks');
  assert.deepEqual(normalizeAssembly(JSON.parse(JSON.stringify(c))),c);
  assert.match(resolveHornColor({color:'#8a6a4a'}),/^#[0-9a-f]{6}$/);
  assert.equal(resolveHornColor({color:'#8a6a4a',hornColor:'#112233'}),'#112233');
  assert.equal(resolveEyeColor({eyes:'round'}),'#121216');
  assert.equal(resolveEyeColor({eyes:'glow',accent:'#ff0000'}),'#ff0000');
});
test('horn colour paints beaks and other keratin details',()=>{
  const c=buildCreature(normalizeAssembly({head:'beaked',eyes:'none',hornColor:'#ff0000'}));
  assert.equal(c.root.getObjectByName('beak').material.color.getHexString(),'ff0000');
  const t=buildCreature(normalizeAssembly({head:'turtle',eyes:'none',hornColor:'#00ff00'}));
  assert.equal(t.root.getObjectByName('beak').material.color.getHexString(),'00ff00');
  assert.equal(t.root.getObjectByName('lower beak').material.color.getHexString(),'00ff00');
});
test('coat textures are skipped without a DOM and material keeps its color',()=>{
  const mat=surfaceMat('#8a6a4a','feathers',{pattern:'rosettes',accent:'#ffffff'});
  assert.equal(mat.map,null); assert.equal(mat.bumpMap,null);
  assert.ok(mat.color.getHex()!==0xffffff);
});
test('every part option builds finite geometry with its extras',()=>{
  for(const slot of PART_SLOTS) for(const item of slot.items){
    const c=buildCreature(normalizeAssembly({name:'Probe',[slot.id]:item.value}));
    c.root.updateMatrixWorld(true);
    c.root.traverse(o=>{
      assert.ok(o.matrixWorld.elements.every(Number.isFinite),`${slot.id}=${item.value}`);
      if(o.isMesh&&o.geometry) for(const attr of Object.values(o.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite),`${slot.id}=${item.value}`);
    });
    if(slot.id==='extras'&&item.value!=='none') assert.ok(c.parts.extras.length>0,item.value);
    c.dispose();
  }
});
