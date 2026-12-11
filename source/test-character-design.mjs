import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

// Character-profile acceptance only. Existing route/patrol suites own navigation.
// Scope: current life/room idle, walk, run, gestures and work props. Historical
// sit/bend/wash/stretch use the legacy morning-demo rig and are not migrated here.
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out=path.join(root,'work/character-study/acceptance');fs.mkdirSync(out,{recursive:true});
const w={window:{},console};vm.createContext(w);
for(const f of ['assets/manifest.js','source/rig-v32-reference.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),w,{filename:f});
w.window.PreviousRig=w.window.HeroRig;
for(const name of ['rig','npc-rig','motion','locomotion'])vm.runInContext(fs.readFileSync(path.join(root,'source',name+'.js'),'utf8'),w,{filename:name});
const {HeroRig:H,NPCRig:N,NPCMotion:M,Locomotion:L}=w.window;
const ids=['hero','ahe','guyan','xiaolan','xiaomai'],dirs=H.directions;
const checks=[],failures=[],details={profiles:{},continuity:[],renders:[]};let samples=0;
const check=(name,pass,detail)=>checks.push({name,pass:!!pass,detail});
const fail=(kind,context,detail)=>{if(failures.length<100)failures.push({kind,...context,...detail});};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),d3=(a,b)=>Math.hypot(a.l-b.l,a.f-b.f,a.z-b.z),eps=1e-6;
const work=['read','carrybook','offerbook','offerplan','carrybox','tablet','scan','check','type','repair','point','think','celebrate'];
function pose(id,action,dir='SE',phase=0,t=.5,extra={}){return id==='hero'?H.pose(0,0,185,t,{direction:dir,walk:['walk','run'].includes(action),gait:action==='run'?'run':'walk',mode:action==='wave'?'wave':'idle',phase,...extra}):M.pose(0,0,185,t,{npc:id,action,direction:dir,phase,...extra});}
function inspect(p,id,context){
 samples++;const g=p.gait3d,b=p.bones,profile=H.getProfile(id);
 if(g.profile!==profile)fail('wrong-profile',context,{wanted:id});
 if(!Object.values(b).every(q=>[q.x,q.y].every(Number.isFinite)))fail('nonfinite-bone',context,{});
 // The silhouette includes the mitten and shoe, not only the limb bones.
 // This catches the previous long-arm / shortened-leg proportion regression.
 const visibleArmReach=profile.upperArm+profile.forearm+9*(profile.handScale||1);
 const standingLegReach=profile.upperLeg+profile.lowerLeg+profile.ankle;
 // V5 hero is measured from visible shoulder to cuff and from crotch to sole.
 // The old single bone-ratio gate ignored raised shoulders and the pelvis,
 // and forced the previous narrow/short sleeve. Its visible landmark test
 // lives in test-hero-v5; preserve the unchanged NPC ratio guard here.
 if(id!=='hero'&&visibleArmReach/standingLegReach>.78)fail('arm-leg-proportion',context,{ratio:visibleArmReach/standingLegReach});
 if(context.action==='idle'&&['S','SE','E'].includes(context.dir))for(const side of ['far','near']){
  const tip=b['hand_'+side].y+9*(profile.handScale||1),relativeToHip=tip-b.pelvis.y;
  if(relativeToHip>5||relativeToHip< -30)fail('idle-hand-level',context,{side,relativeToHip});
 }
 for(const leg of g.legs){const upper=d3(leg.hip,leg.knee),lower=d3(leg.knee,leg.ankle);if(Math.abs(upper-profile.upperLeg)>eps||Math.abs(lower-profile.lowerLeg)>eps)fail('leg-length',context,{upper,lower,expected:[profile.upperLeg,profile.lowerLeg]});}
 // The 3D source chains have true bone lengths. 2D projections may shorten or
 // lengthen under this oblique camera, so never compare them to a flat-screen
 // length threshold. Work gestures are an explicit 2D IK override below.
 for(const side of ['far','near']){
  const q=g.points,upper=d3(q['shoulder_'+side],q['forearm_'+side]),lower=d3(q['forearm_'+side],q['hand_'+side]);
  if(Math.abs(upper-profile.upperArm)>eps||Math.abs(lower-profile.forearm)>eps)fail('source-arm-length',context,{side,upper,lower});
 }
 if(p.npc){
  if(p.npc.profile!==profile||p.npc.bodyH!==profile.bodyH)fail('clothing-profile',context,{});
  for(const r of p.npc.roots){const q=b['arm_'+r.side],dx=(r.uv[0]-.5)*p.npc.bodyW*g.flip,dy=(r.uv[1]-.5)*p.npc.bodyH,rot=p.npc.rotation;
   const expected={x:p.npc.bodyCenter.x+dx*Math.cos(rot)-dy*Math.sin(rot),y:p.npc.bodyCenter.y+dx*Math.sin(rot)+dy*Math.cos(rot)};
   if(dist(q,expected)>eps||dist(q,r)>eps)fail('shoulder-detached',context,{side:r.side,error:dist(q,expected)});
  }
  if(p.job?.prop){
   const prop=p.job.prop,hip=g.points.pelvis.z,center=g.project({l:0,f:prop.f,z:hip+prop.z+(profile.spine-43)*.48+p.npc.breath});
   if(![center.x,center.y,prop.z,prop.f].every(Number.isFinite)||dist(center,p.npc.bodyCenter)>profile.bodyH*.7)fail('prop-outside-body-reach',context,{center,bodyCenter:p.npc.bodyCenter});
   for(const side of p.npc.gripSides||[]){const a=b['arm_'+side],e=b['forearm_'+side],hand=b['hand_'+side];if(Math.abs(dist(a,e)-profile.upperArm)>eps||Math.abs(dist(e,hand)-profile.forearm)>eps)fail('work-arm-length',context,{side,upper:dist(a,e),lower:dist(e,hand)});}
   if(['read','carrybook','offerbook','offerplan','carrybox'].includes(context.action))for(const [i,side]of ['far','near'].entries()){
    const target=g.project({l:i?13:-13,f:prop.f,z:hip+prop.z+(profile.spine-43)*.48+p.npc.breath}),error=dist(target,b['hand_'+side]);
    if(error>2)fail('grip-unreachable',context,{side,error});
   }
  }
 }
}
for(const id of ids){details.profiles[id]={...H.getProfile(id)};for(const dir of dirs)for(const action of ['idle','walk','run','wave'])for(const phase of [0,.125,.25,.375,.5,.625,.75,.875])inspect(pose(id,action,dir,phase,phase*1.7),id,{id,dir,action,phase});}
for(const id of ids.slice(1))for(const dir of dirs)for(const action of work)for(const t of [0,.7,1.7])inspect(pose(id,action,dir,t/2.8,t),id,{id,dir,action,t});
check('five profiles keep their own limb dimensions and garment sockets',!failures.length,{samples,failures:failures.slice(0,12)});

// Capture halt/redirect at two different phases in each gait. Inspect NPCMotion
// feet and HeroRig's internal sample side by side: a hero-profile fallback can
// look fine when standing but creates a foot jump exactly at this boundary.
function actorPose(id,s,t){const options={...L.poseOptions(s),direction:undefined};return id==='hero'?H.pose(s.x,s.y,148,t,options):M.pose(s.x,s.y,148,t,{...options,npc:id,action:s.walking?s.gait:'idle'});}
const beforeContinuity=failures.length;
for(const id of ids)for(const gait of ['walk','run'])for(const age of [.39,.71])for(const operation of ['halt','redirect']){
 const m=L.create({height:148,character:id,x:200,y:180});m.move([{x:200,y:180},{x:700,y:370}],gait);const s0={...m.advance(age)},p0=actorPose(id,s0,age),internal=H.pose(s0.x,s0.y,148,age,L.poseOptions(s0));
 const sampleError=Math.max(...p0.contacts.map((p,i)=>dist(p.sole,internal.contacts[i].sole)));
 const s1=operation==='halt'?m.halt():m.move([{x:s0.x,y:s0.y},{x:s0.x-180,y:s0.y+140}],gait),p1=actorPose(id,s1,age);
 const rootJump=dist(s0,s1),feetJump=Math.max(...p1.contacts.map((p,i)=>dist(p.sole,p0.contacts[i].sole)));
 const record={id,gait,age,operation,rootJump,feetJump,sampleError,character:s1.character,routeCharacter:s1.route?.character};details.continuity.push(record);
 if(rootJump>eps||feetJump>eps||sampleError>eps||s1.character!==id||s1.route?.character!==id)fail('transition-discontinuity',{id,gait,age,operation},record);
 for(let i=1;i<=12;i++){const s=m.advance(.025);inspect(actorPose(id,s,age+i*.025),id,{id,gait,operation,followup:i});}
}
check('five profiles retain feet through halt and redirect',failures.length===beforeContinuity,{cases:details.continuity.length,maxFeetJump:Math.max(...details.continuity.map(r=>r.feetJump)),failures:failures.slice(beforeContinuity,beforeContinuity+12)});

let lib;try{lib=createRequire(import.meta.url)('@napi-rs/canvas');}catch{lib=createRequire(import.meta.url)('@napi-rs/canvas');}
const {createCanvas,Image,GlobalFonts}=lib;GlobalFonts.registerFromPath('C:/Windows/Fonts/msyh.ttc','Microsoft YaHei');
const assets={};for(const [key,meta]of Object.entries(w.window.ASSET_MANIFEST).filter(([key])=>/^(npc_|dir_|rig_)/.test(key))){const im=new Image();im.src=fs.readFileSync(path.join(root,meta.src));await im.decode();assets[key]=im;}
const proofs=[],beforeRender=failures.length;
function render(id,action,dir,phase,t){
 const p=pose(id,action,dir,phase,t),profile=p.gait3d.profile,canvas=createCanvas(360,330),c=canvas.getContext('2d');c.translate(180,275);
 const finite=Object.values(p.bones).every(q=>Number.isFinite(q.x)&&Number.isFinite(q.y)&&Math.abs(q.x)<1e4&&Math.abs(q.y)<1e4);let error=null;
 if(finite)try{(id==='hero'?H:M).draw(c,assets,p);}catch(e){error=e.message;}else error='Nonfinite or runaway bones rejected before native renderer';
 const data=c.getImageData(0,0,360,330).data;let minX=360,minY=330,maxX=-1,maxY=-1,painted=0,border=0;
 for(let y=0;y<330;y++)for(let x=0;x<360;x++){if(data[(y*360+x)*4+3]<16)continue;painted++;minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);if(x===0||x===359||y===0||y===329)border++;}
 const bbox={x:minX-180,y:minY-275,width:maxX-minX+1,height:maxY-minY+1};
 // Anatomical bounds include one complete arm outside a half torso plus a
 // mitten and shoes; head span is checked too. No arbitrary large map bounds.
 const xLimit=Math.max(profile.bodyW/2+profile.upperArm+profile.forearm+12,profile.head*.7);
 const topLimit=profile.ankle+profile.upperLeg+profile.lowerLeg+profile.spine+profile.bodyH/2+profile.head;
 const lowerLimit=profile.ankle+profile.hip*.5+4;
 const record={id,action,dir,phase,t,bbox,painted,border,error,xLimit,topLimit,lowerLimit};details.renders.push(record);
 if(error||border||painted<1200||bbox.x<-xLimit||bbox.x+bbox.width>xLimit||bbox.y<-topLimit||bbox.y+bbox.height>lowerLimit)fail('render-bounds',{id,action,dir,phase,t},record);
 if(dir==='SE'&&['idle','run','read','offerplan','carrybox','tablet'].includes(action))proofs.push({canvas,record});
}
for(const id of ids)for(const dir of dirs)for(const action of ['idle','walk','run','wave'])render(id,action,dir,.375,.73);
for(const id of ids.slice(1))for(const dir of ['S','SE','E','NE','N','SW'])for(const action of ['read','offerplan','carrybox','tablet','scan','repair'])render(id,action,dir,.4,1.1);
check('real renderer keeps profiles and props beside the character',failures.length===beforeRender,{cases:details.renders.length,failures:failures.slice(beforeRender,beforeRender+12)});
const cols=5,cw=220,ch=260,sheet=createCanvas(cols*cw,Math.ceil(proofs.length/cols)*ch+48),sc=sheet.getContext('2d');sc.fillStyle='#eef3e9';sc.fillRect(0,0,sheet.width,sheet.height);sc.fillStyle='#18365d';sc.font='bold 20px "Microsoft YaHei"';sc.fillText('当前角色 · 真实绘制抽样 / 统一 h=185',20,31);
proofs.forEach(({canvas,record},i)=>{const x=i%cols*cw,y=Math.floor(i/cols)*ch+48;sc.fillStyle='#fffaf0';sc.fillRect(x+5,y+5,cw-10,ch-10);sc.drawImage(canvas,70,50,220,240,x,y,220,240);sc.fillStyle='#335a60';sc.font='12px "Microsoft YaHei"';sc.fillText(`${record.id} · ${record.action} / ${record.dir}`,x+13,y+244);});
fs.writeFileSync(path.join(out,'character-render-proof.png'),sheet.toBuffer('image/png'));
const report={at:new Date().toISOString(),scope:'Current life/room idle/walk/run/gestures/work props; legacy morning-demo sit/bend/wash/stretch excluded',passed:checks.every(x=>x.pass),samples,checks,failures,details};
fs.writeFileSync(path.join(out,'character-design.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({passed:report.passed,samples,checks,failures:failures.slice(0,20)},null,2));if(!report.passed)process.exitCode=1;
