import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import assert from 'node:assert/strict';import {createRequire}from 'node:module';import {fileURLToPath}from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),out=path.join(root,'work/hero-v5/acceptance');fs.mkdirSync(out,{recursive:true});
const {createCanvas,Image}=createRequire(import.meta.url)('@napi-rs/canvas');
function load(before){const w={window:{},console};vm.createContext(w);for(const f of ['assets/manifest.js','source/rig-v32-reference.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),w);w.window.PreviousRig=w.window.HeroRig;for(const file of [before?'work/hero-v5/before/rig.js':'source/rig.js',before?'work/hero-v5/before/npc-rig.js':'source/npc-rig.js','source/motion.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),w);return w.window;}
const current=load(false),before=load(true),H=current.HeroRig,A={};for(const [key,meta]of Object.entries(current.ASSET_MANIFEST).filter(([k])=>/^(rig_|dir_|npc_)/.test(k))){const im=new Image();im.src=fs.readFileSync(path.join(root,meta.src));await im.decode();A[key]=im;}
const cv=createCanvas(300,290),c=cv.getContext('2d');let frames=0,maxBagError=0;
for(const direction of H.directions)for(const action of ['idle','walk','run','wave','reach','read'])for(let i=0;i<24;i++){
 const p=H.pose(150,250,185,i/12,{direction,walk:['walk','run'].includes(action),gait:action==='run'?'run':'walk',mode:action,phase:i/24});
 assert(Object.values(p.bones).every(b=>[b.x,b.y].every(Number.isFinite)));c.clearRect(0,0,300,290);H.draw(c,A,p);frames++;
 const g=p.gait3d,dx=p.bones.bag.x-g.torsoCenter.x,dy=p.bones.bag.y-g.torsoCenter.y;
 maxBagError=Math.max(maxBagError,Math.hypot((dx*Math.cos(g.torsoRotation)+dy*Math.sin(g.torsoRotation))*g.flip-g.bagLocal.x,-dx*Math.sin(g.torsoRotation)+dy*Math.cos(g.torsoRotation)-g.bagLocal.y));
 const px=c.getImageData(0,0,300,290).data;for(let x=0;x<300;x++)assert(px[x*4+3]===0&&px[((289*300)+x)*4+3]===0,'clipped extremity');
}
assert(maxBagError<1e-9);
// Independent visible reference landmark check (not the old limb-bone ratio).
const p=H.pose(150,250,185,0,{direction:'SE'});c.clearRect(0,0,300,290);H.draw(c,A,p);const rgba=c.getImageData(0,0,300,290).data;let top=290,bottom=0;for(let y=0;y<290;y++)for(let x=0;x<300;x++)if(rgba[(y*300+x)*4+3]>127){top=Math.min(top,y);bottom=Math.max(bottom,y);}
const pct=y=>(y-top)/(bottom-top)*100,landmarks={};
for(const side of ['far','near']){const m={shoulder:pct(p.world('shoulder_'+side).y),elbow:pct(p.world('forearm_'+side).y),wrist:pct(p.world('hand_'+side).y),handBottom:pct(p.world('hand_'+side).y+9*p.gait3d.profile.handScale)};landmarks[side]=m;assert(m.shoulder>45&&m.shoulder<49);assert(m.elbow>56&&m.elbow<61);assert(m.wrist>66&&m.wrist<70);assert(m.handBottom>70&&m.handBottom<75);}
landmarks.hem=pct(p.y+p.gait3d.torsoCenter.y+p.gait3d.profile.bodyH/2);assert(landmarks.hem>=70&&landmarks.hem<=73.5);
// All NPC bone coordinates and rendered pixels must remain byte-identical.
let npcCases=0;const oldCV=createCanvas(300,290),oc=oldCV.getContext('2d');
for(const npc of ['ahe','guyan','xiaolan','xiaomai'])for(const direction of H.directions)for(const action of ['idle','walk','run','read']){
 const o={npc,direction,action,phase:.37},pa=current.NPCMotion.pose(150,250,185,.7,o),pb=before.NPCMotion.pose(150,250,185,.7,o);c.clearRect(0,0,300,290);oc.clearRect(0,0,300,290);current.NPCMotion.draw(c,A,pa);before.NPCMotion.draw(oc,A,pb);assert(Buffer.from(c.getImageData(0,0,300,290).data).equals(Buffer.from(oc.getImageData(0,0,300,290).data)),npc+' changed pixels');npcCases++;
}
const result={passed:true,frames,npcCases,npcPixels:'identical',maxBagError,landmarks,reference:'assets/hero-v5/approved-reference.png',note:'Visual judgement separately reviewed from actual render boards and browser.'};fs.writeFileSync(path.join(out,'hero-v5.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
