import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

// Independent verification: no runtime functions are replaced. Shoe landmarks
// are transformed through the matrix and crop actually supplied to drawImage.
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outDir=path.join(root,'work/hero-v10');
const {createCanvas,Image}=createRequire(import.meta.url)('@napi-rs/canvas');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
const inputHashes=Object.fromEntries(['source/rig.js','source/hero-v10-renderer.js','source/locomotion.js','assets/manifest.js','assets/hero-v9/shoes.json','assets/hero-v9/shoes-rgba.png','assets/hero-v10/far-arms.json','assets/hero-v10/far-arms-rgba.png'].map(p=>[p,hash(p)]));
function context(old=false){
 const x={window:{},console};vm.createContext(x);
 const files=old?['work/hero-v9/before/manifest.js','source/rig-v32-reference.js','work/hero-v9/before/rig.js','work/hero-v9/before/locomotion.js']:['assets/manifest.js','source/rig-v32-reference.js','source/rig.js','source/locomotion.js'];
 for(const f of files){if(f.endsWith('rig.js'))x.window.PreviousRig=x.window.HeroRig;vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),x,{filename:f});}
 return x.window;
}
const W=context(),B=context(true),H=W.HeroRig,A={};
for(const[k,m]of Object.entries(W.ASSET_MANIFEST).filter(([k])=>/^(rig_|dir_|npc_)/.test(k))){const im=new Image();im.src=fs.readFileSync(path.join(root,m.src));await im.decode();A[k]=im;}
const checks=[];
async function check(name,fn){try{const detail=await fn();checks.push({name,pass:true,detail});console.log('PASS '+name);}catch(error){checks.push({name,pass:false,error:error.message,detail:error.detail});console.log('FAIL '+name+': '+error.message);}}
function demand(condition,message,detail){if(!condition){const e=new Error(message);e.detail=detail;throw e;}}
const render=(rig,o,t=2)=>{const cv=createCanvas(460,440),c=cv.getContext('2d'),p=rig.pose(230,400,185,t,o);rig.draw(c,A,p);return {cv,c,p,data:c.getImageData(0,0,460,440).data};};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const d3=(a,b)=>Math.hypot(a.l-b.l,a.f-b.f,a.z-b.z);
const world=(p,q)=>({x:p.x+q.x*p.gait3d.flip*p.scale,y:p.y+q.y*p.scale});
const localToAnatomy=(p,q)=>{const a=p.gait3d.heading,x=q.x*p.gait3d.flip,y=q.y/.5;return {l:x*Math.cos(a)-y*Math.sin(a),f:x*Math.sin(a)+y*Math.cos(a)};};
const entries=Object.entries(W.HERO9_SHOES.views).flatMap(([view,v])=>Object.entries(v.attachments).map(([state,meta])=>({view,state,meta})));
const cropEqual=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const traceCanvas=createCanvas(600,500),traceCtx=traceCanvas.getContext('2d');
const ownershipMasks={};
const ownershipAssets=new Proxy(A,{get(target,key){const image=target[key];if(!image)return image;if(!ownershipMasks[key]){const cv=createCanvas(image.width,image.height),c=cv.getContext('2d');c.fillStyle=key==='rig_hero9_shoes'?'#fff':'#000';c.fillRect(0,0,cv.width,cv.height);c.globalCompositeOperation='destination-in';c.drawImage(image,0,0);ownershipMasks[key]=cv;}return ownershipMasks[key];}});
const ownershipCache=new Map();
const sideMasks=Object.fromEntries(['near','far'].map(side=>{const im=A.rig_hero9_shoes,cv=createCanvas(im.width,im.height),c=cv.getContext('2d');c.fillStyle=side==='near'?'#f00':'#0f0';c.fillRect(0,0,cv.width,cv.height);c.globalCompositeOperation='destination-in';c.drawImage(im,0,0);return[side,cv];}));
function renderOwnership(c,p,scale=1){
 const callSides=[];for(const d of drawnShoes(p))for(const index of d.drawIndices)callSides[index]=d.leg.side;let shoeCall=0;
 const proxy=new Proxy(c,{get(target,prop){if(prop==='drawImage')return function(im,...args){if(im===ownershipMasks.rig_hero9_shoes){const side=callSides[shoeCall++];assert(side,'Every ownership mask draw must match an observed shoe draw');im=sideMasks[side];}return target.drawImage(im,...args);};const v=Reflect.get(target,prop,target);return typeof v==='function'?v.bind(target):v;},set(target,prop,v){return Reflect.set(target,prop,v,target);}});
 H.draw(proxy,ownershipAssets,p);
}
function shoePointVisible(p,point,side){
 // Red/green pixels are the identified near/far shoe contribution after the
 // normal compositing order. Black pixels are other attachments, with alpha.
 // This distinguishes a hidden artwork landmark from an observable shoe jump.
 const key=[p.gait3d.dir,p.gait3d.running,p.gait3d.phase,p.x,p.y,p.hero7.weight].join('/');let cv=ownershipCache.get(key);
 if(!cv){
  // Reuse native canvas buffers. Repeatedly discarding multi-megabyte native
  // canvases can exhaust memory before V8 sees enough JS garbage to collect.
  if(ownershipCache.size>=3){const oldKey=ownershipCache.keys().next().value;cv=ownershipCache.get(oldKey);ownershipCache.delete(oldKey);}else cv=createCanvas(1800,1500);
  const c=cv.getContext('2d');c.resetTransform();c.clearRect(0,0,cv.width,cv.height);c.scale(3,3);renderOwnership(c,p,3);ownershipCache.set(key,cv);
 }
 const x=Math.round(point.x*3),y=Math.round(point.y*3),r=4;if(x-r<0||y-r<0||x+r>=cv.width||y+r>=cv.height)return false;const pixels=cv.getContext('2d').getImageData(x-r,y-r,r*2+1,r*2+1).data;
 const channel=side==='near'?0:1;for(let n=0;n<pixels.length;n+=4)if(pixels[n+channel]>192&&pixels[n+3]>192)return true;return false;
}
function drawnShoes(p){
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
 // The real public draw entry chooses the source-space renderer only when its
 // approved zero image is loaded. Keep that dispatch prerequisite present.
 H.draw(proxy,{rig_hero9_shoes:A.rig_hero9_shoes,['rig_hero7_'+p.gait3d.view+'_zero']:A['rig_hero7_'+p.gait3d.view+'_zero']},p);
 const shapes=groups.map(group=>{const first=group.records[0],points={},pointDraws={};
  if(group.records.some(r=>r.clips.length)){
   // Recover authored source strips from the observed piecewise draw matrices.
   // Clip padding is intentionally wider than a nearly collapsed strip: using
   // that padded destination triangle alone can select distant extrapolations.
   // Adjacent affine pieces meet at their source-row intersection. This uses
   // Canvas observations only, without reading shoe.warp or runtime matrices.
   const rows=[];for(const record of group.records){const x=first.meta.pivot[0],q0=record.map([x,0]),q1=record.map([x,1]),slope=q1.y-q0.y,intercept=q0.y,last=rows.at(-1);if(last&&Math.abs(last.slope-slope)<1e-8&&Math.abs(last.intercept-intercept)<1e-5)last.records.push(record);else rows.push({slope,intercept,records:[record]});}
   const boundaries=[first.crop[1]];for(let n=1;n<rows.length;n++){const a=rows[n-1],b=rows[n],den=a.slope-b.slope;demand(Math.abs(den)>1e-10,'Parallel adjacent observed shoe strips do not share a recoverable boundary',{view:first.view,state:first.state,a,b});boundaries.push((b.intercept-a.intercept)/den);}boundaries.push(first.crop[1]+first.crop[3]);
   for(let n=0;n<rows.length;n++)for(const record of rows[n].records)record.sourceYRange=[boundaries[n],boundaries[n+1]];
  }
  for(const key of ['ankle','heel','toe']){const source=first.meta[key==='ankle'?'pivot':key];const candidates=group.records.map(record=>({record,point:record.map(source)})).filter(({record,point})=>(!record.sourceYRange||(source[1]>=record.sourceYRange[0]-.1&&source[1]<=record.sourceYRange[1]+.1))&&record.clips.every(poly=>inside(point,poly)));assert(candidates.length,`${first.view}/${first.state}/${key} must lie inside an actual drawn source strip and clip triangle`);points[key]=candidates[0].point;pointDraws[key]=candidates.map(c=>c.record.drawIndex);for(const candidate of candidates)demand(dist(candidate.point,points[key])<.01,'Overlapping source strips disagree on the actual landmark position',{view:first.view,state:first.state,key,points:candidates.map(c=>c.point)});}return {...first,...points,pointDraws,drawIndices:group.records.map(r=>r.drawIndex),drawCount:group.records.length};});
 const used=new Set();return p.hero7.legs.map(l=>{const ankle=world(p,p.hero7.joints[l.side+'_ankle']);let best=-1,bestD=Infinity;shapes.forEach((r,i)=>{const d=dist(r.ankle,ankle);if(!used.has(i)&&d<bestD){best=i;bestD=d;}});assert(best>=0,'Every moving leg must actually draw its shoe');used.add(best);return {...shapes[best],leg:l,ankleError:bestD,contact:shapes[best][l.activeContact.kind]};});
}
function exportSwitchEvidence(info){
 const cv=createCanvas(1000,1000),c=cv.getContext('2d');c.fillStyle='#faf7ed';c.fillRect(0,0,1000,1000);c.font='20px sans-serif';c.fillStyle='#16324a';c.fillText(`${info.direction} ${info.gait} / ${info.side} / observed attachment switch`,30,30);const geometry=[];
 for(let i=0;i<2;i++){const phase=(info.n-1+i)/480,p=H.pose(250+i*500,450,370,2,{direction:info.direction,gait:info.gait,walk:true,phase});H.draw(c,A,p);const drawn=drawnShoes(p).find(d=>d.leg.side===info.side);c.fillStyle='#16324a';c.fillText(`phase ${phase.toFixed(6)} / ${drawn.state}`,70+i*500,70);
  const owned=H.pose(250+i*500,950,370,2,{direction:info.direction,gait:info.gait,walk:true,phase});renderOwnership(c,owned,1);
  for(const [point,color] of [['ankle','#c42ee1'],['heel','#e8b000'],['toe','#00a4d6']]){const q=drawn[point];c.strokeStyle=color;c.lineWidth=2;c.beginPath();c.arc(q.x,q.y,4,0,Math.PI*2);c.stroke();c.beginPath();c.arc(q.x,q.y+500,4,0,Math.PI*2);c.stroke();}
  const visibilityPose=H.pose(250,450,370,2,{direction:info.direction,gait:info.gait,walk:true,phase}),normalized=point=>({x:point.x-i*500,y:point.y});
  geometry.push({phase,state:drawn.state,side:info.side,ankle:drawn.ankle,heel:drawn.heel,toe:drawn.toe,matrix:drawn.matrix,pointDraws:drawn.pointDraws,drawCount:drawn.drawCount,heelVisible:shoePointVisible(visibilityPose,normalized(drawn.heel),info.side),toeVisible:shoePointVisible(visibilityPose,normalized(drawn.toe),info.side)});
 }c.fillStyle='#16324a';c.fillText('Violet: ankle / Gold: heel / Cyan: toe',30,490);c.fillText('Below: near shoe = red / far shoe = green / occluding parts = black',30,525);
 fs.writeFileSync(path.join(outDir,'test-foot-switch.png'),cv.toBuffer('image/png'));fs.writeFileSync(path.join(outDir,'test-foot-switch.json'),JSON.stringify({info,geometry,inputHashes},null,2));
}
if(process.argv.includes('--evidence-only')){const previous=JSON.parse(fs.readFileSync(path.join(outDir,'test-runtime-checks.json'),'utf8')),check=previous.checks.find(c=>c.name.includes('Visible foot landmarks'));exportSwitchEvidence(process.argv.includes('--s-run-switch')?{direction:'S',gait:'run',side:'far',n:125}:check.detail.visibleWorst||check.detail.worst);console.log('Saved test-foot-switch.png and test-foot-switch.json');process.exit(0);}
if(process.argv.includes('--diagnose-ik')){const rows=[];for(const direction of ['NE','NW'])for(let n=40;n<=54;n++){const p=H.pose(0,0,185,2,{direction,gait:'run',walk:true,phase:n/240});rows.push({direction,phase:n/240,bodyShift:p.hero7.bodyShift,legs:p.hero7.legs.map(l=>({side:l.side,phase:l.phase,physicalIndex:l.physicalIndex,upper:l.upper,lower:l.lower,minReach:Math.abs(l.upper-l.lower),maxReach:l.upper+l.lower,requestedDist:l.solved.requestedDist,solvedDist:l.solved.dist,clamped:l.solved.clamped,origin:l.origin,goal:l.goal,knee:l.solved.knee,ankle:l.solved.ankle,sole:l.sole}))});}fs.writeFileSync(path.join(outDir,'test-ik-diagnostic.json'),JSON.stringify({inputHashes,rows},null,2));console.log(JSON.stringify(rows.filter(r=>r.legs.some(l=>l.clamped)),null,2));process.exit(0);}

await check('Eight idle views are pixel-identical to the approved original zero',()=>{
 for(const direction of H.directions){const q=render(H,{direction,mode:'idle'}),M=q.p.hero7.M,k=185/M.zeroImageSize[1],cv=createCanvas(460,440),c=cv.getContext('2d');c.translate(230,400);c.scale(q.p.gait3d.flip,1);c.drawImage(A['rig_hero7_'+q.p.gait3d.view+'_zero'],-M.root[0]*k,-M.root[1]*k,M.zeroImageSize[0]*k,M.zeroImageSize[1]*k);assert.deepEqual(q.data,c.getImageData(0,0,460,440).data);}
 return {directions:8,pixelDifference:0};
});
await check('All 64 NPC gait/view frames remain pixel-identical to V8',()=>{
 let frames=0;for(const npc of ['ahe','guyan','xiaolan','xiaomai'])for(const direction of H.directions)for(const gait of ['walk','run']){const o={npc,direction,gait,walk:true};assert.deepEqual(render(H,o,.34).data,render(B.HeroRig,o,.34).data);frames++;}return {frames};
});
await check('Six actions and eight directions remain finite and inside the canvas',()=>{
 let frames=0;for(const action of ['idle','walk','run','wave','reach','read'])for(const direction of H.directions)for(let i=0;i<8;i++){const q=render(H,{direction,mode:action,gait:action==='run'?'run':'walk',walk:['walk','run'].includes(action),phase:i/8},i*.4+.3);assert(q.p.hero7);for(const v of Object.values(q.p.hero7.joints)){assert(Number.isFinite(v.x)&&Number.isFinite(v.y));assert(Math.abs(v.x)<100&&v.y>-200&&v.y<15);}for(let x=0;x<460;x++){assert.equal(q.data[x*4+3],0);assert.equal(q.data[((439*460)+x)*4+3],0);}frames++;}return {frames};
});
await check('Bone lengths, forward knee poles, support phases and loop continuity',()=>{
 let samples=0,maxBoneError=0,maxLoopError=0,maxJointDelta=0,walkUnsupported=0,runFlight=0,worst;
 for(const direction of H.directions)for(const gait of ['walk','run']){let previous=null,first=null;for(let n=0;n<=240;n++){const p=H.pose(0,0,185,2,{direction,gait,walk:true,phase:n/240}),r=p.hero7;assert(r.v9);
  for(const leg of r.legs){maxBoneError=Math.max(maxBoneError,Math.abs(d3(leg.origin,leg.solved.knee)-leg.upper),Math.abs(d3(leg.solved.knee,leg.solved.ankle)-leg.lower));assert(leg.solved.pole.f>=-1e-6,'knee pole flipped backward');}
  const support=r.legs.filter(l=>l.planted).length;if(gait==='walk'&&support===0)walkUnsupported++;if(gait==='run'&&support===0)runFlight++;
  if(previous)for(const name of Object.keys(r.joints)){const d=dist(r.joints[name],previous[name]);if(d>maxJointDelta){maxJointDelta=d;worst={direction,gait,n,name,d};}}
  if(n===0)first=r.joints;if(n===240)for(const name of Object.keys(r.joints))maxLoopError=Math.max(maxLoopError,dist(r.joints[name],first[name]));previous=r.joints;samples++;
 }}const detail={samples,maxBoneError,maxLoopError,maxJointDelta,walkUnsupported,runFlight,worst};demand(maxBoneError<1e-6&&maxLoopError<1e-6&&maxJointDelta<2&&walkUnsupported===0&&runFlight>0,'Bone/support/continuity tolerance exceeded',detail);return detail;
});
await check('Start and stop weights preserve rendered leg lengths and joint projection',()=>{
 let samples=0,maxBoneError=0,maxProjectionError=0;
 for(const direction of H.directions)for(const gait of ['walk','run'])for(const phase of [0,.25,.5,.75])for(let n=0;n<=48;n++){
  const p=H.pose(0,0,185,n*.24/48,{direction,gait,walk:true,phase}),r=p.hero7,theta=['S','SE','E','NE','N'].indexOf(p.gait3d.view)*Math.PI/4;
  const project=q=>({x:q.l*Math.cos(theta)+q.f*Math.sin(theta),y:(-q.l*Math.sin(theta)+q.f*Math.cos(theta))*.5-q.z});
  for(const leg of r.legs){const k=project(leg.solved.knee),h=r.xy(r.M.joints[leg.side+'_hip']),rendered=r.joints[leg.side+'_knee'];maxBoneError=Math.max(maxBoneError,Math.abs(d3(leg.origin,leg.solved.knee)-leg.upper),Math.abs(d3(leg.solved.knee,leg.solved.ankle)-leg.lower));maxProjectionError=Math.max(maxProjectionError,dist(rendered,{x:h.x+k.x,y:h.y+k.y}));}samples++;
 }const detail={samples,maxBoneError,maxProjectionError};demand(maxBoneError<1e-6&&maxProjectionError<1e-6,'Start/stop joint geometry mismatch',detail);return detail;
});
await check('Actual drawn ankle/heel/toe match the interpolated socket and contact geometry',()=>{
 let samples=0,maxAnkleError=0,maxHeelError=0,maxToeError=0,maxContactError=0,maxAirContactError=0,worst,heelWorst,toeWorst;
 for(const direction of H.directions)for(const gait of ['walk','run'])for(let n=0;n<120;n++){
  const p=H.pose(230,400,185,2,{direction,gait,walk:true,phase:n/120});for(const drawn of drawnShoes(p)){const l=drawn.leg,q=p.hero7.joints[l.side+'_ankle'];
   const heel=world(p,{x:q.x+l.shoe.heel.x,y:q.y+l.shoe.heel.y}),toe=world(p,{x:q.x+l.shoe.toe.x,y:q.y+l.shoe.toe.y}),contact=world(p,l.activeContact);
   maxAnkleError=Math.max(maxAnkleError,drawn.ankleError);const he=dist(drawn.heel,heel),te=dist(drawn.toe,toe);if(he>maxHeelError){maxHeelError=he;heelWorst={direction,gait,phase:n/120,side:l.side,state:drawn.state,kind:l.activeContact.kind,planted:l.planted};}if(te>maxToeError){maxToeError=te;toeWorst={direction,gait,phase:n/120,side:l.side,state:drawn.state,kind:l.activeContact.kind,planted:l.planted};}const d=dist(drawn.contact,contact);if(l.planted&&d>maxContactError){maxContactError=d;worst={direction,gait,phase:n/120,side:l.side,state:drawn.state,kind:l.activeContact.kind,drawn:drawn.contact,claimed:contact};}if(!l.planted)maxAirContactError=Math.max(maxAirContactError,d);samples++;
  }
 }const detail={samples,maxAnkleError,maxHeelError,maxToeError,maxContactError,maxAirContactError,worst,heelWorst,toeWorst};demand(Math.max(maxAnkleError,maxHeelError,maxToeError,maxContactError)<.01,'Actual drawImage geometry differs from claimed shoe/contact points',detail);return detail;
});
await check('Actual heel or toe world contact holds through its own support segment',()=>{
 let samples=0,maxSlip=0,maxClaimedSlip=0,worst;const rows=[];
 for(const direction of H.directions)for(const gait of ['walk','run']){const a=H.directions.indexOf(direction)*Math.PI/4,m=W.Locomotion.create({height:185});m.move([{x:0,y:0},{x:Math.sin(a)*700,y:Math.cos(a)*350}],gait);let previous,viewMax=0,viewSamples=0;
  for(let n=0;n<450;n++){const s=m.advance(1/120),p=H.pose(s.x,s.y,185,n/120,W.Locomotion.poseOptions(s));if(p.hero7.weight<.99999){previous=null;continue;}const now=drawnShoes(p).map(d=>({point:d.contact,claimed:world(p,d.leg.activeContact),planted:d.leg.planted,kind:d.leg.activeContact.kind,phase:d.leg.phase}));
   if(n>40&&s.walking&&previous)for(let i=0;i<2;i++)if(now[i].planted&&previous[i].planted&&now[i].phase>=previous[i].phase&&now[i].kind===previous[i].kind){const slip=dist(now[i].point,previous[i].point);maxClaimedSlip=Math.max(maxClaimedSlip,dist(now[i].claimed,previous[i].claimed));viewMax=Math.max(viewMax,slip);viewSamples++;if(slip>maxSlip){maxSlip=slip;worst={direction,gait,n,i,kind:now[i].kind,phase:now[i].phase,slip};}samples++;}previous=now;
  }rows.push({direction,gait,maxSlip:viewMax,samples:viewSamples});
 }const detail={samples,maxSlip,maxClaimedSlip,worst,rows};demand(samples>1000&&maxSlip<.01,'Actual active shoe contact slides during planted support',detail);return detail;
});
await check('Visible foot landmarks have no attachment-switch or cycle jumps',()=>{
 let samples=0,maxDelta=0,maxVisibleDelta=0,maxLoop=0,worst,visibleWorst,hiddenJumps=0;const phaseCount=480;
 for(const direction of H.directions)for(const gait of ['walk','run']){let previous,previousPose,first;for(let n=0;n<=phaseCount;n++){
  const p=H.pose(230,400,185,2,{direction,gait,walk:true,phase:n/phaseCount}),now=drawnShoes(p);if(n===0)first=now;
  if(previous)for(let i=0;i<2;i++)for(const point of ['ankle','heel','toe']){const d=dist(now[i][point],previous[i][point]),info={direction,gait,n,point,side:now[i].leg.side,from:previous[i].state,to:now[i].state,d};if(d>maxDelta){maxDelta=d;worst=info;}if(d>=1){const beforeVisible=shoePointVisible(previousPose,previous[i][point],now[i].leg.side),afterVisible=shoePointVisible(p,now[i][point],now[i].leg.side);if(beforeVisible||afterVisible){if(d>maxVisibleDelta){maxVisibleDelta=d;visibleWorst={...info,beforeVisible,afterVisible};}}else hiddenJumps++;}}
  if(n===phaseCount)for(let i=0;i<2;i++)for(const point of ['ankle','heel','toe'])maxLoop=Math.max(maxLoop,dist(now[i][point],first[i][point]));previous=now;previousPose=p;samples++;
 }}const detail={samples,maxDelta,maxVisibleDelta,maxLoop,worst,visibleWorst,hiddenJumps};demand(maxVisibleDelta<1&&maxLoop<.01,'Visible drawn foot landmarks jump between attachments or over cycle boundary',detail);return detail;
});
await check('Moving tracks are parallel in body space and narrower than original front stance',()=>{
 let maxLaneError=0,maxLateralVariation=0,samples=0,worst;const rows=[];
 for(const direction of H.directions)for(const gait of ['walk','run']){let first;const widths=[];for(let n=0;n<120;n++){
  const p=H.pose(0,0,185,2,{direction,gait,walk:true,phase:n/120}),r=p.hero7;const points=r.legs.map(leg=>{const foot=p.gait3d.legs.find(f=>Math.abs(f.u-leg.phase)<1e-8);assert(foot,'Rendered foot phase must match an anatomical foot');const sole=leg.sole;return localToAnatomy(p,{x:sole.x,y:sole.y+(foot.ankle.z-p.gait3d.ankleHeight)});});
  if(!first)first=points;for(let i=0;i<2;i++)maxLateralVariation=Math.max(maxLateralVariation,Math.abs(points[i].l-first[i].l));const width=Math.abs(points[1].l-points[0].l),expected=gait==='run'?19:22;const e=Math.abs(width-expected);if(e>maxLaneError){maxLaneError=e;worst={direction,gait,n,width,expected};}widths.push(width);samples++;
 }rows.push({direction,gait,minWidth:Math.min(...widths),maxWidth:Math.max(...widths)});}
 const p=H.pose(0,0,185,2,{direction:'S'}),m=p.hero7.M,oldWidth=Math.abs(m.joints.far_ground[0]-m.joints.near_ground[0])*p.hero7.k;
 const detail={samples,maxLaneError,maxLateralVariation,originalFrontSoleWidth:oldWidth,worst,rows};demand(maxLaneError<.01&&maxLateralVariation<.01&&22<oldWidth*.75,'Moving foot lanes do not match parallel compact tracks',detail);return detail;
});
await check('All eight flat shoe drawings face forward, use dynamic atlas pixels, and share heading',()=>{
 const evidence=[];let maxPairAngle=0,minForwardCos=1;const usedViews=new Set();
 const atlasCanvas=createCanvas(A.rig_hero9_shoes.width,A.rig_hero9_shoes.height),ac=atlasCanvas.getContext('2d');ac.drawImage(A.rig_hero9_shoes,0,0);
 for(const direction of H.directions){const a=H.directions.indexOf(direction)*Math.PI/4,forward={x:Math.sin(a),y:Math.cos(a)*.5};const p=H.pose(230,400,185,2,{direction,gait:'walk',walk:true,phase:.25}),shoes=drawnShoes(p),flat=shoes.find(d=>d.state==='flat');assert(flat,'Every view must actually use a flat motion shoe');usedViews.add(flat.view);const dx=flat.toe.x-flat.heel.x,dy=flat.toe.y-flat.heel.y,cos=(dx*forward.x+dy*forward.y)/(Math.hypot(dx,dy)*Math.hypot(forward.x,forward.y));minForwardCos=Math.min(minForwardCos,cos);
  const [sx,sy,sw,sh]=flat.crop,pixels=ac.getImageData(sx,sy,sw,sh).data;let opaque=0;for(let i=3;i<pixels.length;i+=4)opaque+=pixels[i]>64?1:0;assert(opaque>1000,'Dynamic shoe crop must contain substantial visible art');const signature=crypto.createHash('sha256').update(pixels).digest('hex');
  const p2=H.pose(230,400,185,2,{direction,gait:'walk',walk:true,phase:.75}),other=drawnShoes(p2).find(d=>d.state==='flat'),dx2=other.toe.x-other.heel.x,dy2=other.toe.y-other.heel.y,pair=Math.acos(Math.max(-1,Math.min(1,(dx*dx2+dy*dy2)/(Math.hypot(dx,dy)*Math.hypot(dx2,dy2)))));maxPairAngle=Math.max(maxPairAngle,pair);
  evidence.push({direction,view:flat.view,state:flat.state,forwardCos:cos,pairAngle:pair,opaquePixels:opaque,cropHash:signature,heel:flat.heel,toe:flat.toe});
 }const detail={minForwardCos,maxPairAngle,baseViews:[...usedViews],evidence};demand(minForwardCos>.85&&maxPairAngle<1e-5&&usedViews.size===5,'Actual shoe orientation differs from movement heading or between feet',detail);return detail;
});
await check('Straight route start, natural stop and explicit halt keep actual shoes continuous',()=>{
 let samples=0,maxDelta=0,maxHaltDelta=0,worst;const dt=1/240;
 for(const direction of H.directions)for(const gait of ['walk','run']){const angle=H.directions.indexOf(direction)*Math.PI/4;for(const halted of [false,true]){const m=W.Locomotion.create({height:185});m.move([{x:0,y:0},{x:Math.sin(angle)*32,y:Math.cos(angle)*16}],gait);let previous;
  for(let n=0;n<900;n++){let s=m.advance(dt);if(halted&&n===100){const before=H.pose(s.x,s.y,185,n*dt,W.Locomotion.poseOptions(s));s=m.halt();const after=H.pose(s.x,s.y,185,n*dt,W.Locomotion.poseOptions(s));for(const key of ['near_ankle','far_ankle'])maxHaltDelta=Math.max(maxHaltDelta,dist(world(before,before.hero7.joints[key]),world(after,after.hero7.joints[key])));}
   const p=H.pose(s.x,s.y,185,n*dt,W.Locomotion.poseOptions(s));const now=['near_ankle','far_ankle'].map(key=>world(p,p.hero7.joints[key]));if(previous)for(let i=0;i<2;i++){const d=dist(now[i],previous[i]);if(d>maxDelta){maxDelta=d;worst={direction,gait,halted,n,i,d,weight:p.hero7.weight,walking:s.walking};}}previous=now;samples++;if(!s.walking&&!s.route)break;
  }
 }}const detail={samples,maxDelta,maxHaltDelta,worst};demand(maxDelta<2&&maxHaltDelta<.01,'Actual ankle path jumps on route start/stop/halt',detail);return detail;
});

await check('Complete far-arm art is used below the body and leg layers',()=>{
 const art=A.rig_hero10_far_arms,ac=createCanvas(art.width,art.height).getContext('2d');ac.drawImage(art,0,0);
 for(const view of ['SE','E','NE'])for(const gait of ['walk','run']){
  const a=W.HERO10_FAR_ARMS.views[view][gait];for(const q of [a.pivot,a.elbow,a.end])assert(ac.getImageData(q[0],q[1],1,1).data[3]>220,'New sleeve must contain a complete shoulder, elbow and wrist');
  for(const phase of [0,.125,.25,.375,.5,.625,.75,.875]){
   const p=H.pose(230,400,185,2,{direction:view,gait,walk:true,phase}),calls=[],cv=createCanvas(460,440),c=cv.getContext('2d');
   const proxy=new Proxy(c,{get(target,prop){if(prop==='drawImage')return (im,...args)=>{calls.push(im);return target.drawImage(im,...args);};const v=Reflect.get(target,prop,target);return typeof v==='function'?v.bind(target):v;},set(target,prop,v){return Reflect.set(target,prop,v,target);}});
   H.draw(proxy,A,p);const last=calls.lastIndexOf(art);assert(last>=0,'Complete new far arm was not actually drawn');
   for(const name of ['torso_clean','pelvis_cap','near_leg']){const idx=calls.indexOf(A['rig_hero7_'+view+'_'+name]);if(idx>=0)assert(idx>last,`Far arm must be behind ${name}`);}
  }
 }return {newDrawings:6,observedLayerChecks:48,shoulderElbowWristPresent:true};
});
await check('Side and rear-oblique support legs no longer use mismatched ground planes',()=>{
 const rows=[];const knee=l=>{const u={l:l.origin.l-l.solved.knee.l,f:l.origin.f-l.solved.knee.f,z:l.origin.z-l.solved.knee.z},v={l:l.solved.ankle.l-l.solved.knee.l,f:l.solved.ankle.f-l.solved.knee.f,z:l.solved.ankle.z-l.solved.knee.z};return Math.acos(Math.max(-1,Math.min(1,(u.l*v.l+u.f*v.f+u.z*v.z)/(Math.hypot(u.l,u.f,u.z)*Math.hypot(v.l,v.f,v.z)))))*180/Math.PI;};
 for(const direction of ['E','W','NE','NW']){
  const y=[],angles={near:[],far:[]};let clamped=0;
  for(let n=0;n<240;n++){const p=H.pose(0,0,185,2,{direction,gait:'walk',walk:true,phase:n/240});y.push(p.hero7.bodyShift.y);for(const l of p.hero7.legs){clamped+=l.solved.clamped?1:0;if(l.phase>=.12&&l.phase<=.40)angles[l.side].push(knee(l));}}
  const range=a=>[Math.min(...a),Math.max(...a)],mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
  const r={direction,bodyRange:range(y),nearMidSupport:range(angles.near),farMidSupport:range(angles.far),meanDifference:Math.abs(mean(angles.near)-mean(angles.far)),clamped};
  demand(r.nearMidSupport[0]>120&&r.farMidSupport[0]>120&&r.meanDifference<12&&r.bodyRange[1]-r.bodyRange[0]<3.5&&clamped===0,'Support binding introduces excessive folding or body drop',r);rows.push(r);
 }return {rows};
});
await check('Unmarked front and back locomotion frames remain pixel-identical to V9',()=>{
 const c={window:{},console};vm.createContext(c);for(const f of ['work/hero-v10/baseline/manifest.js','source/rig-v32-reference.js','work/hero-v10/baseline/rig.js']){if(f.endsWith('rig.js'))c.window.PreviousRig=c.window.HeroRig;vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),c);}
 let frames=0;for(const direction of ['S','N'])for(const gait of ['walk','run'])for(let i=0;i<8;i++){const o={direction,gait,walk:true,phase:i/8};assert.deepEqual(render(H,o).data,render(c.window.HeroRig,o).data);frames++;}return {frames};
});

const unchangedInputs=Object.fromEntries(Object.keys(inputHashes).map(p=>[p,inputHashes[p]===hash(p)]));
const output={version:H.version,createdAt:new Date().toISOString(),passed:checks.filter(c=>c.pass).length,failed:checks.filter(c=>!c.pass).length,inputHashes,unchangedInputs,checks,limitations:'Draw transforms and crop pixels are verified independently; stylization, anatomy and silhouette quality still require real-size/slow-motion visual review. Tests do not modify runtime source or assets.'};
fs.mkdirSync(outDir,{recursive:true});fs.writeFileSync(path.join(outDir,'test-runtime-checks.json'),JSON.stringify(output,null,2));console.log(JSON.stringify(output,null,2));
if(output.failed||Object.values(unchangedInputs).includes(false))process.exitCode=1;
