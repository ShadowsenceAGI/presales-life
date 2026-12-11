import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import {createRequire} from 'node:module';import {fileURLToPath} from 'node:url';import assert from 'node:assert/strict';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const {createCanvas,Image}=createRequire(import.meta.url)('@napi-rs/canvas');
function context(old=false){const x={window:{},console};vm.createContext(x);for(const f of ['assets/manifest.js','source/rig-v32-reference.js',old?'work/hero-v8/before/rig.js':'source/rig.js','source/locomotion.js']){if(f.endsWith('rig.js'))x.window.PreviousRig=x.window.HeroRig;vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),x);}return x.window;}
const W=context(),B=context(true),H=W.HeroRig,A={};
for(const[k,m]of Object.entries(W.ASSET_MANIFEST).filter(([k])=>/^(rig_|dir_|npc_)/.test(k))){const im=new Image();im.src=fs.readFileSync(path.join(root,m.src));await im.decode();A[k]=im;}
const checks=[],check=(name,fn)=>{const detail=fn();checks.push({name,pass:true,detail});};
const render=(rig,o,t=2)=>{const cv=createCanvas(460,440),c=cv.getContext('2d'),p=rig.pose(230,400,185,t,o);rig.draw(c,A,p);return {cv,c,p,data:c.getImageData(0,0,460,440).data};};
check('All eight idle views draw the approved original zero without part deformation',()=>{
 for(const direction of H.directions){const q=render(H,{direction,mode:'idle'}),M=q.p.hero7.M,k=185/M.zeroImageSize[1],cv=createCanvas(460,440),c=cv.getContext('2d');c.translate(230,400);c.scale(q.p.gait3d.flip,1);c.drawImage(A['rig_hero7_'+q.p.gait3d.view+'_zero'],-M.root[0]*k,-M.root[1]*k,M.zeroImageSize[0]*k,M.zeroImageSize[1]*k);assert.deepEqual(q.data,c.getImageData(0,0,460,440).data);}
 return {directions:8,pixelDifference:0};
});
check('Four NPCs remain pixel-identical to the previous version',()=>{
 let frames=0;for(const npc of ['ahe','guyan','xiaolan','xiaomai'])for(const direction of H.directions)for(const gait of ['walk','run']){const o={npc,direction,gait,walk:true};assert.deepEqual(render(H,o,.34).data,render(B.HeroRig,o,.34).data);frames++;}return {frames};
});
check('Six actions and eight directions render finite connected joint coordinates without canvas clipping',()=>{
 let frames=0;for(const action of ['idle','walk','run','wave','reach','read'])for(const direction of H.directions)for(let i=0;i<8;i++){const q=render(H,{direction,mode:action,gait:action==='run'?'run':'walk',walk:['walk','run'].includes(action),phase:i/8},i*.4+.3);assert(q.p.hero7);for(const v of Object.values(q.p.hero7.joints)){assert(Number.isFinite(v.x)&&Number.isFinite(v.y));assert(Math.abs(v.x)<100&&v.y>-200&&v.y<15);}for(let x=0;x<460;x++){assert.equal(q.data[x*4+3],0);assert.equal(q.data[((439*460)+x)*4+3],0);}frames++;}return {frames};
});
check('Rendered original-art ankle positions hold still in established straight stance',()=>{
 let maxSlip=0,samples=0;for(const direction of H.directions)for(const gait of ['walk','run']){const angle=H.directions.indexOf(direction)*Math.PI/4,m=W.Locomotion.create({x:0,y:0,height:185});m.move([{x:0,y:0},{x:Math.sin(angle)*800,y:Math.cos(angle)*400}],gait);let previous;
  for(let i=0;i<420;i++){const s=m.advance(1/60),p=H.pose(s.x,s.y,185,i/60,W.Locomotion.poseOptions(s));if(!p.hero7)throw Error('V7 not active');const now=p.hero7.legs.map((leg,j)=>({point:p.world('foot_'+(j?'near':'far')),planted:leg.planted,cycle:Math.floor(p.gait3d.phase+j*.5)}));if(i>30&&s.walking&&previous)for(let j=0;j<2;j++)if(now[j].planted&&previous[j].planted&&now[j].cycle===previous[j].cycle){const a=now[j].point,b=previous[j].point;maxSlip=Math.max(maxSlip,Math.hypot(a.x-b.x,a.y-b.y));samples++;}previous=now;}
 }assert(maxSlip<.01,`visual ankle slip ${maxSlip}`);return {maxSlip,samples};
});
check('Per-view two-bone leg lengths stay constant, knees use forward poles, loops are continuous',()=>{
 let samples=0,maxBoneError=0,maxLoopError=0,maxJointDelta=0,walkUnsupported=0,runFlight=0;
 const distance=(a,b)=>Math.hypot(a.l-b.l,a.f-b.f,a.z-b.z);
 for(const direction of H.directions)for(const gait of ['walk','run']){
  let previous=null,first=null;
  for(let n=0;n<=240;n++){
   const p=H.pose(0,0,185,2,{direction,gait,walk:true,phase:n/240}),r=p.hero7;
   assert(r.v8,'new rest rig active');
   for(const leg of r.legs){
    maxBoneError=Math.max(maxBoneError,Math.abs(distance(leg.origin,leg.solved.knee)-leg.upper),Math.abs(distance(leg.solved.knee,leg.solved.ankle)-leg.lower));
    assert(leg.solved.pole.f>=-1e-6,'knee pole flipped backward');
   }
   const support=r.legs.filter(l=>l.planted).length;if(gait==='walk'&&support===0)walkUnsupported++;if(gait==='run'&&support===0)runFlight++;
   if(previous)for(const name of Object.keys(r.joints))maxJointDelta=Math.max(maxJointDelta,Math.hypot(r.joints[name].x-previous[name].x,r.joints[name].y-previous[name].y));
   if(n===0)first=r.joints;if(n===240)for(const name of Object.keys(r.joints))maxLoopError=Math.max(maxLoopError,Math.hypot(r.joints[name].x-first[name].x,r.joints[name].y-first[name].y));
   previous=r.joints;samples++;
  }
 }
 assert(maxBoneError<1e-6);assert(maxLoopError<1e-6);assert(maxJointDelta<2);assert.equal(walkUnsupported,0);assert(runFlight>0);
 return {samples,maxBoneError,maxLoopError,maxJointDelta,walkUnsupported,runFlight};
});
check('Start/stop weights preserve the rendered two-bone chain, without a second knee blend',()=>{
 let samples=0,maxBoneError=0,maxProjectionError=0;
 for(const direction of H.directions)for(const gait of ['walk','run'])for(const phase of [0,.25,.5,.75])for(let n=0;n<=48;n++){
  const p=H.pose(0,0,185,n*.24/48,{direction,gait,walk:true,phase}),r=p.hero7,theta=['S','SE','E','NE','N'].indexOf(p.gait3d.view)*Math.PI/4;
  const project=q=>({x:q.l*Math.cos(theta)+q.f*Math.sin(theta),y:(-q.l*Math.sin(theta)+q.f*Math.cos(theta))*.5-q.z});
  for(const leg of r.legs){const d=(a,b)=>Math.hypot(a.l-b.l,a.f-b.f,a.z-b.z),k=project(leg.solved.knee),h=r.xy(r.M.joints[leg.side+'_hip']),rendered=r.joints[leg.side+'_knee'];maxBoneError=Math.max(maxBoneError,Math.abs(d(leg.origin,leg.solved.knee)-leg.upper),Math.abs(d(leg.solved.knee,leg.solved.ankle)-leg.lower));maxProjectionError=Math.max(maxProjectionError,Math.hypot(rendered.x-h.x-k.x,rendered.y-h.y-k.y));}samples++;
 }
 assert(maxBoneError<1e-6);assert(maxProjectionError<1e-6);return{samples,maxBoneError,maxProjectionError};
});
check('Actual shoe-sole landmarks remain fixed during planted contact, not only ankle origins',()=>{
 let samples=0,maxSoleSlip=0;
 for(const direction of H.directions)for(const gait of ['walk','run']){
  const a=H.directions.indexOf(direction)*Math.PI/4,m=W.Locomotion.create({height:185});m.move([{x:0,y:0},{x:Math.sin(a)*700,y:Math.cos(a)*350}],gait);let previous;
  for(let n=0;n<450;n++){
   const s=m.advance(1/120),p=H.pose(s.x,s.y,185,n/120,W.Locomotion.poseOptions(s));
   const now=p.hero7.legs.map((l,i)=>({point:{x:p.x+l.sole.x*p.gait3d.flip*p.scale,y:p.y+l.sole.y*p.scale},planted:l.planted,cycle:Math.floor(p.gait3d.phase+i*.5)}));
   if(n>40&&s.walking&&previous)for(let i=0;i<2;i++)if(now[i].planted&&previous[i].planted&&now[i].cycle===previous[i].cycle){maxSoleSlip=Math.max(maxSoleSlip,Math.hypot(now[i].point.x-previous[i].point.x,now[i].point.y-previous[i].point.y));samples++;}
   previous=now;
  }
 }
 assert(maxSoleSlip<.01);return {samples,maxSoleSlip};
});
const out={version:H.version,checks,passed:checks.length,limitations:'Geometry, timing and regression checks are separate from visual review; screenshots and normal/slow playback accompany these checks.'};fs.writeFileSync(path.join(root,'work/hero-v8/runtime-checks.json'),JSON.stringify(out,null,2));console.log(JSON.stringify(out,null,2));

