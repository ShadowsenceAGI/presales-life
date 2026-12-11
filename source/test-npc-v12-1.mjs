import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {root,createCanvas,makeRuntime,loadArt,poseOptions,people,directions,inputFiles} from './render-npc-v12-1.mjs';

const out=path.join(root,'work/npc-v12-1/qa');fs.mkdirSync(out,{recursive:true});
const W=makeRuntime(),B=makeRuntime(true),N=W.NPCRig,H=W.HeroRig,files=inputFiles(W);
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex');
const inputHashes=Object.fromEntries(files.map(f=>[f,hash(f)]));
const A=await loadArt(W.ASSET_MANIFEST),oldA=await loadArt(B.ASSET_MANIFEST);
const checks=[];
function demand(ok,message,detail){if(!ok){const e=Error(message);e.detail=detail;throw e;}}
async function check(name,fn){try{const detail=await fn();checks.push({name,pass:true,detail});console.log('PASS '+name);}catch(error){checks.push({name,pass:false,error:error.message,detail:error.detail});console.log('FAIL '+name+': '+error.message);}}
const d3=(a,b)=>Math.hypot(a.l-b.l,a.f-b.f,a.z-b.z),d2=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),screen=(p,q)=>({x:p.x+q.x*p.scale,y:p.y+q.y*p.scale});
const cv=createCanvas(320,320),ctx=cv.getContext('2d'),oldCv=createCanvas(320,320),oldCtx=oldCv.getContext('2d');
function pixels(c,rig,art,options,t=2){c.resetTransform();c.clearRect(0,0,320,320);const p=rig.pose(160,278,185,t,options);rig.draw(c,art,p);return {pose:p,data:c.getImageData(0,0,320,320).data};}
function compare(options,rig,oldRig){const current=pixels(ctx,rig,A,options),before=pixels(oldCtx,oldRig,oldA,options);let different=0;for(let i=0;i<current.data.length;i++)if(current.data[i]!==before.data[i])different++;return different;}

await check('Three unchanged NPC idle identities match V12; Ahe redesign is excluded',()=>{
 let frames=0;for(const [id]of people.filter(([id])=>id!=='ahe'))for(const dir of directions)for(const phase of [0,.2,.5,.75]){const different=compare(poseOptions(id,'idle',dir,phase),N,B.NPCRig);demand(!different,'NPC idle pixels changed',{id,dir,phase,different});frames++;}return {frames,differentChannels:0};
});
await check('All eight rendered hip roots equal original anatomical hips plus coherent body drop',()=>{
 let samples=0,maxHipError=0,maxAnatomicalShift=0,maxVisibleRootError=0;
 for(const [id]of people)for(const direction of directions)for(const action of ['walk','run'])for(const time of [.03,.12,.24,2])for(let i=0;i<32;i++){
  const p=N.pose(160,278,185,time,poseOptions(id,action,direction,i/32));demand(p.npc11?.chains?.length===2,'Missing updated leg binding',{id,direction,action,time});
  for(const chain of p.npc11.chains){const original=p.gait3d.project(chain.leg.hip),expected={x:original.x,y:original.y+p.npc11.drop},actual=p.bones['thigh_'+chain.leg.side],shifted={...chain.leg.hip,z:chain.leg.hip.z-p.npc11.drop};maxHipError=Math.max(maxHipError,d2(expected,actual));maxAnatomicalShift=Math.max(maxAnatomicalShift,d3(chain.hip,shifted));maxVisibleRootError=Math.max(maxVisibleRootError,d2(actual,chain.visibleRoot));samples++;}
 }
 const detail={samples,maxHipError,maxAnatomicalShift,maxVisibleRootError};demand(Math.max(maxHipError,maxAnatomicalShift,maxVisibleRootError)<1e-6,'Shoe registration still moves a hip away from the waist',detail);return detail;
});
await check('Hero V10 idle, locomotion and interactions remain pixel-identical',()=>{
 let frames=0;for(const action of ['idle','walk','run','wave','reach','read'])for(const dir of directions)for(let i=0;i<8;i++){const o=poseOptions(undefined,action,dir,i/8);const different=compare(o,H,B.HeroRig);demand(!different,'Hero pixels changed',{action,dir,phase:i/8,different});frames++;}return {frames,differentChannels:0};
});
await check('New NPC movement is active, finite, fixed-bone and cyclic',()=>{
 let samples=0,maxBoneError=0,maxLoopError=0,maxProjectionError=0,maxDelta=0,clamped=0,worstDelta;
 for(const [id]of people)for(const dir of directions)for(const action of ['walk','run']){let first,last;for(let i=0;i<=240;i++){
  const phase=i/240,p=N.pose(0,0,185,2,poseOptions(id,action,dir,phase));demand(p.npc11?.chains?.length===2,'Moving pose did not dispatch into NPC V11',{id,dir,action,phase});
  const values=[];for(const chain of p.npc11.chains){
   for(const point of [chain.hip,chain.knee,chain.ankle])for(const v of Object.values(point))demand(Number.isFinite(v),'Non-finite NPC leg value',{id,dir,action,phase,point});
   maxBoneError=Math.max(maxBoneError,Math.abs(d3(chain.hip,chain.knee)-p.npc.profile.upperLeg),Math.abs(d3(chain.knee,chain.ankle)-p.npc.profile.lowerLeg));if(chain.clamped)clamped++;
   for(const [name,key]of [['thigh','hip'],['shin','knee'],['foot','ankle']]){const projected=p.gait3d.project(chain[key]),actual=p.bones[name+'_'+chain.leg.side];maxProjectionError=Math.max(maxProjectionError,d2(projected,actual));values.push(actual);}
  }
  if(!first)first=values.map(v=>({...v}));if(last)values.forEach((v,j)=>{const delta=d2(v,last[j]);if(delta>maxDelta){maxDelta=delta;worstDelta={id,dir,action,phase,j,delta};}});if(i===240)values.forEach((v,j)=>maxLoopError=Math.max(maxLoopError,d2(v,first[j])));last=values.map(v=>({...v}));samples++;
 }}const detail={samples,maxBoneError,maxLoopError,maxProjectionError,maxDelta,clamped,worstDelta};demand(maxBoneError<1e-6&&maxLoopError<1e-6&&maxProjectionError<1e-6&&clamped===0,'Bone, loop or projection mismatch',detail);return detail;
});

// Capture the Canvas calls the normal public draw function really issues.
// Source landmarks are projected through observed drawImage rectangles and CTMs.
// The footprint checks do not substitute the renderer's claimed matrices.
const traceCv=createCanvas(320,320),traceContext=traceCv.getContext('2d');
const cropEqual=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
function drawnShoes(p){
 const sheet=A['rig_npc11_'+p.npc.cfg.id+'_shoes'],entries=Object.entries(W.NPC11_ATTACHMENTS.characters[p.npc.cfg.id].views).flatMap(([view,v])=>Object.entries(v.attachments).map(([state,meta])=>({view,state,meta}))),records=[],groups=[],stack=[];let clips=[],pathPoints=[],depth=0,active=null;
 traceContext.resetTransform();traceContext.clearRect(0,0,320,320);
 const projected=(x,y)=>{const m=traceContext.getTransform();return{x:m.a*x+m.c*y+m.e,y:m.b*x+m.d*y+m.f};};
 const inside=(pt,polygon)=>{let sign=0;for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length],z=(b.x-a.x)*(pt.y-a.y)-(b.y-a.y)*(pt.x-a.x);if(Math.abs(z)<1e-5)continue;if(sign&&Math.sign(z)!==sign)return false;sign=Math.sign(z);}return true;};
 const proxy=new Proxy(traceContext,{get(target,prop){
  if(prop==='save')return()=>{stack.push(clips);depth++;target.save();};
  if(prop==='restore')return()=>{target.restore();clips=stack.pop()||[];depth--;if(active&&depth<active.rootDepth)active=null;};
  if(prop==='beginPath')return()=>{pathPoints=[];target.beginPath();};
  if(prop==='moveTo'||prop==='lineTo')return(x,y)=>{pathPoints.push(projected(x,y));target[prop](x,y);};
  if(prop==='clip')return(...args)=>{clips=[...clips,pathPoints.slice()];target.clip(...args);};
  if(prop==='drawImage')return(im,...args)=>{
   if(im===sheet){const m=target.getTransform(),crop=args.slice(0,4),found=entries.find(e=>cropEqual(e.meta.crop,crop));assert(found,'Observed shoe crop is not in metadata');const[sx,sy,sw,sh,dx,dy,dw,dh]=args;
    const map=point=>{const x=dx+(point[0]-sx)*dw/sw,y=dy+(point[1]-sy)*dh/sh;return{x:m.a*x+m.c*y+m.e,y:m.b*x+m.d*y+m.f};};
    if(!active){const a=found.meta,hx=(a.heel[0]-a.pivot[0])*a.unit,hy=(a.heel[1]-a.pivot[1])*a.unit,tx=(a.toe[0]-a.pivot[0])*a.unit,ty=(a.toe[1]-a.pivot[1])*a.unit,isWarp=Math.abs(hx*ty-tx*hy)<=.05;active={rootDepth:depth-(isWarp?1:0),records:[]};groups.push(active);}const record={...found,crop,map,clips:clips.map(a=>a.slice()),alpha:target.globalAlpha};records.push(record);active.records.push(record);
   }return target.drawImage(im,...args);
  };
  const v=Reflect.get(target,prop,target);return typeof v==='function'?v.bind(target):v;
 },set(target,prop,value){return Reflect.set(target,prop,value,target);}});
 N.draw(proxy,A,p);
 // Ahe repaints a small, additionally clipped collar patch after the stocking.
 // Full-shoe landmarks belong to the base draw; the lip mask intentionally
 // excludes heel/toe. Keep it separate from whole-shoe landmark reconstruction.
 const shapes=groups.filter(group=>{const a=group.records[0].meta,hx=(a.heel[0]-a.pivot[0])*a.unit,hy=(a.heel[1]-a.pivot[1])*a.unit,tx=(a.toe[0]-a.pivot[0])*a.unit,ty=(a.toe[1]-a.pivot[1])*a.unit,baseClips=Math.abs(hx*ty-tx*hy)<=.05?1:0;return group.records.some(r=>r.clips.length===baseClips);}).map(group=>{
  const first=group.records[0],points={};
  if(group.records.some(r=>r.clips.length)){
   const rows=[];for(const record of group.records){const x=first.meta.pivot[0],q0=record.map([x,0]),q1=record.map([x,1]),slope=q1.y-q0.y,intercept=q0.y,last=rows.at(-1);if(last&&Math.abs(last.slope-slope)<1e-8&&Math.abs(last.intercept-intercept)<1e-5)last.records.push(record);else rows.push({slope,intercept,records:[record]});}
   const boundaries=[first.crop[1]];for(let n=1;n<rows.length;n++){const a=rows[n-1],b=rows[n],den=a.slope-b.slope;demand(Math.abs(den)>1e-10,'Cannot recover source strip boundary',{a,b});boundaries.push((b.intercept-a.intercept)/den);}boundaries.push(first.crop[1]+first.crop[3]);
   for(let n=0;n<rows.length;n++)for(const record of rows[n].records)record.sourceYRange=[boundaries[n],boundaries[n+1]];
  }
  for(const key of ['ankle','heel','toe']){const source=first.meta[key==='ankle'?'pivot':key],candidates=group.records.map(record=>({record,point:record.map(source)})).filter(({record,point})=>(!record.sourceYRange||(source[1]>=record.sourceYRange[0]-.1&&source[1]<=record.sourceYRange[1]+.1))&&record.clips.every(poly=>inside(point,poly)));demand(candidates.length,'No actual drawn source strip contains landmark',{id:p.npc.cfg.id,view:first.view,state:first.state,key});points[key]=candidates[0].point;for(const candidate of candidates)demand(d2(candidate.point,points[key])<.01,'Adjacent drawn strips disagree on landmark',{});}
  return{...first,...points,drawCount:group.records.length};
 });
 const used=new Set();return p.npc11.chains.map(chain=>{const ankle=screen(p,p.bones['foot_'+chain.leg.side]);let index=-1,nearest=Infinity;shapes.forEach((shape,i)=>{const delta=d2(shape.ankle,ankle);if(!used.has(i)&&delta<nearest){nearest=delta;index=i;}});demand(index>=0,'Leg has no actual drawn shoe',{id:p.npc.cfg.id});used.add(index);return{...shapes[index],chain,ankleError:nearest};});
}

await check('Actual shoe atlas draw calls match recorded ankle, heel, toe and authored view',()=>{
 let samples=0,maxAnkleError=0,maxHeelError=0,maxToeError=0,maxContactError=0,maxRegistrationError=0,drawCalls=0;const states=new Set(),views=new Set();
 for(const [id]of people)for(const dir of directions)for(const action of ['walk','run'])for(let i=0;i<32;i++){
  const p=N.pose(160,278,185,2,poseOptions(id,action,dir,i/32));assert(p.npc11);
  for(const actual of drawnShoes(p)){
   const chain=actual.chain,F=chain.artFlip,q=p.bones['foot_'+chain.leg.side],heel=screen(p,{x:q.x+chain.shoe.heel.x*F,y:q.y+chain.shoe.heel.y}),toe=screen(p,{x:q.x+chain.shoe.toe.x*F,y:q.y+chain.shoe.toe.y});
   // Recover sole registration from authored flat pixels, independently of
   // the runtime's offset and restShift fields. The correction belongs to
   // the shoe contact, never to the anatomical hip.
   const flat=W.NPC11_ATTACHMENTS.characters[id].views[chain.artView].attachments.flat,center=[(flat.heel[0]+flat.toe[0])/2,(flat.heel[1]+flat.toe[1])/2],ground=p.gait3d.project(chain.leg.ankle),anchor=chain.shoe.anchor;
   const registration=-(flat.pivot[0]-center[0])*flat.unit*F,expectedContact=screen(p,{x:ground.x+(flat[anchor][0]-flat.pivot[0])*flat.unit*F,y:ground.y+p.npc.profile.ankle+(flat[anchor][1]-center[1])*flat.unit});
   maxRegistrationError=Math.max(maxRegistrationError,Math.abs(chain.restShift.x-registration),Math.abs(chain.restShift.y));
   // Only a loaded foot is constrained to a ground support. During recovery
   // both shoe surfaces rotate freely; testing its toe as planted would reject
   // the intentional swing. Ankle/heel/toe draw accuracy is still checked at
   // EVERY phase below, including the airborne frames.
   if(chain.leg.u<p.gait3d.stance)maxContactError=Math.max(maxContactError,d2(actual[anchor],expectedContact));
   maxAnkleError=Math.max(maxAnkleError,actual.ankleError);maxHeelError=Math.max(maxHeelError,d2(actual.heel,heel));maxToeError=Math.max(maxToeError,d2(actual.toe,toe));drawCalls+=actual.drawCount;states.add(actual.state);views.add(actual.view);demand(actual.view===chain.artView,'Shoe draw uses wrong view',{id,dir,action,phase:i/32,view:actual.view});samples++;
  }
 }
 const detail={samples,drawCalls,maxAnkleError,maxHeelError,maxToeError,maxContactError,maxRegistrationError,views:[...views],states:[...states]};demand(Math.max(maxAnkleError,maxHeelError,maxToeError,maxContactError,maxRegistrationError)<.01,'Drawn shoe landmarks or sole registration differ from actual ground contacts',detail);return detail;
});
await check('Actual waist-to-thigh pixels stay joined around both anatomical hip roots',()=>{
 let frames=0,minSeamAlpha=255;const weak=[];
 for(const [id]of people)for(const direction of directions)for(const action of ['walk','run'])for(let i=0;i<16;i++){
  const {pose:p}=pixels(ctx,N,A,poseOptions(id,action,direction,i/16));
  for(const chain of p.npc11.chains){const rootPoint=screen(p,p.bones['thigh_'+chain.leg.side]);for(let offset=-4;offset<=4;offset++){
   const x=Math.round(rootPoint.x),y=Math.round(rootPoint.y+offset*p.scale),pixel=ctx.getImageData(x-1,y-1,3,3).data;let alpha=0;for(let j=3;j<pixel.length;j+=4)alpha=Math.max(alpha,pixel[j]);minSeamAlpha=Math.min(minSeamAlpha,alpha);
   if(alpha<180){const info={id,direction,action,phase:i/16,side:chain.leg.side,offset,alpha,rootPoint};weak.push(info);if(weak.length===1)fs.writeFileSync(path.join(out,'npc-v12-1-hip-seam-failure.png'),cv.toBuffer('image/png'));}
  }}frames++;
 }
 const detail={frames,minSeamAlpha,weak:weak.slice(0,12),weakCount:weak.length,scope:'Observed opaque connection within 4 design pixels above and below the actual hip root; silhouette quality is reviewed in waist-join contact sheets.'};demand(!weak.length,'Transparent gap at an actual waist/leg seam',detail);return detail;
});
await check('Actual NPC rendered pixels remain inside preview bounds at both viewing sizes',()=>{
 let frames=0,minMargin=Infinity,minimumOpaque=Infinity;const bounds=[];
 for(const height of [185,75]){const w=height===185?220:110,h=height===185?265:134,y=height===185?234:111,canvas=createCanvas(w,h),c=canvas.getContext('2d');
  for(const [id]of people)for(const direction of directions)for(const action of ['walk','run'])for(let i=0;i<16;i++){
   c.resetTransform();c.clearRect(0,0,w,h);const p=N.pose(w/2,y,height,2,poseOptions(id,action,direction,i/16));N.draw(c,A,p);const data=c.getImageData(0,0,w,h).data;let x0=w,x1=-1,y0=h,y1=-1,count=0;
   for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++)if(data[(yy*w+xx)*4+3]>8){x0=Math.min(x0,xx);x1=Math.max(x1,xx);y0=Math.min(y0,yy);y1=Math.max(y1,yy);count++;}
   const margin=Math.min(x0,y0,w-1-x1,h-1-y1);demand(count>height*height*.07&&margin>0,'Rendered character is empty or clipped',{id,direction,action,phase:i/16,height,count,bounds:[x0,y0,x1,y1],margin});minMargin=Math.min(minMargin,margin);minimumOpaque=Math.min(minimumOpaque,count);if(i===0&&direction==='SE'&&action==='walk')bounds.push({id,height,bounds:[x0,y0,x1,y1]});frames++;
  }
 }return {frames,minMargin,minimumOpaque,bounds};
});
await check('Independent complete sleeves draw behind torso in lateral and oblique views',()=>{
 let frames=0;for(const [id]of people)for(const dir of ['SE','E','NE','SW','W','NW'])for(const action of ['walk','run'])for(const phase of [0,.25,.5,.75]){
  const p=N.pose(160,278,185,2,poseOptions(id,action,dir,phase)),calls=[],c=ctx;ctx.clearRect(0,0,320,320);
  const proxy=new Proxy(c,{get(target,prop){if(prop==='drawImage')return(im,...args)=>{calls.push({im,args});return target.drawImage(im,...args);};const v=Reflect.get(target,prop,target);return typeof v==='function'?v.bind(target):v;},set(target,prop,value){return Reflect.set(target,prop,value,target);}});
  N.draw(proxy,A,p);const state=action==='run'?'bent':'relaxed',view=p.gait3d.view,ahe=id==='ahe',arm=A[ahe?'rig_npc12_ahe_outfit':'rig_npc11_arms_'+state],torso=A[ahe?'rig_npc12_ahe_outfit':'npc_body_'+id+'_'+view],shoe=A['rig_npc11_'+id+'_shoes'];
  const armCrop=ahe?W.NPC12_AHE.arms[state][view].crop:W.NPC11_ATTACHMENTS.arms[state].characters[id][view].crop,bodyCrop=ahe?W.NPC12_AHE.body[view].crop:null;
  const armIndex=calls.findIndex(q=>q.im===arm&&cropEqual(q.args.slice(0,4),armCrop)),bodyIndex=calls.findIndex(q=>q.im===torso&&(!bodyCrop||cropEqual(q.args.slice(0,4),bodyCrop))),shoeIndex=calls.findIndex(q=>q.im===shoe);
  demand(armIndex>=0&&bodyIndex>=0&&armIndex<bodyIndex&&armIndex<shoeIndex,'Far sleeve is missing or drawn above legs/body',{id,dir,action,phase,armIndex,bodyIndex,shoeIndex});frames++;
 }return {frames};
});
const unchangedInputs=Object.fromEntries(files.map(f=>[f,inputHashes[f]===hash(f)]));
const output={createdAt:new Date().toISOString(),version:N.version,passed:checks.filter(c=>c.pass).length,failed:checks.filter(c=>!c.pass).length,inputHashes,unchangedInputs,checks,limitations:'Actual pixels and normal Canvas draw calls are verified. These checks do not certify artistic appeal or live-browser playback. Source inputs are never modified by this test.'};
fs.writeFileSync(path.join(out,'test-runtime-checks.json'),JSON.stringify(output,null,2));console.log(JSON.stringify(output,null,2));if(output.failed||Object.values(unchangedInputs).includes(false))process.exitCode=1;

