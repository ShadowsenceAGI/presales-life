/* Cast B independent anatomical runtime.
 * V14 contact/IK equations are retained below; all cast identity and art live
 * in window.CAST_B. No HeroRig / NPCRig / existing asset registry is mutated.
 * Attachment pivots, elbow/end, heel/toe and shoe-mouth points are LOCAL to
 * crop. Legacy arms are [near, far]. V5 attachments are explicitly indexed by
 * all eight directions and by the CHARACTER'S R/L, never the viewer's sides.
 */
(function(global){
'use strict';
const PI=Math.PI,TAU=2*PI,G=.5;
const dirs=['S','SE','E','NE','N','NW','W','SW'];
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const sm=v=>{v=clamp(v);return v*v*(3-2*v)},mod=v=>(v%1+1)%1;
const v3=(l,f,z)=>({l,f,z}),add=(a,b)=>({l:a.l+b.l,f:a.f+b.f,z:a.z+b.z});
const mul=(a,s)=>v3(a.l*s,a.f*s,a.z*s),dot=(a,b)=>a.l*b.l+a.f*b.f+a.z*b.z;
const norm=a=>mul(a,1/(Math.hypot(a.l,a.f,a.z)||1)),sub=(a,b)=>add(a,mul(b,-1));
const DEFAULT_PROFILE=Object.freeze({upperLeg:17,lowerLeg:17,ankle:12,hip:8.5,spine:43,bodyH:56,bodyW:46,head:73,upperArm:17,forearm:14,handScale:.9,armSwing:.9,lean:.8,sway:.7,neckV:.14,walkStride:30,walkCycles:1.45,runStride:48,runCycles:2.15,runArmFlex:1.16,runArmSwing:.64,runForearmSpread:.34,elder:false});
const hierarchy=[['root',null],['pelvis','root'],['spine','pelvis'],['neck','spine'],['head','neck'],['bag','spine'],...['far','near'].flatMap(s=>[['shoulder_'+s,'spine'],['arm_'+s,'shoulder_'+s],['forearm_'+s,'arm_'+s],['hand_'+s,'forearm_'+s],['hip_'+s,'pelvis'],['thigh_'+s,'hip_'+s],['shin_'+s,'thigh_'+s],['foot_'+s,'shin_'+s]])];
const bagFit=Object.fromEntries(['S','SE','E','NE','N'].map(v=>[v,{u:.5,v:.5,w:0,h:0}]));
const heroBagFit=bagFit,heroShoulders={};
const GAITS={walk:{stride:30,cycles:1.45},run:{stride:48,cycles:2.15}};
const HERO_GAITS={walk:{stride:32,cycles:1.5},run:{stride:50,cycles:2.4}};
function character(id){const all=global.CAST_B?.characters||{};const c=all[id]||(!id?Object.values(all)[0]:null);if(!c)throw Error('Unknown Cast B character: '+id);return c;}
function getProfile(id){const c=character(id),q=c.profile||{},elder=q.elder??c.elder??false;return {...DEFAULT_PROFILE,...(elder?{runStride:39,runCycles:1.65,runArmFlex:1.05,runArmSwing:.43,lean:.54,sway:.45}:{}),...q,heroV5:false,heroV6:false,heroV7:false};}
function gaitsFor(id){const p=getProfile(id),g=character(id).gaits||{};return {walk:{stride:p.walkStride,cycles:p.walkCycles,...g.walk},run:{stride:p.runStride,cycles:p.runCycles,...g.run}};}
function period(action,id){return ['walk','run'].includes(action)?1/gaitsFor(id)[action].cycles:2.8;}
// CAST_B_V14_ANATOMY_BEGIN
function solve(hip,ankle,L1=DEFAULT_PROFILE.upperLeg,L2=DEFAULT_PROFILE.lowerLeg){
 // A bad attachment/route must never stretch a bone across the scene.
 // Return the constrained ankle as well as the knee so shoes share the limit.
 const d=sub(ankle,hip),requestedDist=Math.hypot(d.l,d.f,d.z),finite=Number.isFinite(requestedDist);
 const dist=finite?clamp(requestedDist,Math.abs(L1-L2)+.001,L1+L2-.001):L1+L2-.001;
 const u=finite&&requestedDist>1e-8?norm(d):v3(0,0,-1),clamped=!finite||Math.abs(dist-requestedDist)>1e-8;
 if(clamped)ankle=add(hip,mul(u,dist));
 const along=(L1*L1-L2*L2+dist*dist)/(2*dist);
 // Pole is anatomical forward, never arbitrary screen-left or screen-right.
 const pole=norm(sub(v3(0,1,0),mul(u,u.f)));
 const lift=Math.sqrt(Math.max(0,L1*L1-along*along));
 return {knee:add(hip,add(mul(u,along),mul(pole,lift))),ankle,pole,dist,requestedDist,clamped};
}
// Enforce both ends of the reachable annulus. An over-close target must not
// shorten the end point independently of the elbow and stretch the forearm.
function ik(a,b,l1,l2,bend=1){
 const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),dd=clamp(d,Math.abs(l1-l2)+.01,l1+l2-.01);
 const base=d>1e-8?Math.atan2(dy,dx):Math.PI/2;
 const off=Math.acos(clamp((l1*l1+dd*dd-l2*l2)/(2*l1*dd),-1,1));
 const joint={x:a.x+Math.cos(base+off*bend)*l1,y:a.y+Math.sin(base+off*bend)*l1};
 const end={x:a.x+Math.cos(base)*dd,y:a.y+Math.sin(base)*dd};
 return {joint,end,error:Math.hypot(end.x-b.x,end.y-b.y)};
}
// A complete authored running recovery: toe-off -> heel fold -> knee drive
// -> lower-leg extension -> touchdown. Tangents are continuous at the loop.
function curve(u,keys){
 let j=1;while(j<keys.length-1&&u>keys[j][0])j++;
 const a=keys[j-1],b=keys[j],dt=b[0]-a[0],q=clamp((u-a[0])/dt),q2=q*q,q3=q2*q;
 return (2*q3-3*q2+1)*a[1]+(q3-2*q2+q)*dt*a[2]+(-2*q3+3*q2)*b[1]+(q3-q2)*dt*b[2];
}
function runFoot(u,stride=GAITS.run.stride){
 const stance=.34,authored=84,a=authored*stance/2;
 if(u<stance)return {f:(a-authored*u)*stride/authored,lift:0};
 return {f:curve(u,[[.34,-a,-84],[.45,-21,0],[.58,-14,105],[.72,4,130],[.86,17,52],[.95,17.5,-42],[1,a,-84]])*stride/authored,
  lift:Math.max(0,curve(u,[[.34,0,0],[.44,15,110],[.58,24,0],[.72,18,-85],[.86,7,-75],[.95,1.5,-50],[1,0,0]]))*.78};
}
// Hero-only contact/flight poses. The stance slope remains -stride, so the
// in-place preview and the distance-clock route have the same foot trajectory.
function heroFoot(u,running,stride){
 if(stride===(running?HERO_GAITS.run.stride:HERO_GAITS.walk.stride)){
  const stance=running?.34:.62,a=stride*stance/2;if(u<stance)return {f:a-stride*u,lift:0};
  // V9 attachments already lift the ankle as the heel folds upward. Reserve
  // only 30% of the old rigid-shoe lift here; adding both full lifts sent the
  // short rear-oblique leg inside its minimum two-bone reach.
  if(running)return {f:curve(u,[[.34,-a,-stride],[.45,-12.8,0],[.56,-9.5,75],[.70,3.5,95],[.84,12,28],[.94,11.1,-45],[1,a,-stride]]),lift:.3*Math.max(0,curve(u,[[.34,0,0],[.44,7.2,95],[.54,10,0],[.67,8,-35],[.80,4.8,-34],[.94,1,-25],[1,0,0]]))};
  return {f:curve(u,[[.62,-a,-stride],[.69,-11.3,0],[.80,-2,130],[.90,8,80],[.96,10.6,0],[1,a,-stride]]),lift:Math.max(0,curve(u,[[.62,0,0],[.72,3,30],[.80,3.8,0],[.90,2,-28],[1,0,0]]))};
 }
 const stance=running?.34:.62,a=stride*stance/2;
 if(u<stance)return {f:a-stride*u,lift:0};
 if(running)return {
  f:curve(u,[[.34,-a,-stride],[.43,-16.5,0],[.56,-12,95],[.70,3.3,105],[.84,14,40],[.93,15,-15],[1,a,-stride]]),
  lift:Math.max(0,curve(u,[[.34,0,0],[.43,7.2,80],[.56,13,0],[.70,10.3,-45],[.84,5.4,-40],[.94,1.6,-36],[1,0,0]]))
 };
 return {
  f:curve(u,[[.62,-a,-stride],[.67,-14.6,0],[.79,-1,150],[.90,11.8,90],[.97,14.5,-5],[1,a,-stride]]),
  lift:Math.max(0,curve(u,[[.62,0,0],[.70,2.2,45],[.80,4.3,0],[.90,2.3,-40],[1,0,0]]))
 };
}
function heroPelvis(phase,running,legLength){
 const q=mod(phase)*2%1;
 // Values are extension below the standing hip, not a constant crouch.
 const drop=running?curve(q,[[0,2.2,9],[.30,4.1,0],[.67,1.0,-13],[.80,-.6,0],[1,2.2,9]])
  :curve(q,[[0,2.1,5],[.20,2.9,0],[.50,1.1,-4],[.74,.55,0],[1,2.1,5]]);
 return legLength-drop;
}
function heroFootPitch(u,running){
 const stance=running?.34:.62;if(u<stance)return 0;
 return running?curve(u,[[.34,0,0],[.48,.40,0],[.66,.12,-1],[.84,-.20,0],[1,0,0]])
  :curve(u,[[.62,0,0],[.73,.16,0],[.85,-.10,0],[1,0,0]]);
}
// NPCs keep their own bone lengths and standing silhouette. Retarget only the
// accepted low-clearance trajectory: its contact derivative remains -stride.
function npcFoot(u,running,stride){
 const referenceStride=HERO_GAITS[running?'run':'walk'].stride;
 const foot=heroFoot(u,running,referenceStride);
 return {f:foot.f*stride/referenceStride,lift:foot.lift};
}
function anatomicalPose(x,y,h,t,o={}){

 const route=o.route,walking=!!o.walk,running=o.gait==='run',s=h/185;
 const character=o.npc||o.character||route?.character,profile=getProfile(character),npcGait=true,authoredGait=profile.heroV5||npcGait,ANKLE=profile.ankle,L1=profile.upperLeg,L2=profile.lowerLeg,legLength=L1+L2,UPPER_ARM=profile.upperArm,FOREARM=profile.forearm;
 let heading=dirs.indexOf(o.direction)*PI/4;
 if(!o.direction){
  if(route&&Number.isFinite(route.vx))heading=route.heading??Math.atan2(route.vx,route.vy/G);
  else heading=({front:PI/4,back:PI*3/4,left:-PI/4,backleft:-PI*3/4})[o.dir]??0;
 }
 const index=(Math.round(heading/(PI/4))+8)%8,dir=dirs[index],view=index<=4?dir:dirs[8-index],flip=index>4?-1:1;
 const sn=Math.sin(heading),cs=Math.cos(heading),q=Math.hypot(sn,cs*G);
 // A neutral oblique stance uses a shallower lateral depth than travelling
 // feet. Project both hip-to-shoe chains together: never shorten one shin.
 const stanceMotion=route?(walking?sm(route.startAge/.22):1-sm((route.stopAge||0)/.24)):(walking?1:0);
 const lateralDepth=view==='SE'?mix(profile.standingLateralDepth??1,1,stanceMotion):1;
 const project=p=>({x:p.l*cs+p.f*sn,y:(-p.l*sn*lateralDepth+p.f*cs)*G-p.z});
 const spec=gaitsFor(character)[running?'run':'walk'],period=1/spec.cycles,stride=spec.stride,stance=running?.34:.62;
 const authoredFoot=(u)=>npcGait?npcFoot(u,running,stride):heroFoot(u,running,stride);
 // Artwork mirrors independently of the anatomical feet on a moving route.
 const phaseOffset=route?.phaseOffset??(flip<0?.5:0);
 // Route position and contacts have ONE clock. An old action adapter may
 // still supply wall-clock phase; it must not override travelled distance.
 const routePhase=route?(route.anatomicalDistance??route.distance/q)/(s*stride):undefined;
 let phase=(route?routePhase:(o.phase??t/period))+phaseOffset;
 const feet=[],contacts=[];
 for(let i=0;i<2;i++){
  const side=i===0?'far':'near',l=(i===0?-1:1)*profile.hip,u=mod(phase+i*.5);
  const planted=walking&&u<stance,travel=stride*stance,a=travel*.5;
  let f=walking?(u<stance?a-stride*u:mix(-a,a,sm((u-stance)/(1-stance)))):0;
  let lift=(walking||route)&&u>=stance?Math.sin(PI*(u-stance)/(1-stance))*(running?18.72:5.4):0;
  if((walking||route)&&running){const run=runFoot(u);f=run.f;lift=run.lift;}
  if(authoredGait&&(walking||route)){const authored=authoredFoot(u);f=authored.f;lift=authored.lift;}
  let lateral=l;
  let repositioning=false;
  if(route&&(walking||route.distance>0)){
   const cyc=Math.floor(phase+i*.5),base=(cyc-i*.5-phaseOffset)*stride*s;
   const routeAt=route.atAnatomical||route.at,routeHeading=route.headingAtAnatomical||(()=>heading);
   const sa=base+a*s,sb=base+(a+stride)*s,aa=routeAt(sa),bb=routeAt(sb),ha=routeHeading(sa),hb=routeHeading(sb);
   const ca=route.contactOverride?.(i,cyc)||{x:aa.x+l*Math.cos(ha)*s,y:aa.y-l*Math.sin(ha)*G*s},cb={x:bb.x+l*Math.cos(hb)*s,y:bb.y-l*Math.sin(hb)*G*s},fSwing=authoredGait?clamp((authoredFoot(u).f-a+stride*u)/stride):running?clamp((runFoot(u).f-a+stride*u)/stride):sm((u-stance)/(1-stance));
   let world=u<stance?ca:{x:mix(ca.x,cb.x,fSwing),y:mix(ca.y,cb.y,fSwing)};
   if(!walking&&route.restFeet?.[i]){world={x:route.restFeet[i].x,y:route.restFeet[i].y};lift=route.restFeet[i].lift;}
   const transition=route.transition;
   if(walking&&transition){
    const start=transition.feet[i],startU=mod(transition.phase+i*.5);
    // Keep a swinging shoe at its old position on reroute, then guide it to
    // the next contact. Finish exactly at touchdown, never slide in stance.
    const w=transition.same?(start.planted?1:sm((phase-transition.phase)/Math.max(.001,1-startU))):sm(transition.age/.18);
    if(w<1){world={x:mix(start.x,world.x,w),y:mix(start.y,world.y,w)};lift=mix(start.lift,lift,w);repositioning=true;}
   }
   if(!walking){const settle=sm((route.stopAge||0)/.24),end=routeAt(route.anatomicalDistance),he=routeHeading(route.anatomicalDistance);world={x:mix(world.x,end.x+l*Math.cos(he)*s,settle),y:mix(world.y,end.y-l*Math.sin(he)*G*s,settle)};lift=lift*(1-settle)+Math.sin(PI*settle)*4;}
   if(walking&&route.startAge<.22){
    const startPhase=route.startAnatomicalDistance/(s*stride)+phaseOffset,su=mod(startPhase+i*.5),sk=Math.floor(startPhase+i*.5);
    const contactAtStart=(sk-i*.5-phaseOffset)*stride*s+a*s;
    const restS=route.startAnatomicalDistance<.01||su>=stance?route.startAnatomicalDistance:contactAtStart;
    const rest=routeAt(restS),rh=routeHeading(restS),w=sm(route.startAge/.22);
    world={x:mix(rest.x+l*Math.cos(rh)*s,world.x,w),y:mix(rest.y-l*Math.sin(rh)*G*s,world.y,w)};lift*=w;
   }
   const dx=(world.x-x)/s,dy=(world.y-y)/s/G;
   lateral=dx*cs-dy*sn;f=dx*sn+dy*cs;
  }
  const invalidFoot=![lateral,f,lift].every(Number.isFinite)||lift<0||lift>L1+L2;
  if(invalidFoot){lateral=l;f=0;lift=0;repositioning=true;}
  const ankle=v3(lateral,f,ANKLE+lift);
  const swingU=clamp((u-stance)/(1-stance));
  const footPitch=authoredGait&&walking?heroFootPitch(u,running):0;
  const roll=authoredGait?footPitch*sn:walking&&u>=stance?Math.sin(TAU*swingU)*(running?.27:.16)*sn:0;
  const settled=!walking&&(!route||route.distance<.01||(route.stopAge||0)>=.24);
  feet.push({side,u,ankle,roll,footPitch,planted:walking?(planted&&!repositioning&&!(route?.startAge<.22)):settled});
 }
 const support=feet.filter(f=>f.planted);
 // Continuous pelvis curve. A support-set switch must never move the body abruptly.
 // Neutral stance bears weight over the ankles. The lower pelvis used during
 // locomotion must not turn an idle character into a permanent crouch.
 const moveWeight=route?(walking?sm(route.startAge/.14):1-sm((route.stopAge||0)/.24)):(walking?1:0);
 let hipZ=ANKLE+mix(legLength-.05,legLength-(running?5.4:2.3)+(running?1.45:.45)*Math.cos(4*PI*(phase-.43)),moveWeight);
 if(authoredGait)hipZ=ANKLE+mix(legLength-.05,heroPelvis(phase,running,legLength),moveWeight);
 const reachLimit=legLength-(walking?(authoredGait?.10:.8):.02);
 for(let i=0;i<2;i++){const a=feet[i].ankle,l=(i===0?-1:1)*profile.hip,flat=Math.hypot(a.l-l,a.f);hipZ=Math.min(hipZ,a.z+Math.sqrt(Math.max((legLength*.28)**2,reachLimit**2-flat*flat)));}
 const cycle=phase*TAU,lean=(running?5.4:1.1)*profile.lean*moveWeight,breath=walking?0:Math.sin(t*2)*.25;
 const sway=Math.sin(cycle)*profile.sway*moveWeight,hipSide=sway*.48,chestSide=-sway*.40;
 const P={root:v3(0,0,0),pelvis:v3(hipSide,0,hipZ),spine:v3(chestSide,lean,hipZ+profile.spine+breath),neck:v3(-sway*.15,lean+.5,hipZ+profile.spine+5+breath)};
 P.head=P.neck;P.bag=v3(chestSide,lean-14,hipZ+profile.spine*.77);
 const legs=[],arms=[];let maxReach=0;
 for(let i=0;i<2;i++){
  const f=feet[i],side=f.side,l=(i===0?-1:1)*profile.hip,hip=v3(l+hipSide,0,hipZ);
  // At a sharp authored path corner the pelvis lowers to retain reach; no knee branch switch.
  const flat=Math.hypot(f.ankle.l-hip.l,f.ankle.f),height=Math.sqrt(Math.max(1,(legLength-(walking?(authoredGait?.10:.4):.02))**2-flat*flat));
  if(hip.z-f.ankle.z>height)hip.z=f.ankle.z+height;
  const solved=solve(hip,f.ankle,L1,L2);maxReach=Math.max(maxReach,solved.dist);
  if(solved.clamped){f.ankle=solved.ankle;f.planted=false;}
  Object.assign(P,{['hip_'+side]:hip,['thigh_'+side]:hip,['shin_'+side]:solved.knee,['foot_'+side]:f.ankle});
  legs.push({...f,hip,knee:solved.knee,pole:solved.pole,depth:-l*sn+f.ankle.f*cs*.45});
  const ground=project(v3(f.ankle.l,f.ankle.f,0)),ankle=project(f.ankle);
  contacts.push({side:i===0?-1:1,planted:f.planted,x:x+ground.x*s,y:y+ground.y*s,phase:f.u,
    ankle:{x:x+ankle.x*s,y:y+ankle.y*s},sole:{x:x+ankle.x*s,y:y+(ankle.y+ANKLE)*s}});
  // Compact chibi proportions, informed by CMU 35 and Geo/Lan overworld poses.
  // Shoulder and elbow have independent curves; the forearm is not a rigid L.
  const al=i===0?-22:22,out=i===0?-1:1,u=mod(phase+i*.5),a=(u-.025)*TAU;
  const shoulder=v3(al+chestSide,lean,hipZ+profile.spine*.78);
   const bentRun=running&&profile.runArmStyle!=='ahe';
   const actionArmSwing=!running?(global.CAST_B?.characters?.[character]?.assets?.directional?.[dir]?.restPose?.walkArmSwing??profile.armSwing):profile.armSwing;
   const swing=actionArmSwing*moveWeight*(npcGait?(-(running?(bentRun?profile.runArmSwing:.52):.25)*Math.cos(TAU*(u-.035))+(running?.02:.01)*Math.sin(2*a)):profile.heroV5?(-(running?.64:.31)*Math.cos(TAU*(u-.035))+(running?.025:.012)*Math.sin(2*a)):(-(running?.72:.30)*Math.cos(a)+(running?.045:.018)*Math.sin(2*a)));
  // Posterior extension relaxes the elbow; anterior recovery gathers the fist.
  const delayedSwing=-Math.cos(TAU*(u-.095));
  const front=clamp((delayedSwing+1)/2);
   const flex=mix(profile.heroV5?.34:.14,npcGait?(running?(bentRun?profile.runArmFlex+.28*sm(front):.60+.25*sm(front)):.18+.08*Math.sin(TAU*(u-.13))):profile.heroV5?(running?1.08+.25*sm(front):.24+.09*Math.sin(TAU*(u-.13))):running?.40+.88*sm(front):.22+.11*Math.sin(TAU*(u-.10)),moveWeight);
  // The swing plane converges slightly toward the body's centre on the forward
  // stroke. This preserves readable front/back motion without screen offsets.
  const swingUnit=clamp(swing/(running?.78:.33),-1,1);
  const spread=walking?(authoredGait?(running?.10-.035*swingUnit:.075-.025*swingUnit):(running?.30-.15*swingUnit:.18-.11*swingUnit)):.07;
  const upperDir=v3(out*Math.sin(spread),Math.sin(swing)*Math.cos(spread),-Math.cos(swing)*Math.cos(spread));
  const lowerSpread=walking?(authoredGait?(running?.025-.075*swingUnit:.015-.045*swingUnit):(running?.04-.23*swingUnit:.02-.13*swingUnit)):.015;
   const forearmSpread=bentRun?lowerSpread-profile.runForearmSpread*Math.pow(Math.abs(cs),4):lowerSpread;
  const lowerDir=v3(out*Math.sin(forearmSpread),Math.sin(swing+flex)*Math.cos(forearmSpread),-Math.cos(swing+flex)*Math.cos(forearmSpread));
  const elbow=add(shoulder,mul(upperDir,UPPER_ARM)),hand=add(elbow,mul(lowerDir,FOREARM));
  Object.assign(P,{['shoulder_'+side]:shoulder,['arm_'+side]:shoulder,['forearm_'+side]:elbow,['hand_'+side]:hand});
  // Shoulder ownership is anatomical. Never move the whole sleeve across the
  // torso when the wrist passes depth zero (that made the straps alternate).
  const depth=-al*sn,layer=Math.abs(sn)<.1?(cs>0?'front':'back'):(depth>0?'front':'back');
  arms.push({side,depth,layer,swing,flex,phase:u});
 }
 const bones={},list=[];
 for(const [name,parent] of hierarchy){const p=project(P[name]);bones[name]={name,parent,...p,rotation:0,local:{x:0,y:0,rotation:0}};list.push(bones[name]);}
 // The visible shoulder sockets belong to the direction artwork, not an
 // idealized cylinder. Bind the arm root to the lower edge of each cap.
 const torsoRotation=Math.atan2(bones.spine.x-bones.pelvis.x,bones.pelvis.y-bones.spine.y)+Math.sin(cycle-.18)*(running?.020:.012)*profile.sway*moveWeight;
 const shoulderSockets={S:[[.10,.35],[.90,.35]],SE:[[.16,.37],[.89,.32]],E:[[.34,.39],[.84,.31]],NE:[[.84,.38],[.10,.33]],N:[[.90,.35],[.10,.35]]};
 const torsoCenter={x:(bones.spine.x+bones.pelvis.x)/2,y:(bones.spine.y+bones.pelvis.y)/2+(profile.bodyOffsetY||0)},torsoWidth=profile.bodyW*(view==='E'?(profile.heroV6?.94:.79):1);
 const fit=(profile.heroV5?heroBagFit:bagFit)[view],bagLocal={x:(fit.u-.5)*torsoWidth,y:(fit.v-.5)*profile.bodyH,w:fit.w,h:fit.h};
 const garmentPoint=(x,y)=>({x:torsoCenter.x+x*flip*Math.cos(torsoRotation)-y*Math.sin(torsoRotation),y:torsoCenter.y+x*flip*Math.sin(torsoRotation)+y*Math.cos(torsoRotation)});
 Object.assign(bones.bag,garmentPoint(bagLocal.x,bagLocal.y));
 for(let i=0;i<2;i++){
  const side=i===0?'far':'near',uv=(profile.heroV5?heroShoulders:shoulderSockets)[view][flip<0?1-i:i],lx=(uv[0]-.5)*torsoWidth*flip,ly=(uv[1]-.5)*profile.bodyH;
  const anchor={x:torsoCenter.x+lx*Math.cos(torsoRotation)-ly*Math.sin(torsoRotation),y:torsoCenter.y+lx*Math.sin(torsoRotation)+ly*Math.cos(torsoRotation)};
  const dx=anchor.x-bones['shoulder_'+side].x,dy=anchor.y-bones['shoulder_'+side].y;
  for(const name of ['shoulder_','arm_','forearm_','hand_']){bones[name+side].x+=dx;bones[name+side].y+=dy;}
 }
 // Reaching and carrying remain controlled actions, independent of the gait cycle.
 for(const [i,side] of ['far','near'].entries()){
  const shoulder=bones['shoulder_'+side],target=i===1?o.handNear:o.handFar;
  let hand=target?{x:(target.x-x)/s,y:(target.y-y)/s}:null;
  if(!hand&&o.mode==='carry'&&i===1)hand={x:bones.spine.x+flip*17,y:bones.spine.y+27};
  if(!hand&&o.mode==='wave'&&i===(profile.heroV5?0:1))hand=profile.heroV5?{x:shoulder.x+(view==='E'?Math.sign(sn):Math.sign(shoulder.x)||flip)*(20+Math.sin(t*5)*3),y:shoulder.y-21+Math.sin(t*5)*2}:{x:shoulder.x+flip*(24+Math.sin(t*6)*3),y:shoulder.y-24};
  if(!hand&&profile.heroV5&&o.mode==='reach'&&i===0){const reach=sm((Math.sin(t*2.6-PI/2)+1)/2);hand={x:shoulder.x+sn*31*reach,y:shoulder.y+30*(1-reach)+cs*G*12*reach+4};}
  if(!hand&&profile.heroV5&&o.mode==='read')hand=project(v3(i?16:-16,18,hipZ+25+Math.sin(t*2)*.25));
  if(hand){const w=target?(o.reach??1):1,orig=bones['hand_'+side],end={x:mix(orig.x,hand.x,w),y:mix(orig.y,hand.y,w)};
   let sol=ik(shoulder,end,UPPER_ARM,FOREARM,i===0?flip:-flip);
   if(profile.heroV6&&['read','wave'].includes(o.mode)){const other=ik(shoulder,end,UPPER_ARM,FOREARM,i===0?-flip:flip);if(other.joint.y>sol.joint.y)sol=other;}
   Object.assign(bones['forearm_'+side],sol.joint);Object.assign(bones['hand_'+side],sol.end);}
  const arm=arms[i],e=bones['forearm_'+side],w=bones['hand_'+side];
  arm.wristRotation=Math.atan2(w.y-e.y,w.x-e.x)-PI/2+(walking?.045*Math.sin(TAU*(arm.phase-.10))*sn:0);
 }
 for(const b of list){const par=b.parent?bones[b.parent]:{x:0,y:0,rotation:0};b.local={x:b.x-par.x,y:b.y-par.y,rotation:0};}
 const p={x,y,h,t,scale:s,face:flip,back:['N','NE','NW'].includes(dir),pj:!!o.pj,mode:o.mode||'idle',sit:0,bones,list,contacts,ikError:0,options:o,
  gait3d:{dir,view,flip,heading,project,points:P,legs,arms,phase,stance,stride,period,running,ankleHeight:ANKLE,maxReach,
   torsoRotation,torsoCenter,torsoWidth,bagLocal,profile},kind:'anatomical-v3'};
 p.world=name=>({x:x+bones[name].x*s,y:y+bones[name].y*s});return p;
}
// CAST_B_V14_ANATOMY_END

function meta(a){if(!a)return null;const crop=a.crop||[0,0,a.width,a.height];return {...a,crop,pivot:a.pivot||[crop[2]*.5,crop[3]*.18]};}
// The historical bone names are retained for route compatibility. Their
// lateral coordinates are fixed: far=-l is anatomical R; near=+l is L.
// Visibility/paint order may change, but anatomical attachment ownership may not.
function anatomicalSide(chain){return chain.side==='far'?'R':'L';}
function directionalSet(cfg,dir){return cfg.assets?.directional?.[dir]||null;}
function directionalPart(raw,dir,side){return raw?{...raw,directional:true,authoredDirection:dir,anatomicalSide:side,mirror:false}:null;}
function armAttachment(p,arm,state){
 const d=directionalSet(p.npc.cfg,p.gait3d.dir),side=anatomicalSide(arm),waveRest=p.options.mode==='wave'&&state==='relaxed'&&side==='L'?d?.arms?.wave?.L:null;
 const idleWalk=(!p.options.mode||p.options.mode==='idle')&&!p.gait3d.running&&state==='relaxed'?d?.arms?.idleWalk?.[side]:null,raw=waveRest||idleWalk||d?.arms?.[state]?.[side];
 if(raw)return directionalPart(raw,p.gait3d.dir,side);
 const pair=p.npc.cfg.assets?.arms?.[state]?.[p.gait3d.view]||p.npc.cfg.assets?.arms?.relaxed?.[p.gait3d.view];
 return pair?.[arm.artIndex]||null;
}
function defaultSockets(view){return ({S:[[.84,.30],[.16,.30]],SE:[[.18,.32],[.80,.25]],E:[[.40,.31],[.59,.24]],NE:[[.80,.31],[.20,.25]],N:[[.16,.30],[.84,.30]]})[view];}
function viewOf(heading){const i=(Math.round(heading/(PI/4))+8)%8;return {dir:dirs[i],view:dirs[i>4?8-i:i],flip:i>4?-1:1};}
function bodyPoint(n,u,v,flip){const x=(u-.5)*n.bodyW*flip*(n.body?.mirror?-1:1),y=(v-.5)*n.bodyH,C=Math.cos(n.rotation),S=Math.sin(n.rotation);return {x:n.bodyCenter.x+x*C-y*S,y:n.bodyCenter.y+x*S+y*C};}
function prepareBody(p,cfg){
 const g=p.gait3d,b=p.bones,pr=g.profile,F=g.flip,art=meta((p.options.mode==='wave'?directionalSet(cfg,g.dir)?.waveBody:null)||cfg.assets?.body?.[g.view]);
 const bodyH=art?.displayHeight||pr.bodyH,bodyW=art?.displayWidth||(art?bodyH*art.crop[2]/art.crop[3]:pr.bodyW);
 const breath=p.options.walk?0:Math.sin(p.t*TAU/2.8)*.35;
 const bodyCenter={x:(b.spine.x+b.pelvis.x)/2,y:(b.spine.y+b.pelvis.y)/2+(bodyH-pr.bodyH)/2};
 const n={cfg,profile:pr,body:art,bodyH,bodyW,bodyCenter,rotation:g.torsoRotation,breath,roots:[]};p.npc=n;
 const uv=art?.sockets||defaultSockets(g.view),directional=directionalSet(cfg,g.dir);
 const runPose=g.running&&p.options.walk?directional?.runPose:null;
 // On side views source slot 0 is ALWAYS the anatomical visible/near arm.
 // Mirroring the view changes which anatomical side owns that source slot.
 const sorted=[...g.arms].sort((a,b)=>b.depth-a.depth);
 for(const arm of g.arms){
  const owned=directional?.arms?.relaxed?.[anatomicalSide(arm)],frontal=Math.abs(Math.sin(g.heading))<.1;
  // In a true front/back painting, source slot zero is the character's R.
  // V4 assigned this to +l/L and translated the entire arm across the chest.
  const sourceIndex=frontal?(owned?(anatomicalSide(arm)==='R'?0:1):(arm.side==='near'?0:1)):(arm===sorted[0]?0:1);
  arm.artIndex=sourceIndex;arm.layer=Math.abs(Math.sin(g.heading))<.1?(Math.cos(g.heading)>0?'front':'back'):(sourceIndex===0?'front':'back');
  arm.anatomicalSide=anatomicalSide(arm);arm.directional=!!owned;
  arm.fullForeground=directional?.armLayerPolicy?.fullForegroundSides?.includes(arm.anatomicalSide)===true&&!(directional.armLayerPolicy.excludeRunning&&g.running&&p.options.walk);
  if(!g.running&&(!p.options.mode||p.options.mode==='idle')&&directional?.restPose?.distalForegroundSides?.includes(arm.anatomicalSide))arm.distalForeground=true;
  if(runPose?.backSides?.includes(arm.anatomicalSide)){
   arm.layer='back';arm.fullForeground=false;arm.distalForeground=false;
  }
  // Perspective is already drawn into each V5 left/right attachment.
  arm.perspective=owned?1:sourceIndex===1&&!['S','N'].includes(g.view)?(g.view==='E'?.84:.91):1;
  // V4 shoulder registration belongs to the actual garment artwork box.
  // V2 coats have independent render dimensions; old logical body UVs can
  // place a far shoulder outside the visible trunk.
  const restSocket=!g.running&&(!p.options.mode||p.options.mode==='idle')?directional?.arms?.idleWalk?.[arm.anatomicalSide]?.socketOverride:null;
  const waveSocket=p.options.mode==='wave'?directional?.wavePose?.sockets?.[arm.anatomicalSide]:null;
  const runSocket=runPose?.sockets?.[arm.anatomicalSide];
  const artSocket=art?.artSockets?.[sourceIndex],socket=runSocket||waveSocket||restSocket||directional?.sockets?.[arm.anatomicalSide]||owned?.socket;
  // Directional socket UVs describe the actual screen-facing garment box,
  // including west-facing art: do not mirror those coordinates a second time.
  const anchor=socket?bodyArtPoint(n,...socket,1):artSocket?bodyArtPoint(n,...artSocket,F):bodyPoint(n,...uv[sourceIndex],F),old=b['arm_'+arm.side],dx=anchor.x-old.x,dy=anchor.y-old.y;
  for(const name of ['shoulder_','arm_','forearm_','hand_']){b[name+arm.side].x+=dx;b[name+arm.side].y+=dy;}
  n.roots.push({side:arm.side,...anchor,uv:uv[sourceIndex]});
 }
 const neck=art?.artNeck?bodyArtPoint(n,...art.artNeck,F):bodyPoint(n,...(art?.neck||[.5,pr.neckV]),F);Object.assign(b.neck,neck);Object.assign(b.head,neck);
 // A single moving collar point owns the head and visible neck. No head bob
 // is added separately; that would open a one-pixel seam every half cycle.
 return p;
}
function shoeMeta(cfg,view,state,pr,side){
 const directional=side&&directionalSet(cfg,view)?.shoes?.[side],set=directional||cfg.assets?.shoes?.[view]||{},source=set[state]||(state==='recovery'?set.lift:null)||set.flat,raw=directional?directionalPart(source,view,side):source;
 const a=meta(raw);if(!a)return null;const w=a.crop[2],h=a.crop[3];
 const frontal=['S','N'].includes(view),rear=view==='N';
 a.heel=a.heel||(frontal?[w*.5,h*(rear?.94:.83)]:[w*.16,h*.88]);
 a.toe=a.toe||(frontal?[w*.5,h*(rear?.82:.96)]:[w*.86,h*.94]);
 const sole=(a.heel[1]+a.toe[1])/2;
 // All four surfaces share the FLAT shoe's pixel-to-design scale. Recomputing
 // it from each pitched frame would make the shoe shrink as the heel lifts.
 a.unit=a.unit||(state!=='flat'&&set.flat?shoeMeta(cfg,view,'flat',pr,side).unit:pr.ankle/Math.max(1,sole-a.pivot[1]));
 a.mouth=a.mouth||(a.insertion?[a.insertion.left,a.insertion.center,a.insertion.right]:[[a.pivot[0]-w*.11,a.pivot[1]],[a.pivot[0],a.pivot[1]+h*.045],[a.pivot[0]+w*.11,a.pivot[1]]]);
 return a;
}
function shoeCycle(cfg,view,u,running,weight,pr,side){
 const flat=shoeMeta(cfg,view,'flat',pr,side);if(!flat)return null;
 const center=[(flat.heel[0]+flat.toe[0])/2,(flat.heel[1]+flat.toe[1])/2];
 const keys=running?[[0,'heel'],[.075,'flat'],[.20,'flat'],[.34,'toe'],[.46,'recovery'],[.53,'recovery'],[.64,'toe'],[.78,'flat'],[.92,'heel'],[1,'heel']]:[[0,'heel'],[.12,'flat'],[.40,'flat'],[.62,'toe'],[.73,'toe'],[.86,'flat'],[.97,'heel'],[1,'heel']];
 let j=1;while(j<keys.length-1&&u>keys[j][0])j++;const a=keys[j-1],z=keys[j],t=sm((u-a[0])/(z[0]-a[0]));
 let entries=a[1]===z[1]?[[a[1],1]]:[[a[1],1-t],[z[1],t]];
 if(['NE','NW'].includes(view)&&!running){const weights={};for(const[state,w]of entries){weights[state]=(weights[state]||0)+w*(state==='toe'?.6:1);if(state==='toe')weights.flat=(weights.flat||0)+w*.4;}entries=Object.entries(weights);}
 if(weight<1){const weights={flat:1-weight};for(const[state,w]of entries)weights[state]=(weights[state]||0)+w*weight;entries=Object.entries(weights);}
 const anchor=u<(running?.20:.40)?'heel':'toe';
 const layers=entries.filter(q=>q[1]>1e-8).map(([state,alpha])=>{
  const m=view==='N'&&state==='heel'?flat:shoeMeta(cfg,view,state,pr,side),contact=state==='heel'?'heel':state==='flat'?anchor:'toe';
  // Each direction/side has its own painted shoe. Optional derived phases
  // articulate that SAME shoe around its real heel/toe; they are labelled as
  // derived, never presented as separately drawn camera-angle assets.
  const pitch=typeof m.derivedPhase==='object'&&Number.isFinite(m.derivedPhase.pitch)?m.derivedPhase.pitch:0,heading=dirs.indexOf(view)*PI/4,angle=pitch*Math.sin(heading),C=Math.cos(angle),S=Math.sin(angle),depthScale=1-(1-Math.cos(pitch))*Math.abs(Math.cos(heading));
  const point=k=>{const x=(m[k][0]-m.pivot[0])*m.unit,y=(m[k][1]-m.pivot[1])*m.unit*depthScale;return{x:x*C-y*S,y:x*S+y*C};},points={heel:point('heel'),toe:point('toe')},at=points[contact];
  const offset=pitch?{x:-at.x+(flat[contact][0]-center[0])*flat.unit,y:-at.y+(flat[contact][1]-center[1])*flat.unit}:{x:(m.pivot[0]-m[contact][0]+flat[contact][0]-center[0])*m.unit,y:(m.pivot[1]-m[contact][1]+flat[contact][1]-center[1])*m.unit};
  return {state,alpha,meta:m,points,offset};
 });
 const offset=layers.reduce((v,l)=>({x:v.x+l.offset.x*l.alpha,y:v.y+l.offset.y*l.alpha}),{x:0,y:0});
 const vector=k=>layers.reduce((v,l)=>({x:v.x+l.points[k].x*l.alpha,y:v.y+l.points[k].y*l.alpha}),{x:0,y:0});
 const heel=vector('heel'),toe=vector('toe'),order=[0,heel.y,toe.y],frontal=['S','N'].includes(view);
 const eligible=layers.filter(l=>{if(!frontal)return true;const m=l.meta,ys=[0,(m.heel[1]-m.pivot[1])*m.unit,(m.toe[1]-m.pivot[1])*m.unit];return ys.every((y,i)=>ys.every((z,j)=>(z-y)*(order[j]-order[i])>=-1e-7));});
 const selected=(eligible.length?eligible:layers).reduce((a,b)=>a.alpha>b.alpha?a:b),m=selected.meta;
 const hx=(m.heel[0]-m.pivot[0])*m.unit,hy=(m.heel[1]-m.pivot[1])*m.unit,tx=(m.toe[0]-m.pivot[0])*m.unit,ty=(m.toe[1]-m.pivot[1])*m.unit,det=hx*ty-tx*hy;
 const warp=frontal||Math.abs(det)<.05?[[0,0],[hy,heel.y],[ty,toe.y]].sort((a,b)=>a[0]-b[0]):null;
 const matrix=warp?[1,0,0,1]:[(heel.x*ty-toe.x*hy)/det,(heel.y*ty-toe.y*hy)/det,(toe.x*hx-heel.x*tx)/det,(toe.y*hx-heel.y*tx)/det];
 const warpX=frontal?[[0,0],[hy,heel.x-hx],[ty,toe.x-tx]].sort((a,b)=>a[0]-b[0]):null;
 return {selected,layers,offset,heel,toe,matrix,warp,warpX,anchor,anchorOffset:{x:(flat[anchor][0]-center[0])*flat.unit,y:(flat[anchor][1]-center[1])*flat.unit}};
}
function prepareShoes(p){
 const g=p.gait3d,b=p.bones,n=p.npc,pr=n.profile,route=p.options.route;
 const weight=route?(p.options.walk?sm(route.startAge/.22):1-sm((route.stopAge||0)/.24)):(p.options.walk?1:0),chains=[];
 const offset3=(x,y)=>{const sn=Math.sin(g.heading),cs=Math.cos(g.heading),f=Math.abs(sn)>.2?x/sn:0,l=Math.abs(sn)>.2?0:x/cs;return {l,f,z:(-l*sn+f*cs)*G-y};};
 let drop=0;
 for(const[i,leg]of g.legs.entries()){
  let artHeading=g.heading;
  if(route&&leg.u<g.stance){const cycle=Math.floor(g.phase+i*.5),at=(cycle-i*.5-(route.phaseOffset||0)+g.stance/2)*g.stride*p.scale;artHeading=route.headingAtAnatomical?.(at)??g.heading;const old=route.transition?.feet?.[i];if(route.transition?.same&&old?.planted&&Math.floor(route.transition.phase+i*.5)===cycle&&Number.isFinite(old.artHeading))artHeading=old.artHeading;}
  if(!p.options.walk&&Number.isFinite(route?.restFeet?.[i]?.artHeading))artHeading=route.restFeet[i].artHeading;
  const facing=viewOf(artHeading),side=anatomicalSide(leg),explicit=!!directionalSet(n.cfg,facing.dir)?.shoes?.[side]?.flat;
  const artView=explicit?facing.dir:facing.view,artFlip=explicit?1:facing.flip,flat=shoeCycle(n.cfg,artView,.2,false,0,pr,explicit?side:null),shoe=shoeCycle(n.cfg,artView,leg.u,g.running,weight,pr,explicit?side:null);
  leg.anatomicalSide=side;
  if(!shoe||!flat){chains.push({leg,hip:leg.hip,knee:leg.knee,ankle:leg.ankle,artView,artFlip,artHeading,shoe:null,clamped:false});continue;}
  const restShift={x:-flat.offset.x*artFlip,y:0},delta=offset3(shoe.offset.x*artFlip+restShift.x,shoe.offset.y+pr.ankle),hip={...leg.hip},ankle=add(leg.ankle,delta),reach=pr.upperLeg+pr.lowerLeg-.04;
  drop=Math.max(drop,hip.z-ankle.z-Math.sqrt(Math.max(.01,reach*reach-(ankle.l-hip.l)**2-(ankle.f-hip.f)**2)));
  chains.push({leg,shoe,hip,ankle,requestedAnkle:ankle,artHeading,artView,artFlip,restShift});
 }
 if(drop>0){for(const key of ['pelvis','spine','neck','head','bag','shoulder_far','arm_far','forearm_far','hand_far','shoulder_near','arm_near','forearm_near','hand_near'])b[key].y+=drop;n.bodyCenter.y+=drop;for(const r of n.roots)r.y+=drop;}
 for(const c of chains)c.hip={...c.hip,z:c.hip.z-drop};
 // The drawn shoe owns the real ankle-to-sole height. V5 corrected the ankle
 // to that height but kept the standing pelvis at profile.ankle; a 2px shoe
 // difference then became a 45-degree knee bend. Calibrate the REST pelvis
 // from the same grounded ankle. Travelling gait/contact equations stay exact.
 const standingWeight=1-weight;let standingLift=0;
 if(standingWeight>0){
  const extension=pr.upperLeg+pr.lowerLeg-.05;
  for(const c of chains){const flat=Math.hypot(c.ankle.l-c.hip.l,c.ankle.f-c.hip.f),restZ=c.ankle.z+Math.sqrt(Math.max(.01,extension*extension-flat*flat));c.standingLift=(restZ-c.hip.z)*standingWeight;c.hip.z+=c.standingLift;standingLift+=c.standingLift/chains.length;}
  // Both hidden hip roots retain the same bone lengths. A shared upper-body
  // lift absorbs the mean shoe height; tiny R/L drawing differences stay
  // inside the garment, rather than shortening one visible shin.
  for(const key of ['pelvis','spine','neck','head','bag','shoulder_far','arm_far','forearm_far','hand_far','shoulder_near','arm_near','forearm_near','hand_near'])b[key].y-=standingLift;
  n.bodyCenter.y-=standingLift;for(const r of n.roots)r.y-=standingLift;
 }
 for(const c of chains){const result=solve(c.hip,c.ankle,pr.upperLeg,pr.lowerLeg);Object.assign(c,{knee:result.knee,ankle:result.ankle,clamped:result.clamped});for(const[name,key]of [...(standingWeight>0?[['hip','hip']]:[]),['thigh','hip'],['shin','knee'],['foot','ankle']]){Object.assign(b[name+'_'+c.leg.side],g.project(c[key]));g.points[name+'_'+c.leg.side]=c[key];}}
 p.npc11={weight,chains,drop,standingWeight,standingLift};p.castB=p.npc11;return p;
}
function sourceDirection(id,dir,action){const cfg=character(id);return cfg.actionSymmetry?.[action]?.[dir]||cfg.symmetry?.[dir]||dir;}
function routePreviewOffset(id,dir){const source=sourceDirection(id,dir);return (dirs.indexOf(source)>4?.5:0)-(source!==dir?.5:0);}
const reflectedBone=name=>name?.endsWith('_far')?name.slice(0,-4)+'_near':name?.endsWith('_near')?name.slice(0,-5)+'_far':name;
const reflectedSide=side=>side==='far'?'near':side==='near'?'far':side;
const reflectedAnatomy=side=>side==='R'?'L':side==='L'?'R':side;
function reflectRoute(route,x){
 if(!route)return route;
 const point=p=>p?{...p,x:2*x-p.x}:p,r={...route,phaseOffset:(route.phaseOffset??0)+.5};
 for(const key of ['at','atAnatomical'])if(typeof route[key]==='function')r[key]=s=>point(route[key](s));
 for(const key of ['headingAt','headingAtAnatomical'])if(typeof route[key]==='function')r[key]=s=>-route[key](s);
 if(Number.isFinite(route.heading))r.heading=-route.heading;
 if(Number.isFinite(route.vx))r.vx=-route.vx;
 const foot=f=>f?{...point(f),...(Number.isFinite(f.artHeading)?{artHeading:-f.artHeading}:{})}:f;
 if(route.restFeet)r.restFeet=[foot(route.restFeet[1]),foot(route.restFeet[0])];
 if(route.transition)r.transition={...route.transition,phase:route.transition.phase+.5,feet:[foot(route.transition.feet[1]),foot(route.transition.feet[0])]};
 if(route.contactOverride)r.contactOverride=(i,cycle)=>point(route.contactOverride(1-i,cycle-(i===1?1:0)));
 return r;
}
function reflectedPose(source,direction,options){
 const local=q=>q?{...q,x:-q.x}:q,world=q=>q?{...q,x:2*source.x-q.x}:q,spatial=q=>q?{...q,l:-q.l}:q;
 const bones=Object.fromEntries(hierarchy.map(([name,parent])=>{const b=source.bones[reflectedBone(name)];return[name,{...b,name,parent,x:-b.x,rotation:-b.rotation,local:{...b.local,x:-b.local.x,rotation:-b.local.rotation}}];}));
 const legs=source.gait3d.legs.map(l=>({...l,side:reflectedSide(l.side),anatomicalSide:reflectedAnatomy(l.anatomicalSide),hip:spatial(l.hip),knee:spatial(l.knee),ankle:spatial(l.ankle),pole:spatial(l.pole)}));
 const arms=source.gait3d.arms.map(a=>({...a,side:reflectedSide(a.side),anatomicalSide:reflectedAnatomy(a.anatomicalSide)}));
 const g={...source.gait3d,dir:direction,flip:-source.gait3d.flip,heading:-source.gait3d.heading,phase:source.gait3d.phase-.5,torsoRotation:-source.gait3d.torsoRotation,torsoCenter:local(source.gait3d.torsoCenter),legs,arms,points:Object.fromEntries(Object.entries(source.gait3d.points).map(([k,v])=>[reflectedBone(k),spatial(v)])),project:v=>local(source.gait3d.project(spatial(v)))};
 const p={...source,options,bones,list:hierarchy.map(([name])=>bones[name]),face:-source.face,gait3d:g,mirrorSource:source,symmetry:{sourceDirection:source.gait3d.dir,direction,mirrored:true,sideSwap:true}};
 p.contacts=source.contacts.map(q=>({...world(q),side:-q.side,ankle:world(q.ankle),sole:world(q.sole)}));
 p.npc={...source.npc,bodyCenter:local(source.npc.bodyCenter),rotation:-source.npc.rotation,roots:source.npc.roots.map(r=>({...local(r),side:reflectedSide(r.side)}))};
 p.npc11={...source.npc11,chains:source.npc11.chains.map(c=>({...c,leg:legs.find(l=>l.side===reflectedSide(c.leg.side)),hip:spatial(c.hip),knee:spatial(c.knee),ankle:spatial(c.ankle)}))};p.castB=p.npc11;
 if(source.wave)p.wave={...source.wave,direction,side:reflectedAnatomy(source.wave.side),wrist:local(source.wave.wrist),tip:local(source.wave.tip)};
 p.attachmentBindings={...source.attachmentBindings,direction,sourceDirection:source.gait3d.dir,mirrored:true,arms:source.attachmentBindings.arms.map(a=>({...a,bone:reflectedSide(a.bone),anatomicalSide:reflectedAnatomy(a.anatomicalSide)})),legs:source.attachmentBindings.legs.map(a=>({...a,bone:reflectedSide(a.bone),anatomicalSide:reflectedAnatomy(a.anatomicalSide),shoeMirror:-a.shoeMirror}))};
 p.world=name=>({x:p.x+bones[name].x*p.scale,y:p.y+bones[name].y*p.scale});return p;
}
function pose(x,y,height,time,o={}){
 const cfg=character(o.npc||o.character),options={...o,npc:cfg.id,mode:o.mode||'idle'};
 if(!Number.isFinite(height)||height<=0)throw Error('Cast B height must be positive');
 const requested=o.direction||viewOf(o.route?.heading??({front:PI/4,back:PI*3/4,left:-PI/4,backleft:-PI*3/4}[o.dir]??0)).dir;
 const canonical=sourceDirection(cfg.id,requested,options.mode);
 if(canonical!==requested){const source=pose(x,y,height,time,{...options,direction:canonical,route:reflectRoute(o.route,x)});return reflectedPose(source,requested,options);}
 const p=anatomicalPose(x,y,height,time,{...options,mode:options.mode==='wave'?'idle':options.mode});p.options=options;prepareBody(p,cfg);prepareShoes(p);
 if(options.mode==='wave'&&directionalSet(cfg,p.gait3d.dir)?.wavePose?.centerStandingAxis){const dx=p.bones.pelvis.x-p.bones.neck.x;p.bones.neck.x+=dx;p.bones.head.x+=dx;}
 if(options.mode==='wave'){
  const arm=p.gait3d.arms.find(a=>anatomicalSide(a)==='R'),raw=armAttachment(p,arm,'wave');
  if(raw?.sourceState==='wave'){
   const cycle=TAU*time/period('wave',cfg.id);
   const offset=raw.rootOffset||[0,0];
   for(const name of ['shoulder_','arm_']){p.bones[name+arm.side].x+=offset[0];p.bones[name+arm.side].y+=offset[1];}
   arm.wave=true;arm.waveMeta=meta(raw);arm.waveAngles={shoulder:.018*Math.sin(cycle),elbow:.08*Math.sin(cycle*2-.4),wrist:.24*Math.sin(cycle*2)};
   Object.assign(p.bones['forearm_'+arm.side],wavePoint(p,arm,...raw.elbow));
   Object.assign(p.bones['hand_'+arm.side],wavePoint(p,arm,...raw.wrist));
   p.wave={side:'R',direction:p.gait3d.dir,key:raw.key,crop:raw.crop,foreground:true,wrist:p.bones['hand_'+arm.side],tip:wavePoint(p,arm,...raw.handTip)};
   const wavePose=directionalSet(cfg,p.gait3d.dir)?.wavePose,rest=p.gait3d.arms.find(a=>anatomicalSide(a)==='L');
   if(wavePose?.restArmForeground)rest.distalForeground=true;
   if(wavePose?.restArmLayer)rest.layer=wavePose.restArmLayer;
   if(wavePose?.restHandFit)rest.handFit=wavePose.restHandFit;
  }
 }
 const upper=options.mode==='wave'?directionalSet(cfg,p.gait3d.dir)?.waveUpper:null;
 if(upper){
  p.unifiedWave=upper;const m=unifiedWaveMapper(p,upper);
  for(const[anatomical,side]of [['R','far'],['L','near']]){
   const names=anatomical==='R'?['shoulderR','elbow','wrist']:['restShoulder','restElbow','restHand'];
   for(const[i,prefix]of ['arm_','forearm_','hand_'].entries())Object.assign(p.bones[prefix+side],m.point(...upper[names[i]]));
   const shoulder=p.bones['shoulder_'+side],arm=p.bones['arm_'+side];shoulder.x=arm.x;shoulder.y=arm.y;
  }
  p.wave={side:'R',direction:p.gait3d.dir,key:upper.key,crop:upper.crop,foreground:true,wrist:p.bones.hand_far,tip:m.point(...upper.handTip)};
 }
 const restBody=options.mode==='wave'?directionalSet(cfg,p.gait3d.dir)?.waveRestBody:null;
 if(restBody){
  p.waveRestBody=restBody;const m=waveRestBodyMapper(p,restBody);
  for(const[prefix,key]of [['shoulder_','shoulder'],['arm_','shoulder'],['forearm_','elbow'],['hand_','hand']])Object.assign(p.bones[prefix+'near'],m.point(...restBody[key]));
 }
 p.attachmentBindings={direction:p.gait3d.dir,
  arms:p.gait3d.arms.map(a=>({bone:a.side,anatomicalSide:anatomicalSide(a),directional:a.directional,layer:a.wave?'foreground':a.layer,distalForeground:!!a.distalForeground,artIndex:a.artIndex,sourceState:a.wave?'wave':null})),
  legs:p.npc11.chains.map(c=>({bone:c.leg.side,anatomicalSide:anatomicalSide(c.leg),shoeDirection:c.artView,shoeMirror:c.artFlip,pantsDirectional:!!pantsAttachment(p,c)?.directional}))};
 return p;
}
function attachmentReport(id,onlyDir){
 const cfg=character(id),rows=[];
 for(const dir of onlyDir?[onlyDir]:dirs){
  const source=sourceDirection(id,dir),reflected=source!==dir,d=directionalSet(cfg,source);for(const side of ['R','L']){
   const sourceSide=reflected?reflectedAnatomy(side):side;
   const slots=[...['relaxed','bent'].map(state=>['arm-'+state,d?.arms?.[state]?.[sourceSide]]),['pants',d?.pants?.[sourceSide]],...['flat','heel','toe','recovery'].map(state=>['shoe-'+state,d?.shoes?.[sourceSide]?.[state]])];
   for(const [part,a]of slots)rows.push({direction:dir,side,sourceDirection:source,sourceSide,part,present:!!a,key:a?.key||null,crop:a?.crop||null,mirrored:reflected||a?.mirror===true||a?.mirror===-1,declaredDirection:a?.authoredDirection??null,declaredSide:a?.anatomicalSide??null,derivedPhase:a?.derivedPhase??null});
  }
 }
 const missing=rows.filter(r=>!r.present),wrongDirection=rows.filter(r=>r.present&&r.declaredDirection&&r.declaredDirection!==r.sourceDirection),wrongSide=rows.filter(r=>r.present&&r.declaredSide&&r.declaredSide!==r.sourceSide),mirrored=rows.filter(r=>r.mirrored),ambiguous=rows.filter(r=>r.present&&(!r.declaredDirection||!r.declaredSide));
 // Declared artwork describes the canonical source. Whole-actor reflection is
 // an approved binding, not an incorrectly labelled source or a missing limb.
 const unexpectedMirrors=mirrored.filter(r=>r.sourceDirection===r.direction);
 const groups=new Map();for(const r of rows.filter(r=>r.present)){const key=[r.part.startsWith('shoe-')?'shoe':r.part,r.key,r.crop?.join(',')].join('|');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}
 const sharedAcrossDirectionsOrSides=[...groups.values()].filter(group=>new Set(group.map(r=>r.sourceDirection+':'+r.sourceSide)).size>1).map(group=>group.map(r=>({direction:r.direction,side:r.side,part:r.part})));
 return {character:id,complete:missing.length===0&&wrongDirection.length===0&&wrongSide.length===0&&unexpectedMirrors.length===0&&ambiguous.length===0&&sharedAcrossDirectionsOrSides.length===0,rows,missing,wrongDirection,wrongSide,mirrored,unexpectedMirrors,ambiguous,sharedAcrossDirectionsOrSides};
}
function triangle(c,im,src,dst,region,scale,logicalSize){
 const[u,v,w]=src,[a,b,d]=dst,den=u.x*(v.y-w.y)+v.x*(w.y-u.y)+w.x*(u.y-v.y);if(Math.abs(den)<1e-8)return;
 const area=(b.x-a.x)*(d.y-a.y)-(b.y-a.y)*(d.x-a.x);if(Math.abs(area)<1e-8)return;
 const co=(x,y,z)=>[(x*(v.y-w.y)+y*(w.y-u.y)+z*(u.y-v.y))/den,(x*(w.x-v.x)+y*(u.x-w.x)+z*(v.x-u.x))/den,(x*(v.x*w.y-w.x*v.y)+y*(w.x*u.y-u.x*w.y)+z*(u.x*v.y-v.x*u.y))/den];
 const xx=co(a.x,b.x,d.x),yy=co(a.y,b.y,d.y),pts=[a,b,d],sgn=Math.sign(area);
 const normals=pts.map((p,i)=>{const q=pts[(i+1)%3],dx=q.x-p.x,dy=q.y-p.y,L=Math.hypot(dx,dy)||1;return{x:sgn*dy/L,y:-sgn*dx/L};});
 const pad=.42/scale,expanded=pts.map((p,i)=>{const n=normals[i],m=normals[(i+2)%3],v=Math.min(.8,pad/Math.max(.002,1+n.x*m.x+n.y*m.y));return{x:p.x+(n.x+m.x)*v,y:p.y+(n.y+m.y)*v};});
 c.save();c.beginPath();expanded.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();c.clip();c.transform(xx[0],yy[0],xx[1],yy[1],xx[2],yy[2]);c.drawImage(im,...region,0,0,logicalSize?.[0]??region[2],logicalSize?.[1]??region[3]);c.restore();
}
function knot(y,k,extrapolate){if(!k)return extrapolate?y:0;if(y<=k[0][0])return k[0][1]+(extrapolate?y-k[0][0]:0);if(y>=k.at(-1)[0])return k.at(-1)[1]+(extrapolate?y-k.at(-1)[0]:0);let j=1;while(j<k.length-1&&y>k[j][0])j++;return mix(k[j-1][1],k[j][1],(y-k[j-1][0])/Math.max(1e-8,k[j][0]-k[j-1][0]));}
// Straight cloth sections need two triangles, not a dense rectangle grid.
// Refine only where sampled geometric error exceeds a fraction of a pixel.
// This changes tessellation cost, never animation time, bones, or source art.
function drawWarpStrip(c,image,region,r,scale,pos,y,z,maxColumns){
 const choices=maxColumns===6?[1,2,3,6]:[1,2,4,8],tol=.16/Math.max(.25,scale);let cells;
 for(const columns of choices){
  cells=[];let error=0;
  for(let col=0;col<columns;col++){
   const x=col*r[2]/columns,w=(col+1)*r[2]/columns,src=[{x,y},{x:w,y},{x,y:z},{x:w,y:z}],dst=src.map(q=>pos(q.x,q.y));cells.push({src,dst});
   for(const[u,v,weights]of [[.5,.5,[0,.5,.5,0]],[.5,0,[.5,.5,0,0]],[.5,1,[0,0,.5,.5]],[1/3,1/3,[1/3,1/3,1/3,0]],[2/3,2/3,[0,1/3,1/3,1/3]]]){
    const q=pos(mix(x,w,u),mix(y,z,v));let px=0,py=0;for(let k=0;k<4;k++){px+=dst[k].x*weights[k];py+=dst[k].y*weights[k];}error=Math.max(error,Math.hypot(q.x-px,q.y-py));
   }
  }
  if(error<=tol||columns===maxColumns)break;
 }
 for(const{src,dst}of cells){triangle(c,image,[src[0],src[1],src[2]],[dst[0],dst[1],dst[2]],region,scale,[r[2],r[3]]);triangle(c,image,[src[2],src[1],src[3]],[dst[2],dst[1],dst[3]],region,scale,[r[2],r[3]]);}
}
function drawWarpRows(c,image,region,r,scale,pos,cuts,maxColumns){
 const tolerance=.10/Math.max(.25,scale),cache=new Map();
 const sample=(x,y)=>{const key=x+','+y;let q=cache.get(key);if(!q){q=pos(x,y);cache.set(key,q);}return q;};
 const visit=(start,end)=>{
  const y=cuts[start],z=cuts[end];let error=0;
  if(end>start+1){
   // Test every original row as well as quarter positions. This cannot skip
   // a narrow elbow/knee blend just because the outer endpoints are straight.
   const ys=[...cuts.slice(start+1,end),mix(y,z,.25),mix(y,z,.5),mix(y,z,.75)];
   for(const x of [0,r[2]*.25,r[2]*.5,r[2]*.75,r[2]]){
    const a=sample(x,y),b=sample(x,z);
    for(const Y of ys){const q=sample(x,Y),t=(Y-y)/(z-y);error=Math.max(error,Math.hypot(q.x-mix(a.x,b.x,t),q.y-mix(a.y,b.y,t)));}
   }
  }
  if(error>tolerance&&end>start+1){const mid=(start+end)>>1;visit(start,mid);visit(mid,end);}
  else drawWarpStrip(c,image,region,r,scale,sample,y,z,maxColumns);
 };
 visit(0,cuts.length-1);
}
function shoePoint(chain,pt,ankle){const s=chain.shoe,m=s.selected.meta,x=(pt[0]-m.pivot[0])*m.unit,y=(pt[1]-m.pivot[1])*m.unit;return{x:ankle.x+chain.artFlip*(s.warp?x+knot(y,s.warpX,false):s.matrix[0]*x+s.matrix[2]*y),y:ankle.y+(s.warp?knot(y,s.warp,true):s.matrix[1]*x+s.matrix[3]*y)};}
const shoeRasterCache=new WeakMap();
function rasterCanvas(c,width,height){
 if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(width,height);
 const doc=c.canvas?.ownerDocument||global.document;if(doc?.createElement){const cv=doc.createElement('canvas');cv.width=width;cv.height=height;return cv;}
 // Native headless canvas exposes the same constructor as createCanvas().
 // This remains optional: an unknown host can use the original image safely.
 try{const cv=new c.canvas.constructor(width,height);return cv.getContext?cv:null;}catch(error){return null;}
}
function shoeRaster(c,im,m,shoe,scale){
 const r=m.crop;let stretch=1;
 if(shoe.warp){for(let i=1;i<shoe.warp.length;i++){const a=shoe.warp[i-1],b=shoe.warp[i],span=b[0]-a[0];if(span>1e-5){const sy=(b[1]-a[1])/span,sx=(knot(b[0],shoe.warpX,false)-knot(a[0],shoe.warpX,false))/span;stretch=Math.max(stretch,Math.hypot(sx,sy));}}}
 else stretch=Math.max(stretch,Math.hypot(shoe.matrix[0],shoe.matrix[1]),Math.hypot(shoe.matrix[2],shoe.matrix[3]));
 const pixelScale=Math.max(1e-5,m.unit*scale*stretch),level=Math.max(0,Math.min(10,Math.floor(Math.log2(1/pixelScale))));
 if(level===0)return {image:im,crop:r};
 let atlas=shoeRasterCache.get(im);if(!atlas){atlas=new Map();shoeRasterCache.set(im,atlas);}const key=r.join(',');let levels=atlas.get(key);
 if(!levels){const cv=rasterCanvas(c,r[2],r[3]);if(!cv)return {image:im,crop:r};const ctx=cv.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';if(m.outline?.length){ctx.beginPath();m.outline.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.clip();}ctx.drawImage(im,...r,0,0,r[2],r[3]);levels=[cv];atlas.set(key,levels);}
 for(let i=levels.length;i<=level;i++){const prev=levels[i-1],w=Math.max(1,Math.ceil(prev.width/2)),h=Math.max(1,Math.ceil(prev.height/2)),cv=rasterCanvas(c,w,h);if(!cv)break;const ctx=cv.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(prev,0,0,prev.width,prev.height,0,0,w,h);levels.push(cv);}
 const image=levels[Math.min(level,levels.length-1)];return {image,crop:[0,0,image.width,image.height]};
}
const garmentRasterCache=new WeakMap();
function garmentRaster(c,im,a,pixelScale){
 // Restrict this filter to the new high-resolution garment sources. Original
 // cast attachments keep their exact sampling path and pixels.
 const r=a.crop;if(!a.directional&&!a.key?.startsWith('cast_v2_')&&a.registration?.revision!=='tailored-body-v6'&&a.sampling!=='mipmap')return {image:im,crop:r};
 const level=Math.max(0,Math.min(10,Math.floor(Math.log2(1/Math.max(1e-5,pixelScale)))));
 if(!level)return {image:im,crop:r};
 let atlas=garmentRasterCache.get(im);if(!atlas){atlas=new Map();garmentRasterCache.set(im,atlas);}const key=r.join(',');let levels=atlas.get(key);
 if(!levels){const cv=rasterCanvas(c,r[2],r[3]);if(!cv)return {image:im,crop:r};const cx=cv.getContext('2d');cx.imageSmoothingEnabled=true;cx.imageSmoothingQuality='high';cx.drawImage(im,...r,0,0,r[2],r[3]);levels=[cv];atlas.set(key,levels);}
 for(let i=levels.length;i<=level;i++){const prev=levels[i-1],w=Math.max(1,Math.ceil(prev.width/2)),h=Math.max(1,Math.ceil(prev.height/2)),cv=rasterCanvas(c,w,h);if(!cv)break;const cx=cv.getContext('2d');cx.imageSmoothingEnabled=true;cx.imageSmoothingQuality='high';cx.drawImage(prev,0,0,prev.width,prev.height,0,0,w,h);levels.push(cv);}
 const image=levels[Math.min(level,levels.length-1)];return {image,crop:[0,0,image.width,image.height]};
}
function pantsRasterScale(mesh,r,scale){
 // Keep one mip level over the entire deformed leg. Sampling the local cloth
 // derivative also covers the soft knee blend, without changing mesh points.
 let stretch=mesh.unit;
 const rows=[...Array.from({length:9},(_,i)=>i*r[3]/8),...mesh.rest.map(q=>q[1])];
 for(const y of rows)for(const x of [0,r[2]/2,r[2]]){
  const q=mesh.pos(x,y),u=mesh.pos(x+.5,y),v=mesh.pos(x,y+.5),a=(u.x-q.x)*2,b=(u.y-q.y)*2,c=(v.x-q.x)*2,d=(v.y-q.y)*2;
  const sum=a*a+b*b+c*c+d*d,det=a*d-b*c,maxSingular=Math.sqrt(Math.max(0,(sum+Math.sqrt(Math.max(0,sum*sum-4*det*det)))/2));stretch=Math.max(stretch,maxSingular);
 }
 return stretch*scale;
}
function drawShoe(c,A,p,chain,foreground=false){
 const s=chain.shoe;if(!s)return false;const m=s.selected.meta,im=A[m.key];if(!im)return false;
 const ankle=p.bones['foot_'+chain.leg.side],map=pt=>shoePoint(chain,pt,ankle),r=m.crop,sample=shoeRaster(c,im,m,s,p.scale);
 c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 // A rectangular atlas cell can include a neighbouring shoe's edge. The
 // author supplies the selected connected component's exact local contour.
 // Apply that contour through the same sole warp as the shoe and cuff.
 if(m.outline?.length){c.beginPath();m.outline.forEach((pt,i)=>{const q=map(pt);i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y);});c.closePath();c.clip();}
 if(foreground){const lip=m.foreground||[...m.mouth,...[...m.mouth].reverse().map(([x,y])=>[x,y+r[3]*.10])];c.beginPath();lip.forEach((pt,i)=>{const q=map(pt);i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y);});c.closePath();c.clip();}
 if(!s.warp){c.translate(ankle.x,ankle.y);c.scale(chain.artFlip,1);c.transform(...s.matrix,0,0);c.drawImage(sample.image,...sample.crop,-m.pivot[0]*m.unit,-m.pivot[1]*m.unit,r[2]*m.unit,r[3]*m.unit);}
 else{const cuts=[0,r[3],...s.warp.map(k=>k[0]/m.unit+m.pivot[1]).filter(y=>y>0&&y<r[3])].sort((a,b)=>a-b);for(let j=1;j<cuts.length;j++){const y=cuts[j-1],z=cuts[j],src=[{x:0,y},{x:r[2],y},{x:0,y:z},{x:r[2],y:z}],dst=src.map(q=>map([q.x,q.y]));triangle(c,sample.image,[src[0],src[1],src[2]],[dst[0],dst[1],dst[2]],sample.crop,p.scale,[r[2],r[3]]);triangle(c,sample.image,[src[2],src[1],src[3]],[dst[2],dst[1],dst[3]],sample.crop,p.scale,[r[2],r[3]]);}}
 c.restore();return true;
}
function pantsMesh(p,chain,a){
 const r=a.crop,pr=p.npc.profile,b=p.bones,side=chain.leg.side;
 const boneRoot=b['thigh_'+side],joint=b['shin_'+side],ankle=b['foot_'+side];
 // This is a clothing root, not a moved hip bone. Its extra length remains
 // hidden inside the torso; the anatomical chain and contacts stay unchanged.
 const root={x:boneRoot.x,y:boneRoot.y-(a.rootInset??7)};
 const cuff=chain.shoe?shoePoint(chain,chain.shoe.selected.meta.mouth[1],ankle):{...ankle};
 const rest=[a.pivot||[r[2]*.5,r[3]*.1],a.knee||[r[2]*.5,r[3]*.55],a.end||[r[2]*.5,r[3]*.96]],targets=[root,joint,cuff];
 const source=rest.slice(0,-1).map((u,i)=>{const v=rest[i+1],dx=v[0]-u[0],dy=v[1]-u[1],length=Math.hypot(dx,dy);return {u,dx,dy,length};});
 if(source.some(s=>!Number.isFinite(s.length)||s.length<1e-5))return null;
 const unit=Number.isFinite(a.displayWidth)&&a.displayWidth>0?a.displayWidth/r[2]:(pr.upperLeg+pr.lowerLeg)/(source[0].length+source[1].length);
 const mirror=a.directional?1:p.gait3d.flip*(a.mirror===true?-1:typeof a.mirror==='number'?a.mirror:1);
 const bases=targets.slice(0,-1).map((s,i)=>{const t=targets[i+1],x=t.x-s.x,y=t.y-s.y,length=Math.hypot(x,y)||1;return {s,x,y,length,normal:{x:-y/length,y:x/length}};});
 // A projected calf can turn back toward the camera. Transport its cloth
 // cross-section instead of swapping left/right fabric edges at that instant.
 if(bases[0].normal.x*bases[1].normal.x+bases[0].normal.y*bases[1].normal.y<0){bases[1].normal.x*=-1;bases[1].normal.y*=-1;}
 const transforms=source.map((s,i)=>{const d=bases[i];return(x,y)=>{const px=x-s.u[0],py=y-s.u[1],along=(px*s.dx+py*s.dy)/s.length,across=(-px*s.dy+py*s.dx)/s.length*unit*mirror;return {x:d.s.x+d.x*along/s.length+d.normal.x*across,y:d.s.y+d.y*along/s.length+d.normal.y*across};};});
 const nx=source[0].dx/source[0].length+source[1].dx/source[1].length,ny=source[0].dy/source[0].length+source[1].dy/source[1].length,den=Math.hypot(nx,ny)||1,band=Math.max(2,Math.min(source[0].length,source[1].length)*.24);
 const pos=(x,y)=>{const signed=((x-rest[1][0])*nx+(y-rest[1][1])*ny)/den,blend=sm(.5+signed/(2*band)),u=transforms[0](x,y),v=transforms[1](x,y);return {x:mix(u.x,v.x,blend),y:mix(u.y,v.y,blend)};};
 return {pos,rest,targets,unit};
}
function pantsAttachment(p,chain){
 const side=anatomicalSide(chain.leg),explicit=directionalSet(p.npc.cfg,p.gait3d.dir)?.pants?.[side];
 if(explicit)return directionalPart(explicit,p.gait3d.dir,side);
 const raw=p.npc.cfg.assets?.pants?.[p.gait3d.view];if(!raw)return null;
 // Paired garments are authored [visible/near, occluded/far] for each source
 // view. Choose by the same real depth used to draw the legs, not by their
 // anatomical side names; those names swap visibility in mirrored headings.
 // The stable near-side tie agrees with the leg draw order at a neutral pose.
 const nearest=[...p.npc11.chains].sort((a,b)=>a.leg.depth-b.leg.depth).at(-1),index=chain===nearest?0:1;
 if(Array.isArray(raw))return raw[index]||raw[1-index]||null;
 if(raw.near||raw.far)return raw[index===0?'near':'far']||raw[index===0?'far':'near']||null;
 return raw;
}
function clipPantsRoot(c,p){
 const fit=directionalSet(p.npc.cfg,p.gait3d.dir)?.pantsRootFit;if(!fit||(fit.walkOnly&&(!p.options.walk||p.gait3d.running)))return;
 const n=p.npc,box=bodyArtBox(n),Y=box.y+box.height/2-fit.overlap,C=Math.cos(n.rotation),S=Math.sin(n.rotation),F=p.gait3d.flip;
 const a=fit.left*F,b=fit.right*F,L=Math.min(a,b),R=Math.max(a,b),points=[[L,Y],[R,Y],[R+fit.releaseX,Y+fit.releaseY],[1000,Y+fit.openY],[1000,1000],[-1000,1000],[-1000,Y+fit.openY],[L-fit.releaseX,Y+fit.releaseY]];
 c.beginPath();points.forEach(([x,y],i)=>{const X=n.bodyCenter.x+x*C-y*S,V=n.bodyCenter.y+x*S+y*C;i?c.lineTo(X,V):c.moveTo(X,V);});c.closePath();c.clip();
}
function drawTexturedPants(c,A,p,chain){
 const raw=pantsAttachment(p,chain);if(!raw)return false;
 const a=meta(raw),im=A[a.key];if(!im)return false;
 // A missing axis must use a trouser-specific default rather than the generic
 // shoulder pivot supplied by meta(). All authored coordinates remain local.
 if(!raw.pivot)a.pivot=[a.crop[2]*.5,a.crop[3]*.1];
 const mesh=pantsMesh(p,chain,a);if(!mesh)return false;const r=a.crop,pos=mesh.pos,isV2=a.directional||a.key?.startsWith('cast_v2_'),sample=isV2?garmentRaster(c,im,a,pantsRasterScale(mesh,r,p.scale)):{image:im,crop:r};
 const outline=alphaOutline(im,a),boundary=outline||[[0,0],[r[2],0],[r[2],r[3]],[0,r[3]]],contour=[];
 for(let i=0;i<boundary.length;i++){const u=boundary[i],v=boundary[(i+1)%boundary.length],steps=Math.max(1,Math.ceil(Math.hypot(v[0]-u[0],v[1]-u[1])/Math.max(2,r[3]/18)));for(let j=0;j<steps;j++)contour.push([mix(u[0],v[0],j/steps),mix(u[1],v[1],j/steps)]);}
 c.save();clipPantsRoot(c,p);if(isV2){c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';}c.beginPath();contour.forEach(([x,y],i)=>{const q=pos(x,y);i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y);});c.closePath();c.clip();
 // Include authored joint rows so the blend is sampled at the actual knee.
 // The shared triangle routine bounds AA overlap even at near-edge-on poses.
 const cuts=[...new Set([0,r[3],...Array.from({length:17},(_,i)=>(i+1)*r[3]/18),...mesh.rest.map(q=>q[1]).filter(y=>y>0&&y<r[3])])].sort((a,b)=>a-b);
 drawWarpRows(c,sample.image,sample.crop,r,p.scale,pos,cuts,6);
 c.restore();return true;
}
function drawPants(c,A,p,chain){
 if(drawTexturedPants(c,A,p,chain)){drawShoe(c,A,p,chain,true);return;}
 const b=p.bones,pr=p.npc.profile,cfg=p.npc.cfg,side=chain.leg.side,knee=b['shin_'+side],ankle=b['foot_'+side],root=b['thigh_'+side];
 const rad=cfg.legRadii||pr.legRadii||[Math.max(5.7,pr.hip*.78),5.8,4.9],hip={x:root.x,y:root.y-(p.gait3d.running?9:5)};
 const normal=(a,b)=>{const d=Math.hypot(b.x-a.x,b.y-a.y)||1;return {x:-(b.y-a.y)/d,y:(b.x-a.x)/d};},off=(a,n,r)=>({x:a.x+n.x*r,y:a.y+n.y*r});
 const n1=normal(hip,knee),n2=normal(knee,ankle),mid={x:(n1.x+n2.x)/2,y:(n1.y+n2.y)/2};
 const mouth=chain.shoe?shoePoint(chain,chain.shoe.selected.meta.mouth[1],ankle):ankle;
 const center={x:mouth.x-n2.y*.6,y:mouth.y+n2.x*.6},L=off(center,n2,rad[2]),R=off(center,n2,-rad[2]),hL=off(hip,n1,rad[0]),hR=off(hip,n1,-rad[0]),kL=off(knee,mid,rad[1]),kR=off(knee,mid,-rad[1]);
 c.beginPath();c.moveTo(hL.x,hL.y);c.quadraticCurveTo(kL.x,kL.y,L.x,L.y);c.quadraticCurveTo(center.x,center.y+1,R.x,R.y);c.quadraticCurveTo(kR.x,kR.y,hR.x,hR.y);c.closePath();c.fillStyle=cfg.pants||'#3d4859';c.fill();
 // Outline only the long garment sides. The hidden hip root and shoe insertion
 // never acquire a dark horizontal cap line.
 c.beginPath();c.moveTo(hL.x,hL.y);c.quadraticCurveTo(kL.x,kL.y,L.x,L.y);c.moveTo(R.x,R.y);c.quadraticCurveTo(kR.x,kR.y,hR.x,hR.y);c.strokeStyle=cfg.outline||'#3a3440';c.lineWidth=.85;c.lineCap='round';c.stroke();
 if(cfg.pantLight){c.beginPath();c.moveTo(hip.x-.8,hip.y+4);c.quadraticCurveTo(knee.x-.8,knee.y,center.x-.8,center.y-2);c.strokeStyle=cfg.pantLight;c.lineWidth=1.2;c.stroke();}
 drawShoe(c,A,p,chain,true);
}
const outlineCache=new WeakMap();
function alphaOutline(im,a){
 if(a.outline)return a.outline;let map=outlineCache.get(im);if(!map){map=new Map();outlineCache.set(im,map);}const key=a.crop.join(',');if(map.has(key))return map.get(key);
 let cv;if(typeof OffscreenCanvas!=='undefined')cv=new OffscreenCanvas(a.crop[2],a.crop[3]);else if(global.document){cv=global.document.createElement('canvas');cv.width=a.crop[2];cv.height=a.crop[3];}else return null;
 const cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(im,...a.crop,0,0,a.crop[2],a.crop[3]);
 let px;try{px=cx.getImageData(0,0,a.crop[2],a.crop[3]).data;}catch(e){return null;}
 const left=[],right=[],w=a.crop[2],h=a.crop[3];for(let y=0;y<h;y+=2){let lo=w,hi=-1;for(let x=0;x<w;x++)if(px[(y*w+x)*4+3]>40){lo=Math.min(lo,x);hi=x;}if(hi>=0){left.push([Math.max(0,lo-.5),y]);right.push([Math.min(w,hi+1.5),y]);}}
 const result=left.length?[...left,...right.reverse()]:null;map.set(key,result);return result;
}
function drawArm(c,A,p,arm,part='all'){
 const n=p.npc,g=p.gait3d,b=p.bones,state=(g.running&&p.options.walk&&n.profile.runArmStyle!=='ahe')||arm.wave?'bent':'relaxed',a=meta(armAttachment(p,arm,state));if(!a)return;
 const im=A[a.key];if(!im)return;const r=a.crop,rest=[a.pivot,a.elbow||[r[2]*.5,r[3]*.52],a.end||[r[2]*.5,r[3]*.92]],targets=['arm_','forearm_','hand_'].map(k=>b[k+arm.side]);
 const unit=a.unit||(n.profile.upperArm+n.profile.forearm)/(Math.hypot(rest[1][0]-rest[0][0],rest[1][1]-rest[0][1])+Math.hypot(rest[2][0]-rest[1][0],rest[2][1]-rest[1][1]));
 const F=a.directional?1:g.flip*(a.mirror===true?-1:typeof a.mirror==='number'?a.mirror:1),across=arm.perspective*(a.perspectiveWidth??1);
 // Gait forearms foreshorten through the camera axis. A greeting raises the
 // whole chain sideways instead, so it must rotate its hand with that chain.
 const frontal=a.directional&&!arm.wave&&['S','N'].includes(g.dir);
 const transforms=rest.slice(0,-1).map((u,i)=>{const v=rest[i+1],s=targets[i],t=targets[i+1],dx=(v[0]-u[0])*unit,dy=(v[1]-u[1])*unit,L=Math.hypot(dx,dy)||1,X=t.x-s.x,Y=t.y-s.y,D=Math.hypot(X,Y)||1;
  // A forearm moving toward the camera can reverse its projected vertical
  // axis. Its painted thumb/palm edge must not switch sides at that instant.
  // Back-view bent paintings already fold the forearm over the upper arm;
  // retain that authored overlap instead of reflecting it a second time.
  const normal=frontal&&i===1&&(state==='relaxed'||g.dir==='S')?{x:-Math.sign(dy||1),y:0}:{x:-Y/D,y:X/D};
  return(x,y)=>{const xx=(x-u[0])*unit,yy=(y-u[1])*unit,l=(xx*dx+yy*dy)/L,q=(-xx*dy+yy*dx)/L*across*F;return{x:s.x+X*l/L+normal.x*q,y:s.y+Y*l/L+normal.y*q};};});
 const dx1=rest[1][0]-rest[0][0],dy1=rest[1][1]-rest[0][1],dx2=rest[2][0]-rest[1][0],dy2=rest[2][1]-rest[1][1],L1=Math.hypot(dx1,dy1)||1,L2=Math.hypot(dx2,dy2)||1,nx=dx1/L1+dx2/L2,ny=dy1/L1+dy2/L2,den=Math.hypot(nx,ny)||1;
 // Bound the joint blend to the actual elbow, not a fixed 36 atlas pixels.
 // Otherwise a small oblique forearm's cuff and hand are blended by both
 // bones, twisting the wrist and inflating the sleeve into a shoulder lump.
 const blendBand=a.directional?Math.max(2,Math.min(L1,L2)*.28):18;
 const basePos=(x,y)=>{const blend=sm(.5+((x-rest[1][0])*nx+(y-rest[1][1])*ny)/(den*blendBand*2)),u=transforms[0](x,y),v=transforms[1](x,y),q={x:mix(u.x,v.x,blend),y:mix(u.y,v.y,blend)};
  if(a.capInset){const t=((x-rest[0][0])*dx1+(y-rest[0][1])*dy1)/(L1*L1);q.x+=a.capInset*(1-sm(t/.65));}
  if(!frontal||g.dir!=='S')return q;
  // The fist/hand is a small volume, not the length of the forearm. Keep its
  // authored front/back shape while the forearm foreshortens; otherwise the
  // zero-length projection squeezes fingers into a line and then flips them.
  const along=((x-rest[1][0])*dx2+(y-rest[1][1])*dy2)/(L2*L2),handWeight=sm((along-.66)/.20),hand={x:targets[2].x+(x-rest[2][0])*unit,y:targets[2].y+(y-rest[2][1])*unit};
  return {x:mix(q.x,hand.x,handWeight),y:mix(q.y,hand.y,handWeight)};};
 // Resize only the measured palm around its wrist. Ease the extra width
 // through the distal forearm and add length below the wrist, leaving the
 // sleeve, elbow, wrist center and all skeleton targets fixed.
 const fit=arm.handFit,pos=fit?(x,y)=>{
  const [wx,wy]=fit.wrist,ex=wx-rest[1][0],ey=wy-rest[1][1],L=Math.hypot(ex,ey),ux=ex/L,uy=ey/L;
  const along=(x-wx)*ux+(y-wy)*uy,lateral=-(x-wx)*uy+(y-wy)*ux,band=fit.blend;
  const extraWidth=lateral*(fit.width-1)*sm((along+band)/(2*band));
  const extraLength=(fit.length-1)*(along<=0?0:along<band?along*along/(2*band):along-band/2);
  return basePos(x+ux*extraLength-uy*extraWidth,y+uy*extraLength+ux*extraWidth);
 }:basePos;
 const pixelScale=Math.max(unit*across,Math.hypot(targets[1].x-targets[0].x,targets[1].y-targets[0].y)/L1,Math.hypot(targets[2].x-targets[1].x,targets[2].y-targets[1].y)/L2)*p.scale;
 const sample=a.directional?garmentRaster(c,im,a,pixelScale):{image:im,crop:r};
 const outline=alphaOutline(im,a);
 const paint=(pos,cuts,range)=>{
 c.save();if(a.directional){c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';}if(outline){c.beginPath();outline.forEach(([x,y],i)=>{const q=pos(x,y);i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y);});c.closePath();c.clip();}
 if(range){
  const upper=range[0]===0,Y=upper?range[1]:range[0],u=pos(0,Y),v=pos(r[2],Y),dx=v.x-u.x,dy=v.y-u.y,L=Math.hypot(dx,dy),sign=upper?-1:1;
  const ox=-dy/L*1000*sign,oy=dx/L*1000*sign;
  c.beginPath();c.moveTo(u.x-dx*100,u.y-dy*100);c.lineTo(v.x+dx*100,v.y+dy*100);c.lineTo(v.x+dx*100+ox,v.y+dy*100+oy);c.lineTo(u.x-dx*100+ox,u.y-dy*100+oy);c.closePath();c.clip();
 }
 if(part==='distal'){
  // The sleeve cap belongs behind the solid front-facing garment. Retain
  // its full painting in the rear pass, then bring only the lower upper-arm,
  // forearm and hand forward. The cut follows source/bone registration, so
  // raised and bent arms do not acquire a fixed screen-space shoulder hole.
  const polygon=outline||[[0,0],[r[2],0],[r[2],r[3]],[0,r[3]]],limit=L1*(a.rootOcclusion??.46),distance=pt=>((pt[0]-rest[0][0])*dx1+(pt[1]-rest[0][1])*dy1)/L1-limit,clipped=[];
  for(let i=0;i<polygon.length;i++){const u=polygon[i],v=polygon[(i+1)%polygon.length],du=distance(u),dv=distance(v);if(du>=0)clipped.push(u);if((du>=0)!==(dv>=0)){const t=du/(du-dv);clipped.push([mix(u[0],v[0],t),mix(u[1],v[1],t)]);}}
  c.beginPath();clipped.forEach(([x,y],i)=>{const q=pos(x,y);i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y);});c.closePath();c.clip();
 }
 drawWarpRows(c,sample.image,sample.crop,r,p.scale,pos,cuts,8);
 c.restore();
 };
 const cuts=a.directional?[...new Set([0,r[3],...Array.from({length:17},(_,i)=>(i+1)*r[3]/18),rest[1][1]-blendBand,rest[1][1],rest[1][1]+blendBand].filter(y=>y>=0&&y<=r[3]))].sort((a,b)=>a-b):Array.from({length:15},(_,i)=>i*r[3]/14);
 if(fit){
  // Keep the original sleeve mesh and sampling exactly. Adding palm rows to
  // its adaptive mesh would otherwise also re-triangulate the upper sleeve.
  const split=fit.wrist[1]-fit.blend-4;
  paint(basePos,cuts,[0,split]);
  paint(pos,[...new Set([...cuts,split,fit.wrist[1]-fit.blend,fit.wrist[1],fit.wrist[1]+fit.blend])].filter(y=>y>=0&&y<=r[3]).sort((a,b)=>a-b),[split-.1,r[3]]);
 }else paint(pos,cuts);
}
function wavePoint(p,arm,x,y){
 const a=arm.waveMeta,[sx,sy]=a.pivot,[ex,ey]=a.elbow,[wx,wy]=a.wrist,dx=wx-ex,dy=wy-ey,L=Math.hypot(dx,dy),nx=dx/L,ny=dy/L;
 const along=(x-ex)*nx+(y-ey)*ny,across=-(x-ex)*ny+(y-ey)*nx,t=along/L,handScale=a.handScale??1;
 // New registrations use scale 1 throughout the wrist/palm. This option is
 // retained only for reading the historical V8 manifest during comparison.
 const width=1+(handScale-1)*sm((t-.38)/.62),length=t>1?L+(along-L)*handScale:along;
 let q={x:ex+nx*length-ny*across*width,y:ey+ny*length+nx*across*width};
 const turn=(v,px,py,angle)=>{const C=Math.cos(angle),S=Math.sin(angle),xx=v.x-px,yy=v.y-py;return{x:px+xx*C-yy*S,y:py+xx*S+yy*C};};
 const angles=arm.waveAngles;
 q=turn(q,wx,wy,angles.wrist*sm((t-.87)/.2));
 q=turn(q,ex,ey,angles.elbow*sm((t+.08)/.22));
 q=turn(q,sx,sy,angles.shoulder);
 const root=p.bones['arm_'+arm.side];return{x:root.x+(q.x-sx)*a.unit,y:root.y+(q.y-sy)*a.unit};
}
function drawWaveArm(c,A,p,arm,part='all'){
 const a=arm.waveMeta,im=A[a.key];if(!im)return;const r=a.crop,pos=(x,y)=>wavePoint(p,arm,x,y),sample=garmentRaster(c,im,a,a.unit*p.scale);
 c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 if(part==='distal'){
  const [sx,sy]=a.pivot,dx=a.elbow[0]-sx,dy=a.elbow[1]-sy,L=Math.hypot(dx,dy),limit=L*(a.rootOcclusion??.20);
  const polygon=[[0,0],[r[2],0],[r[2],r[3]],[0,r[3]]],distance=pt=>((pt[0]-sx)*dx+(pt[1]-sy)*dy)/L-limit,clipped=[];
  for(let i=0;i<polygon.length;i++){const u=polygon[i],v=polygon[(i+1)%polygon.length],du=distance(u),dv=distance(v);if(du>=0)clipped.push(u);if((du>=0)!==(dv>=0)){const t=du/(du-dv);clipped.push([mix(u[0],v[0],t),mix(u[1],v[1],t)]);}}
  c.beginPath();clipped.forEach(([x,y],i)=>{const q=pos(x,y);i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y);});c.closePath();c.clip();
 }
 const cuts=[...new Set([0,r[3],...Array.from({length:23},(_,i)=>(i+1)*r[3]/24),a.elbow[1],a.wrist[1]].filter(y=>y>=0&&y<=r[3]))].sort((a,b)=>a-b);
 for(let row=1;row<cuts.length;row++)drawWarpStrip(c,sample.image,sample.crop,r,p.scale,pos,cuts[row-1],cuts[row],8);
 c.restore();
}
// These two source torsos include a second, painted pair of sleeves. Retain
// each shoulder socket/collar and the trunk, but hide the sleeve-only contour.
// UV registration is deliberately local to the new cast; old NPC art is never
// read or changed. An authored clipOutline/clothPatches can override any view.
const BODY_SLEEVE_FIT={
 mom:{
  S:{clip:[[0,0],[1,0],[1,.19],[.92,.29],[.79,.43],[.79,.68],[1,.77],[1,1],[0,1],[0,.77],[.21,.68],[.21,.43],[.08,.29],[0,.19]]},
  SE:{clip:[[0,0],[1,0],[1,.22],[.91,.36],[.91,.70],[1,.79],[1,1],[0,1],[0,.82],[.20,.76],[.31,.64],[.37,.45],[.12,.31],[.10,.23],[0,.19]]},
  E:{clip:[[0,0],[1,0],[1,1],[0,1],[.08,.79],[.12,.58],[.10,.38],[.18,.18],[0,.12]],patches:[{from:[.16,.43,.48,.18],to:[.16,.62,.48,.18]}]},
  NE:{clip:[[0,0],[1,0],[1,.20],[.86,.29],[.68,.46],[.68,.68],[.90,.79],[1,.85],[1,1],[0,1],[0,.81],[.19,.70],[.21,.43],[.11,.28],[0,.20]]},
  N:{clip:[[0,0],[1,0],[1,.18],[.92,.28],[.77,.43],[.77,.68],[1,.76],[1,1],[0,1],[0,.76],[.23,.68],[.23,.43],[.08,.28],[0,.18]]}
 },
 luo:{
  S:{clip:[[0,0],[1,0],[1,.18],[.93,.28],[.80,.46],[.80,.93],[1,.96],[1,1],[0,1],[0,.96],[.20,.93],[.20,.46],[.07,.28],[0,.18]]},
  SE:{clip:[[0,0],[1,0],[1,.19],[.91,.28],[.87,.49],[.87,.94],[1,.97],[1,1],[0,1],[0,.97],[.33,.94],[.34,.51],[.27,.38],[.10,.30],[.10,.24],[0,.18]]},
  E:{clip:[[0,0],[1,0],[1,1],[0,1],[.09,.97],[.11,.77],[.08,.55],[.14,.32],[.20,.18],[0,.13]],patches:[{from:[.28,.42,.28,.20],to:[.10,.34,.62,.64]}]},
  NE:{clip:[[0,0],[1,0],[1,.18],[.88,.28],[.74,.45],[.73,.94],[1,.97],[1,1],[0,1],[0,.97],[.18,.94],[.18,.47],[.10,.28],[0,.20]],patches:[{from:[.30,.44,.25,.32],to:[.58,.44,.17,.50]}]},
  N:{clip:[[0,0],[1,0],[1,.18],[.92,.28],[.80,.46],[.80,.94],[1,.97],[1,1],[0,1],[0,.97],[.20,.94],[.20,.46],[.08,.28],[0,.18]]}
 }
};
// Render dimensions are intentionally separate from bodyW/bodyH. A broader
// coat can follow a new drawing without relocating accepted shoulders, neck,
// hips, or animation timing. Offsets use design pixels in garment-local space.
function bodyArtBox(n){const a=n.body;return {width:a.renderWidth??n.bodyW,height:a.renderHeight??n.bodyH,x:a.renderOffset?.[0]??0,y:a.renderOffset?.[1]??0};}
function bodyArtPoint(n,u,v,flip){const box=bodyArtBox(n),F=flip*(n.body?.mirror?-1:1),x=((u-.5)*box.width+box.x)*F,y=(v-.5)*box.height+box.y,C=Math.cos(n.rotation),S=Math.sin(n.rotation);return {x:n.bodyCenter.x+x*C-y*S,y:n.bodyCenter.y+x*S+y*C};}
function drawBody(c,A,p){
 const n=p.npc,a=n.body,im=a&&A[a.key];if(!im)return;
 // V2 armless sources contain the COMPLETE trunk under the moving sleeves.
 // Never carry over the old sleeve-removal cutouts or copied-cloth patches:
 // those removed real underarm/side-waist pixels when an arm swung away.
 const solid=a.solidGarment===true,fit=solid?null:BODY_SLEEVE_FIT[n.cfg.id]?.[p.gait3d.view],outline=solid||a.clipOutline===false?null:(a.clipOutline||fit?.clip),patches=solid||a.clothPatches===false?[]:(a.clothPatches||fit?.patches||[]),box=bodyArtBox(n);
 const highResolution=a.key?.startsWith('cast_v2_')||a.registration?.revision==='tailored-body-v6'||a.sampling==='mipmap',sample=highResolution?garmentRaster(c,im,a,Math.max(box.width/a.crop[2],box.height/a.crop[3])*p.scale):{image:im,crop:a.crop};
 c.save();if(highResolution){c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';}c.translate(n.bodyCenter.x,n.bodyCenter.y);c.rotate(n.rotation);c.scale(p.gait3d.flip*(a.mirror?-1:1),1);
 const xy=([u,v])=>[(u-.5)*box.width+box.x,(v-.5)*box.height+box.y];
 const clip=points=>{c.beginPath();points.forEach((pt,i)=>i?c.lineTo(...xy(pt)):c.moveTo(...xy(pt)));c.closePath();c.clip();};
 if(outline?.length>=3)clip(outline);
 if(a.roundedHem){
  const {start,inset:i}=a.roundedHem;
  c.beginPath();c.moveTo(...xy([0,0]));c.lineTo(...xy([1,0]));c.lineTo(...xy([1,start]));
  c.quadraticCurveTo(...xy([1-i*.3,.85]),...xy([1-i,.90]));c.quadraticCurveTo(...xy([1-i*1.8,.99]),...xy([.68,1]));
  c.lineTo(...xy([.32,1]));c.quadraticCurveTo(...xy([i*1.8,.99]),...xy([i,.90]));c.quadraticCurveTo(...xy([i*.3,.85]),...xy([0,start]));c.closePath();c.clip();
 }
 c.drawImage(sample.image,...sample.crop,-box.width/2+box.x,-box.height/2+box.y,box.width,box.height);
 // In the true side view a rolled cuff crosses the *inside* of the torso.
 // Continue adjacent source cloth across that tiny region instead of cutting
 // a transparent hole into the trunk or leaving the immobile cuff/hand behind.
 for(const patch of patches){const [u,v,w,h]=patch.from,[x,y,W,H]=patch.to;c.save();if(patch.clip?.length>=3)clip(patch.clip);c.drawImage(im,a.crop[0]+u*a.crop[2],a.crop[1]+v*a.crop[3],w*a.crop[2],h*a.crop[3],(x-.5)*box.width+box.x,(y-.5)*box.height+box.y,W*box.width,H*box.height);c.restore();}
 c.restore();
}
function drawNeck(c,p,a){
 const at=p.bones.head,F=p.gait3d.flip,half=a.neckHalfWidth??Math.min(4.2,p.npc.bodyW*.085);
 const topX=at.x+F*(a.neckBridgeForward??0),topY=at.y+(a.neckBridgeTop??(-(a.neckOverlap??2)-3)),bottom=at.y+(a.neckBridgeBottom??2);
 c.fillStyle=a.neckSkin||p.npc.cfg.skin||'#f1bd96';c.beginPath();c.moveTo(at.x-half,bottom);c.lineTo(at.x+half,bottom);c.lineTo(topX+half*.9,topY);c.lineTo(topX-half*.9,topY);c.closePath();c.fill();
}
function drawHead(c,A,p){
 const n=p.npc,g=p.gait3d,raw=n.cfg.assets?.head?.[g.view],a=meta(raw),im=a&&A[a.key];if(!im)return;
 const r=a.crop,H=a.displayHeight||n.profile.head,W=a.displayWidth||H*r[2]/r[3],at=p.bones.head,F=g.flip,pivot=raw.pivot||[r[2]*.5,r[3]*.95];
 // Head retains its own outline. A short skin bridge ends inside the real
 // collar and is covered by a local body repaint when a collar is supplied.
 const neckTop={x:at.x,y:at.y-(a.neckOverlap??2)},half=a.neckHalfWidth??Math.min(4.2,n.bodyW*.085);
 const bridgeTopX=at.x+F*(a.neckBridgeForward??0),bridgeTopY=a.neckBridgeTop===undefined?neckTop.y-3:at.y+a.neckBridgeTop,bridgeBottom=at.y+(a.neckBridgeBottom??2);
 if(!a.neckBehindBody){c.fillStyle=n.cfg.skin||'#f1bd96';c.beginPath();c.moveTo(at.x-half,bridgeBottom);c.lineTo(at.x+half,bridgeBottom);c.lineTo(bridgeTopX+half*.9,bridgeTopY);c.lineTo(bridgeTopX-half*.9,bridgeTopY);c.closePath();c.fill();}
 c.save();c.translate(neckTop.x,neckTop.y);c.scale(F,1);c.drawImage(im,...r,-pivot[0]*W/r[2],-pivot[1]*H/r[3],W,H);c.restore();
 const collar=n.body?.collar;if(collar?.length>=3){c.save();c.beginPath();collar.forEach((pt,i)=>{const q=bodyArtPoint(n,pt[0],pt[1],F);i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y);});c.closePath();c.clip();drawBody(c,A,p);c.restore();}
}
// A rear running sleeve needs a visible shoulder and rolled cuff while its
// folded forearm stays in front of the torso (behind it from this camera).
// Use the actual relaxed upper-sleeve region and only the upper-arm transform;
// the bent-source elbow bisector must not fold the shoulder cap into the back.
function drawUpperSleeveCap(c,A,p,arm,cuff){
 const raw=directionalSet(p.npc.cfg,p.gait3d.dir)?.arms?.relaxed?.[anatomicalSide(arm)],a=meta(raw),im=a&&A[a.key];if(!im)return;
 const r=a.crop,P=a.pivot,E=a.elbow,dx=E[0]-P[0],dy=E[1]-P[1],L=Math.hypot(dx,dy),ux=dx/L,uy=dy/L;
 const S=p.bones['arm_'+arm.side],T=p.bones['forearm_'+arm.side],X=T.x-S.x,Y=T.y-S.y,D=Math.hypot(X,Y)||1,unit=a.unit;
 const nx=-Y/D,ny=X/D,xx=X*ux/L-nx*uy*unit,xy=X*uy/L+nx*ux*unit,yx=Y*ux/L-ny*uy*unit,yy=Y*uy/L+ny*ux*unit;
 const sample=garmentRaster(c,im,a,Math.max(unit,D/L)*p.scale);
 c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.transform(xx,yx,xy,yy,S.x-xx*P[0]-xy*P[1],S.y-yx*P[0]-yy*P[1]);
 c.beginPath();cuff.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.clip();
 c.drawImage(sample.image,...sample.crop,0,0,r[2],r[3]);c.restore();
}
function unifiedWaveMapper(p,a){
 const anchor=p.bones.head,angle=p.npc.rotation,C=Math.cos(angle),S=Math.sin(angle),unit=a.unit,cycle=TAU*p.t/period('wave',p.npc.cfg.id);
 const elbowAngle=(a.motion?.elbowAmplitude??.065)*Math.sin(cycle*2-.4),wristAngle=(a.motion?.wristAmplitude??.18)*Math.sin(cycle*2);
 const [ex,ey]=a.elbow,[wx,wy]=a.wrist,dx=wx-ex,dy=wy-ey,L=Math.hypot(dx,dy),ux=dx/L,uy=dy/L,band=Math.max(3,L*.12);
 const inside=(x,y)=>{let v=false;for(let i=0,j=a.movingPolygon.length-1;i<a.movingPolygon.length;j=i++){const u=a.movingPolygon[j],w=a.movingPolygon[i];if((u[1]>y)!==(w[1]>y)&&x<(w[0]-u[0])*(y-u[1])/(w[1]-u[1])+u[0])v=!v;}return v;};
 const turn=(x,y,cx,cy,t)=>({x:cx+(x-cx)*Math.cos(t)-(y-cy)*Math.sin(t),y:cy+(x-cx)*Math.sin(t)+(y-cy)*Math.cos(t)});
 const rest=(x,y)=>{const X=(x-a.neck[0])*unit,Y=(y-a.neck[1])*unit;return{x:anchor.x+X*C-Y*S,y:anchor.y+X*S+Y*C};};
 const wrist=turn(wx,wy,ex,ey,elbowAngle);
 const point=(x,y)=>{
  if(!inside(x,y))return rest(x,y);
  // Pin the deformation boundary to the continuous garment. Its polygon is
  // a local weight region, not a freely moving cut-out pasted over the body.
  let edge=Infinity;for(let i=0;i<a.movingPolygon.length;i++){const u=a.movingPolygon[i],v=a.movingPolygon[(i+1)%a.movingPolygon.length],X=v[0]-u[0],Y=v[1]-u[1],t=clamp(((x-u[0])*X+(y-u[1])*Y)/(X*X+Y*Y));edge=Math.min(edge,Math.hypot(x-u[0]-X*t,y-u[1]-Y*t));}
  const weight=sm(edge/18),along=(x-ex)*ux+(y-ey)*uy,e=sm((along+band)/(2*band)),w=sm((along-L+band)/(2*band));let q=turn(x,y,ex,ey,elbowAngle*e*weight);q=turn(q.x,q.y,wrist.x,wrist.y,wristAngle*w*weight);return rest(q.x,q.y);
 };
 return{rest,point,unit,C,S,anchor};
}
function drawUnifiedWave(c,A,p,part='base'){
 const a=p.unifiedWave,im=A[a.key];if(!im)return;const m=unifiedWaveMapper(p,a),r=a.crop,sample=garmentRaster(c,im,a,a.unit*p.scale);
 const path=(points,pos,begin=true)=>{if(begin)c.beginPath();points.forEach((pt,i)=>{const q=pos(...pt);i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y);});c.closePath();};
 // One continuous mesh retains the original paint across the shoulder and
 // armpit; there is no complementary pair of antialiased clipping edges.
 c.save();if(part!=='base'){path(a.movingPolygon,m.point);c.clip();}
 const cuts=[...new Set([0,r[3],...Array.from({length:28},(_,i)=>i*r[3]/27),a.elbow[1],a.wrist[1],...a.movingPolygon.map(pt=>pt[1])].filter(y=>y>=0&&y<=r[3]))].sort((u,v)=>u-v);
 drawWarpRows(c,sample.image,sample.crop,r,p.scale,m.point,cuts,16);c.restore();
}
function waveRestBodyMapper(p,a){
 const at=p.bones.head,angle=p.npc.rotation,C=Math.cos(angle),S=Math.sin(angle),unit=a.unit;
 return{point:(x,y)=>{const X=(x-a.neck[0])*unit*(a.widthScale??1),Y=(y-a.neck[1])*unit;return{x:at.x+X*C-Y*S,y:at.y+X*S+Y*C};},at,C,S,unit};
}
function drawWaveRestBody(c,A,p){
 const a=p.waveRestBody,im=A[a.key];if(!im)return;
 const m=waveRestBodyMapper(p,a),r=a.crop,sample=garmentRaster(c,im,a,a.unit*p.scale);
 c.save();c.translate(m.at.x,m.at.y);c.rotate(p.npc.rotation);c.scale(a.widthScale??1,1);c.drawImage(sample.image,...sample.crop,-a.neck[0]*m.unit,-a.neck[1]*m.unit,r[2]*m.unit,r[3]*m.unit);c.restore();
}
function draw(c,A,p){
 if(p?.mirrorSource){c.save();c.translate(2*p.x,0);c.scale(-1,1);draw(c,A,p.mirrorSource);c.restore();return p;}
 if(!p?.npc)return p;c.save();c.translate(p.x,p.y);c.scale(p.scale,p.scale);c.globalAlpha*=p.options.alpha??1;c.lineJoin='round';
 const arms=[...p.gait3d.arms].sort((a,b)=>a.depth-b.depth),legs=[...p.npc11.chains].sort((a,b)=>a.leg.depth-b.leg.depth);
 if(p.unifiedWave){
  for(const chain of legs){drawShoe(c,A,p,chain);drawPants(c,A,p,chain);}
  drawUnifiedWave(c,A,p);drawHead(c,A,p);drawUnifiedWave(c,A,p,'foreground');c.restore();return p;
 }
 if(p.waveRestBody){
  for(const chain of legs){
   drawShoe(c,A,p,chain);c.save();
   const a=p.waveRestBody;if(a.pantsMask){const m=waveRestBodyMapper(p,a);c.beginPath();a.pantsMask.forEach(([x,y],i)=>{const q=m.point(x,y);i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y);});c.closePath();c.clip();}
   drawPants(c,A,p,chain);c.restore();
  }
  for(const a of arms.filter(a=>a.wave))drawWaveArm(c,A,p,a);
  drawWaveRestBody(c,A,p);drawHead(c,A,p);
  for(const a of arms.filter(a=>a.wave))drawWaveArm(c,A,p,a,'distal');
  c.restore();return p;
 }
 const frontSleeveRoot=a=>p.gait3d.dir==='S'&&a.directional&&a.layer==='front';
 for(const a of arms.filter(a=>!a.wave&&!a.fullForeground&&(a.layer==='back'||frontSleeveRoot(a))))drawArm(c,A,p,a);
 // The sleeve root remains buried in the shoulder fabric; the entire raised
 // distal arm and open hand receive a final pass AFTER head/hair and collar.
 for(const a of arms.filter(a=>a.wave))drawWaveArm(c,A,p,a);
 for(const chain of legs){drawShoe(c,A,p,chain);drawPants(c,A,p,chain);}
 const neckArt=meta(p.npc.cfg.assets?.head?.[p.gait3d.view]);if(neckArt?.neckBehindBody)drawNeck(c,p,neckArt);
 drawBody(c,A,p);
 const sleeveCaps=p.options.walk&&p.gait3d.running?directionalSet(p.npc.cfg,p.gait3d.dir)?.armLayerPolicy?.runSleeveCaps:null;
 if(sleeveCaps)for(const arm of arms){const cuff=sleeveCaps[anatomicalSide(arm)];if(cuff)drawUpperSleeveCap(c,A,p,arm,cuff);}
 for(const a of arms.filter(a=>!a.wave&&(a.fullForeground||a.layer==='front'||a.distalForeground)))drawArm(c,A,p,a,a.fullForeground?'all':(frontSleeveRoot(a)||a.distalForeground)?'distal':'all');drawHead(c,A,p);
 for(const a of arms.filter(a=>a.wave))drawWaveArm(c,A,p,a,'distal');
 const cover=p.options.mode==='wave'?directionalSet(p.npc.cfg,p.gait3d.dir)?.wavePose?.shoulderCover:null;
 if(cover){const a=arms.find(a=>a.anatomicalSide===cover.side),at=a&&p.bones['arm_'+a.side];if(at){c.save();c.beginPath();c.ellipse(at.x+cover.offset[0],at.y+cover.offset[1],cover.radii[0],cover.radii[1],0,0,TAU);c.clip();drawBody(c,A,p);c.restore();}}
 c.restore();return p;
}
function debug(c,p){c.save();c.lineWidth=1.2;c.font='10px sans-serif';for(const[name,parent]of hierarchy){if(!parent||!p.bones[name]||!p.bones[parent])continue;const a=p.world(parent),b=p.world(name);c.strokeStyle=name.includes('near')?'#ed5682':'#258db1';c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();c.beginPath();c.arc(b.x,b.y,2,0,TAU);c.fillStyle='#fff';c.fill();}for(const q of p.contacts){c.strokeStyle=q.planted?'#1bb48a':'#bd8e47';c.beginPath();c.arc(q.x,q.y,3.5,0,TAU);c.stroke();}c.restore();}
global.CastBRig={pose,draw,debug,period,getProfile,gaitsFor,solve3d:solve,ik,attachmentReport,sourceDirection,routePreviewOffset,directions:dirs,defaultProfile:DEFAULT_PROFILE,version:'CastB-v22-doctor-depth',get characters(){return Object.values(global.CAST_B?.characters||{});}};
})(window);

