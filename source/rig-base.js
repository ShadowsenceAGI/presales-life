/* V3.3: rounded compact proportions, based on V3.2. Solve legs in the character's anatomical 3D plane, then project to the
   isometric camera. Artwork socket and ground sole are distinct coordinates. */
(function(){
'use strict';
const old=window.PreviousRig||window.HeroRig;window.LegacyRig=window.LegacyRig||old;
const PI=Math.PI,TAU=2*PI,G=.50;
// Design in body segments, not a vertically squeezed copy of the old sprite.
// Shoes contribute to leg length. The collar deliberately overlaps the neck.
const profiles={
 hero:{upperLeg:17,lowerLeg:16,ankle:14,hip:10,spine:53,bodyH:54,bodyW:49,bodyOffsetY:-9,head:92,headH:84,upperArm:18,forearm:15,handScale:.92,armSwing:1,lean:.35,sway:.65,neckV:.14,heroV5:true,heroV6:true,heroV7:true},
 ahe:{upperLeg:15.5,lowerLeg:16.5,ankle:14,hip:9,spine:52,bodyH:70,bodyW:59,head:76,upperArm:14,forearm:11,handScale:.88,armSwing:.82,lean:.8,sway:.75,neckV:.14},
 guyan:{upperLeg:17.5,lowerLeg:18.5,ankle:15,hip:9,spine:58,bodyH:76,bodyW:58,head:77,upperArm:15,forearm:12,handScale:.90,armSwing:.78,lean:.8,sway:.6,neckV:.145},
 xiaolan:{upperLeg:16,lowerLeg:17,ankle:14,hip:9,spine:53,bodyH:70,bodyW:57,head:78,upperArm:14,forearm:11.5,handScale:.88,armSwing:1.06,lean:1.06,sway:1.1,neckV:.17},
 xiaomai:{upperLeg:15.5,lowerLeg:16.5,ankle:14.5,hip:10,spine:55,bodyH:73,bodyW:65,head:78,upperArm:14.5,forearm:11.5,handScale:.90,armSwing:.9,lean:.9,sway:.9,neckV:.14}
};
const getProfile=id=>profiles[id]||profiles.hero;
// Bag and webbing use one garment-local transform. They never follow a
// swinging upper arm or a separately projected 'bag' point.
const bagFit={
 S:{u:.5,v:.54,w:33,h:38},SE:{u:.14,v:.55,w:29,h:37},
 E:{u:-.015,v:.51,w:25,h:37},NE:{u:.40,v:.54,w:33,h:39},N:{u:.5,v:.54,w:35,h:40}
};
const heroBagFit={S:{u:.50,v:.61,w:31,h:38},SE:{u:.10,v:.61,w:18,h:37},E:{u:-.02,v:.61,w:20,h:38},NE:{u:.35,v:.64,w:33,h:39},N:{u:.5,v:.64,w:34,h:39}};
const heroShoulders={S:[[.10,.38],[.90,.38]],SE:[[.17,.37],[.88,.34]],E:[[.55,.40],[.64,.35]],NE:[[.86,.40],[.13,.38]],N:[[.89,.38],[.11,.38]]};
const GAITS={walk:{stride:44,cycles:1.5},run:{stride:72,cycles:2.55}};
const HERO_GAITS={walk:{stride:42,cycles:1.40},run:{stride:68,cycles:1.92}};
const NPC_GAITS={
 ahe:{walk:{stride:30,cycles:1.4},run:{stride:46,cycles:2.2}},
 guyan:{walk:{stride:34,cycles:1.35},run:{stride:58,cycles:2.15}},
 xiaolan:{walk:{stride:32,cycles:1.6},run:{stride:56,cycles:2.5}},
 xiaomai:{walk:{stride:32,cycles:1.4},run:{stride:54,cycles:2.25}}
};
const gaitsFor=id=>NPC_GAITS[id]||(getProfile(id).heroV7?HERO_GAITS:GAITS);
const dirs=['S','SE','E','NE','N','NW','W','SW'];
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const sm=v=>{v=clamp(v);return v*v*(3-2*v)},mod=v=>(v%1+1)%1;
const v3=(l,f,z)=>({l,f,z}),add=(a,b)=>v3(a.l+b.l,a.f+b.f,a.z+b.z);
const mul=(a,s)=>v3(a.l*s,a.f*s,a.z*s),dot=(a,b)=>a.l*b.l+a.f*b.f+a.z*b.z;
const norm=a=>mul(a,1/(Math.hypot(a.l,a.f,a.z)||1)),sub=(a,b)=>add(a,mul(b,-1));
const sockDefaults={S:{x:.50303,y:.1,soleY:.965},SE:{x:.36458,y:.1,soleY:.965},E:{x:.34233,y:.1,soleY:.965},NE:{x:.42804,y:.1,soleY:.965},N:{x:.50911,y:.1,soleY:.965}};
function solve(hip,ankle,L1=profiles.hero.upperLeg,L2=profiles.hero.lowerLeg){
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
function heroFoot(u,running,stride,npcReference=false){
 if(npcReference||stride===(running?HERO_GAITS.run.stride:HERO_GAITS.walk.stride)){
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
 const referenceStride=running?50:32;
 const foot=heroFoot(u,running,referenceStride,true);
 return {f:foot.f*stride/referenceStride,lift:foot.lift};
}
function pose(x,y,h,t,o={}){
 if(o.legacy||(o.sit||0)>.001||['bend','wash','stretch'].includes(o.mode))return old.pose(x,y,h,t,o);
 const route=o.route,walking=!!o.walk,running=o.gait==='run',s=h/185;
 const character=o.npc||o.character||route?.character,profile=getProfile(character),npcGait=!!NPC_GAITS[character],authoredGait=profile.heroV5||npcGait,ANKLE=profile.ankle,L1=profile.upperLeg,L2=profile.lowerLeg,legLength=L1+L2,UPPER_ARM=profile.upperArm,FOREARM=profile.forearm;
 let heading=dirs.indexOf(o.direction)*PI/4;
 if(!o.direction){
  if(route&&Number.isFinite(route.vx))heading=route.heading??Math.atan2(route.vx,route.vy/G);
  else heading=({front:PI/4,back:PI*3/4,left:-PI/4,backleft:-PI*3/4})[o.dir]??0;
 }
 const index=(Math.round(heading/(PI/4))+8)%8,dir=dirs[index],view=index<=4?dir:dirs[8-index],flip=index>4?-1:1;
 const sn=Math.sin(heading),cs=Math.cos(heading),q=Math.hypot(sn,cs*G);
 const project=p=>({x:p.l*cs+p.f*sn,y:(-p.l*sn+p.f*cs)*G-p.z});
 const spec=gaitsFor(character)[running?'run':'walk'],period=1/spec.cycles,stride=spec.stride,stance=running?.34:.62;
 const authoredFoot=u=>profile.heroV7?hero15Foot(u,running,stride):npcGait?npcFoot(u,running,stride):heroFoot(u,running,stride);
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
 if(authoredGait)hipZ=ANKLE+mix(legLength-.05,(profile.heroV7?legLength-hero15Compression(phase,running):heroPelvis(phase,running,legLength)),moveWeight);
 const reachLimit=legLength-(walking?(authoredGait?.10:.8):.02);
 for(let i=0;i<2;i++){const a=feet[i].ankle,l=(i===0?-1:1)*profile.hip,flat=Math.hypot(a.l-l,a.f);hipZ=Math.min(hipZ,a.z+Math.sqrt(Math.max((legLength*.28)**2,reachLimit**2-flat*flat)));}
 const cycle=phase*TAU,lean=(running?5.4:1.1)*profile.lean*moveWeight,breath=walking?0:Math.sin(t*2)*.25;
 const sway=Math.sin(cycle)*profile.sway*moveWeight,hipSide=profile.heroV7?-(running?1.1:2.15)*Math.cos(cycle-.95)*moveWeight:sway*.48,chestSide=-sway*.40;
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
  const maleRun=running&&['guyan','xiaolan','xiaomai'].includes(character);
  const swing=profile.armSwing*moveWeight*(npcGait?(-(running?(maleRun?.64:.52):.25)*Math.cos(TAU*(u-.035))+(running?.02:.01)*Math.sin(2*a)):profile.heroV5?(-(running?.64:.31)*Math.cos(TAU*(u-.035))+(running?.025:.012)*Math.sin(2*a)):(-(running?.72:.30)*Math.cos(a)+(running?.045:.018)*Math.sin(2*a)));
  // Posterior extension relaxes the elbow; anterior recovery gathers the fist.
  const delayedSwing=-Math.cos(TAU*(u-.095));
  const front=clamp((delayedSwing+1)/2);
  const flex=mix(profile.heroV5?.34:.14,npcGait?(running?(maleRun?1.18+.28*sm(front):.60+.25*sm(front)):.18+.08*Math.sin(TAU*(u-.13))):profile.heroV5?(running?1.08+.25*sm(front):.24+.09*Math.sin(TAU*(u-.13))):running?.40+.88*sm(front):.22+.11*Math.sin(TAU*(u-.10)),moveWeight);
  // The swing plane converges slightly toward the body's centre on the forward
  // stroke. This preserves readable front/back motion without screen offsets.
  const swingUnit=clamp(swing/(running?.78:.33),-1,1);
  const spread=walking?(authoredGait?(running?.10-.035*swingUnit:.075-.025*swingUnit):(running?.30-.15*swingUnit:.18-.11*swingUnit)):.07;
  const upperDir=v3(out*Math.sin(spread),Math.sin(swing)*Math.cos(spread),-Math.cos(swing)*Math.cos(spread));
  const lowerSpread=walking?(authoredGait?(running?.025-.075*swingUnit:.015-.045*swingUnit):(running?.04-.23*swingUnit:.02-.13*swingUnit)):.015;
  const forearmSpread=maleRun?lowerSpread-.34*Math.pow(Math.abs(cs),4):lowerSpread;
  const lowerDir=v3(out*Math.sin(forearmSpread),Math.sin(swing+flex)*Math.cos(forearmSpread),-Math.cos(swing+flex)*Math.cos(forearmSpread));
  const elbow=add(shoulder,mul(upperDir,UPPER_ARM)),hand=add(elbow,mul(lowerDir,FOREARM));
  Object.assign(P,{['shoulder_'+side]:shoulder,['arm_'+side]:shoulder,['forearm_'+side]:elbow,['hand_'+side]:hand});
  // Shoulder ownership is anatomical. Never move the whole sleeve across the
  // torso when the wrist passes depth zero (that made the straps alternate).
  const depth=-al*sn,layer=Math.abs(sn)<.1?(cs>0?'front':'back'):(depth>0?'front':'back');
  arms.push({side,depth,layer,swing,flex,phase:u});
 }
 const bones={},list=[];
 for(const [name,parent] of old.hierarchy){const p=project(P[name]);bones[name]={name,parent,...p,rotation:0,local:{x:0,y:0,rotation:0}};list.push(bones[name]);}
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
 p.world=name=>({x:x+bones[name].x*s,y:y+bones[name].y*s});return profile.heroV7?prepareHero7(p):p;
}
// Paint the approved cloth artwork with weighted two-bone meshes. Every
// attachment keeps its authored cuff, fingers, trouser folds and shoe volume.
// No procedural cylinders or separate orange sleeve rings are used for V6.
function drawTexturedHero(c,A,p,pass){
 const g=p.gait3d,b=p.bones,V=g.view,F=g.flip,P=g.profile;
 const key=(part)=>'rig_hero6_'+part+'_'+V;
 function sprite(part,x,y,w,h,ax=.5,ay=.5,rot=0,flip=F){
  const im=A[key(part)];if(!im)return;c.save();c.translate(x,y);c.rotate(rot);c.scale(flip,1);c.drawImage(im,-w*ax,-h*ay,w,h);c.restore();
 }
 // Source triangle -> output triangle; a tiny shared overlap closes AA seams.
 function triangle(im,src,dst){
  const [u,v,w]=src,[a,b,d]=dst,den=u.x*(v.y-w.y)+v.x*(w.y-u.y)+w.x*(u.y-v.y);if(Math.abs(den)<1e-7)return;
  const co=(x,y,z)=>[(x*(v.y-w.y)+y*(w.y-u.y)+z*(u.y-v.y))/den,(x*(w.x-v.x)+y*(u.x-w.x)+z*(v.x-u.x))/den,(x*(v.x*w.y-w.x*v.y)+y*(w.x*u.y-u.x*w.y)+z*(u.x*v.y-v.x*u.y))/den];
  const xx=co(a.x,b.x,d.x),yy=co(a.y,b.y,d.y),cx=(a.x+b.x+d.x)/3,cy=(a.y+b.y+d.y)/3;
  const expand=q=>{const dx=q.x-cx,dy=q.y-cy,l=Math.hypot(dx,dy)||1;return {x:q.x+dx/l*.75,y:q.y+dy/l*.75}};
  const e=[a,b,d].map(expand);c.save();c.beginPath();c.moveTo(e[0].x,e[0].y);c.lineTo(e[1].x,e[1].y);c.lineTo(e[2].x,e[2].y);c.closePath();c.clip();c.transform(xx[0],yy[0],xx[1],yy[1],xx[2],yy[2]);c.drawImage(im,0,0);c.restore();
 }
 function mesh(part,rest,target,across,flip=F,startY=0){
  const im=A[key(part)];if(!im)return;const w=im.width,h=im.height;
  rest=rest.map(([x,y])=>({x:x*w,y:y*h}));
  let previousNormal=null;
  const segments=rest.slice(0,-1).map((a,i)=>{
   const z=rest[i+1],u=target[i],v=target[i+1],dx=z.x-a.x,dy=z.y-a.y,L=Math.hypot(dx,dy),X=v.x-u.x,Y=v.y-u.y,D=Math.hypot(X,Y)||.001;
   // Transport the cloth cross-section through projected reversals. A limb
   // bending toward the camera can reverse screen-Y without turning its left
   // and right fabric edges inside out. Flipping those edges made bow-ties.
   let normal={x:-Y/D,y:X/D};
   if((V==='S'||V==='N')&&previousNormal&&normal.x*previousNormal.x+normal.y*previousNormal.y<0)normal={x:-normal.x,y:-normal.y};
   previousNormal=normal;
   return q=>{const l=((q.x-a.x)*dx+(q.y-a.y)*dy)/L,n=(-(q.x-a.x)*dy+(q.y-a.y)*dx)/L*across*flip;return {x:u.x+X*l/L+normal.x*n,y:u.y+Y*l/L+normal.y*n}};
  });
  const pos=(x,y)=>{
   const q={x,y};let segment=0;while(segment<segments.length-1&&y>rest[segment+1].y)segment++;
   for(let j=1;j<rest.length-1;j++){const span=h*.075,t=(y-rest[j].y+span)/(2*span);if(t>=0&&t<=1){const a=segments[j-1](q),z=segments[j](q),k=sm(t);return {x:mix(a.x,z.x,k),y:mix(a.y,z.y,k)}}}
   return segments[segment](q);
  };
  const cols=3,rows=16,src=[],dst=[];
  for(let r=0;r<=rows;r++){src[r]=[];dst[r]=[];for(let j=0;j<=cols;j++){const x=j*w/cols,y=r*h/rows;src[r][j]={x,y};dst[r][j]=pos(x,y);}}
  for(let r=Math.floor(startY*rows);r<rows;r++)for(let j=0;j<cols;j++){
   triangle(im,[src[r][j],src[r][j+1],src[r+1][j]],[dst[r][j],dst[r][j+1],dst[r+1][j]]);
   triangle(im,[src[r+1][j],src[r][j+1],src[r+1][j+1]],[dst[r+1][j],dst[r][j+1],dst[r+1][j+1]]);
  }
 }
 const armRoots={S:[.70,.46,.40],SE:[.70,.46,.40],E:[.50,.50,.54],NE:[.38,.52,.62],N:[.51,.52,.53]};
 function arm(a,forearmOnly=false){
  const far=a.layer==='back',axial=V==='S'||V==='N';
  const useFar=V==='S'?a.side==='near':V==='N'?a.side==='far':far;
  const part=useFar?'fararm':'arm',im=A[key(part)];if(!im)return;
  const x=useFar?({S:[.29,.53,.64],SE:[.60,.49,.41],E:[.32,.49,.62],NE:[.36,.50,.64],N:[.50,.51,.51]})[V]:armRoots[V];
  const s=b['arm_'+a.side],e=b['forearm_'+a.side],z=b['hand_'+a.side];
  const width=(V==='E'?25:26)*(far?.91:1);
  // The hand is a volume, not an extrapolation of a foreshortened forearm.
  // Keep the complete authored palm visible even when elbow and wrist overlap.
  const depthFold=(axial&&p.mode!=='wave')||(p.mode==='read'&&far)||(p.mode==='reach'&&V==='NE');
  const handBase=depthFold?s:e;
  const dx=z.x-handBase.x,dy=z.y-handBase.y,d=Math.hypot(dx,dy)||1,frontality=axial&&p.mode!=='wave'?1:0;
  const hx=dx/d*(1-frontality),hy=dy/d*(1-frontality)+frontality,hd=Math.hypot(hx,hy)||1;
  const tip={x:z.x+hx/hd*7.2,y:z.y+hy/hd*7.2};
  // In head-on/back views the elbow folds in depth inside the full sleeve.
  // Its silhouette follows shoulder-to-cuff, rather than a screen-space
  // zigzag that would expose the inside-out triangular edge of the upper arm.
  if(depthFold)mesh(part,[[x[0],.12],[x[2],.76],[x[2],.98]],[s,z,tip],width/im.width,F,forearmOnly?.39:0);
  else mesh(part,[[x[0],.12],[x[1],.43],[x[2],.76],[x[2],.98]],[s,e,z,tip],width/im.width,F,forearmOnly?.39:0);
 }
 function leg(l){
  const im=A[key('leg')];if(!im)return;
  const hip=b['thigh_'+l.side],knee=b['shin_'+l.side],ankle=b['foot_'+l.side];
  const xs={S:[.52,.50,.48],SE:[.58,.44,.37],E:[.42,.32,.29],NE:[.37,.41,.43],N:[.50,.50,.50]}[V];
  const r=l.roll||0,z={x:ankle.x-Math.sin(r)*14,y:ankle.y+Math.cos(r)*14};
  // Shoe keeps its full volume while thigh and shin deform around the knee.
  const width=(V==='S'||V==='N')?27:V==='E'?35:33;
  const waist={x:hip.x,y:b.pelvis.y-9};
  mesh('leg',[[xs[0],0],[xs[0],.12],[xs[1],.34],[xs[2],.64],[xs[2],.98]],[waist,hip,knee,ankle,z],width/im.width);
 }
 function book(){if(p.mode!=='read')return;
  // Bottom corners are held by the palms. The page tops extend forward/up
  // in the character's 3D plane, so side views reveal a narrow tilted book.
  const a={x:b.hand_far.x,y:b.hand_far.y+3},z={x:b.hand_near.x,y:b.hand_near.y+3};
  const m={x:(a.x+z.x)/2,y:(a.y+z.y)/2+1.5},v=g.project(v3(0,11,15));
  const at={x:a.x+v.x,y:a.y+v.y},zt={x:z.x+v.x,y:z.y+v.y},mt={x:m.x+v.x,y:m.y+v.y+2};
  c.save();c.fillStyle='#fff6db';c.strokeStyle='#1e536b';c.lineWidth=1.2;c.lineJoin='round';
  c.beginPath();c.moveTo(a.x,a.y);for(const q of [m,z,zt,mt,at])c.lineTo(q.x,q.y);c.closePath();c.fill();c.stroke();
  c.beginPath();c.moveTo(m.x,m.y);c.lineTo(mt.x,mt.y);c.stroke();
  c.strokeStyle='#a6b7b0';c.lineWidth=.6;for(let i=1;i<=2;i++){const k=i/3;c.beginPath();c.moveTo(mix(a.x,at.x,k),mix(a.y,at.y,k));c.lineTo(mix(m.x,mt.x,k),mix(m.y,mt.y,k));c.moveTo(mix(m.x,mt.x,k),mix(m.y,mt.y,k));c.lineTo(mix(z.x,zt.x,k),mix(z.y,zt.y,k));c.stroke();}c.restore();
 }
 function head(){sprite('head',b.head.x,b.head.y+2,P.head,P.headH,.5,1);}
 c.save();c.translate(p.x,p.y);c.scale(p.scale,p.scale);c.globalAlpha=p.options.alpha??1;
 if(pass==='all'||pass==='lower'){
  // Short anatomical pelvis: the waistband is hidden under the jacket, and
  // the crotch joins the two moving thigh roots. Its width is projected in 3D,
  // so it cannot turn into the old horizontal side-view shorts rectangle.
  const seat=[];for(let i=0;i<12;i++){const a=i*TAU/12;seat.push(g.project(v3(Math.cos(a)*(P.hip+1),Math.sin(a)*7,g.points.pelvis.z+7)));}
  const crotch=g.project(v3(0,0,g.points.pelvis.z-4));
  c.fillStyle='#26364c';for(let i=0;i<seat.length;i++){const a=seat[i],z=seat[(i+1)%seat.length];c.beginPath();c.moveTo(a.x,a.y);c.lineTo(z.x,z.y);c.lineTo(crotch.x,crotch.y);c.closePath();c.fill();}
  [...g.legs].sort((a,z)=>a.depth-z.depth).forEach(leg);
  // Each leg's cloth extends above its anatomical hip beneath the jacket.
  // No camera-facing waist rectangle: it protrudes from a side-view body.
 }
 if(['all','upper','body'].includes(pass)){
  const arms=[...g.arms].sort((a,z)=>a.depth-z.depth);
  const backReading=p.mode==='read'&&p.back;
  if(pass!=='body')arms.filter(a=>a.layer==='back'||backReading).forEach(a=>arm(a));
  if(p.back&&pass!=='body')book();
  sprite('body',g.torsoCenter.x,g.torsoCenter.y,g.torsoWidth,P.bodyH,.5,.5,g.torsoRotation);
  if(!p.back&&pass!=='body')book();
  if(p.mode==='read'&&!p.back&&pass!=='body')arms.filter(a=>a.layer==='back').forEach(a=>arm(a));
  if(pass!=='body'&&!backReading)arms.filter(a=>a.layer==='front').forEach(a=>arm(a));
  if(pass!=='body')head();
  // A greeting in front of the face must not lose its palm under the head
  // sprite. Only the raised forearm/hand passes in front; shoulder stays put.
  if(pass!=='body'&&p.mode==='wave'&&!p.back)arm(g.arms[0],true);
 }
 if(pass==='head')head();if(pass==='arms')g.arms.forEach(a=>arm(a));
 c.restore();return p;
}
/* HERO_RENDERER */
function draw(c,A,p,pass='all'){
 if(p.kind!=='anatomical-v3')return old.draw(c,A,p,pass);
 if(p.hero7&&A['rig_hero7_'+p.gait3d.view+'_zero'])return drawHero7(c,A,p,pass);
 if(p.gait3d.profile.heroV6&&A.rig_hero6_body_SE)return drawTexturedHero(c,A,p,pass);
 const g=p.gait3d,b=p.bones,s=p.scale,f=g.flip,view=g.view,pj=p.pj,profile=g.profile,ANKLE=profile.ankle;
 const sock=profile.heroV5?({S:{x:.50,y:.26,soleY:.97},SE:{x:.33,y:.26,soleY:.97},E:{x:.28,y:.26,soleY:.97},NE:{x:.65,y:.26,soleY:.97},N:{x:.50,y:.26,soleY:.97}})[view]:(window.SHOE_SOCKETS||sockDefaults)[view];
 function image(key,x,y,w,h,ax=.5,ay=.5,rot=0,flip=f){const im=A[key];if(!im)return;c.save();c.translate(x,y);c.rotate(rot);c.scale(flip,1);c.drawImage(im,-w*ax,-h*ay,w,h);c.restore();}
 function part(key,bone,w,h,ax=.5,ay=.5,rot=0){const n=b[bone];image(key,n.x,n.y,w,h,ax,ay,rot);}
 function garment(fn){c.save();c.translate(g.torsoCenter.x,g.torsoCenter.y);c.rotate(g.torsoRotation);c.scale(f,1);fn();c.restore();}
 function webbing(points,width=4.4){
  c.beginPath();c.moveTo(...points[0]);c.bezierCurveTo(...points[1],...points[2],...points[3]);
  c.lineCap='round';c.lineJoin='round';c.strokeStyle='#633522';c.lineWidth=width+2.2;c.stroke();
  c.strokeStyle='#ff8c10';c.lineWidth=width;c.stroke();c.strokeStyle='#ffc04b';c.lineWidth=1.3;c.stroke();
 }
 function backStraps(){if(pj||p.options.noBag)return;if(profile.heroV5){if(!p.back)return;garment(()=>{
  const q=g.bagLocal,W=g.torsoWidth,H=profile.bodyH;
  const roots=view==='N'?[[-W*.35,-H*.20],[W*.35,-H*.20]]:[[-W*.32,-H*.19],[W*.32,-H*.22]];
  roots.forEach((a,i)=>{if(view==='NE'&&i===0)return;const end=[q.x+(i?1:-1)*q.w*.29,q.y-q.h*.30];webbing([a,[a[0]*.91,a[1]+2],[end[0],end[1]-2],end],4.1);});
  if(view==='NE'){const a=[q.x+q.w*.40,q.y+q.h*.25];webbing([a,[a[0]+6,a[1]+1],[W*.36,H*.17],[W*.36,H*.06]],3.2);}
 });return;}garment(()=>{
  const q=g.bagLocal,W=g.torsoWidth,H=profile.bodyH;
  const shoulder=(u,v)=>[(u-.5)*W,(v-.5)*H];
  const roots={S:[[.14,.26],[.86,.26]],SE:[[.17,.27],[.88,.24]],E:[[.30,.28]],NE:[[.12,.28],[.87,.27]],N:[[.13,.25],[.87,.25]]}[view];
  roots.forEach(([u,v],i)=>{const a=shoulder(u,v),sign=a[0]<q.x?-1:1;
   const end=[q.x+sign*q.w*.33,q.y+q.h*.27];
   webbing([a,[a[0]+sign*2,a[1]+H*.12],[end[0]+sign*5,end[1]-H*.09],end]);
  });
 });}
 function backpack(){if(pj||p.options.noBag)return;if(profile.heroV5){if(view==='S')return;const im=A['rig_hero5_bag_'+(view==='SE'?'E':view)];if(im)garment(()=>{const q=g.bagLocal;c.save();c.translate(q.x,q.y);c.drawImage(im,-q.w/2,-q.h/2,q.w,q.h);c.restore();});return;}const im=A.rig_backpack_shell||A.rig_backpack;if(!im)return;garment(()=>{const q=g.bagLocal,rect=window.ASSET_MANIFEST?.rig_backpack_shell?.frame;if(A.rig_backpack_shell&&rect)c.drawImage(im,...rect,q.x-q.w/2,q.y-q.h/2,q.w,q.h);else c.drawImage(im,q.x-q.w/2,q.y-q.h/2,q.w,q.h);});}
 function chestStraps(){if(pj||p.options.noBag||p.back)return;garment(()=>{
  const W=g.torsoWidth,H=profile.bodyH,xy=(u,v)=>[(u-.5)*W,(v-.5)*H];
  if(profile.heroV5){
   const curves={S:[[[.23,.28],[.28,.41],[.28,.64],[.16,.80]],[[.77,.28],[.72,.41],[.72,.64],[.84,.80]]],SE:[[[.25,.28],[.36,.40],[.34,.65],[.20,.80]],[[.82,.28],[.91,.42],[.91,.62],[1.05,.78]]],E:[[[-.03,.43],[.03,.18],[.91,.23],[.79,.58]],[[.79,.58],[.78,.65],[.48,.71],[.30,.73]]]}[view]||[];
   c.beginPath();c.rect(-W*.5,-H*.5,W,H);c.clip();
   curves.forEach(points=>webbing(points.map(([u,v])=>xy(u,v)),4.2));return;
  }
  const paths={S:[[.20,.28,.25,.75],[.80,.28,.75,.75]],SE:[[.25,.29,.28,.76],[.88,.26,.84,.70]],E:[[.51,.30,.50,.71]]}[view]||[];
  paths.forEach(([u,v,x,y])=>webbing([xy(u,v),xy(u-.015,v+.17),xy(x,y-.12),xy(x,y)],view==='E'?3.6:4));
 });}
 // A union of small cross-sections has one exterior silhouette even when a
 // foreshortened recovery folds back on itself. It never strokes internal
 // mesh crossings or creates the previous knee/elbow loops.
 function fusedLimb(a,k,z,radii,fill,outline){
  const circles=[];
  for(const [start,end,r0,r1] of [[a,k,radii[0],radii[1]],[k,z,radii[1],radii[2]]]){
   const steps=Math.max(12,Math.ceil(Math.hypot(end.x-start.x,end.y-start.y)*1.5));
   for(let i=0;i<=steps;i++){const t=i/steps;circles.push({x:mix(start.x,end.x,t),y:mix(start.y,end.y,t),r:mix(r0,r1,sm(t))});}
  }
  for(const border of [true,false]){c.beginPath();for(const q of circles){const r=q.r+(border?.7:0);c.moveTo(q.x+r,q.y);c.arc(q.x,q.y,r,0,TAU);}c.fillStyle=border?outline:fill;c.fill();}
 }
 function limbShape(a,k,z,width,color,shade){
  const unit=(u,v)=>{const l=Math.hypot(v.x-u.x,v.y-u.y)||1;return {x:-(v.y-u.y)/l,y:(v.x-u.x)/l}};
  const n1=unit(a,k),n2=unit(k,z),n={x:(n1.x+n2.x)/2,y:(n1.y+n2.y)/2};
  const al={x:a.x+n1.x*width/2,y:a.y+n1.y*width/2},ar={x:a.x-n1.x*width/2,y:a.y-n1.y*width/2};
  const kl={x:k.x+n.x*width*.48,y:k.y+n.y*width*.48},kr={x:k.x-n.x*width*.48,y:k.y-n.y*width*.48};
  const zl={x:z.x+n2.x*width*.38,y:z.y+n2.y*width*.38},zr={x:z.x-n2.x*width*.38,y:z.y-n2.y*width*.38};
  if(profile.heroV5){
   const fill=c.createLinearGradient(a.x-12,a.y,z.x+9,z.y);fill.addColorStop(0,'#203248');fill.addColorStop(.6,'#3a4b61');fill.addColorStop(1,'#26374d');
   fusedLimb(a,k,z,[10.3,9.6,7.7],fill,'#17283c');return;
  }
  c.beginPath();c.moveTo(al.x,al.y);c.lineTo(mix(al.x,kl.x,.68),mix(al.y,kl.y,.68));c.quadraticCurveTo(kl.x,kl.y,mix(kl.x,zl.x,.30),mix(kl.y,zl.y,.30));c.lineTo(zl.x,zl.y);
  c.lineTo(zr.x,zr.y);c.lineTo(mix(zr.x,kr.x,.7),mix(zr.y,kr.y,.7));c.quadraticCurveTo(kr.x,kr.y,mix(kr.x,ar.x,.32),mix(kr.y,ar.y,.32));c.lineTo(ar.x,ar.y);if(profile.heroV5)c.quadraticCurveTo(a.x,a.y-9,al.x,al.y);c.closePath();
  c.fillStyle=color;c.strokeStyle='#142641';c.lineWidth=1.5;c.lineJoin='round';c.fill();c.stroke();
  c.beginPath();c.moveTo(a.x+n1.x*width*.25,a.y+n1.y*width*.25+3);c.lineTo(k.x+n.x*width*.24,k.y+n.y*width*.24);c.lineTo(z.x+n2.x*width*.14,z.y+n2.y*width*.14-2);c.strokeStyle=shade;c.lineWidth=3;c.stroke();
 }
 function leg(l){
  const a=b['thigh_'+l.side],k=b['shin_'+l.side],z=b['foot_'+l.side],key=(profile.heroV5?'rig_hero5_shoe_':'dir_shoe_')+view,im=A[key];
  const depth=q=>-q.l*Math.sin(g.heading)+q.f*Math.cos(g.heading);
  const foldedBehind=profile.heroV5&&l.ankle.z>l.knee.z-2&&depth(l.ankle)<depth(l.knee)-2;
  function shoe(){if(im){const sh=ANKLE/(sock.soleY-sock.y),sw=profile.heroV5?Math.max(view==='E'?30:23,sh*im.width/im.height):Math.max(view==='E'?28:24,sh*im.width/im.height*1.25);image(key,z.x,z.y,sw,sh,sock.x,sock.y,l.roll,profile.heroV5&&view==='NE'?-f:f);}}
  if(!profile.heroV5||foldedBehind)shoe();
  limbShape(a,k,z,21,pj?'#69c8b8':'#29394e',pj?'#b1f4db':'#41566e');
  if(profile.heroV5&&!foldedBehind){shoe();c.save();c.beginPath();c.rect(z.x-10,z.y-7,20,8);c.clip();limbShape(a,k,z,21,pj?'#69c8b8':'#29394e',pj?'#b1f4db':'#41566e');c.restore();}
 }
 function arm(a){const side=a.side,shoulder=b['arm_'+side],elbow=b['forearm_'+side],hand=b['hand_'+side];
  // One connected sleeve contour: no stack of rotated elbow-cap cutouts.
  const normal=(a,b)=>{const d=Math.hypot(b.x-a.x,b.y-a.y)||1;return {x:-(b.y-a.y)/d,y:(b.x-a.x)/d}};
  const n1=normal(shoulder,elbow),n2=normal(elbow,hand);
  const point=(p,n,w)=>({x:p.x+n.x*w,y:p.y+n.y*w});
  const fullness=profile.heroV5?1.38:1, s1=point(shoulder,n1,6.8),s2=point(shoulder,n1,-6.8),e1=point(elbow,n1,6.4*fullness),e2=point(elbow,n2,6.1*fullness),e3=point(elbow,n2,-6.1*fullness),e4=point(elbow,n1,-6.4*fullness),w1=point(hand,n2,5.6*(profile.heroV5?1.17:1)),w2=point(hand,n2,-5.6*(profile.heroV5?1.17:1));
  const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  const es=mid(s1,e1),ew=mid(e2,w1),er=mid(w2,e3),se=mid(e4,s2);
  if(profile.heroV5){
   const fill=c.createLinearGradient(shoulder.x-9,shoulder.y,hand.x+8,hand.y);fill.addColorStop(0,'#118ad2');fill.addColorStop(.42,'#31b9f6');fill.addColorStop(1,'#199be7');
   fusedLimb(shoulder,elbow,hand,[7.6,9.8,7.4],fill,'#154068');
   const ca=point(hand,n2,6.7),cb=point(hand,n2,-6.7);c.beginPath();c.moveTo(ca.x,ca.y);c.quadraticCurveTo(hand.x,hand.y+1,cb.x,cb.y);c.strokeStyle='#126ba3';c.lineWidth=2.6;c.stroke();
  }else{
  c.beginPath();c.moveTo(s1.x,s1.y);c.quadraticCurveTo(s1.x+n1.x*4,s1.y+4,es.x,es.y);
  c.quadraticCurveTo(e1.x,e1.y,(e1.x+e2.x)/2,(e1.y+e2.y)/2);
  c.quadraticCurveTo(e2.x,e2.y,ew.x,ew.y);c.lineTo(w1.x,w1.y);c.lineTo(w2.x,w2.y);c.lineTo(er.x,er.y);
  c.quadraticCurveTo(e3.x,e3.y,(e3.x+e4.x)/2,(e3.y+e4.y)/2);
  c.quadraticCurveTo(e4.x,e4.y,se.x,se.y);c.quadraticCurveTo(s2.x-n1.x*4,s2.y+4,s2.x,s2.y);c.quadraticCurveTo(shoulder.x,shoulder.y-10,s1.x,s1.y);c.closePath();
  c.fillStyle=pj?'#6dcebd':a.layer==='back'?'#158aca':'#1b9ee4';c.strokeStyle='#153351';c.lineWidth=1.45;c.lineJoin='round';c.fill();c.stroke();
  c.beginPath();c.moveTo(shoulder.x-1,shoulder.y+1);c.quadraticCurveTo(elbow.x-2,elbow.y,hand.x-1.5,hand.y-3);
  c.strokeStyle=pj?'#aff4dc':'#56c9f6';c.lineWidth=profile.heroV5?4:2.8;c.lineCap='round';c.stroke();
  // A small cloth crease follows the elbow without drawing a round joint cap.
  if(Math.hypot(hand.x-shoulder.x,hand.y-shoulder.y)>13){c.beginPath();c.moveTo(elbow.x-2,elbow.y+1);c.lineTo(elbow.x+2.6,elbow.y+2.7);c.strokeStyle='#1d6da2';c.lineWidth=.9;c.stroke();}
  }
  // A rounded mitten preserves the shape at 72px. Wrist is inside the cuff,
  // with no rectangular hand sprite flipping around a foreshortened forearm.
  const dx=hand.x-elbow.x,dy=hand.y-elbow.y,dd=Math.hypot(dx,dy)||1;
  const turn=Math.atan2(dy,dx)-PI/2;
  const sideView=view==='E',rx=sideView?6.1:6.7,ry=6.6;
  c.save();c.translate(hand.x,hand.y);c.rotate(turn);c.scale(profile.handScale||1,profile.handScale||1);
  c.beginPath();c.moveTo(-rx*.84,-2.8);
  c.bezierCurveTo(-rx-1,-1.1,-rx-1,5.3,-rx*.46,8.2);
  c.bezierCurveTo(-rx*.05,10.3,rx*.76,8.6,rx,5.1);
  c.bezierCurveTo(rx+1.3,1.6,rx*.65,-2.6,rx*.80,-2.8);
  c.closePath();c.fillStyle='#ffd1a0';c.strokeStyle='#573b39';c.lineWidth=1.35;c.lineJoin='round';c.fill();c.stroke();
  // One shallow thumb fold; no separate fingers or angular fingertips.
  c.beginPath();c.moveTo(-rx*.67,3.3);c.quadraticCurveTo(-rx*.13,1.7,-rx*.03,5.3);
  c.strokeStyle='#b97350';c.lineWidth=.95;c.lineCap='round';c.stroke();
  c.beginPath();c.moveTo(-rx*.84,-2);c.quadraticCurveTo(0,-.7,rx*.80,-2);
  c.strokeStyle=pj?'#287e78':'#143f78';c.lineWidth=2.8;c.stroke();
  c.restore();
 }
 function book(){if(!profile.heroV5||p.mode!=='read')return;
  const center=g.project(v3(0,18,g.points.pelvis.z+25+Math.sin(p.t*2)*.25)),sn=Math.sin(g.heading),cs=Math.cos(g.heading);
  c.save();c.translate(center.x,center.y);c.transform(cs,-sn*G,sn,cs*G+.42,0,0);
  c.beginPath();c.moveTo(-18,-8);c.quadraticCurveTo(-8,-12,0,-5);c.quadraticCurveTo(10,-11,18,-7);c.lineTo(18,6);c.quadraticCurveTo(9,3,0,8);c.quadraticCurveTo(-10,4,-18,7);c.closePath();c.fillStyle='#fff5d7';c.strokeStyle='#1e536b';c.lineWidth=2;c.fill();c.stroke();c.beginPath();c.moveTo(0,-5);c.lineTo(0,8);c.stroke();c.strokeStyle='#9aaba1';c.lineWidth=.8;for(let i=0;i<3;i++){c.beginPath();c.moveTo(-14,-3+i*3);c.lineTo(-4,-2+i*3);c.moveTo(4,-2+i*3);c.lineTo(14,-3+i*3);c.stroke();}c.restore();
 }
 c.save();c.translate(p.x,p.y);c.scale(s,s);c.globalAlpha=p.options.alpha??1;
 if(pass==='all'||pass==='lower'){
  [...g.legs].sort((a,b)=>a.depth-b.depth).forEach(leg);
  if(profile.heroV5){const q=b.pelvis,half=9+9*Math.abs(Math.cos(g.heading));c.beginPath();c.moveTo(q.x-half,q.y-7);c.lineTo(q.x+half,q.y-7);c.quadraticCurveTo(q.x+half*.8,q.y+1,q.x+half*.6,q.y+2);c.quadraticCurveTo(q.x,q.y+1,q.x-half*.6,q.y+2);c.quadraticCurveTo(q.x-half*.9,q.y,q.x-half,q.y-7);c.fillStyle='#2d3e53';c.fill();}

  // Each trouser leg starts under the jacket at its own hip. The former
  // fixed shorts sprite duplicated both upper legs below the moving torso.
 }
 if(pass==='all'||pass==='upper'||pass==='body'){
  if(!p.back){backStraps();backpack();}
  const arms=[...g.arms].sort((a,b)=>a.depth-b.depth);
  // Direction-specific slots remain stable. The arm roots are calibrated to
  // the lower shoulder caps, leaving both straps visible above the sleeves.
  if(pass!=='body')for(const a of arms.filter(a=>a.layer==='back'))arm(a);
  if(p.back&&pass!=='body')book();
  const torso=b.spine,hip=b.pelvis;image(pj?'rig_pj_torso':(profile.heroV5?'rig_hero5_body_':'dir_torso_')+view,g.torsoCenter.x,g.torsoCenter.y,g.torsoWidth,profile.bodyH,.5,.50,g.torsoRotation);
  if(p.back){backStraps();backpack();}else chestStraps();
  if(!p.back&&pass!=='body')book();
  if(pass!=='body')for(const a of arms.filter(a=>a.layer==='front'))arm(a);
  if(pass!=='body')head();
 }
 function head(){const key=(profile.heroV5?'rig_hero5_head_':'dir_head_')+view,im=A[key];if(profile.heroV5)image(key,b.head.x,b.head.y,profile.head,profile.headH,.5,.97,0,view==='NE'?-f:f);else part(key,'head',profile.head,im?profile.head*im.height/im.width:profile.head,.5,.92);}
 if(pass==='head')head();
 if(pass==='arms')g.arms.forEach(arm);
 c.restore();return p;
}
function debug(c,p){
 if(p.kind!=='anatomical-v3')return old.debug(c,p);
 c.save();c.lineWidth=2;for(const l of p.gait3d.legs){const a=p.world('thigh_'+l.side),k=p.world('shin_'+l.side),z=p.world('foot_'+l.side);c.strokeStyle='#02c9b4';c.beginPath();c.moveTo(a.x,a.y);c.lineTo(k.x,k.y);c.lineTo(z.x,z.y);c.stroke();for(const n of [a,k,z]){c.beginPath();c.arc(n.x,n.y,3,0,TAU);c.fillStyle='#ff528d';c.fill();}c.strokeStyle='#fff';c.beginPath();c.arc(z.x,z.y,6,0,TAU);c.stroke();}
 for(const arm of p.gait3d.arms){const a=p.world('arm_'+arm.side),e=p.world('forearm_'+arm.side),w=p.world('hand_'+arm.side);c.strokeStyle='#ec6e26';c.beginPath();c.moveTo(a.x,a.y);c.lineTo(e.x,e.y);c.lineTo(w.x,w.y);c.stroke();for(const n of [a,e,w]){c.beginPath();c.arc(n.x,n.y,2.5,0,TAU);c.fillStyle='#fff9dc';c.fill();}}
 for(const k of p.contacts){c.strokeStyle=k.planted?'#138c52':'#ed9622';c.lineWidth=3;c.beginPath();c.moveTo(k.sole.x-7,k.sole.y);c.lineTo(k.sole.x+7,k.sole.y);c.stroke();}c.restore();
}
window.HeroRig={...old,pose,draw,debug,ik,version:'15.0-street-motion',actionPeriod:action=>hero15ActionPeriods[action]??1/HERO_GAITS[action==='run'?'run':'walk'].cycles,period:(g,id='hero')=>1/gaitsFor(id)[g==='run'?'run':'walk'].cycles,solve3d:solve,directions:dirs,getProfile,profiles,gaits:HERO_GAITS,gaitsFor};
})();
