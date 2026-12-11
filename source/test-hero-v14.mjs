import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

// V14 acceptance compares shoulder, cuff and continuous gesture changes with the saved V13 baseline.
// Pose geometry is measured directly. Shoe geometry is recovered from the
// matrices, image crops and clip paths sent to the real Canvas draw calls.
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outDir=path.join(root,'work/hero-v14');
const {createCanvas,Image}=createRequire(import.meta.url)('@napi-rs/canvas');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
const inputFiles=['source/rig.js','source/hero-v14-renderer.js','assets/hero-v12/registered-arms.png','source/locomotion.js','source/npc-rig.js','source/motion.js','assets/manifest.js','assets/hero-v9/shoes.json','assets/hero-v9/shoes-rgba.png','assets/hero-v10/far-arms.json','assets/hero-v10/far-arms-rgba.png'];
for(const folder of ['hero-v13','hero-v14'])for(const name of fs.readdirSync(path.join(root,'assets/'+folder)))if(/\.(png|json)$/.test(name))inputFiles.push('assets/'+folder+'/'+name);
for(const name of fs.readdirSync(path.join(root,'assets/hero-v7/actions')))if(/_(?:reach|read|wave)_.*\.png$/.test(name))inputFiles.push('assets/hero-v7/actions/'+name);
const inputHashes=Object.fromEntries(inputFiles.map(p=>[p,hash(p)]));
function context(baseline=false){
 const box={window:{},console};vm.createContext(box);
 for(const f of [baseline?'work/hero-v14/baseline/assets/manifest.js':'assets/manifest.js','source/rig-v32-reference.js',baseline?'work/hero-v14/baseline/source/rig.js':'source/rig.js','source/npc-rig.js','source/motion.js','source/locomotion.js']){
  if(f.endsWith('/rig.js'))box.window.PreviousRig=box.window.HeroRig;
  vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),box,{filename:f});
 }
 return box.window;
}
const W=context(),B=context(true),H=W.HeroRig,A={};
for(const [key,m] of Object.entries(W.ASSET_MANIFEST).filter(([k])=>/^(rig_|dir_|npc_)/.test(k))){const im=new Image();im.src=fs.readFileSync(path.join(root,m.src));await im.decode();A[key]=im;}
const BA={...A};
for(const [key,m]of Object.entries(B.ASSET_MANIFEST).filter(([k])=>/^(rig_|dir_|npc_)/.test(k)))if(!BA[key]||W.ASSET_MANIFEST[key]?.src!==m.src){const im=new Image();im.src=fs.readFileSync(path.join(root,m.src));await im.decode();BA[key]=im;}
const gestureSourceKeys=new Map([...Object.entries(A),...Object.entries(BA)].map(([key,im])=>[im,key]));
const checks=[];
const focusArgument=process.argv.find(arg=>arg.startsWith('--only=')),focusPattern=focusArgument?new RegExp(focusArgument.slice(7)):null;
async function check(name,fn){if(focusPattern&&!focusPattern.test(name))return;try{const detail=await fn();checks.push({name,pass:true,detail});console.log('PASS '+name);}catch(error){checks.push({name,pass:false,error:error.message,detail:error.detail});console.log('FAIL '+name+': '+error.message);}}
function demand(condition,message,detail){if(!condition){const e=new Error(message);e.detail=detail;throw e;}}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const d3=(a,b)=>Math.hypot(a.l-b.l,a.f-b.f,a.z-b.z);
const world=(p,q)=>({x:p.x+q.x*p.gait3d.flip*p.scale,y:p.y+q.y*p.scale});
const renderCanvas=createCanvas(460,440),renderCtx=renderCanvas.getContext('2d');
function render(rig,o,t=2,height=185){renderCtx.resetTransform();renderCtx.clearRect(0,0,460,440);const p=rig.pose(230,400,height,t,o);rig.draw(renderCtx,rig===B.HeroRig?BA:A,p);return {p,data:renderCtx.getImageData(0,0,460,440).data};}
function samePixels(a,b){let differentPixels=0,maxChannelDifference=0;for(let i=0;i<a.length;i+=4){let different=false;for(let k=0;k<4;k++){const d=Math.abs(a[i+k]-b[i+k]);if(d)different=true;maxChannelDifference=Math.max(maxChannelDifference,d);}if(different)differentPixels++;}return {differentPixels,maxChannelDifference};}

// The trace deliberately draws only the shoe assets plus the zero-dispatch
// prerequisite; normal layering is verified in a separate full-asset check.
const entries=Object.entries(W.HERO9_SHOES.views).flatMap(([view,v])=>Object.entries(v.attachments).map(([state,meta])=>({view,state,meta})));
const cropEqual=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
// Recover authored attachment points through real drawImage geometry. The
// source can be an atlas or one cropped legacy image; mip canvases retain
// their original image and crop provenance. No renderer formula is reused.
const gestureTraceCtx=createCanvas(600,500).getContext('2d');
function traceGesture14(p,key,meta,points,rig=H,assets=A){
 const art=assets[key];assert(art,'Gesture source must be loaded: '+key);
 const records=[],stack=[],observedSources=new Set();let clips=[],path=[];
 gestureTraceCtx.resetTransform();gestureTraceCtx.clearRect(0,0,600,500);
 const transformed=(c,x,y)=>{const m=c.getTransform();return{x:m.a*x+m.c*y+m.e,y:m.b*x+m.d*y+m.f};};
 function inPolygon(q,poly){
  if(poly.length<3)return false;let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
   const a=poly[j],b=poly[i],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.y-a.y)*dy)/(dx*dx+dy*dy||1)));
   if(Math.hypot(q.x-a.x-t*dx,q.y-a.y-t*dy)<.0001)return true;
   if((a.y>q.y)!==(b.y>q.y)&&q.x<(b.x-a.x)*(q.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }return inside;
 }
 const proxy=new Proxy(gestureTraceCtx,{get(target,prop){
  if(prop==='save')return ()=>{stack.push(clips);target.save();};
  if(prop==='restore')return ()=>{clips=stack.pop()||[];target.restore();};
  if(prop==='beginPath')return ()=>{path=[];target.beginPath();};
  if(prop==='moveTo'||prop==='lineTo')return (x,y)=>{path.push(transformed(target,x,y));target[prop](x,y);};
  if(prop==='rect')return (x,y,w,h)=>{path.push(...[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([a,b])=>transformed(target,a,b)));target.rect(x,y,w,h);};
  if(prop==='clip')return (...args)=>{clips=[...clips,path.slice()];target.clip(...args);};
  if(prop==='drawImage')return (image,...args)=>{
   const original=image?.hero11Source||image,observedKey=gestureSourceKeys.get(original);if(observedKey&&target.globalAlpha>1e-8)observedSources.add(observedKey);if(original===art&&target.globalAlpha>1e-8){
    const mip=image!==art,sourceCrop=mip?image.hero11Crop:null;
    let sx=0,sy=0,sw=image.width,sh=image.height,dx,dy,dw=image.width,dh=image.height;
    if(args.length===8)[sx,sy,sw,sh,dx,dy,dw,dh]=args;else if(args.length===4)[dx,dy,dw,dh]=args;else [dx,dy]=args;
    const matrix=target.getTransform();
    const map=q=>{let u=q[0],v=q[1];if(mip){assert(sourceCrop,'Mip gesture draw must retain original crop provenance');u=(u-sourceCrop[0])*image.width/sourceCrop[2];v=(v-sourceCrop[1])*image.height/sourceCrop[3];}
     const x=dx+(u-sx)*dw/sw,y=dy+(v-sy)*dh/sh;return {x:matrix.a*x+matrix.c*y+matrix.e,y:matrix.b*x+matrix.d*y+matrix.f,within:u>=sx-.2&&u<=sx+sw+.2&&v>=sy-.2&&v<=sy+sh+.2};};
    const sourceRegion=mip?[sourceCrop[0]+sx/image.width*sourceCrop[2],sourceCrop[1]+sy/image.height*sourceCrop[3],sw/image.width*sourceCrop[2],sh/image.height*sourceCrop[3]]:[sx,sy,sw,sh];
    records.push({crop:sourceCrop||(args.length===8?args.slice(0,4):[0,0,art.width,art.height]),sourceRegion,map,clips:clips.map(poly=>poly.slice())});
   }return target.drawImage(image,...args);
  };
  const value=Reflect.get(target,prop,target);return typeof value==='function'?value.bind(target):value;
 },set(target,prop,value){return Reflect.set(target,prop,value,target);}});
 // Use the complete runtime asset set. Omitting a new patch could activate a
 // legacy fallback and falsely validate the old renderer instead of V14.
 rig.draw(proxy,assets,p);
 assert(records.length,'The requested gesture source must actually reach Canvas.drawImage');
 const actual={};
 for(const [name,point]of Object.entries(points)){
  const candidates=records.map(record=>{const q=record.map(point);return{q,record};}).filter(({q,record})=>q.within&&record.clips.every(poly=>inPolygon(q,poly)));
  demand(candidates.length>0,'An authored gesture landmark is absent from the actual clipped source draw',{direction:p.gait3d.view,mode:p.mode,time:p.t,name,point,source:key,draws:records.length});
  actual[name]={x:candidates[0].q.x,y:candidates[0].q.y};
  for(const {q}of candidates)demand(dist(q,actual[name])<.08,'Overlapping actual gesture triangles disagree at a source landmark',{direction:p.gait3d.view,mode:p.mode,time:p.t,name,points:candidates.map(c=>({point:c.q,clips:c.record.clips,crop:c.record.crop}))});
 }
 return {actual,draws:records.length,crops:[...new Set(records.map(r=>r.crop.join(',')))],sourceRegions:records.map(r=>r.sourceRegion),observedSources:[...observedSources]};
}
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

await check('Idle read and carry retain V13 source pixels',()=>{
 let frames=0,worst={differentPixels:0};
 for(const direction of H.directions)for(const mode of ['idle','read','carry'])for(const t of (mode==='idle'?[0,2]:[.3,1.1,2.2])){
  const a=render(H,{direction,mode},t).data,b=render(B.HeroRig,{direction,mode},t).data,difference=samePixels(a,b);if(difference.differentPixels>worst.differentPixels)worst={direction,mode,t,...difference};frames++;
 }
 demand(worst.differentPixels===0,'Preserved standing/action art changed',worst);return {frames,pixelDifference:0};
});
await check('Fixed anatomical legs, loop continuity and grounded support across eight views',()=>{
 let samples=0,maxBoneError=0,maxLoopError=0,maxJointDelta=0,walkUnsupported=0,runFlight=0,clamped=0,worst;
 for(const direction of H.directions)for(const gait of ['walk','run']){let previous,first;for(let n=0;n<=240;n++){
  const p=H.pose(0,0,185,2,{direction,gait,walk:true,phase:n/240}),r=p.hero7;assert(H.version.startsWith('14.0'),'V14 attachment renderer is active');
  for(const leg of r.legs){assert.equal(leg.upper,17);assert.equal(leg.lower,16);maxBoneError=Math.max(maxBoneError,Math.abs(d3(leg.origin,leg.solved.knee)-17),Math.abs(d3(leg.solved.knee,leg.solved.ankle)-16));assert(leg.solved.pole.f>=-1e-6,'Knee pole flipped backward');if(leg.solved.clamped)clamped++;}
  const support=r.legs.filter(l=>l.planted).length;if(gait==='walk'&&support===0)walkUnsupported++;if(gait==='run'&&support===0)runFlight++;
  if(previous)for(const name of Object.keys(r.joints)){const delta=dist(r.joints[name],previous[name]);if(delta>maxJointDelta){maxJointDelta=delta;worst={direction,gait,n,name,delta};}}
  if(n===0)first=r.joints;if(n===240)for(const name of Object.keys(r.joints))maxLoopError=Math.max(maxLoopError,dist(r.joints[name],first[name]));previous=r.joints;samples++;
 }}
 const detail={samples,maxBoneError,maxLoopError,maxJointDelta,walkUnsupported,runFlight,clamped,worst};demand(maxBoneError<1e-6&&maxLoopError<1e-6&&maxJointDelta<2&&walkUnsupported===0&&runFlight>0&&clamped===0,'Anatomy/support/continuity tolerance exceeded',detail);return detail;
});
await check('Leg and actual shoe geometry retain V13 outside the authorized E/W running correction',()=>{
 let poses=0,shoeChains=0,maxJointDifference=0,maxAnatomicalDifference=0,maxShoeLandmarkDifference=0,maxBodyDifference=0;let worst;
 const intentional={poses:0,shoeChains:0,maxJointDifference:0,maxAnatomicalDifference:0,maxShoeLandmarkDifference:0,maxBodyDifference:0,scope:'E/W run only: flatter heel/toe angle with recalibrated socket offset; independent anatomy contact and route checks still apply'};
 for(const direction of H.directions)for(const gait of ['walk','run'])for(let n=0;n<120;n++){
  const options={direction,gait,walk:true,phase:n/120},p=H.pose(230,400,185,2,options),q=B.HeroRig.pose(230,400,185,2,options);
  for(const name of ['phase','stride','period','stance','heading'])assert.equal(p.gait3d[name],q.gait3d[name],`The ${name} gait contract must remain unchanged`);
  assert.deepEqual(JSON.parse(JSON.stringify(H.gaits)),JSON.parse(JSON.stringify(B.HeroRig.gaits)),'Cloth changes must retain the V13 distance clock');
  if(gait==='run'&&['E','W'].includes(direction)){
   for(const side of ['near','far'])for(const key of ['hip','knee','ankle'])intentional.maxJointDifference=Math.max(intentional.maxJointDifference,dist(p.hero7.joints[side+'_'+key],q.hero7.joints[side+'_'+key]));
   intentional.maxBodyDifference=Math.max(intentional.maxBodyDifference,dist(p.hero7.bodyShift,q.hero7.bodyShift),Math.abs(p.hero7.bodyAngle-q.hero7.bodyAngle));
   for(const leg of p.hero7.legs){const before=q.hero7.legs.find(l=>l.physicalIndex===leg.physicalIndex);assert(before);assert.equal(leg.planted,before.planted);assert.equal(leg.upper,before.upper);assert.equal(leg.lower,before.lower);for(const[a,b]of[[leg.origin,before.origin],[leg.goal,before.goal],[leg.solved.knee,before.solved.knee],[leg.solved.ankle,before.solved.ankle]])intentional.maxAnatomicalDifference=Math.max(intentional.maxAnatomicalDifference,d3(a,b));}
   const current=drawnShoes(p),before=drawnShoes(q,B.HeroRig);for(const actual of current){const old=before.find(d=>d.leg.physicalIndex===actual.leg.physicalIndex);assert(old);for(const key of ['ankle','heel','toe','contact'])intentional.maxShoeLandmarkDifference=Math.max(intentional.maxShoeLandmarkDifference,dist(actual[key],old[key]));intentional.shoeChains++;}intentional.poses++;continue;
  }
  for(const side of ['near','far'])for(const key of ['hip','knee','ankle']){const name=side+'_'+key,d=dist(p.hero7.joints[name],q.hero7.joints[name]);if(d>maxJointDifference){maxJointDifference=d;worst={direction,gait,phase:n/120,name,d};}}
  maxBodyDifference=Math.max(maxBodyDifference,dist(p.hero7.bodyShift,q.hero7.bodyShift),Math.abs(p.hero7.bodyAngle-q.hero7.bodyAngle));
  for(const leg of p.hero7.legs){const previous=q.hero7.legs.find(l=>l.physicalIndex===leg.physicalIndex);assert(previous);assert.equal(leg.planted,previous.planted);assert.equal(leg.upper,previous.upper);assert.equal(leg.lower,previous.lower);for(const [a,b]of [[leg.origin,previous.origin],[leg.goal,previous.goal],[leg.solved.knee,previous.solved.knee],[leg.solved.ankle,previous.solved.ankle]])maxAnatomicalDifference=Math.max(maxAnatomicalDifference,d3(a,b));}
  const current=drawnShoes(p),previous=drawnShoes(q,B.HeroRig);
  for(const actual of current){const before=previous.find(d=>d.leg.physicalIndex===actual.leg.physicalIndex);assert(before);assert.equal(actual.state,before.state,'The source shoe surface must remain unchanged');assert.deepEqual(actual.crop,before.crop,'The actual drawn shoe crop must remain unchanged');for(const key of ['ankle','heel','toe','contact'])maxShoeLandmarkDifference=Math.max(maxShoeLandmarkDifference,dist(actual[key],before[key]));shoeChains++;}poses++;
 }
 const detail={frozenPoses:poses,frozenShoeChains:shoeChains,maxJointDifference,maxAnatomicalDifference,maxShoeLandmarkDifference,maxBodyDifference,intentional,worst};
 demand(poses===1680&&shoeChains===3360&&intentional.poses===240&&intentional.shoeChains===480&&maxJointDifference<1e-9&&maxAnatomicalDifference<1e-9&&maxShoeLandmarkDifference<.01&&maxBodyDifference<1e-9,'An unmodified direction or gait altered a V13 leg body or drawn shoe trajectory',detail);return detail;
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
await check('All six actions reflect the actual full figure pixels and rendered skeleton',()=>{
 // Native triangle rasterization can differ at a few reflected clip edges.
 // V13 calibration: typical 185px pairs have 0-27 >2-level edge differences
 // and <0.037 mean premultiplied error. The complete 75px baseline sweep
 // has max mean .1612, different ratio .01333 and high-error ratio .002277;
 // use a small size-specific allowance without allowing broad mismatches.
 const actions=['idle','walk','run','wave','reach','read'],rows=[],pixelViolations=[];
 let pairs=0,maxJointError=0,maxDebugChainError=0,maxBodyBoneError=0,maxMeanError=0,maxDifferentRatio=0,maxHighErrorRatio=0,worstPixels,worstSkeleton;
 const periods={idle:1,wave:2.8,reach:3.2,read:5};
 const reflected=(a,b)=>Math.hypot(a.x-(460-b.x),a.y-b.y);
 function chainError(p,q,names){
  const cost=(a,b)=>Math.max(...names.map(name=>reflected(p.world(name+'_'+a),q.world(name+'_'+b))));
  return Math.min(Math.max(cost('near','near'),cost('far','far')),Math.max(cost('near','far'),cost('far','near')));
 }
 for(const height of [185,75])for(const action of actions)for(const [right,left]of [['SE','SW'],['E','W'],['NE','NW']])for(const phase of [0,.125,.25,.375,.5,.625,.75,.875]){
  const moving=['walk','run'].includes(action),t=moving?2:phase*periods[action],options=direction=>moving?{direction,gait:action,walk:true,phase}:{direction,mode:action};
  const a=render(H,options(right),t,height),b=render(H,options(left),t,height);
  for(const name of Object.keys(a.p.hero7.joints)){
   const error=reflected(world(a.p,a.p.hero7.joints[name]),world(b.p,b.p.hero7.joints[name]));if(error>maxJointError){maxJointError=error;worstSkeleton={height,action,right,left,phase,name,error};}
  }
  maxDebugChainError=Math.max(maxDebugChainError,chainError(a.p,b.p,['arm','forearm','hand']),chainError(a.p,b.p,['thigh','shin','foot']));
  for(const name of ['pelvis','spine','neck','head','bag'])if(a.p.bones[name]&&b.p.bones[name])maxBodyBoneError=Math.max(maxBodyBoneError,reflected(a.p.world(name),b.p.world(name)));
  let painted=0,different=0,highError=0,sum=0,maxChannelError=0;
  for(let y=0;y<440;y++)for(let x=0;x<460;x++){
   const i=(y*460+x)*4,j=(y*460+459-x)*4,aa=a.data[i+3],bb=b.data[j+3];if(Math.max(aa,bb)>8)painted++;
   let local=0;for(let channel=0;channel<4;channel++){const error=channel===3?Math.abs(aa-bb):Math.abs(a.data[i+channel]*aa/255-b.data[j+channel]*bb/255);sum+=error;local=Math.max(local,error);}if(local>2)different++;if(local>32)highError++;maxChannelError=Math.max(maxChannelError,local);
  }
  const meanError=sum/(4*Math.max(1,painted)),differentRatio=different/Math.max(1,painted),highErrorRatio=highError/Math.max(1,painted),row={height,action,right,left,phase,painted,different,highError,meanError,differentRatio,highErrorRatio,maxChannelError};
  if(meanError>maxMeanError){maxMeanError=meanError;worstPixels=row;}maxDifferentRatio=Math.max(maxDifferentRatio,differentRatio);maxHighErrorRatio=Math.max(maxHighErrorRatio,highErrorRatio);
  const tolerance=height===75?{mean:.22,different:.017,high:.003}:{mean:.15,different:.012,high:.003};
  if(!(painted>height*height*.09&&meanError<tolerance.mean&&differentRatio<tolerance.different&&highErrorRatio<tolerance.high))pixelViolations.push({...row,tolerance});rows.push(row);pairs++;
 }
 const detail={pairs,maxJointError,maxDebugChainError,maxBodyBoneError,maxMeanError,maxDifferentRatio,maxHighErrorRatio,worstPixels,worstSkeleton,pixelViolations,rows};
 demand(maxJointError<1e-6&&maxDebugChainError<1e-6&&maxBodyBoneError<1e-6,'A rendered skeleton chain is not a complete reflection',detail);demand(pixelViolations.length===0,'Full-figure reflected pixels exceed the small native clip-edge allowance',detail);return detail;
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
// V13 replaces trouser and far-walking-arm source attachments. Trace the real
// Canvas calls, including cached mip provenance, rather than a selected key alone.
await check('V13 registered cloth and hand attachments reach actual Canvas draws',()=>{
 const needed=['rig_hero13_legs','rig_hero13_far_arms'];for(const key of needed)assert(A[key],'Missing new registered source '+key);
 assert(W.HERO13_ASSETS,'V13 metadata must be present');
 const registrations=[];const seen=new Set();
 function collect(value,ownerKey=null){
  if(!value||typeof value!=='object')return;
  const key=value.key||value.assetKey||ownerKey;
  if(Array.isArray(value.crop)&&needed.includes(key)){const id=key+'|'+value.crop.join(',');if(!seen.has(id)){seen.add(id);registrations.push({...value,key});}}
  for(const [field,child]of Object.entries(value))collect(child,needed.includes(field)?field:key);
 }
 collect(W.HERO13_ASSETS);
 const byKey=Object.fromEntries(needed.map(key=>[key,registrations.filter(a=>a.key===key)]));
 for(const key of needed)assert(byKey[key].length,'No crop registration for '+key);
 const imageKey=new Map(needed.map(key=>[A[key],key]));
 const sourcePixels=new Map();
 for(const a of registrations){
  const im=A[a.key],[x,y,w,h]=a.crop;assert(w>0&&h>0&&x>=0&&y>=0&&x+w<=im.width&&y+h<=im.height,'Registered crop exceeds source image');
  if(!sourcePixels.has(im)){const canvas=createCanvas(im.width,im.height),cx=canvas.getContext('2d');cx.drawImage(im,0,0);sourcePixels.set(im,cx);}
  for(const name of a.key==='rig_hero13_legs'?['pivot','knee','end']:['pivot','elbow','end']){
   const point=a[name];assert(Array.isArray(point)&&point.length===2,'Every new limb needs a documented '+name+' landmark');
   demand(point[0]>=x&&point[0]<x+w&&point[1]>=y&&point[1]<y+h&&sourcePixels.get(im).getImageData(Math.round(point[0]),Math.round(point[1]),1,1).data[3]>220,'A registered cloth landmark does not contain solid source pixels',{key:a.key,name,point,crop:a.crop});
  }
 }
 const observed=new Map();let frames=0,draws=0,localMirrorDraws=0;const rows=[];
 for(const height of [185,75])for(const direction of H.directions)for(const gait of ['walk','run'])for(const phase of [0,.125,.25,.375,.5,.625,.75,.875]){
  const p=H.pose(230,400,height,2,{direction,gait,walk:true,phase}),calls=[],stack=[];let scaleSign=1;
  renderCtx.resetTransform();renderCtx.clearRect(0,0,460,440);
  const proxy=new Proxy(renderCtx,{get(target,prop){
   if(prop==='save')return ()=>{stack.push(scaleSign);target.save();};
   if(prop==='restore')return ()=>{scaleSign=stack.pop();target.restore();};
   if(prop==='scale')return (x,y)=>{scaleSign*=Math.sign(x*y);target.scale(x,y);};
   if(prop==='drawImage')return (im,...args)=>{
    const source=im?.hero11Source||im,key=imageKey.get(source);
    if(key){const crop=im.hero11Crop||args.slice(0,4);assert(crop.length===4,'New atlas attachment must draw a source crop');const match=byKey[key].find(a=>cropEqual(a.crop,crop));assert(match,'Actual Canvas crop must match authored registration '+key+' '+crop.join(','));
     const id=key+'|'+crop.join(',');observed.set(id,(observed.get(id)||0)+1);draws++;if(key==='rig_hero13_far_arms'&&scaleSign!==p.gait3d.flip)localMirrorDraws++;calls.push({key,crop});
    }
    return target.drawImage(im,...args);
   };
   const v=Reflect.get(target,prop,target);return typeof v==='function'?v.bind(target):v;
  },set(target,prop,v){return Reflect.set(target,prop,v,target);}});
  H.draw(proxy,A,p);assert(calls.some(c=>c.key==='rig_hero13_legs'),'Moving pose must actually draw new leg material');rows.push({height,direction,gait,phase,drawCalls:calls.length});frames++;
 }
 const legRegistrations=byKey.rig_hero13_legs,armRegistrations=byKey.rig_hero13_far_arms;
 for(const a of [...legRegistrations,...armRegistrations])assert(observed.has(a.key+'|'+a.crop.join(',')),'Every registered leg/hand source must be observed in runtime draws');
 demand(localMirrorDraws===0,'New anatomical far-arm art was mirrored locally',{localMirrorDraws});
 return {frames,draws,registeredLegs:legRegistrations.length,registeredFarArms:armRegistrations.length,observedSourceCrops:observed.size,localMirrorDraws,observed:Object.fromEntries(observed),rows};
});
await check('Reading retains the actual book and hand group source registration',()=>{
 const keyByImage=new Map(Object.entries(A).map(([key,im])=>[im,key]));let samples=0,sourceDraws=0,maxTransformDifference=0;
 function groups(rig,p){
  const records=[];renderCtx.resetTransform();renderCtx.clearRect(0,0,460,440);
  const proxy=new Proxy(renderCtx,{get(target,prop){
   if(prop==='drawImage')return (im,...args)=>{const key=keyByImage.get(im?.hero11Source||im);if(/^rig_hero7_action_.*_read_.*_arms_book$/.test(key||'')){const m=target.getTransform();records.push({key,args,matrix:[m.a,m.b,m.c,m.d,m.e,m.f]});}return target.drawImage(im,...args);};
   const value=Reflect.get(target,prop,target);return typeof value==='function'?value.bind(target):value;
  },set(target,prop,value){return Reflect.set(target,prop,value,target);}});
  rig.draw(proxy,A,p);return records;
 }
 for(const height of [185,75])for(const direction of H.directions)for(const mode of ['read','carry'])for(const t of [.3,1.1,2.2,4.1]){
  const p=H.pose(230,400,height,t,{direction,mode}),q=B.HeroRig.pose(230,400,height,t,{direction,mode}),current=groups(H,p),prior=groups(B.HeroRig,q);
  assert(prior.length>0,'Baseline reading must actually draw a book and hand source group');assert.equal(current.length,prior.length,'Reading must preserve every original book and hand source group');
  for(let i=0;i<current.length;i++){assert.equal(current[i].key,prior[i].key);assert.deepEqual(current[i].args,prior[i].args,'Book/hand group must keep its original source pixels and local registration');for(let j=0;j<6;j++)maxTransformDifference=Math.max(maxTransformDifference,Math.abs(current[i].matrix[j]-prior[i].matrix[j]));sourceDraws++;}samples++;
 }
 demand(maxTransformDifference<1e-9,'Reading shoulder repair shifted the actual book or hand source transform',{maxTransformDifference});return {samples,sourceDraws,maxTransformDifference,limitation:'Source group and transform are checked; seam quality and unintended occlusion still require visual review.'};
});
await check('Wave uses five continuous source arms with true drawn shoulder wrist and fingertips',()=>{
 const wave=W.HERO14_ASSETS?.wave,art=A.rig_hero14_wave;assert(wave&&art,'V14 wave metadata and actual source image must be loaded');
 const sourcePixels=createCanvas(art.width,art.height).getContext('2d');sourcePixels.drawImage(art,0,0);
 const crops=new Set();for(const view of ['S','SE','E','NE','N']){const a=wave[view];assert(a&&a.key==='rig_hero14_wave','Each canonical wave view needs a dedicated V14 arm');for(const name of ['pivot','elbow','wrist','handTip']){assert(Array.isArray(a[name])&&a[name].length===2,'Missing wave source landmark '+view+'/'+name);const q=a[name];assert(q[0]>=a.crop[0]&&q[0]<a.crop[0]+a.crop[2]&&q[1]>=a.crop[1]&&q[1]<a.crop[1]+a.crop[3]&&sourcePixels.getImageData(q[0],q[1],1,1).data[3]>200,'Registered wave landmark must contain real source pixels: '+view+'/'+name);}crops.add(a.crop.join(','));}assert.equal(crops.size,5,'All five wave views require independent source drawings');
 let samples=0,draws=0,maxDrawError=0,maxClaimedJointError=0,maxDebugError=0,maxStep=0,maxLoopError=0,obsoleteWaveDraws=0;let worstDraw,worstStep;const rows=[];
 const sourceKeys=new Map(Object.entries(A).map(([key,im])=>[im,key]));
 for(const direction of H.directions){let previous,first;const seenCrops=new Set();let viewMaxStep=0;
  for(let n=0;n<=240;n++){
   const p=H.pose(230,400,185,n/240*2.8,{direction,mode:'wave'}),r=p.hero7,a=wave[p.gait3d.view],claim=r.wave14;assert(claim,'Wave pose must expose its independently checkable actual drawing landmarks');
   const points={shoulder:a.pivot,elbow:a.elbow,wrist:a.wrist,handTip:a.handTip},actual=traceGesture14(p,'rig_hero14_wave',a,points);draws+=actual.draws;
   // Mesh-cell sampling may use many small source rectangles. Every one must
   // remain inside this single authored pose crop for the entire cycle.
   for(const [x,y,w,h]of actual.sourceRegions)demand(x>=a.crop[0]-.001&&y>=a.crop[1]-.001&&x+w<=a.crop[0]+a.crop[2]+.001&&y+h<=a.crop[1]+a.crop[3]+.001,'A wave draw sampled another authored pose crop',{direction,n,sourceRegion:[x,y,w,h],authoredCrop:a.crop});seenCrops.add(a.crop.join(','));
   for(const name of Object.keys(points)){
    assert(claim[name]&&Number.isFinite(claim[name].x)&&Number.isFinite(claim[name].y),'Wave pose lacks finite '+name+' target');const desired=world(p,claim[name]),error=dist(actual.actual[name],desired);if(error>maxDrawError){maxDrawError=error;worstDraw={direction,n,name,error,drawn:actual.actual[name],claimed:desired};}
   }
   maxClaimedJointError=Math.max(maxClaimedJointError,dist(r.joints.near_shoulder,claim.shoulder),dist(r.joints.near_elbow,claim.elbow),dist(r.joints.near_wrist,claim.wrist));
   const debugError=Math.min(...['near','far'].map(side=>Math.max(dist(p.world('arm_'+side),actual.actual.shoulder),dist(p.world('forearm_'+side),actual.actual.elbow),dist(p.world('hand_'+side),actual.actual.wrist))));maxDebugError=Math.max(maxDebugError,debugError);
   if(previous)for(const name of Object.keys(points)){const step=dist(actual.actual[name],previous[name]);viewMaxStep=Math.max(viewMaxStep,step);if(step>maxStep){maxStep=step;worstStep={direction,n,name,step};}}
   if(n===0)first=actual.actual;if(n===240)for(const name of Object.keys(points))maxLoopError=Math.max(maxLoopError,dist(actual.actual[name],first[name]));previous=actual.actual;samples++;
  }
  assert.equal(seenCrops.size,1,'A wave cycle must animate one registered arm, without discrete source-crop replacement');assert(seenCrops.has(wave[H.pose(0,0,185,1,{direction,mode:'wave'}).gait3d.view].crop.join(',')),'The actual cycle must use its authored view crop');rows.push({direction,sourceCrops:seenCrops.size,maxStep:viewMaxStep});
  const probe=H.pose(230,400,185,1.05,{direction,mode:'wave'}),proxy=new Proxy(gestureTraceCtx,{get(target,prop){if(prop==='drawImage')return (im,...args)=>{if(/^rig_hero7_action_.*_wave_/.test(sourceKeys.get(im?.hero11Source||im)||''))obsoleteWaveDraws++;return target.drawImage(im,...args);};const value=Reflect.get(target,prop,target);return typeof value==='function'?value.bind(target):value;},set(target,prop,value){return Reflect.set(target,prop,value,target);}});gestureTraceCtx.resetTransform();H.draw(proxy,A,probe);
 }
 const detail={sourceDrawings:crops.size,samples,draws,maxDrawError,maxClaimedJointError,maxDebugError,maxStep,maxLoopError,obsoleteWaveDraws,worstDraw,worstStep,rows};
 demand(maxDrawError<.08&&maxClaimedJointError<1e-6&&maxDebugError<.08&&maxStep<2&&maxLoopError<.01&&obsoleteWaveDraws===0,'Wave source pixels skeleton or continuous-cycle tolerances failed',detail);return detail;
});
await check('Reach preserves the original hand phases and adds no new source-position jumps',()=>{
 // Reach was explicitly retained as an authored multi-pose action. Compare
 // every actual phase change with V13 rather than demanding a new gesture.
 const sourceParts=B.HERO7_ACTIONS.parts.filter(a=>a.action==='reach'&&a.attachmentType==='near'&&a.file),byKey=new Map(sourceParts.map(a=>['rig_hero7_action_'+a.id,a]));
 const sourceKeys=new Map([...Object.entries(A),...Object.entries(BA)].map(([key,im])=>[im,key])),pointsByKey=new Map();
 for(const [key,a]of byKey){
  assert(W.ASSET_MANIFEST[key]&&B.ASSET_MANIFEST[key],'Both runtimes must retain the authored reach source');
  const im=A[key],cx=createCanvas(im.width,im.height).getContext('2d');cx.drawImage(im,0,0);const end=[a.end[0]-a.crop[0],a.end[1]-a.crop[1]],points={sourceEnd:end};
  for(const [n,[dx,dy]]of [[2,0],[-2,0],[0,2],[0,-2]].entries()){const q=[end[0]+dx,end[1]+dy];if(q[0]>=0&&q[1]>=0&&q[0]<im.width&&q[1]<im.height&&cx.getImageData(q[0],q[1],1,1).data[3]>100)points['handReference'+n]=q;}
  assert(Object.keys(points).length>=2,'Reach source end must include an independently traceable hand region');
  const old=createCanvas(BA[key].width,BA[key].height).getContext('2d');old.drawImage(BA[key],0,0);for(const point of Object.values(points))assert.deepEqual([...cx.getImageData(point[0],point[1],1,1).data],[...old.getImageData(point[0],point[1],1,1).data],'Repaired reach material must retain its hand reference pixels');pointsByKey.set(key,points);
 }
 function actualSource(p,rig){
  const observed=new Set();gestureTraceCtx.resetTransform();
  const proxy=new Proxy(gestureTraceCtx,{get(target,prop){if(prop==='drawImage')return (im,...args)=>{const key=sourceKeys.get(im?.hero11Source||im);if(byKey.has(key)&&target.globalAlpha>1e-8)observed.add(key);return target.drawImage(im,...args);};const value=Reflect.get(target,prop,target);return typeof value==='function'?value.bind(target):value;},set(target,prop,value){return Reflect.set(target,prop,value,target);}});
  rig.draw(proxy,rig===B.HeroRig?BA:A,p);assert.equal(observed.size,1,'Reach must render exactly the selected original hand phase');return [...observed][0];
 }
 let samples=0,phaseSwitches=0,maxHandPositionDifference=0,maxSamePhaseStepIncrease=0,maxSwitchJumpIncrease=0,maxBaselineSwitchJump=0,maxCurrentSwitchJump=0;const rows=[];
 for(const direction of H.directions){let previous;let directionSwitches=0;
  for(let n=0;n<=320;n++){
   const t=6.4+n/320*3.2,options={direction,mode:'reach'},p=H.pose(230,400,185,t,options),q=B.HeroRig.pose(230,400,185,t,options),key=actualSource(q,B.HeroRig);
   const points=pointsByKey.get(key),a=byKey.get(key),drawn=traceGesture14(p,key,a,points),current=drawn.actual,prior=traceGesture14(q,key,a,points,B.HeroRig,BA).actual;
   assert.deepEqual(drawn.observedSources.filter(source=>byKey.has(source)),[key],'Reach phase choice or timing differs from V13');
   for(const name of Object.keys(points))maxHandPositionDifference=Math.max(maxHandPositionDifference,dist(current[name],prior[name]));
   if(previous){const nowStep=dist(current.sourceEnd,previous.current.sourceEnd),oldStep=dist(prior.sourceEnd,previous.prior.sourceEnd);
    if(key===previous.key)maxSamePhaseStepIncrease=Math.max(maxSamePhaseStepIncrease,nowStep-oldStep);
    else{phaseSwitches++;directionSwitches++;maxBaselineSwitchJump=Math.max(maxBaselineSwitchJump,oldStep);maxCurrentSwitchJump=Math.max(maxCurrentSwitchJump,nowStep);maxSwitchJumpIncrease=Math.max(maxSwitchJumpIncrease,nowStep-oldStep);}
   }
   previous={key,current,prior};samples++;
  }rows.push({direction,phaseSwitches:directionSwitches});
 }
 const detail={samples,timeWindowSeconds:[6.4,9.6],phaseSwitches,maxHandPositionDifference,maxSamePhaseStepIncrease,maxSwitchJumpIncrease,maxBaselineSwitchJump,maxCurrentSwitchJump,rows,limitation:'Reach intentionally retains V13 discrete authored poses and their selection timing. A repeated 6.4-9.6 second cycle is checked; the legacy t=0 zero-image dispatch is outside this source-landmark trace. Existing phase-switch jumps are recorded, not claimed to be a new continuous animation.'};
 demand(maxHandPositionDifference<.08&&maxSamePhaseStepIncrease<.08&&maxSwitchJumpIncrease<.08,'Reach repair moved the retained hand source or introduced a new numerical jump',detail);return detail;
});
await check('Cast B NPC scene and save-state sources match protected baseline hashes',()=>{
 const protectedFiles=JSON.parse(fs.readFileSync(path.join(outDir,'baseline/protected-sha256.json'),'utf8').replace(/^\uFEFF/,''));
 const rows=Object.entries(protectedFiles).map(([file,sha256])=>({file,expected:sha256.toLowerCase(),current:hash(file.replaceAll('\\','/'))}));
 demand(rows.every(r=>r.current===r.expected),'A protected reference NPC scene or storage source changed',rows);return {files:rows.length,unchanged:true,rows};
});
await check('Actual NPC runtimes preserve V13 poses and rendered pixels',()=>{
 // Load the same real NPC renderer/action adapter on top of each HeroRig.
 // Its unchanged source hash alone cannot detect a shared-gait regression.
 // Freeze comparison is against V13, not the obsolete V4.2 attachments suite.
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
 demand(movingPoses===7680&&idlePoses===32&&renderedFrames===288&&observedImageDraws>renderedFrames&&maxBoneDifference<1e-9&&maxContactDifference<1e-9&&differentFrames===0,'An unchanged NPC differs from the saved V13 runtime',detail);return detail;
});

const unchangedInputs=Object.fromEntries(inputFiles.map(p=>[p,inputHashes[p]===hash(p)]));
const output={version:H.version,createdAt:new Date().toISOString(),passed:checks.filter(c=>c.pass).length,failed:checks.filter(c=>!c.pass).length,inputHashes,unchangedInputs,checks,limitations:'Geometry, actual new attachment draw provenance and preserved idle/read/carry source pixels are independently checked. Wave/reach intentionally change and are excluded from pixel freezing. Natural styling, silhouette and deformation quality still require normal-speed, quarter-speed and real-size visual review. Every runtime is loaded once at test start; changed input hashes require a fresh run.'};
if(focusPattern)output.focusedDiagnostic=focusArgument.slice(7);else{fs.mkdirSync(outDir,{recursive:true});fs.writeFileSync(path.join(outDir,'test-runtime-checks.json'),JSON.stringify(output,null,2));}
console.log(JSON.stringify(output,null,2));if(output.failed||Object.values(unchangedInputs).includes(false))process.exitCode=1;
