import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

// Exercise the real NPC pose AND renderer, including the stale module captured
// from the user's browser. --baseline freezes the original vulnerable rig.
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out=path.join(root,'work/npc-leg-fix');fs.mkdirSync(out,{recursive:true});
const baseline=process.argv.includes('--baseline'),label=baseline?'before':'after';
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
function runtime(legacy=false){
 const c={window:{},Math,console};vm.createContext(c);
 // Keep the vulnerable rig with its contemporaneous adapters. The current
 // runtime now requires profile/gait exports that the old rig never had;
 // supplying fake exports would change the baseline instead of replaying it.
 const source=name=>(baseline?'work/character-study/source-before/':'source/')+name+'.js';
 for(const f of ['assets/manifest.js',source('rig-v32-reference')])vm.runInContext(read(f),c,{filename:f});
 c.window.PreviousRig=c.window.HeroRig;
 for(const f of [baseline?'work/npc-leg-fix/rig-before.js':source('rig'),source('npc-rig'),legacy?'work/npc-leg-fix/runtime-motion-before.js':source('motion'),source('locomotion'),source('navigation'),source('life-layouts'),source('life-patrol')])vm.runInContext(read(f),c,{filename:f});
 return c.window;
}
const normal=runtime(),stale=runtime(true),checks=[],details={};
const check=(name,pass,detail)=>checks.push({name,pass:!!pass,detail});
const d3=(a,b)=>Math.hypot(a.l-b.l,a.f-b.f,a.z-b.z);
function inspect(p){
 let finite=Object.values(p.bones).every(b=>Number.isFinite(b.x)&&Number.isFinite(b.y));
 const legs=p.gait3d.legs.map(l=>({upper:d3(l.hip,l.knee),lower:d3(l.knee,l.ankle),reach:d3(l.hip,l.ankle)}));
 finite&&=p.contacts.every(c=>[c.x,c.y,c.sole.x,c.sole.y].every(Number.isFinite));
 return {finite,maxReach:Math.max(...legs.map(l=>l.reach)),maxUpper:Math.max(...legs.map(l=>l.upper)),maxLower:Math.max(...legs.map(l=>l.lower))};
}
function options(w,s,npc='guyan'){return {...w.Locomotion.poseOptions(s),npc,action:s.walking?s.gait:'idle'};}
function npcPose(w,s,t,extra={}){return w.NPCMotion.pose(s.x,s.y,148,t,{...options(w,s),...extra});}
const phaseCases=[];
for(const npc of ['ahe','guyan','xiaolan','xiaomai'])for(const gait of ['walk','run'])for(let i=0;i<8;i++){
 const theta=i*Math.PI/4,m=normal.Locomotion.create({height:148,x:0,y:0});
 m.move([{x:0,y:0},{x:Math.sin(theta)*800,y:Math.cos(theta)*400}],gait);
 const s=m.advance(1.3),correct=npcPose(normal,s,1.3,{npc});
 for(const phase of [-100,60/.9,120/.9,NaN,Infinity]){
  const p=npcPose(normal,s,120,{npc,phase}),a=inspect(p);
  phaseCases.push({npc,gait,direction:i,phase:String(phase),...a,footError:Math.max(...p.contacts.map((f,j)=>Math.hypot(f.x-correct.contacts[j].x,f.y-correct.contacts[j].y)))});
 }
 const p=npcPose(stale,s,120,{npc}),a=inspect(p);
 phaseCases.push({npc,gait,direction:i,phase:'stale motion t=120',...a,footError:Math.max(...p.contacts.map((f,j)=>Math.hypot(f.x-correct.contacts[j].x,f.y-correct.contacts[j].y)))});
}
details.phaseCases=phaseCases;
check('route owns phase despite caller values and captured old motion',phaseCases.every(x=>x.finite&&x.footError<1e-6&&x.maxReach<=41+1e-6),{cases:phaseCases.length,maxFootError:Math.max(...phaseCases.filter(x=>Number.isFinite(x.footError)).map(x=>x.footError)),nonfinite:phaseCases.filter(x=>!x.finite).length});

// Real autonomous patrol, including wait at endpoints, player-yield, close
// encounters, hidden-tab pause, and occasional 250 ms frames.
const patrol=normal.LifePatrol.create(normal.LifeLayouts.street);let time=0,frame=0,maxReach=0,finite=true,pausedFrames=0,stops=0,restarts=0,lastWalking=true;
while(time<900){
 const dt=frame%41===0?.25:1/60,cycle=time%29;
 const actor=patrol.actors.guyan,hero=cycle>11&&cycle<12?{x:actor.x+35,y:actor.y,walking:false}:{x:805,y:860,walking:cycle>7&&cycle<9};
 if(frame%113===0){const before={...actor};patrol.update(0,hero);const after=patrol.actors.guyan;finite&&=before.x===after.x&&before.y===after.y&&before.phase===after.phase;pausedFrames++;}
 patrol.update(dt,hero);time+=dt;frame++;
 const s=patrol.actors.guyan,a=inspect(npcPose(normal,s,time));finite&&=a.finite;maxReach=Math.max(maxReach,a.maxReach);
 if(s.walking!==lastWalking){s.walking?restarts++:stops++;lastWalking=s.walking;}
}
details.patrol={seconds:time,frames:frame,pausedFrames,stops,restarts,maxReach,finite};
check('15 minute patrol stays finite through pauses/yield/restart',finite&&maxReach<=41+1e-6&&stops>40&&restarts>40,details.patrol);

// Inject invalid contact coordinates through the same route interface used by
// movement. Test the full pose, not just a defensive helper's return value.
const invalid=[],invalidStates=[];
for(const value of [1e8,-1e8,Infinity,NaN])for(const channel of ['at','override','transition','rest']){
 const m=normal.Locomotion.create({height:148,x:200,y:200});m.move([{x:200,y:200},{x:700,y:450}],'walk');const s={...m.advance(.6)};
 const bad={x:value,y:value};s.route={...s.route};
 if(channel==='at')s.route.atAnatomical=()=>bad;
 if(channel==='override')s.route.contactOverride=()=>bad;
 if(channel==='transition')s.route.transition={same:false,phase:s.phase,age:0,feet:[{...bad,lift:value,planted:false},{...bad,lift:value,planted:false}]};
 if(channel==='rest'){s.walking=false;s.route.restFeet=[{...bad,lift:value},{...bad,lift:value}];s.route.stopAge=0;}
 invalidStates.push({state:s,value:String(value),channel});
 try{const a=inspect(npcPose(normal,s,60));invalid.push({value:String(value),channel,...a});}catch(e){invalid.push({value:String(value),channel,finite:false,error:e.message});}
}
details.invalidContacts=invalid;
check('invalid route contacts cannot create nonfinite or overlong legs',invalid.every(a=>a.finite&&a.maxReach<=41+1e-6&&a.maxUpper<=20+1e-6&&a.maxLower<=21+1e-6),invalid);
const solve=[];
for(const ankle of [{l:1e8,f:-1e8,z:19},{l:NaN,f:0,z:19},{l:0,f:Infinity,z:19},{l:0,f:0,z:-Infinity}]){
 const hip={l:0,f:0,z:60};try{const p=normal.HeroRig.solve3d(hip,ankle),end=p.ankle||ankle;solve.push({input:Object.fromEntries(Object.entries(ankle).map(([k,v])=>[k,String(v)])),finite:[p.knee.l,p.knee.f,p.knee.z,end.l,end.f,end.z].every(Number.isFinite),upper:d3(hip,p.knee),lower:d3(p.knee,end),reach:d3(hip,end)});}catch(e){solve.push({finite:false,error:e.message});}
}
details.solve=solve;check('IK helper bounds finite and unreachable targets',solve.every(a=>a.finite&&a.upper<=20+1e-6&&a.lower<=21+1e-6&&a.reach<=41+1e-6),solve);

let canvasLib;try{canvasLib=createRequire(import.meta.url)('@napi-rs/canvas');}catch{canvasLib=createRequire(import.meta.url)('@napi-rs/canvas');}
const {createCanvas,Image,GlobalFonts}=canvasLib;GlobalFonts.registerFromPath('C:/Windows/Fonts/msyh.ttc','Microsoft YaHei');
const assets={};for(const [key,meta]of Object.entries(normal.ASSET_MANIFEST).filter(([k])=>k.startsWith('npc'))){const im=new Image();im.src=fs.readFileSync(path.join(root,meta.src));await im.decode();assets[key]=im;}
function render(w,s,t,npc='guyan'){
 const canvas=createCanvas(512,512),c=canvas.getContext('2d'),p=npcPose(w,s,t,{npc});c.translate(256-s.x,410-s.y);
 const numeric=inspect(p),safe=numeric.finite&&Object.values(p.bones).every(b=>Math.abs(b.x)<1e7&&Math.abs(b.y)<1e7);
 // Native Skia can abort on NaN paths; reject that invalid geometry as a test
 // failure before entering native code. Normal and stale-phase cases draw.
 let error=safe?null:'Unsafe geometry rejected before native Canvas';if(safe)try{w.NPCMotion.draw(c,assets,p);}catch(e){error=e.message;}
 const rgba=c.getImageData(0,0,512,512).data;let minX=512,minY=512,maxX=-1,maxY=-1,painted=0,outside=0;
 for(let y=0;y<512;y++)for(let x=0;x<512;x++){if(rgba[(y*512+x)*4+3]<8)continue;painted++;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);if(x<166||x>346||y<210||y>455)outside++;}
 return {canvas,p,record:{npc,t,error,drawAttempted:safe,painted,outside,bbox:{x:minX-256,y:minY-410,width:maxX-minX+1,height:maxY-minY+1},...numeric}};
}
function sheet(filename,items,cols,title){
 const cw=220,ch=244,header=58,canvas=createCanvas(cw*cols,ch*Math.ceil(items.length/cols)+header),c=canvas.getContext('2d');c.fillStyle='#eef4ee';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#143b58';c.font='bold 23px "Microsoft YaHei"';c.fillText(title,20,37);
 items.forEach((r,i)=>{const x=(i%cols)*cw,y=Math.floor(i/cols)*ch+header;c.fillStyle='#fffaf0';c.fillRect(x+6,y+6,cw-12,ch-12);c.strokeStyle='#d0ded7';c.strokeRect(x+6,y+6,cw-12,ch-12);c.drawImage(r.canvas,146,200,220,255,x,y-5,220,255);c.fillStyle=r.record.outside?'#b0383b':'#1a5960';c.font='14px "Microsoft YaHei"';c.fillText(r.title,x+13,y+218);c.font='12px "Microsoft YaHei"';c.fillText(`腿链 ${r.record.maxReach.toFixed(2)} · 越界像素 ${r.record.outside}`,x+13,y+236);});
 fs.writeFileSync(path.join(out,filename),canvas.toBuffer('image/png'));
}
const renderCases=[],directionCards=[];
for(const gait of ['walk','run'])for(const t of [60,120])for(let i=0;i<8;i++){
 const theta=i*Math.PI/4,m=normal.Locomotion.create({height:148,x:0,y:0});m.move([{x:0,y:0},{x:Math.sin(theta)*1000,y:Math.cos(theta)*500}],gait);const s=m.advance(1.3);
 const r=render(stale,s,t);r.title=`旧动作 ${gait==='walk'?'走':'跑'} ${normal.HeroRig.directions[i]} · ${t}s`;renderCases.push(r.record);directionCards.push(r);
}
sheet(`npc-directions-${label}.png`,directionCards,8,`${baseline?'修复前故障复现':'修复后实际渲染'} · 旧动作模块 + 8方向走跑`);
const snapshots=[],actualPatrol=normal.LifePatrol.create(normal.LifeLayouts.street);let last=0;
for(const target of [3,20,60,120]){while(last<target-1e-8){const dt=Math.min(.05,target-last);actualPatrol.update(dt,{x:805,y:860,walking:false});last+=dt;}snapshots.push({t:target,state:{...actualPatrol.actors.guyan}});}
const patrolCards=[];for(const w of [normal,stale])for(const snap of snapshots){const r=render(w,snap.state,snap.t);r.title=`${w===normal?'当前模块':'浏览器旧模块'} · ${snap.t}s`;patrolCards.push(r);renderCases.push(r.record);}
sheet(`npc-patrol-${label}.png`,patrolCards,4,`${baseline?'修复前故障复现':'修复后真实巡逻'} · 站立、折返与长时运行`);
details.renders=renderCases;check('real NPCMotion.draw stays inside local character bounds',renderCases.every(r=>!r.error&&r.painted>500&&r.outside===0&&r.finite),{cases:renderCases.length,maxOutside:Math.max(...renderCases.map(r=>r.outside)),maxWidth:Math.max(...renderCases.map(r=>r.bbox.width)),maxHeight:Math.max(...renderCases.map(r=>r.bbox.height))});
const invalidPixels=invalidStates.map(({state,value,channel})=>({...render(normal,state,60).record,value,channel}));
details.invalidPixels=invalidPixels;check('corrupt contact fallback remains visibly beside the actor root',invalidPixels.every(r=>!r.error&&r.painted>500&&r.outside===0&&r.finite),invalidPixels.map(r=>({value:r.value,channel:r.channel,painted:r.painted,outside:r.outside,bbox:r.bbox})));
const report={at:new Date().toISOString(),baseline,passed:checks.every(c=>c.pass),checks,details};fs.writeFileSync(path.join(out,`npc-leg-safety-${label}.json`),JSON.stringify(report,null,2));console.log(JSON.stringify({baseline,passed:report.passed,checks},null,2));if(!report.passed)process.exitCode=1;
