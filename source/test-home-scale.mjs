import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),out=path.join(root,'work/proportion-v42');
const box={window:{},console};vm.createContext(box);
for(const f of ['assets/manifest.js','source/rig-v32-reference.js','source/rig.js','source/npc-rig.js','source/motion.js','source/locomotion.js','source/navigation.js','source/room-scene.js','source/life-layouts.js','source/life-scene.js']){if(f==='source/rig.js')box.window.PreviousRig=box.window.HeroRig;vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),box,{filename:f});}
const {HeroRig:R,Locomotion:L,Navigation:N,LifeLayouts:Layouts,RoomScene:S}=box.window,h=Layouts.home.heroHeight,home=Layouts.home;
assert.equal(h,270);assert.equal(Layouts.street.heroHeight||150,150);assert.equal(home.navigation.radius,39);
// Fingerprint of the street geometry in the V4.2 reference layout.
assert.equal(createHash('sha256').update(JSON.stringify(Layouts.street)).digest('hex'),
  '94e9dc732e8dac942abe0556c19bc5345825d602f403c6e5cf0da5aa6d3c0e13',
  'street geometry and positions must remain unchanged');
const live=fs.readFileSync(path.join(root,'source/life.js'),'utf8');assert(live.includes('height:layout.heroHeight||150,x:layout.entrance[0]'),'scene entry uses the render height in locomotion');
const nodes=[{id:'entrance',spot:home.entrance},...home.points],reports=[];let frames=0,maxSlip=0;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),renderSamples=[];
for(const a of nodes)for(const b of nodes)if(a!==b){
 const route=N.route(a.spot,b.spot,home.navigation);assert(route.points.length,`${a.id} to ${b.id}: ${route.reason}`);
 const mover=L.create({height:h,x:a.spot[0],y:a.spot[1]});mover.move(route.points);let last=null,t=0,reach=0,routeSlip=0;
 while(t<mover.duration+.3){const dt=1/60;t+=dt;const state=mover.advance(dt),p=R.pose(state.x,state.y,h,t,L.poseOptions(state));frames++;assert(N.isWalkable(state,home.navigation));for(const foot of p.contacts)if(foot.planted)assert(N.isWalkable(foot.sole,{...home.navigation,radius:0}),`planted foot in furniture: ${a.id} to ${b.id}`);assert(p.gait3d.maxReach<=p.gait3d.profile.upperLeg+p.gait3d.profile.lowerLeg+1e-7);reach=Math.max(reach,p.gait3d.maxReach);
  if(last&&state.walking&&last.walking)for(let i=0;i<2;i++){if(p.contacts[i].planted&&last.p.contacts[i].planted&&Math.floor(p.gait3d.phase+i*.5)===Math.floor(last.p.gait3d.phase+i*.5))routeSlip=Math.max(routeSlip,dist(p.contacts[i].sole,last.p.contacts[i].sole));}
  if(t>mover.duration/2&&!renderSamples.some(s=>s.id===`${a.id}-${b.id}`))renderSamples.push({id:`${a.id}-${b.id}`,p});
  last={p,walking:state.walking};
 }
 assert(dist(mover.state,{x:b.spot[0],y:b.spot[1]})<1e-6);assert(routeSlip<1e-6);maxSlip=Math.max(maxSlip,routeSlip);reports.push({from:a.id,to:b.id,duration:mover.duration,waypoints:route.points.length,length:route.length,maxReach:reach,maxFootSlip:routeSlip});
}
const {createCanvas,Image}=createRequire(import.meta.url)('@napi-rs/canvas'),A={};
for(const [k,v] of Object.entries(box.window.ASSET_MANIFEST)){if(!/^(npc_|dir_|rig_)/.test(k))continue;const im=new Image();im.src=fs.readFileSync(path.join(root,v.src));await im.decode();A[k]=im;}
for(const point of home.points){const direction=S.direction(point.look[0]-point.spot[0],point.look[1]-point.spot[1]);renderSamples.push({id:point.id,p:R.pose(...point.spot,h,0,{direction})});}
const clipChecks=[];
for(const sample of renderSamples){const raw=createCanvas(1536,1024),clipped=createCanvas(1536,1024),rc=raw.getContext('2d'),cc=clipped.getContext('2d'),p=sample.p;R.draw(rc,A,p);for(const o of home.occluders){const mask=S.occlusionMaskAt(o,p.y);if(mask.length<3)continue;cc.beginPath();cc.rect(0,0,1536,1024);mask.forEach((v,i)=>i?cc.lineTo(...v):cc.moveTo(...v));cc.closePath();cc.clip('evenodd');}R.draw(cc,A,p);
 const a=rc.getImageData(0,0,1536,1024).data,b=cc.getImageData(0,0,1536,1024).data,limit=Math.floor(p.y+Math.min(p.bones.neck.y,p.bones.head.y)*p.scale);let headLost=0,totalClipped=0,headPixels=0;
 for(let y=0;y<1024;y++)for(let x=0;x<1536;x++){const i=(y*1536+x)*4+3;if(a[i]>32&&y<limit)headPixels++;if(a[i]>32&&b[i]<a[i]-32){totalClipped++;if(y<limit)headLost++;}}
 assert(headPixels>1000);assert.equal(headLost,0,`head/hair must remain visible at ${sample.id}`);clipChecks.push({id:sample.id,headPixels,headPixelsLost:headLost,foregroundOccludedPixels:totalClipped});
}
const output={passed:true,heroHeight:h,streetHeight:Layouts.street.heroHeight||150,homeRadius:home.navigation.radius,routes:reports.length,frames,maxFootSlip:maxSlip,report:reports,clipping:clipChecks};fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'home-scale-checks.json'),JSON.stringify(output,null,2));console.log(JSON.stringify({passed:true,height:h,routes:reports.length,frames,maxFootSlip:maxSlip,headClipChecks:clipChecks.length,headPixelsLost:0},null,2));
