// Public-renderer acceptance for V13.1 joint seam corrections. Read-only.
import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import crypto from 'node:crypto';
import {root,createCanvas,loadArt,poseOptions,directions} from './render-npc-v12-1.mjs';
const out=path.join(root,'work/npc-v13-1/qa');fs.mkdirSync(out,{recursive:true});
const ids=['ahe','guyan','xiaolan','xiaomai'],newIds=ids.slice(1),checks=[],clean=x=>JSON.parse(JSON.stringify(x));
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex'),sourceFiles=['assets/manifest.js','source/rig.js','source/npc-rig.js','source/motion.js','source/locomotion.js'],inputHashes=Object.fromEntries(sourceFiles.map(f=>[f,hash(f)]));
function demand(condition,message,detail){if(!condition){const e=Error(message);e.detail=detail;throw e;}}
async function check(name,fn){try{checks.push({name,pass:true,...await fn()});}catch(e){checks.push({name,pass:false,error:e.message,...(e.detail?{detail:e.detail}:{})});}}
function runtime(old=false){const box={window:{},console};vm.createContext(box);const prefix=old?'work/npc-v13-1/baseline/':'source/';for(const f of [old?prefix+'manifest.js':'assets/manifest.js','source/rig-v32-reference.js',prefix+'rig.js',prefix+'npc-rig.js',prefix+'motion.js',prefix+'locomotion.js']){if(f===prefix+'rig.js')box.window.PreviousRig=box.window.HeroRig;vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),box,{filename:f});}return box.window;}
const W=runtime(),B=runtime(true),A=await loadArt(W.ASSET_MANIFEST),BA=await loadArt(B.ASSET_MANIFEST),cv=createCanvas(360,360),bc=createCanvas(360,360),ctx=cv.getContext('2d'),oldCtx=bc.getContext('2d');
const d2=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),d3=(a,b)=>Math.hypot(a.l-b.l,a.f-b.f,a.z-b.z);
function render(rig,art,c,o,t=2){c.resetTransform();c.clearRect(0,0,360,360);const p=rig.pose(180,315,185,t,o);rig.draw(c,art,p);return{p,pixels:Buffer.from(c.getImageData(0,0,360,360).data)};}
function pixelsExceptHead(current,old){const p=current.p,previous=old.p,fit=W.NPC131_JOINTS?.[p.npc?.cfg.id]?.[p.gait3d.view];let skipped=0,difference=0,totalDifference=0;
 const key=`npc_${p.npc?.cfg.id}_${p.gait3d.view}`,im=A[key],meta=W.ASSET_MANIFEST[key],hh=p.npc.profile.head,ww=hh*im.width/im.height,F=p.gait3d.flip,anchor=meta.anchor??.5;
 const x1=p.x+(p.bones.head.x+(-ww*anchor)*F)*p.scale,x2=p.x+(p.bones.head.x+ww*(1-anchor)*F)*p.scale;
 // Entire shifted head plus original collar is authorized. All limbs, skirt,
 // shoe and lower torso pixels are compared, rather than declaring a whole
 // character exempt just because its neck changed.
 const left=Math.min(x1,x2)-3,right=Math.max(x1,x2)+3,top=Math.min(p.bones.head.y,previous.bones.head.y)-hh,lip=fit?.collar;
 let lower=Math.max(p.bones.head.y,previous.bones.head.y)+hh*.03+4;
 if(lip){const body=p.npc.cfg.id==='ahe'?W.NPC12_AHE:W.NPC13_CHARACTERS[p.npc.cfg.id],art=body.body[p.gait3d.view],r=art.crop;for(const q of lip){const x=((q[0]-r[0])/r[2]-.5)*p.npc.bodyW*F,y=((q[1]-r[1])/r[3]-.5)*p.npc.bodyH;lower=Math.max(lower,p.npc.bodyCenter.y+x*Math.sin(p.npc.rotation)+y*Math.cos(p.npc.rotation)+7);}}
 for(let y=0;y<360;y++)for(let x=0;x<360;x++){const authorized=!!fit&&x>=left&&x<=right&&y>=p.y+top*p.scale&&y<=p.y+lower*p.scale;if(authorized)skipped++;for(let k=0;k<4;k++){const i=(y*360+x)*4+k;if(current.pixels[i]!==old.pixels[i]){totalDifference++;if(!authorized)difference++;}}}return{difference,totalDifference,skipped};}
await check('profiles-old-metadata-and-source-art-unchanged',()=>{for(const id of [...ids,'hero'])demand(JSON.stringify(W.HeroRig.getProfile(id))===JSON.stringify(B.HeroRig.getProfile(id)),'Profile changed',{id});for(const k of ['NPC12_AHE','NPC12_FAR_SE','NPC12_SHOE_RIMS','NPC11_ATTACHMENTS','NPC13_CHARACTERS'])demand(JSON.stringify(W[k])===JSON.stringify(B[k]),'Original attachment metadata changed',{k});for(const[k,v]of Object.entries(B.ASSET_MANIFEST))demand(JSON.stringify(W.ASSET_MANIFEST[k])===JSON.stringify(v),'Existing asset registration changed',{k});
 const prior=JSON.parse(fs.readFileSync(root+'/exports/npc-v13/render-manifest.json','utf8')).inputHashes;let images=0;for(const[f,oldHash]of Object.entries(prior))if(/\.(png|webp|jpe?g)$/i.test(f)){demand(hash(f)===oldHash,'Original raster asset altered',{f});images++;}for(const f of ['rig.js','motion.js','locomotion.js'])demand(hash('source/'+f)===hash('work/npc-v13-1/baseline/'+f),'Unrelated runtime changed',{f});return{characters:ids,originalRasterFiles:images};});
await check('ahe-motion-pixels-unchanged-outside-authorized-head-and-collar',()=>{let frames=0,totalChanged=0,unaffectedFullFrames=0;for(const action of ['idle','walk','run'])for(const direction of directions)for(let i=0;i<16;i++){const o=poseOptions('ahe',action,direction,i/16),current=render(W.NPCRig,A,ctx,o),old=render(B.NPCRig,BA,oldCtx,o),delta=pixelsExceptHead(current,old);demand(!delta.difference,'Ahe pixels outside head/collar changed',{action,direction,phase:i/16,...delta});totalChanged+=delta.totalDifference;if(!W.NPC131_JOINTS.ahe[current.p.gait3d.view])unaffectedFullFrames++;frames++;}return{frames,unaffectedFullFrames,differentChannelsOutsideAuthorizedRegion:0,headCollarChangedChannels:totalChanged};});
await check('ahe-work-pixels-unchanged-outside-authorized-head-and-collar',()=>{let frames=0;for(const action of ['wave','read','carrybook','offerbook','point','think','celebrate'])for(const direction of directions)for(const t of [.1,.6,1.2,2.1]){const o={npc:'ahe',action,direction},current=render(W.NPCMotion,A,ctx,o,t),old=render(B.NPCMotion,BA,oldCtx,o,t),delta=pixelsExceptHead(current,old);demand(!delta.difference,'Ahe work pixels outside neck region changed',{action,direction,t,...delta});frames++;}return{frames,differentChannelsOutsideAuthorizedRegion:0};});
await check('hero-eight-actions-eight-directions-pixel-lock',()=>{let frames=0;const actions=['idle','walk','run','wave','reach','read','wash','stretch'];for(const action of actions)for(const direction of directions)for(let i=0;i<8;i++){const o=poseOptions(undefined,action,direction,i/8),a=render(W.HeroRig,A,ctx,o,i/8*2.8),b=render(B.HeroRig,BA,oldCtx,o,i/8*2.8);demand(a.pixels.equals(b.pixels),'Hero frame changed',{action,direction,phase:i/8});frames++;}return{frames,actions};});
await check('four-npcs-fixed-bones-allowed-projection-finite-and-loop',()=>{let samples=0,legChains=0,armChains=0,maxBoneError=0,maxProjectionError=0,maxBoundaryError=0,maxLoopError=0,clamped=0;for(const id of ids)for(const direction of directions)for(const action of ['idle','walk','run']){let first;for(let i=0;i<=32;i++){const o=poseOptions(id,action,direction,i/32),p=W.NPCRig.pose(0,0,185,2,o),old=B.NPCRig.pose(0,0,185,2,o),g=p.gait3d,pr=p.npc.profile;for(const[name,q]of Object.entries(p.bones))demand(Number.isFinite(q.x)&&Number.isFinite(q.y),'Nonfinite pose',{id,direction,action,phase:i/32,name});
 const chains=p.npc11?.chains||g.legs;for(const ch of chains){const side=ch.leg?.side??ch.side;maxBoneError=Math.max(maxBoneError,Math.abs(d3(ch.hip,ch.knee)-pr.upperLeg),Math.abs(d3(ch.knee,ch.ankle)-pr.lowerLeg));if(ch.clamped)clamped++;for(const[bone,key]of [['thigh','hip'],['shin','knee'],['foot','ankle']]){maxProjectionError=Math.max(maxProjectionError,d2(g.project(ch[key]),p.bones[bone+'_'+side]));maxBoundaryError=Math.max(maxBoundaryError,d2(p.bones[bone+'_'+side],old.bones[bone+'_'+side]));}legChains++;}
 for(const arm of g.arms){const s=g.points['arm_'+arm.side],e=g.points['forearm_'+arm.side],w=g.points['hand_'+arm.side];maxBoneError=Math.max(maxBoneError,Math.abs(d3(s,e)-pr.upperArm),Math.abs(d3(e,w)-pr.forearm));const ps=g.project(s),pe=g.project(e),pw=g.project(w),bs=p.bones['arm_'+arm.side],be=p.bones['forearm_'+arm.side],bw=p.bones['hand_'+arm.side],changed=id==='guyan'&&arm.layer==='back'&&['SE','E','NE'].includes(g.view),factor=changed?(g.view==='E'?.92:.93):1;
 maxProjectionError=Math.max(maxProjectionError,Math.hypot((be.x-bs.x)-(pe.x-ps.x)*factor,(be.y-bs.y)-(pe.y-ps.y)*factor),Math.hypot((bw.x-be.x)-(pw.x-pe.x)*factor,(bw.y-be.y)-(pw.y-pe.y)*factor));
 const oldRoot=old.bones['arm_'+arm.side],inset=changed?(g.view==='E'?1:2):0,up=changed?(g.view==='E'?.6:1.5):0;for(const name of ['arm_','forearm_','hand_']){const q=old.bones[name+arm.side],expected={x:oldRoot.x+(q.x-oldRoot.x)*factor-g.flip*inset,y:oldRoot.y+(q.y-oldRoot.y)*factor-up};maxBoundaryError=Math.max(maxBoundaryError,d2(p.bones[name+arm.side],expected));}armChains++;}
 const fit=W.NPC131_JOINTS?.[id]?.[g.view];for(const key of ['pelvis','spine','neck','head']){const expected={...old.bones[key]};if(key==='head'&&fit)expected.y+=fit.lower;maxBoundaryError=Math.max(maxBoundaryError,d2(p.bones[key],expected));}
 if(i===0)first=clean(p.bones);if(i===32)for(const[k,q]of Object.entries(p.bones))maxLoopError=Math.max(maxLoopError,d2(q,first[k]));samples++;}}
 demand(maxBoneError<1e-6&&maxProjectionError<1e-6&&maxBoundaryError<1e-6&&maxLoopError<1e-6&&clamped===0,'Bone/projection/boundary/loop mismatch',{maxBoneError,maxProjectionError,maxBoundaryError,maxLoopError,clamped});return{samples,legChains,armChains,maxBoneError,maxProjectionError,maxBoundaryError,maxLoopError,clamped};});
await check('route-travel-contact-and-leg-chains-identical-to-v13',()=>{let samples=0,maxStateError=0,maxFootError=0,maxSupportError=0;const dt=1/60;for(const id of ids)for(const gait of ['walk','run'])for(let direction=0;direction<8;direction++)for(const scenario of ['direct','corner','reverse-halt-start']){const angle=direction*Math.PI/4,origin={x:500,y:500},point=(d,angle,from=origin)=>({x:from.x+Math.sin(angle)*d,y:from.y+Math.cos(angle)*d*.5}),a=W.Locomotion.create({character:id,height:148,...origin}),b=B.Locomotion.create({character:id,height:148,...origin}),points=scenario==='corner'?[origin,point(75,angle),point(95,angle+Math.PI/2,point(75,angle))]:[origin,point(800,angle)];a.move(points,gait);b.move(points,gait);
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


await check('guyan-foreground-shoe-rims-complete-and-selected',()=>{const rims=W.NPC131_GUYAN_RIMS?.views;demand(rims,'Guyan foreground masks missing');let polygons=0;for(const view of ['S','SE','E','NE','N'])for(const state of ['flat','heel','toe','recovery']){const poly=rims[view]?.[state];demand(Array.isArray(poly)&&poly.length>=6&&poly.every(p=>p.length===2&&p.every(Number.isFinite)),'Invalid rim polygon',{view,state});polygons++;}let frames=0;for(const direction of directions)for(const action of ['idle','walk','run'])for(let i=0;i<12;i++){const p=W.NPCRig.pose(180,315,185,2,poseOptions('guyan',action,direction,i/12)),calls=[];ctx.resetTransform();ctx.clearRect(0,0,360,360);const sheet=A.rig_npc11_guyan_shoes,proxy=new Proxy(ctx,{get(t,k){if(k==='drawImage')return(im,...args)=>{if(im===sheet)calls.push(args);return t.drawImage(im,...args);};const v=t[k];return typeof v==='function'?v.bind(t):v;},set(t,k,v){t[k]=v;return true;}});W.NPCRig.draw(proxy,A,p);demand(calls.length>=4,'Expected both base shoes and foreground redraws',{direction,action,phase:i/12,calls:calls.length});frames++;}return{polygons,frames};});
const sourceHashes=Object.fromEntries(sourceFiles.map(f=>[f,hash(f)]));await check('runtime-inputs-stable-during-validation',()=>{const changed=sourceFiles.filter(f=>inputHashes[f]!==sourceHashes[f]);demand(!changed.length,'Runtime changed during validation',{changed});return{files:sourceFiles.length};});
const report={passed:checks.every(c=>c.pass),version:W.NPCRig.version,baseline:'V13 before joint seam correction',checks,inputHashes,sourceHashes,note:'Authorized head/collar region excluded from Ahe pixel lock. Original art files, legs, route travel and hero are independently locked. Visual seam quality requires runtime screenshot review.'};fs.writeFileSync(path.join(out,'acceptance.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({passed:report.passed,version:report.version,checks:checks.map(({name,pass,frames,samples,error,detail})=>({name,pass,...(frames?{frames}:{}),...(samples?{samples}:{}),...(error?{error,detail}:{})})),report:'work/npc-v13-1/qa/acceptance.json'},null,2));if(!report.passed)process.exitCode=1;
