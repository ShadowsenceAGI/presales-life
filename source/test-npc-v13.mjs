// Public-renderer acceptance for the V13 reconstruction. This script does not
// author assets or change the live rig; baseline is the approved V12.2 snapshot.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {root,createCanvas,loadArt,poseOptions,directions} from './render-npc-v12-1.mjs';

const out=path.join(root,'work/npc-v13/qa');fs.mkdirSync(out,{recursive:true});
const ids=['guyan','xiaolan','xiaomai'];
const checks=[];
const clean=x=>JSON.parse(JSON.stringify(x));
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex');
const sourceFiles=['assets/manifest.js','source/rig.js','source/npc-rig.js','source/motion.js','source/locomotion.js'];
const inputHashes=Object.fromEntries(sourceFiles.map(file=>[file,hash(file)]));
const demand=(condition,message,detail)=>{if(!condition){const error=new Error(message);error.detail=detail;throw error;}};
function runtime(baseline=false){
 const box={window:{},console};vm.createContext(box);
 const prefix=baseline?'work/npc-v13/baseline/':'source/';
 const files=[baseline?prefix+'manifest.js':'assets/manifest.js','source/rig-v32-reference.js',prefix+'rig.js',prefix+'npc-rig.js',prefix+'motion.js',prefix+'locomotion.js'];
 for(const file of files){if(file===prefix+'rig.js')box.window.PreviousRig=box.window.HeroRig;vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),box,{filename:file});}
 return box.window;
}
async function check(name,fn){try{checks.push({name,pass:true,...await fn()});}catch(error){checks.push({name,pass:false,error:error.message,...(error.detail?{detail:error.detail}:{})});}}
const W=runtime(),B=runtime(true),A=await loadArt(W.ASSET_MANIFEST),BA=await loadArt(B.ASSET_MANIFEST);
const cv=createCanvas(360,360),bc=createCanvas(360,360),ctx=cv.getContext('2d'),oldCtx=bc.getContext('2d');
function render(rig,art,c,options,t=2){c.resetTransform();c.clearRect(0,0,360,360);const p=rig.pose(180,315,185,t,options);rig.draw(c,art,p);return {p,pixels:Buffer.from(c.getImageData(0,0,360,360).data)};}
function samePixels(rig,oldRig,options,t=2){const current=render(rig,A,ctx,options,t),old=render(oldRig,BA,oldCtx,options,t);if(!current.pixels.equals(old.pixels)){let channels=0;for(let i=0;i<current.pixels.length;i++)if(current.pixels[i]!==old.pixels[i])channels++;return channels;}return 0;}
const d2=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),d3=(a,b)=>Math.hypot(a.l-b.l,a.f-b.f,a.z-b.z);

await check('approved-ahe-profile-and-assets',()=>{
 demand(JSON.stringify(W.HeroRig.getProfile('ahe'))===JSON.stringify(B.HeroRig.getProfile('ahe')),'Ahe profile changed');
 demand(JSON.stringify(W.HeroRig.getProfile('hero'))===JSON.stringify(B.HeroRig.getProfile('hero')),'Hero profile changed');
 for(const key of ['NPC12_AHE','NPC12_FAR_SE','NPC12_SHOE_RIMS'])demand(JSON.stringify(W[key])===JSON.stringify(B[key]),key+' changed');
 demand(JSON.stringify(W.NPC11_ATTACHMENTS.characters.ahe)===JSON.stringify(B.NPC11_ATTACHMENTS.characters.ahe),'Ahe shoe attachments changed');
 demand(W.NPC13_CHARACTERS&&ids.every(id=>W.NPC13_CHARACTERS[id]),'V13 metadata missing');
 demand(!W.NPC13_CHARACTERS.ahe,'Ahe should not be in the V13 reconstruction branch');
 return {lockedCharacters:['ahe','hero'],reconstructed:ids};
});
await check('ahe-eight-directions-pixel-lock',()=>{
 let frames=0;
 for(const action of ['idle','walk','run'])for(const direction of directions)for(let i=0;i<16;i++){
  const phase=i/16,o=poseOptions('ahe',action,direction,phase),difference=samePixels(W.NPCRig,B.NPCRig,o);
  demand(!difference,'Approved Ahe frame changed',{action,direction,phase,differentChannels:difference});frames++;
 }
 return {frames,differentChannels:0};
});
await check('ahe-work-actions-pixel-lock',()=>{
 let frames=0;
 for(const action of ['wave','read','carrybook','offerbook','point','think','celebrate'])for(const direction of directions)for(const t of [.1,.6,1.2,2.1]){
  const difference=samePixels(W.NPCMotion,B.NPCMotion,{npc:'ahe',action,direction},t);
  demand(!difference,'Approved Ahe work frame changed',{action,direction,t,differentChannels:difference});frames++;
 }
 return {frames,differentChannels:0};
});
await check('hero-eight-actions-eight-directions-pixel-lock',()=>{
 // Preserve the six actions from test-npc-v12-1 and add two existing legacy
 // interactions. wash/stretch are implemented by the preserved V3.2 renderer.
 const actions=['idle','walk','run','wave','reach','read','wash','stretch'];let frames=0;
 for(const action of actions)for(const direction of directions)for(let i=0;i<8;i++){
  const phase=i/8,o=poseOptions(undefined,action,direction,phase),difference=samePixels(W.HeroRig,B.HeroRig,o,i/8*2.8);
  demand(!difference,'Hero frame changed',{action,direction,phase,differentChannels:difference});frames++;
 }
 return {frames,actions,differentChannels:0};
});
await check('new-npcs-finite-fixed-bone-and-loop',()=>{
 let samples=0,legChains=0,armChains=0,maxBoneError=0,maxArmProjectionError=0,maxLegProjectionError=0,maxLoopError=0,clamped=0;
 for(const id of ids)for(const direction of directions)for(const action of ['idle','walk','run']){
  let first;
  for(let i=0;i<=32;i++){
   const phase=i/32,p=W.NPCRig.pose(0,0,185,2,poseOptions(id,action,direction,phase)),g=p.gait3d,profile=p.npc.profile;
   for(const [name,q]of Object.entries(p.bones))demand(Number.isFinite(q.x)&&Number.isFinite(q.y),'Nonfinite bone',{id,direction,action,phase,name});
   const chains=p.npc11?.chains||g.legs;
   demand(chains.length===2,'Missing two leg chains',{id,direction,action});
   for(const chain of chains){
    for(const q of [chain.hip,chain.knee,chain.ankle])demand(['l','f','z'].every(k=>Number.isFinite(q[k])),'Nonfinite anatomical leg',{id,direction,action,phase});
    maxBoneError=Math.max(maxBoneError,Math.abs(d3(chain.hip,chain.knee)-profile.upperLeg),Math.abs(d3(chain.knee,chain.ankle)-profile.lowerLeg));
    if(chain.clamped)clamped++;
    const side=chain.leg?.side??chain.side;
    for(const [bone,point]of [['thigh','hip'],['shin','knee'],['foot','ankle']])maxLegProjectionError=Math.max(maxLegProjectionError,d2(g.project(chain[point]),p.bones[bone+'_'+side]));
    legChains++;
   }
   for(const arm of g.arms){
    const s=g.points['arm_'+arm.side],e=g.points['forearm_'+arm.side],w=g.points['hand_'+arm.side];
    demand([s,e,w].every(q=>q&&['l','f','z'].every(k=>Number.isFinite(q[k]))),'Nonfinite anatomical arm',{id,direction,action,phase,side:arm.side});
    maxBoneError=Math.max(maxBoneError,Math.abs(d3(s,e)-profile.upperArm),Math.abs(d3(e,w)-profile.forearm));
    // Garment registration translates the complete projected arm. Perspective
    // foreshortening is legitimate; compare projected segments, not 2D length
    // against the unprojected anatomical length.
    const ps=g.project(s),pe=g.project(e),pw=g.project(w),bs=p.bones['arm_'+arm.side],be=p.bones['forearm_'+arm.side],bw=p.bones['hand_'+arm.side];
    maxArmProjectionError=Math.max(maxArmProjectionError,Math.hypot((be.x-bs.x)-(pe.x-ps.x),(be.y-bs.y)-(pe.y-ps.y)),Math.hypot((bw.x-be.x)-(pw.x-pe.x),(bw.y-be.y)-(pw.y-pe.y)));armChains++;
   }
   if(i===0)first=clean(p.bones);if(i===32)for(const [name,q]of Object.entries(p.bones))maxLoopError=Math.max(maxLoopError,d2(q,first[name]));samples++;
  }
 }
 demand(maxBoneError<1e-6&&maxArmProjectionError<1e-6&&maxLegProjectionError<1e-6&&maxLoopError<1e-6&&clamped===0,'Bone, projection, loop or reach mismatch',{maxBoneError,maxArmProjectionError,maxLegProjectionError,maxLoopError,clamped});
 return {samples,legChains,armChains,maxBoneError,maxArmProjectionError,maxLegProjectionError,maxLoopError,clamped};
});

function attachments(data){
 const found=[];
 function visit(value,parts=[]){if(!value||typeof value!=='object')return;
  if(Array.isArray(value.crop)&&value.crop.length===4){
   const name=parts.join('.'),kind=parts.some(s=>/arms?|sleeves?/i.test(s))?'arm':parts.some(s=>/body|torso/i.test(s))?'body':null;
   if(kind)found.push({kind,path:name,crop:value.crop,meta:value});
  }
  for(const [key,child]of Object.entries(value))if(child&&typeof child==='object'&&!['crop','pivot','elbow','end','sockets'].includes(key))visit(child,[...parts,key]);
 }
 visit(data);return found;
}
const cropSame=(a,b)=>a.length===b.length&&a.every((n,i)=>Math.abs(n-b[i])<1e-8);
await check('complete-textured-body-and-both-arms-all-states',()=>{
 let frames=0,idleFrames=0,backGroups=0,frontGroups=0;const observed={};
 for(const id of ids){
  const key='rig_npc13_'+id+'_outfit',sheet=A[key],metas=attachments(W.NPC13_CHARACTERS?.[id]);
  demand(sheet,'V13 outfit did not load',{id,key});demand(metas.some(m=>m.kind==='body')&&metas.some(m=>m.kind==='arm'),'Body/arm crop metadata missing',{id});
  observed[id]=new Set();
  for(const direction of directions)for(const action of ['idle','walk','run'])for(let i=0;i<8;i++){
   const p=W.NPCRig.pose(180,315,185,2,poseOptions(id,action,direction,i/8)),calls=[];
   ctx.resetTransform();ctx.clearRect(0,0,360,360);
   const proxy=new Proxy(ctx,{get(target,k){if(k==='drawImage')return(im,...args)=>{calls.push({im,args});return target.drawImage(im,...args);};const v=target[k];return typeof v==='function'?v.bind(target):v;},set(target,k,v){target[k]=v;return true;}});
   W.NPCRig.draw(proxy,A,p);
   const groups=[];let previousSignature=null;
   for(let n=0;n<calls.length;n++){
    const call=calls[n];if(call.im!==sheet){previousSignature=null;continue;}
    demand(call.args.length===8,'V13 atlas draw must select an explicit crop',{id,direction,action,argCount:call.args.length});
    const crop=call.args.slice(0,4),matches=metas.filter(m=>cropSame(m.crop,crop));demand(matches.length,'Unregistered V13 crop drawn',{id,direction,action,crop});
    const kind=matches[0].kind;demand(matches.every(m=>m.kind===kind),'Crop ambiguous between arm and body',{id,crop});
    const signature=kind+':'+crop.join(',');if(signature!==previousSignature)groups.push({kind,crop,index:n,path:matches[0].path});previousSignature=signature;
    observed[id].add(matches[0].path);
   }
   const body=groups.find(g=>g.kind==='body');demand(body,'No V13 torso rendered',{id,direction,action,phase:i/8});
   const armGroups=groups.filter(g=>g.kind==='arm'),before=armGroups.filter(g=>g.index<body.index),after=armGroups.filter(g=>g.index>body.index);
   const expectedBack=p.gait3d.arms.filter(a=>a.layer==='back').length,expectedFront=2-expectedBack;
   demand(before.length===expectedBack&&after.length===expectedFront,'Textured arms missing, duplicated or in wrong depth order',{id,direction,action,phase:i/8,expectedBack,expectedFront,groups:groups.map(g=>({kind:g.kind,path:g.path,index:g.index}))});
   const state=action==='run'?'bent':'relaxed',pair=W.NPC13_CHARACTERS[id].arms[state][p.gait3d.view];
   demand(Array.isArray(pair)&&pair.length===2,'Missing individually authored near/far arm pair',{id,direction,action,state});
   for(const arm of p.gait3d.arms){const anatomicalIndex=arm.side==='far'?0:1,sourceIndex=p.gait3d.flip<0?1-anatomicalIndex:anatomicalIndex,expected=pair[sourceIndex];
    const selected=armGroups.filter(group=>cropSame(group.crop,expected.crop));
    demand(selected.length===1,'Wrong per-side directional attachment selected',{id,direction,action,side:arm.side,sourceIndex,expectedCrop:expected.crop,actualCrops:armGroups.map(g=>g.crop)});
    demand((selected[0].index<body.index)===(arm.layer==='back'),'Anatomical sleeve rendered in wrong layer',{id,direction,action,side:arm.side,layer:arm.layer});
   }
   demand(!calls.some(call=>call.im===A['npc_body_'+id+'_'+p.gait3d.view]),'Old torso/collar was redrawn over V13',{id,direction,action});
   backGroups+=before.length;frontGroups+=after.length;frames++;if(action==='idle')idleFrames++;
  }
 }
 return {frames,idleFrames,backGroups,frontGroups,observedAttachments:Object.fromEntries(Object.entries(observed).map(([id,v])=>[id,[...v].sort()]))};
});

await check('new-npcs-fit-real-preview-surfaces',()=>{
 // Render outside the intended card, then inspect all source pixels. Rendering
 // directly into the card would hide cut-off fingers/shoes and falsely pass.
 const surfaces=[{height:185,width:280,canvasHeight:265,baseline:234},{height:75,width:130,canvasHeight:134,baseline:111}],pad=96;
 const work={guyan:['tablet','point','think'],xiaolan:['repair','celebrate','wave'],xiaomai:['carrybox','scan','check']};
 let frames=0,workFrames=0;const margins={};
 for(const surface of surfaces){
  const {height,width,canvasHeight,baseline}=surface,w=width+pad*2,h=canvasHeight+pad*2,canvas=createCanvas(w,h),c=canvas.getContext('2d');
  const minimum={left:Infinity,right:Infinity,top:Infinity,bottom:Infinity};
  function inspect(id,action,direction,time,phase){
   c.resetTransform();c.clearRect(0,0,w,h);const walking=['idle','walk','run'].includes(action),rig=walking?W.NPCRig:W.NPCMotion,o=walking?poseOptions(id,action,direction,phase):{npc:id,action,direction};
   const p=rig.pose(pad+width/2,pad+baseline,height,time,o);rig.draw(c,A,p);
   for(const [name,q]of Object.entries(p.bones))demand(Number.isFinite(q.x)&&Number.isFinite(q.y),'Nonfinite work bone',{id,action,direction,time,name});
   const pixels=c.getImageData(0,0,w,h).data;let left=w,top=h,right=-1,bottom=-1;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(pixels[(y*w+x)*4+3]>8){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}
   demand(right>=left&&bottom>=top,'Character is empty',{id,action,direction,height});
   const box={left:left-pad,right:right-pad,top:top-pad,bottom:bottom-pad};
   demand(box.left>=0&&box.right<width&&box.top>=0&&box.bottom<canvasHeight,'Actual rendered character exceeds preview surface',{id,action,direction,height,time,phase,box,surface});
   minimum.left=Math.min(minimum.left,box.left);minimum.right=Math.min(minimum.right,width-1-box.right);minimum.top=Math.min(minimum.top,box.top);minimum.bottom=Math.min(minimum.bottom,canvasHeight-1-box.bottom);frames++;if(!walking)workFrames++;
  }
  for(const id of ids)for(const direction of directions){for(const action of ['idle','walk','run'])for(let i=0;i<8;i++)inspect(id,action,direction,2,i/8);for(const action of work[id])for(const time of [.1,.6,1.2,2.1])inspect(id,action,direction,time);}
  margins[height]=minimum;
 }
 return {frames,workFrames,surfaces,margins};
});

const sourceHashes=Object.fromEntries(sourceFiles.map(file=>[file,hash(file)]));
await check('runtime-inputs-stable-during-validation',()=>{const changed=sourceFiles.filter(file=>inputHashes[file]!==sourceHashes[file]);demand(!changed.length,'Runtime changed while this validation was running',{changed});return {files:sourceFiles.length};});
const report={passed:checks.every(c=>c.pass),version:W.NPCRig.version,baseline:'approved V12.2',checks,sourceHashes,inputHashes,note:'Pixel locks and actual public-renderer draw calls. New visual quality still requires contact-sheet and browser review.'};
fs.writeFileSync(path.join(out,'acceptance.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({passed:report.passed,version:report.version,checks:checks.map(({name,pass,frames,samples,error,detail})=>({name,pass,...(frames?{frames}:{}),...(samples?{samples}:{}),...(error?{error,detail}:{})})),report:'work/npc-v13/qa/acceptance.json'},null,2));
if(!report.passed)process.exitCode=1;
