import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

// V12 acceptance compares the arm revision with the saved V11 baseline.
// Pose geometry is measured directly. Shoe geometry is recovered from the
// matrices, image crops and clip paths sent to the real Canvas draw calls.
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outDir=path.join(root,'work/hero-v12');
const {createCanvas,Image}=createRequire(import.meta.url)('@napi-rs/canvas');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
const inputFiles=['source/rig.js','source/hero-v12-renderer.js','assets/hero-v12/registered-arms.png','source/locomotion.js','source/npc-rig.js','source/motion.js','assets/manifest.js','assets/hero-v9/shoes.json','assets/hero-v9/shoes-rgba.png','assets/hero-v10/far-arms.json','assets/hero-v10/far-arms-rgba.png'];
const inputHashes=Object.fromEntries(inputFiles.map(p=>[p,hash(p)]));
function context(baseline=false){
 const box={window:{},console};vm.createContext(box);
 for(const f of [baseline?'work/hero-v12/baseline/assets/manifest.js':'assets/manifest.js','source/rig-v32-reference.js',baseline?'work/hero-v12/baseline/source/rig.js':'source/rig.js','source/npc-rig.js','source/motion.js','source/locomotion.js']){
  if(f.endsWith('/rig.js'))box.window.PreviousRig=box.window.HeroRig;
  vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),box,{filename:f});
 }
 return box.window;
}
const W=context(),B=context(true),H=W.HeroRig,A={};
for(const [key,m] of Object.entries(W.ASSET_MANIFEST).filter(([k])=>/^(rig_|dir_|npc_)/.test(k))){const im=new Image();im.src=fs.readFileSync(path.join(root,m.src));await im.decode();A[key]=im;}
const checks=[];
async function check(name,fn){try{const detail=await fn();checks.push({name,pass:true,detail});console.log('PASS '+name);}catch(error){checks.push({name,pass:false,error:error.message,detail:error.detail});console.log('FAIL '+name+': '+error.message);}}
function demand(condition,message,detail){if(!condition){const e=new Error(message);e.detail=detail;throw e;}}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const d3=(a,b)=>Math.hypot(a.l-b.l,a.f-b.f,a.z-b.z);
const world=(p,q)=>({x:p.x+q.x*p.gait3d.flip*p.scale,y:p.y+q.y*p.scale});
const renderCanvas=createCanvas(460,440),renderCtx=renderCanvas.getContext('2d');
function render(rig,o,t=2,height=185){renderCtx.resetTransform();renderCtx.clearRect(0,0,460,440);const p=rig.pose(230,400,height,t,o);rig.draw(renderCtx,A,p);return {p,data:renderCtx.getImageData(0,0,460,440).data};}
function samePixels(a,b){let differentPixels=0,maxChannelDifference=0;for(let i=0;i<a.length;i+=4){let different=false;for(let k=0;k<4;k++){const d=Math.abs(a[i+k]-b[i+k]);if(d)different=true;maxChannelDifference=Math.max(maxChannelDifference,d);}if(different)differentPixels++;}return {differentPixels,maxChannelDifference};}

// The trace deliberately draws only the shoe assets plus the zero-dispatch
// prerequisite; normal layering is verified in a separate full-asset check.
const entries=Object.entries(W.HERO9_SHOES.views).flatMap(([view,v])=>Object.entries(v.attachments).map(([state,meta])=>({view,state,meta})));
const cropEqual=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const traceCtx=createCanvas(600,500).getContext('2d');
function drawnShoes(p,rig=H){
 const records=[],groups=[],clipStack=[];let pathPoints=[],clips=[],depth=0,activeGroup=null;
 traceCtx.resetTransform();traceCtx.clearRect(0,0,600,500);
 const transformedPoint=(c,x,y)=>{const m=c.getTransform();return{x:m.a*x+m.c*y+m.e,y:m.b*x+m.d*y+m.f};};
 const inside=(point,polygon)=>{let sign=0;for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length],z=(b.x-a.x)*(point.y-a.y)-(b.y-a.y)*(point.x-a.x);if(Math.abs(z)<1e-5)continue;if(sign&&Math.sign(z)!==sign)return false;sign=Math.sign(z);}return true;};
 const proxy=new Proxy(traceCtx,{get(target,prop){
  if(prop==='save')return ()=>{clipStack.push(clips);depth++;target.save();};
  if(prop==='restore')return ()=>{target.restore();clips=clipStack.pop()||[];depth--;if(activeGroup&&depth<activeGroup.rootDepth)activeGroup=null;};
  if(prop==='beginPath')return ()=>{pathPoints=[];target.beginPath();};
  if(prop==='moveTo'||prop==='lineTo')return (x,y)=>{pathPoints.push(transformedPoint(target,x,y));target[prop](x,y);};
  if(prop==='rect')return (x,y,w,h)=>{pathPoints.push(...[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([xx,yy])=>transformedPoint(target,xx,yy)));target.rect(x,y,w,h);};
  if(prop==='clip')return (...args)=>{clips=[...clips,pathPoints.slice()];target.clip(...args);};
  if(prop==='drawImage')return function(im,...args){if(im===A.rig_hero9_shoes){const matrix=target.getTransform(),crop=args.slice(0,4),found=entries.find(a=>cropEqual(a.meta.crop,crop));assert(found,'The actual shoe draw must use a documented crop');const [sx,sy,sw,sh,dx,dy,dw,dh]=args;
    const map=point=>{const x=dx+(point[0]-sx)*dw/sw,y=dy+(point[1]-sy)*dh/sh;return {x:matrix.a*x+matrix.c*y+matrix.e,y:matrix.b*x+matrix.d*y+matrix.f};};
    if(!activeGroup){activeGroup={rootDepth:clips.length?depth-1:depth,records:[]};groups.push(activeGroup);}
    const record={...found,alpha:target.globalAlpha,crop,map,clips:clips.map(p=>p.slice()),drawIndex:records.length,matrix:{a:matrix.a,b:matrix.b,c:matrix.c,d:matrix.d,e:matrix.e,f:matrix.f}};records.push(record);activeGroup.records.push(record);
   }return target.drawImage(im,...args);};const v=Reflect.get(target,prop,target);return typeof v==='function'?v.bind(target):v;},set(target,prop,v){return Reflect.set(target,prop,v,target);}});
 rig.draw(proxy,{rig_hero9_shoes:A.rig_hero9_shoes,['rig_hero7_'+p.gait3d.view+'_zero']:A['rig_hero7_'+p.gait3d.view+'_zero']},p);
 const shapes=groups.map(group=>{const first=group.records[0],points={},pointDraws={};
  if(group.records.some(r=>r.clips.length)){
   // Recover source-strip boundaries from observed affine intersections.
   const rows=[];for(const record of group.records){const x=first.meta.pivot[0],q0=record.map([x,0]),q1=record.map([x,1]),slope=q1.y-q0.y,intercept=q0.y,last=rows.at(-1);if(last&&Math.abs(last.slope-slope)<1e-8&&Math.abs(last.intercept-intercept)<1e-5)last.records.push(record);else rows.push({slope,intercept,records:[record]});}
   const boundaries=[first.crop[1]];for(let n=1;n<rows.length;n++){const a=rows[n-1],b=rows[n],den=a.slope-b.slope;demand(Math.abs(den)>1e-10,'Parallel adjacent observed shoe strips have no recoverable boundary',{view:first.view,state:first.state});boundaries.push((b.intercept-a.intercept)/den);}boundaries.push(first.crop[1]+first.crop[3]);
   for(let n=0;n<rows.length;n++)for(const record of rows[n].records)record.sourceYRange=[boundaries[n],boundaries[n+1]];
  }
  for(const key of ['ankle','heel','toe']){const source=first.meta[key==='ankle'?'pivot':key];const candidates=group.records.map(record=>({record,point:record.map(source)})).filter(({record,point})=>(!record.sourceYRange||(source[1]>=record.sourceYRange[0]-.1&&source[1]<=record.sourceYRange[1]+.1))&&record.clips.every(poly=>inside(point,poly)));assert(candidates.length,`${first.view}/${first.state}/${key} must lie inside an actual source strip and clip triangle`);points[key]=candidates[0].point;pointDraws[key]=candidates.map(c=>c.record.drawIndex);for(const candidate of candidates)demand(dist(candidate.point,points[key])<.01,'Overlapping source strips disagree on actual landmark position',{view:first.view,state:first.state,key,points:candidates.map(c=>c.point)});}return {...first,...points,pointDraws,drawIndices:group.records.map(r=>r.drawIndex),drawCount:group.records.length};});
 const used=new Set();return p.hero7.legs.map(l=>{const ankle=world(p,p.hero7.joints[l.side+'_ankle']);let best=-1,bestD=Infinity;shapes.forEach((r,i)=>{const d=dist(r.ankle,ankle);if(!used.has(i)&&d<bestD){best=i;bestD=d;}});assert(best>=0,'Every moving leg must actually draw its shoe');used.add(best);return {...shapes[best],leg:l,ankleError:bestD,contact:shapes[best][l.activeContact.kind]};});
}

await check('Idle and nonlocomotion actions retain V11 source pixels',()=>{
 let frames=0,worst={differentPixels:0};
 for(const direction of H.directions)for(const mode of ['idle','wave','reach','read','carry'])for(const t of (mode==='idle'?[0,2]:[.3,1.1,2.2])){
  const a=render(H,{direction,mode},t).data,b=render(B.HeroRig,{direction,mode},t).data,difference=samePixels(a,b);if(difference.differentPixels>worst.differentPixels)worst={direction,mode,t,...difference};frames++;
 }
 demand(worst.differentPixels===0,'Preserved standing/action art changed',worst);return {frames,pixelDifference:0};
});
await check('Fixed anatomical legs, loop continuity and grounded support across eight views',()=>{
 let samples=0,maxBoneError=0,maxLoopError=0,maxJointDelta=0,walkUnsupported=0,runFlight=0,clamped=0,worst;
 for(const direction of H.directions)for(const gait of ['walk','run']){let previous,first;for(let n=0;n<=240;n++){
  const p=H.pose(0,0,185,2,{direction,gait,walk:true,phase:n/240}),r=p.hero7;assert(H.version.startsWith('12.0'),'V12 attachment renderer is active');
  for(const leg of r.legs){assert.equal(leg.upper,17);assert.equal(leg.lower,16);maxBoneError=Math.max(maxBoneError,Math.abs(d3(leg.origin,leg.solved.knee)-17),Math.abs(d3(leg.solved.knee,leg.solved.ankle)-16));assert(leg.solved.pole.f>=-1e-6,'Knee pole flipped backward');if(leg.solved.clamped)clamped++;}
  const support=r.legs.filter(l=>l.planted).length;if(gait==='walk'&&support===0)walkUnsupported++;if(gait==='run'&&support===0)runFlight++;
  if(previous)for(const name of Object.keys(r.joints)){const delta=dist(r.joints[name],previous[name]);if(delta>maxJointDelta){maxJointDelta=delta;worst={direction,gait,n,name,delta};}}
  if(n===0)first=r.joints;if(n===240)for(const name of Object.keys(r.joints))maxLoopError=Math.max(maxLoopError,dist(r.joints[name],first[name]));previous=r.joints;samples++;
 }}
 const detail={samples,maxBoneError,maxLoopError,maxJointDelta,walkUnsupported,runFlight,clamped,worst};demand(maxBoneError<1e-6&&maxLoopError<1e-6&&maxJointDelta<2&&walkUnsupported===0&&runFlight>0&&clamped===0,'Anatomy/support/continuity tolerance exceeded',detail);return detail;
});
await check('Arm-only revision preserves V11 legs gait and actual shoe draws',()=>{
 let poses=0,shoeChains=0,maxJointDifference=0,maxAnatomicalDifference=0,maxShoeLandmarkDifference=0,maxBodyDifference=0;let worst;
 for(const direction of H.directions)for(const gait of ['walk','run'])for(let n=0;n<120;n++){
  const options={direction,gait,walk:true,phase:n/120},p=H.pose(230,400,185,2,options),q=B.HeroRig.pose(230,400,185,2,options);
  for(const name of ['phase','stride','period','stance','heading'])assert.equal(p.gait3d[name],q.gait3d[name],`The ${name} gait contract must remain unchanged`);
  assert.deepEqual(JSON.parse(JSON.stringify(H.gaits)),JSON.parse(JSON.stringify(B.HeroRig.gaits)),'Arm changes must retain the V11 distance clock');
  for(const side of ['near','far'])for(const key of ['hip','knee','ankle']){const name=side+'_'+key,d=dist(p.hero7.joints[name],q.hero7.joints[name]);if(d>maxJointDifference){maxJointDifference=d;worst={direction,gait,phase:n/120,name,d};}}
  maxBodyDifference=Math.max(maxBodyDifference,dist(p.hero7.bodyShift,q.hero7.bodyShift),Math.abs(p.hero7.bodyAngle-q.hero7.bodyAngle));
  for(const leg of p.hero7.legs){const previous=q.hero7.legs.find(l=>l.physicalIndex===leg.physicalIndex);assert(previous);assert.equal(leg.planted,previous.planted);assert.equal(leg.upper,previous.upper);assert.equal(leg.lower,previous.lower);for(const [a,b]of [[leg.origin,previous.origin],[leg.goal,previous.goal],[leg.solved.knee,previous.solved.knee],[leg.solved.ankle,previous.solved.ankle]])maxAnatomicalDifference=Math.max(maxAnatomicalDifference,d3(a,b));}
  const current=drawnShoes(p),previous=drawnShoes(q,B.HeroRig);
  for(const actual of current){const before=previous.find(d=>d.leg.physicalIndex===actual.leg.physicalIndex);assert(before);assert.equal(actual.state,before.state,'The source shoe surface must remain unchanged');assert.deepEqual(actual.crop,before.crop,'The actual drawn shoe crop must remain unchanged');for(const key of ['ankle','heel','toe','contact'])maxShoeLandmarkDifference=Math.max(maxShoeLandmarkDifference,dist(actual[key],before[key]));shoeChains++;}poses++;
 }
 const detail={poses,shoeChains,maxJointDifference,maxAnatomicalDifference,maxShoeLandmarkDifference,maxBodyDifference,worst};
 demand(poses===1920&&shoeChains===3840&&maxJointDifference<1e-9&&maxAnatomicalDifference<1e-9&&maxShoeLandmarkDifference<.01&&maxBodyDifference<1e-9,'An arm-only change altered a V11 leg body or drawn shoe trajectory',detail);return detail;
});
await check('Full-figure reflection uses matching joints and shoe states',()=>{
 let samples=0,maxCanonicalJointError=0,maxShoeError=0;let worst;
 for(const [a,b] of [['E','W'],['SE','SW'],['NE','NW']])for(const gait of ['walk','run'])for(let n=0;n<120;n++){
  const p=H.pose(230,400,185,2,{direction:a,gait,walk:true,phase:n/120}),q=H.pose(230,400,185,2,{direction:b,gait,walk:true,phase:n/120});
  for(const name of Object.keys(p.hero7.joints)){const d=dist(p.hero7.joints[name],q.hero7.joints[name]);if(d>maxCanonicalJointError){maxCanonicalJointError=d;worst={a,b,gait,n,name,d};}}
  const px=drawnShoes(p),qx=drawnShoes(q);for(let i=0;i<2;i++){assert.equal(px[i].state,qx[i].state);for(const name of ['ankle','heel','toe'])maxShoeError=Math.max(maxShoeError,dist(px[i][name],{x:460-qx[i][name].x,y:qx[i][name].y}));}samples++;
 }
 const detail={samples,maxCanonicalJointError,maxShoeError,worst};demand(maxCanonicalJointError<1e-6&&maxShoeError<.01,'Mirrored figure diverges from its canonical view',detail);return detail;
});
await check('Rendered cycles stay finite and inside the canvas at 185 and 75 px',()=>{
 let frames=0,maxExtent={left:460,top:440,right:0,bottom:0};
 for(const height of [185,75])for(const direction of H.directions)for(const gait of ['walk','run'])for(let n=0;n<24;n++){
  const {p,data}=render(H,{direction,gait,walk:true,phase:n/24},2,height);
  for(const [name,q]of Object.entries(p.hero7.joints))demand(Number.isFinite(q.x)&&Number.isFinite(q.y)&&Math.abs(q.x)<100&&q.y>-220&&q.y<35,'A rendered joint is nonfinite or outside its expected local bounds',{height,direction,gait,phase:n/24,name,q});
  let pixels=0;for(let y=0;y<440;y++)for(let x=0;x<460;x++){if(data[(y*460+x)*4+3]>8){pixels++;maxExtent.left=Math.min(maxExtent.left,x);maxExtent.top=Math.min(maxExtent.top,y);maxExtent.right=Math.max(maxExtent.right,x);maxExtent.bottom=Math.max(maxExtent.bottom,y);demand(x>0&&x<459&&y>0&&y<439,'Rendered pixels touch the canvas edge',{height,direction,gait,phase:n/24,x,y});}}
  demand(pixels>height*height*.09,'A rendered frame is unexpectedly empty',{height,direction,gait,n,pixels});frames++;
 }
 return {frames,heights:[185,75],pixelBounds:maxExtent};
});
await check('Actual shoe draw transforms match ankle heel toe and active contact',()=>{
 let samples=0,maxAnkleError=0,maxHeelError=0,maxToeError=0,maxContactError=0,worst;
 for(const direction of H.directions)for(const gait of ['walk','run'])for(let n=0;n<120;n++){
  const p=H.pose(230,400,185,2,{direction,gait,walk:true,phase:n/120});for(const d of drawnShoes(p)){
   const leg=d.leg,q=p.hero7.joints[leg.side+'_ankle'],heel=world(p,{x:q.x+leg.shoe.heel.x,y:q.y+leg.shoe.heel.y}),toe=world(p,{x:q.x+leg.shoe.toe.x,y:q.y+leg.shoe.toe.y}),contact=world(p,leg.activeContact),ce=dist(d.contact,contact);
   maxAnkleError=Math.max(maxAnkleError,d.ankleError);maxHeelError=Math.max(maxHeelError,dist(d.heel,heel));maxToeError=Math.max(maxToeError,dist(d.toe,toe));if(ce>maxContactError){maxContactError=ce;worst={direction,gait,n,side:leg.side,state:d.state,drawn:d.contact,claimed:contact};}samples++;
  }
 }
 const detail={samples,maxAnkleError,maxHeelError,maxToeError,maxContactError,worst};demand(Math.max(maxAnkleError,maxHeelError,maxToeError,maxContactError)<.01,'Real drawImage landmarks differ from claimed pose geometry',detail);return detail;
});
await check('Drawn active heel or toe remains planted on straight routes',()=>{
 let samples=0,maxSlip=0,maxClaimedSlip=0,worst;const rows=[];
 for(const direction of H.directions)for(const gait of ['walk','run']){
  const a=H.directions.indexOf(direction)*Math.PI/4,m=W.Locomotion.create({height:185});m.move([{x:0,y:0},{x:Math.sin(a)*700,y:Math.cos(a)*350}],gait);let previous,viewMax=0,viewSamples=0;
  for(let n=0;n<450;n++){const s=m.advance(1/120),p=H.pose(s.x,s.y,185,n/120,W.Locomotion.poseOptions(s));if(p.hero7.weight<.99999){previous=undefined;continue;}const now=drawnShoes(p).map(d=>({point:d.contact,claimed:world(p,d.leg.activeContact),planted:d.leg.planted,kind:d.leg.activeContact.kind,phase:d.leg.phase}));
   if(n>40&&s.walking&&previous)for(let i=0;i<2;i++)if(now[i].planted&&previous[i].planted&&now[i].phase>=previous[i].phase&&now[i].kind===previous[i].kind){const slip=dist(now[i].point,previous[i].point);maxClaimedSlip=Math.max(maxClaimedSlip,dist(now[i].claimed,previous[i].claimed));viewMax=Math.max(viewMax,slip);viewSamples++;if(slip>maxSlip){maxSlip=slip;worst={direction,gait,n,side:p.hero7.legs[i].side,kind:now[i].kind,phase:now[i].phase,slip};}samples++;}previous=now;
  }rows.push({direction,gait,maxSlip:viewMax,samples:viewSamples});
 }
 const detail={samples,maxSlip,maxClaimedSlip,worst,rows};demand(samples>1000&&maxSlip<.01,'A drawn planted heel/toe slides during the support segment',detail);return detail;
});
await check('Route starts stops halts and 90 or 180 degree redirects remain continuous',()=>{
 let samples=0,maxDelta=0,maxImmediateDelta=0,maxRedirectDelta=0,nonfinite=0;let worst,immediateWorst;const rows=[];
 const dt=1/240;
 function measure(p,previous,context,immediate=false){
  // Artwork near/far ownership swaps when the complete figure is mirrored.
  // Track the same physical left/right ankle through an actual turn.
  const now=[];for(const leg of p.hero7.legs)now[leg.physicalIndex]=world(p,p.hero7.joints[leg.side+'_ankle']);
  for(const q of now)if(!Number.isFinite(q.x)||!Number.isFinite(q.y))nonfinite++;
  if(previous)for(let i=0;i<2;i++){const d=dist(now[i],previous[i]);if(immediate&&d>maxImmediateDelta){maxImmediateDelta=d;immediateWorst={...context,i,d};}if(!immediate&&d>maxDelta){maxDelta=d;worst={...context,i,d,weight:p.hero7.weight};}if(context.redirected)maxRedirectDelta=Math.max(maxRedirectDelta,d);}
  samples++;return now;
 }
 for(const direction of H.directions)for(const gait of ['walk','run'])for(const scenario of ['natural','halt','turn90','turn180']){
  const a=H.directions.indexOf(direction)*Math.PI/4,m=W.Locomotion.create({height:185}),length=scenario==='natural'?32:180;m.move([{x:0,y:0},{x:Math.sin(a)*length,y:Math.cos(a)*length*.5}],gait);let previous,redirected=false,viewMax=0,viewImmediate=0;
  for(let n=0;n<1800;n++){
   let s=m.advance(dt),p=H.pose(s.x,s.y,185,n*dt,W.Locomotion.poseOptions(s));
   const context={direction,gait,scenario,n,redirected};const before=previous;previous=measure(p,previous,context);if(before)for(let i=0;i<2;i++)viewMax=Math.max(viewMax,dist(previous[i],before[i]));
   if(n===100&&scenario!=='natural'){
    if(scenario==='halt')s=m.halt();else{const angle=a+(scenario==='turn90'?Math.PI/2:Math.PI);s=m.move([{x:s.x,y:s.y},{x:s.x+Math.sin(angle)*64,y:s.y+Math.cos(angle)*32}],gait);redirected=true;}
    p=H.pose(s.x,s.y,185,n*dt,W.Locomotion.poseOptions(s));const before=previous;previous=measure(p,previous,{...context,redirected},true);for(let i=0;i<2;i++)viewImmediate=Math.max(viewImmediate,dist(previous[i],before[i]));
   }
   if(!s.walking&&!s.route)break;
  }
  rows.push({direction,gait,scenario,maxDelta:viewMax,maxImmediateDelta:viewImmediate});
 }
 const detail={samples,maxDelta,maxImmediateDelta,maxRedirectDelta,nonfinite,worst,immediateWorst,rows};demand(nonfinite===0&&maxDelta<2&&maxImmediateDelta<.01,'A route state transition jumps an actual ankle or produces invalid geometry',detail);return detail;
});
await check('Complete far-arm images are drawn behind torso pelvis and near leg',()=>{
 const art=A.rig_hero10_far_arms,ac=createCanvas(art.width,art.height).getContext('2d');ac.drawImage(art,0,0);let layerChecks=0;
 for(const view of ['SE','E','NE'])for(const gait of ['walk','run']){
  const a=W.HERO10_FAR_ARMS.views[view][gait];for(const q of [a.pivot,a.elbow,a.end])assert(ac.getImageData(q[0],q[1],1,1).data[3]>220,'Complete shoulder elbow and wrist art must remain present');
  for(const phase of [0,.125,.25,.375,.5,.625,.75,.875]){
   const p=H.pose(230,400,185,2,{direction:view,gait,walk:true,phase}),calls=[];renderCtx.resetTransform();renderCtx.clearRect(0,0,460,440);
   const proxy=new Proxy(renderCtx,{get(target,prop){if(prop==='drawImage')return (im,...args)=>{calls.push(im?.hero11Source||im);return target.drawImage(im,...args);};const v=Reflect.get(target,prop,target);return typeof v==='function'?v.bind(target):v;},set(target,prop,v){return Reflect.set(target,prop,v,target);}});
   H.draw(proxy,A,p);const last=calls.lastIndexOf(art);assert(last>=0,'Complete far arm was not drawn');for(const name of ['torso_clean','pelvis_cap','near_leg']){const idx=calls.indexOf(A['rig_hero7_'+view+'_'+name]);if(idx>=0){assert(idx>last,`Far arm must be behind ${name}`);layerChecks++;}}
  }
 }
 return {completeDrawings:6,layerChecks};
});
await check('Four registered frontal arms use their own art and actual depth layers',()=>{
 const art=A.rig_hero12_arms;assert(art,'The registered arm source image must be loaded');
 const pixels=createCanvas(art.width,art.height).getContext('2d');pixels.drawImage(art,0,0);
 const registrations=[],signatures=new Set(),cropIds=new Set();
 for(const view of ['S','N'])for(const anatomicalSide of ['R','L']){
  const a=W.HERO12_ARMS?.views?.[view]?.[anatomicalSide];assert(a,'Every front/back anatomical arm needs its own registration');
  assert.equal(a.key,'rig_hero12_arms');assert.equal(a.authoredDirection,view);assert.equal(a.anatomicalSide,anatomicalSide);assert.equal(a.mirror,1,'Registered front/back art must not be mirrored locally');
  const [x,y,width,height]=a.crop;assert(x>=0&&y>=0&&x+width<=art.width&&y+height<=art.height);
  for(const key of ['pivot','elbow','end']){const q=a[key];demand(q[0]>=x&&q[0]<x+width&&q[1]>=y&&q[1]<y+height&&pixels.getImageData(q[0],q[1],1,1).data[3]>220,'A registered shoulder elbow or wrist is missing actual opaque artwork',{view,anatomicalSide,key,point:q});}
  const signature=crypto.createHash('sha256').update(pixels.getImageData(x,y,width,height).data).digest('hex');signatures.add(signature);cropIds.add(a.crop.join(','));registrations.push({view,anatomicalSide,crop:a.crop,signature});
 }
 assert.equal(cropIds.size,4,'All four arms must have independent source crops');assert.equal(signatures.size,4,'All four source crops must contain distinct painted pixels');
 const observedCrops=new Set(),alphaProbe=createCanvas(1,1).getContext('2d');let frames=0,backGroups=0,frontGroups=0,conditionalAlphaAssignments=0,minExtraDistalClips=Infinity,localMirrorDraws=0,frontRequestedAlphaError=0,frontCanvasAlphaError=0,maxAlphaQuantization=0,allArmDraws=0;
 const visibility={S:{R:0,L:0},N:{R:0,L:0}},occluded={N:{R:0,L:0}},rows=[];
 const smooth=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v);};
 for(const height of [185,75])for(const view of ['S','N'])for(const phase of [0,.125,.25,.375,.5,.625,.75,.875]){
  const p=H.pose(230,400,height,2,{direction:view,gait:'run',walk:true,phase}),calls=[],alphaAssignments=[],stack=[];let clips=[],vertices=0,scaleX=1,requestedAlpha=1;
  renderCtx.resetTransform();renderCtx.globalAlpha=1;renderCtx.clearRect(0,0,460,440);
  const proxy=new Proxy(renderCtx,{get(target,prop){
   if(prop==='save')return ()=>{stack.push({clips,scaleX,requestedAlpha});target.save();};
   if(prop==='restore')return ()=>{target.restore();const s=stack.pop();clips=s.clips;scaleX=s.scaleX;requestedAlpha=s.requestedAlpha;};
   if(prop==='scale')return (x,y)=>{scaleX*=x;target.scale(x,y);};
   if(prop==='beginPath')return ()=>{vertices=0;target.beginPath();};
   if(prop==='moveTo'||prop==='lineTo')return (x,y)=>{vertices++;target[prop](x,y);};
   if(prop==='rect')return (...args)=>{vertices+=4;target.rect(...args);};
   if(prop==='clip')return (...args)=>{clips=[...clips,vertices];target.clip(...args);};
   if(prop==='drawImage')return (im,...args)=>{const source=im?.hero11Source||im;calls.push({source,crop:source===art?(im.hero11Crop||args.slice(0,4)):null,alpha:target.globalAlpha,requestedAlpha,clipVertices:clips.slice(),scaleX});return target.drawImage(im,...args);};
   const value=Reflect.get(target,prop,target);return typeof value==='function'?value.bind(target):value;
  },set(target,prop,value){if(prop==='globalAlpha'){requestedAlpha=value;alphaAssignments.push({beforeDraw:calls.length,value});}return Reflect.set(target,prop,value,target);}});
  H.draw(proxy,A,p);
  const torso=A['rig_hero7_'+view+'_torso_clean']||A['rig_hero7_'+view+'_torso'],torsoIndex=calls.findIndex(c=>c.source===torso);
  const headIndex=calls.findIndex(c=>c.source===A['rig_hero7_'+view+'_head']);assert(torsoIndex>=0&&headIndex>torsoIndex,'Actual torso and head layers must surround distal arm compositing');
  const frameRow={height,view,phase,arms:[]};
  for(const [side,anatomicalSide]of [['near','R'],['far','L']]){
   const a=W.HERO12_ARMS.views[view][anatomicalSide],selected=p.hero7.runArms[side];assert.equal(selected.key,a.key);assert.equal(selected.mir,1);assert(cropEqual(selected.crop,a.crop),'Pose registration must resolve the requested anatomical arm');
   const armCalls=calls.map((c,index)=>({...c,index})).filter(c=>c.source===art&&cropEqual(c.crop,a.crop));assert(armCalls.length,'Each anatomical crop must actually reach Canvas.drawImage');
   observedCrops.add(a.crop.join(','));allArmDraws+=armCalls.length;localMirrorDraws+=armCalls.filter(c=>c.scaleX<0).length;
   const back=armCalls.filter(c=>c.index<torsoIndex),front=armCalls.filter(c=>c.index>torsoIndex);assert(back.length,'Complete arms must be drawn behind the torso before distal compositing');backGroups++;
   const outline=W.HERO12_OUTLINES['rig_hero12_arms|'+a.crop.join(',')];assert(outline?.length>3,'Each registered arm requires a source alpha contour');
   for(const c of back){demand(c.alpha>.99999&&c.clipVertices.length>=2&&c.clipVertices[0]===outline.length,'The back layer must draw full-opacity registered art through its actual alpha contour',{height,view,phase,anatomicalSide,alpha:c.alpha,clips:c.clipVertices});}
   const physicalIndex=p.hero7.legs.find(l=>l.side===side).physicalIndex,depth=p.gait3d.arms[physicalIndex].distalDepth,expectedAlpha=view==='S'?1:smooth((depth+3.5)/6);
   if(expectedAlpha>0){assert(front.length,'A front-facing distal arm was entirely hidden behind the body');visibility[view][anatomicalSide]++;frontGroups++;
    // The native Node backend stores globalAlpha in an 8-bit channel. Verify
    // that the compositor requested its exact depth alpha, then account for
    // nested read/multiply/write operations using that quantized stored value.
    alphaProbe.globalAlpha=expectedAlpha;const expectedCanvasAlpha=alphaProbe.globalAlpha;maxAlphaQuantization=Math.max(maxAlphaQuantization,Math.abs(expectedCanvasAlpha-expectedAlpha));
    assert(alphaAssignments.some(a=>a.beforeDraw>torsoIndex&&a.beforeDraw<=front[0].index&&Math.abs(a.value-expectedAlpha)<1e-9),'The compositor must actually request the independent depth-based alpha');conditionalAlphaAssignments++;
    for(const c of front){frontRequestedAlphaError=Math.max(frontRequestedAlphaError,Math.abs(c.requestedAlpha-expectedCanvasAlpha));frontCanvasAlphaError=Math.max(frontCanvasAlphaError,Math.abs(c.alpha-expectedCanvasAlpha));assert(c.index<headIndex,'Distal sleeves and hands must stay under the head layer');const extra=c.clipVertices.length-Math.min(...back.map(b=>b.clipVertices.length));minExtraDistalClips=Math.min(minExtraDistalClips,extra);assert(extra>=1,'The front draw must use an additional distal-only clip, not repaint the whole shoulder');}}
   else{assert.equal(front.length,0,'A back-facing distal arm must not repaint the front of the backpack');if(view==='N')occluded.N[anatomicalSide]++;}
   frameRow.arms.push({anatomicalSide,backDraws:back.length,frontDraws:front.length,distalDepth:depth,expectedFrontAlpha:expectedAlpha});
  }
  if(view==='N'&&phase===0)assert.equal(frameRow.arms.filter(a=>a.frontDraws>0).length,1,'Rear running must expose one returning distal arm at phase zero');rows.push(frameRow);frames++;
 }
 const detail={registeredSourceArms:registrations,frames,observedSourceCrops:observedCrops.size,backGroups,frontGroups,conditionalAlphaAssignments,allArmDraws,minExtraDistalClips,localMirrorDraws,frontRequestedAlphaError,frontCanvasAlphaError,maxAlphaQuantization,visibility,occluded,rows};
 demand(frames===32&&observedCrops.size===4&&backGroups===64&&conditionalAlphaAssignments===frontGroups&&localMirrorDraws===0&&frontRequestedAlphaError<1e-9&&frontCanvasAlphaError<1e-9&&visibility.N.R>0&&visibility.N.L>0&&occluded.N.R>0&&occluded.N.L>0,'Registered arm provenance or depth compositing contract failed',detail);return detail;
});
await check('Cast B NPC scene and save-state sources match protected baseline hashes',()=>{
 const protectedFiles=JSON.parse(fs.readFileSync(path.join(outDir,'baseline/protected-sha256.json'),'utf8'));
 const rows=Object.entries(protectedFiles).map(([file,sha256])=>({file,expected:sha256.toLowerCase(),current:hash(file.replaceAll('\\','/'))}));
 demand(rows.every(r=>r.current===r.expected),'A protected reference NPC scene or storage source changed',rows);return {files:rows.length,unchanged:true,rows};
});
await check('Actual NPC runtimes preserve V11 poses and rendered pixels',()=>{
 // Load the same real NPC renderer/action adapter on top of each HeroRig.
 // Its unchanged source hash alone cannot detect a shared-gait regression.
 // Freeze comparison is against V11, not the obsolete V4.2 attachments suite.
 const ids=['ahe','guyan','xiaolan','xiaomai'];
 assert(W.NPCRig&&B.NPCRig&&W.NPCMotion&&B.NPCMotion,'Both real NPC runtime layers must be loaded');
 assert.equal(W.NPCRig.version,B.NPCRig.version);
 let movingPoses=0,idlePoses=0,maxBoneDifference=0,maxContactDifference=0,renderedFrames=0,differentFrames=0,maxDifferentPixels=0,observedImageDraws=0;let worstBone,worstPixels;
 const rows=[];
 function npcPose(rt,id,action,direction,phase){const p=rt.NPCMotion.pose(230,400,185,2,{npc:id,action,direction,phase});assert.equal(p.npc.cfg.id,id,'The requested NPC must own the posed outfit');return p;}
 function comparePose(id,action,direction,phase){
  const p=npcPose(W,id,action,direction,phase),q=npcPose(B,id,action,direction,phase);let localMax=0;
  assert.deepEqual(Object.keys(p.bones),Object.keys(q.bones),'Both runtimes must expose the complete NPC skeleton');
  for(const name of Object.keys(p.bones)){const d=dist(p.bones[name],q.bones[name]);localMax=Math.max(localMax,d);if(d>maxBoneDifference){maxBoneDifference=d;worstBone={id,action,direction,phase,name,d};}}
  for(let i=0;i<p.contacts.length;i++){maxContactDifference=Math.max(maxContactDifference,dist(p.contacts[i],q.contacts[i]));for(const key of ['sole','ankle'])maxContactDifference=Math.max(maxContactDifference,dist(p.contacts[i][key],q.contacts[i][key]));}
  return localMax;
 }
 for(const id of ids){
  let maxWalk=0,maxRun=0,maxIdle=0;
  for(const direction of H.directions){
   maxIdle=Math.max(maxIdle,comparePose(id,'idle',direction,0));idlePoses++;
   for(const action of ['walk','run'])for(let n=0;n<120;n++){const d=comparePose(id,action,direction,n/120);if(action==='walk')maxWalk=Math.max(maxWalk,d);else maxRun=Math.max(maxRun,d);movingPoses++;}
  }
  rows.push({id,maxIdleBoneDifference:maxIdle,maxWalkBoneDifference:maxWalk,maxRunBoneDifference:maxRun});
 }
 const assetsUsed=new Set(),keyByImage=new Map(Object.entries(A).map(([key,im])=>[im,key]));
 const proxy=new Proxy(renderCtx,{get(target,prop){if(prop==='drawImage')return (im,...args)=>{observedImageDraws++;const key=keyByImage.get(im?.hero11Source||im);if(key)assetsUsed.add(key);return target.drawImage(im,...args);};const v=Reflect.get(target,prop,target);return typeof v==='function'?v.bind(target):v;},set(target,prop,v){return Reflect.set(target,prop,v,target);}});
 function npcPixels(rt,p){renderCtx.resetTransform();renderCtx.clearRect(0,0,460,440);rt.NPCMotion.draw(proxy,A,p);return renderCtx.getImageData(0,0,460,440).data;}
 for(const id of ids)for(const direction of H.directions)for(const action of ['idle','walk','run'])for(const phase of (action==='idle'?[0]:[.125,.375,.625,.875])){
  const a=npcPixels(W,npcPose(W,id,action,direction,phase)),b=npcPixels(B,npcPose(B,id,action,direction,phase)),delta=samePixels(a,b);
  if(delta.differentPixels)differentFrames++;if(delta.differentPixels>maxDifferentPixels){maxDifferentPixels=delta.differentPixels;worstPixels={id,action,direction,phase,...delta};}renderedFrames++;
 }
 for(const key of assetsUsed)assert.equal(W.ASSET_MANIFEST[key].src,B.ASSET_MANIFEST[key]?.src,'NPC image draws must reference the same baseline artwork');
 const detail={movingPoses,idlePoses,renderedFrames,maxBoneDifference,maxContactDifference,differentFrames,maxDifferentPixels,observedImageDraws,observedAssetKeys:assetsUsed.size,baselineHeroVersion:B.HeroRig.version,npcRuntimeVersion:W.NPCRig.version,rows,worstBone,worstPixels};
 demand(movingPoses===7680&&idlePoses===32&&renderedFrames===288&&observedImageDraws>renderedFrames&&maxBoneDifference<1e-9&&maxContactDifference<1e-9&&differentFrames===0,'An unchanged NPC differs from the saved V11 runtime',detail);return detail;
});

const unchangedInputs=Object.fromEntries(inputFiles.map(p=>[p,inputHashes[p]===hash(p)]));
const output={version:H.version,createdAt:new Date().toISOString(),passed:checks.filter(c=>c.pass).length,failed:checks.filter(c=>!c.pass).length,inputHashes,unchangedInputs,checks,limitations:'Geometry and preserved source pixels are independently checked. Natural styling, silhouette and deformation quality still require normal-speed, quarter-speed and real-size visual review. Every runtime is loaded once at test start; changed input hashes require a fresh run.'};
fs.mkdirSync(outDir,{recursive:true});fs.writeFileSync(path.join(outDir,'test-runtime-checks.json'),JSON.stringify(output,null,2));
console.log(JSON.stringify(output,null,2));if(output.failed||Object.values(unchangedInputs).includes(false))process.exitCode=1;
