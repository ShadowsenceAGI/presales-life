import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),out=path.join(root,'work/npc-v12-1/qa');
const box={window:{},console};vm.createContext(box);
const sources=['assets/manifest.js','source/rig-v32-reference.js','source/rig.js','source/npc-rig.js','source/motion.js','source/locomotion.js'];
for(const f of sources)vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),box,{filename:f});
const W=box.window,ids=['ahe','guyan','xiaolan','xiaomai'],dt=1/120;
const d3=(a,b)=>Math.hypot(a.l-b.l,a.f-b.f,a.z-b.z),d2=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const result={sourceSnapshots:Object.fromEntries(sources.map(f=>[f,{mtime:fs.statSync(path.join(root,f)).mtime.toISOString(),bytes:fs.statSync(path.join(root,f)).size}])),samples:0,renderedChains:0,nonfinite:[],clamps:[],clampCount:0,clampsByCase:{},maxClampDistance:{value:0},maxBoneError:0,maxGroundBoneError:0,maxBoneWorldStep:{value:0},maxSupportError:{value:0},maxStanceSlip:{value:0},maxPartialWeightSupportError:{value:0},maxPartialVerticalError:{value:0},maxViewSwitchSupportShift:{value:0},maxAnkleStepStableView:{value:0},maxShoeHeadingStep:{value:0},maxStaticBoundaryAnkleStep:{value:0},maxBodyDrop:{value:0},transitionPeaks:{},supportPairs:0,fullSupportSamples:0,scenarios:{}};
function pose(m,t,id){const a=m.state;return W.NPCMotion.pose(a.x,a.y,148,t,{...W.Locomotion.poseOptions(a),npc:id,action:a.walking?a.gait:'idle'});}
function pt(p,side,type){const q=p.bones['foot_'+side],c=p.npc11?.chains.find(c=>c.leg.side===side);if(!c)return null;const v=c.shoe[type];return{x:p.x+(q.x+v.x*c.artFlip)*p.scale,y:p.y+(q.y+v.y)*p.scale};}
const updateMax=(key,value,info)=>{if(value>result[key].value)result[key]={value,...info};};
function inspect(p,prev,tag){
 result.samples++;const g=p.gait3d,profile=p.npc.profile,info={...tag,dir:g.dir,phase:g.phase,weight:p.npc11?.weight??0};
 for(const [key,b] of Object.entries(p.bones)){
  if(!Number.isFinite(b.x)||!Number.isFinite(b.y)){if(result.nonfinite.length<20)result.nonfinite.push({...info,bone:key});}
  if(prev){const a=prev.bones[key];updateMax('maxBoneWorldStep',Math.hypot(p.x+b.x*p.scale-prev.x-a.x*prev.scale,p.y+b.y*p.scale-prev.y-a.y*prev.scale),{...info,bone:key});}
 }
 for(const l of g.legs)result.maxGroundBoneError=Math.max(result.maxGroundBoneError,Math.abs(d3(l.hip,l.knee)-profile.upperLeg),Math.abs(d3(l.knee,l.ankle)-profile.lowerLeg));
 if(prev&&!!p.npc11!==!!prev.npc11)for(const side of ['far','near']){
  const a=p.bones['foot_'+side],b=prev.bones['foot_'+side];updateMax('maxStaticBoundaryAnkleStep',Math.hypot(p.x+a.x*p.scale-prev.x-b.x*prev.scale,p.y+a.y*p.scale-prev.y-b.y*prev.scale),{...info,side,entering:!!p.npc11,from:prev.gait3d.dir,to:g.dir});
 }
 if(!p.npc11)return;
 updateMax('maxBodyDrop',p.npc11.drop,info);
 for(const c of p.npc11.chains){
  result.renderedChains++;const i=c.leg.side==='far'?0:1;const side=c.leg.side;
  result.maxBoneError=Math.max(result.maxBoneError,Math.abs(d3(c.hip,c.knee)-profile.upperLeg),Math.abs(d3(c.knee,c.ankle)-profile.lowerLeg));
  if(c.clamped){result.clampCount++;const key=[info.id,info.gait,info.scenario,info.direction].join('/');result.clampsByCase[key]=(result.clampsByCase[key]||0)+1;updateMax('maxClampDistance',d3(c.requestedAnkle,c.ankle),{...info,side});if(result.clamps.length<30)result.clamps.push({...info,side,requested:c.requestedAnkle,actual:c.ankle});}
  const support=pt(p,side,c.shoe.anchor);
  if(!Number.isFinite(support.x)||!Number.isFinite(support.y)){if(result.nonfinite.length<20)result.nonfinite.push({...info,side,kind:'actual shoe support'});}
  if(p.contacts[i].planted&&p.npc11.weight>.999999){
   const expected={x:p.contacts[i].x+(c.shoe.anchorOffset.x*c.artFlip+c.restShift.x)*p.scale,y:p.contacts[i].y+(c.shoe.anchorOffset.y+c.restShift.y)*p.scale};
   updateMax('maxSupportError',d2(support,expected),{...info,side,anchor:c.shoe.anchor,support,expected});result.fullSupportSamples++;
  }
  if(p.npc11.weight<.999999&&c.leg.u<g.stance&&Math.abs(c.leg.ankle.z-profile.ankle)<1e-8){
   const expected={x:p.contacts[i].x+(c.shoe.anchorOffset.x*c.artFlip+c.restShift.x)*p.scale,y:p.contacts[i].y+(c.shoe.anchorOffset.y+c.restShift.y)*p.scale};
   updateMax('maxPartialWeightSupportError',d2(support,expected),{...info,side,anchor:c.shoe.anchor,support,expected});
   updateMax('maxPartialVerticalError',Math.abs(support.y-expected.y),{...info,side,anchor:c.shoe.anchor,support,expected});
  }
  const old=prev?.npc11?.chains.find(q=>q.leg.side===side);
  if(old&&(g.view!==prev.gait3d.view||g.flip!==prev.gait3d.flip)&&p.contacts[i].planted&&prev.contacts[i].planted&&c.shoe.anchor===old.shoe.anchor){
   const before=pt(prev,side,old.shoe.anchor);updateMax('maxViewSwitchSupportShift',d2(support,before),{...info,side,anchor:c.shoe.anchor,from:prev.gait3d.dir,to:g.dir,support,before,groundDelta:d2(p.contacts[i],prev.contacts[i])});
  }
  if(old){
   const q=p.bones['foot_'+side],r=prev.bones['foot_'+side];updateMax('maxAnkleStepStableView',Math.hypot((q.x-r.x)*p.scale,(q.y-r.y)*p.scale),{...info,side});
   if(c.artView!==old.artView||c.artFlip!==old.artFlip)updateMax('maxShoeHeadingStep',d2(pt(p,side,c.shoe.anchor),pt(prev,side,c.shoe.anchor)),{...info,side,previousArt:old.artView,artView:c.artView,previousFlip:old.artFlip,artFlip:c.artFlip,planted:p.contacts[i].planted});
   if(c.shoe.anchor===old.shoe.anchor&&p.contacts[i].planted&&prev.contacts[i].planted&&p.npc11.weight>.999999&&prev.npc11.weight>.999999&&Math.floor(g.phase+i*.5)===Math.floor(prev.gait3d.phase+i*.5)){
    const before=pt(prev,side,old.shoe.anchor),slip=d2(support,before);updateMax('maxStanceSlip',slip,{...info,side,anchor:c.shoe.anchor,support,before});result.supportPairs++;
   }
  }
 }
}
for(const id of ids)for(const gait of ['walk','run'])for(let direction=0;direction<8;direction++)for(const scenario of ['direct','corner','reroute-halt-start','reverse-halt-start']){
 const theta=direction*Math.PI/4,origin={x:500,y:500},point=(d,angle=theta,from=origin)=>({x:from.x+Math.sin(angle)*d,y:from.y+Math.cos(angle)*d*.5});
 const m=W.Locomotion.create({character:id,height:148,x:500,y:500}),start=m.state;
 let points=scenario==='corner'?[origin,point(90),point(90,theta+Math.PI/2,point(90))]:[origin,point(1500)];
 m.move(points,gait);let previous=pose(m,0,id),time=0,rerouted=false,halted=false,restarted=false;
 const duration=scenario==='direct'?5:scenario==='corner'?m.duration+.5:5;
 for(let f=0;f<Math.ceil(duration/dt);f++){
  time=f*dt;let event='';
  if(scenario==='reroute-halt-start'||scenario==='reverse-halt-start'){
   if(!rerouted&&time>=1.1){const a={x:m.state.x,y:m.state.y};m.move([a,point(180,theta+(scenario==='reverse-halt-start'?Math.PI:Math.PI/2),a)],gait);rerouted=true;event=scenario==='reverse-halt-start'?'reverse':'reroute';}
   if(!halted&&time>=1.63){m.halt();halted=true;event='halt';}
   if(!restarted&&time>=2.1){const a={x:m.state.x,y:m.state.y};m.move([a,point(180,theta-Math.PI/4,a)],gait);restarted=true;event='restart';}
  }
  m.advance(dt);const p=pose(m,time,id);inspect(p,previous,{id,gait,direction,scenario,time,event});
  if(event){result.transitionPeaks[event]??={maxFootJump:0,records:[]};const q=result.transitionPeaks[event];const jump=Math.max(...['far','near'].map(side=>{const a=p.bones['foot_'+side],b=previous.bones['foot_'+side];return Math.hypot(p.x+a.x*p.scale-previous.x-b.x*previous.scale,p.y+a.y*p.scale-previous.y-b.y*previous.scale);}));if(jump>q.maxFootJump){q.maxFootJump=jump;q.records=[{id,gait,direction,time,jump,from:previous.gait3d.dir,to:p.gait3d.dir,previousWeight:previous.npc11?.weight,weight:p.npc11?.weight}];}}
  previous=p;
 }
 result.scenarios[scenario]=(result.scenarios[scenario]||0)+1;
}
result.checks={finite:result.nonfinite.length===0,noRenderChainClamp:result.clamps.length===0,fixedBoneLengths:result.maxBoneError<1e-10,fixedGroundBoneLengths:result.maxGroundBoneError<1e-10,fullWeightSupportsMatchGround:result.maxSupportError.value<1e-8,allViewStanceDoesNotSlide:result.maxStanceSlip.value<1e-8,viewSwitchSupportWithin2px:result.maxViewSwitchSupportShift.value<=2,settleGroundSupportWithin2px:result.maxPartialWeightSupportError.value<=2,settleVerticalSupportExact:result.maxPartialVerticalError.value<1e-8};
result.passed=Object.values(result.checks).every(Boolean);
fs.writeFileSync(path.join(out,'npc-v12-1-route-integration.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));if(!result.passed)process.exitCode=1;


