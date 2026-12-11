import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

// Structural regression checks, not an automated judgement of animation quality.
// The silhouette measurements below are observations, never reference-match gates.
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out=path.join(root,'work/hero-v6/acceptance');
fs.mkdirSync(out,{recursive:true});
const {createCanvas,Image}=createRequire(import.meta.url)('@napi-rs/canvas');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const rigSource=read('source/rig.js'),baselineSource=read('work/hero-v6/before/rig.js');
const sharedSources=Object.fromEntries(['assets/manifest.js','source/rig-v32-reference.js','source/npc-rig.js','source/motion.js'].map(f=>[f,read(f)]));
function load(rig){
 const w={window:{},console};vm.createContext(w);
 for(const f of ['assets/manifest.js','source/rig-v32-reference.js'])vm.runInContext(sharedSources[f],w,{filename:f});
 w.window.PreviousRig=w.window.HeroRig;vm.runInContext(rig,w,{filename:'rig.js'});
 for(const f of ['source/npc-rig.js','source/motion.js'])vm.runInContext(sharedSources[f],w,{filename:f});
 return w.window;
}
const current=load(rigSource),before=load(baselineSource),H=current.HeroRig,A={};
for(const [key,meta] of Object.entries(current.ASSET_MANIFEST).filter(([k])=>/^(rig_|dir_|npc_)/.test(k))){
 const im=new Image();im.src=fs.readFileSync(path.join(root,meta.src));await im.decode();A[key]=im;
}
const actions=['idle','walk','run','wave','reach','read'];
const round=n=>Math.round(n*1e6)/1e6;
const checks=[],failures=[];
const check=(name,pass,detail={})=>{checks.push({name,pass,...detail});if(!pass)failures.push({name,...detail});};
function bounds(ctx,w,h,alpha=1,y0=0,y1=h-1){
 const pixels=ctx.getImageData(0,0,w,h).data;let left=w,top=h,right=-1,bottom=-1,count=0;
 for(let y=Math.max(0,y0);y<=Math.min(h-1,y1);y++)for(let x=0;x<w;x++)if(pixels[(y*w+x)*4+3]>=alpha){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);count++;}
 return count?{left,top,right,bottom,width:right-left+1,height:bottom-top+1,pixels:count}:null;
}
function validPose(p){
 return Object.values(p.bones).every(b=>Number.isFinite(b.x)&&Number.isFinite(b.y))&&
  Object.values(p.gait3d.points).every(q=>[q.l,q.f,q.z].every(Number.isFinite))&&
  p.contacts.every(q=>[q.x,q.y,q.sole.x,q.sole.y].every(Number.isFinite));
}
const cv=createCanvas(340,310),c=cv.getContext('2d');
let frames=0,emptyFrames=0,clippedFrames=0,invalidPoses=0,minEdgeClearance=Infinity;
const badFrames=[];
for(const direction of H.directions)for(const action of actions)for(let i=0;i<24;i++){
 const p=H.pose(170,260,185,i/12,{direction,walk:action==='walk'||action==='run',gait:action==='run'?'run':'walk',mode:action,phase:i/24});
 if(!validPose(p)){invalidPoses++;badFrames.push({direction,action,phase:i/24,type:'nonfinite'});continue;}
 c.clearRect(0,0,340,310);H.draw(c,A,p);frames++;
 const bb=bounds(c,340,310);
 if(!bb){emptyFrames++;badFrames.push({direction,action,phase:i/24,type:'empty'});continue;}
 const margin=Math.min(bb.left,bb.top,339-bb.right,309-bb.bottom);minEdgeClearance=Math.min(minEdgeClearance,margin);
 if(margin<=0){clippedFrames++;badFrames.push({direction,action,phase:i/24,type:'canvas-edge',bounds:bb});}
}
check('1152 frames rendered',frames===1152,{frames});
check('Finite projected and anatomical joints',invalidPoses===0,{invalidPoses});
check('Nonempty rendered frames',emptyFrames===0,{emptyFrames});
check('No painted pixels touch any canvas edge',clippedFrames===0,{clippedFrames,minEdgeClearance});

// Same NPC assets, adapters and sampled poses; only the rig snapshot differs.
const oldCV=createCanvas(340,310),oc=oldCV.getContext('2d');let npcCases=0;
const changedNPC=[];
for(const npc of ['ahe','guyan','xiaolan','xiaomai'])for(const direction of H.directions)for(const action of ['idle','walk','run','read']){
 const o={npc,direction,action,phase:.37},pa=current.NPCMotion.pose(170,260,185,.7,o),pb=before.NPCMotion.pose(170,260,185,.7,o);
 c.clearRect(0,0,340,310);oc.clearRect(0,0,340,310);current.NPCMotion.draw(c,A,pa);before.NPCMotion.draw(oc,A,pb);
 if(!Buffer.from(c.getImageData(0,0,340,310).data).equals(Buffer.from(oc.getImageData(0,0,340,310).data)))changedNPC.push({npc,direction,action});
 npcCases++;
}
check('128 NPC samples byte-identical to the V5 rig snapshot',npcCases===128&&changedNPC.length===0,{npcCases,changedNPC});

const mod=n=>(n%1+1)%1;
const distance3=(a,b)=>Math.hypot(a.l-b.l,a.f-b.f,a.z-b.z);
const reflect=q=>({l:-q.l,f:q.f,z:q.z});
const options=(gait,direction,phase)=>({direction,walk:true,gait,mode:gait,phase});
const gaitReports=[];
for(const gait of ['walk','run'])for(const direction of H.directions){
 let minSupport=2,maxSupport=0,flightSamples=0,positiveFlightSamples=0,maxPlantedLift=0,maxHalfCycleSymmetry=0,maxSupportFootSlip=0;
 let maxLoopDelta=0,maxTransitionDelta=0,maxBoundaryVelocityDelta=0,last=null;
 let minKnee=Infinity,maxKnee=0,minHip=Infinity,maxHip=-Infinity;
 const samples=240;
 for(let i=0;i<samples;i++){
  const phase=i/samples,p=H.pose(0,0,185,0,options(gait,direction,phase)),g=p.gait3d;
  assert(validPose(p),'nonfinite gait measurement pose');
  const support=g.legs.filter(l=>l.planted).length;minSupport=Math.min(minSupport,support);maxSupport=Math.max(maxSupport,support);
  if(support===0){flightSamples++;if(g.legs.every(l=>l.ankle.z-g.ankleHeight>1e-6))positiveFlightSamples++;}
  for(const leg of g.legs){
   if(leg.planted)maxPlantedLift=Math.max(maxPlantedLift,Math.abs(leg.ankle.z-g.ankleHeight));
   const a=distance3(leg.hip,leg.knee),b=distance3(leg.knee,leg.ankle),d=distance3(leg.hip,leg.ankle);
   const flex=180-Math.acos(Math.max(-1,Math.min(1,(a*a+b*b-d*d)/(2*a*b))))*180/Math.PI;
   minKnee=Math.min(minKnee,flex);maxKnee=Math.max(maxKnee,flex);
  }
  minHip=Math.min(minHip,g.points.pelvis.z);maxHip=Math.max(maxHip,g.points.pelvis.z);
  // Anatomical symmetry after half a stride, before asymmetric view artwork.
  const opposite=H.pose(0,0,185,0,options(gait,direction,phase+.5)).gait3d;
  for(const side of ['far','near'])for(const joint of ['hip','shin','foot','shoulder','forearm','hand']){
   const other=side==='far'?'near':'far';
   maxHalfCycleSymmetry=Math.max(maxHalfCycleSymmetry,distance3(g.points[joint+'_'+side],reflect(opposite.points[joint+'_'+other])));
  }
  // Move the root by one stride per cycle. A planted world-space sole must
  // stay still while that same contact is active; in-place feet should slide.
  const x=g.stride*phase*Math.sin(g.heading),y=g.stride*phase*Math.cos(g.heading)*.5;
  const moving=H.pose(x,y,185,0,options(gait,direction,phase));
  if(last)for(let j=0;j<2;j++)if(moving.contacts[j].planted&&last.contacts[j].planted&&Math.floor(moving.gait3d.phase+j*.5)===Math.floor(last.gait3d.phase+j*.5)){
   const a=moving.contacts[j].sole,b=last.contacts[j].sole;maxSupportFootSlip=Math.max(maxSupportFootSlip,Math.hypot(a.x-b.x,a.y-b.y));
  }
  last=moving;
 }
 // C0 continuity at contact/swing transitions and cycle wrap. Derivative
 // changes are reported, not confused with a subjective smooth-motion score.
 const stance=gait==='run'?.34:.62,eps=1e-6;
 for(const boundary of [0,stance,.5,mod(stance+.5)]){
  const a=H.pose(0,0,185,0,options(gait,direction,boundary-eps)).gait3d.points;
  const z=H.pose(0,0,185,0,options(gait,direction,boundary)).gait3d.points;
  const b=H.pose(0,0,185,0,options(gait,direction,boundary+eps)).gait3d.points;
  for(const name of Object.keys(a)){
   const delta=distance3(a[name],b[name]);maxTransitionDelta=Math.max(maxTransitionDelta,delta);if(boundary===0)maxLoopDelta=Math.max(maxLoopDelta,delta);
   const av={l:(z[name].l-a[name].l)/eps,f:(z[name].f-a[name].f)/eps,z:(z[name].z-a[name].z)/eps};
   const bv={l:(b[name].l-z[name].l)/eps,f:(b[name].f-z[name].f)/eps,z:(b[name].z-z[name].z)/eps};
   maxBoundaryVelocityDelta=Math.max(maxBoundaryVelocityDelta,distance3(av,bv));
  }
 }
 const report={gait,direction,samples,minSupport,maxSupport,flightSamples,positiveFlightSamples,maxPlantedLift,maxHalfCycleSymmetry,maxSupportFootSlip,maxLoopDelta,maxTransitionDelta,maxBoundaryVelocityDelta,minKnee,maxKnee,minHip,maxHip};
 gaitReports.push(report);
}
check('Walk always has at least one planted foot',gaitReports.filter(r=>r.gait==='walk').every(r=>r.minSupport>=1));
check('Run has both support and positive-clearance flight phases in every direction',gaitReports.filter(r=>r.gait==='run').every(r=>r.maxSupport>=1&&r.positiveFlightSamples>0));
check('Planted foot lift remains at ground level',gaitReports.every(r=>r.maxPlantedLift<1e-8),{maxError:Math.max(...gaitReports.map(r=>r.maxPlantedLift))});
check('Left/right anatomical trajectory symmetry at half-cycle',gaitReports.every(r=>r.maxHalfCycleSymmetry<1e-7),{maxError:Math.max(...gaitReports.map(r=>r.maxHalfCycleSymmetry))});
check('Stride-clock translation keeps support soles fixed',gaitReports.every(r=>r.maxSupportFootSlip<1e-7),{maxError:Math.max(...gaitReports.map(r=>r.maxSupportFootSlip))});
check('No position discontinuity at cycle and support-phase boundaries',gaitReports.every(r=>r.maxTransitionDelta<.01),{phaseEpsilon:1e-6,maxDelta:Math.max(...gaitReports.map(r=>r.maxTransitionDelta))});

const measureCanvas=createCanvas(640,640),mc=measureCanvas.getContext('2d');
const headCanvas=createCanvas(640,640),hc=headCanvas.getContext('2d');
const bodyCanvas=createCanvas(640,640),bc=bodyCanvas.getContext('2d');
const silhouette=[];
for(const direction of ['S','SE','E','NE','N']){
 const p=H.pose(320,570,370,0,{direction});
 mc.clearRect(0,0,640,640);hc.clearRect(0,0,640,640);bc.clearRect(0,0,640,640);
 H.draw(mc,A,p);H.draw(hc,A,p,'head');H.draw(bc,A,p,'body');
 const full=bounds(mc,640,640,128),head=bounds(hc,640,640,128),body=bounds(bc,640,640,128);
 assert(full&&head&&body,'missing visible measurement layer');
 const shoeBandTop=full.bottom-Math.round(full.height*.15)+1;
 const shoeBand=bounds(mc,640,640,128,shoeBandTop,full.bottom);
 const widthsAt=Object.fromEntries([.45,.55,.65,.75,.85,.95].map(f=>{
  const y=Math.round(full.top+f*(full.height-1)),bb=bounds(mc,640,640,128,y-1,y+1);
  return [String(Math.round(f*100)),bb?bb.width:0];
 }));
 silhouette.push({direction,nominalHeight:370,full,headLayer:head,bodyLayerIncludingBackpack:body,headHeightOverTotal:round(head.height/full.height),bodyLayerWidthOverTotal:round(body.width/full.height),footwearBand:{definition:'Bottom 15 percent of full alpha silhouette; includes cuffs and is not semantic shoe segmentation',top:shoeBandTop,bounds:shoeBand,widthOverTotal:round(shoeBand.width/full.height)},silhouetteWidthsAtPercentHeight:widthsAt});
 fs.writeFileSync(path.join(out,'silhouette-'+direction+'.png'),measureCanvas.toBuffer('image/png'));
}
const sourceChangedDuringRun=sha(read('source/rig.js'))!==sha(rigSource);
const result={
 passed:failures.length===0,rigVersion:H.version,rigSha256:sha(rigSource),baselineRigSha256:sha(baselineSource),sourceChangedDuringRun,
 scope:'Current hero renderer and motion structure; NPC regression against V5. No automated reference likeness or natural-motion verdict.',
 frames,npcCases,checks,failures,badFrames,gaitReports,silhouette,
 measurementNotes:['Alpha bounds use opacity >=128 for silhouette statistics, >=1 for clipping checks.','Head is the actual rendered head layer, not the head bone or configured asset height.','Body layer includes the integrated backpack. Footwear band is a geometric bottom band, not isolated shoe pixels.','No historic wrist-height, head-ratio or limb-length threshold is reused.','Screenshots, complete animation loops and judgement against the approved reference remain required.'],
 generatedAt:new Date().toISOString()
};
fs.writeFileSync(path.join(out,'hero-v6.json'),JSON.stringify(result,null,2));
console.log(JSON.stringify({passed:result.passed,rigVersion:H.version,rigSha256:result.rigSha256,sourceChangedDuringRun,frames,npcCases,checks,report:'work/hero-v6/acceptance/hero-v6.json',silhouette:silhouette.map(s=>({direction:s.direction,totalHeight:s.full.height,headHeightRatio:s.headHeightOverTotal,footwearBandWidthRatio:s.footwearBand.widthOverTotal}))},null,2));
if(!result.passed)process.exitCode=1;
