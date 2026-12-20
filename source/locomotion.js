/* One ground-distance clock for the accepted rig, every room and the life street.
   x/y are scene pixels; floor depth is projected at 1:2, exactly as rig.js.
   A cycle contains TWO footfalls. Never turn pixels/second into a free-running timer. */
(function(){'use strict';
const G=.5,DIRS=['S','SE','E','NE','N','NW','W','SW'],EPS=1e-7;
const GAITS=window.HeroRig.gaits;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const direction=h=>DIRS[(Math.round(h/(Math.PI/4))+8)%8];
function geometry(points){
 const segments=[];let length=0,screenLength=0;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy/G);
  if(d<EPS)continue;
  const screen=Math.hypot(dx,dy),heading=Math.atan2(dx,dy/G);
  segments.push({a,b,dx,dy,d,start:length,screenStart:screenLength,screen,q:screen/d,heading,index:i,order:segments.length});length+=d;screenLength+=screen;
 }
 function at(distance){
  if(!segments.length)return {...points[0]};
  const s=segments.find(s=>distance<s.start+s.d)||segments.at(-1),u=(distance-s.start)/s.d;
  return {x:s.a.x+s.dx*u,y:s.a.y+s.dy*u,heading:s.heading,segment:s.index};
 }
 return {segments,length,screenLength,at};
}
function create(options={}){
 const requestedPace=options.pace||1;
 const height=options.height||150,scale=height/185,character=options.character||options.npc||'hero',profile=window.HeroRig.getProfile(character);
 const pace=character==='hero' && requestedPace>1 ? requestedPace*(window.Consultant?.travelScale ?? 1) : requestedPace;
 const GAITS=window.HeroRig.gaitsFor?.(character)||window.HeroRig.gaits;
 let state={x:options.x||0,y:options.y||0,character,dir:options.dir||'NW',walking:false,gait:'walk',phase:0,speed:0,speedGround:0,distance:0,stopAge:1},plan=null,time=0,halted=null,pendingTurn=null;
 function capturePose(actor){
  const opts=poseOptions(actor);
  return character!=='hero'&&window.NPCRig?.pose
   ?window.NPCRig.pose(actor.x,actor.y,height,0,{...opts,npc:character})
   :window.HeroRig?.pose(actor.x,actor.y,height,0,opts);
 }
 function move(points,preference='auto'){
  if(!points?.length){halt();return state;}
  const g=geometry(points),previous=state;
  if(g.length<EPS){state={...state,...points.at(-1),walking:false,speed:0,speedGround:0,route:null};plan=null;halted=null;pendingTurn=null;return state;}
  // A short-legged NPC must unload its old support before reversing. Holding
  // the old left/right ground tracks through a 180-degree hip reversal makes
  // the two fixed-length legs unreachable. Complete the existing 0.24s settle,
  // pivot at rest, then start the new route. The accepted hero path is unchanged.
  if(pendingTurn){pendingTurn={points,preference};return state;}
  if(character!=='hero'&&previous.walking&&Math.cos(g.segments[0].heading-(previous.heading||0))<-.10){
   halt();pendingTurn={points,preference};return state;
  }
  // Ten projected walking steps are enough room to benefit from a run.
  const runThreshold=pace>1?2.1:5;
  const gait=preference==='auto'?(g.length>GAITS.walk.stride*scale*runThreshold?'run':'walk'):preference;
  const spec=GAITS[gait]||GAITS.walk,stride=spec.stride*scale,cap=stride*spec.cycles*pace,accel=cap/(pace>1?.16:.28),brake=cap/(pace>1?.18:.30);
  const phase=previous.phase||0,offset=phase*stride;
  const same=previous.walking&&previous.gait===gait;
  const v0=(same || (window.Consultant && character==='hero' && previous.walking))?previous.speedGround*Math.max(0,Math.cos((previous.heading||0)-g.segments[0].heading)):0;
  const speeds=[Math.min(cap,v0)];
  for(let i=1;i<g.segments.length;i++){
   const dot=Math.cos(g.segments[i].heading-g.segments[i-1].heading);
   speeds.push(cap*Math.max(.12,Math.pow((1+dot)/2,1.2)));
  }
  speeds.push(0);
  for(let i=1;i<speeds.length;i++)speeds[i]=Math.min(speeds[i],Math.sqrt(speeds[i-1]**2+2*accel*g.segments[i-1].d));
  for(let i=speeds.length-2;i>=0;i--)speeds[i]=Math.min(speeds[i],Math.sqrt(speeds[i+1]**2+2*brake*g.segments[i].d));
  let duration=0;
  for(let i=0;i<g.segments.length;i++){
   const s=g.segments[i],a=speeds[i],b=speeds[i+1];
   const peak=Math.min(cap,Math.sqrt((2*accel*brake*s.d+brake*a*a+accel*b*b)/(accel+brake)));
   const ta=(peak-a)/accel,td=(peak-b)/brake,da=(a+peak)*ta/2,dd=(b+peak)*td/2,dc=Math.max(0,s.d-da-dd),tc=dc/peak;
   Object.assign(s,{v0:a,v1:b,peak,ta,td,tc,da,dc,begin:duration,duration:ta+tc+td});duration+=s.duration;
  }
  // Preserve a planted foot on a same-gait redirect until its next lift.
  const anchors=[],oldPose=previous.route&&window.HeroRig?capturePose(previous):null;
  if(same&&previous.route){for(let i=0;i<2;i++){
   const ph=phase+i*.5,u=((ph%1)+1)%1,stance=gait==='run'?.34:.62;
   if(u<stance){const cycle=Math.floor(ph),virtual=(cycle-i*.5+spec.stride*stance/2/spec.stride)*stride;
    const p=previous.route.atAnatomical(virtual),h=previous.route.headingAtAnatomical(virtual),l=(i===0?-1:1)*profile.hip;
    anchors[i]={cycle,x:oldPose?.contacts[i].x??p.x+l*Math.cos(h)*scale,y:oldPose?.contacts[i].y??p.y-l*Math.sin(h)*G*scale};
   }
  }}
  const transition=oldPose?{same,phase,heading:profile.heroV7?oldPose.gait3d.heading:undefined,feet:oldPose.contacts.map((f,i)=>({x:f.x,y:f.y,lift:oldPose.gait3d.legs[i].ankle.z-oldPose.gait3d.ankleHeight,planted:f.planted,...(oldPose.npc11?{artHeading:oldPose.npc11.chains[i].artHeading}:{})}))}:null;
  const entryWeight=character==='hero' ? window.Consultant?.motionWeight(previous.route,previous.walking) : undefined;
  plan={...g,gait,stride,offset,phase,cap,accel,brake,duration,anchors,entryWeight,previous:!!oldPose,transition};halted=null;time=0;state=sample(0);return state;
 }
 function sample(t){
  const p=plan,done=t>=p.duration,clipped=Math.min(t,p.duration),s=p.segments.find(s=>clipped<s.begin+s.duration)||p.segments.at(-1),u=clamp(clipped-s.begin,0,s.duration);
  let d,v;if(u<s.ta){v=s.v0+p.accel*u;d=s.v0*u+p.accel*u*u/2;}
  else if(u<s.ta+s.tc){v=s.peak;d=s.da+s.peak*(u-s.ta);}
  else{const z=u-s.ta-s.tc;v=Math.max(s.v1,s.peak-p.brake*z);d=s.da+s.dc+s.peak*z-p.brake*z*z/2;}
  const distance=done?p.length:s.start+clamp(d,0,s.d),position=p.at(distance),phase=p.phase+distance/p.stride,stopAge=Math.max(0,t-p.duration);
  // Held world contacts must start with the old hip axis as well as the old
  // foot points. An instantaneous heading change can make a preserved foot
  // unreachable and cause the leg solver to move it on the redirect frame.
  // Only the hero blends its facing; the route and future footfalls are intact.
  const turn=clamp(clipped/.18,0,1),turnWeight=turn*turn*(3-2*turn),startHeading=p.transition?.heading;
  let facing=position.heading;
  if(character==='hero'){
   const previous=p.segments[s.order-1],next=p.segments[s.order+1];
   // The body anticipates a corner by a fraction of a step. Both shoes keep
   // their planned world contacts and the root stays on the walkable path.
   for(const [left,right] of [[previous,s],[s,next]]){
    if(!left||!right)continue;
    const half=Math.min(p.stride*.24,left.d*.4,right.d*.4),corner=right.start;
    if(Math.abs(distance-corner)>half)continue;
    const u=clamp(.5+(distance-corner)/(2*half),0,1),w=u*u*(3-2*u);
    const delta=Math.atan2(Math.sin(right.heading-left.heading),Math.cos(right.heading-left.heading));
    facing=left.heading+delta*w;break;
   }
  }
  const blended=Number.isFinite(startHeading)?startHeading+Math.atan2(Math.sin(facing-startHeading),Math.cos(facing-startHeading))*turnWeight:facing;
  // Redirects can cross north repeatedly. Pass a principal angle to all
  // eight-view renderers, including the pose captured for the next redirect.
  const heading=Math.atan2(Math.sin(blended),Math.cos(blended));
  const route={character,pace,distance,entryWeight:p.entryWeight,motionAge:clipped,anatomicalDistance:p.offset+distance,phaseOffset:0,startAnatomicalDistance:p.offset,startAge:p.previous?Infinity:t,stopAge,
   atAnatomical:q=>p.at(q-p.offset),headingAtAnatomical:q=>p.at(q-p.offset).heading,
   heading,vx:Math.sin(heading),vy:Math.cos(heading)*G,
   contactOverride:(index,cycle)=>p.anchors[index]?.cycle===cycle?p.anchors[index]:null,transition:p.transition?{...p.transition,age:t}:null};
  return {...position,heading,character,dir:direction(heading),walking:!done,gait:p.gait,phase,speed:done?0:v*s.q,speedGround:done?0:v,
   distance,screenDistance:s.screenStart+clamp(d,0,s.d)*s.q,stopAge,route:done&&stopAge>=.24?null:route,
   eta:Math.max(0,p.duration-t),duration:p.duration,stepLength:p.stride*s.q/2,stepsPerSecond:done?0:2*v/p.stride};
 }
 function advance(dt){if(dt>0){if(plan){time+=dt;state=sample(time);}else if(halted){time+=dt;state={...state,stopAge:time,route:time<.24?{...halted,stopAge:time}:null};if(time>=.24){halted=null;if(pendingTurn){const next=pendingTurn;pendingTurn=null;move(next.points,next.preference);}}}}return state;}
 function halt(){
  pendingTurn=null;
  if(state.walking){const old=state,p=capturePose(old);halted=old.route?{...old.route,stopAge:0,restFeet:p?.contacts.map((f,i)=>({x:f.x,y:f.y,lift:p.gait3d.legs[i].ankle.z-p.gait3d.ankleHeight,...(p.npc11?{artHeading:p.npc11.chains[i].artHeading}:{})}))}:null;time=0;state={...old,walking:false,speed:0,speedGround:0,stepsPerSecond:0,route:halted,stopAge:0};}
  plan=null;return state;
 }
 return {move,advance,halt,get state(){return state;},get duration(){return plan?.duration||0;}};
}
function poseOptions(actor,dir){return {character:actor.character||'hero',direction:actor.route?undefined:dir||actor.dir,walk:actor.walking,gait:actor.route?actor.gait:'walk',phase:actor.route?actor.phase:undefined,route:actor.route||undefined,mode:'idle'};}
function telemetry(a){return {x:+a.x.toFixed(2),y:+a.y.toFixed(2),dir:a.dir,walking:a.walking,gait:a.gait||'walk',speed:+(a.speed||0).toFixed(2),phase:+(a.phase||0).toFixed(5),distance:+(a.distance||0).toFixed(2),stepLength:+(a.stepLength||0).toFixed(2),stepsPerSecond:+(a.stepsPerSecond||0).toFixed(2)};}
window.Locomotion={create,geometry,poseOptions,telemetry,GAITS,projection:G};
})();
