import * as THREE from 'three';

// Width, height, depth, chest taper, waist, dorsal arch, shoulder mass.
export const torsos = {
  panther: [.44,.38,.89,.16,.19,.04,.16],
  bison: [.62,.59,.78,.26,.04,.16,.28],
  otter: [.35,.31,.99,.04,.09,-.04,.05],
  hare: [.51,.52,.62,-.28,.06,.12,.02],
  tortoise: [.68,.38,.75,0,0,.13,.01],
  dolphin: [.39,.41,1.08,.41,.03,.07,.07],
  ray: [.93,.21,.65,.25,.09,.04,.09],
  mantis: [.32,.34,.86,-.24,.39,.07,.12],
  wasp: [.45,.43,.83,-.2,.53,.04,.06],
  gorilla: [.69,.63,.54,.24,.14,.12,.25],
  gecko: [.48,.24,.77,.1,.18,0,.16],
  bear: [.64,.58,.73,-.08,.02,.08,.14],
  seahorse: [.34,.75,.41,.28,.16,.08,.18],
  grub: [.48,.4,.92,-.12,.03,.09,.01],
  beetle: [.55,.45,.72,-.16,.06,.14,.06],
  seed: [.42,.59,.56,-.39,0,.06,.02],
  serpent: [.36,.32,1.22,.22,.16,-.03,.08], crab: [.82,.34,.68,.12,.04,.12,.30],
  avian: [.46,.58,.78,.30,.12,.08,.20], toad: [.72,.42,.78,.10,.02,.10,.10],
  bat: [.44,.42,.62,-.05,.08,.16,.22], arachnid: [.52,.44,.88,-.30,.42,.08,.14],
};

// Width, height, depth, jaw taper, muzzle length and muzzle width.
export const faces = {
  wolf: [.9,.92,1,.19,.84,.38], fox: [.88,.84,.96,.34,.83,.3],
  lynx: [1.01,.92,.87,.23,.39,.43], bear: [1.06,.97,.99,.08,.5,.5],
  boar: [1,.92,1,.12,.65,.49], horse: [.78,1.1,1.11,.16,.85,.39],
  crocodile: [1,.61,1.09,.1,1.19,.67], frog: [1.26,.68,.94,-.09,0,0],
  shark: [1.12,.76,1.19,-.1,.55,.72], owl: [1.07,1,.84,.07,0,0],
  falcon: [.86,.9,.95,.18,0,0], ram: [.84,1.06,.95,.2,.53,.39],
  elephant: [1.09,1.05,1,.13,0,0], cobra: [.86,.81,1.1,.14,.34,.58],
  dragon: [1,.92,1.08,.15,.65,.56], axolotl: [1.25,.72,.92,.08,0,0],
  mantis: [1.17,.85,.74,.5,0,0], alien: [.98,1.23,.96,.42,0,0],
  mushroom: [.85,.89,.83,-.15,0,0], crystal: [.87,1.1,.89,.2,0,0],
  rodent: [.95,.90,.98,.22,.38,.46], bull: [1.08,.95,1.0,.06,.62,.62],
  viper: [.92,.72,1.18,.42,.25,.62], turtle: [.92,.86,.98,.05,0,0],
  toad: [1.22,.74,.95,-.02,0,0], bat: [.94,.88,.94,.18,.30,.42],
  seal: [.95,.92,1.02,.10,.42,.58], deer: [.82,.94,1.0,.20,.58,.34],
};

const bell = (v, width) => Math.exp(-((v / width)**2));
export function sculpt(size, shape, isHead) {
  const [w,h,d,taper,waist,arch,shoulder] = (isHead ? faces : torsos)[shape];
  const geo = new THREE.SphereGeometry(size,48,32);
  const p = geo.attributes.position;
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i)/size, y=p.getY(i)/size, z=p.getZ(i)/size;
    if (isHead) {
      const cheek = .08*bell(y+.14,.26)*Math.max(z,0);
      p.setXYZ(i,size*w*x*(1+taper*y+cheek),size*h*y,size*d*z*(1+.09*y));
    } else {
      const chest = shoulder*bell(z-.48,.26);
      const belt = waist*bell(z,.24);
      const ridges = shape==='grub' ? .067*Math.cos(z*25) : 0;
      const r=1+taper*z+chest-belt+ridges;
      p.setXYZ(i,size*w*x*r,size*(h*y*r+arch*(1-z*z)+chest*.17),size*d*z);
    }
  }
  geo.computeVertexNormals();
  // Smooth the UV seam without welding texture coordinates.
  const norm=geo.attributes.normal, v=new THREE.Vector3();
  for(let row=0; row<=32; row++){
    const start=row*49, step=row===0||row===32?1:48;
    v.set(0,0,0);
    for(let i=start;i<=start+48;i+=step) v.add(new THREE.Vector3().fromBufferAttribute(norm,i));
    v.normalize();
    for(let i=start;i<=start+48;i+=step) norm.setXYZ(i,v.x,v.y,v.z);
  }
  return geo;
}

export function detailFace(head, shape, size, skin, dark, accent, pad, tendril, hornMat = accent) {
  const [w,h,d,,length,width]=faces[shape];
  const oval=(mat,name,x,y,z,a,b,c,angle=0)=>{
    const part=pad(head,mat,name,x*size,y*size,z*size,a*size,b*size,c*size);
    part.rotation.z=angle;
    return part;
  };
  const arc=(mat,name,a,b,c,r)=>tendril(head,mat,name,...[a,b,c].map(pt=>pt.map(n=>n*size)),r*size);
  if(length){
    const cy=shape==='horse'?-.55:-.28;
    const ry=shape==='crocodile'?.19:.33;
    oval(skin,'muzzle',0,cy,d*.78+length*.36,width,ry,length*.72).rotation.x=shape==='horse'?.42:.06;
    if(['wolf','fox','lynx','bear','boar'].includes(shape))
      oval(shape==='boar'?accent:dark,'nose',0,cy+.05,d*.78+length, width*.69,shape==='boar'?.24:.135,.14);
    if(shape==='crocodile') oval(accent,'jaw',0,-.45,1.29,.62,.12,.82);
  }
  for(const s of [-1,1]){
    if(shape==='boar'||shape==='elephant') arc(hornMat,'tusk',[s*.33,-.43,.78],[s*.69,shape==='boar'?.14:-.46,1.63],[s*.21,-.54,.19],.13);
    if(shape==='owl') oval(accent,'facial disc',s*.42,.09,.68,.5,.56,.14);
    if(shape==='frog') oval(skin,'brow',s*.6,.38,.42,.39,.34,.39);
    if(shape==='cobra'||shape==='elephant') oval(skin,'fan',s*.94,.04,-.26,.58,.94,.24,-s*.29);
    if(shape==='ram') {
      const horn=new THREE.Mesh(new THREE.TorusGeometry(size*.53,size*.16,14,40,Math.PI*1.72),hornMat);
      horn.rotation.set(.2,s*1.19,.35);
      horn.position.set(s*.86*size,.19*size,0);
      head.add(horn);
    }
    if(shape==='fox'||shape==='lynx') {
      oval(accent,'ruff',s*w*.69,-.21,.34,.31,.26,.39,s*.39);
    }
    if(['dragon','lynx','shark'].includes(shape)) {
      for(let j=0;j<3;j++) arc(shape==='shark'?dark:skin,'cheek',[s*w*.72,.16-j*.18,.24],
        [s*w*(shape==='shark'?.99:1.14),.3-j*.34,-.53],[s*.18,.02,0],shape==='shark'?.055:.19);
    }
    if(shape==='axolotl') for(let j=0;j<3;j++) arc(accent,'gill',[s*.91,.31-j*.27,0],[s*(1.55+j*.13),1.04-j*.62,-.28],[s*.33,-.05,0],.16);
    if(shape==='crystal') for(let j=0;j<3;j++) arc(accent,'prism',[s*j*.24,.66,0],[s*j*.47,1.7-j*.25,0],[0,0,0],.21);
    if(shape==='mantis') arc(dark,'feeler',[s*.51,.58,0],[s*1.3,1.68,.22],[0,.58,0],.05);
    if(['horse','dragon','crocodile','boar'].includes(shape)) oval(dark,'nostril',s*width*.34,shape==='horse'?-.68:-.21,d*.78+length+.08,.061,.053,.08);
  }
  if(shape==='elephant') arc(skin,'trunk',[0,-.17,.84],[0,-1.62,1.82],[0,-.87,-.25],.32);
  if(shape==='owl'||shape==='falcon') arc(hornMat,'bill',[0,.03,.73],[0,-.45,1.35],[0,.27,.39],.23);
  if(shape==='mushroom') oval(accent,'cap',0,.76,0,1.54,.53,1.35);
  if(shape==='frog'||shape==='axolotl') oval(dark,'mouth',0,-.17,.91,.48,.025,.045);

  // --- expansion heads ---
  if(shape==='rodent'){
    const cy=-.24, zf=d*.78+length*.95;
    oval(dark,'nose',0,cy+.07,zf,width*.52,.13,.12);
    for(const s of [-1,1]){
      oval(hornMat,'incisor',s*.085,cy-.2,zf+.03,.062,.15,.04);
      oval(accent,'cheek pouch',s*w*.58,cy-.08,.36,.29,.23,.34);
    }
  }
  if(shape==='bull'){
    const cy=-.26, zf=d*.78+length*.98;
    oval(dark,'nose',0,cy+.08,zf,width*.66,.16,.13);
    for(const s of [-1,1]){
      oval(dark,'nostril',s*width*.34,cy+.08,zf+.1,.065,.05,.07);
      oval(skin,'brow',s*w*.33,.3,.48,.27,.1,.2,-s*.25);
      arc(hornMat,'horn ridge',[s*.28,.42,.3],[s*.55,.72,.02],[0,.14,0],.09);
    }
  }
  if(shape==='viper'){
    const zf=d*.78+length*.85;
    oval(dark,'mouth',0,-.12,zf+.05,.6,.028,.09);
    for(const s of [-1,1]){
      oval(hornMat,'fang',s*.2,-.24,zf,.045,.19,.045);
      oval(skin,'brow ridge',s*w*.36,.3,.44,.3,.12,.24,-s*.22);
      oval(dark,'nostril',s*.16,.02,zf+.06,.045,.035,.05);
    }
  }
  if(shape==='turtle'){
    oval(hornMat,'beak',0,-.06,d*.9,.36,.2,.3);
    oval(hornMat,'lower beak',0,-.27,d*.84,.28,.12,.26);
    oval(dark,'mouth',0,-.19,d*.99,.33,.022,.07);
    for(const s of [-1,1]) oval(dark,'nostril',s*.11,.06,d*1.03,.04,.035,.05);
  }
  if(shape==='toad'){
    oval(dark,'mouth',0,-.17,d*.96,.62,.03,.09);
    oval(accent,'throat sac',0,-.46,d*.7,.44,.26,.3);
    for(const s of [-1,1]) oval(skin,'eye bump',s*w*.48,.36,.3,.34,.26,.3);
  }
  if(shape==='bat'){
    const cy=-.22, zf=d*.78+length*.9;
    oval(accent,'nose leaf',0,cy+.1,zf+.05,.15,.13,.09);
    for(const s of [-1,1]){
      oval(hornMat,'mini fang',s*.09,cy-.17,zf,.035,.1,.035);
      arc(skin,'ear ridge',[s*.44,.34,.04],[s*.62,.78,-.02],[0,.2,0],.07);
    }
  }
  if(shape==='seal'){
    const cy=-.25, zf=d*.78+length*.95;
    oval(dark,'nose',0,cy+.06,zf,width*.56,.15,.13);
    for(const s of [-1,1]){
      oval(accent,'whisker pad',s*width*.52,cy-.07,zf-.12,.22,.16,.22);
      oval(dark,'nostril',s*width*.22,cy+.08,zf+.09,.05,.04,.06);
    }
  }
  if(shape==='deer'){
    const cy=-.26, zf=d*.78+length*.98;
    oval(dark,'nose',0,cy+.06,zf,width*.62,.14,.12);
    oval(accent,'chin patch',0,cy-.3,d*.78+length*.4,.25,.13,.3);
    for(const s of [-1,1]) oval(dark,'nostril',s*width*.3,cy+.05,zf+.1,.05,.04,.06);
  }
}
