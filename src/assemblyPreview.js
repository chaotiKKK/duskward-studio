import * as THREE from 'three';
import { buildCreature } from './creatures/builder.js';

// Render on demand. A single shared WebGL surface also draws the tile thumbnails.
let renderer;
const previews = new WeakMap();
const thumbs = new Map();
function draw(canvas, model, yaw) {
  renderer ??= new THREE.WebGLRenderer({antialias:true,alpha:true});
  const scene = new THREE.Scene();
  const pivot = new THREE.Group();
  scene.add(pivot);
  pivot.add(model);
  const bounds = new THREE.Box3().setFromObject(model,true);
  const center=bounds.getCenter(new THREE.Vector3());
  model.position.sub(center);
  pivot.rotation.y=yaw;
  pivot.rotation.x=.14;
  const size=new THREE.Box3().setFromObject(pivot,true).getSize(new THREE.Vector3());
  const aspect=canvas.width/canvas.height;
  const h=.57*Math.max(size.y,size.x/aspect,.01);
  const camera=new THREE.OrthographicCamera(-h*aspect,h*aspect,h,-h,.01,100);
  camera.position.z=30;
  const light=new THREE.DirectionalLight(0xffeddb,2.4);
  light.position.set(3,5,4);
  const rim=new THREE.DirectionalLight(0xa6cfff,2.6);
  rim.position.set(-4,3,-3);
  scene.add(light,rim,new THREE.HemisphereLight(0xfffaff,0x9392b5,1.6));
  renderer.setSize(canvas.width,canvas.height,false);
  renderer.render(scene,camera);
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(renderer.domElement,0,0);
  model.position.add(center);
  model.removeFromParent();
}
export function renderAssembly(body,cfg) {
  const canvas=body.querySelector('[data-assembly]');
  if (!canvas) return;
  let state=previews.get(canvas);
  if (!state) {
    state={yaw:-.74};
    previews.set(canvas,state);
    const turn=amount=>{state.yaw+=amount; renderAssembly(body,state.cfg)};
    body.querySelectorAll('[data-turn]').forEach(btn=>btn.onclick=()=>turn(Number(btn.dataset.turn)));
    let last=null;
    canvas.onpointerdown=e=>{last=e.clientX;canvas.setPointerCapture(e.pointerId)};
    canvas.onpointermove=e=>{if(last!==null){turn((e.clientX-last)*.015);last=e.clientX}};
    canvas.onlostpointercapture=()=>{last=null};
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries) if(entry.isIntersecting){
        const tile=entry.target;
        observer.unobserve(tile);
        const {partSlot:key,partValue:value}=tile.parentElement.dataset;
        const id=key+'-'+value;
        if(!thumbs.has(id)){
          const sample=buildCreature({[key]:value,legs:0,arms:0,ears:'none',tail:'none',color:'#cf9869'});
          const part=sample.parts[key];
          const parent=part.parent;
          try {
            draw(tile,part,key==='head'?-.58:-1.04);
            const copy=tile.cloneNode(false);
            copy.getContext('2d').drawImage(tile,0,0);
            thumbs.set(id,copy);
          }
          finally {parent.add(part);sample.dispose()}
        }else tile.getContext('2d').drawImage(thumbs.get(id),0,0);
      }
    },{root:body.querySelector('#parts-library')});
    body.querySelectorAll('[data-thumb]').forEach(el=>observer.observe(el));
    body._disposePreview=()=>{observer.disconnect();cancelAnimationFrame(state.frame)};
  }
  state.cfg=cfg;
  cancelAnimationFrame(state.frame);
  state.frame=requestAnimationFrame(()=>{
    if(!canvas.isConnected) return;
    const c=buildCreature(cfg);
    try {draw(canvas,c.root,state.yaw)}
    catch(err){canvas.hidden=true; console.warn('Assembly preview unavailable',err)}
    finally {c.dispose()}
  });
}
