// V13.3 independent read-only machine acceptance. Visual judgement is separate.
import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import crypto from 'node:crypto';
import {root,createCanvas,loadArt,poseOptions,directions} from './render-npc-v12-1.mjs';
const out=path.join(root,'work/npc-v13-3/qa');fs.mkdirSync(out,{recursive:true});
const ids=['ahe','guyan','xiaolan','xiaomai'],newIds=ids.slice(1),checks=[],clean=x=>JSON.parse(JSON.stringify(x));
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex'),sourceFiles=['assets/manifest.js','source/rig.js','source/npc-rig.js','source/motion.js','source/locomotion.js','source/npc-v13-3-pants.js','source/build-npc-v13-3.mjs','source/npc-v13-3-face-contours.json','source/author-npc-v13-3-face.mjs','assets/npc-v13-2/shoe-connections.json'],inputHashes=Object.fromEntries(sourceFiles.map(f=>[f,hash(f)]));
function demand(condition,message,detail){if(!condition){const e=Error(message);e.detail=detail;throw e;}}
async function check(name,fn){try{checks.push({name,pass:true,...await fn()});}catch(e){checks.push({name,pass:false,error:e.message,...(e.detail?{detail:e.detail}:{})});}}
function runtime(old=false){const box={window:{},console};vm.createContext(box);const prefix=old?'work/npc-v13-3/baseline/':'source/';for(const f of [old?prefix+'manifest.js':'assets/manifest.js','source/rig-v32-reference.js',prefix+'rig.js',prefix+'npc-rig.js',prefix+'motion.js',prefix+'locomotion.js']){if(f===prefix+'rig.js')box.window.PreviousRig=box.window.HeroRig;vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),box,{filename:f});}return box.window;}
const W=runtime(),B=runtime(true),A=await loadArt(W.ASSET_MANIFEST),BA=await loadArt(B.ASSET_MANIFEST),cv=createCanvas(360,360),bc=createCanvas(360,360),ctx=cv.getContext('2d'),oldCtx=bc.getContext('2d');
const d2=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),d3=(a,b)=>Math.hypot(a.l-b.l,a.f-b.f,a.z-b.z);
function render(rig,art,c,o,t=2){c.resetTransform();c.clearRect(0,0,360,360);const p=rig.pose(180,315,185,t,o);rig.draw(c,art,p);return{p,pixels:Buffer.from(c.getImageData(0,0,360,360).data)};}
await check('profiles-original-assets-attachments-and-motion-sources-unchanged',()=>{for(const id of [...ids,'hero'])demand(JSON.stringify(W.HeroRig.getProfile(id))===JSON.stringify(B.HeroRig.getProfile(id)),'Profile changed',{id});for(const k of ['NPC12_AHE','NPC12_FAR_SE','NPC12_SHOE_RIMS','NPC11_ATTACHMENTS','NPC13_CHARACTERS'])demand(JSON.stringify(W[k])===JSON.stringify(B[k]),'Original attachment metadata changed',{k});for(const[k,v]of Object.entries(B.ASSET_MANIFEST))demand(JSON.stringify(W.ASSET_MANIFEST[k])===JSON.stringify(v),'Existing asset registration changed',{k});
 const prior=JSON.parse(fs.readFileSync(root+'/exports/npc-v13/render-manifest.json','utf8')).inputHashes;let images=0;for(const[f,oldHash]of Object.entries(prior))if(/\.(png|webp|jpe?g)$/i.test(f)){demand(hash(f)===oldHash,'Original raster asset altered',{f});images++;}for(const f of ['rig.js','motion.js','locomotion.js'])demand(hash('source/'+f)===hash('work/npc-v13-3/baseline/'+f),'Unrelated runtime changed',{f});return{characters:ids,originalRasterFiles:images};});
await check('ahe-full-motion-and-work-pixel-lock',()=>{let frames=0,workFrames=0;for(const action of ['idle','walk','run'])for(const direction of directions)for(let i=0;i<16;i++){const o=poseOptions('ahe',action,direction,i/16),a=render(W.NPCRig,A,ctx,o),b=render(B.NPCRig,BA,oldCtx,o);demand(a.pixels.equals(b.pixels),'Ahe motion changed',{action,direction,phase:i/16});frames++;}for(const action of ['wave','read','carrybook','offerbook','point','think','celebrate'])for(const direction of directions)for(const t of [.1,.6,1.2,2.1]){const o={npc:'ahe',action,direction},a=render(W.NPCMotion,A,ctx,o,t),b=render(B.NPCMotion,BA,oldCtx,o,t);demand(a.pixels.equals(b.pixels),'Ahe work changed',{action,direction,t});frames++;workFrames++;}return{frames,workFrames};});
await check('hero-eight-actions-eight-directions-pixel-lock',()=>{let frames=0;const actions=['idle','walk','run','wave','reach','read','wash','stretch'];for(const action of actions)for(const direction of directions)for(let i=0;i<8;i++){const o=poseOptions(undefined,action,direction,i/8),a=render(W.HeroRig,A,ctx,o,i/8*2.8),b=render(B.HeroRig,BA,oldCtx,o,i/8*2.8);demand(a.pixels.equals(b.pixels),'Hero frame changed',{action,direction,phase:i/8});frames++;}return{frames,actions};});
await check('fixed-bones-all-pose-boundaries-and-loop',()=>{let samples=0,legChains=0,armChains=0,maxBoneError=0,maxBoundaryError=0,maxLoopError=0,clamped=0;for(const id of ids)for(const direction of directions)for(const action of ['idle','walk','run']){let first;for(let i=0;i<=32;i++){const o=poseOptions(id,action,direction,i/32),p=W.NPCRig.pose(0,0,185,2,o),old=B.NPCRig.pose(0,0,185,2,o),g=p.gait3d,pr=p.npc.profile;for(const[name,q]of Object.entries(p.bones)){demand(Number.isFinite(q.x)&&Number.isFinite(q.y),'Nonfinite pose',{id,direction,action,phase:i/32,name});const error=d2(q,old.bones[name]);maxBoundaryError=Math.max(maxBoundaryError,error);}
 const chains=p.npc11?.chains||g.legs;for(const ch of chains){maxBoneError=Math.max(maxBoneError,Math.abs(d3(ch.hip,ch.knee)-pr.upperLeg),Math.abs(d3(ch.knee,ch.ankle)-pr.lowerLeg));if(ch.clamped)clamped++;legChains++;}for(const arm of g.arms){const s=g.points['arm_'+arm.side],e=g.points['forearm_'+arm.side],w=g.points['hand_'+arm.side];maxBoneError=Math.max(maxBoneError,Math.abs(d3(s,e)-pr.upperArm),Math.abs(d3(e,w)-pr.forearm));armChains++;}if(i===0)first=clean(p.bones);if(i===32)for(const[k,q]of Object.entries(p.bones))maxLoopError=Math.max(maxLoopError,d2(q,first[k]));samples++;}}
 demand(maxBoneError<1e-6&&maxBoundaryError<1e-6&&maxLoopError<1e-6&&clamped===0,'Bone/boundary/loop mismatch',{maxBoneError,maxBoundaryError,maxLoopError,clamped});return{samples,legChains,armChains,maxBoneError,maxBoundaryError,maxLoopError,clamped};});
await check('route-travel-contact-and-leg-chains-identical-to-v13-2',()=>{let samples=0,maxStateError=0,maxFootError=0,maxSupportError=0;const dt=1/60;for(const id of ids)for(const gait of ['walk','run'])for(let direction=0;direction<8;direction++)for(const scenario of ['direct','corner','reverse-halt-start']){const angle=direction*Math.PI/4,origin={x:500,y:500},point=(d,angle,from=origin)=>({x:from.x+Math.sin(angle)*d,y:from.y+Math.cos(angle)*d*.5}),a=W.Locomotion.create({character:id,height:148,...origin}),b=B.Locomotion.create({character:id,height:148,...origin}),points=scenario==='corner'?[origin,point(75,angle),point(95,angle+Math.PI/2,point(75,angle))]:[origin,point(800,angle)];a.move(points,gait);b.move(points,gait);
 for(let i=0;i<210;i++){const t=i*dt;if(scenario==='reverse-halt-start'){for(const m of [a,b]){if(i===60){const pos={x:m.state.x,y:m.state.y};m.move([pos,point(150,angle+Math.PI,pos)],gait);}if(i===100)m.halt();if(i===130){const pos={x:m.state.x,y:m.state.y};m.move([pos,point(180,angle-Math.PI/4,pos)],gait);}}}a.advance(dt);b.advance(dt);for(const key of ['x','y','phase','heading','distance'])if(Number.isFinite(a.state[key]))maxStateError=Math.max(maxStateError,Math.abs(a.state[key]-b.state[key]));const options=(R,m)=>({...R.Locomotion.poseOptions(m.state),npc:id,action:m.state.walking?m.state.gait:'idle'}),p=W.NPCMotion.pose(a.state.x,a.state.y,148,t,options(W,a)),old=B.NPCMotion.pose(b.state.x,b.state.y,148,t,options(B,b));for(const side of ['far','near'])for(const bone of ['thigh_','shin_','foot_'])maxFootError=Math.max(maxFootError,d2(p.bones[bone+side],old.bones[bone+side]));for(let j=0;j<(p.contacts?.length??0);j++)maxSupportError=Math.max(maxSupportError,d2(p.contacts[j],old.contacts[j]));samples++;}}
 demand(maxStateError<1e-8&&maxFootError<1e-8&&maxSupportError<1e-8,'Motion/contact changed',{maxStateError,maxFootError,maxSupportError});return{samples,maxStateError,maxFootError,maxSupportError};});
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
 for(const id of newIds){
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
 const work={ahe:['read','offerbook','wave'],guyan:['tablet','point','think'],xiaolan:['repair','celebrate','wave'],xiaomai:['carrybox','scan','check']};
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



await check('work-action-all-bones-preserved',()=>{let samples=0,maxBoneDifference=0;const actions=['wave','read','carrybook','offerbook','offerplan','tablet','type','check','carrybox','scan','repair','think','point','celebrate'];for(const id of ids)for(const direction of directions)for(const action of actions)for(const t of [.1,.6,1.2,2.1]){const o={npc:id,action,direction},p=W.NPCMotion.pose(0,0,185,t,o),q=B.NPCMotion.pose(0,0,185,t,o);for(const[name,v]of Object.entries(p.bones)){demand(Number.isFinite(v.x)&&Number.isFinite(v.y),'Nonfinite work pose',{id,direction,action,t,name});maxBoneDifference=Math.max(maxBoneDifference,d2(v,q.bones[name]));}samples++;}demand(maxBoneDifference<1e-8,'Work limbs/neck/pelvis changed',{maxBoneDifference});return{samples,maxBoneDifference,actions};});
function shoeMap(p,chain,pt){const s=chain.shoe,m=s.selected.meta,x=(pt[0]-m.pivot[0])*m.unit,y=(pt[1]-m.pivot[1])*m.unit;
 const curve=(k,y,extrapolate)=>{if(!k)return extrapolate?y:0;if(y<=k[0][0])return k[0][1]+(extrapolate?y-k[0][0]:0);if(y>=k.at(-1)[0])return k.at(-1)[1]+(extrapolate?y-k.at(-1)[0]:0);let j=1;while(j<k.length-1&&y>k[j][0])j++;const t=(y-k[j-1][0])/(k[j][0]-k[j-1][0]);return k[j-1][1]*(1-t)+k[j][1]*t;};const ankle=p.bones['foot_'+chain.leg.side];return{x:ankle.x+chain.artFlip*(s.warp?x+curve(s.warpX,y,false):s.matrix[0]*x+s.matrix[2]*y),y:ankle.y+(s.warp?curve(s.warp,y,true):s.matrix[1]*x+s.matrix[3]*y)};}
await check('60-shoe-insertion-regions-original-source-and-foreground-complete',()=>{const json=JSON.parse(fs.readFileSync(root+'/assets/npc-v13-2/shoe-connections.json','utf8'));demand(JSON.stringify(json.characters)===JSON.stringify(W.NPC132_SHOES),'Registered shoe contours differ from author JSON');let attachments=0;for(const id of newIds){const person=W.NPC132_SHOES[id];demand(person&&hash(person.source)===person.sha256,'Source image mismatch',{id});demand(W.ASSET_MANIFEST['rig_npc11_'+id+'_shoes'].src===person.source,'Configuration targets a different source sheet',{id});for(const view of ['S','SE','E','NE','N'])for(const state of ['flat','heel','toe','recovery']){const entry=person.views[view]?.[state],source=W.NPC11_ATTACHMENTS.characters[id].views[view].attachments[state];demand(entry?.insertion&&entry?.foreground?.length>=12,'Missing insertion/front rim',{id,view,state});const q=entry.insertion;demand(q.left[0]<q.right[0],'Insertion not source-screen left/right',{id,view,state});for(const pt of [...q.region,...entry.foreground])demand(pt.length===2&&pt.every(Number.isFinite)&&pt[0]>=0&&pt[0]<1402&&pt[1]>=0&&pt[1]<1122,'Invalid source coordinate',{id,view,state,pt});for(const pt of [q.left,q.center,q.right]){const [x,y,w,h]=source.crop;demand(pt[0]>=x&&pt[0]<x+w&&pt[1]>=y&&pt[1]<y+h,'Insertion outside source shoe crop',{id,view,state,pt,crop:source.crop});}attachments++;}}return{attachments,sourceFiles:3};});

function capturePants(w,art,c,p,id){const fills=[],draws=[];let currentPath=[],eventIndex=0;const sheet=art['rig_npc11_'+id+'_shoes'];c.resetTransform();c.clearRect(0,0,360,360);const proxy=new Proxy(c,{get(target,k){if(k==='beginPath')return()=>{currentPath=[];return target.beginPath();};if(['moveTo','lineTo','quadraticCurveTo','closePath'].includes(k))return(...args)=>{currentPath.push({kind:k,args});return target[k](...args);};if(k==='fill')return(...args)=>{if(target.fillStyle===p.npc.cfg.pants)fills.push({path:clean(currentPath),index:eventIndex++});return target.fill(...args);};if(k==='drawImage')return(im,...args)=>{if(im===sheet)draws.push({args,index:eventIndex++});return target.drawImage(im,...args);};const v=target[k];return typeof v==='function'?v.bind(target):v;},set(target,k,v){target[k]=v;return true;}});w.NPCRig.draw(proxy,art,p);return{fills,draws};}
await check('visible-cuffs-natural-width-perpendicular-to-shin-and-selected-shoe-center',()=>{
 let frames=0,pants=0,mirrored=0,frontWarp=0,maxCenterError=0,maxWidthError=0,maxPerpendicularError=0,maxRootError=0,maxUpperPantsDifference=0;const states={},widths={},critical=[];
 const phases=[...Array.from({length:16},(_,i)=>i/16),.703125,.203125];
 for(const id of newIds)for(const direction of directions)for(const action of ['idle','walk','run'])for(const phase of phases){
  const options=poseOptions(id,action,direction,phase),p=W.NPCRig.pose(180,315,185,2,options),old=B.NPCRig.pose(180,315,185,2,options),{fills,draws}=capturePants(W,A,ctx,p,id),prior=capturePants(B,BA,oldCtx,old,id);
  demand(fills.length===2&&prior.fills.length===2,'Expected two independently drawn pants legs',{id,direction,action,phase,actual:fills.length});const ordered=[...p.npc11.chains].sort((a,b)=>a.leg.depth-b.leg.depth);
  for(let j=0;j<2;j++){
   const chain=ordered[j],selected=chain.shoe.selected,state=chain.artView==='N'&&selected.state==='heel'?'flat':selected.state,data=W.NPC132_SHOES[id].views[chain.artView][state],fill=fills[j],path=fill.path,quad=path.filter(x=>x.kind==='quadraticCurveTo');demand(quad.length===3,'Unexpected pants mesh path',{id,direction,action,phase,side:chain.leg.side});
   const hem=quad[1].args,center=shoeMap(p,chain,data.insertion.center),left=shoeMap(p,chain,data.insertion.left),right=shoeMap(p,chain,data.insertion.right),actualA={x:path[3].args[0],y:path[3].args[1]},actualB={x:hem[2],y:hem[3]},actualCenter={x:(actualA.x+actualB.x)/2,y:(actualA.y+actualB.y)/2},expectedCenter={x:(left.x+right.x)/2,y:(left.y+right.y)/2};
   const hip=p.bones['thigh_'+chain.leg.side],knee=p.bones['shin_'+chain.leg.side],ankle=p.bones['foot_'+chain.leg.side],shinLen=d2(knee,ankle)||1,tangent={x:(ankle.x-knee.x)/shinLen,y:(ankle.y-knee.y)/shinLen},normal={x:-tangent.y,y:tangent.x},dx=actualB.x-actualA.x,dy=actualB.y-actualA.y,projectedWidth=Math.abs(dx*normal.x+dy*normal.y),width=d2(actualA,actualB),expectedWidth=W.NPC13_CHARACTERS[id].legRadii[2]*1.8;
   maxCenterError=Math.max(maxCenterError,d2(center,{x:hem[0],y:hem[1]}),d2(actualCenter,expectedCenter));maxWidthError=Math.max(maxWidthError,Math.abs(width-expectedWidth),Math.abs(projectedWidth-expectedWidth));maxPerpendicularError=Math.max(maxPerpendicularError,Math.abs(dx*tangent.x+dy*tangent.y));
   demand(projectedWidth>=9,'Visible calf cross-section narrowed below Ahe-like natural width',{id,direction,action,phase,side:chain.leg.side,state,projectedWidth});
   widths[id]??={expected:expectedWidth,min:Infinity,max:0,kneeWidth:W.NPC13_CHARACTERS[id].legRadii[1]*2};widths[id].min=Math.min(widths[id].min,projectedWidth);widths[id].max=Math.max(widths[id].max,projectedWidth);
   const first=path[0].args,last=path.at(-2).args,actualRoot={x:(first[0]+last[0])/2,y:(first[1]+last[1])/2},len=d2(hip,knee)||1,expectedRoot={x:hip.x+(hip.x-knee.x)/len*7.5,y:hip.y+(hip.y-knee.y)/len*7.5};maxRootError=Math.max(maxRootError,d2(actualRoot,expectedRoot));
   // Waist roots, upper thigh side points, and knee controls must remain as V13.2.
   for(const [idx,count]of [[0,2],[1,2],[2,2],[6,2],[7,2]])for(let n=0;n<count;n++)maxUpperPantsDifference=Math.max(maxUpperPantsDifference,Math.abs(path[idx].args[n]-prior.fills[j].path[idx].args[n]));
   const source=selected.meta.crop,before=draws.filter(q=>q.index<fill.index&&(j===0||q.index>fills[j-1].index)),after=draws.filter(q=>q.index>fill.index&&(j===1||q.index<fills[j+1].index));demand(before.length>0&&after.length>0,'Missing shoe base or foreground draw around pants',{id,direction,action,phase,side:chain.leg.side});const sourceUsed=draws.filter(q=>q.args.length===8&&q.args.slice(0,4).every((v,k)=>v===source[k]));demand(sourceUsed.length>=2,'Pants not paired with selected source shoe',{id,direction,action,phase,state,source});
   states[id]??=new Set();states[id].add(chain.artView+'/'+state);pants++;if(chain.artFlip<0)mirrored++;if(chain.shoe.warp)frontWarp++;
   if(id==='xiaolan'&&direction==='SE'&&phase===.703125)critical.push({action,side:chain.leg.side,artView:chain.artView,artFlip:chain.artFlip,state,projectedWidth,apertureWidth:d2(left,right),apertureNormalWidth:Math.abs((right.x-left.x)*normal.x+(right.y-left.y)*normal.y),actualA,actualB,center,expectedCenter});
  }frames++;
 }
 demand(maxCenterError<1e-8&&maxWidthError<1e-8&&maxPerpendicularError<1e-8&&maxRootError<1e-8&&maxUpperPantsDifference<1e-8,'Cuff or preserved upper pants geometry mismatch',{maxCenterError,maxWidthError,maxPerpendicularError,maxRootError,maxUpperPantsDifference});
 for(const id of newIds){for(const v of ['S','SE','E','NE'])for(const s of ['flat','heel','toe','recovery'])demand(states[id].has(v+'/'+s),'Shoe pose absent from runtime coverage',{id,v,s});for(const s of ['flat','toe','recovery'])demand(states[id].has('N/'+s),'Back shoe pose absent',{id,s});}
 demand(critical.some(q=>q.action==='walk'&&q.state==='toe'),'Missing Xiaolan SE .703125 toe regression sample',{critical});
 return{frames,pants,mirrored,frontWarp,widths,maxCenterError,maxWidthError,maxPerpendicularError,maxRootError,maxUpperPantsDifference,critical,observedSourceStates:Object.fromEntries(Object.entries(states).map(([id,s])=>[id,[...s].sort()])),note:'Visible cuff endpoints intentionally do not equal narrow source-mouth endpoints. The source-mouth midpoint, bottom control, selected source, warp and artFlip remain shared. N heel resolves to flat by pre-existing runtime design.'};
});
await check('torso-and-independent-arm-texture-placement-unchanged',()=>{let frames=0,calls=0;function trace(w,art,c,p,id){const result=[],sheet=art['rig_npc13_'+id+'_outfit'];c.resetTransform();c.clearRect(0,0,360,360);const proxy=new Proxy(c,{get(target,key){if(key==='drawImage')return(im,...args)=>{if(im===sheet){const t=target.getTransform();result.push({args,matrix:[t.a,t.b,t.c,t.d,t.e,t.f]});}return target.drawImage(im,...args);};const v=target[key];return typeof v==='function'?v.bind(target):v;},set(target,key,value){target[key]=value;return true;}});w.NPCRig.draw(proxy,art,p);return result;}
 for(const id of newIds)for(const action of ['idle','walk','run'])for(const direction of directions)for(let i=0;i<8;i++){const options=poseOptions(id,action,direction,i/8),p=W.NPCRig.pose(180,315,185,2,options),old=B.NPCRig.pose(180,315,185,2,options),actual=trace(W,A,ctx,p,id),prior=trace(B,BA,oldCtx,old,id);demand(JSON.stringify(actual)===JSON.stringify(prior),'Torso or arm source/transform/order changed',{id,action,direction,phase:i/8});frames++;calls+=actual.length;}return{frames,textureDrawCalls:calls};});

await check('upper-body-pixels-lock-except-guyan-local-jaw-and-neck',()=>{
 let frames=0,changedUpperPixels=0,jawPixels=0,neckPixels=0,unexpectedCount=0,maxUnexpectedChannelDifference=0;const unexpected=[];const contours=JSON.parse(fs.readFileSync(root+'/source/npc-v13-3-face-contours.json','utf8'));
 function segmentDistance(x,y,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);}
 for(const id of newIds)for(const action of ['idle','walk','run'])for(const direction of directions)for(let i=0;i<8;i++){
  const o=poseOptions(id,action,direction,i/8),actual=render(W.NPCRig,A,ctx,o),prior=render(B.NPCRig,BA,oldCtx,o),p=actual.p,view=p.gait3d.view,f=p.gait3d.flip,hipTop=Math.min(p.bones.thigh_near.y,p.bones.thigh_far.y)-8;let lip,neck;
  if(id==='guyan'&&['S','SE','E'].includes(view)){const n=p.npc,art=W.NPC13_CHARACTERS.guyan.body[view],fit=W.NPC131_JOINTS.guyan[view],r=art.crop;lip=fit.collar.map(pt=>{const x=((pt[0]-r[0])/r[2]-.5)*n.bodyW*f,y=((pt[1]-r[1])/r[3]-.5)*n.bodyH;return{x:n.bodyCenter.x+x*Math.cos(n.rotation)-y*Math.sin(n.rotation),y:n.bodyCenter.y+x*Math.sin(n.rotation)+y*Math.cos(n.rotation)}});neck={x0:Math.min(...lip.map(q=>q.x))-3,x1:Math.max(...lip.map(q=>q.x))+3,y0:Math.min(...lip.map(q=>q.y))-13,y1:Math.max(...lip.map(q=>q.y))+3};}
  for(let y=0;y<360;y++)for(let x=0;x<360;x++){
   const n=(y*360+x)*4;if(actual.pixels[n]===prior.pixels[n]&&actual.pixels[n+1]===prior.pixels[n+1]&&actual.pixels[n+2]===prior.pixels[n+2]&&actual.pixels[n+3]===prior.pixels[n+3])continue;
   const qx=(x+.5-p.x)/p.scale,qy=(y+.5-p.y)/p.scale;if(qy>=hipTop)continue;changedUpperPixels++;
   const inNeck=neck&&qx>=neck.x0&&qx<=neck.x1&&qy>=neck.y0&&qy<=neck.y1;let inJaw=false;
   if(id==='guyan'&&contours[view]){const im=A['npc_guyan_'+view],hh=p.npc.profile.head,ww=hh*im.width/im.height,anchor=W.ASSET_MANIFEST['npc_guyan_'+view].anchor,sx=(qx-p.bones.head.x)/(f*ww/im.width)+im.width*anchor,sy=(qy-p.bones.head.y)/(hh/im.height)+im.height*.97,poly=contours[view];inJaw=poly.slice(1).some((q,j)=>segmentDistance(sx,sy,poly[j],q)<=13);}
   if(!inNeck&&!inJaw){unexpectedCount++;const delta=Math.max(...[0,1,2,3].map(k=>Math.abs(actual.pixels[n+k]-prior.pixels[n+k])));maxUnexpectedChannelDifference=Math.max(maxUnexpectedChannelDifference,delta);if(unexpected.length<30)unexpected.push({id,action,direction,phase:i/8,world:{x,y},local:{x:qx,y:qy},delta});}else if(inNeck)neckPixels++;else jawPixels++;
  }frames++;
 }
 demand(!unexpectedCount,'Unauthorised upper-body pixel change beyond local jaw/neck',{unexpectedCount,maxUnexpectedChannelDifference,unexpected});return{frames,changedUpperPixels,jawPixels,neckPixels,note:'Pixels above unchanged thigh roots compared exactly; only Guyan collar-bounded neck or SE/E mirrored 13-source-pixel jaw contour corridor allowed. Hair, eyes, face interior and other characters upper body remain identical.'};
});
// Public renderer evidence: no diagnostic replacement of the pants or shoes.
const ev=createCanvas(1800,1110),ec=ev.getContext('2d');ec.fillStyle='#f8f5e8';ec.fillRect(0,0,1800,1110);ec.font='18px sans-serif';
for(let row=0;row<3;row++)for(let col=0;col<3;col++){const id=newIds[row],dir=['SE','E','NE'][col],x=col*600,y=row*370,o=poseOptions(id,'walk',dir,.703125);for(let version=0;version<2;version++){const r=version?W:B,art=version?A:BA,c=version?ctx:oldCtx;render(r.NPCRig,art,c,o);ec.drawImage(version?cv:bc,60,90,240,245,x+version*300,y+28,240,245);ec.fillStyle='#17364d';ec.fillText(id+' '+dir+' '+(version?'V13.3':'V13.2'),x+version*300+10,y+20);ec.drawImage(version?cv:bc,145,267,80,58,x+version*300+25,y+250,210,112);}}
fs.writeFileSync(path.join(out,'cuff-critical-comparison.png'),ev.toBuffer('image/png'));
const sourceHashes=Object.fromEntries(sourceFiles.map(f=>[f,hash(f)]));await check('runtime-inputs-stable-during-validation',()=>{const changed=sourceFiles.filter(f=>inputHashes[f]!==sourceHashes[f]);demand(!changed.length,'Runtime changed during validation',{changed});return{files:sourceFiles.length};});
const report={passed:checks.every(c=>c.pass),version:W.NPCRig.version,baseline:'V13.2 frozen before natural-width cuff silhouette and Guyan neck-outline refinements',checks,inputHashes,sourceHashes,note:'Read-only machine checks; cuff and waist are tested from actual public-renderer path calls. Numerical acceptance does not substitute for enlarged, moving, or in-scene visual review.'};fs.writeFileSync(path.join(out,'acceptance.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({passed:report.passed,version:report.version,checks:checks.map(({name,pass,frames,samples,error,detail})=>({name,pass,...(frames?{frames}:{}),...(samples?{samples}:{}),...(error?{error,detail}:{})})),report:'work/npc-v13-3/qa/acceptance.json'},null,2));if(!report.passed)process.exitCode=1;
