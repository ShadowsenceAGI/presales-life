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
// Phase is the distance travelled in strides. Horizontal swing keys are in
// stride lengths, so a shoe enters and leaves stance at road speed.
const hero15WalkSwing = [
 [0.62,-0.31,-1], [0.68,-0.343,0], [0.76,-0.205,2.7],
 [0.87,0.146,3.2], [0.955,0.329,0], [1,0.31,-1]
];
const hero15RunSwing = [
 [0.34,-0.17,-1], [0.445,-0.227,0], [0.55,-0.16,1.4],
 [0.72,0.123,1.84], [0.855,0.247,0], [1,0.17,-1]
];
const hero15WalkClearance = [[0.62,0,0],[0.73,4.2,28],[0.79,5.3,0],[0.89,3.1,-37],[0.96,0.6,-25],[1,0,0]];
const hero15RunClearance = [[0.34,0,0],[0.43,5.6,76],[0.565,10.4,0],[0.68,8.6,-28],[0.84,4.2,-35],[0.95,0.7,-24],[1,0,0]];
function hero15Foot(u,running,stride){
 const stance=running?.34:.62;
 if(u<stance)return {f:stride*(stance/2-u),lift:0};
 return {f:stride*curve(u,running?hero15RunSwing:hero15WalkSwing),
  lift:Math.max(0,curve(u,running?hero15RunClearance:hero15WalkClearance))};
}
// Depth of compression after each impact, in model pixels. The run's high
// point occurs in flight; a walk straightens over the single support foot.
const hero15WalkDrop = [[0,2.7,8],[.22,4.2,0],[.50,2.2,-8],[.72,.8,0],[1,2.7,8]];
const hero15RunDrop = [[0,3.0,17],[.25,6.1,0],[.51,2.8,-20],[.78,-1.2,0],[1,3.0,17]];
function hero15Compression(phase,running){
 return curve(mod(phase*2),running?hero15RunDrop:hero15WalkDrop);
}

// Each pose uses one continuous painted jacket. Boxes are measured in the
// five original figure coordinate systems, including their natural hem.
const hero16Jackets={
 S: {crop:[73,187,327,387],box:[64,259,185,207]},
 SE:{crop:[500,186,330,389],box:[61,252,196,211]},
 E: {crop:[885,188,324,386],box:[44,255,195,207]},
 NE:{crop:[1289,188,347,387],box:[37,252,212,211]},
 N: {crop:[1758,187,344,388],box:[56,254,200,209]}
};
// Only the fabric between the thighs belongs to the shared pelvis. The two
// painted legs cover its side edges as their hips move independently.
function hero16DrawWaist(c,A,p){
 const r=p.hero7,V=p.gait3d.view,M=r.M,k=r.k,im=A['rig_hero7_'+V+'_zero'];
 if(!im)return;
 const hips=[M.joints.near_hip[0],M.joints.far_hip[0]].sort((a,b)=>a-b);
 const middle=(hips[0]+hips[1])/2,top=445,base={S:489,SE:499,E:487,NE:500,N:489}[V];
 const half=Math.max(16,(hips[1]-hips[0])*.66);
 const pivot=r.bodyPivot;
 c.save();c.translate(pivot.x+r.bodyShift.x,pivot.y+r.bodyShift.y);
 c.rotate(r.bodyAngle);c.translate(-pivot.x-M.root[0]*k,-pivot.y-M.root[1]*k);
 c.scale(k,k);c.beginPath();
 c.moveTo(middle-half,top);c.lineTo(middle+half,top);
 c.quadraticCurveTo(middle+half+2,base+18,middle+7,base+10);
 c.quadraticCurveTo(middle,base-8,middle-7,base+10);
 c.quadraticCurveTo(middle-half-2,base+18,middle-half,top);c.closePath();c.clip();
 c.drawImage(im,middle-half-3,top,half*2+6,base+21-top,middle-half-3,top,half*2+6,base+21-top);
 c.restore();
}
function hero16DrawJacket(c,A,p,gearOnly=false){
 const r=p.hero7,V=p.gait3d.view,k=r.k,jacket=hero16Jackets[V];
 const image=A[gearOnly?'rig_hero16_gear':'rig_hero14_trunks'];
 if(!image)return;
 const [x,y,w,h]=jacket.box,origin=r.M.root,pivot=r.bodyPivot||{x:0,y:0};
 c.save();
 if(gearOnly){
  // The raised forearm crosses the backpack webbing. Keep its cuff and hand
  // on the same side of the strap even when the projected arm folds tightly.
  const sides=V==='S'?['near','far']:V==='N'?[]:['near'];
  for(const side of sides){
   const elbow=r.joints[side+'_elbow'],hand=r.joints[side+'_wrist'];
   const a=Math.atan2(hand.y-elbow.y,hand.x-elbow.x),radius=8.5;
   c.beginPath();c.rect(-250,-280,500,340);
   c.moveTo(elbow.x+Math.cos(a+Math.PI/2)*radius,elbow.y+Math.sin(a+Math.PI/2)*radius);
   c.arc(elbow.x,elbow.y,radius,a+Math.PI/2,a+3*Math.PI/2);
   c.arc(hand.x,hand.y,radius,a-Math.PI/2,a+Math.PI/2);
   c.closePath();c.clip('evenodd');
  }
 }
 c.translate(pivot.x+r.bodyShift.x,pivot.y+r.bodyShift.y);
 c.rotate(r.bodyAngle||0);
 c.drawImage(image,...jacket.crop,(x-origin[0])*k-pivot.x,(y-origin[1])*k-pivot.y,w*k,h*k);
 c.restore();
}

// Pixel registration on the existing shoe atlas. Each cel records its ankle
// opening, then the outer, front, and inner edge of the foreground shoe collar.
const hero16ShoeOpenings = {"S":{"flat":[[137.3,99.6],[95.6,94.7],[134.1,110.8],[175.8,94.7]],"heel":[[136.7,344.4],[100.0,341.3],[135.1,352.0],[171.9,339.8]],"toe":[[136.5,601.3],[87.2,584.9],[131.0,614.1],[184.1,588.5]],"recovery":[[136.9,888.0],[76.5,854.4],[134.7,910.4],[195.1,863.4]]},
 "SE":{"flat":[[365.6,101.2],[336.7,93.1],[364.0,117.2],[400.9,88.3]],"heel":[[360.8,349.0],[339.4,339.8],[362.3,356.6],[394.4,336.7]],"toe":[[380.9,592.2],[346.2,568.4],[375.4,606.8],[432.1,590.3]],"recovery":[[404.7,870.1],[355.4,823.1],[400.2,883.5],[456.2,881.3]]},
 "E":{"flat":[[651.7,111.7],[618.3,98.3],[648.3,121.7],[686.7,91.7]],"heel":[[661.7,355.0],[625.0,350.0],[660.0,368.3],[691.7,336.7]],"toe":[[694.3,603.1],[657.8,590.3],[688.8,612.3],[727.2,606.8]],"recovery":[[708.8,856.6],[657.3,823.1],[702.1,858.9],[746.9,883.5]]},
 "NE":{"flat":[[989.1,109.2],[957.0,99.6],[982.7,123.6],[1022.8,96.3]],"heel":[[989.0,350.5],[958.4,344.4],[989.0,364.3],[1016.5,336.7]],"toe":[[1030.6,594.0],[1001.4,568.4],[1025.1,597.6],[1054.4,610.4]],"recovery":[[1058.1,861.1],[1026.8,823.1],[1051.4,865.6],[1076.1,885.7]]},
 "N":{"flat":[[1268.1,96.3],[1232.8,89.9],[1268.1,110.8],[1296.9,89.9]],"heel":[[1265.3,345.9],[1231.6,338.2],[1265.3,359.7],[1294.3,339.8]],"toe":[[1268.2,573.9],[1239.0,570.2],[1266.4,588.5],[1297.5,573.9]],"recovery":[[1269.0,827.5],[1233.2,825.3],[1266.8,849.9],[1300.4,829.8]]}};
const hero16CalibratedShoes = new WeakMap();
function hero16Footwear(view, original) {
 let result=hero16CalibratedShoes.get(original);
 if(result)return result;
 result={};
 for(const [state,record] of Object.entries(original)){
  const [pivot,...rim]=hero16ShoeOpenings[view][state];
  const aligned=(view==='S'||view==='N')?[record.pivot[0],pivot[1]]:pivot;
  result[state]={...record,pivot:aligned,rim};
 }
 hero16CalibratedShoes.set(original,result);
 return result;
}
// Project a painted atlas point through the very transform used for that shoe.
function hero16ShoePoint(shoe, point){
 const m=shoe.selected.meta,x=(point[0]-m.pivot[0])*m.unit,y=(point[1]-m.pivot[1])*m.unit;
 if(!shoe.warp){const a=shoe.matrix;return {x:x*a[0]+y*a[2],y:x*a[1]+y*a[3]};}
 const knots=shoe.warp;
 if(y<=knots[0][0])return {x,y:y-knots[0][0]+knots[0][1]};
 if(y>=knots.at(-1)[0])return {x,y:y-knots.at(-1)[0]+knots.at(-1)[1]};
 const j=knots.findIndex(pair=>pair[0]>=y),a=knots[j-1],b=knots[j];
 return {x,y:mix(a[1],b[1],(y-a[0])/(b[0]-a[0]))};
}
function hero16ClipFrontRim(c,shoe,q){
 const a=shoe.selected.meta,[x,y,w,h]=a.crop,[left,front,right]=a.rim;
 const polygon=[[x,left[1]],left,front,right,[x+w,right[1]],[x+w,y+h],[x,y+h]];
 c.beginPath();
 polygon.forEach((point,i)=>{const v=hero16ShoePoint(shoe,point);if(i)c.lineTo(q.x+v.x,q.y+v.y);else c.moveTo(q.x+v.x,q.y+v.y);});
 c.closePath();c.clip();
}
// Left/right hem positions and upper-leg half-width in the original garment artwork.
const hero16PantHem={
 S:{near:[-8.4,7.9,10.75],far:[-7.9,7.9,10.75]},SE:{near:[-8.5,4.1,10.46],far:[-5.9,6.9,9.81]},
 E:{near:[-8.1,4.1,9.32],far:[-4.7,7.6,9.42]},NE:{near:[-7.4,5.1,10.17],far:[-5.3,7.5,9.87]},
 N:{near:[-8.0,8.5,11.27],far:[-8.1,8.1,11.27]}
};
function hero16CuffFrame(shoe,view,side){
 const [left,,right]=shoe.selected.meta.rim;
 const a=hero16ShoePoint(shoe,left),b=hero16ShoePoint(shoe,right);
 const angle=clamp(Math.atan2(b.y-a.y,b.x-a.x),-.72,.72);
 const hem=hero16PantHem[view][side],half=(hem[1]-hem[0])/2;
 return {cos:Math.cos(angle),sin:Math.sin(angle),mid:(hem[1]+hem[0])/2,width:hem[2],
  scale:clamp((Math.hypot(b.y-a.y,b.x-a.x)*.5+.8)/half,.57,1.0),
  x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,half};
}
function hero16HemProjection(frame,targets,xx,yy){
 const {cos,sin,mid,half,scale,x,y}=frame;
 const dx=(xx-mid)*scale,rimDepth=clamp((xx-mid)/half,-1,1);
 // Preserve the thickness of the ribbed knit under foreshortening. Its tip
 // sits above the tongue, with the painted outside corners curving upwards.
 const across=dx,vertical=yy-1.12*rimDepth*rimDepth+.65;
 return {x:targets[2].x+x+cos*across-sin*vertical,y:targets[2].y+y+sin*across+cos*vertical};
}
function hero16FoldVolume(point,sourceX,sourceY,rest,targets,unit){
 const height=targets[2].y-targets[0].y,squeeze=1-sm((height-9)/22);
 if(!squeeze)return point;
 const across=clamp((sourceX-rest[1][0])*unit/10,-1,1);
 const atKnee=(sourceY-rest[1][1])*unit,band=Math.exp(-atKnee*atKnee/60)*squeeze;
 // Even a completely foreshortened trouser knee has a rounded front and
 // rounded side edges. Preserve those two transverse dimensions in screen space.
 return {x:point.x-.95*across*band,y:point.y+4.15*(1-across*across)*band};
}
// The trouser front covers the lower shin as a leg folds in depth. Project the
// visible crease between hip and shoe to keep that fabric surface facing out.
// This is a cloth landmark; ankle transforms and sole contacts remain rigid.
function hero16TrouserJoints(hip,knee,ankle,view){
 const gap=({S:4,SE:3.2,E:1.6,NE:2.2,N:3.6})[view],soft=1.2;
 const ceiling=ankle.y-gap,floor=hip.y+Math.min(2.8,(ankle.y-hip.y)*.25);
 const capped=(knee.y+ceiling-Math.hypot(knee.y-ceiling,soft))*.5;
 const visibleY=(capped+floor+Math.hypot(capped-floor,soft))*.5;
 return [hip,{x:knee.x,y:visibleY},ankle];
}
const hero16Ellipse=Array.from({length:18},(_,i)=>[Math.cos(i*Math.PI/9),Math.sin(i*Math.PI/9)]);
function hero16TrouserSurface(c,custom,targets,texture){
 const [hip,knee,ankle]=targets,a=custom.cuff,b=custom.region;
 const width=a.width;
 const hem={x:ankle.x+a.x,y:ankle.y+a.y+.45};
 const squeeze=1-sm((ankle.y-hip.y-9)/24);
 const dx=knee.x-hem.x,dy=knee.y-hem.y,lateral=dx*dx/Math.max(.1,dx*dx+dy*dy);
 const nodes=[
  [hip.x,hip.y-10.8,width*.96,1.2,1,0],
  [hip.x,hip.y-1,width,4.6,1,0],
  [knee.x,knee.y,width*(.85-.13*squeeze),4.65+1.6*lateral,1,0],
  [mix(knee.x,hem.x,.61),mix(knee.y,hem.y,.61)-.5,width*(.78-.08*squeeze),3.2+3.4*lateral,1,0],
  [hem.x+a.sin*2.35,hem.y-a.cos*2.35,a.half*a.scale+.6,2.1,a.cos,a.sin],
  [hem.x,hem.y,a.half*a.scale,.92,a.cos,a.sin]
 ];
 // The envelope of adjacent padded cloth sections gives the horizontal shin
 // a real cross section even when ankle and knee project onto the same row.
 function envelope(inset){
  const rings=nodes.map(([x,y,w,h,co,si])=>hero16Ellipse.map(([u,v])=>{
   const ru=Math.max(.25,w-inset),rv=Math.max(.25,h-inset);
   const ax=u*co+v*si,ay=-u*si+v*co,extent=Math.hypot(ru*ax,rv*ay);
   const xx=ru*ru*ax/extent,yy=rv*rv*ay/extent;
   return {x:x+co*xx-si*yy,y:y+si*xx+co*yy,d:x*u+y*v+extent};
  }));
  c.beginPath();
  for(let i=1;i<rings.length;i++){
   const poly=rings[i].map((p,j)=>p.d>rings[i-1][j].d?p:rings[i-1][j]),last=poly.at(-1);
   c.moveTo((last.x+poly[0].x)/2,(last.y+poly[0].y)/2);
   for(let j=0;j<poly.length;j++){const p=poly[j],q=poly[(j+1)%poly.length];c.quadraticCurveTo(p.x,p.y,(p.x+q.x)/2,(p.y+q.y)/2);}
   c.closePath();
  }
 }
 envelope(0);c.fillStyle='#212a40';c.fill();
 envelope(.56);c.clip();
 const minX=Math.min(...nodes.map(n=>n[0]-n[2]-2)),maxX=Math.max(...nodes.map(n=>n[0]+n[2]+2));
 const top=hip.y-14,bottom=Math.max(hem.y+6,knee.y+6);
 // The opaque center of the very same cel fills folds that face the viewer.
 // Its surface survives the crossing of thigh and calf without mesh pinholes.
 c.drawImage(texture,b[0]+b[2]*.34,b[1]+4,b[2]*.32,b[3]-14,minX,top,maxX-minX,bottom-top+1);
}

const hero16SleeveContours={"rig_hero7_S_near_arm|0,0,69,195":{"edge":[[61,2],[64,3],[62,5],[62,11],[65,19],[69,49],[69,119],[62,143],[62,178],[58,184],[52,184],[51,188],[48,191],[38,192],[26,187],[16,176],[14,170],[14,156],[16,149],[15,149],[14,149],[11,145],[12,131],[6,123],[5,111],[11,98],[16,93],[19,77],[28,61],[28,58],[34,48],[34,45],[41,33],[44,24],[47,22],[49,17],[59,9],[61,2]],"skin":[[19,150],[29,153],[54,153],[58,161],[58,179],[55,181],[50,180],[45,172],[47,170],[44,168],[42,176],[45,174],[47,180],[49,181],[49,185],[47,187],[37,188],[26,183],[21,178],[17,170],[17,156],[19,150]]},"rig_hero12_arms|148,98,295,438":{"edge":[[149,7],[177,8],[205,20],[223,37],[232,50],[238,62],[245,87],[246,122],[241,145],[228,172],[209,193],[207,202],[202,209],[200,237],[195,248],[189,254],[187,268],[205,281],[210,293],[225,289],[237,289],[259,297],[278,312],[285,323],[287,331],[284,347],[288,363],[284,375],[277,382],[266,385],[262,390],[254,394],[253,400],[246,408],[233,412],[227,421],[212,425],[203,431],[184,429],[169,417],[148,417],[132,407],[121,410],[104,410],[78,400],[54,378],[23,342],[10,317],[6,299],[8,273],[13,257],[25,237],[30,205],[47,163],[55,150],[52,119],[54,103],[63,75],[79,49],[100,28],[124,14],[149,7]],"skin":[[229,294],[247,297],[267,309],[279,324],[281,339],[277,349],[271,355],[261,338],[255,334],[261,342],[268,360],[268,371],[264,380],[253,388],[246,372],[239,365],[249,386],[247,399],[242,404],[232,407],[226,395],[217,387],[227,403],[227,413],[220,419],[211,419],[198,409],[208,422],[200,426],[189,425],[172,414],[160,398],[158,380],[161,361],[172,335],[193,309],[208,299],[229,294]]},"rig_hero13_far_arms|330,104,290,676":{"edge":[[97,3],[127,6],[142,11],[164,24],[184,43],[198,63],[206,79],[223,142],[228,180],[242,213],[244,230],[242,261],[251,276],[256,290],[261,343],[279,382],[286,408],[286,427],[282,442],[274,457],[255,479],[255,524],[250,535],[243,540],[250,577],[250,601],[246,621],[241,633],[226,652],[209,659],[200,667],[190,670],[171,669],[161,673],[148,673],[131,666],[125,668],[109,667],[101,664],[92,657],[87,649],[85,638],[75,637],[67,631],[63,620],[60,577],[65,556],[73,540],[78,535],[72,528],[69,520],[70,481],[59,475],[44,458],[37,439],[37,416],[40,401],[58,345],[55,330],[38,285],[32,260],[30,238],[16,213],[8,186],[4,144],[4,103],[13,67],[23,47],[32,35],[48,20],[66,10],[97,3]],"skin":[[146,507],[183,508],[215,516],[229,524],[238,548],[244,587],[243,606],[238,624],[230,639],[221,648],[214,651],[224,629],[212,649],[203,658],[193,663],[180,664],[179,662],[188,652],[200,626],[197,628],[191,642],[181,656],[172,663],[161,667],[148,667],[137,663],[150,649],[154,639],[158,635],[165,616],[148,647],[134,659],[115,662],[107,660],[97,653],[92,644],[91,636],[96,632],[104,619],[105,619],[106,619],[105,625],[108,623],[113,603],[112,580],[111,580],[110,580],[107,590],[104,589],[104,605],[96,625],[88,631],[79,632],[70,624],[66,578],[69,563],[78,544],[99,518],[124,510],[146,507]]},"rig_hero7_S_far_arm|0,0,81,192":{"edge":[[25,2],[25,5],[26,5],[27,5],[27,6],[27,7],[33,11],[37,19],[39,20],[47,36],[57,63],[63,72],[67,91],[76,102],[79,112],[76,123],[70,129],[71,142],[68,146],[67,146],[66,146],[68,156],[67,170],[61,180],[44,189],[37,189],[33,187],[30,181],[26,181],[22,175],[22,140],[15,116],[17,93],[7,64],[0,37],[3,28],[10,67],[15,78],[16,85],[19,89],[21,42],[23,30],[23,3],[25,2]],"skin":[[60,147],[63,148],[64,152],[64,166],[61,173],[53,181],[50,181],[44,185],[37,185],[33,183],[33,177],[37,173],[38,173],[39,173],[37,171],[30,178],[24,176],[24,162],[27,159],[29,150],[53,150],[60,147]]},"rig_hero12_arms|819,98,296,438":{"edge":[[124,7],[157,9],[183,20],[210,42],[228,67],[241,105],[242,138],[240,150],[261,194],[268,218],[270,237],[276,245],[286,269],[289,297],[285,317],[271,343],[239,380],[221,397],[205,406],[191,410],[175,410],[162,407],[150,416],[142,418],[126,417],[111,429],[92,431],[83,425],[70,422],[64,417],[62,412],[57,412],[48,407],[42,400],[41,394],[34,391],[29,385],[18,382],[12,376],[7,364],[7,356],[10,349],[8,330],[15,314],[31,300],[41,294],[58,289],[85,292],[90,281],[108,267],[106,255],[99,247],[94,236],[92,208],[88,203],[85,191],[71,178],[55,149],[49,122],[49,94],[56,65],[71,38],[95,17],[124,7]],"skin":[[61,294],[82,297],[99,307],[116,325],[130,351],[136,375],[135,398],[126,411],[106,425],[95,426],[87,422],[96,413],[98,408],[84,419],[76,419],[68,413],[68,403],[77,388],[69,395],[63,407],[53,404],[48,399],[46,386],[56,365],[46,377],[42,388],[33,383],[27,370],[27,359],[37,336],[32,340],[25,354],[21,353],[15,343],[14,329],[20,317],[40,301],[61,294]]},"rig_hero7_SE_near_arm|0,0,86,201":{"edge":[[54,2],[55,2],[56,2],[57,6],[49,11],[48,16],[55,12],[62,13],[66,15],[74,24],[80,34],[85,49],[86,73],[80,99],[80,104],[84,100],[85,103],[83,114],[81,116],[80,124],[78,126],[70,153],[69,178],[58,195],[49,197],[41,196],[35,192],[32,192],[31,190],[25,188],[20,182],[17,174],[17,162],[19,154],[14,149],[14,135],[11,133],[7,126],[6,112],[15,97],[17,78],[27,58],[34,32],[36,31],[39,22],[46,16],[48,9],[54,5],[54,2]],"skin":[[23,153],[36,157],[55,157],[64,154],[70,163],[69,178],[65,185],[62,185],[58,181],[58,172],[55,181],[58,182],[60,186],[56,192],[39,192],[33,187],[30,188],[32,191],[38,192],[38,194],[28,189],[30,187],[24,182],[20,174],[20,161],[23,153]]},"rig_hero8_arms|420,110,430,450":{"edge":[[109,26],[138,27],[169,39],[191,56],[205,73],[214,91],[221,118],[221,142],[212,173],[199,192],[201,211],[211,223],[213,238],[257,239],[271,244],[280,252],[306,252],[317,259],[350,245],[383,247],[399,252],[413,264],[418,277],[416,291],[419,310],[412,322],[409,339],[401,346],[398,356],[389,366],[376,372],[331,371],[321,368],[307,380],[278,383],[252,400],[236,404],[214,404],[112,380],[84,366],[71,352],[62,334],[55,309],[44,242],[44,172],[33,160],[28,149],[23,114],[30,86],[49,58],[74,38],[109,26]],"skin":[[348,250],[392,254],[407,264],[413,277],[412,286],[408,289],[414,297],[414,308],[407,318],[406,333],[396,342],[396,348],[389,359],[374,367],[360,366],[370,359],[347,366],[325,363],[337,333],[338,309],[333,283],[322,263],[348,250]]},"rig_hero7_SE_far_arm|0,0,47,175":{"edge":[[5,0],[11,5],[14,11],[27,51],[27,55],[33,67],[35,80],[44,94],[44,105],[40,113],[38,114],[39,128],[35,131],[35,155],[24,169],[16,173],[5,171],[1,160],[6,137],[8,111],[8,107],[0,92],[0,42],[4,56],[7,36],[5,0]],"skin":[[29,131],[32,136],[33,147],[28,159],[15,169],[10,169],[8,166],[4,167],[2,164],[1,156],[12,148],[12,136],[29,131]]},"rig_hero10_far_arms|100,550,410,360":{"edge":[[99,24],[117,24],[139,30],[162,44],[178,61],[193,92],[197,112],[197,134],[212,160],[216,178],[226,181],[240,175],[252,175],[259,180],[274,177],[289,179],[301,167],[321,156],[347,155],[357,159],[363,165],[365,173],[375,182],[379,192],[379,204],[376,210],[377,223],[370,234],[370,242],[363,255],[346,265],[308,265],[297,280],[273,287],[268,295],[253,307],[231,315],[207,316],[162,307],[134,307],[113,298],[99,281],[82,252],[75,213],[60,184],[59,161],[43,140],[32,115],[35,91],[49,61],[72,36],[99,24]],"skin":[[333,161],[348,162],[355,166],[359,174],[351,175],[358,176],[368,183],[372,192],[372,203],[369,207],[370,222],[368,228],[363,232],[361,246],[351,256],[335,260],[307,258],[307,223],[300,200],[291,186],[312,167],[333,161]]},"rig_hero7_E_near_arm|0,0,120,180":{"edge":[[64,0],[91,0],[99,6],[103,7],[109,14],[116,33],[116,48],[113,61],[113,85],[114,85],[115,85],[116,88],[120,111],[113,135],[112,163],[107,173],[99,179],[69,179],[66,175],[65,175],[64,175],[57,163],[57,146],[46,145],[41,143],[40,141],[36,141],[37,128],[36,126],[33,126],[39,116],[37,103],[41,89],[40,73],[42,67],[44,30],[49,13],[64,0]],"skin":[[101,136],[104,136],[110,145],[110,161],[107,165],[103,164],[102,171],[98,175],[91,175],[89,173],[86,176],[82,176],[79,173],[74,174],[72,170],[66,171],[62,168],[59,155],[59,146],[61,140],[83,141],[95,139],[101,136]]},"rig_hero8_arms|900,110,410,450":{"edge":[[115,27],[146,29],[172,39],[195,57],[215,87],[222,113],[221,143],[210,173],[197,187],[196,219],[204,230],[204,243],[230,244],[249,255],[272,254],[285,261],[298,251],[311,246],[352,246],[367,252],[376,261],[380,270],[379,285],[383,291],[383,306],[379,312],[379,326],[371,338],[369,349],[356,364],[343,369],[326,368],[319,371],[293,369],[280,381],[252,386],[239,398],[227,404],[202,410],[169,407],[104,392],[77,381],[58,364],[50,351],[42,320],[38,258],[40,196],[30,183],[22,164],[19,148],[20,116],[33,82],[52,58],[85,35],[115,27]],"skin":[[315,250],[325,250],[321,254],[336,251],[358,253],[371,263],[375,272],[374,282],[370,281],[377,289],[378,304],[372,311],[372,329],[368,335],[365,333],[365,344],[361,352],[352,360],[341,364],[334,362],[343,357],[315,366],[297,364],[308,333],[308,306],[301,282],[289,264],[301,255],[315,250]]},"rig_hero10_far_arms|620,45,280,495":{"edge":[[94,30],[113,30],[129,35],[140,41],[158,56],[176,81],[190,118],[193,156],[204,196],[206,231],[209,239],[227,267],[234,287],[235,302],[233,311],[221,332],[225,360],[222,367],[215,373],[225,401],[226,420],[222,430],[213,439],[209,440],[208,448],[203,457],[192,465],[179,465],[172,460],[155,460],[149,454],[135,450],[130,442],[127,442],[120,436],[114,423],[114,409],[118,391],[109,383],[106,363],[89,350],[82,336],[82,316],[88,298],[88,291],[76,272],[73,262],[73,244],[76,224],[63,185],[63,165],[54,157],[44,142],[35,120],[32,105],[32,88],[42,68],[60,48],[77,36],[94,30]],"skin":[[207,376],[210,379],[218,401],[219,420],[213,431],[206,434],[206,419],[201,446],[194,457],[189,459],[177,457],[175,455],[175,445],[174,445],[173,445],[172,453],[160,455],[154,452],[151,444],[150,447],[143,447],[137,444],[134,437],[129,436],[123,429],[120,412],[125,391],[142,393],[167,391],[188,386],[207,376]]},"rig_hero10_far_arms|600,550,400,360":{"edge":[[88,26],[110,26],[127,31],[151,46],[169,65],[182,87],[189,109],[190,146],[195,164],[195,184],[198,187],[211,187],[225,191],[247,181],[256,181],[261,184],[274,180],[292,181],[310,166],[329,160],[350,160],[359,164],[365,170],[369,184],[373,187],[377,198],[374,229],[363,255],[355,263],[345,267],[313,267],[302,282],[279,290],[265,306],[240,317],[145,330],[130,326],[113,315],[92,295],[78,274],[71,236],[56,197],[52,171],[31,148],[16,119],[16,109],[24,82],[37,60],[63,36],[88,26]],"skin":[[332,166],[351,167],[360,175],[362,183],[355,183],[364,187],[370,196],[370,208],[366,213],[368,225],[364,235],[361,236],[359,249],[350,258],[336,262],[312,261],[311,221],[305,203],[294,187],[309,174],[332,166]]},"rig_hero7_NE_near_arm|0,0,91,184":{"edge":[[18,1],[38,2],[42,6],[43,6],[44,6],[43,2],[44,2],[45,2],[47,10],[49,8],[49,12],[54,18],[59,29],[66,55],[76,76],[77,86],[87,100],[88,110],[85,118],[80,123],[81,137],[78,139],[81,149],[80,164],[77,170],[69,178],[57,182],[51,182],[50,184],[40,178],[32,166],[34,146],[23,146],[22,143],[10,131],[12,109],[7,105],[6,102],[5,83],[3,84],[2,82],[0,72],[1,35],[5,29],[13,8],[18,1]],"skin":[[72,141],[75,141],[78,153],[77,161],[74,167],[67,174],[57,178],[41,178],[40,176],[39,176],[38,176],[35,169],[33,168],[33,165],[37,161],[40,161],[42,169],[44,167],[44,164],[38,158],[36,148],[59,147],[72,141]]},"rig_hero8_arms|1360,110,420,450":{"edge":[[103,25],[129,25],[156,33],[179,47],[198,67],[213,99],[216,130],[231,155],[247,204],[264,221],[266,237],[303,242],[317,252],[330,253],[344,261],[359,263],[379,277],[389,295],[393,326],[388,347],[373,366],[360,372],[345,372],[336,379],[322,382],[313,392],[295,403],[258,408],[222,402],[166,387],[151,380],[132,363],[112,326],[97,277],[89,268],[76,242],[69,202],[49,193],[31,176],[19,154],[15,135],[18,102],[36,66],[68,37],[103,25]],"skin":[[349,266],[366,272],[375,280],[382,290],[388,310],[388,326],[382,348],[372,360],[358,367],[350,366],[357,358],[365,339],[367,305],[361,284],[349,266]]},"rig_hero13_far_arms|1154,103,259,682":{"edge":[[152,3],[173,4],[198,11],[223,27],[236,42],[247,62],[253,82],[256,102],[255,134],[247,169],[233,202],[212,234],[211,257],[211,268],[220,296],[220,314],[215,334],[215,349],[226,369],[244,417],[244,432],[240,446],[231,462],[221,472],[227,497],[227,510],[220,522],[234,535],[249,559],[253,581],[252,606],[245,622],[238,629],[233,631],[231,652],[221,668],[205,675],[194,675],[185,672],[170,679],[156,679],[144,673],[128,675],[117,672],[111,667],[97,666],[88,661],[78,650],[70,631],[66,609],[66,576],[71,549],[62,546],[54,537],[48,502],[27,492],[18,482],[13,473],[11,442],[5,424],[3,404],[7,363],[15,333],[15,319],[10,284],[13,242],[22,210],[23,193],[28,166],[39,133],[48,113],[58,75],[74,46],[92,27],[118,11],[137,5],[152,3]],"skin":[[188,517],[204,517],[215,525],[232,542],[240,554],[245,566],[247,576],[246,605],[240,619],[232,625],[228,625],[226,621],[223,611],[222,595],[220,594],[219,587],[218,610],[220,616],[221,636],[222,626],[224,627],[227,636],[225,651],[220,660],[213,666],[205,669],[188,667],[182,661],[173,640],[174,649],[181,667],[170,673],[156,673],[149,670],[143,664],[136,650],[133,639],[134,649],[141,666],[139,668],[128,669],[116,665],[107,655],[102,642],[101,646],[107,661],[93,657],[85,649],[80,640],[73,614],[72,581],[74,564],[80,541],[188,517]]},"rig_hero7_NE_far_arm|0,0,48,105":{"edge":[[11,0],[13,1],[13,43],[16,50],[22,56],[37,56],[37,57],[37,58],[43,64],[48,86],[44,102],[36,102],[26,97],[21,91],[18,84],[18,66],[13,61],[13,50],[6,44],[3,37],[3,26],[8,16],[11,0]],"skin":[[21,67],[29,70],[40,70],[40,76],[43,79],[47,80],[46,96],[44,98],[36,98],[30,95],[24,89],[20,79],[21,67]]},"rig_hero10_far_arms|1100,550,415,370":{"edge":[[83,31],[105,31],[126,37],[144,47],[163,64],[182,95],[188,116],[189,136],[203,173],[210,187],[217,189],[222,196],[232,197],[264,179],[286,179],[296,169],[313,160],[336,158],[344,162],[351,171],[359,174],[366,181],[370,190],[374,224],[369,246],[364,254],[352,264],[327,267],[317,280],[300,287],[284,308],[258,321],[199,326],[179,333],[157,332],[137,321],[105,289],[97,273],[92,254],[76,228],[69,206],[53,192],[32,166],[21,148],[11,123],[15,101],[33,69],[54,47],[68,37],[83,31]],"skin":[[324,164],[340,167],[345,172],[345,175],[341,175],[351,177],[360,184],[363,190],[362,202],[368,213],[361,247],[351,257],[338,261],[326,261],[328,235],[318,207],[304,191],[291,184],[301,173],[324,164]]},"rig_hero7_N_near_arm|0,0,79,187":{"edge":[[23,2],[26,3],[26,7],[33,13],[43,31],[50,51],[53,55],[54,61],[61,72],[65,90],[73,100],[76,110],[72,122],[67,127],[67,141],[66,143],[65,143],[64,143],[64,165],[62,171],[54,180],[41,186],[27,183],[19,171],[19,145],[11,121],[10,99],[12,95],[12,86],[11,83],[10,85],[8,83],[4,69],[0,41],[1,33],[7,27],[9,21],[18,9],[19,5],[23,2]],"skin":[[58,145],[59,145],[60,145],[61,149],[61,163],[58,170],[52,177],[41,182],[35,182],[25,177],[25,170],[27,166],[33,166],[31,164],[31,161],[33,159],[37,160],[39,164],[38,168],[39,168],[40,168],[40,163],[36,159],[35,154],[30,163],[25,166],[23,174],[20,172],[19,158],[24,155],[24,149],[40,151],[48,150],[58,145]]},"rig_hero12_arms|781,713,316,430":{"edge":[[164,7],[194,9],[222,20],[249,42],[268,70],[279,109],[279,131],[275,152],[284,170],[294,202],[299,232],[298,262],[303,271],[309,294],[307,324],[296,348],[282,363],[251,382],[227,401],[197,417],[174,423],[158,423],[141,419],[132,414],[115,418],[100,417],[86,408],[66,412],[47,411],[28,400],[13,374],[13,360],[8,352],[7,339],[13,327],[12,313],[15,305],[26,295],[39,292],[48,286],[69,285],[78,287],[88,280],[102,277],[111,278],[119,271],[132,268],[126,257],[126,245],[117,236],[108,217],[105,186],[92,173],[77,140],[75,98],[78,83],[91,54],[110,31],[130,17],[148,10],[164,7]],"skin":[[57,289],[73,292],[63,311],[59,346],[65,376],[80,402],[67,406],[44,404],[30,393],[27,385],[20,377],[18,358],[13,349],[13,337],[19,327],[18,312],[22,304],[31,298],[42,296],[57,289]]},"rig_hero7_N_far_arm|0,0,77,186":{"edge":[[53,0],[58,4],[70,26],[77,34],[77,40],[73,68],[69,82],[66,81],[65,85],[67,97],[66,120],[58,144],[58,170],[49,182],[41,185],[36,185],[25,180],[16,170],[13,159],[15,144],[10,139],[11,126],[5,120],[2,108],[4,100],[13,88],[16,73],[23,62],[37,26],[42,19],[45,11],[53,4],[53,0]],"skin":[[18,145],[30,149],[42,150],[53,147],[53,153],[58,157],[57,171],[55,173],[52,172],[51,165],[48,163],[47,158],[43,157],[43,151],[40,159],[37,162],[37,167],[41,167],[38,166],[38,163],[41,159],[45,159],[45,164],[46,164],[47,164],[50,168],[50,176],[41,181],[36,181],[29,178],[21,171],[18,166],[16,158],[18,145]]},"rig_hero12_arms|166,713,316,430":{"edge":[[136,7],[167,10],[181,15],[199,26],[221,49],[234,74],[240,98],[240,128],[237,143],[226,168],[208,188],[204,218],[198,233],[188,245],[189,259],[184,268],[195,270],[206,278],[226,279],[236,284],[239,288],[248,285],[267,286],[292,296],[301,305],[304,313],[303,327],[309,338],[308,352],[303,360],[302,377],[294,387],[290,397],[272,410],[252,412],[231,407],[223,414],[209,418],[184,414],[161,423],[141,423],[128,420],[92,403],[64,381],[42,369],[25,354],[13,336],[7,313],[7,294],[11,277],[18,264],[17,235],[20,214],[30,179],[42,154],[37,132],[37,112],[45,78],[61,50],[81,29],[102,16],[136,7]],"skin":[[255,289],[264,290],[274,296],[289,300],[298,311],[297,327],[303,337],[303,349],[297,360],[298,368],[294,380],[279,400],[263,406],[249,406],[236,402],[246,387],[256,354],[254,314],[244,294],[245,291],[255,289]]}};
/* The jacket sleeve, ribbed cuff and fist are one painted surface. Each
   authored camera has its own swing plane. Never invert a bent arm by mapping
   it to the nearly collinear projection of two independent 3D bones. */
const hero16ArmRecords = new Map();
function hero16ArmArt(view, side, running) {
  const id=[view,side,running].join('/');
  if(hero16ArmRecords.has(id))return hero16ArmRecords.get(id);
  const near=side==='near',front=view==='S',back=view==='N',profile=view==='E';
  let a,key,flip=1;
  if(running && (front||back)){
    a=window.HERO12_ARMS.views[view][near?'R':'L'];key=a.key;
  }else if(running && near){
    a=window.HERO8_ARMS.views[view];key='rig_hero8_arms';
  }else if(running){
    a=window.HERO10_FAR_ARMS.views[view].run;key='rig_hero10_far_arms';
  }else if(profile){
    a=window.HERO10_FAR_ARMS.views.E.walk;key='rig_hero10_far_arms';
  }else{
    a=window.HERO13_ASSETS.farArms[back||view==='NE'?'NE':'SE'];key=a.key;
    flip=near?-1:1;
    if(back)flip=near?1:-1;
  }
  const unit=a.unit*(near?1:.95);
  const record={...a,key,flip,unit};
  hero16ArmRecords.set(id,record);
  return record;
}

function hero16SleevePose(p,side){
  const r=p.hero7,g=p.gait3d,v=g.view,near=side==='near',run=g.running;
  const art=hero16ArmArt(v,side,run),joint=r.joints,w=r.weight;
  const phase=r.legs.find(l=>l.side===side).phase;
  const stroke=-Math.cos(phase*TAU-.13),late=-Math.cos(phase*TAU-.42);
  const lateral={S:0,SE:.72,E:1,NE:.72,N:0}[v];
  const depth={S:1,SE:.71,E:0,NE:-.71,N:-1}[v];
  const outside=(v==='N'||v==='NE'?1:-1)*(near?1:-1);
  // At mid-swing the forearm points across the torso. At the return extreme
  // the elbow goes back first and the hand settles beside the pocket.
  const sideAngle=run?.16-.81*stroke:-.12-.43*stroke;
  const frontAngle=outside*(run?.16:.095)*late;
  const atSpeed=r.bodyAngle*.55+sideAngle*lateral+frontAngle*Math.abs(depth);
  const sourceAngle=Math.atan2((art.elbow[1]-art.pivot[1]),(art.elbow[0]-art.pivot[0])*art.flip);
  const rest=r.M.joints;
  const a=rest[side+'_shoulder'],e=rest[side+'_elbow'],h=rest[side+'_wrist'];
  const initialAngle=Math.atan2(e[1]-a[1],e[0]-a[0])-sourceAngle;
  const shortest=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
  const angle=atSpeed+shortest(initialAngle-atSpeed)*(1-w);
  const sy=mix(1,1-(run?.29:.20)*Math.abs(depth)*(1+late)*.5,w);
  const sx=1-(near?0:.04)*w;
  const restFore=Math.atan2(h[1]-e[1],h[0]-e[0]);
  const sourceFore=Math.atan2(art.end[1]-art.elbow[1],(art.end[0]-art.elbow[0])*art.flip);
  // Unfold the illustrated elbow only during the short start/settle. In the
  // loop the cuff and hand share the original pixels and a single transform.
  const restBend=clamp(shortest(restFore-sourceFore-initialAngle),-1.45,1.45);
  const unfold=restBend*(1-w);
  const q=joint[side+'_shoulder'];
  // The standing profile hides this entire arm. Start its physical attachment
  // inside the coat and let its forward stroke take the fist past the edge.
  if(v==='E'&&!near)q.x-=14*(1-sm(w/.23));
  const arm={art,q,angle,sx,sy,unfold};
  if(w<1){
    const origin=r.xy(a),restPose={art,q:origin,angle:initialAngle,sx:1,sy:1,unfold:restBend};
    const target=r.xy(e),hand=r.xy(h);
    const elbow=hero16ArmPoint(restPose,...art.elbow,0),wrist=hero16ArmPoint(restPose,...art.end,1);
    const dx=target.x-elbow.x,dy=target.y-elbow.y;
    arm.restOffset={x:dx,y:dy,fx:hand.x-wrist.x-dx,fy:hand.y-wrist.y-dy,weight:1-w};
  }
  joint[side+'_elbow']=hero16ArmPoint(arm,art.elbow[0],art.elbow[1],0);
  joint[side+'_wrist']=hero16ArmPoint(arm,art.end[0],art.end[1],1);
  return arm;
}

function hero16ArmPoint(arm,x,y,amount) {
  const {art,q,angle,sx,sy,unfold}=arm;
  const ex=(art.elbow[0]-art.pivot[0])*art.flip,ey=art.elbow[1]-art.pivot[1];
  const dx=(x-art.elbow[0])*art.flip,dy=y-art.elbow[1];
  const t=unfold*amount,c=Math.cos(t),s=Math.sin(t);
  const ax=(ex+c*dx-s*dy)*art.unit*sx,ay=(ey+s*dx+c*dy)*art.unit*sy;
  const point={x:q.x+ax*Math.cos(angle)-ay*Math.sin(angle),y:q.y+ax*Math.sin(angle)+ay*Math.cos(angle)};
  const o=arm.restOffset;
  if(o){
    const ux=art.elbow[0]-art.pivot[0],uy=art.elbow[1]-art.pivot[1];
    const fx=art.end[0]-art.elbow[0],fy=art.end[1]-art.elbow[1];
    const upper=clamp(((x-art.pivot[0])*ux+(y-art.pivot[1])*uy)/(ux*ux+uy*uy));
    const fore=clamp(((x-art.elbow[0])*fx+(y-art.elbow[1])*fy)/(fx*fx+fy*fy));
    const u=mix(upper,1,amount);
    point.x+=(o.x*u+o.fx*fore*amount)*o.weight;
    point.y+=(o.y*u+o.fy*fore*amount)*o.weight;
  }
  return point;
}
function hero16BindSleeves(p){
  const r=p.hero7;if(!r.weight)return;
  r.sleeves={near:hero16SleevePose(p,'near'),far:hero16SleevePose(p,'far')};
}
const hero16SleeveBuffers=new WeakMap();
function hero16SurfacePoint(arm,x,y){
  const art=arm.art,[px,py]=art.pivot,[ex,ey]=art.elbow,[hx,hy]=art.end;
  const l1=Math.hypot(ex-px,ey-py),l2=Math.hypot(hx-ex,hy-ey);
  const vx=(ex-px)/l1+(hx-ex)/l2,vy=(ey-py)/l1+(hy-ey)/l2;
  const band=Math.min(l1,l2)*.96*(Math.hypot(vx,vy)||1);
  const xx=x+art.crop[0],yy=y+art.crop[1];
  return hero16ArmPoint(arm,xx,yy,sm(.5+((xx-ex)*vx+(yy-ey)*vy)/band));
}

// Each source has a different painted cuff and fist. Register the two outside
// edges of every scanline and the start of the skin before transferring ink.
function hero16SleeveRows(registration,map,height,elbow){
  const points=registration.edge.map(([x,y])=>map(x,y));
  const min=Math.max(0,Math.min(...points.map(p=>p.y))),max=Math.min(height,Math.max(...points.map(p=>p.y)));
  const left=new Float32Array(height).fill(Infinity),right=new Float32Array(height).fill(-Infinity);
  for(let i=0;i<points.length;i++){
    let a=points[i],b=points[(i+1)%points.length];if(a.y>b.y)[a,b]=[b,a];
    const from=Math.max(0,Math.ceil(a.y-.5)),to=Math.min(height,Math.ceil(b.y-.5));
    for(let y=from;y<to;y++){
      const x=mix(a.x,b.x,(y+.5-a.y)/(b.y-a.y));
      left[y]=Math.min(left[y],x);right[y]=Math.max(right[y],x);
    }
  }
  const hand=Math.min(...registration.skin.map(([x,y])=>map(x,y).y));
  const cuff=clamp(hand,min+(max-min)*.48,max-.8),bend=clamp(elbow,min+.5,cuff-.4);
  const marks=[min,bend,cuff,max];
  return {left,right,marks,first:Math.max(0,Math.ceil(min-.5)),last:Math.min(height-1,Math.ceil(max-.5)-1)};
}
function hero16MorphSleeve(plates,poses,ink,size){
  const out=plates[2].getContext('2d');out.setTransform(1,0,0,1,0,0);out.clearRect(0,0,size,size);
  const [a,b]=poses,marks=a.marks.map((v,i)=>mix(v,b.marks[i],ink));
  const bands=[[],[]];
  for(let row=Math.max(0,Math.floor(marks[0]));row<Math.min(size,Math.ceil(marks[3]));row++){
    const y=clamp(row+.5,marks[0]+.001,marks[3]-.001);
    const k=y<marks[1]?0:y<marks[2]?1:2,f=clamp((y-marks[k])/Math.max(.001,marks[k+1]-marks[k]));
    const slices=poses.map(p=>{
      const cy=mix(p.marks[k],p.marks[k+1],f),index=clamp(Math.floor(cy),p.first,p.last);
      return {cy,left:p.left[index]-.85,right:p.right[index]+.85};
    });
    if(slices.some(s=>!Number.isFinite(s.left)||s.right<=s.left))continue;
    const left=mix(slices[0].left,slices[1].left,ink),right=mix(slices[0].right,slices[1].right,ink);
    for(const [i,s] of slices.entries())bands[i].push([s.left,s.cy-.5,s.right-s.left,1,left,row,right-left,1]);
  }
  out.save();
  for(let i=0;i<2;i++){
    out.globalAlpha=i?ink:1-ink;out.globalCompositeOperation=i?'lighter':'source-over';
    for(const band of bands[i])out.drawImage(plates[i],...band);
  }
  out.restore();
}
function hero16DrawSleeve(c,A,p,side,part){
  const arm=p.hero7.sleeves?.[side];
  if(!arm||!A[arm.art.key])return false;
  const ink=sm(p.hero7.weight/.23);
  if(ink===1){hero16PaintSleeve(c,A,p,arm,part);return true;}
  const r=p.hero7,rest=r.M.parts[side+'_arm'],im=A['rig_hero7_'+p.gait3d.view+'_'+side+'_arm'];
  if(!rest?.visible||!im){hero16PaintSleeve(c,A,p,arm,part);return true;}
  // During this initial reach both frontal cuffs remain below the straps.
  if(part==='distal')return true;
  const m=c.getTransform(),scale=clamp(Math.hypot(m.a,m.b),1.5,3),size=Math.ceil(128*scale);
  const left=arm.q.x-64,top=arm.q.y-52;
  let cache=hero16SleeveBuffers.get(c);
  if(!cache){cache={};hero16SleeveBuffers.set(c,cache);}
  let entry=cache[side];
  if(!entry||entry.plates[0].width!==size){
    const canvas=()=>{if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(size,size);
      const doc=c.canvas?.ownerDocument;if(doc){const x=doc.createElement('canvas');x.width=x.height=size;return x;}
      return new c.canvas.constructor(size,size);};
    entry={plates:[canvas(),canvas(),canvas()]};cache[side]=entry;
  }
  const {plates}=entry;
  if(entry.pose!==arm){
    const [base,paint]=plates.slice(0,2).map(layer=>{
      const target=layer.getContext('2d');target.setTransform(1,0,0,1,0,0);target.clearRect(0,0,size,size);
      target.setTransform(scale,0,0,scale,-left*scale,-top*scale);return target;
    });
    hero16PaintSleeve(paint,A,p,arm,'all');
    const joint=r.joints[side+'_wrist'],origin=r.M.joints[side+'_shoulder'],hand=r.M.joints[side+'_wrist'];
    const turn=Math.atan2(joint.y-arm.q.y,joint.x-arm.q.x)-Math.atan2(hand[1]-origin[1],hand[0]-origin[0]);
    // The standing three-quarter far sleeve was cut at the coat edge.
    // Seat that tapered shoulder beneath the strap while retaining the cuff.
    const tuck=p.gait3d.view==='SE'&&side==='far'?.19:0,wristY=(hand[1]-origin[1])*r.k;
    const b=rest.spriteBox;base.save();base.translate(arm.q.x,arm.q.y);base.rotate(turn);base.transform(1,0,tuck,1,-wristY*tuck,0);
    base.drawImage(im,(b[0]-origin[0])*r.k,(b[1]-origin[1])*r.k,b[2]*r.k,b[3]*r.k);base.restore();
    const oldKey='rig_hero7_'+p.gait3d.view+'_'+side+'_arm|0,0,'+b.slice(2).join(',');
    const newKey=arm.art.key+'|'+arm.art.crop.join(',');
    const pixel=q=>({x:(q.x-left)*scale,y:(q.y-top)*scale});
    const oldPoint=(x,y)=>{
      const ay=(y+b[1]-origin[1])*r.k,ax=(x+b[0]-origin[0])*r.k+(ay-wristY)*tuck;
      return pixel({x:arm.q.x+ax*Math.cos(turn)-ay*Math.sin(turn),y:arm.q.y+ax*Math.sin(turn)+ay*Math.cos(turn)});
    };
    const newPoint=(x,y)=>pixel(hero16SurfacePoint(arm,x,y));
    const oldElbow=r.M.joints[side+'_elbow'];
    const oldRows=hero16SleeveRows(hero16SleeveContours[oldKey],oldPoint,size,oldPoint(oldElbow[0]-b[0],oldElbow[1]-b[1]).y);
    const newRows=hero16SleeveRows(hero16SleeveContours[newKey],newPoint,size,pixel(r.joints[side+'_elbow']).y);
    hero16MorphSleeve(plates,[oldRows,newRows],ink,size);
    entry.pose=arm;
  }
  c.drawImage(plates[2],left,top,size/scale,size/scale);
  return true;
}
function hero16PaintSleeve(c,A,p,arm,part){
  const {art,q,angle,sx,sy}=arm,im=A[art.key],b=art.crop;
  const [px,py]=art.pivot,[ex,ey]=art.elbow,[hx,hy]=art.end;
  function cuffMask(project){
    const fx=hx-ex,fy=hy-ey,limit=(fx*fx+fy*fy)*.36;
    const distance=([x,y])=>(x-ex)*fx+(y-ey)*fy-limit;
    const source=[[b[0],b[1]],[b[0]+b[2],b[1]],[b[0]+b[2],b[1]+b[3]],[b[0],b[1]+b[3]]],clipped=[];
    for(let i=0;i<4;i++){
      const a=source[i],z=source[(i+1)%4],u=distance(a),v=distance(z);
      if(u>=0)clipped.push(a);
      if((u>=0)!==(v>=0))clipped.push([mix(a[0],z[0],u/(u-v)),mix(a[1],z[1],u/(u-v))]);
    }
    c.beginPath();clipped.map(([x,y])=>project(x,y)).forEach((point,i)=>i?c.lineTo(point.x,point.y):c.moveTo(point.x,point.y));c.closePath();c.clip();
  }
  if(!arm.restOffset){
    c.save();c.translate(q.x,q.y);c.rotate(angle);c.scale(art.flip*sx*art.unit,sy*art.unit);
    if(part==='distal')cuffMask((x,y)=>({x:x-px,y:y-py}));
    const raster=hero11Raster(c,im,b,(p.scale*(p.hero7?.pixelDensity||1))*art.unit);
    c.drawImage(raster.image,...raster.crop,b[0]-px,b[1]-py,b[2],b[3]);c.restore();
  }else{
    const pos=(x,y)=>hero16SurfacePoint(arm,x,y);
    c.save();
    if(part==='distal')cuffMask((x,y)=>pos(x-b[0],y-b[1]));
    hero14PaintMesh(c,im,b,pos,art.unit,p,[],[8,14]);c.restore();
  }
}



const HERO16_TASK_PLATES={"S_wave":{"origin":[-64.88677,-191.20111],"scale":0.51675978,"size":[241,384],"patch":[0,11,189,303],"frames":35,"cols":7,"a":{"near_shoulder":[-24.593,-86.398],"near_elbow":[-35.549,-86.534],"near_wrist":[-33.881,-104.385],"far_shoulder":[22.714,-93.366],"far_elbow":[29.752,-72.072],"far_wrist":[30.926,-57.192],"near_hip":[-12.92,-47.255],"near_knee":[-14.901,-30.927],"near_ankle":[-15.762,-18.674],"near_toe":[-18.967,-2.334],"far_hip":[13.41,-47.269],"far_knee":[14.004,-30.93],"far_ankle":[14.298,-18.675],"far_toe":[19.842,-2.334],"near_ground":[-18.675,0.0],"far_ground":[18.091,-0.292],"neck":[1.25,-100.99],"pelvis":[0.254,-47.264],"bag":[1.115,-52.221]},"b":{"near_shoulder":[-27.667,-85.166],"near_elbow":[-42.549,-83.997],"near_wrist":[-53.518,-98.184],"far_shoulder":[22.807,-93.385],"far_elbow":[29.775,-72.076],"far_wrist":[30.935,-57.193],"near_hip":[-12.758,-47.287],"near_knee":[-14.863,-30.934],"near_ankle":[-15.752,-18.676],"near_toe":[-18.966,-2.335],"far_hip":[13.436,-47.274],"far_knee":[14.009,-30.931],"far_ankle":[14.299,-18.675],"far_toe":[19.842,-2.334],"near_ground":[-18.675,-0.0],"far_ground":[18.092,-0.292],"neck":[1.085,-100.934],"pelvis":[0.33,-47.279],"bag":[1.22,-52.242]},"entry":{"frames":19,"cols":5,"size":[135,223],"scale":0.8547008547008548,"origin":[-58.97435897435898,-187.17948717948718],"split":7,"home":0.35294117647058826,"idle":{"near_shoulder":[-22.177,-93.375],"near_elbow":[-29.18,-72.074],"near_wrist":[-30.347,-56.901],"far_shoulder":[22.76,-93.375],"far_elbow":[29.763,-72.074],"far_wrist":[30.931,-57.192],"near_hip":[-12.839,-47.271],"near_knee":[-14.882,-30.931],"near_ankle":[-15.757,-18.675],"near_toe":[-18.967,-2.334],"far_hip":[13.423,-47.271],"far_knee":[14.006,-30.931],"far_ankle":[14.298,-18.675],"far_toe":[19.842,-2.334],"near_ground":[-18.675,0.0],"far_ground":[18.091,-0.292],"neck":[1.167,-100.962],"pelvis":[0.292,-47.271],"bag":[1.167,-52.232]},"prep":{"near_shoulder":[-23.029,-80.615],"near_elbow":[-29.23,-66.662],"near_wrist":[-12.177,-73.38],"far_shoulder":[22.76,-93.375],"far_elbow":[29.763,-72.074],"far_wrist":[30.931,-57.192],"near_hip":[-12.839,-47.271],"near_knee":[-14.882,-30.931],"near_ankle":[-15.757,-18.675],"near_toe":[-18.967,-2.334],"far_hip":[13.423,-47.271],"far_knee":[14.006,-30.931],"far_ankle":[14.298,-18.675],"far_toe":[19.842,-2.334],"near_ground":[-18.675,0.0],"far_ground":[18.091,-0.292],"neck":[1.167,-100.962],"pelvis":[0.292,-47.271],"bag":[1.167,-52.232]},"hold":{"near_shoulder":[-25.678,-85.963],"near_elbow":[-38.02,-85.639],"near_wrist":[-40.812,-102.196],"far_shoulder":[22.747,-93.373],"far_elbow":[29.76,-72.073],"far_wrist":[30.929,-57.192],"near_hip":[-12.863,-47.266],"near_knee":[-14.888,-30.929],"near_ankle":[-15.758,-18.675],"near_toe":[-18.967,-2.334],"far_hip":[13.419,-47.271],"far_knee":[14.006,-30.93],"far_ankle":[14.298,-18.675],"far_toe":[19.842,-2.334],"near_ground":[-18.675,0.0],"far_ground":[18.091,-0.292],"neck":[1.192,-100.97],"pelvis":[0.281,-47.269],"bag":[1.152,-52.228]},"names":["near_shoulder","near_elbow","near_wrist","far_shoulder","far_elbow","far_wrist","near_hip","near_knee","near_ankle","near_toe","far_hip","far_knee","far_ankle","far_toe","near_ground","far_ground","neck","pelvis","bag"],"track":[[-22.18,-93.38,-29.18,-72.07,-30.35,-56.9,22.76,-93.38,29.76,-72.07,30.93,-57.19,-12.84,-47.27,-14.88,-30.93,-15.76,-18.68,-18.97,-2.33,13.42,-47.27,14.01,-30.93,14.3,-18.68,19.84,-2.33,-18.68,0.0,18.09,-0.29,1.17,-100.96,0.29,-47.27,1.17,-52.23],[-22.22,-91.45,-29.06,-70.94,-28.21,-58.97,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-22.22,-89.74,-29.06,-70.09,-25.64,-60.68,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.86,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-22.22,-88.03,-29.91,-69.23,-23.93,-62.39,23.08,-93.16,29.91,-71.79,30.77,-57.26,-11.97,-47.86,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-22.22,-86.32,-29.06,-70.09,-18.8,-68.38,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-22.22,-84.62,-29.06,-68.38,-17.09,-70.09,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-23.08,-82.91,-29.06,-67.52,-14.53,-71.79,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-23.03,-80.61,-29.23,-66.66,-12.18,-73.38,22.76,-93.38,29.76,-72.07,30.93,-57.19,-12.84,-47.27,-14.88,-30.93,-15.76,-18.68,-18.97,-2.33,13.42,-47.27,14.01,-30.93,14.3,-18.68,19.84,-2.33,-18.68,0.0,18.09,-0.29,1.17,-100.96,0.29,-47.27,1.17,-52.23],[-23.08,-81.2,-29.91,-68.38,-14.53,-75.21,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-23.08,-82.05,-30.77,-70.09,-17.09,-78.63,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.86,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-23.93,-82.91,-30.77,-70.94,-18.8,-79.49,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.86,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-25.64,-83.76,-31.62,-72.65,-19.66,-81.2,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.86,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-26.5,-85.47,-32.48,-74.36,-21.37,-82.91,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.86,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-23.08,-82.05,-33.33,-76.92,-29.06,-90.6,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-23.93,-82.91,-34.19,-78.63,-30.77,-92.31,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-23.93,-83.76,-35.04,-80.34,-33.33,-94.87,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-24.79,-84.62,-35.9,-82.05,-35.04,-96.58,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-25.64,-85.47,-37.61,-83.76,-38.46,-100.0,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-25.68,-85.96,-38.02,-85.64,-40.81,-102.2,22.75,-93.37,29.76,-72.07,30.93,-57.19,-12.86,-47.27,-14.89,-30.93,-15.76,-18.67,-18.97,-2.33,13.42,-47.27,14.01,-30.93,14.3,-18.67,19.84,-2.33,-18.67,0.0,18.09,-0.29,1.19,-100.97,0.28,-47.27,1.15,-52.23]]}},"S_reach":{"origin":[-60.49431,-191.20111],"scale":0.51675978,"size":[233,384],"patch":[2,134,149,207],"frames":35,"cols":7,"a":{"near_shoulder":[-25.355,-80.615],"near_elbow":[-21.221,-66.662],"near_wrist":[-31.556,-68.729],"far_shoulder":[22.76,-93.375],"far_elbow":[29.763,-72.074],"far_wrist":[30.931,-57.192],"near_hip":[-12.839,-47.271],"near_knee":[-14.882,-30.931],"near_ankle":[-15.757,-18.675],"near_toe":[-18.967,-2.334],"far_hip":[13.423,-47.271],"far_knee":[14.006,-30.931],"far_ankle":[14.298,-18.675],"far_toe":[19.842,-2.334],"near_ground":[-18.675,0.0],"far_ground":[18.091,-0.292],"neck":[1.167,-100.962],"pelvis":[0.292,-47.271],"bag":[1.167,-52.232]},"b":{"near_shoulder":[-21.417,-85.626],"near_elbow":[-16.853,-72.221],"near_wrist":[-25.871,-75.964],"far_shoulder":[22.762,-93.377],"far_elbow":[29.764,-72.075],"far_wrist":[30.931,-57.193],"near_hip":[-11.835,-48.549],"near_knee":[-14.701,-31.161],"near_ankle":[-15.733,-18.705],"near_toe":[-18.966,-2.335],"far_hip":[13.441,-47.295],"far_knee":[14.009,-30.934],"far_ankle":[14.298,-18.675],"far_toe":[19.842,-2.334],"near_ground":[-18.675,-0.0],"far_ground":[18.091,-0.292],"neck":[1.225,-101.036],"pelvis":[0.497,-47.533],"bag":[1.426,-52.562]},"entry":{"frames":19,"cols":5,"size":[132,223],"scale":0.8547008547008548,"origin":[-56.410256410256416,-187.17948717948718],"split":7,"home":0.9117647058823529,"idle":{"near_shoulder":[-22.177,-93.375],"near_elbow":[-29.18,-72.074],"near_wrist":[-30.347,-56.901],"far_shoulder":[22.76,-93.375],"far_elbow":[29.763,-72.074],"far_wrist":[30.931,-57.192],"near_hip":[-12.839,-47.271],"near_knee":[-14.882,-30.931],"near_ankle":[-15.757,-18.675],"near_toe":[-18.967,-2.334],"far_hip":[13.423,-47.271],"far_knee":[14.006,-30.931],"far_ankle":[14.298,-18.675],"far_toe":[19.842,-2.334],"near_ground":[-18.675,0.0],"far_ground":[18.091,-0.292],"neck":[1.167,-100.962],"pelvis":[0.292,-47.271],"bag":[1.167,-52.232]},"prep":{"near_shoulder":[-23.029,-80.615],"near_elbow":[-29.23,-66.662],"near_wrist":[-12.177,-73.38],"far_shoulder":[22.76,-93.375],"far_elbow":[29.763,-72.074],"far_wrist":[30.931,-57.192],"near_hip":[-12.839,-47.271],"near_knee":[-14.882,-30.931],"near_ankle":[-15.757,-18.675],"near_toe":[-18.967,-2.334],"far_hip":[13.423,-47.271],"far_knee":[14.006,-30.931],"far_ankle":[14.298,-18.675],"far_toe":[19.842,-2.334],"near_ground":[-18.675,0.0],"far_ground":[18.091,-0.292],"neck":[1.167,-100.962],"pelvis":[0.292,-47.271],"bag":[1.167,-52.232]},"hold":{"near_shoulder":[-21.764,-85.184],"near_elbow":[-17.238,-71.73],"near_wrist":[-26.373,-75.326],"far_shoulder":[22.762,-93.377],"far_elbow":[29.764,-72.075],"far_wrist":[30.931,-57.193],"near_hip":[-11.924,-48.436],"near_knee":[-14.717,-31.141],"near_ankle":[-15.735,-18.702],"near_toe":[-18.966,-2.335],"far_hip":[13.439,-47.293],"far_knee":[14.009,-30.934],"far_ankle":[14.298,-18.675],"far_toe":[19.842,-2.334],"near_ground":[-18.675,0.0],"far_ground":[18.091,-0.292],"neck":[1.22,-101.029],"pelvis":[0.479,-47.51],"bag":[1.403,-52.533]},"names":["near_shoulder","near_elbow","near_wrist","far_shoulder","far_elbow","far_wrist","near_hip","near_knee","near_ankle","near_toe","far_hip","far_knee","far_ankle","far_toe","near_ground","far_ground","neck","pelvis","bag"],"track":[[-22.18,-93.38,-29.18,-72.07,-30.35,-56.9,22.76,-93.38,29.76,-72.07,30.93,-57.19,-12.84,-47.27,-14.88,-30.93,-15.76,-18.68,-18.97,-2.33,13.42,-47.27,14.01,-30.93,14.3,-18.68,19.84,-2.33,-18.68,0.0,18.09,-0.29,1.17,-100.96,0.29,-47.27,1.17,-52.23],[-22.22,-91.45,-29.06,-70.94,-28.21,-58.97,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-22.22,-89.74,-29.06,-70.09,-25.64,-60.68,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.86,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-22.22,-88.03,-29.91,-69.23,-23.93,-62.39,23.08,-93.16,29.91,-71.79,30.77,-57.26,-11.97,-47.86,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-22.22,-86.32,-29.06,-70.09,-18.8,-68.38,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-22.22,-84.62,-29.06,-68.38,-17.09,-70.09,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-23.08,-82.91,-29.06,-67.52,-14.53,-71.79,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-23.03,-80.61,-29.23,-66.66,-12.18,-73.38,22.76,-93.38,29.76,-72.07,30.93,-57.19,-12.84,-47.27,-14.88,-30.93,-15.76,-18.68,-18.97,-2.33,13.42,-47.27,14.01,-30.93,14.3,-18.68,19.84,-2.33,-18.68,0.0,18.09,-0.29,1.17,-100.96,0.29,-47.27,1.17,-52.23],[-23.08,-81.2,-28.21,-66.67,-13.68,-73.5,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-22.22,-81.2,-26.5,-67.52,-14.53,-73.5,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.86,0.85,-52.14],[-22.22,-82.05,-25.64,-68.38,-15.38,-74.36,23.08,-93.16,29.91,-71.79,30.77,-57.26,-11.97,-47.86,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.86,0.85,-52.14],[-22.22,-82.05,-24.79,-68.38,-17.09,-74.36,23.08,-93.16,29.91,-71.79,30.77,-57.26,-11.97,-47.86,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.86,0.85,-52.99],[-22.22,-82.91,-23.93,-68.38,-17.95,-74.36,23.08,-93.16,29.91,-71.79,30.77,-57.26,-11.97,-47.86,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.86,0.85,-52.99],[-22.22,-83.76,-17.95,-70.09,-23.08,-74.36,23.08,-93.16,29.91,-71.79,30.77,-57.26,-13.68,-47.86,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.85,-47.01,0.85,-52.14],[-22.22,-83.76,-18.8,-70.09,-23.08,-74.36,23.08,-93.16,29.91,-71.79,30.77,-57.26,-13.68,-47.86,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.85,-47.01,0.85,-52.14],[-22.22,-84.62,-18.8,-70.09,-23.08,-74.36,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.86,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.85,-47.01,0.85,-52.14],[-22.22,-84.62,-17.95,-70.94,-23.93,-75.21,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.86,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.85,-47.01,0.85,-52.14],[-21.37,-84.62,-17.95,-70.94,-25.64,-75.21,23.08,-93.16,29.91,-71.79,30.77,-57.26,-11.97,-48.72,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.85,-47.01,0.85,-52.14],[-21.76,-85.18,-17.24,-71.73,-26.37,-75.33,22.76,-93.38,29.76,-72.07,30.93,-57.19,-11.92,-48.44,-14.72,-31.14,-15.74,-18.7,-18.97,-2.33,13.44,-47.29,14.01,-30.93,14.3,-18.67,19.84,-2.33,-18.67,0.0,18.09,-0.29,1.22,-101.03,0.48,-47.51,1.4,-52.53]]}},"S_read":{"origin":[-60.23593,-191.20111],"scale":0.51675978,"size":[234,384],"patch":[0,1,234,310],"frames":35,"cols":7,"a":{"near_shoulder":[-22.177,-94.244],"near_elbow":[-35.431,-69.597],"near_wrist":[-28.197,-73.731],"far_shoulder":[22.76,-94.244],"far_elbow":[36.915,-69.597],"far_wrist":[30.197,-73.731],"near_hip":[-12.839,-48.139],"near_knee":[-14.882,-30.931],"near_ankle":[-15.757,-18.675],"near_toe":[-18.967,-2.334],"far_hip":[13.423,-48.139],"far_knee":[14.006,-30.931],"far_ankle":[14.298,-18.675],"far_toe":[19.842,-2.334],"near_ground":[-18.675,0.0],"far_ground":[18.091,-0.292],"neck":[1.167,-101.222],"pelvis":[0.292,-48.139],"bag":[1.167,-53.1]},"b":{"near_shoulder":[-22.177,-89.035],"near_elbow":[-35.431,-64.388],"near_wrist":[-28.197,-68.522],"far_shoulder":[22.76,-89.035],"far_elbow":[36.915,-64.388],"far_wrist":[30.197,-68.522],"near_hip":[-12.839,-42.931],"near_knee":[-14.882,-30.931],"near_ankle":[-15.757,-18.675],"near_toe":[-18.967,-2.334],"far_hip":[13.423,-42.931],"far_knee":[14.006,-30.931],"far_ankle":[14.298,-18.675],"far_toe":[19.842,-2.334],"near_ground":[-18.675,0.0],"far_ground":[18.091,-0.292],"neck":[1.167,-99.662],"pelvis":[0.292,-42.931],"bag":[1.167,-47.891]},"entry":{"frames":19,"cols":5,"size":[133,223],"scale":0.8547008547008548,"origin":[-56.410256410256416,-187.17948717948718],"split":7,"home":0.7352941176470589,"idle":{"near_shoulder":[-22.177,-93.375],"near_elbow":[-29.18,-72.074],"near_wrist":[-30.347,-56.901],"far_shoulder":[22.76,-93.375],"far_elbow":[29.763,-72.074],"far_wrist":[30.931,-57.192],"near_hip":[-12.839,-47.271],"near_knee":[-14.882,-30.931],"near_ankle":[-15.757,-18.675],"near_toe":[-18.967,-2.334],"far_hip":[13.423,-47.271],"far_knee":[14.006,-30.931],"far_ankle":[14.298,-18.675],"far_toe":[19.842,-2.334],"near_ground":[-18.675,0.0],"far_ground":[18.091,-0.292],"neck":[1.167,-100.962],"pelvis":[0.292,-47.271],"bag":[1.167,-52.232]},"prep":{"near_shoulder":[-23.029,-80.615],"near_elbow":[-29.23,-66.662],"near_wrist":[-12.177,-73.38],"far_shoulder":[22.76,-93.375],"far_elbow":[29.763,-72.074],"far_wrist":[30.931,-57.192],"near_hip":[-12.839,-47.271],"near_knee":[-14.882,-30.931],"near_ankle":[-15.757,-18.675],"near_toe":[-18.967,-2.334],"far_hip":[13.423,-47.271],"far_knee":[14.006,-30.931],"far_ankle":[14.298,-18.675],"far_toe":[19.842,-2.334],"near_ground":[-18.675,0.0],"far_ground":[18.091,-0.292],"neck":[1.167,-100.962],"pelvis":[0.292,-47.271],"bag":[1.167,-52.232]},"hold":{"near_shoulder":[-22.177,-90.414],"near_elbow":[-35.431,-65.767],"near_wrist":[-28.197,-69.901],"far_shoulder":[22.76,-90.414],"far_elbow":[36.915,-65.767],"far_wrist":[30.197,-69.901],"near_hip":[-12.839,-44.31],"near_knee":[-14.882,-30.931],"near_ankle":[-15.757,-18.675],"near_toe":[-18.967,-2.334],"far_hip":[13.423,-44.31],"far_knee":[14.006,-30.931],"far_ankle":[14.298,-18.675],"far_toe":[19.842,-2.334],"near_ground":[-18.675,0.0],"far_ground":[18.091,-0.292],"neck":[1.167,-100.075],"pelvis":[0.292,-44.31],"bag":[1.167,-49.27]},"names":["near_shoulder","near_elbow","near_wrist","far_shoulder","far_elbow","far_wrist","near_hip","near_knee","near_ankle","near_toe","far_hip","far_knee","far_ankle","far_toe","near_ground","far_ground","neck","pelvis","bag"],"track":[[-22.18,-93.38,-29.18,-72.07,-30.35,-56.9,22.76,-93.38,29.76,-72.07,30.93,-57.19,-12.84,-47.27,-14.88,-30.93,-15.76,-18.68,-18.97,-2.33,13.42,-47.27,14.01,-30.93,14.3,-18.68,19.84,-2.33,-18.68,0.0,18.09,-0.29,1.17,-100.96,0.29,-47.27,1.17,-52.23],[-22.22,-91.45,-29.06,-70.94,-28.21,-58.97,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-22.22,-89.74,-29.06,-70.09,-25.64,-60.68,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.86,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-22.22,-88.03,-29.91,-69.23,-23.93,-62.39,23.08,-93.16,29.91,-71.79,30.77,-57.26,-11.97,-47.86,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-22.22,-86.32,-29.06,-70.09,-18.8,-68.38,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-22.22,-84.62,-29.06,-68.38,-17.09,-70.09,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-23.08,-82.91,-29.06,-67.52,-14.53,-71.79,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-23.03,-80.61,-29.23,-66.66,-12.18,-73.38,22.76,-93.38,29.76,-72.07,30.93,-57.19,-12.84,-47.27,-14.88,-30.93,-15.76,-18.68,-18.97,-2.33,13.42,-47.27,14.01,-30.93,14.3,-18.68,19.84,-2.33,-18.68,0.0,18.09,-0.29,1.17,-100.96,0.29,-47.27,1.17,-52.23],[-23.03,-80.61,-29.23,-66.66,-12.18,-73.38,22.76,-93.38,29.76,-72.07,30.93,-57.19,-12.84,-47.27,-14.88,-30.93,-15.76,-18.68,-18.97,-2.33,13.42,-47.27,14.01,-30.93,14.3,-18.68,19.84,-2.33,-18.68,0.0,18.09,-0.29,1.17,-100.96,0.29,-47.27,1.17,-52.23],[-23.03,-80.61,-29.23,-66.66,-12.18,-73.38,22.76,-93.38,29.76,-72.07,30.93,-57.19,-12.84,-47.27,-14.88,-30.93,-15.76,-18.68,-18.97,-2.33,13.42,-47.27,14.01,-30.93,14.3,-18.68,19.84,-2.33,-18.68,0.0,18.09,-0.29,1.17,-100.96,0.29,-47.27,1.17,-52.23],[-23.03,-80.61,-29.23,-66.66,-12.18,-73.38,22.76,-93.38,29.76,-72.07,30.93,-57.19,-12.84,-47.27,-14.88,-30.93,-15.76,-18.68,-18.97,-2.33,13.42,-47.27,14.01,-30.93,14.3,-18.68,19.84,-2.33,-18.68,0.0,18.09,-0.29,1.17,-100.96,0.29,-47.27,1.17,-52.23],[-23.03,-80.61,-29.23,-66.66,-12.18,-73.38,22.76,-93.38,29.76,-72.07,30.93,-57.19,-12.84,-47.27,-14.88,-30.93,-15.76,-18.68,-18.97,-2.33,13.42,-47.27,14.01,-30.93,14.3,-18.68,19.84,-2.33,-18.68,0.0,18.09,-0.29,1.17,-100.96,0.29,-47.27,1.17,-52.23],[-23.03,-80.61,-29.23,-66.66,-12.18,-73.38,22.76,-93.38,29.76,-72.07,30.93,-57.19,-12.84,-47.27,-14.88,-30.93,-15.76,-18.68,-18.97,-2.33,13.42,-47.27,14.01,-30.93,14.3,-18.68,19.84,-2.33,-18.68,0.0,18.09,-0.29,1.17,-100.96,0.29,-47.27,1.17,-52.23],[-22.18,-88.02,-35.43,-63.15,-28.2,-67.28,22.76,-88.02,36.92,-63.15,30.2,-67.28,-12.84,-41.92,-14.88,-30.16,-15.76,-18.67,-18.97,-2.33,13.42,-41.92,14.01,-30.16,14.3,-18.67,19.84,-2.33,-18.67,0.0,18.09,-0.29,1.17,-98.9,0.29,-41.92,1.17,-46.65],[-22.18,-88.5,-35.43,-63.67,-28.2,-67.81,22.76,-88.5,36.92,-63.67,30.2,-67.81,-12.84,-42.4,-14.88,-30.32,-15.76,-18.67,-18.97,-2.33,13.42,-42.4,14.01,-30.32,14.3,-18.67,19.84,-2.33,-18.67,0.0,18.09,-0.29,1.17,-99.13,0.29,-42.4,1.17,-47.18],[-22.18,-88.98,-35.43,-64.2,-28.2,-68.33,22.76,-88.98,36.92,-64.2,30.2,-68.33,-12.84,-42.87,-14.88,-30.47,-15.76,-18.67,-18.97,-2.33,13.42,-42.87,14.01,-30.47,14.3,-18.67,19.84,-2.33,-18.67,0.0,18.09,-0.29,1.17,-99.37,0.29,-42.87,1.17,-47.7],[-22.18,-89.46,-35.43,-64.72,-28.2,-68.85,22.76,-89.46,36.92,-64.72,30.2,-68.85,-12.84,-43.35,-14.88,-30.62,-15.76,-18.67,-18.97,-2.33,13.42,-43.35,14.01,-30.62,14.3,-18.67,19.84,-2.33,-18.67,0.0,18.09,-0.29,1.17,-99.6,0.29,-43.35,1.17,-48.22],[-22.18,-89.94,-35.43,-65.24,-28.2,-69.38,22.76,-89.94,36.92,-65.24,30.2,-69.38,-12.84,-43.83,-14.88,-30.78,-15.76,-18.67,-18.97,-2.33,13.42,-43.83,14.01,-30.78,14.3,-18.67,19.84,-2.33,-18.67,0.0,18.09,-0.29,1.17,-99.84,0.29,-43.83,1.17,-48.75],[-22.18,-90.41,-35.43,-65.77,-28.2,-69.9,22.76,-90.41,36.92,-65.77,30.2,-69.9,-12.84,-44.31,-14.88,-30.93,-15.76,-18.67,-18.97,-2.33,13.42,-44.31,14.01,-30.93,14.3,-18.67,19.84,-2.33,-18.67,0.0,18.09,-0.29,1.17,-100.07,0.29,-44.31,1.17,-49.27]]},"page":[[[-0.2919999957084656,-88.71700286865234],[32.78099822998047,-95.4229965209961],[-32.33100128173828,-94.4020004272461]],[[-0.2919999957084656,-83.50800323486328],[32.78099822998047,-90.29000091552734],[-32.33100128173828,-89.19300079345703]]]},"S_carry":{"origin":[-60.23593,-191.20111],"scale":0.51675978,"size":[234,384],"patch":[13,172,210,139],"frames":35,"cols":7,"a":{"near_shoulder":[-22.177,-94.368],"near_elbow":[-35.431,-69.721],"near_wrist":[-28.197,-73.855],"far_shoulder":[22.76,-94.368],"far_elbow":[36.915,-69.721],"far_wrist":[30.197,-73.855],"near_hip":[-12.839,-48.263],"near_knee":[-14.882,-30.931],"near_ankle":[-15.757,-18.675],"near_toe":[-18.967,-2.334],"far_hip":[13.423,-48.263],"far_knee":[14.006,-30.931],"far_ankle":[14.298,-18.675],"far_toe":[19.842,-2.334],"near_ground":[-18.675,0.0],"far_ground":[18.091,-0.292],"neck":[1.167,-100.968],"pelvis":[0.292,-48.263],"bag":[1.167,-53.224]},"b":{"near_shoulder":[-22.177,-88.414],"near_elbow":[-35.431,-63.768],"near_wrist":[-28.197,-67.902],"far_shoulder":[22.76,-88.414],"far_elbow":[36.915,-63.768],"far_wrist":[30.197,-67.902],"near_hip":[-12.839,-42.31],"near_knee":[-14.882,-30.931],"near_ankle":[-15.757,-18.675],"near_toe":[-18.967,-2.334],"far_hip":[13.423,-42.31],"far_knee":[14.006,-30.931],"far_ankle":[14.298,-18.675],"far_toe":[19.842,-2.334],"near_ground":[-18.675,0.0],"far_ground":[18.091,-0.292],"neck":[1.167,-100.933],"pelvis":[0.292,-42.31],"bag":[1.167,-47.271]},"entry":{"frames":19,"cols":5,"size":[133,223],"scale":0.8547008547008548,"origin":[-56.410256410256416,-187.17948717948718],"split":7,"home":0.7647058823529411,"idle":{"near_shoulder":[-22.177,-93.375],"near_elbow":[-29.18,-72.074],"near_wrist":[-30.347,-56.901],"far_shoulder":[22.76,-93.375],"far_elbow":[29.763,-72.074],"far_wrist":[30.931,-57.192],"near_hip":[-12.839,-47.271],"near_knee":[-14.882,-30.931],"near_ankle":[-15.757,-18.675],"near_toe":[-18.967,-2.334],"far_hip":[13.423,-47.271],"far_knee":[14.006,-30.931],"far_ankle":[14.298,-18.675],"far_toe":[19.842,-2.334],"near_ground":[-18.675,0.0],"far_ground":[18.091,-0.292],"neck":[1.167,-100.962],"pelvis":[0.292,-47.271],"bag":[1.167,-52.232]},"prep":{"near_shoulder":[-23.029,-80.615],"near_elbow":[-29.23,-66.662],"near_wrist":[-12.177,-73.38],"far_shoulder":[22.76,-93.375],"far_elbow":[29.763,-72.074],"far_wrist":[30.931,-57.192],"near_hip":[-12.839,-47.271],"near_knee":[-14.882,-30.931],"near_ankle":[-15.757,-18.675],"near_toe":[-18.967,-2.334],"far_hip":[13.423,-47.271],"far_knee":[14.006,-30.931],"far_ankle":[14.298,-18.675],"far_toe":[19.842,-2.334],"near_ground":[-18.675,0.0],"far_ground":[18.091,-0.292],"neck":[1.167,-100.962],"pelvis":[0.292,-47.271],"bag":[1.167,-52.232]},"hold":{"near_shoulder":[-22.177,-89.815],"near_elbow":[-35.431,-65.169],"near_wrist":[-28.197,-69.303],"far_shoulder":[22.76,-89.815],"far_elbow":[36.915,-65.169],"far_wrist":[30.197,-69.303],"near_hip":[-12.839,-43.711],"near_knee":[-14.882,-30.931],"near_ankle":[-15.757,-18.675],"near_toe":[-18.967,-2.334],"far_hip":[13.423,-43.711],"far_knee":[14.006,-30.931],"far_ankle":[14.298,-18.675],"far_toe":[19.842,-2.334],"near_ground":[-18.675,0.0],"far_ground":[18.091,-0.292],"neck":[1.167,-100.941],"pelvis":[0.292,-43.711],"bag":[1.167,-48.672]},"names":["near_shoulder","near_elbow","near_wrist","far_shoulder","far_elbow","far_wrist","near_hip","near_knee","near_ankle","near_toe","far_hip","far_knee","far_ankle","far_toe","near_ground","far_ground","neck","pelvis","bag"],"track":[[-22.18,-93.38,-29.18,-72.07,-30.35,-56.9,22.76,-93.38,29.76,-72.07,30.93,-57.19,-12.84,-47.27,-14.88,-30.93,-15.76,-18.68,-18.97,-2.33,13.42,-47.27,14.01,-30.93,14.3,-18.68,19.84,-2.33,-18.68,0.0,18.09,-0.29,1.17,-100.96,0.29,-47.27,1.17,-52.23],[-22.22,-91.45,-29.06,-70.94,-28.21,-58.97,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-22.22,-89.74,-29.06,-70.09,-25.64,-60.68,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.86,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-22.22,-88.03,-29.91,-69.23,-23.93,-62.39,23.08,-93.16,29.91,-71.79,30.77,-57.26,-11.97,-47.86,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-22.22,-86.32,-29.06,-70.09,-18.8,-68.38,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-22.22,-84.62,-29.06,-68.38,-17.09,-70.09,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-23.08,-82.91,-29.06,-67.52,-14.53,-71.79,23.08,-93.16,29.91,-71.79,30.77,-57.26,-12.82,-47.01,-14.53,-30.77,-15.38,-18.8,-18.8,-2.56,13.68,-47.01,13.68,-30.77,14.53,-18.8,19.66,-2.56,-18.8,0.0,17.95,0.0,0.85,-100.85,0.0,-47.01,0.85,-52.14],[-23.03,-80.61,-29.23,-66.66,-12.18,-73.38,22.76,-93.38,29.76,-72.07,30.93,-57.19,-12.84,-47.27,-14.88,-30.93,-15.76,-18.68,-18.97,-2.33,13.42,-47.27,14.01,-30.93,14.3,-18.68,19.84,-2.33,-18.68,0.0,18.09,-0.29,1.17,-100.96,0.29,-47.27,1.17,-52.23],[-23.03,-80.61,-29.23,-66.66,-12.18,-73.38,22.76,-93.38,29.76,-72.07,30.93,-57.19,-12.84,-47.27,-14.88,-30.93,-15.76,-18.68,-18.97,-2.33,13.42,-47.27,14.01,-30.93,14.3,-18.68,19.84,-2.33,-18.68,0.0,18.09,-0.29,1.17,-100.96,0.29,-47.27,1.17,-52.23],[-23.03,-80.61,-29.23,-66.66,-12.18,-73.38,22.76,-93.38,29.76,-72.07,30.93,-57.19,-12.84,-47.27,-14.88,-30.93,-15.76,-18.68,-18.97,-2.33,13.42,-47.27,14.01,-30.93,14.3,-18.68,19.84,-2.33,-18.68,0.0,18.09,-0.29,1.17,-100.96,0.29,-47.27,1.17,-52.23],[-23.03,-80.61,-29.23,-66.66,-12.18,-73.38,22.76,-93.38,29.76,-72.07,30.93,-57.19,-12.84,-47.27,-14.88,-30.93,-15.76,-18.68,-18.97,-2.33,13.42,-47.27,14.01,-30.93,14.3,-18.68,19.84,-2.33,-18.68,0.0,18.09,-0.29,1.17,-100.96,0.29,-47.27,1.17,-52.23],[-23.03,-80.61,-29.23,-66.66,-12.18,-73.38,22.76,-93.38,29.76,-72.07,30.93,-57.19,-12.84,-47.27,-14.88,-30.93,-15.76,-18.68,-18.97,-2.33,13.42,-47.27,14.01,-30.93,14.3,-18.68,19.84,-2.33,-18.68,0.0,18.09,-0.29,1.17,-100.96,0.29,-47.27,1.17,-52.23],[-23.03,-80.61,-29.23,-66.66,-12.18,-73.38,22.76,-93.38,29.76,-72.07,30.93,-57.19,-12.84,-47.27,-14.88,-30.93,-15.76,-18.68,-18.97,-2.33,13.42,-47.27,14.01,-30.93,14.3,-18.68,19.84,-2.33,-18.68,0.0,18.09,-0.29,1.17,-100.96,0.29,-47.27,1.17,-52.23],[-22.18,-87.37,-35.43,-62.55,-28.2,-66.68,22.76,-87.37,36.92,-62.55,30.2,-66.68,-12.84,-41.37,-14.88,-30.16,-15.76,-18.67,-18.97,-2.33,13.42,-41.37,14.01,-30.16,14.3,-18.67,19.84,-2.33,-18.67,0.0,18.09,-0.29,1.17,-99.89,0.29,-41.37,1.17,-46.06],[-22.18,-87.86,-35.43,-63.07,-28.2,-67.21,22.76,-87.86,36.92,-63.07,30.2,-67.21,-12.84,-41.84,-14.88,-30.32,-15.76,-18.67,-18.97,-2.33,13.42,-41.84,14.01,-30.32,14.3,-18.67,19.84,-2.33,-18.67,0.0,18.09,-0.29,1.17,-100.1,0.29,-41.84,1.17,-46.58],[-22.18,-88.35,-35.43,-63.6,-28.2,-67.73,22.76,-88.35,36.92,-63.6,30.2,-67.73,-12.84,-42.31,-14.88,-30.47,-15.76,-18.67,-18.97,-2.33,13.42,-42.31,14.01,-30.47,14.3,-18.67,19.84,-2.33,-18.67,0.0,18.09,-0.29,1.17,-100.31,0.29,-42.31,1.17,-47.11],[-22.18,-88.84,-35.43,-64.12,-28.2,-68.26,22.76,-88.84,36.92,-64.12,30.2,-68.26,-12.84,-42.77,-14.88,-30.62,-15.76,-18.67,-18.97,-2.33,13.42,-42.77,14.01,-30.62,14.3,-18.67,19.84,-2.33,-18.67,0.0,18.09,-0.29,1.17,-100.52,0.29,-42.77,1.17,-47.63],[-22.18,-89.33,-35.43,-64.65,-28.2,-68.78,22.76,-89.33,36.92,-64.65,30.2,-68.78,-12.84,-43.24,-14.88,-30.78,-15.76,-18.67,-18.97,-2.33,13.42,-43.24,14.01,-30.78,14.3,-18.67,19.84,-2.33,-18.67,0.0,18.09,-0.29,1.17,-100.73,0.29,-43.24,1.17,-48.15],[-22.18,-89.81,-35.43,-65.17,-28.2,-69.3,22.76,-89.81,36.92,-65.17,30.2,-69.3,-12.84,-43.71,-14.88,-30.93,-15.76,-18.67,-18.97,-2.33,13.42,-43.71,14.01,-30.93,14.3,-18.67,19.84,-2.33,-18.67,0.0,18.09,-0.29,1.17,-100.94,0.29,-43.71,1.17,-48.67]]}},"SE_wave":{"origin":[-63.02198,-191.09891],"scale":0.50824176,"size":[231,390],"patch":[0,29,194,299],"frames":35,"cols":7,"a":{"near_shoulder":[-22.619,-85.783],"near_elbow":[-33.739,-80.363],"near_wrist":[-30.495,-97.074],"far_shoulder":[26.545,-92.79],"far_elbow":[30.036,-72.07],"far_wrist":[29.461,-58.649],"near_hip":[-12.967,-47.243],"near_knee":[-15.209,-30.631],"near_ankle":[-16.935,-18.965],"near_toe":[-18.968,-2.042],"far_hip":[11.348,-48.139],"far_knee":[11.081,-31.512],"far_ankle":[11.086,-20.717],"far_toe":[21.885,-6.128],"near_ground":[-19.26,0.0],"far_ground":[16.924,-3.502],"neck":[2.848,-103.421],"pelvis":[-0.804,-47.692],"bag":[2.246,-53.088]},"b":{"near_shoulder":[-28.206,-83.97],"near_elbow":[-40.464,-78.209],"near_wrist":[-47.775,-91.992],"far_shoulder":[26.563,-92.794],"far_elbow":[30.074,-72.078],"far_wrist":[29.482,-58.654],"near_hip":[-12.711,-47.299],"near_knee":[-15.138,-30.647],"near_ankle":[-16.914,-18.969],"near_toe":[-18.966,-2.043],"far_hip":[11.412,-48.154],"far_knee":[11.096,-31.516],"far_ankle":[11.091,-20.718],"far_toe":[21.885,-6.128],"near_ground":[-19.258,-0.0],"far_ground":[16.924,-3.502],"neck":[1.821,-103.172],"pelvis":[-0.655,-47.726],"bag":[2.423,-53.127]},"entry":{"frames":19,"cols":5,"size":[130,223],"scale":0.8547008547008548,"origin":[-58.97435897435898,-187.17948717948718],"split":7,"home":0.35294117647058826,"idle":{"near_shoulder":[-23.052,-94.251],"near_elbow":[-28.596,-72.366],"near_wrist":[-29.18,-57.776],"far_shoulder":[26.554,-92.792],"far_elbow":[30.055,-72.074],"far_wrist":[29.472,-58.651],"near_hip":[-12.839,-47.271],"near_knee":[-15.174,-30.639],"near_ankle":[-16.924,-18.967],"near_toe":[-18.967,-2.043],"far_hip":[11.38,-48.147],"far_knee":[11.088,-31.514],"far_ankle":[11.088,-20.718],"far_toe":[21.885,-6.128],"near_ground":[-19.259,0.0],"far_ground":[16.924,-3.502],"neck":[2.334,-103.297],"pelvis":[-0.729,-47.709],"bag":[2.334,-53.107]},"prep":{"near_shoulder":[-22.997,-82.79],"near_elbow":[-30.663,-69.503],"near_wrist":[-10.221,-76.146],"far_shoulder":[26.554,-92.792],"far_elbow":[30.055,-72.074],"far_wrist":[29.472,-58.651],"near_hip":[-12.839,-47.271],"near_knee":[-15.174,-30.639],"near_ankle":[-16.924,-18.967],"near_toe":[-18.967,-2.043],"far_hip":[11.38,-48.147],"far_knee":[11.088,-31.514],"far_ankle":[11.088,-20.718],"far_toe":[21.885,-6.128],"near_ground":[-19.259,0.0],"far_ground":[16.924,-3.502],"neck":[2.334,-103.297],"pelvis":[-0.729,-47.709],"bag":[2.334,-53.107]},"hold":{"near_shoulder":[-24.591,-85.143],"near_elbow":[-36.113,-79.603],"near_wrist":[-36.594,-95.28],"far_shoulder":[26.551,-92.791],"far_elbow":[30.049,-72.073],"far_wrist":[29.468,-58.651],"near_hip":[-12.877,-47.263],"near_knee":[-15.184,-30.637],"near_ankle":[-16.928,-18.966],"near_toe":[-18.967,-2.042],"far_hip":[11.371,-48.144],"far_knee":[11.086,-31.513],"far_ankle":[11.088,-20.717],"far_toe":[21.885,-6.128],"near_ground":[-19.259,0.0],"far_ground":[16.924,-3.502],"neck":[2.486,-103.333],"pelvis":[-0.751,-47.704],"bag":[2.308,-53.102]},"names":["near_shoulder","near_elbow","near_wrist","far_shoulder","far_elbow","far_wrist","near_hip","near_knee","near_ankle","near_toe","far_hip","far_knee","far_ankle","far_toe","near_ground","far_ground","neck","pelvis","bag"],"track":[[-23.05,-94.25,-28.6,-72.37,-29.18,-57.78,26.55,-92.79,30.06,-72.07,29.47,-58.65,-12.84,-47.27,-15.17,-30.64,-16.92,-18.97,-18.97,-2.04,11.38,-48.15,11.09,-31.51,11.09,-20.72,21.88,-6.13,-19.26,0.0,16.92,-3.5,2.33,-103.3,-0.73,-47.71,2.33,-53.11],[-23.08,-92.31,-29.06,-71.79,-26.5,-59.83,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,2.56,-52.99],[-23.08,-91.45,-29.06,-70.94,-24.79,-62.39,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.86,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,1.71,-52.99],[-23.08,-89.74,-29.91,-70.09,-22.22,-64.1,26.5,-93.16,29.91,-71.79,29.06,-58.97,-11.97,-47.86,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.01,1.71,-52.99],[-23.08,-88.03,-29.91,-70.94,-17.09,-70.09,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,1.71,-52.99],[-23.08,-86.32,-29.91,-70.94,-15.38,-71.79,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,1.71,-52.99],[-23.08,-84.62,-29.91,-70.09,-12.82,-74.36,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,2.56,-52.99],[-23.0,-82.79,-30.66,-69.5,-10.22,-76.15,26.55,-92.79,30.06,-72.07,29.47,-58.65,-12.84,-47.27,-15.17,-30.64,-16.92,-18.97,-18.97,-2.04,11.38,-48.15,11.09,-31.51,11.09,-20.72,21.88,-6.13,-19.26,0.0,16.92,-3.5,2.33,-103.3,-0.73,-47.71,2.33,-53.11],[-23.08,-82.91,-30.77,-70.09,-11.97,-77.78,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,2.56,-52.99],[-23.08,-82.91,-31.62,-70.94,-14.53,-79.49,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.86,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,2.56,-52.99],[-23.08,-83.76,-31.62,-71.79,-16.24,-81.2,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.86,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,1.71,-103.42,-0.85,-47.86,2.56,-52.99],[-23.93,-83.76,-31.62,-72.65,-17.95,-82.05,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.86,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,1.71,-103.42,-0.85,-47.86,2.56,-52.99],[-24.79,-84.62,-32.48,-73.5,-18.8,-82.91,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.86,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,1.71,-103.42,-0.85,-47.86,2.56,-52.99],[-21.37,-82.05,-33.33,-75.21,-26.5,-88.03,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,2.56,-52.99],[-22.22,-83.76,-33.33,-76.07,-28.21,-88.89,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,2.56,-52.99],[-23.08,-83.76,-34.19,-76.92,-29.91,-90.6,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,2.56,-52.99],[-23.93,-83.76,-35.04,-77.78,-31.62,-91.45,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,2.56,-52.99],[-23.93,-84.62,-35.9,-78.63,-34.19,-94.02,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,2.56,-52.99],[-24.59,-85.14,-36.11,-79.6,-36.59,-95.28,26.55,-92.79,30.05,-72.07,29.47,-58.65,-12.88,-47.26,-15.18,-30.64,-16.93,-18.97,-18.97,-2.04,11.37,-48.14,11.09,-31.51,11.09,-20.72,21.89,-6.13,-19.26,0.0,16.92,-3.5,2.49,-103.33,-0.75,-47.7,2.31,-53.1]]}},"SE_reach":{"origin":[-63.03324,-191.14958],"scale":0.51246537,"size":[240,387],"patch":[65,91,175,259],"frames":35,"cols":7,"a":{"near_shoulder":[-15.886,-84.557],"near_elbow":[1.025,-76.357],"near_wrist":[23.061,-78.407],"far_shoulder":[26.554,-92.792],"far_elbow":[30.055,-72.074],"far_wrist":[29.472,-58.651],"near_hip":[-12.839,-47.271],"near_knee":[-15.174,-30.639],"near_ankle":[-16.924,-18.967],"near_toe":[-18.967,-2.043],"far_hip":[11.38,-48.147],"far_knee":[11.088,-31.514],"far_ankle":[11.088,-20.718],"far_toe":[21.885,-6.128],"near_ground":[-19.259,0.0],"far_ground":[16.924,-3.502],"neck":[2.334,-103.297],"pelvis":[-0.729,-47.709],"bag":[2.334,-53.107]},"b":{"near_shoulder":[-16.34,-84.397],"near_elbow":[-5.261,-74.139],"near_wrist":[5.637,-72.258],"far_shoulder":[13.785,-88.285],"far_elbow":[14.077,-66.435],"far_wrist":[19.877,-55.265],"near_hip":[-13.128,-47.169],"near_knee":[-15.214,-30.625],"near_ankle":[-16.93,-18.965],"near_toe":[-18.967,-2.043],"far_hip":[7.346,-46.723],"far_knee":[10.459,-31.292],"far_ankle":[10.967,-20.675],"far_toe":[21.877,-6.125],"near_ground":[-19.259,0.0],"far_ground":[16.92,-3.5],"neck":[0.345,-102.594],"pelvis":[-2.593,-47.051],"bag":[-1.26,-51.839]},"entry":{"frames":19,"cols":5,"size":[131,223],"scale":0.8547008547008548,"origin":[-58.97435897435898,-187.17948717948718],"split":7,"home":0.9117647058823529,"idle":{"near_shoulder":[-23.052,-94.251],"near_elbow":[-28.596,-72.366],"near_wrist":[-29.18,-57.776],"far_shoulder":[26.554,-92.792],"far_elbow":[30.055,-72.074],"far_wrist":[29.472,-58.651],"near_hip":[-12.839,-47.271],"near_knee":[-15.174,-30.639],"near_ankle":[-16.924,-18.967],"near_toe":[-18.967,-2.043],"far_hip":[11.38,-48.147],"far_knee":[11.088,-31.514],"far_ankle":[11.088,-20.718],"far_toe":[21.885,-6.128],"near_ground":[-19.259,0.0],"far_ground":[16.924,-3.502],"neck":[2.334,-103.297],"pelvis":[-0.729,-47.709],"bag":[2.334,-53.107]},"prep":{"near_shoulder":[-22.997,-82.79],"near_elbow":[-30.663,-69.503],"near_wrist":[-10.221,-76.146],"far_shoulder":[26.554,-92.792],"far_elbow":[30.055,-72.074],"far_wrist":[29.472,-58.651],"near_hip":[-12.839,-47.271],"near_knee":[-15.174,-30.639],"near_ankle":[-16.924,-18.967],"near_toe":[-18.967,-2.043],"far_hip":[11.38,-48.147],"far_knee":[11.088,-31.514],"far_ankle":[11.088,-20.718],"far_toe":[21.885,-6.128],"near_ground":[-19.259,0.0],"far_ground":[16.924,-3.502],"neck":[2.334,-103.297],"pelvis":[-0.729,-47.709],"bag":[2.334,-53.107]},"hold":{"near_shoulder":[-16.3,-84.411],"near_elbow":[-4.706,-74.335],"near_wrist":[7.174,-72.801],"far_shoulder":[14.912,-88.683],"far_elbow":[15.487,-66.933],"far_wrist":[20.724,-55.564],"near_hip":[-13.102,-47.178],"near_knee":[-15.21,-30.626],"near_ankle":[-16.929,-18.965],"near_toe":[-18.967,-2.043],"far_hip":[7.702,-46.849],"far_knee":[10.514,-31.312],"far_ankle":[10.978,-20.679],"far_toe":[21.878,-6.125],"near_ground":[-19.259,0.0],"far_ground":[16.92,-3.5],"neck":[0.521,-102.656],"pelvis":[-2.429,-47.109],"bag":[-0.943,-51.951]},"names":["near_shoulder","near_elbow","near_wrist","far_shoulder","far_elbow","far_wrist","near_hip","near_knee","near_ankle","near_toe","far_hip","far_knee","far_ankle","far_toe","near_ground","far_ground","neck","pelvis","bag"],"track":[[-23.05,-94.25,-28.6,-72.37,-29.18,-57.78,26.55,-92.79,30.06,-72.07,29.47,-58.65,-12.84,-47.27,-15.17,-30.64,-16.92,-18.97,-18.97,-2.04,11.38,-48.15,11.09,-31.51,11.09,-20.72,21.88,-6.13,-19.26,0.0,16.92,-3.5,2.33,-103.3,-0.73,-47.71,2.33,-53.11],[-23.08,-92.31,-29.06,-71.79,-26.5,-59.83,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,2.56,-52.99],[-23.08,-91.45,-29.06,-70.94,-24.79,-62.39,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.86,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,1.71,-52.99],[-23.08,-89.74,-29.91,-70.09,-22.22,-64.1,26.5,-93.16,29.91,-71.79,29.06,-58.97,-11.97,-47.86,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.01,1.71,-52.99],[-23.08,-88.03,-29.91,-70.94,-17.09,-70.09,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,1.71,-52.99],[-23.08,-86.32,-29.91,-70.94,-15.38,-71.79,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,1.71,-52.99],[-23.08,-84.62,-29.91,-70.09,-12.82,-74.36,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,2.56,-52.99],[-23.0,-82.79,-30.66,-69.5,-10.22,-76.15,26.55,-92.79,30.06,-72.07,29.47,-58.65,-12.84,-47.27,-15.17,-30.64,-16.92,-18.97,-18.97,-2.04,11.38,-48.15,11.09,-31.51,11.09,-20.72,21.88,-6.13,-19.26,0.0,16.92,-3.5,2.33,-103.3,-0.73,-47.71,2.33,-53.11],[-22.22,-82.91,-29.06,-70.09,-8.55,-76.07,25.64,-92.31,29.06,-71.79,29.06,-58.12,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,1.71,-52.99],[-22.22,-82.91,-25.64,-70.09,-6.84,-75.21,24.79,-92.31,27.35,-70.94,27.35,-58.12,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,10.26,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,1.71,-52.99],[-21.37,-82.91,-23.93,-70.94,-5.13,-75.21,23.08,-91.45,25.64,-70.94,26.5,-58.12,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,10.26,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,1.71,-103.42,-0.85,-47.86,1.71,-52.99],[-21.37,-83.76,-22.22,-70.94,-4.27,-75.21,22.22,-91.45,24.79,-70.09,25.64,-57.26,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,10.26,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,1.71,-103.42,-1.71,-47.01,1.71,-52.99],[-20.51,-83.76,-20.51,-71.79,-2.56,-75.21,21.37,-90.6,23.93,-70.09,24.79,-57.26,-11.97,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,9.4,-47.86,10.26,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,1.71,-103.42,-1.71,-47.01,1.71,-52.99],[-18.8,-83.76,-15.38,-72.65,-1.71,-73.5,19.66,-90.6,20.51,-69.23,25.64,-57.26,-13.68,-47.01,-14.53,-30.77,-17.09,-18.8,-18.8,-1.71,9.4,-47.01,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,0.85,-102.56,-1.71,-47.01,-1.71,-52.14],[-17.95,-83.76,-13.68,-72.65,0.0,-73.5,18.8,-89.74,19.66,-69.23,24.79,-57.26,-13.68,-47.01,-14.53,-30.77,-17.09,-18.8,-18.8,-1.71,9.4,-47.01,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,0.85,-102.56,-2.56,-47.01,-1.71,-52.14],[-17.95,-83.76,-11.11,-72.65,1.71,-73.5,17.95,-89.74,18.8,-68.38,23.93,-56.41,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,8.55,-47.01,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,0.85,-102.56,-2.56,-47.01,-1.71,-52.14],[-17.09,-84.62,-9.4,-73.5,3.42,-73.5,17.09,-89.74,17.95,-68.38,23.08,-56.41,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,8.55,-47.01,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,0.85,-102.56,-2.56,-47.01,-0.85,-52.14],[-17.09,-84.62,-6.84,-73.5,5.13,-72.65,15.38,-88.89,16.24,-67.52,21.37,-55.56,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,7.69,-47.01,10.26,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,0.85,-102.56,-2.56,-47.01,-0.85,-52.14],[-16.3,-84.41,-4.71,-74.33,7.17,-72.8,14.91,-88.68,15.49,-66.93,20.72,-55.56,-13.1,-47.18,-15.21,-30.63,-16.93,-18.97,-18.97,-2.04,7.7,-46.85,10.51,-31.31,10.98,-20.68,21.88,-6.13,-19.26,0.0,16.92,-3.5,0.52,-102.66,-2.43,-47.11,-0.94,-51.95]]}},"SE_read":{"origin":[-64.51681,-191.21849],"scale":0.51820728,"size":[235,383],"patch":[0,0,235,307],"frames":35,"cols":7,"a":{"near_shoulder":[-22.766,-95.121],"near_elbow":[-31.584,-72.383],"near_wrist":[-20.701,-76.011],"far_shoulder":[26.84,-93.662],"far_elbow":[43.038,-72.383],"far_wrist":[44.075,-75.492],"near_hip":[-12.554,-48.14],"near_knee":[-15.174,-30.639],"near_ankle":[-16.924,-18.967],"near_toe":[-18.967,-2.043],"far_hip":[11.666,-49.017],"far_knee":[11.088,-31.514],"far_ankle":[11.088,-20.718],"far_toe":[21.885,-6.128],"near_ground":[-19.259,0.0],"far_ground":[16.924,-3.502],"neck":[2.556,-104.079],"pelvis":[-0.443,-48.58],"bag":[2.62,-53.978]},"b":{"near_shoulder":[-24.482,-89.898],"near_elbow":[-33.3,-67.16],"near_wrist":[-22.418,-70.787],"far_shoulder":[25.123,-88.439],"far_elbow":[41.322,-67.16],"far_wrist":[42.358,-70.269],"near_hip":[-14.266,-42.928],"near_knee":[-15.174,-30.639],"near_ankle":[-16.924,-18.967],"near_toe":[-18.967,-2.043],"far_hip":[9.95,-43.794],"far_knee":[11.088,-31.514],"far_ankle":[11.088,-20.718],"far_toe":[21.885,-6.128],"near_ground":[-19.259,0.0],"far_ground":[16.924,-3.502],"neck":[1.227,-99.383],"pelvis":[-2.16,-43.356],"bag":[0.904,-48.754]},"entry":{"frames":19,"cols":5,"size":[134,223],"scale":0.8547008547008548,"origin":[-60.68376068376069,-187.17948717948718],"split":7,"home":0.7352941176470589,"idle":{"near_shoulder":[-23.052,-94.251],"near_elbow":[-28.596,-72.366],"near_wrist":[-29.18,-57.776],"far_shoulder":[26.554,-92.792],"far_elbow":[30.055,-72.074],"far_wrist":[29.472,-58.651],"near_hip":[-12.839,-47.271],"near_knee":[-15.174,-30.639],"near_ankle":[-16.924,-18.967],"near_toe":[-18.967,-2.043],"far_hip":[11.38,-48.147],"far_knee":[11.088,-31.514],"far_ankle":[11.088,-20.718],"far_toe":[21.885,-6.128],"near_ground":[-19.259,0.0],"far_ground":[16.924,-3.502],"neck":[2.334,-103.297],"pelvis":[-0.729,-47.709],"bag":[2.334,-53.107]},"prep":{"near_shoulder":[-22.997,-82.79],"near_elbow":[-30.663,-69.503],"near_wrist":[-10.221,-76.146],"far_shoulder":[26.554,-92.792],"far_elbow":[30.055,-72.074],"far_wrist":[29.472,-58.651],"near_hip":[-12.839,-47.271],"near_knee":[-15.174,-30.639],"near_ankle":[-16.924,-18.967],"near_toe":[-18.967,-2.043],"far_hip":[11.38,-48.147],"far_knee":[11.088,-31.514],"far_ankle":[11.088,-20.718],"far_toe":[21.885,-6.128],"near_ground":[-19.259,0.0],"far_ground":[16.924,-3.502],"neck":[2.334,-103.297],"pelvis":[-0.729,-47.709],"bag":[2.334,-53.107]},"hold":{"near_shoulder":[-24.028,-91.281],"near_elbow":[-32.846,-68.543],"near_wrist":[-21.963,-72.17],"far_shoulder":[25.577,-89.822],"far_elbow":[41.776,-68.543],"far_wrist":[42.813,-71.652],"near_hip":[-13.813,-44.308],"near_knee":[-15.174,-30.639],"near_ankle":[-16.924,-18.967],"near_toe":[-18.967,-2.043],"far_hip":[10.404,-45.177],"far_knee":[11.088,-31.514],"far_ankle":[11.088,-20.718],"far_toe":[21.885,-6.128],"near_ground":[-19.259,0.0],"far_ground":[16.924,-3.502],"neck":[1.579,-100.626],"pelvis":[-1.706,-44.739],"bag":[1.358,-50.137]},"names":["near_shoulder","near_elbow","near_wrist","far_shoulder","far_elbow","far_wrist","near_hip","near_knee","near_ankle","near_toe","far_hip","far_knee","far_ankle","far_toe","near_ground","far_ground","neck","pelvis","bag"],"track":[[-23.05,-94.25,-28.6,-72.37,-29.18,-57.78,26.55,-92.79,30.06,-72.07,29.47,-58.65,-12.84,-47.27,-15.17,-30.64,-16.92,-18.97,-18.97,-2.04,11.38,-48.15,11.09,-31.51,11.09,-20.72,21.88,-6.13,-19.26,0.0,16.92,-3.5,2.33,-103.3,-0.73,-47.71,2.33,-53.11],[-23.08,-92.31,-29.06,-71.79,-26.5,-59.83,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,2.56,-52.99],[-23.08,-91.45,-29.06,-70.94,-24.79,-62.39,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.86,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,1.71,-52.99],[-23.08,-89.74,-29.91,-70.09,-22.22,-64.1,26.5,-93.16,29.91,-71.79,29.06,-58.97,-11.97,-47.86,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.01,1.71,-52.99],[-23.08,-88.03,-29.91,-70.94,-17.09,-70.09,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,1.71,-52.99],[-23.08,-86.32,-29.91,-70.94,-15.38,-71.79,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,1.71,-52.99],[-23.08,-84.62,-29.91,-70.09,-12.82,-74.36,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,2.56,-52.99],[-23.0,-82.79,-30.66,-69.5,-10.22,-76.15,26.55,-92.79,30.06,-72.07,29.47,-58.65,-12.84,-47.27,-15.17,-30.64,-16.92,-18.97,-18.97,-2.04,11.38,-48.15,11.09,-31.51,11.09,-20.72,21.88,-6.13,-19.26,0.0,16.92,-3.5,2.33,-103.3,-0.73,-47.71,2.33,-53.11],[-23.0,-82.79,-30.66,-69.5,-10.22,-76.15,26.55,-92.79,30.06,-72.07,29.47,-58.65,-12.84,-47.27,-15.17,-30.64,-16.92,-18.97,-18.97,-2.04,11.38,-48.15,11.09,-31.51,11.09,-20.72,21.88,-6.13,-19.26,0.0,16.92,-3.5,2.33,-103.3,-0.73,-47.71,2.33,-53.11],[-23.0,-82.79,-30.66,-69.5,-10.22,-76.15,26.55,-92.79,30.06,-72.07,29.47,-58.65,-12.84,-47.27,-15.17,-30.64,-16.92,-18.97,-18.97,-2.04,11.38,-48.15,11.09,-31.51,11.09,-20.72,21.88,-6.13,-19.26,0.0,16.92,-3.5,2.33,-103.3,-0.73,-47.71,2.33,-53.11],[-23.0,-82.79,-30.66,-69.5,-10.22,-76.15,26.55,-92.79,30.06,-72.07,29.47,-58.65,-12.84,-47.27,-15.17,-30.64,-16.92,-18.97,-18.97,-2.04,11.38,-48.15,11.09,-31.51,11.09,-20.72,21.88,-6.13,-19.26,0.0,16.92,-3.5,2.33,-103.3,-0.73,-47.71,2.33,-53.11],[-23.0,-82.79,-30.66,-69.5,-10.22,-76.15,26.55,-92.79,30.06,-72.07,29.47,-58.65,-12.84,-47.27,-15.17,-30.64,-16.92,-18.97,-18.97,-2.04,11.38,-48.15,11.09,-31.51,11.09,-20.72,21.88,-6.13,-19.26,0.0,16.92,-3.5,2.33,-103.3,-0.73,-47.71,2.33,-53.11],[-23.0,-82.79,-30.66,-69.5,-10.22,-76.15,26.55,-92.79,30.06,-72.07,29.47,-58.65,-12.84,-47.27,-15.17,-30.64,-16.92,-18.97,-18.97,-2.04,11.38,-48.15,11.09,-31.51,11.09,-20.72,21.88,-6.13,-19.26,0.0,16.92,-3.5,2.33,-103.3,-0.73,-47.71,2.33,-53.11],[-24.03,-88.97,-32.85,-65.92,-21.96,-69.55,25.58,-87.38,41.78,-65.92,42.81,-69.03,-13.81,-41.92,-15.17,-29.91,-16.92,-18.97,-18.97,-2.04,10.4,-42.72,11.09,-30.67,11.09,-20.72,21.89,-6.13,-19.26,0.0,16.92,-3.5,1.58,-99.53,-1.71,-42.31,1.36,-47.52],[-24.03,-89.43,-32.85,-66.45,-21.96,-70.08,25.58,-87.87,41.78,-66.45,42.81,-69.56,-13.81,-42.39,-15.17,-30.05,-16.92,-18.97,-18.97,-2.04,10.4,-43.21,11.09,-30.84,11.09,-20.72,21.89,-6.13,-19.26,0.0,16.92,-3.5,1.58,-99.75,-1.71,-42.8,1.36,-48.04],[-24.03,-89.89,-32.85,-66.97,-21.96,-70.6,25.58,-88.36,41.78,-66.97,42.81,-70.08,-13.81,-42.87,-15.17,-30.2,-16.92,-18.97,-18.97,-2.04,10.4,-43.7,11.09,-31.01,11.09,-20.72,21.89,-6.13,-19.26,0.0,16.92,-3.5,1.58,-99.97,-1.71,-43.28,1.36,-48.57],[-24.03,-90.36,-32.85,-67.5,-21.96,-71.12,25.58,-88.85,41.78,-67.5,42.81,-70.6,-13.81,-43.35,-15.17,-30.35,-16.92,-18.97,-18.97,-2.04,10.4,-44.19,11.09,-31.18,11.09,-20.72,21.89,-6.13,-19.26,0.0,16.92,-3.5,1.58,-100.19,-1.71,-43.77,1.36,-49.09],[-24.03,-90.82,-32.85,-68.02,-21.96,-71.65,25.58,-89.33,41.78,-68.02,42.81,-71.13,-13.81,-43.83,-15.17,-30.49,-16.92,-18.97,-18.97,-2.04,10.4,-44.69,11.09,-31.35,11.09,-20.72,21.89,-6.13,-19.26,0.0,16.92,-3.5,1.58,-100.41,-1.71,-44.25,1.36,-49.61],[-24.03,-91.28,-32.85,-68.54,-21.96,-72.17,25.58,-89.82,41.78,-68.54,42.81,-71.65,-13.81,-44.31,-15.17,-30.64,-16.92,-18.97,-18.97,-2.04,10.4,-45.18,11.09,-31.51,11.09,-20.72,21.89,-6.13,-19.26,0.0,16.92,-3.5,1.58,-100.63,-1.71,-44.74,1.36,-50.14]]},"page":[[[13.5,-91.03900146484375],[47.70199966430664,-101.9209976196289],[-12.928000450134277,-96.73899841308594]],[[11.784000396728516,-85.81500244140625],[45.986000061035156,-96.6969985961914],[-14.645000457763672,-91.51499938964844]]]},"SE_carry":{"origin":[-64.51681,-191.21849],"scale":0.51820728,"size":[235,383],"patch":[18,157,217,150],"frames":35,"cols":7,"a":{"near_shoulder":[-22.766,-95.246],"near_elbow":[-31.584,-72.508],"near_wrist":[-20.701,-76.135],"far_shoulder":[26.84,-93.787],"far_elbow":[43.038,-72.508],"far_wrist":[44.075,-75.617],"near_hip":[-12.554,-48.264],"near_knee":[-15.174,-30.639],"near_ankle":[-16.924,-18.967],"near_toe":[-18.967,-2.043],"far_hip":[11.666,-49.142],"far_knee":[11.088,-31.514],"far_ankle":[11.088,-20.718],"far_toe":[21.885,-6.128],"near_ground":[-19.259,0.0],"far_ground":[16.924,-3.502],"neck":[2.579,-104.149],"pelvis":[-0.443,-48.704],"bag":[2.62,-54.102]},"b":{"near_shoulder":[-24.482,-89.276],"near_elbow":[-33.3,-66.538],"near_wrist":[-22.418,-70.165],"far_shoulder":[25.123,-87.817],"far_elbow":[41.322,-66.538],"far_wrist":[42.358,-69.647],"near_hip":[-14.266,-42.308],"near_knee":[-15.174,-30.639],"near_ankle":[-16.924,-18.967],"near_toe":[-18.967,-2.043],"far_hip":[9.95,-43.172],"far_knee":[11.088,-31.514],"far_ankle":[11.088,-20.718],"far_toe":[21.885,-6.128],"near_ground":[-19.259,0.0],"far_ground":[16.924,-3.502],"neck":[1.109,-99.034],"pelvis":[-2.16,-42.734],"bag":[0.904,-48.132]},"entry":{"frames":19,"cols":5,"size":[133,223],"scale":0.8547008547008548,"origin":[-60.68376068376069,-187.17948717948718],"split":7,"home":0.7647058823529411,"idle":{"near_shoulder":[-23.052,-94.251],"near_elbow":[-28.596,-72.366],"near_wrist":[-29.18,-57.776],"far_shoulder":[26.554,-92.792],"far_elbow":[30.055,-72.074],"far_wrist":[29.472,-58.651],"near_hip":[-12.839,-47.271],"near_knee":[-15.174,-30.639],"near_ankle":[-16.924,-18.967],"near_toe":[-18.967,-2.043],"far_hip":[11.38,-48.147],"far_knee":[11.088,-31.514],"far_ankle":[11.088,-20.718],"far_toe":[21.885,-6.128],"near_ground":[-19.259,0.0],"far_ground":[16.924,-3.502],"neck":[2.334,-103.297],"pelvis":[-0.729,-47.709],"bag":[2.334,-53.107]},"prep":{"near_shoulder":[-22.997,-82.79],"near_elbow":[-30.663,-69.503],"near_wrist":[-10.221,-76.146],"far_shoulder":[26.554,-92.792],"far_elbow":[30.055,-72.074],"far_wrist":[29.472,-58.651],"near_hip":[-12.839,-47.271],"near_knee":[-15.174,-30.639],"near_ankle":[-16.924,-18.967],"near_toe":[-18.967,-2.043],"far_hip":[11.38,-48.147],"far_knee":[11.088,-31.514],"far_ankle":[11.088,-20.718],"far_toe":[21.885,-6.128],"near_ground":[-19.259,0.0],"far_ground":[16.924,-3.502],"neck":[2.334,-103.297],"pelvis":[-0.729,-47.709],"bag":[2.334,-53.107]},"hold":{"near_shoulder":[-24.078,-90.681],"near_elbow":[-32.896,-67.943],"near_wrist":[-22.014,-71.57],"far_shoulder":[25.527,-89.222],"far_elbow":[41.726,-67.943],"far_wrist":[42.762,-71.052],"near_hip":[-13.863,-43.709],"near_knee":[-15.174,-30.639],"near_ankle":[-16.924,-18.967],"near_toe":[-18.967,-2.043],"far_hip":[10.354,-44.577],"far_knee":[11.088,-31.514],"far_ankle":[11.088,-20.718],"far_toe":[21.885,-6.128],"near_ground":[-19.259,0.0],"far_ground":[16.924,-3.502],"neck":[1.455,-100.238],"pelvis":[-1.756,-44.139],"bag":[1.308,-49.537]},"names":["near_shoulder","near_elbow","near_wrist","far_shoulder","far_elbow","far_wrist","near_hip","near_knee","near_ankle","near_toe","far_hip","far_knee","far_ankle","far_toe","near_ground","far_ground","neck","pelvis","bag"],"track":[[-23.05,-94.25,-28.6,-72.37,-29.18,-57.78,26.55,-92.79,30.06,-72.07,29.47,-58.65,-12.84,-47.27,-15.17,-30.64,-16.92,-18.97,-18.97,-2.04,11.38,-48.15,11.09,-31.51,11.09,-20.72,21.88,-6.13,-19.26,0.0,16.92,-3.5,2.33,-103.3,-0.73,-47.71,2.33,-53.11],[-23.08,-92.31,-29.06,-71.79,-26.5,-59.83,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,2.56,-52.99],[-23.08,-91.45,-29.06,-70.94,-24.79,-62.39,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.86,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,1.71,-52.99],[-23.08,-89.74,-29.91,-70.09,-22.22,-64.1,26.5,-93.16,29.91,-71.79,29.06,-58.97,-11.97,-47.86,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.01,1.71,-52.99],[-23.08,-88.03,-29.91,-70.94,-17.09,-70.09,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,1.71,-52.99],[-23.08,-86.32,-29.91,-70.94,-15.38,-71.79,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,1.71,-52.99],[-23.08,-84.62,-29.91,-70.09,-12.82,-74.36,26.5,-93.16,29.91,-71.79,29.06,-58.97,-12.82,-47.01,-15.38,-30.77,-17.09,-18.8,-18.8,-1.71,11.11,-47.86,11.11,-31.62,11.11,-20.51,22.22,-5.98,-19.66,0.0,17.09,-3.42,2.56,-103.42,-0.85,-47.86,2.56,-52.99],[-23.0,-82.79,-30.66,-69.5,-10.22,-76.15,26.55,-92.79,30.06,-72.07,29.47,-58.65,-12.84,-47.27,-15.17,-30.64,-16.92,-18.97,-18.97,-2.04,11.38,-48.15,11.09,-31.51,11.09,-20.72,21.88,-6.13,-19.26,0.0,16.92,-3.5,2.33,-103.3,-0.73,-47.71,2.33,-53.11],[-23.0,-82.79,-30.66,-69.5,-10.22,-76.15,26.55,-92.79,30.06,-72.07,29.47,-58.65,-12.84,-47.27,-15.17,-30.64,-16.92,-18.97,-18.97,-2.04,11.38,-48.15,11.09,-31.51,11.09,-20.72,21.88,-6.13,-19.26,0.0,16.92,-3.5,2.33,-103.3,-0.73,-47.71,2.33,-53.11],[-23.0,-82.79,-30.66,-69.5,-10.22,-76.15,26.55,-92.79,30.06,-72.07,29.47,-58.65,-12.84,-47.27,-15.17,-30.64,-16.92,-18.97,-18.97,-2.04,11.38,-48.15,11.09,-31.51,11.09,-20.72,21.88,-6.13,-19.26,0.0,16.92,-3.5,2.33,-103.3,-0.73,-47.71,2.33,-53.11],[-23.0,-82.79,-30.66,-69.5,-10.22,-76.15,26.55,-92.79,30.06,-72.07,29.47,-58.65,-12.84,-47.27,-15.17,-30.64,-16.92,-18.97,-18.97,-2.04,11.38,-48.15,11.09,-31.51,11.09,-20.72,21.88,-6.13,-19.26,0.0,16.92,-3.5,2.33,-103.3,-0.73,-47.71,2.33,-53.11],[-23.0,-82.79,-30.66,-69.5,-10.22,-76.15,26.55,-92.79,30.06,-72.07,29.47,-58.65,-12.84,-47.27,-15.17,-30.64,-16.92,-18.97,-18.97,-2.04,11.38,-48.15,11.09,-31.51,11.09,-20.72,21.88,-6.13,-19.26,0.0,16.92,-3.5,2.33,-103.3,-0.73,-47.71,2.33,-53.11],[-23.0,-82.79,-30.66,-69.5,-10.22,-76.15,26.55,-92.79,30.06,-72.07,29.47,-58.65,-12.84,-47.27,-15.17,-30.64,-16.92,-18.97,-18.97,-2.04,11.38,-48.15,11.09,-31.51,11.09,-20.72,21.88,-6.13,-19.26,0.0,16.92,-3.5,2.33,-103.3,-0.73,-47.71,2.33,-53.11],[-24.08,-88.31,-32.9,-65.32,-22.01,-68.95,25.53,-86.74,41.73,-65.32,42.76,-68.43,-13.86,-41.37,-15.17,-29.91,-16.92,-18.97,-18.97,-2.04,10.35,-42.16,11.09,-30.67,11.09,-20.72,21.89,-6.13,-19.26,0.0,16.92,-3.5,1.45,-99.08,-1.76,-41.76,1.31,-46.92],[-24.08,-88.79,-32.9,-65.85,-22.01,-69.48,25.53,-87.23,41.73,-65.85,42.76,-68.96,-13.86,-41.84,-15.17,-30.05,-16.92,-18.97,-18.97,-2.04,10.35,-42.65,11.09,-30.84,11.09,-20.72,21.89,-6.13,-19.26,0.0,16.92,-3.5,1.45,-99.32,-1.76,-42.24,1.31,-47.44],[-24.08,-89.26,-32.9,-66.37,-22.01,-70.0,25.53,-87.73,41.73,-66.37,42.76,-69.48,-13.86,-42.3,-15.17,-30.2,-16.92,-18.97,-18.97,-2.04,10.35,-43.13,11.09,-31.01,11.09,-20.72,21.89,-6.13,-19.26,0.0,16.92,-3.5,1.45,-99.55,-1.76,-42.71,1.31,-47.97],[-24.08,-89.73,-32.9,-66.9,-22.01,-70.52,25.53,-88.23,41.73,-66.9,42.76,-70.0,-13.86,-42.77,-15.17,-30.35,-16.92,-18.97,-18.97,-2.04,10.35,-43.61,11.09,-31.18,11.09,-20.72,21.89,-6.13,-19.26,0.0,16.92,-3.5,1.45,-99.78,-1.76,-43.19,1.31,-48.49],[-24.08,-90.21,-32.9,-67.42,-22.01,-71.05,25.53,-88.72,41.73,-67.42,42.76,-70.53,-13.86,-43.24,-15.17,-30.49,-16.92,-18.97,-18.97,-2.04,10.35,-44.09,11.09,-31.35,11.09,-20.72,21.89,-6.13,-19.26,0.0,16.92,-3.5,1.45,-100.01,-1.76,-43.66,1.31,-49.01],[-24.08,-90.68,-32.9,-67.94,-22.01,-71.57,25.53,-89.22,41.73,-67.94,42.76,-71.05,-13.86,-43.71,-15.17,-30.64,-16.92,-18.97,-18.97,-2.04,10.35,-44.58,11.09,-31.51,11.09,-20.72,21.89,-6.13,-19.26,0.0,16.92,-3.5,1.45,-100.24,-1.76,-44.14,1.31,-49.54]]}},"E_wave":{"origin":[-66.4943,-191.16667],"scale":0.51388889,"size":[222,386],"patch":[0,23,222,289],"frames":35,"cols":7,"a":{"near_shoulder":[-9.752,-84.83],"near_elbow":[-10.966,-76.843],"near_wrist":[-21.786,-101.236],"far_shoulder":[9.991,-93.512],"far_elbow":[14.434,-73.481],"far_wrist":[17.061,-59.779],"near_hip":[-1.062,-46.658],"near_knee":[-5.805,-31.506],"near_ankle":[-7.872,-17.506],"near_toe":[9.63,-3.501],"far_hip":[7.101,-48.119],"far_knee":[7.026,-31.8],"far_ankle":[7.885,-21.008],"far_toe":[18.968,-10.213],"near_ground":[-1.459,0.0],"far_ground":[14.591,-6.711],"neck":[0.898,-105.538],"pelvis":[3.02,-47.388],"bag":[4.517,-54.233]},"b":{"near_shoulder":[-4.015,-83.726],"near_elbow":[-7.939,-76.296],"near_wrist":[-7.397,-98.153],"far_shoulder":[11.602,-93.239],"far_elbow":[14.163,-73.585],"far_wrist":[16.788,-59.858],"near_hip":[-1.272,-46.718],"near_knee":[-5.867,-31.523],"near_ankle":[-7.885,-17.51],"near_toe":[9.629,-3.502],"far_hip":[6.906,-48.174],"far_knee":[6.98,-31.812],"far_ankle":[7.872,-21.011],"far_toe":[18.966,-10.213],"near_ground":[-1.459,-0.0],"far_ground":[14.589,-6.712],"neck":[7.856,-103.973],"pelvis":[2.816,-47.446],"bag":[4.237,-54.316]},"entry":{"frames":19,"cols":5,"size":[126,223],"scale":0.8547008547008548,"origin":[-63.24786324786325,-187.17948717948718],"split":7,"home":0.35294117647058826,"idle":{"near_shoulder":[-7.587,-90.749],"near_elbow":[-7.587,-70.323],"near_wrist":[-7.587,-56.317],"far_shoulder":[10.797,-93.375],"far_elbow":[14.298,-73.533],"far_wrist":[16.924,-59.819],"near_hip":[-1.167,-46.688],"near_knee":[-5.836,-31.514],"near_ankle":[-7.879,-17.508],"near_toe":[9.629,-3.502],"far_hip":[7.003,-48.147],"far_knee":[7.003,-31.806],"far_ankle":[7.879,-21.009],"far_toe":[18.967,-10.213],"near_ground":[-1.459,0.0],"far_ground":[14.59,-6.711],"neck":[4.377,-104.756],"pelvis":[2.918,-47.417],"bag":[4.377,-54.274]},"prep":{"near_shoulder":[-11.251,-81.194],"near_elbow":[-11.765,-67.319],"near_wrist":[9.818,-77.083],"far_shoulder":[10.797,-93.375],"far_elbow":[14.298,-73.533],"far_wrist":[16.924,-59.819],"near_hip":[-1.167,-46.688],"near_knee":[-5.836,-31.514],"near_ankle":[-7.879,-17.508],"near_toe":[9.629,-3.502],"far_hip":[7.003,-48.147],"far_knee":[7.003,-31.806],"far_ankle":[7.879,-21.009],"far_toe":[18.967,-10.213],"near_ground":[-1.459,0.0],"far_ground":[14.59,-6.711],"neck":[4.377,-104.756],"pelvis":[2.918,-47.417],"bag":[4.377,-54.274]},"hold":{"near_shoulder":[-7.727,-84.44],"near_elbow":[-9.898,-76.65],"near_wrist":[-16.708,-100.148],"far_shoulder":[10.56,-93.416],"far_elbow":[14.338,-73.518],"far_wrist":[16.965,-59.807],"near_hip":[-1.136,-46.679],"near_knee":[-5.827,-31.512],"near_ankle":[-7.877,-17.507],"near_toe":[9.63,-3.501],"far_hip":[7.032,-48.138],"far_knee":[7.01,-31.804],"far_ankle":[7.88,-21.009],"far_toe":[18.967,-10.213],"near_ground":[-1.459,0.0],"far_ground":[14.59,-6.711],"neck":[3.354,-104.986],"pelvis":[2.948,-47.408],"bag":[4.418,-54.262]},"names":["near_shoulder","near_elbow","near_wrist","far_shoulder","far_elbow","far_wrist","near_hip","near_knee","near_ankle","near_toe","far_hip","far_knee","far_ankle","far_toe","near_ground","far_ground","neck","pelvis","bag"],"track":[[-7.59,-90.75,-7.59,-70.32,-7.59,-56.32,10.8,-93.38,14.3,-73.53,16.92,-59.82,-1.17,-46.69,-5.84,-31.51,-7.88,-17.51,9.63,-3.5,7.0,-48.15,7.0,-31.81,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,4.38,-104.76,2.92,-47.42,4.38,-54.27],[-7.69,-89.74,-8.55,-70.09,-5.13,-58.97,11.11,-93.16,14.53,-73.5,17.09,-59.83,0.0,-47.86,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,4.27,-104.27,3.42,-47.86,5.13,-55.56],[-8.55,-88.03,-9.4,-69.23,-3.42,-61.54,11.11,-93.16,14.53,-73.5,17.09,-59.83,0.0,-47.86,-5.98,-30.77,-7.69,-17.09,9.4,-3.42,7.69,-48.72,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,3.42,-104.27,4.27,-48.72,6.84,-56.41],[-8.55,-87.18,-9.4,-68.38,-1.71,-63.25,11.11,-93.16,14.53,-73.5,17.09,-59.83,0.85,-48.72,-5.98,-30.77,-7.69,-17.09,9.4,-3.42,7.69,-48.72,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,3.42,-104.27,4.27,-48.72,7.69,-58.12],[-9.4,-85.47,-10.26,-69.23,3.42,-70.09,11.11,-93.16,11.11,-69.23,17.09,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,5.13,-105.13,2.56,-47.01,4.27,-53.85],[-10.26,-83.76,-10.26,-68.38,5.98,-72.65,11.11,-93.16,11.97,-70.94,17.09,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,5.13,-105.13,2.56,-47.01,4.27,-53.85],[-11.11,-82.91,-11.11,-67.52,7.69,-74.36,11.11,-93.16,12.82,-71.79,17.09,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,4.27,-105.13,2.56,-47.01,4.27,-54.7],[-11.25,-81.19,-11.77,-67.32,9.82,-77.08,10.8,-93.38,14.3,-73.53,16.92,-59.82,-1.17,-46.69,-5.84,-31.51,-7.88,-17.51,9.63,-3.5,7.0,-48.15,7.0,-31.81,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,4.38,-104.76,2.92,-47.42,4.38,-54.27],[-11.11,-81.2,-11.97,-68.38,7.69,-78.63,11.11,-93.16,13.68,-74.36,17.09,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,4.27,-105.13,2.56,-47.01,4.27,-53.85],[-10.26,-82.05,-11.11,-69.23,5.13,-81.2,11.11,-93.16,11.97,-75.21,17.09,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,4.27,-105.13,2.56,-47.01,4.27,-54.7],[-10.26,-82.05,-11.11,-69.23,3.42,-82.91,11.11,-93.16,11.11,-76.07,17.09,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,4.27,-105.13,2.56,-47.86,4.27,-54.7],[-10.26,-82.05,-11.11,-70.09,0.85,-84.62,10.26,-93.16,10.26,-76.92,17.09,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,4.27,-105.13,2.56,-47.86,4.27,-54.7],[-9.4,-82.91,-10.26,-70.94,-0.85,-86.32,10.26,-94.02,10.26,-76.92,17.09,-59.83,-1.71,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,4.27,-105.13,2.56,-47.86,4.27,-54.7],[-6.84,-81.2,-11.97,-74.36,-6.84,-91.45,11.11,-93.16,14.53,-73.5,17.09,-59.83,-0.85,-46.15,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,3.42,-105.13,3.42,-47.01,5.13,-53.85],[-6.84,-82.05,-11.11,-74.36,-8.55,-93.16,10.26,-93.16,14.53,-73.5,17.09,-59.83,-0.85,-46.15,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,3.42,-105.13,3.42,-47.01,4.27,-53.85],[-7.69,-82.05,-11.11,-74.36,-9.4,-94.02,10.26,-93.16,14.53,-73.5,17.09,-59.83,-0.85,-46.15,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,3.42,-105.13,2.56,-47.01,4.27,-53.85],[-7.69,-82.91,-10.26,-75.21,-11.97,-95.73,10.26,-93.16,14.53,-73.5,17.09,-59.83,-0.85,-46.15,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,3.42,-105.13,2.56,-47.01,4.27,-53.85],[-7.69,-83.76,-10.26,-76.07,-14.53,-98.29,10.26,-93.16,14.53,-73.5,17.09,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,3.42,-105.13,2.56,-47.01,4.27,-53.85],[-7.73,-84.44,-9.9,-76.65,-16.71,-100.15,10.56,-93.42,14.34,-73.52,16.96,-59.81,-1.14,-46.68,-5.83,-31.51,-7.88,-17.51,9.63,-3.5,7.03,-48.14,7.01,-31.8,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,3.35,-104.99,2.95,-47.41,4.42,-54.26]]}},"E_reach":{"origin":[-65.46653,-190.65279],"scale":0.51388889,"size":[256,386],"patch":[93,71,163,263],"frames":35,"cols":7,"a":{"near_shoulder":[-9.967,-84.278],"near_elbow":[6.992,-82.736],"near_wrist":[36.283,-86.847],"far_shoulder":[10.797,-93.375],"far_elbow":[14.298,-73.533],"far_wrist":[16.924,-59.819],"near_hip":[-1.167,-46.688],"near_knee":[-5.836,-31.514],"near_ankle":[-7.879,-17.508],"near_toe":[9.629,-3.502],"far_hip":[7.003,-48.147],"far_knee":[7.003,-31.806],"far_ankle":[7.879,-21.009],"far_toe":[18.967,-10.213],"near_ground":[-1.459,0.0],"far_ground":[14.59,-6.711],"neck":[4.377,-104.756],"pelvis":[2.918,-47.417],"bag":[4.377,-54.274]},"b":{"near_shoulder":[-10.11,-84.228],"near_elbow":[2.868,-81.293],"near_wrist":[15.728,-79.653],"far_shoulder":[4.343,-91.117],"far_elbow":[7.482,-71.147],"far_wrist":[13.335,-58.562],"near_hip":[-1.224,-46.668],"near_knee":[-5.837,-31.514],"near_ankle":[-7.879,-17.508],"near_toe":[9.629,-3.502],"far_hip":[6.616,-48.011],"far_knee":[6.966,-31.793],"far_ankle":[7.873,-21.007],"far_toe":[18.965,-10.212],"near_ground":[-1.459,0.0],"far_ground":[14.589,-6.711],"neck":[2.283,-104.023],"pelvis":[2.743,-47.356],"bag":[3.874,-54.098]},"entry":{"frames":19,"cols":5,"size":[131,224],"scale":0.8547008547008548,"origin":[-62.3931623931624,-187.17948717948718],"split":7,"home":0.9117647058823529,"idle":{"near_shoulder":[-7.587,-90.749],"near_elbow":[-7.587,-70.323],"near_wrist":[-7.587,-56.317],"far_shoulder":[10.797,-93.375],"far_elbow":[14.298,-73.533],"far_wrist":[16.924,-59.819],"near_hip":[-1.167,-46.688],"near_knee":[-5.836,-31.514],"near_ankle":[-7.879,-17.508],"near_toe":[9.629,-3.502],"far_hip":[7.003,-48.147],"far_knee":[7.003,-31.806],"far_ankle":[7.879,-21.009],"far_toe":[18.967,-10.213],"near_ground":[-1.459,0.0],"far_ground":[14.59,-6.711],"neck":[4.377,-104.756],"pelvis":[2.918,-47.417],"bag":[4.377,-54.274]},"prep":{"near_shoulder":[-11.251,-81.194],"near_elbow":[-11.765,-67.319],"near_wrist":[9.818,-77.083],"far_shoulder":[10.797,-93.375],"far_elbow":[14.298,-73.533],"far_wrist":[16.924,-59.819],"near_hip":[-1.167,-46.688],"near_knee":[-5.836,-31.514],"near_ankle":[-7.879,-17.508],"near_toe":[9.629,-3.502],"far_hip":[7.003,-48.147],"far_knee":[7.003,-31.806],"far_ankle":[7.879,-21.009],"far_toe":[18.967,-10.213],"near_ground":[-1.459,0.0],"far_ground":[14.59,-6.711],"neck":[4.377,-104.756],"pelvis":[2.918,-47.417],"bag":[4.377,-54.274]},"hold":{"near_shoulder":[-10.097,-84.232],"near_elbow":[3.232,-81.42],"near_wrist":[17.542,-80.288],"far_shoulder":[4.912,-91.316],"far_elbow":[8.083,-71.358],"far_wrist":[13.652,-58.673],"near_hip":[-1.219,-46.67],"near_knee":[-5.837,-31.514],"near_ankle":[-7.879,-17.508],"near_toe":[9.629,-3.502],"far_hip":[6.65,-48.023],"far_knee":[6.969,-31.794],"far_ankle":[7.874,-21.007],"far_toe":[18.965,-10.212],"near_ground":[-1.459,0.0],"far_ground":[14.589,-6.711],"neck":[2.468,-104.088],"pelvis":[2.758,-47.361],"bag":[3.918,-54.114]},"names":["near_shoulder","near_elbow","near_wrist","far_shoulder","far_elbow","far_wrist","near_hip","near_knee","near_ankle","near_toe","far_hip","far_knee","far_ankle","far_toe","near_ground","far_ground","neck","pelvis","bag"],"track":[[-7.59,-90.75,-7.59,-70.32,-7.59,-56.32,10.8,-93.38,14.3,-73.53,16.92,-59.82,-1.17,-46.69,-5.84,-31.51,-7.88,-17.51,9.63,-3.5,7.0,-48.15,7.0,-31.81,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,4.38,-104.76,2.92,-47.42,4.38,-54.27],[-7.69,-89.74,-8.55,-70.09,-5.13,-58.97,11.11,-93.16,14.53,-73.5,17.09,-59.83,0.0,-47.86,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,4.27,-104.27,3.42,-47.86,5.13,-55.56],[-8.55,-88.03,-9.4,-69.23,-3.42,-61.54,11.11,-93.16,14.53,-73.5,17.09,-59.83,0.0,-47.86,-5.98,-30.77,-7.69,-17.09,9.4,-3.42,7.69,-48.72,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,3.42,-104.27,4.27,-48.72,6.84,-56.41],[-8.55,-87.18,-9.4,-68.38,-1.71,-63.25,11.11,-93.16,14.53,-73.5,17.09,-59.83,0.85,-48.72,-5.98,-30.77,-7.69,-17.09,9.4,-3.42,7.69,-48.72,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,3.42,-104.27,4.27,-48.72,7.69,-58.12],[-9.4,-85.47,-10.26,-69.23,3.42,-70.09,11.11,-93.16,11.11,-69.23,17.09,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,5.13,-105.13,2.56,-47.01,4.27,-53.85],[-10.26,-83.76,-10.26,-68.38,5.98,-72.65,11.11,-93.16,11.97,-70.94,17.09,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,5.13,-105.13,2.56,-47.01,4.27,-53.85],[-11.11,-82.91,-11.11,-67.52,7.69,-74.36,11.11,-93.16,12.82,-71.79,17.09,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,4.27,-105.13,2.56,-47.01,4.27,-54.7],[-11.25,-81.19,-11.77,-67.32,9.82,-77.08,10.8,-93.38,14.3,-73.53,16.92,-59.82,-1.17,-46.69,-5.84,-31.51,-7.88,-17.51,9.63,-3.5,7.0,-48.15,7.0,-31.81,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,4.38,-104.76,2.92,-47.42,4.38,-54.27],[-11.11,-81.2,-10.26,-68.38,10.26,-76.92,10.26,-93.16,14.53,-73.5,16.24,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,4.27,-105.13,3.42,-47.86,4.27,-54.7],[-11.11,-82.05,-9.4,-70.09,10.26,-77.78,10.26,-93.16,14.53,-73.5,16.24,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,4.27,-105.13,3.42,-47.86,4.27,-54.7],[-11.11,-82.05,-7.69,-70.94,11.11,-77.78,9.4,-93.16,14.53,-73.5,15.38,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,4.27,-105.13,3.42,-47.86,5.13,-54.7],[-11.11,-82.05,-6.84,-71.79,11.11,-77.78,9.4,-92.31,14.53,-73.5,15.38,-58.97,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,4.27,-105.13,3.42,-47.86,5.13,-54.7],[-10.26,-82.05,-5.98,-72.65,11.11,-77.78,8.55,-92.31,14.53,-73.5,14.53,-58.97,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,4.27,-105.13,3.42,-47.86,5.13,-55.56],[-11.11,-82.91,-0.85,-76.92,15.38,-79.49,6.84,-91.45,7.69,-70.09,16.24,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,2.56,-104.27,2.56,-47.01,4.27,-53.85],[-10.26,-82.91,0.0,-77.78,15.38,-79.49,5.98,-91.45,7.69,-70.09,15.38,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,2.56,-104.27,2.56,-47.01,5.13,-54.7],[-10.26,-83.76,0.85,-78.63,16.24,-79.49,5.98,-91.45,7.69,-70.09,15.38,-58.97,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,2.56,-104.27,2.56,-47.01,4.27,-54.7],[-10.26,-83.76,1.71,-79.49,16.24,-79.49,5.13,-91.45,7.69,-70.94,14.53,-58.97,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,2.56,-104.27,2.56,-47.01,4.27,-54.7],[-10.26,-83.76,2.56,-80.34,17.09,-80.34,5.13,-91.45,7.69,-70.94,14.53,-58.97,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,2.56,-104.27,2.56,-47.01,4.27,-53.85],[-10.1,-84.23,3.23,-81.42,17.54,-80.29,4.91,-91.32,8.08,-71.36,13.65,-58.67,-1.22,-46.67,-5.84,-31.51,-7.88,-17.51,9.63,-3.5,6.65,-48.02,6.97,-31.79,7.87,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,2.47,-104.09,2.76,-47.36,3.92,-54.11]]}},"E_read":{"origin":[-67.16434,-190.62155],"scale":0.51104972,"size":[249,388],"patch":[0,0,249,309],"frames":35,"cols":7,"a":{"near_shoulder":[-7.121,-91.608],"near_elbow":[-8.95,-71.894],"near_wrist":[10.981,-74.961],"far_shoulder":[11.263,-94.234],"far_elbow":[32.445,-71.383],"far_wrist":[29.379,-71.894],"near_hip":[-0.713,-47.525],"near_knee":[-5.836,-31.514],"near_ankle":[-7.879,-17.508],"near_toe":[9.629,-3.502],"far_hip":[7.469,-49.005],"far_knee":[7.003,-31.806],"far_ankle":[7.879,-21.009],"far_toe":[18.967,-10.213],"near_ground":[-1.459,0.0],"far_ground":[14.59,-6.711],"neck":[4.81,-105.581],"pelvis":[3.381,-48.271],"bag":[4.843,-55.133]},"b":{"near_shoulder":[-9.917,-86.456],"near_elbow":[-11.746,-66.743],"near_wrist":[8.185,-69.809],"far_shoulder":[8.466,-89.083],"far_elbow":[29.649,-66.232],"far_wrist":[26.583,-66.743],"near_hip":[-3.439,-42.502],"near_knee":[-5.836,-31.514],"near_ankle":[-7.879,-17.508],"near_toe":[9.629,-3.502],"far_hip":[4.673,-43.854],"far_knee":[7.003,-31.806],"far_ankle":[7.879,-21.009],"far_toe":[18.967,-10.213],"near_ground":[-1.459,0.0],"far_ground":[14.59,-6.711],"neck":[2.213,-100.627],"pelvis":[0.6,-43.148],"bag":[2.047,-49.982]},"entry":{"frames":19,"cols":5,"size":[138,224],"scale":0.8547008547008548,"origin":[-63.24786324786325,-187.17948717948718],"split":7,"home":0.7352941176470589,"idle":{"near_shoulder":[-7.587,-90.749],"near_elbow":[-7.587,-70.323],"near_wrist":[-7.587,-56.317],"far_shoulder":[10.797,-93.375],"far_elbow":[14.298,-73.533],"far_wrist":[16.924,-59.819],"near_hip":[-1.167,-46.688],"near_knee":[-5.836,-31.514],"near_ankle":[-7.879,-17.508],"near_toe":[9.629,-3.502],"far_hip":[7.003,-48.147],"far_knee":[7.003,-31.806],"far_ankle":[7.879,-21.009],"far_toe":[18.967,-10.213],"near_ground":[-1.459,0.0],"far_ground":[14.59,-6.711],"neck":[4.377,-104.756],"pelvis":[2.918,-47.417],"bag":[4.377,-54.274]},"prep":{"near_shoulder":[-11.251,-81.194],"near_elbow":[-11.765,-67.319],"near_wrist":[9.818,-77.083],"far_shoulder":[10.797,-93.375],"far_elbow":[14.298,-73.533],"far_wrist":[16.924,-59.819],"near_hip":[-1.167,-46.688],"near_knee":[-5.836,-31.514],"near_ankle":[-7.879,-17.508],"near_toe":[9.629,-3.502],"far_hip":[7.003,-48.147],"far_knee":[7.003,-31.806],"far_ankle":[7.879,-21.009],"far_toe":[18.967,-10.213],"near_ground":[-1.459,0.0],"far_ground":[14.59,-6.711],"neck":[4.377,-104.756],"pelvis":[2.918,-47.417],"bag":[4.377,-54.274]},"hold":{"near_shoulder":[-9.177,-87.82],"near_elbow":[-11.006,-68.106],"near_wrist":[8.925,-71.173],"far_shoulder":[9.206,-90.447],"far_elbow":[30.389,-67.596],"far_wrist":[27.323,-68.106],"near_hip":[-2.717,-43.832],"near_knee":[-5.836,-31.514],"near_ankle":[-7.879,-17.508],"near_toe":[9.629,-3.502],"far_hip":[5.413,-45.217],"far_knee":[7.003,-31.806],"far_ankle":[7.879,-21.009],"far_toe":[18.967,-10.213],"near_ground":[-1.459,0.0],"far_ground":[14.59,-6.711],"neck":[2.9,-101.938],"pelvis":[1.336,-44.504],"bag":[2.787,-51.345]},"names":["near_shoulder","near_elbow","near_wrist","far_shoulder","far_elbow","far_wrist","near_hip","near_knee","near_ankle","near_toe","far_hip","far_knee","far_ankle","far_toe","near_ground","far_ground","neck","pelvis","bag"],"track":[[-7.59,-90.75,-7.59,-70.32,-7.59,-56.32,10.8,-93.38,14.3,-73.53,16.92,-59.82,-1.17,-46.69,-5.84,-31.51,-7.88,-17.51,9.63,-3.5,7.0,-48.15,7.0,-31.81,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,4.38,-104.76,2.92,-47.42,4.38,-54.27],[-7.69,-89.74,-8.55,-70.09,-5.13,-58.97,11.11,-93.16,14.53,-73.5,17.09,-59.83,0.0,-47.86,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,4.27,-104.27,3.42,-47.86,5.13,-55.56],[-8.55,-88.03,-9.4,-69.23,-3.42,-61.54,11.11,-93.16,14.53,-73.5,17.09,-59.83,0.0,-47.86,-5.98,-30.77,-7.69,-17.09,9.4,-3.42,7.69,-48.72,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,3.42,-104.27,4.27,-48.72,6.84,-56.41],[-8.55,-87.18,-9.4,-68.38,-1.71,-63.25,11.11,-93.16,14.53,-73.5,17.09,-59.83,0.85,-48.72,-5.98,-30.77,-7.69,-17.09,9.4,-3.42,7.69,-48.72,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,3.42,-104.27,4.27,-48.72,7.69,-58.12],[-9.4,-85.47,-10.26,-69.23,3.42,-70.09,11.11,-93.16,11.11,-69.23,17.09,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,5.13,-105.13,2.56,-47.01,4.27,-53.85],[-10.26,-83.76,-10.26,-68.38,5.98,-72.65,11.11,-93.16,11.97,-70.94,17.09,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,5.13,-105.13,2.56,-47.01,4.27,-53.85],[-11.11,-82.91,-11.11,-67.52,7.69,-74.36,11.11,-93.16,12.82,-71.79,17.09,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,4.27,-105.13,2.56,-47.01,4.27,-54.7],[-11.25,-81.19,-11.77,-67.32,9.82,-77.08,10.8,-93.38,14.3,-73.53,16.92,-59.82,-1.17,-46.69,-5.84,-31.51,-7.88,-17.51,9.63,-3.5,7.0,-48.15,7.0,-31.81,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,4.38,-104.76,2.92,-47.42,4.38,-54.27],[-11.25,-81.19,-11.77,-67.32,9.82,-77.08,10.8,-93.38,14.3,-73.53,16.92,-59.82,-1.17,-46.69,-5.84,-31.51,-7.88,-17.51,9.63,-3.5,7.0,-48.15,7.0,-31.81,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,4.38,-104.76,2.92,-47.42,4.38,-54.27],[-11.25,-81.19,-11.77,-67.32,9.82,-77.08,10.8,-93.38,14.3,-73.53,16.92,-59.82,-1.17,-46.69,-5.84,-31.51,-7.88,-17.51,9.63,-3.5,7.0,-48.15,7.0,-31.81,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,4.38,-104.76,2.92,-47.42,4.38,-54.27],[-11.25,-81.19,-11.77,-67.32,9.82,-77.08,10.8,-93.38,14.3,-73.53,16.92,-59.82,-1.17,-46.69,-5.84,-31.51,-7.88,-17.51,9.63,-3.5,7.0,-48.15,7.0,-31.81,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,4.38,-104.76,2.92,-47.42,4.38,-54.27],[-11.25,-81.19,-11.77,-67.32,9.82,-77.08,10.8,-93.38,14.3,-73.53,16.92,-59.82,-1.17,-46.69,-5.84,-31.51,-7.88,-17.51,9.63,-3.5,7.0,-48.15,7.0,-31.81,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,4.38,-104.76,2.92,-47.42,4.38,-54.27],[-11.25,-81.19,-11.77,-67.32,9.82,-77.08,10.8,-93.38,14.3,-73.53,16.92,-59.82,-1.17,-46.69,-5.84,-31.51,-7.88,-17.51,9.63,-3.5,7.0,-48.15,7.0,-31.81,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,4.38,-104.76,2.92,-47.42,4.38,-54.27],[-9.18,-85.26,-11.01,-65.49,8.93,-68.55,9.21,-88.06,30.39,-64.98,27.32,-65.49,-2.72,-41.48,-5.84,-30.67,-7.88,-17.51,9.63,-3.5,5.41,-42.76,7.0,-30.93,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,2.9,-101.02,1.34,-42.1,2.79,-48.73],[-9.18,-85.77,-11.01,-66.01,8.93,-69.08,9.21,-88.53,30.39,-65.5,27.32,-66.01,-2.72,-41.95,-5.84,-30.84,-7.88,-17.51,9.63,-3.5,5.41,-43.25,7.0,-31.1,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,2.9,-101.21,1.34,-42.58,2.79,-49.25],[-9.18,-86.28,-11.01,-66.54,8.93,-69.6,9.21,-89.01,30.39,-66.02,27.32,-66.54,-2.72,-42.42,-5.84,-31.01,-7.88,-17.51,9.63,-3.5,5.41,-43.74,7.0,-31.28,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,2.9,-101.39,1.34,-43.06,2.79,-49.77],[-9.18,-86.79,-11.01,-67.06,8.93,-70.13,9.21,-89.49,30.39,-66.55,27.32,-67.06,-2.72,-42.89,-5.84,-31.18,-7.88,-17.51,9.63,-3.5,5.41,-44.23,7.0,-31.45,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,2.9,-101.57,1.34,-43.54,2.79,-50.3],[-9.18,-87.31,-11.01,-67.58,8.93,-70.65,9.21,-89.97,30.39,-67.07,27.32,-67.58,-2.72,-43.36,-5.84,-31.35,-7.88,-17.51,9.63,-3.5,5.41,-44.73,7.0,-31.63,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,2.9,-101.76,1.34,-44.02,2.79,-50.82],[-9.18,-87.82,-11.01,-68.11,8.93,-71.17,9.21,-90.45,30.39,-67.6,27.32,-68.11,-2.72,-43.83,-5.84,-31.51,-7.88,-17.51,9.63,-3.5,5.41,-45.22,7.0,-31.81,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,2.9,-101.94,1.34,-44.5,2.79,-51.35]]},"page":[[[38.577999114990234,-97.95800018310547],[50.81700134277344,-105.57599639892578],[22.224000930786133,-102.0459976196289]],[[35.78200149536133,-92.80699920654297],[48.17599868774414,-100.70999908447266],[19.42799949645996,-96.8949966430664]]]},"E_carry":{"origin":[-67.16434,-190.62155],"scale":0.51104972,"size":[249,388],"patch":[41,154,208,155],"frames":35,"cols":7,"a":{"near_shoulder":[-7.121,-91.73],"near_elbow":[-8.95,-72.017],"near_wrist":[10.981,-75.083],"far_shoulder":[11.263,-94.357],"far_elbow":[32.445,-71.506],"far_wrist":[29.379,-72.017],"near_hip":[-0.713,-47.644],"near_knee":[-5.836,-31.514],"near_ankle":[-7.879,-17.508],"near_toe":[9.629,-3.502],"far_hip":[7.469,-49.128],"far_knee":[7.003,-31.806],"far_ankle":[7.879,-21.009],"far_toe":[18.967,-10.213],"near_ground":[-1.459,0.0],"far_ground":[14.59,-6.711],"neck":[4.818,-105.683],"pelvis":[3.381,-48.393],"bag":[4.843,-55.256]},"b":{"near_shoulder":[-9.917,-85.843],"near_elbow":[-11.746,-66.13],"near_wrist":[8.185,-69.196],"far_shoulder":[8.466,-88.469],"far_elbow":[29.649,-65.619],"far_wrist":[26.583,-66.13],"near_hip":[-3.439,-41.905],"near_knee":[-5.836,-31.514],"near_ankle":[-7.879,-17.508],"near_toe":[9.629,-3.502],"far_hip":[4.673,-43.241],"far_knee":[7.003,-31.806],"far_ankle":[7.879,-21.009],"far_toe":[18.967,-10.213],"near_ground":[-1.459,0.0],"far_ground":[14.59,-6.711],"neck":[2.173,-100.116],"pelvis":[0.6,-42.538],"bag":[2.047,-49.368]},"entry":{"frames":19,"cols":5,"size":[140,224],"scale":0.8547008547008548,"origin":[-63.24786324786325,-187.17948717948718],"split":7,"home":0.7647058823529411,"idle":{"near_shoulder":[-7.587,-90.749],"near_elbow":[-7.587,-70.323],"near_wrist":[-7.587,-56.317],"far_shoulder":[10.797,-93.375],"far_elbow":[14.298,-73.533],"far_wrist":[16.924,-59.819],"near_hip":[-1.167,-46.688],"near_knee":[-5.836,-31.514],"near_ankle":[-7.879,-17.508],"near_toe":[9.629,-3.502],"far_hip":[7.003,-48.147],"far_knee":[7.003,-31.806],"far_ankle":[7.879,-21.009],"far_toe":[18.967,-10.213],"near_ground":[-1.459,0.0],"far_ground":[14.59,-6.711],"neck":[4.377,-104.756],"pelvis":[2.918,-47.417],"bag":[4.377,-54.274]},"prep":{"near_shoulder":[-11.251,-81.194],"near_elbow":[-11.765,-67.319],"near_wrist":[9.818,-77.083],"far_shoulder":[10.797,-93.375],"far_elbow":[14.298,-73.533],"far_wrist":[16.924,-59.819],"near_hip":[-1.167,-46.688],"near_knee":[-5.836,-31.514],"near_ankle":[-7.879,-17.508],"near_toe":[9.629,-3.502],"far_hip":[7.003,-48.147],"far_knee":[7.003,-31.806],"far_ankle":[7.879,-21.009],"far_toe":[18.967,-10.213],"near_ground":[-1.459,0.0],"far_ground":[14.59,-6.711],"neck":[4.377,-104.756],"pelvis":[2.918,-47.417],"bag":[4.377,-54.274]},"hold":{"near_shoulder":[-9.259,-87.228],"near_elbow":[-11.088,-67.515],"near_wrist":[8.843,-70.581],"far_shoulder":[9.124,-89.854],"far_elbow":[30.307,-67.004],"far_wrist":[27.241,-67.515],"near_hip":[-2.798,-43.255],"near_knee":[-5.836,-31.514],"near_ankle":[-7.879,-17.508],"near_toe":[9.629,-3.502],"far_hip":[5.331,-44.626],"far_knee":[7.003,-31.806],"far_ankle":[7.879,-21.009],"far_toe":[18.967,-10.213],"near_ground":[-1.459,0.0],"far_ground":[14.59,-6.711],"neck":[2.795,-101.426],"pelvis":[1.254,-43.916],"bag":[2.705,-50.753]},"names":["near_shoulder","near_elbow","near_wrist","far_shoulder","far_elbow","far_wrist","near_hip","near_knee","near_ankle","near_toe","far_hip","far_knee","far_ankle","far_toe","near_ground","far_ground","neck","pelvis","bag"],"track":[[-7.59,-90.75,-7.59,-70.32,-7.59,-56.32,10.8,-93.38,14.3,-73.53,16.92,-59.82,-1.17,-46.69,-5.84,-31.51,-7.88,-17.51,9.63,-3.5,7.0,-48.15,7.0,-31.81,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,4.38,-104.76,2.92,-47.42,4.38,-54.27],[-7.69,-89.74,-8.55,-70.09,-5.13,-58.97,11.11,-93.16,14.53,-73.5,17.09,-59.83,0.0,-47.86,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,4.27,-104.27,3.42,-47.86,5.13,-55.56],[-8.55,-88.03,-9.4,-69.23,-3.42,-61.54,11.11,-93.16,14.53,-73.5,17.09,-59.83,0.0,-47.86,-5.98,-30.77,-7.69,-17.09,9.4,-3.42,7.69,-48.72,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,3.42,-104.27,4.27,-48.72,6.84,-56.41],[-8.55,-87.18,-9.4,-68.38,-1.71,-63.25,11.11,-93.16,14.53,-73.5,17.09,-59.83,0.85,-48.72,-5.98,-30.77,-7.69,-17.09,9.4,-3.42,7.69,-48.72,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,3.42,-104.27,4.27,-48.72,7.69,-58.12],[-9.4,-85.47,-10.26,-69.23,3.42,-70.09,11.11,-93.16,11.11,-69.23,17.09,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,5.13,-105.13,2.56,-47.01,4.27,-53.85],[-10.26,-83.76,-10.26,-68.38,5.98,-72.65,11.11,-93.16,11.97,-70.94,17.09,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,5.13,-105.13,2.56,-47.01,4.27,-53.85],[-11.11,-82.91,-11.11,-67.52,7.69,-74.36,11.11,-93.16,12.82,-71.79,17.09,-59.83,-0.85,-47.01,-5.98,-31.62,-7.69,-17.09,9.4,-3.42,6.84,-47.86,6.84,-31.62,7.69,-21.37,18.8,-10.26,-1.71,0.0,14.53,-6.84,4.27,-105.13,2.56,-47.01,4.27,-54.7],[-11.25,-81.19,-11.77,-67.32,9.82,-77.08,10.8,-93.38,14.3,-73.53,16.92,-59.82,-1.17,-46.69,-5.84,-31.51,-7.88,-17.51,9.63,-3.5,7.0,-48.15,7.0,-31.81,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,4.38,-104.76,2.92,-47.42,4.38,-54.27],[-11.25,-81.19,-11.77,-67.32,9.82,-77.08,10.8,-93.38,14.3,-73.53,16.92,-59.82,-1.17,-46.69,-5.84,-31.51,-7.88,-17.51,9.63,-3.5,7.0,-48.15,7.0,-31.81,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,4.38,-104.76,2.92,-47.42,4.38,-54.27],[-11.25,-81.19,-11.77,-67.32,9.82,-77.08,10.8,-93.38,14.3,-73.53,16.92,-59.82,-1.17,-46.69,-5.84,-31.51,-7.88,-17.51,9.63,-3.5,7.0,-48.15,7.0,-31.81,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,4.38,-104.76,2.92,-47.42,4.38,-54.27],[-11.25,-81.19,-11.77,-67.32,9.82,-77.08,10.8,-93.38,14.3,-73.53,16.92,-59.82,-1.17,-46.69,-5.84,-31.51,-7.88,-17.51,9.63,-3.5,7.0,-48.15,7.0,-31.81,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,4.38,-104.76,2.92,-47.42,4.38,-54.27],[-11.25,-81.19,-11.77,-67.32,9.82,-77.08,10.8,-93.38,14.3,-73.53,16.92,-59.82,-1.17,-46.69,-5.84,-31.51,-7.88,-17.51,9.63,-3.5,7.0,-48.15,7.0,-31.81,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,4.38,-104.76,2.92,-47.42,4.38,-54.27],[-11.25,-81.19,-11.77,-67.32,9.82,-77.08,10.8,-93.38,14.3,-73.53,16.92,-59.82,-1.17,-46.69,-5.84,-31.51,-7.88,-17.51,9.63,-3.5,7.0,-48.15,7.0,-31.81,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,4.38,-104.76,2.92,-47.42,4.38,-54.27],[-9.26,-84.64,-11.09,-64.9,8.84,-67.96,9.12,-87.42,30.31,-64.39,27.24,-64.9,-2.8,-40.95,-5.84,-30.67,-7.88,-17.51,9.63,-3.5,5.33,-42.21,7.0,-30.93,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,2.8,-100.44,1.25,-41.56,2.7,-48.14],[-9.26,-85.16,-11.09,-65.42,8.84,-68.49,9.12,-87.9,30.31,-64.91,27.24,-65.42,-2.8,-41.41,-5.84,-30.84,-7.88,-17.51,9.63,-3.5,5.33,-42.69,7.0,-31.1,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,2.8,-100.64,1.25,-42.03,2.7,-48.66],[-9.26,-85.68,-11.09,-65.94,8.84,-69.01,9.12,-88.39,30.31,-65.43,27.24,-65.94,-2.8,-41.87,-5.84,-31.01,-7.88,-17.51,9.63,-3.5,5.33,-43.18,7.0,-31.28,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,2.8,-100.84,1.25,-42.5,2.7,-49.18],[-9.26,-86.19,-11.09,-66.47,8.84,-69.53,9.12,-88.88,30.31,-65.96,27.24,-66.47,-2.8,-42.34,-5.84,-31.18,-7.88,-17.51,9.63,-3.5,5.33,-43.66,7.0,-31.45,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,2.8,-101.03,1.25,-42.97,2.7,-49.71],[-9.26,-86.71,-11.09,-66.99,8.84,-70.06,9.12,-89.37,30.31,-66.48,27.24,-66.99,-2.8,-42.8,-5.84,-31.35,-7.88,-17.51,9.63,-3.5,5.33,-44.14,7.0,-31.63,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,2.8,-101.23,1.25,-43.44,2.7,-50.23],[-9.26,-87.23,-11.09,-67.52,8.84,-70.58,9.12,-89.85,30.31,-67.0,27.24,-67.52,-2.8,-43.26,-5.84,-31.51,-7.88,-17.51,9.63,-3.5,5.33,-44.63,7.0,-31.81,7.88,-21.01,18.97,-10.21,-1.46,0.0,14.59,-6.71,2.8,-101.43,1.25,-43.92,2.7,-50.75]]}},"NE_wave":{"origin":[-59.40845,-191.25351],"scale":0.52112676,"size":[240,381],"patch":[57,0,183,279],"frames":35,"cols":7,"a":{"near_shoulder":[13.241,-88.053],"near_elbow":[28.398,-96.997],"near_wrist":[37.521,-121.944],"far_shoulder":[-31.464,-87.352],"far_elbow":[-36.176,-67.059],"far_wrist":[-32.058,-57.353],"near_hip":[7.362,-45.586],"near_knee":[8.236,-28.529],"near_ankle":[7.941,-15.882],"near_toe":[25.588,-4.118],"far_hip":[-15.587,-45.588],"far_knee":[-17.647,-29.118],"far_ankle":[-18.235,-17.647],"far_toe":[-24.706,-5.294],"near_ground":[11.765,0.0],"far_ground":[-18.529,-2.941],"neck":[6.404,-104.989],"pelvis":[-4.114,-45.587],"bag":[6.194,-52.937]},"b":{"near_shoulder":[12.816,-88.088],"near_elbow":[29.968,-95.82],"near_wrist":[55.239,-113.606],"far_shoulder":[-31.477,-87.354],"far_elbow":[-36.177,-67.059],"far_wrist":[-32.06,-57.353],"near_hip":[7.344,-45.59],"near_knee":[8.234,-28.53],"near_ankle":[7.941,-15.882],"near_toe":[25.588,-4.118],"far_hip":[-15.59,-45.589],"far_knee":[-17.647,-29.118],"far_ankle":[-18.235,-17.647],"far_toe":[-24.706,-5.294],"near_ground":[11.765,0.0],"far_ground":[-18.529,-2.941],"neck":[5.949,-105.011],"pelvis":[-4.122,-45.589],"bag":[6.159,-52.945]},"entry":{"frames":19,"cols":5,"size":[135,224],"scale":0.8547008547008548,"origin":[-55.55555555555556,-188.03418803418805],"split":7,"home":0.35294117647058826,"idle":{"near_shoulder":[13.529,-91.176],"near_elbow":[17.647,-68.824],"near_wrist":[18.529,-54.706],"far_shoulder":[-31.471,-87.353],"far_elbow":[-36.176,-67.059],"far_wrist":[-32.059,-57.353],"near_hip":[7.353,-45.588],"near_knee":[8.235,-28.529],"near_ankle":[7.941,-15.882],"near_toe":[25.588,-4.118],"far_hip":[-15.588,-45.588],"far_knee":[-17.647,-29.118],"far_ankle":[-18.235,-17.647],"far_toe":[-24.706,-5.294],"near_ground":[11.765,0.0],"far_ground":[-18.529,-2.941],"neck":[6.176,-105.0],"pelvis":[-4.118,-45.588],"bag":[6.176,-52.941]},"prep":{"near_shoulder":[14.291,-81.587],"near_elbow":[24.684,-66.517],"near_wrist":[28.322,-78.989],"far_shoulder":[-31.471,-87.353],"far_elbow":[-36.176,-67.059],"far_wrist":[-32.059,-57.353],"near_hip":[7.353,-45.588],"near_knee":[8.235,-28.529],"near_ankle":[7.941,-15.882],"near_toe":[25.588,-4.118],"far_hip":[-15.588,-45.588],"far_knee":[-17.647,-29.118],"far_ankle":[-18.235,-17.647],"far_toe":[-24.706,-5.294],"near_ground":[11.765,0.0],"far_ground":[-18.529,-2.941],"neck":[6.176,-105.0],"pelvis":[-4.118,-45.588],"bag":[6.176,-52.941]},"hold":{"near_shoulder":[13.091,-88.065],"near_elbow":[28.952,-96.582],"near_wrist":[43.774,-119.001],"far_shoulder":[-31.469,-87.353],"far_elbow":[-36.176,-67.059],"far_wrist":[-32.059,-57.353],"near_hip":[7.356,-45.587],"near_knee":[8.235,-28.529],"near_ankle":[7.941,-15.882],"near_toe":[25.588,-4.118],"far_hip":[-15.588,-45.588],"far_knee":[-17.647,-29.118],"far_ankle":[-18.235,-17.647],"far_toe":[-24.706,-5.294],"near_ground":[11.765,0.0],"far_ground":[-18.529,-2.941],"neck":[6.243,-104.997],"pelvis":[-4.117,-45.588],"bag":[6.182,-52.94]},"names":["near_shoulder","near_elbow","near_wrist","far_shoulder","far_elbow","far_wrist","near_hip","near_knee","near_ankle","near_toe","far_hip","far_knee","far_ankle","far_toe","near_ground","far_ground","neck","pelvis","bag"],"track":[[13.53,-91.18,17.65,-68.82,18.53,-54.71,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,7.35,-45.59,8.24,-28.53,7.94,-15.88,25.59,-4.12,-15.59,-45.59,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.76,0.0,-18.53,-2.94,6.18,-105.0,-4.12,-45.59,6.18,-52.94],[13.68,-89.74,18.8,-68.38,19.66,-58.12,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-46.15,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[13.68,-88.89,19.66,-67.52,21.37,-60.68,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-46.15,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,6.84,-105.13,-4.27,-45.3,6.84,-52.99],[13.68,-88.03,19.66,-67.52,22.22,-62.39,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-46.15,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,6.84,-105.13,-4.27,-45.3,6.84,-52.99],[14.53,-85.47,21.37,-65.81,24.79,-71.79,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-46.15,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-54.7],[14.53,-84.62,22.22,-66.67,25.64,-73.5,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-46.15,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-53.85],[14.53,-82.91,23.93,-66.67,27.35,-76.07,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[14.29,-81.59,24.68,-66.52,28.32,-78.99,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,7.35,-45.59,8.24,-28.53,7.94,-15.88,25.59,-4.12,-15.59,-45.59,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.76,0.0,-18.53,-2.94,6.18,-105.0,-4.12,-45.59,6.18,-52.94],[14.53,-82.05,24.79,-69.23,29.91,-82.05,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[13.68,-82.05,25.64,-72.65,30.77,-86.32,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[13.68,-82.91,25.64,-74.36,32.48,-89.74,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[13.68,-82.91,26.5,-76.92,33.33,-92.31,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[13.68,-83.76,26.5,-79.49,35.04,-95.73,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[13.68,-85.47,27.35,-83.76,37.61,-102.56,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,6.84,-105.13,-4.27,-45.3,5.98,-52.99],[13.68,-86.32,27.35,-86.32,38.46,-105.13,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,6.84,-105.13,-4.27,-45.3,5.98,-52.99],[13.68,-86.32,28.21,-88.89,40.17,-108.55,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,6.84,-105.13,-4.27,-45.3,5.98,-52.99],[12.82,-87.18,28.21,-90.6,41.03,-111.97,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[12.82,-88.03,29.06,-94.02,42.74,-115.38,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[13.09,-88.07,28.95,-96.58,43.77,-119.0,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,7.36,-45.59,8.24,-28.53,7.94,-15.88,25.59,-4.12,-15.59,-45.59,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.77,0.0,-18.53,-2.94,6.24,-105.0,-4.12,-45.59,6.18,-52.94]]}},"NE_reach":{"origin":[-59.14788,-191.25351],"scale":0.52112676,"size":[283,381],"patch":[122,54,161,240],"frames":35,"cols":7,"a":{"near_shoulder":[11.204,-85.986],"near_elbow":[31.007,-86.507],"near_wrist":[58.106,-95.887],"far_shoulder":[-31.471,-87.353],"far_elbow":[-36.176,-67.059],"far_wrist":[-32.059,-57.353],"near_hip":[7.353,-45.588],"near_knee":[8.235,-28.529],"near_ankle":[7.941,-15.882],"near_toe":[25.588,-4.118],"far_hip":[-15.588,-45.588],"far_knee":[-17.647,-29.118],"far_ankle":[-18.235,-17.647],"far_toe":[-24.706,-5.294],"near_ground":[11.765,0.0],"far_ground":[-18.529,-2.941],"neck":[6.176,-105.0],"pelvis":[-4.118,-45.588],"bag":[6.176,-52.941]},"b":{"near_shoulder":[11.101,-85.952],"near_elbow":[26.831,-85.156],"near_wrist":[40.387,-90.155],"far_shoulder":[-31.471,-87.353],"far_elbow":[-36.176,-67.059],"far_wrist":[-32.059,-57.353],"near_hip":[7.353,-45.588],"near_knee":[8.235,-28.529],"near_ankle":[7.941,-15.882],"near_toe":[25.588,-4.118],"far_hip":[-15.588,-45.588],"far_knee":[-17.647,-29.118],"far_ankle":[-18.235,-17.647],"far_toe":[-24.706,-5.294],"near_ground":[11.765,0.0],"far_ground":[-18.529,-2.941],"neck":[6.141,-104.988],"pelvis":[-4.118,-45.588],"bag":[6.175,-52.941]},"entry":{"frames":19,"cols":5,"size":[151,224],"scale":0.8547008547008548,"origin":[-55.55555555555556,-188.03418803418805],"split":7,"home":0.9117647058823529,"idle":{"near_shoulder":[13.529,-91.176],"near_elbow":[17.647,-68.824],"near_wrist":[18.529,-54.706],"far_shoulder":[-31.471,-87.353],"far_elbow":[-36.176,-67.059],"far_wrist":[-32.059,-57.353],"near_hip":[7.353,-45.588],"near_knee":[8.235,-28.529],"near_ankle":[7.941,-15.882],"near_toe":[25.588,-4.118],"far_hip":[-15.588,-45.588],"far_knee":[-17.647,-29.118],"far_ankle":[-18.235,-17.647],"far_toe":[-24.706,-5.294],"near_ground":[11.765,0.0],"far_ground":[-18.529,-2.941],"neck":[6.176,-105.0],"pelvis":[-4.118,-45.588],"bag":[6.176,-52.941]},"prep":{"near_shoulder":[14.291,-81.587],"near_elbow":[24.684,-66.517],"near_wrist":[28.322,-78.989],"far_shoulder":[-31.471,-87.353],"far_elbow":[-36.176,-67.059],"far_wrist":[-32.059,-57.353],"near_hip":[7.353,-45.588],"near_knee":[8.235,-28.529],"near_ankle":[7.941,-15.882],"near_toe":[25.588,-4.118],"far_hip":[-15.588,-45.588],"far_knee":[-17.647,-29.118],"far_ankle":[-18.235,-17.647],"far_toe":[-24.706,-5.294],"near_ground":[11.765,0.0],"far_ground":[-18.529,-2.941],"neck":[6.176,-105.0],"pelvis":[-4.118,-45.588],"bag":[6.176,-52.941]},"hold":{"near_shoulder":[11.11,-85.955],"near_elbow":[27.199,-85.275],"near_wrist":[41.95,-90.661],"far_shoulder":[-31.471,-87.353],"far_elbow":[-36.176,-67.059],"far_wrist":[-32.059,-57.353],"near_hip":[7.353,-45.588],"near_knee":[8.235,-28.529],"near_ankle":[7.941,-15.882],"near_toe":[25.588,-4.118],"far_hip":[-15.588,-45.588],"far_knee":[-17.647,-29.118],"far_ankle":[-18.235,-17.647],"far_toe":[-24.706,-5.294],"near_ground":[11.765,0.0],"far_ground":[-18.529,-2.941],"neck":[6.144,-104.989],"pelvis":[-4.118,-45.588],"bag":[6.175,-52.941]},"names":["near_shoulder","near_elbow","near_wrist","far_shoulder","far_elbow","far_wrist","near_hip","near_knee","near_ankle","near_toe","far_hip","far_knee","far_ankle","far_toe","near_ground","far_ground","neck","pelvis","bag"],"track":[[13.53,-91.18,17.65,-68.82,18.53,-54.71,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,7.35,-45.59,8.24,-28.53,7.94,-15.88,25.59,-4.12,-15.59,-45.59,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.76,0.0,-18.53,-2.94,6.18,-105.0,-4.12,-45.59,6.18,-52.94],[13.68,-89.74,18.8,-68.38,19.66,-58.12,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-46.15,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[13.68,-88.89,19.66,-67.52,21.37,-60.68,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-46.15,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,6.84,-105.13,-4.27,-45.3,6.84,-52.99],[13.68,-88.03,19.66,-67.52,22.22,-62.39,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-46.15,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,6.84,-105.13,-4.27,-45.3,6.84,-52.99],[14.53,-85.47,21.37,-65.81,24.79,-71.79,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-46.15,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-54.7],[14.53,-84.62,22.22,-66.67,25.64,-73.5,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-46.15,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-53.85],[14.53,-82.91,23.93,-66.67,27.35,-76.07,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[14.29,-81.59,24.68,-66.52,28.32,-78.99,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,7.35,-45.59,8.24,-28.53,7.94,-15.88,25.59,-4.12,-15.59,-45.59,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.76,0.0,-18.53,-2.94,6.18,-105.0,-4.12,-45.59,6.18,-52.94],[13.68,-82.05,24.79,-68.38,29.06,-79.49,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[13.68,-82.05,25.64,-70.09,30.77,-81.2,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[13.68,-82.91,25.64,-71.79,31.62,-82.05,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[12.82,-82.91,25.64,-72.65,32.48,-82.91,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[12.82,-82.91,25.64,-74.36,34.19,-83.76,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-53.85],[11.97,-84.62,26.5,-77.78,35.9,-85.47,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[11.97,-84.62,26.5,-78.63,37.61,-86.32,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[11.97,-84.62,26.5,-80.34,38.46,-87.18,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[11.97,-85.47,26.5,-82.05,39.32,-88.03,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[11.11,-85.47,27.35,-83.76,41.03,-89.74,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[11.11,-85.96,27.2,-85.28,41.95,-90.66,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,7.35,-45.59,8.23,-28.53,7.94,-15.88,25.59,-4.12,-15.59,-45.59,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.76,0.0,-18.53,-2.94,6.14,-104.99,-4.12,-45.59,6.18,-52.94]]}},"NE_read":{"origin":[-58.53107,-191.27118],"scale":0.52259887,"size":[225,380],"patch":[0,0,225,301],"frames":35,"cols":7,"a":{"near_shoulder":[13.918,-92.054],"near_elbow":[22.338,-74.042],"near_wrist":[31.222,-76.655],"far_shoulder":[-31.471,-87.353],"far_elbow":[-36.176,-67.059],"far_wrist":[-32.059,-57.353],"near_hip":[7.669,-46.301],"near_knee":[8.235,-28.529],"near_ankle":[7.941,-15.882],"near_toe":[25.588,-4.118],"far_hip":[-15.577,-45.613],"far_knee":[-17.647,-29.118],"far_ankle":[-18.235,-17.647],"far_toe":[-24.706,-5.294],"near_ground":[11.765,0.0],"far_ground":[-18.529,-2.941],"neck":[6.565,-105.878],"pelvis":[-3.868,-46.152],"bag":[6.565,-53.819]},"b":{"near_shoulder":[11.585,-86.787],"near_elbow":[20.005,-68.774],"near_wrist":[28.889,-71.387],"far_shoulder":[-31.471,-87.353],"far_elbow":[-36.176,-67.059],"far_wrist":[-32.059,-57.353],"near_hip":[5.775,-42.024],"near_knee":[8.235,-28.529],"near_ankle":[7.941,-15.882],"near_toe":[25.588,-4.118],"far_hip":[-15.644,-45.463],"far_knee":[-17.647,-29.118],"far_ankle":[-18.235,-17.647],"far_toe":[-24.706,-5.294],"near_ground":[11.765,0.0],"far_ground":[-18.529,-2.941],"neck":[4.232,-100.61],"pelvis":[-5.367,-42.767],"bag":[4.232,-48.551]},"entry":{"frames":19,"cols":5,"size":[127,224],"scale":0.8547008547008548,"origin":[-54.700854700854705,-188.03418803418805],"split":7,"home":0.7352941176470589,"idle":{"near_shoulder":[13.529,-91.176],"near_elbow":[17.647,-68.824],"near_wrist":[18.529,-54.706],"far_shoulder":[-31.471,-87.353],"far_elbow":[-36.176,-67.059],"far_wrist":[-32.059,-57.353],"near_hip":[7.353,-45.588],"near_knee":[8.235,-28.529],"near_ankle":[7.941,-15.882],"near_toe":[25.588,-4.118],"far_hip":[-15.588,-45.588],"far_knee":[-17.647,-29.118],"far_ankle":[-18.235,-17.647],"far_toe":[-24.706,-5.294],"near_ground":[11.765,0.0],"far_ground":[-18.529,-2.941],"neck":[6.176,-105.0],"pelvis":[-4.118,-45.588],"bag":[6.176,-52.941]},"prep":{"near_shoulder":[14.291,-81.587],"near_elbow":[24.684,-66.517],"near_wrist":[28.322,-78.989],"far_shoulder":[-31.471,-87.353],"far_elbow":[-36.176,-67.059],"far_wrist":[-32.059,-57.353],"near_hip":[7.353,-45.588],"near_knee":[8.235,-28.529],"near_ankle":[7.941,-15.882],"near_toe":[25.588,-4.118],"far_hip":[-15.588,-45.588],"far_knee":[-17.647,-29.118],"far_ankle":[-18.235,-17.647],"far_toe":[-24.706,-5.294],"near_ground":[11.765,0.0],"far_ground":[-18.529,-2.941],"neck":[6.176,-105.0],"pelvis":[-4.118,-45.588],"bag":[6.176,-52.941]},"hold":{"near_shoulder":[12.203,-88.181],"near_elbow":[20.623,-70.168],"near_wrist":[29.507,-72.781],"far_shoulder":[-31.471,-87.353],"far_elbow":[-36.176,-67.059],"far_wrist":[-32.059,-57.353],"near_hip":[6.276,-43.156],"near_knee":[8.235,-28.529],"near_ankle":[7.941,-15.882],"near_toe":[25.588,-4.118],"far_hip":[-15.626,-45.503],"far_knee":[-17.647,-29.118],"far_ankle":[-18.235,-17.647],"far_toe":[-24.706,-5.294],"near_ground":[11.765,0.0],"far_ground":[-18.529,-2.941],"neck":[4.85,-102.004],"pelvis":[-4.97,-43.663],"bag":[4.85,-49.945]},"names":["near_shoulder","near_elbow","near_wrist","far_shoulder","far_elbow","far_wrist","near_hip","near_knee","near_ankle","near_toe","far_hip","far_knee","far_ankle","far_toe","near_ground","far_ground","neck","pelvis","bag"],"track":[[13.53,-91.18,17.65,-68.82,18.53,-54.71,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,7.35,-45.59,8.24,-28.53,7.94,-15.88,25.59,-4.12,-15.59,-45.59,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.76,0.0,-18.53,-2.94,6.18,-105.0,-4.12,-45.59,6.18,-52.94],[13.68,-89.74,18.8,-68.38,19.66,-58.12,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-46.15,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[13.68,-88.89,19.66,-67.52,21.37,-60.68,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-46.15,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,6.84,-105.13,-4.27,-45.3,6.84,-52.99],[13.68,-88.03,19.66,-67.52,22.22,-62.39,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-46.15,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,6.84,-105.13,-4.27,-45.3,6.84,-52.99],[14.53,-85.47,21.37,-65.81,24.79,-71.79,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-46.15,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-54.7],[14.53,-84.62,22.22,-66.67,25.64,-73.5,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-46.15,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-53.85],[14.53,-82.91,23.93,-66.67,27.35,-76.07,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[14.29,-81.59,24.68,-66.52,28.32,-78.99,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,7.35,-45.59,8.24,-28.53,7.94,-15.88,25.59,-4.12,-15.59,-45.59,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.76,0.0,-18.53,-2.94,6.18,-105.0,-4.12,-45.59,6.18,-52.94],[14.29,-81.59,24.68,-66.52,28.32,-78.99,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,7.35,-45.59,8.24,-28.53,7.94,-15.88,25.59,-4.12,-15.59,-45.59,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.76,0.0,-18.53,-2.94,6.18,-105.0,-4.12,-45.59,6.18,-52.94],[14.29,-81.59,24.68,-66.52,28.32,-78.99,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,7.35,-45.59,8.24,-28.53,7.94,-15.88,25.59,-4.12,-15.59,-45.59,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.76,0.0,-18.53,-2.94,6.18,-105.0,-4.12,-45.59,6.18,-52.94],[14.29,-81.59,24.68,-66.52,28.32,-78.99,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,7.35,-45.59,8.24,-28.53,7.94,-15.88,25.59,-4.12,-15.59,-45.59,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.76,0.0,-18.53,-2.94,6.18,-105.0,-4.12,-45.59,6.18,-52.94],[14.29,-81.59,24.68,-66.52,28.32,-78.99,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,7.35,-45.59,8.24,-28.53,7.94,-15.88,25.59,-4.12,-15.59,-45.59,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.76,0.0,-18.53,-2.94,6.18,-105.0,-4.12,-45.59,6.18,-52.94],[14.29,-81.59,24.68,-66.52,28.32,-78.99,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,7.35,-45.59,8.24,-28.53,7.94,-15.88,25.59,-4.12,-15.59,-45.59,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.76,0.0,-18.53,-2.94,6.18,-105.0,-4.12,-45.59,6.18,-52.94],[12.2,-85.64,20.62,-67.55,29.51,-70.16,-31.47,-84.77,-36.18,-64.44,-32.06,-54.73,6.28,-40.86,8.23,-28.04,7.94,-15.88,25.59,-4.12,-15.63,-43.02,-17.65,-28.57,-18.24,-17.65,-24.71,-5.29,11.77,0.0,-18.53,-2.94,4.85,-101.1,-4.97,-41.33,4.85,-47.33],[12.2,-86.14,20.62,-68.07,29.51,-70.69,-31.47,-85.29,-36.18,-64.96,-32.06,-55.26,6.28,-41.32,8.23,-28.14,7.94,-15.88,25.59,-4.12,-15.63,-43.52,-17.65,-28.68,-18.24,-17.65,-24.71,-5.29,11.77,0.0,-18.53,-2.94,4.85,-101.28,-4.97,-41.79,4.85,-47.85],[12.2,-86.65,20.62,-68.6,29.51,-71.21,-31.47,-85.8,-36.18,-65.49,-32.06,-55.78,6.28,-41.78,8.23,-28.24,7.94,-15.88,25.59,-4.12,-15.63,-44.02,-17.65,-28.79,-18.24,-17.65,-24.71,-5.29,11.77,0.0,-18.53,-2.94,4.85,-101.46,-4.97,-42.26,4.85,-48.37],[12.2,-87.16,20.62,-69.12,29.51,-71.73,-31.47,-86.32,-36.18,-66.01,-32.06,-56.31,6.28,-42.24,8.23,-28.33,7.94,-15.88,25.59,-4.12,-15.63,-44.51,-17.65,-28.9,-18.24,-17.65,-24.71,-5.29,11.77,0.0,-18.53,-2.94,4.85,-101.64,-4.97,-42.73,4.85,-48.9],[12.2,-87.67,20.62,-69.64,29.51,-72.26,-31.47,-86.84,-36.18,-66.54,-32.06,-56.83,6.28,-42.7,8.23,-28.43,7.94,-15.88,25.59,-4.12,-15.63,-45.01,-17.65,-29.01,-18.24,-17.65,-24.71,-5.29,11.77,0.0,-18.53,-2.94,4.85,-101.82,-4.97,-43.2,4.85,-49.42],[12.2,-88.18,20.62,-70.17,29.51,-72.78,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,6.28,-43.16,8.23,-28.53,7.94,-15.88,25.59,-4.12,-15.63,-45.5,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.77,0.0,-18.53,-2.94,4.85,-102.0,-4.97,-43.66,4.85,-49.95]]},"page":[[[36.97100067138672,-101.21700286865234],[50.55799865722656,-104.875],[22.33799934387207,-99.12699890136719]],[[34.63800048828125,-95.9489974975586],[48.224998474121094,-99.60700225830078],[20.0049991607666,-93.85900115966797]]]},"NE_carry":{"origin":[-58.53107,-191.27118],"scale":0.52259887,"size":[225,380],"patch":[78,149,147,152],"frames":35,"cols":7,"a":{"near_shoulder":[13.918,-92.18],"near_elbow":[22.338,-74.167],"near_wrist":[31.222,-76.78],"far_shoulder":[-31.471,-87.353],"far_elbow":[-36.176,-67.059],"far_wrist":[-32.059,-57.353],"near_hip":[7.669,-46.403],"near_knee":[8.235,-28.529],"near_ankle":[7.941,-15.882],"near_toe":[25.588,-4.118],"far_hip":[-15.577,-45.617],"far_knee":[-17.647,-29.118],"far_ankle":[-18.235,-17.647],"far_toe":[-24.706,-5.294],"near_ground":[11.765,0.0],"far_ground":[-18.529,-2.941],"neck":[6.565,-106.003],"pelvis":[-3.868,-46.233],"bag":[6.565,-53.945]},"b":{"near_shoulder":[11.585,-86.16],"near_elbow":[20.005,-68.147],"near_wrist":[28.889,-70.76],"far_shoulder":[-31.471,-87.353],"far_elbow":[-36.176,-67.059],"far_wrist":[-32.059,-57.353],"near_hip":[5.775,-41.515],"near_knee":[8.235,-28.529],"near_ankle":[7.941,-15.882],"near_toe":[25.588,-4.118],"far_hip":[-15.644,-45.445],"far_knee":[-17.647,-29.118],"far_ankle":[-18.235,-17.647],"far_toe":[-24.706,-5.294],"near_ground":[11.765,0.0],"far_ground":[-18.529,-2.941],"neck":[4.232,-99.983],"pelvis":[-5.367,-42.364],"bag":[4.232,-47.924]},"entry":{"frames":19,"cols":5,"size":[129,224],"scale":0.8547008547008548,"origin":[-54.700854700854705,-188.03418803418805],"split":7,"home":0.7647058823529411,"idle":{"near_shoulder":[13.529,-91.176],"near_elbow":[17.647,-68.824],"near_wrist":[18.529,-54.706],"far_shoulder":[-31.471,-87.353],"far_elbow":[-36.176,-67.059],"far_wrist":[-32.059,-57.353],"near_hip":[7.353,-45.588],"near_knee":[8.235,-28.529],"near_ankle":[7.941,-15.882],"near_toe":[25.588,-4.118],"far_hip":[-15.588,-45.588],"far_knee":[-17.647,-29.118],"far_ankle":[-18.235,-17.647],"far_toe":[-24.706,-5.294],"near_ground":[11.765,0.0],"far_ground":[-18.529,-2.941],"neck":[6.176,-105.0],"pelvis":[-4.118,-45.588],"bag":[6.176,-52.941]},"prep":{"near_shoulder":[14.291,-81.587],"near_elbow":[24.684,-66.517],"near_wrist":[28.322,-78.989],"far_shoulder":[-31.471,-87.353],"far_elbow":[-36.176,-67.059],"far_wrist":[-32.059,-57.353],"near_hip":[7.353,-45.588],"near_knee":[8.235,-28.529],"near_ankle":[7.941,-15.882],"near_toe":[25.588,-4.118],"far_hip":[-15.588,-45.588],"far_knee":[-17.647,-29.118],"far_ankle":[-18.235,-17.647],"far_toe":[-24.706,-5.294],"near_ground":[11.765,0.0],"far_ground":[-18.529,-2.941],"neck":[6.176,-105.0],"pelvis":[-4.118,-45.588],"bag":[6.176,-52.941]},"hold":{"near_shoulder":[12.134,-87.576],"near_elbow":[20.554,-69.563],"near_wrist":[29.438,-72.176],"far_shoulder":[-31.471,-87.353],"far_elbow":[-36.176,-67.059],"far_wrist":[-32.059,-57.353],"near_hip":[6.221,-42.665],"near_knee":[8.235,-28.529],"near_ankle":[7.941,-15.882],"near_toe":[25.588,-4.118],"far_hip":[-15.628,-45.485],"far_knee":[-17.647,-29.118],"far_ankle":[-18.235,-17.647],"far_toe":[-24.706,-5.294],"near_ground":[11.765,0.0],"far_ground":[-18.529,-2.941],"neck":[4.781,-101.399],"pelvis":[-5.014,-43.274],"bag":[4.781,-49.341]},"names":["near_shoulder","near_elbow","near_wrist","far_shoulder","far_elbow","far_wrist","near_hip","near_knee","near_ankle","near_toe","far_hip","far_knee","far_ankle","far_toe","near_ground","far_ground","neck","pelvis","bag"],"track":[[13.53,-91.18,17.65,-68.82,18.53,-54.71,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,7.35,-45.59,8.24,-28.53,7.94,-15.88,25.59,-4.12,-15.59,-45.59,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.76,0.0,-18.53,-2.94,6.18,-105.0,-4.12,-45.59,6.18,-52.94],[13.68,-89.74,18.8,-68.38,19.66,-58.12,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-46.15,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[13.68,-88.89,19.66,-67.52,21.37,-60.68,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-46.15,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,6.84,-105.13,-4.27,-45.3,6.84,-52.99],[13.68,-88.03,19.66,-67.52,22.22,-62.39,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-46.15,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,6.84,-105.13,-4.27,-45.3,6.84,-52.99],[14.53,-85.47,21.37,-65.81,24.79,-71.79,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-46.15,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-54.7],[14.53,-84.62,22.22,-66.67,25.64,-73.5,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-46.15,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-53.85],[14.53,-82.91,23.93,-66.67,27.35,-76.07,-31.62,-87.18,-35.9,-66.67,-32.48,-57.26,7.69,-45.3,8.55,-28.21,7.69,-16.24,25.64,-4.27,-15.38,-45.3,-17.95,-29.06,-17.95,-17.95,-24.79,-5.13,11.97,0.0,-18.8,-2.56,5.98,-105.13,-4.27,-45.3,5.98,-52.99],[14.29,-81.59,24.68,-66.52,28.32,-78.99,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,7.35,-45.59,8.24,-28.53,7.94,-15.88,25.59,-4.12,-15.59,-45.59,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.76,0.0,-18.53,-2.94,6.18,-105.0,-4.12,-45.59,6.18,-52.94],[14.29,-81.59,24.68,-66.52,28.32,-78.99,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,7.35,-45.59,8.24,-28.53,7.94,-15.88,25.59,-4.12,-15.59,-45.59,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.76,0.0,-18.53,-2.94,6.18,-105.0,-4.12,-45.59,6.18,-52.94],[14.29,-81.59,24.68,-66.52,28.32,-78.99,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,7.35,-45.59,8.24,-28.53,7.94,-15.88,25.59,-4.12,-15.59,-45.59,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.76,0.0,-18.53,-2.94,6.18,-105.0,-4.12,-45.59,6.18,-52.94],[14.29,-81.59,24.68,-66.52,28.32,-78.99,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,7.35,-45.59,8.24,-28.53,7.94,-15.88,25.59,-4.12,-15.59,-45.59,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.76,0.0,-18.53,-2.94,6.18,-105.0,-4.12,-45.59,6.18,-52.94],[14.29,-81.59,24.68,-66.52,28.32,-78.99,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,7.35,-45.59,8.24,-28.53,7.94,-15.88,25.59,-4.12,-15.59,-45.59,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.76,0.0,-18.53,-2.94,6.18,-105.0,-4.12,-45.59,6.18,-52.94],[14.29,-81.59,24.68,-66.52,28.32,-78.99,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,7.35,-45.59,8.24,-28.53,7.94,-15.88,25.59,-4.12,-15.59,-45.59,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.76,0.0,-18.53,-2.94,6.18,-105.0,-4.12,-45.59,6.18,-52.94],[12.13,-85.0,20.55,-66.95,29.44,-69.56,-31.47,-84.77,-36.18,-64.44,-32.06,-54.73,6.22,-40.42,8.23,-28.04,7.94,-15.88,25.59,-4.12,-15.63,-43.01,-17.65,-28.57,-18.24,-17.65,-24.71,-5.29,11.77,0.0,-18.53,-2.94,4.78,-100.41,-5.01,-40.97,4.78,-46.72],[12.13,-85.52,20.55,-67.47,29.44,-70.08,-31.47,-85.29,-36.18,-64.96,-32.06,-55.26,6.22,-40.87,8.23,-28.14,7.94,-15.88,25.59,-4.12,-15.63,-43.5,-17.65,-28.68,-18.24,-17.65,-24.71,-5.29,11.77,0.0,-18.53,-2.94,4.78,-100.61,-5.01,-41.43,4.78,-47.25],[12.13,-86.03,20.55,-67.99,29.44,-70.61,-31.47,-85.8,-36.18,-65.49,-32.06,-55.78,6.22,-41.32,8.23,-28.24,7.94,-15.88,25.59,-4.12,-15.63,-44.0,-17.65,-28.79,-18.24,-17.65,-24.71,-5.29,11.77,0.0,-18.53,-2.94,4.78,-100.81,-5.01,-41.89,4.78,-47.77],[12.13,-86.55,20.55,-68.52,29.44,-71.13,-31.47,-86.32,-36.18,-66.01,-32.06,-56.31,6.22,-41.77,8.23,-28.33,7.94,-15.88,25.59,-4.12,-15.63,-44.49,-17.65,-28.9,-18.24,-17.65,-24.71,-5.29,11.77,0.0,-18.53,-2.94,4.78,-101.0,-5.01,-42.35,4.78,-48.29],[12.13,-87.06,20.55,-69.04,29.44,-71.65,-31.47,-86.84,-36.18,-66.54,-32.06,-56.83,6.22,-42.22,8.23,-28.43,7.94,-15.88,25.59,-4.12,-15.63,-44.99,-17.65,-29.01,-18.24,-17.65,-24.71,-5.29,11.77,0.0,-18.53,-2.94,4.78,-101.2,-5.01,-42.81,4.78,-48.82],[12.13,-87.58,20.55,-69.56,29.44,-72.18,-31.47,-87.35,-36.18,-67.06,-32.06,-57.35,6.22,-42.67,8.23,-28.53,7.94,-15.88,25.59,-4.12,-15.63,-45.49,-17.65,-29.12,-18.24,-17.65,-24.71,-5.29,11.77,0.0,-18.53,-2.94,4.78,-101.4,-5.01,-43.27,4.78,-49.34]]}},"N_wave":{"origin":[-58.86769,-191.36104],"scale":0.53008596,"size":[276,375],"patch":[79,0,197,274],"frames":35,"cols":7,"a":{"near_shoulder":[31.39,-89.646],"near_elbow":[45.092,-100.378],"near_wrist":[51.39,-122.98],"far_shoulder":[-24.33,-92.352],"far_elbow":[-30.491,-70.071],"far_wrist":[-29.905,-55.412],"near_hip":[12.906,-46.615],"near_knee":[14.074,-29.612],"near_ankle":[13.78,-15.539],"near_toe":[16.125,-2.052],"far_hip":[-12.9,-46.616],"far_knee":[-14.073,-29.612],"far_ankle":[-13.78,-15.539],"far_toe":[-15.832,-2.052],"near_ground":[17.298,0.0],"far_ground":[-15.832,0.0],"neck":[0.078,-102.889],"pelvis":[0.002,-46.616],"bag":[0.004,-52.186]},"b":{"near_shoulder":[31.104,-89.523],"near_elbow":[48.147,-97.875],"near_wrist":[67.293,-113.438],"far_shoulder":[-24.338,-92.354],"far_elbow":[-30.492,-70.071],"far_wrist":[-29.905,-55.412],"near_hip":[12.894,-46.618],"near_knee":[14.072,-29.612],"near_ankle":[13.78,-15.539],"near_toe":[16.125,-2.052],"far_hip":[-12.901,-46.617],"far_knee":[-14.073,-29.612],"far_ankle":[-13.78,-15.539],"far_toe":[-15.832,-2.052],"near_ground":[17.298,0.0],"far_ground":[-15.832,0.0],"neck":[-0.078,-102.927],"pelvis":[-0.002,-46.617],"bag":[-0.004,-52.188]},"entry":{"frames":19,"cols":5,"size":[160,224],"scale":0.8547008547008548,"origin":[-54.700854700854705,-188.03418803418805],"split":7,"home":0.35294117647058826,"idle":{"near_shoulder":[24.334,-92.353],"near_elbow":[30.491,-70.071],"near_wrist":[29.905,-55.412],"far_shoulder":[-24.334,-92.353],"far_elbow":[-30.491,-70.071],"far_wrist":[-29.905,-55.412],"near_hip":[12.9,-46.616],"near_knee":[14.073,-29.612],"near_ankle":[13.78,-15.539],"near_toe":[16.125,-2.052],"far_hip":[-12.9,-46.616],"far_knee":[-14.073,-29.612],"far_ankle":[-13.78,-15.539],"far_toe":[-15.832,-2.052],"near_ground":[17.298,0.0],"far_ground":[-15.832,0.0],"neck":[0.0,-102.908],"pelvis":[0.0,-46.616],"bag":[0.0,-52.187]},"prep":{"near_shoulder":[30.982,-83.754],"near_elbow":[39.993,-75.802],"near_wrist":[35.753,-93.295],"far_shoulder":[-24.334,-92.353],"far_elbow":[-30.491,-70.071],"far_wrist":[-29.905,-55.412],"near_hip":[12.9,-46.616],"near_knee":[14.073,-29.612],"near_ankle":[13.78,-15.539],"near_toe":[16.125,-2.052],"far_hip":[-12.9,-46.616],"far_knee":[-14.073,-29.612],"far_ankle":[-13.78,-15.539],"far_toe":[-15.832,-2.052],"near_ground":[17.298,0.0],"far_ground":[-15.832,0.0],"neck":[0.0,-102.908],"pelvis":[0.0,-46.616],"bag":[0.0,-52.187]},"hold":{"near_shoulder":[31.289,-89.603],"near_elbow":[46.17,-99.495],"near_wrist":[57.003,-119.612],"far_shoulder":[-24.333,-92.353],"far_elbow":[-30.491,-70.071],"far_wrist":[-29.905,-55.412],"near_hip":[12.902,-46.616],"near_knee":[14.073,-29.612],"near_ankle":[13.78,-15.539],"near_toe":[16.125,-2.052],"far_hip":[-12.9,-46.616],"far_knee":[-14.073,-29.612],"far_ankle":[-13.78,-15.539],"far_toe":[-15.832,-2.052],"near_ground":[17.298,0.0],"far_ground":[-15.832,0.0],"neck":[0.023,-102.902],"pelvis":[0.001,-46.616],"bag":[0.001,-52.187]},"names":["near_shoulder","near_elbow","near_wrist","far_shoulder","far_elbow","far_wrist","near_hip","near_knee","near_ankle","near_toe","far_hip","far_knee","far_ankle","far_toe","near_ground","far_ground","neck","pelvis","bag"],"track":[[24.33,-92.35,30.49,-70.07,29.9,-55.41,-24.33,-92.35,-30.49,-70.07,-29.9,-55.41,12.9,-46.62,14.07,-29.61,13.78,-15.54,16.13,-2.05,-12.9,-46.62,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-102.91,0.0,-46.62,0.0,-52.19],[24.79,-91.45,31.62,-70.94,30.77,-60.68,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-46.15,0.0,-52.14],[26.5,-89.74,33.33,-71.79,31.62,-64.96,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-46.15,0.0,-52.14],[27.35,-88.89,34.19,-73.5,32.48,-68.38,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[28.21,-86.32,35.9,-71.79,33.33,-88.89,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[29.06,-85.47,37.61,-73.5,34.19,-88.03,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[29.91,-84.62,38.46,-75.21,35.04,-89.74,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[30.98,-83.75,39.99,-75.8,35.75,-93.3,-24.33,-92.35,-30.49,-70.07,-29.9,-55.41,12.9,-46.62,14.07,-29.61,13.78,-15.54,16.13,-2.05,-12.9,-46.62,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-102.91,0.0,-46.62,0.0,-52.19],[30.77,-83.76,40.17,-77.78,37.61,-94.87,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[30.77,-84.62,41.03,-79.49,39.32,-97.44,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[31.62,-85.47,41.88,-82.05,41.03,-100.0,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[30.77,-85.47,41.88,-83.76,42.74,-101.71,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[31.62,-86.32,42.74,-85.47,44.44,-104.27,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[31.62,-87.18,43.59,-88.89,47.86,-108.55,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.85,-102.56,0.0,-47.01,0.0,-52.14],[31.62,-87.18,43.59,-91.45,49.57,-110.26,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[31.62,-88.03,44.44,-93.16,51.28,-112.82,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[31.62,-88.03,45.3,-94.87,52.99,-114.53,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[31.62,-88.89,45.3,-97.44,55.56,-117.95,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[31.29,-89.6,46.17,-99.49,57.0,-119.61,-24.33,-92.35,-30.49,-70.07,-29.91,-55.41,12.9,-46.62,14.07,-29.61,13.78,-15.54,16.12,-2.05,-12.9,-46.62,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.02,-102.9,0.0,-46.62,0.0,-52.19]]}},"N_reach":{"origin":[-59.37556,-191.41618],"scale":0.53468208,"size":[214,372],"patch":[77,81,137,201],"frames":35,"cols":7,"a":{"near_shoulder":[29.382,-86.618],"near_elbow":[35.263,-76.46],"near_wrist":[30.451,-94.639],"far_shoulder":[-24.334,-92.353],"far_elbow":[-30.491,-70.071],"far_wrist":[-29.905,-55.412],"near_hip":[12.9,-46.616],"near_knee":[14.073,-29.612],"near_ankle":[13.78,-15.539],"near_toe":[16.125,-2.052],"far_hip":[-12.9,-46.616],"far_knee":[-14.073,-29.612],"far_ankle":[-13.78,-15.539],"far_toe":[-15.832,-2.052],"near_ground":[17.298,0.0],"far_ground":[-15.832,0.0],"neck":[-0.0,-102.908],"pelvis":[-0.0,-46.616],"bag":[-0.0,-52.187]},"b":{"near_shoulder":[34.126,-91.363],"near_elbow":[38.046,-79.242],"near_wrist":[35.798,-99.986],"far_shoulder":[-24.328,-92.36],"far_elbow":[-30.491,-70.072],"far_wrist":[-29.905,-55.412],"near_hip":[12.941,-46.657],"near_knee":[14.074,-29.613],"near_ankle":[13.78,-15.539],"near_toe":[16.125,-2.052],"far_hip":[-12.899,-46.618],"far_knee":[-14.073,-29.612],"far_ankle":[-13.78,-15.539],"far_toe":[-15.832,-2.052],"near_ground":[17.298,0.0],"far_ground":[-15.832,0.0],"neck":[0.597,-103.505],"pelvis":[0.01,-46.627],"bag":[0.025,-52.212]},"entry":{"frames":19,"cols":5,"size":[128,224],"scale":0.8547008547008548,"origin":[-55.55555555555556,-188.03418803418805],"split":7,"home":0.9117647058823529,"idle":{"near_shoulder":[24.334,-92.353],"near_elbow":[30.491,-70.071],"near_wrist":[29.905,-55.412],"far_shoulder":[-24.334,-92.353],"far_elbow":[-30.491,-70.071],"far_wrist":[-29.905,-55.412],"near_hip":[12.9,-46.616],"near_knee":[14.073,-29.612],"near_ankle":[13.78,-15.539],"near_toe":[16.125,-2.052],"far_hip":[-12.9,-46.616],"far_knee":[-14.073,-29.612],"far_ankle":[-13.78,-15.539],"far_toe":[-15.832,-2.052],"near_ground":[17.298,0.0],"far_ground":[-15.832,0.0],"neck":[0.0,-102.908],"pelvis":[0.0,-46.616],"bag":[0.0,-52.187]},"prep":{"near_shoulder":[30.982,-83.754],"near_elbow":[39.993,-75.802],"near_wrist":[35.753,-93.295],"far_shoulder":[-24.334,-92.353],"far_elbow":[-30.491,-70.071],"far_wrist":[-29.905,-55.412],"near_hip":[12.9,-46.616],"near_knee":[14.073,-29.612],"near_ankle":[13.78,-15.539],"near_toe":[16.125,-2.052],"far_hip":[-12.9,-46.616],"far_knee":[-14.073,-29.612],"far_ankle":[-13.78,-15.539],"far_toe":[-15.832,-2.052],"near_ground":[17.298,0.0],"far_ground":[-15.832,0.0],"neck":[0.0,-102.908],"pelvis":[0.0,-46.616],"bag":[0.0,-52.187]},"hold":{"near_shoulder":[33.707,-90.944],"near_elbow":[37.8,-78.997],"near_wrist":[35.326,-99.514],"far_shoulder":[-24.329,-92.359],"far_elbow":[-30.491,-70.072],"far_wrist":[-29.905,-55.412],"near_hip":[12.937,-46.653],"near_knee":[14.074,-29.613],"near_ankle":[13.78,-15.539],"near_toe":[16.125,-2.052],"far_hip":[-12.899,-46.618],"far_knee":[-14.073,-29.612],"far_ankle":[-13.78,-15.539],"far_toe":[-15.832,-2.052],"near_ground":[17.298,0.0],"far_ground":[-15.832,0.0],"neck":[0.544,-103.452],"pelvis":[0.009,-46.626],"bag":[0.023,-52.21]},"names":["near_shoulder","near_elbow","near_wrist","far_shoulder","far_elbow","far_wrist","near_hip","near_knee","near_ankle","near_toe","far_hip","far_knee","far_ankle","far_toe","near_ground","far_ground","neck","pelvis","bag"],"track":[[24.33,-92.35,30.49,-70.07,29.9,-55.41,-24.33,-92.35,-30.49,-70.07,-29.9,-55.41,12.9,-46.62,14.07,-29.61,13.78,-15.54,16.13,-2.05,-12.9,-46.62,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-102.91,0.0,-46.62,0.0,-52.19],[24.79,-91.45,31.62,-70.94,30.77,-60.68,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-46.15,0.0,-52.14],[26.5,-89.74,33.33,-71.79,31.62,-64.96,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-46.15,0.0,-52.14],[27.35,-88.89,34.19,-73.5,32.48,-68.38,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[28.21,-86.32,35.9,-71.79,33.33,-88.89,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[29.06,-85.47,37.61,-73.5,34.19,-88.03,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[29.91,-84.62,38.46,-75.21,35.04,-89.74,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[30.98,-83.75,39.99,-75.8,35.75,-93.3,-24.33,-92.35,-30.49,-70.07,-29.9,-55.41,12.9,-46.62,14.07,-29.61,13.78,-15.54,16.13,-2.05,-12.9,-46.62,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-102.91,0.0,-46.62,0.0,-52.19],[30.77,-84.62,40.17,-76.07,35.9,-94.02,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[31.62,-85.47,40.17,-76.92,35.9,-94.87,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[31.62,-85.47,39.32,-76.92,35.9,-94.87,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[31.62,-86.32,39.32,-76.92,35.9,-95.73,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[31.62,-87.18,39.32,-77.78,35.9,-95.73,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[32.48,-88.03,38.46,-76.92,35.04,-96.58,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.85,-103.42,0.0,-47.01,0.0,-52.14],[33.33,-88.89,38.46,-77.78,35.04,-97.44,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.85,-103.42,0.0,-47.01,0.0,-52.14],[33.33,-88.89,38.46,-77.78,35.04,-97.44,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.85,-103.42,0.0,-47.01,0.0,-52.14],[33.33,-89.74,37.61,-78.63,35.04,-98.29,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.85,-103.42,0.0,-47.01,0.0,-52.14],[33.33,-90.6,37.61,-78.63,35.04,-99.15,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.85,-103.42,0.0,-47.01,0.0,-52.14],[33.71,-90.94,37.8,-79.0,35.33,-99.51,-24.33,-92.36,-30.49,-70.07,-29.9,-55.41,12.94,-46.65,14.07,-29.61,13.78,-15.54,16.12,-2.05,-12.9,-46.62,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.54,-103.45,0.01,-46.63,0.02,-52.21]]}},"N_read":{"origin":[-57.44117,-191.3793],"scale":0.5316092,"size":[214,374],"patch":[0,0,214,300],"frames":35,"cols":7,"a":{"near_shoulder":[24.334,-93.247],"near_elbow":[33.464,-73.192],"near_wrist":[31.869,-86.482],"far_shoulder":[-24.334,-93.247],"far_elbow":[-35.645,-73.724],"far_wrist":[-29.797,-87.014],"near_hip":[12.9,-47.492],"near_knee":[14.073,-29.612],"near_ankle":[13.78,-15.539],"near_toe":[16.125,-2.052],"far_hip":[-12.9,-47.492],"far_knee":[-14.073,-29.612],"far_ankle":[-13.78,-15.539],"far_toe":[-15.832,-2.052],"near_ground":[17.298,0.0],"far_ground":[-15.832,0.0],"neck":[0.0,-103.801],"pelvis":[0.0,-47.492],"bag":[0.0,-53.08]},"b":{"near_shoulder":[24.334,-87.888],"near_elbow":[33.464,-67.833],"near_wrist":[31.869,-81.124],"far_shoulder":[-24.334,-87.888],"far_elbow":[-35.645,-68.365],"far_wrist":[-29.797,-81.655],"near_hip":[12.9,-42.237],"near_knee":[14.073,-29.612],"near_ankle":[13.78,-15.539],"near_toe":[16.125,-2.052],"far_hip":[-12.9,-42.237],"far_knee":[-14.073,-29.612],"far_ankle":[-13.78,-15.539],"far_toe":[-15.832,-2.052],"near_ground":[17.298,0.0],"far_ground":[-15.832,0.0],"neck":[0.0,-98.443],"pelvis":[0.0,-42.237],"bag":[0.0,-47.721]},"entry":{"frames":19,"cols":5,"size":[125,224],"scale":0.8547008547008548,"origin":[-52.991452991452995,-188.03418803418805],"split":7,"home":0.7352941176470589,"idle":{"near_shoulder":[24.334,-92.353],"near_elbow":[30.491,-70.071],"near_wrist":[29.905,-55.412],"far_shoulder":[-24.334,-92.353],"far_elbow":[-30.491,-70.071],"far_wrist":[-29.905,-55.412],"near_hip":[12.9,-46.616],"near_knee":[14.073,-29.612],"near_ankle":[13.78,-15.539],"near_toe":[16.125,-2.052],"far_hip":[-12.9,-46.616],"far_knee":[-14.073,-29.612],"far_ankle":[-13.78,-15.539],"far_toe":[-15.832,-2.052],"near_ground":[17.298,0.0],"far_ground":[-15.832,0.0],"neck":[0.0,-102.908],"pelvis":[0.0,-46.616],"bag":[0.0,-52.187]},"prep":{"near_shoulder":[30.982,-83.754],"near_elbow":[39.993,-75.802],"near_wrist":[35.753,-93.295],"far_shoulder":[-24.334,-92.353],"far_elbow":[-30.491,-70.071],"far_wrist":[-29.905,-55.412],"near_hip":[12.9,-46.616],"near_knee":[14.073,-29.612],"near_ankle":[13.78,-15.539],"near_toe":[16.125,-2.052],"far_hip":[-12.9,-46.616],"far_knee":[-14.073,-29.612],"far_ankle":[-13.78,-15.539],"far_toe":[-15.832,-2.052],"near_ground":[17.298,0.0],"far_ground":[-15.832,0.0],"neck":[0.0,-102.908],"pelvis":[0.0,-46.616],"bag":[0.0,-52.187]},"hold":{"near_shoulder":[24.334,-89.307],"near_elbow":[33.464,-69.252],"near_wrist":[31.869,-82.542],"far_shoulder":[-24.334,-89.307],"far_elbow":[-35.645,-69.784],"far_wrist":[-29.797,-83.074],"near_hip":[12.9,-43.628],"near_knee":[14.073,-29.612],"near_ankle":[13.78,-15.539],"near_toe":[16.125,-2.052],"far_hip":[-12.9,-43.628],"far_knee":[-14.073,-29.612],"far_ankle":[-13.78,-15.539],"far_toe":[-15.832,-2.052],"near_ground":[17.298,0.0],"far_ground":[-15.832,0.0],"neck":[0.0,-99.861],"pelvis":[0.0,-43.628],"bag":[0.0,-49.14]},"names":["near_shoulder","near_elbow","near_wrist","far_shoulder","far_elbow","far_wrist","near_hip","near_knee","near_ankle","near_toe","far_hip","far_knee","far_ankle","far_toe","near_ground","far_ground","neck","pelvis","bag"],"track":[[24.33,-92.35,30.49,-70.07,29.9,-55.41,-24.33,-92.35,-30.49,-70.07,-29.9,-55.41,12.9,-46.62,14.07,-29.61,13.78,-15.54,16.13,-2.05,-12.9,-46.62,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-102.91,0.0,-46.62,0.0,-52.19],[24.79,-91.45,31.62,-70.94,30.77,-60.68,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-46.15,0.0,-52.14],[26.5,-89.74,33.33,-71.79,31.62,-64.96,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-46.15,0.0,-52.14],[27.35,-88.89,34.19,-73.5,32.48,-68.38,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[28.21,-86.32,35.9,-71.79,33.33,-88.89,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[29.06,-85.47,37.61,-73.5,34.19,-88.03,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[29.91,-84.62,38.46,-75.21,35.04,-89.74,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[30.98,-83.75,39.99,-75.8,35.75,-93.3,-24.33,-92.35,-30.49,-70.07,-29.9,-55.41,12.9,-46.62,14.07,-29.61,13.78,-15.54,16.13,-2.05,-12.9,-46.62,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-102.91,0.0,-46.62,0.0,-52.19],[30.98,-83.75,39.99,-75.8,35.75,-93.3,-24.33,-92.35,-30.49,-70.07,-29.9,-55.41,12.9,-46.62,14.07,-29.61,13.78,-15.54,16.13,-2.05,-12.9,-46.62,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-102.91,0.0,-46.62,0.0,-52.19],[30.98,-83.75,39.99,-75.8,35.75,-93.3,-24.33,-92.35,-30.49,-70.07,-29.9,-55.41,12.9,-46.62,14.07,-29.61,13.78,-15.54,16.13,-2.05,-12.9,-46.62,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-102.91,0.0,-46.62,0.0,-52.19],[30.98,-83.75,39.99,-75.8,35.75,-93.3,-24.33,-92.35,-30.49,-70.07,-29.9,-55.41,12.9,-46.62,14.07,-29.61,13.78,-15.54,16.13,-2.05,-12.9,-46.62,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-102.91,0.0,-46.62,0.0,-52.19],[30.98,-83.75,39.99,-75.8,35.75,-93.3,-24.33,-92.35,-30.49,-70.07,-29.9,-55.41,12.9,-46.62,14.07,-29.61,13.78,-15.54,16.13,-2.05,-12.9,-46.62,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-102.91,0.0,-46.62,0.0,-52.19],[30.98,-83.75,39.99,-75.8,35.75,-93.3,-24.33,-92.35,-30.49,-70.07,-29.9,-55.41,12.9,-46.62,14.07,-29.61,13.78,-15.54,16.13,-2.05,-12.9,-46.62,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-102.91,0.0,-46.62,0.0,-52.19],[24.33,-86.83,33.46,-66.63,31.87,-79.92,-24.33,-86.83,-35.65,-67.17,-29.8,-80.46,12.9,-41.29,14.07,-29.0,13.78,-15.54,16.12,-2.05,-12.9,-41.29,-14.07,-29.0,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-98.65,0.0,-41.29,0.0,-46.52],[24.33,-87.32,33.46,-67.16,31.87,-80.45,-24.33,-87.32,-35.65,-67.69,-29.8,-80.98,12.9,-41.76,14.07,-29.12,13.78,-15.54,16.12,-2.05,-12.9,-41.76,-14.07,-29.12,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-98.9,0.0,-41.76,0.0,-47.05],[24.33,-87.82,33.46,-67.68,31.87,-80.97,-24.33,-87.82,-35.65,-68.21,-29.8,-81.5,12.9,-42.23,14.07,-29.25,13.78,-15.54,16.12,-2.05,-12.9,-42.23,-14.07,-29.25,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-99.14,0.0,-42.23,0.0,-47.57],[24.33,-88.32,33.46,-68.2,31.87,-81.5,-24.33,-88.32,-35.65,-68.74,-29.8,-82.03,12.9,-42.69,14.07,-29.37,13.78,-15.54,16.12,-2.05,-12.9,-42.69,-14.07,-29.37,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-99.38,0.0,-42.69,0.0,-48.09],[24.33,-88.81,33.46,-68.73,31.87,-82.02,-24.33,-88.81,-35.65,-69.26,-29.8,-82.55,12.9,-43.16,14.07,-29.49,13.78,-15.54,16.12,-2.05,-12.9,-43.16,-14.07,-29.49,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-99.62,0.0,-43.16,0.0,-48.62],[24.33,-89.31,33.46,-69.25,31.87,-82.54,-24.33,-89.31,-35.65,-69.78,-29.8,-83.07,12.9,-43.63,14.07,-29.61,13.78,-15.54,16.12,-2.05,-12.9,-43.63,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-99.86,0.0,-43.63,0.0,-49.14]]}},"N_carry":{"origin":[-57.44117,-191.3793],"scale":0.5316092,"size":[214,374],"patch":[1,145,213,155],"frames":35,"cols":7,"a":{"near_shoulder":[24.334,-93.374],"near_elbow":[33.464,-73.32],"near_wrist":[31.869,-86.61],"far_shoulder":[-24.334,-93.374],"far_elbow":[-35.645,-73.851],"far_wrist":[-29.797,-87.141],"near_hip":[12.9,-47.617],"near_knee":[14.073,-29.612],"near_ankle":[13.78,-15.539],"near_toe":[16.125,-2.052],"far_hip":[-12.9,-47.617],"far_knee":[-14.073,-29.612],"far_ankle":[-13.78,-15.539],"far_toe":[-15.832,-2.052],"near_ground":[17.298,0.0],"far_ground":[-15.832,0.0],"neck":[0.0,-103.929],"pelvis":[0.0,-47.617],"bag":[0.0,-53.208]},"b":{"near_shoulder":[24.334,-87.25],"near_elbow":[33.464,-67.195],"near_wrist":[31.869,-80.486],"far_shoulder":[-24.334,-87.25],"far_elbow":[-35.645,-67.727],"far_wrist":[-29.797,-81.017],"near_hip":[12.9,-41.612],"near_knee":[14.073,-29.612],"near_ankle":[13.78,-15.539],"near_toe":[16.125,-2.052],"far_hip":[-12.9,-41.612],"far_knee":[-14.073,-29.612],"far_ankle":[-13.78,-15.539],"far_toe":[-15.832,-2.052],"near_ground":[17.298,0.0],"far_ground":[-15.832,0.0],"neck":[0.0,-97.805],"pelvis":[0.0,-41.612],"bag":[0.0,-47.084]},"entry":{"frames":19,"cols":5,"size":[125,224],"scale":0.8547008547008548,"origin":[-52.991452991452995,-188.03418803418805],"split":7,"home":0.7647058823529411,"idle":{"near_shoulder":[24.334,-92.353],"near_elbow":[30.491,-70.071],"near_wrist":[29.905,-55.412],"far_shoulder":[-24.334,-92.353],"far_elbow":[-30.491,-70.071],"far_wrist":[-29.905,-55.412],"near_hip":[12.9,-46.616],"near_knee":[14.073,-29.612],"near_ankle":[13.78,-15.539],"near_toe":[16.125,-2.052],"far_hip":[-12.9,-46.616],"far_knee":[-14.073,-29.612],"far_ankle":[-13.78,-15.539],"far_toe":[-15.832,-2.052],"near_ground":[17.298,0.0],"far_ground":[-15.832,0.0],"neck":[0.0,-102.908],"pelvis":[0.0,-46.616],"bag":[0.0,-52.187]},"prep":{"near_shoulder":[30.982,-83.754],"near_elbow":[39.993,-75.802],"near_wrist":[35.753,-93.295],"far_shoulder":[-24.334,-92.353],"far_elbow":[-30.491,-70.071],"far_wrist":[-29.905,-55.412],"near_hip":[12.9,-46.616],"near_knee":[14.073,-29.612],"near_ankle":[13.78,-15.539],"near_toe":[16.125,-2.052],"far_hip":[-12.9,-46.616],"far_knee":[-14.073,-29.612],"far_ankle":[-13.78,-15.539],"far_toe":[-15.832,-2.052],"near_ground":[17.298,0.0],"far_ground":[-15.832,0.0],"neck":[0.0,-102.908],"pelvis":[0.0,-46.616],"bag":[0.0,-52.187]},"hold":{"near_shoulder":[24.334,-88.691],"near_elbow":[33.464,-68.636],"near_wrist":[31.869,-81.927],"far_shoulder":[-24.334,-88.691],"far_elbow":[-35.645,-69.168],"far_wrist":[-29.797,-82.458],"near_hip":[12.9,-43.025],"near_knee":[14.073,-29.612],"near_ankle":[13.78,-15.539],"near_toe":[16.125,-2.052],"far_hip":[-12.9,-43.025],"far_knee":[-14.073,-29.612],"far_ankle":[-13.78,-15.539],"far_toe":[-15.832,-2.052],"near_ground":[17.298,0.0],"far_ground":[-15.832,0.0],"neck":[0.0,-99.246],"pelvis":[0.0,-43.025],"bag":[0.0,-48.525]},"names":["near_shoulder","near_elbow","near_wrist","far_shoulder","far_elbow","far_wrist","near_hip","near_knee","near_ankle","near_toe","far_hip","far_knee","far_ankle","far_toe","near_ground","far_ground","neck","pelvis","bag"],"track":[[24.33,-92.35,30.49,-70.07,29.9,-55.41,-24.33,-92.35,-30.49,-70.07,-29.9,-55.41,12.9,-46.62,14.07,-29.61,13.78,-15.54,16.13,-2.05,-12.9,-46.62,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-102.91,0.0,-46.62,0.0,-52.19],[24.79,-91.45,31.62,-70.94,30.77,-60.68,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-46.15,0.0,-52.14],[26.5,-89.74,33.33,-71.79,31.62,-64.96,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-46.15,0.0,-52.14],[27.35,-88.89,34.19,-73.5,32.48,-68.38,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[28.21,-86.32,35.9,-71.79,33.33,-88.89,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[29.06,-85.47,37.61,-73.5,34.19,-88.03,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[29.91,-84.62,38.46,-75.21,35.04,-89.74,-23.93,-92.31,-30.77,-70.09,-29.91,-55.56,12.82,-47.01,13.68,-29.91,13.68,-15.38,16.24,-1.71,-12.82,-47.01,-13.68,-29.91,-13.68,-15.38,-16.24,-1.71,17.09,0.0,-16.24,0.0,0.0,-102.56,0.0,-47.01,0.0,-52.14],[30.98,-83.75,39.99,-75.8,35.75,-93.3,-24.33,-92.35,-30.49,-70.07,-29.9,-55.41,12.9,-46.62,14.07,-29.61,13.78,-15.54,16.13,-2.05,-12.9,-46.62,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-102.91,0.0,-46.62,0.0,-52.19],[30.98,-83.75,39.99,-75.8,35.75,-93.3,-24.33,-92.35,-30.49,-70.07,-29.9,-55.41,12.9,-46.62,14.07,-29.61,13.78,-15.54,16.13,-2.05,-12.9,-46.62,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-102.91,0.0,-46.62,0.0,-52.19],[30.98,-83.75,39.99,-75.8,35.75,-93.3,-24.33,-92.35,-30.49,-70.07,-29.9,-55.41,12.9,-46.62,14.07,-29.61,13.78,-15.54,16.13,-2.05,-12.9,-46.62,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-102.91,0.0,-46.62,0.0,-52.19],[30.98,-83.75,39.99,-75.8,35.75,-93.3,-24.33,-92.35,-30.49,-70.07,-29.9,-55.41,12.9,-46.62,14.07,-29.61,13.78,-15.54,16.13,-2.05,-12.9,-46.62,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-102.91,0.0,-46.62,0.0,-52.19],[30.98,-83.75,39.99,-75.8,35.75,-93.3,-24.33,-92.35,-30.49,-70.07,-29.9,-55.41,12.9,-46.62,14.07,-29.61,13.78,-15.54,16.13,-2.05,-12.9,-46.62,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-102.91,0.0,-46.62,0.0,-52.19],[30.98,-83.75,39.99,-75.8,35.75,-93.3,-24.33,-92.35,-30.49,-70.07,-29.9,-55.41,12.9,-46.62,14.07,-29.61,13.78,-15.54,16.13,-2.05,-12.9,-46.62,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-102.91,0.0,-46.62,0.0,-52.19],[24.33,-86.17,33.46,-66.02,31.87,-79.31,-24.33,-86.17,-35.65,-66.55,-29.8,-79.84,12.9,-40.75,14.07,-29.0,13.78,-15.54,16.12,-2.05,-12.9,-40.75,-14.07,-29.0,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-97.95,0.0,-40.75,0.0,-45.92],[24.33,-86.68,33.46,-66.54,31.87,-79.83,-24.33,-86.68,-35.65,-67.07,-29.8,-80.36,12.9,-41.2,14.07,-29.12,13.78,-15.54,16.12,-2.05,-12.9,-41.2,-14.07,-29.12,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-98.21,0.0,-41.2,0.0,-46.44],[24.33,-87.18,33.46,-67.07,31.87,-80.36,-24.33,-87.18,-35.65,-67.6,-29.8,-80.89,12.9,-41.66,14.07,-29.25,13.78,-15.54,16.12,-2.05,-12.9,-41.66,-14.07,-29.25,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-98.47,0.0,-41.66,0.0,-46.96],[24.33,-87.68,33.46,-67.59,31.87,-80.88,-24.33,-87.68,-35.65,-68.12,-29.8,-81.41,12.9,-42.11,14.07,-29.37,13.78,-15.54,16.12,-2.05,-12.9,-42.11,-14.07,-29.37,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-98.73,0.0,-42.11,0.0,-47.48],[24.33,-88.19,33.46,-68.11,31.87,-81.4,-24.33,-88.19,-35.65,-68.64,-29.8,-81.93,12.9,-42.57,14.07,-29.49,13.78,-15.54,16.12,-2.05,-12.9,-42.57,-14.07,-29.49,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-98.99,0.0,-42.57,0.0,-48.0],[24.33,-88.69,33.46,-68.64,31.87,-81.93,-24.33,-88.69,-35.65,-69.17,-29.8,-82.46,12.9,-43.02,14.07,-29.61,13.78,-15.54,16.12,-2.05,-12.9,-43.02,-14.07,-29.61,-13.78,-15.54,-15.83,-2.05,17.3,0.0,-15.83,0.0,0.0,-99.25,0.0,-43.02,0.0,-48.52]]}}};
/* Task animation in source-art space. Angles are authored once per painted
   camera view; the renderer reflects the entire character for the other three. */
const hero15ActionPeriods = {idle:4.8, wave:2.8, reach:3.2, read:4.8, carry:4.8};

function hero15Beat(u, keys) {
 let i=1;
 while(i<keys.length-1 && u>keys[i][0]) i++;
 const [t0,y0]=keys[i-1], [t1,y1]=keys[i];
 return mix(y0,y1,sm((u-t0)/(t1-t0)));
}

function hero15IdleBands(p) {
 const r=p.hero7,a=r.acting15,neck=r.M.neck[1],height=r.M.zeroImageSize[1];
 return [[0,a.lean*1.12,a.breath],[neck,a.lean,a.breath],[neck+(height-neck)*.42,a.lean*.55,a.breath*.35],[height*.83,0,0],[height,0,0]];
}
function hero15IdlePoint(p, q) {
 const r=p.hero7,y=q.y/r.k+r.M.root[1],bands=r.acting15.bands;
 let j=1;while(j<bands.length-1&&y>bands[j][0])j++;
 const a=bands[j-1],b=bands[j],f=clamp((y-a[0])/(b[0]-a[0]));
 return {x:q.x+mix(a[1],b[1],f),y:q.y+mix(a[2],b[2],f)};
}
function hero15DrawIdle(c,A,p) {
 const r=p.hero7,V=p.gait3d.view,M=r.M,k=r.k,im=A['rig_hero7_'+V+'_zero'];
 if(!im)return;
 c.save();c.translate(p.x,p.y);c.scale(p.gait3d.flip*p.scale,p.scale);
 const bands=r.acting15.bands;
 for(let i=1;i<bands.length;i++){
  const a=bands[i-1],b=bands[i],top=a[0],h=b[0]-top,dy=h*k;
  // Shared end points keep the head, coat and planted soles continuous.
  c.save();c.translate(a[1],(top-M.root[1])*k+a[2]);
  c.transform(1,0,(b[1]-a[1])/dy,1+(b[2]-a[2])/dy,0,0);
  // Half-pixel overdraw removes fractional raster seams between source strips.
  const overlap=i===bands.length-1?0:Math.min(1,h);
  c.drawImage(im,0,top,im.width,h+overlap,-M.root[0]*k,0,im.width*k,(h+overlap)*k);
  c.restore();
 }
 c.restore();return p;
}


// The acting atlas contains one intact drawing for each camera and task.
// Its two textures meet on the same native grid before display scaling.
const hero16Boards = new WeakMap();
const hero16Motion = {
 wave:[[0,.24],[.12,.14],[.28,.40],[.42,.05],[.54,.44],[.66,.08],[.78,.36],[.88,.20],[1,.24]],
 reach:[[0,.94],[.11,1],[.34,.13],[.45,.03],[.64,.06],[.76,.14],[.91,.83],[1,.94]],
 read:[[0,.32],[.18,.22],[.48,.04],[.63,.37],[.78,.18],[1,.32]],
 carry:[[0,.48],[.26,.54],[.51,.47],[.62,.11],[.74,.17],[.86,.43],[1,.48]]
};

function hero15Prepare(p) {
 prepareHero7Legacy(p);
 const r=p.hero7,view=p.gait3d.view,flip=p.gait3d.flip,mode=p.mode;
 const u=mod(p.t/hero15ActionPeriods[mode]),phase=TAU*u,breath=(1-Math.cos(phase))*.5;
 const acting=r.acting15={mode,u,breath:-1.5*breath,lean:.98*Math.sin(phase)-.20*Math.sin(phase*2)};
 if(mode==='idle'){
  acting.bands=hero15IdleBands(p);
  for(const b of Object.values(p.bones)){
   const q=hero15IdlePoint(p,{x:b.x*flip,y:b.y});b.x=q.x*flip;b.y=q.y;
  }
  for(const key of Object.keys(r.joints)) r.joints[key]=hero15IdlePoint(p,r.joints[key]);
  return p;
 }
 const key=view+'_'+mode,m=HERO16_TASK_PLATES[key];
 if(!m)return p;
 const amount=hero15Beat(u,hero16Motion[mode]);
 const holding=mode==='read'||mode==='carry';
 const stageEnvelope=holding?1:hero15Beat(u,[[0,0],[.03,0],[.255,1],[.745,1],[.96,0],[1,0]]);
 const envelope=Number.isFinite(p.options.envelope)?clamp(p.options.envelope):stageEnvelope;
 const opening=m.entry&&envelope<.79;
 let entryIndex=opening?Math.round((m.entry.frames-1)*envelope/.79):-1;
 // Skip the mid-entry chest-fist fold on wave plates so the arm lifts cleanly without snapping.
 if(opening&&mode==='wave'&&m.entry.frames>=18){
  const cleanFrames=[0,1,2,13,14,15,16,17,18];
  entryIndex=cleanFrames[Math.min(cleanFrames.length-1,Math.max(0,Math.round((cleanFrames.length-1)*envelope/.79)))];
 }
 const f=m.entry?mix(mode==='wave'?0.24:m.entry.home,amount,sm((envelope-.79)/.21)):amount;
 // The opening and release share one sequence, ending on the very frame
 // used to register the live gesture. Only the upper body transfers weight.
 const gestureWeight=opening?0:sm((envelope-.79)/.21);
 const lean=(mode==='reach'?.012*(1-f):mode==='wave'?-.004*Math.sin(phase):.003*Math.sin(phase))*(view==='S'||view==='N'?.34:1)*gestureWeight;
 const squash=1-(holding?.0019:.0026)*breath*gestureWeight;
 const task=r.task16={key,m,f,lean,squash,envelope,entryIndex};
 const track=opening?m.entry.track[entryIndex]:null;
 for(const [i,name] of (opening?m.entry.names:Object.keys(m.a)).entries()){
  const x=track?track[i*2]:mix(m.a[name][0],m.b[name][0],f);
  const y=track?track[i*2+1]:mix(m.a[name][1],m.b[name][1],f);
  const pt={x:x-lean*y,y:y*squash};
  if(name in r.joints)r.joints[name]=pt;
  const [side,part]=name.split('_');
  if(part) {
   const suffix=side==='near'?'far':'near';
   const names={hip:['thigh'],knee:['shin'],ankle:['foot'],shoulder:['arm','shoulder'],elbow:['forearm'],wrist:['hand']};
   for(const bone of names[part]||[])if(p.bones[bone+'_'+suffix])Object.assign(p.bones[bone+'_'+suffix],{x:pt.x*flip,y:pt.y});
  } else {
   const names=name==='neck'?['spine','neck','head']:[name];
   for(const bone of names)if(p.bones[bone])Object.assign(p.bones[bone],{x:pt.x*flip,y:pt.y});
  }
 }
 return p;
}
function hero16Surface(c,w,h) {
 if(typeof OffscreenCanvas==='function')return new OffscreenCanvas(w,h);
 if(typeof document!=='undefined'){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;return canvas;
 }
 return new c.canvas.constructor(w,h);
}
// A leaf first lifts from the right-hand stack, catches the light at the
// spine and settles to the left. Only its edge shows above the book cover.
function hero16TurnPage(c,m,amount,u){
 if(!m.page||u<=.49||u>=.77)return;
 const t=sm((u-.49)/.28),lift=Math.sin(Math.PI*t);
 const [hinge,right,left]=m.page[0].map((v,i)=>({
  x:mix(v[0],m.page[1][i][0],amount),y:mix(v[1],m.page[1][i][1],amount)
 }));
 const edge={x:mix(right.x,left.x,t),y:mix(right.y,left.y,t)-5.4*lift};
 const mx=(hinge.x+edge.x)*.5,my=(hinge.y+edge.y)*.5;
 c.beginPath();c.moveTo(hinge.x,hinge.y);
 c.quadraticCurveTo(mx+lift,my-3.8*lift,edge.x,edge.y);
 c.quadraticCurveTo(mx+3*lift,my+2.9*lift,hinge.x,hinge.y);
 c.closePath();c.fillStyle=t<.50?'#f7eedb':'#eadabf';c.fill();
 c.strokeStyle='#a89178';c.lineWidth=.42;c.stroke();
}
function hero16DrawActing(c,A,p,pass) {
 const r=p.hero7,task=r.task16,{m,key,f}=task,stem='rig_hero16_task_'+key;
 const base=A[stem+'_base'],atlas=A[stem+'_frames'];if(!base||!atlas)return false;
 const entry=task.entryIndex>=0?A[stem+'_entry']:null;
 let board=hero16Boards.get(base);
 if(!entry&&!board){
  const surface=hero16Surface(c,...m.size);
  board={surface,ctx:surface.getContext('2d'),last:-1};hero16Boards.set(base,board);
 }
 const sample=f*(m.frames-1),idx=Math.min(m.frames-1,Math.max(0,Math.round(sample)));
 if(!entry&&board.last!==idx){
  const target=board.ctx,[x,y,w,h]=m.patch;
  target.clearRect(0,0,...m.size);target.drawImage(base,0,0);
  // Crisp integer cel sampling eliminates additive ghosting on fingers and sleeve ink while minimizing redraws.
  const sx=(idx%m.cols)*(w+4)+2,sy=Math.floor(idx/m.cols)*(h+4)+2;
  target.globalCompositeOperation='source-over';target.globalAlpha=1;
  target.drawImage(atlas,sx,sy,w,h,x,y,w,h);
  board.last=idx;
 }
 c.save();c.translate(p.x,p.y);c.scale(p.scale*p.gait3d.flip,p.scale);
 c.globalAlpha*=p.options.alpha??1;
 if(pass!=='all'){
  const pelvis=p.bones.pelvis.y,neck=p.bones.neck.y;
  c.beginPath();
  if(pass==='lower')c.rect(-145,pelvis,290,180);
  if(pass==='upper')c.rect(-145,-250,290,250+pelvis);
  if(pass==='body')c.rect(-145,neck,290,pelvis-neck);
  if(pass==='head')c.rect(-145,-250,290,250+neck);
  if(pass==='arms'||pass==='hands')for(const side of ['near','far']){
   const j=r.joints,a=j[side+'_shoulder'],e=j[side+'_elbow'],w=j[side+'_wrist'];
   if(pass==='arms')for(const [one,two] of [[a,e],[e,w]]){
    const rad=8,x=two.x-one.x,y=two.y-one.y,l=Math.hypot(x,y)||1,nx=-y*rad/l,ny=x*rad/l;
    c.moveTo(one.x+nx,one.y+ny);c.lineTo(two.x+nx,two.y+ny);c.lineTo(two.x-nx,two.y-ny);c.lineTo(one.x-nx,one.y-ny);c.closePath();
   }
   c.moveTo(w.x+9,w.y);c.arc(w.x,w.y,9,0,TAU);
  }
  c.clip();
 }
 c.transform(1,0,-task.lean,task.squash,0,0);
 if(entry&&task.entryIndex===0&&A['rig_hero7_'+p.gait3d.view+'_zero']){
  const zero=A['rig_hero7_'+p.gait3d.view+'_zero'];
  c.drawImage(zero,-r.M.root[0]*r.k,-r.M.root[1]*r.k,r.M.zeroImageSize[0]*r.k,r.M.zeroImageSize[1]*r.k);
 }else if(entry){
  const data=m.entry,[w,h]=data.size,i=task.entryIndex;
  const sx=(i%data.cols)*(w+4)+2,sy=Math.floor(i/data.cols)*(h+4)+2;
  c.drawImage(entry,sx,sy,w,h,data.origin[0],data.origin[1],w*data.scale,h*data.scale);
 }else c.drawImage(board.surface,m.origin[0],m.origin[1],m.size[0]*m.scale,m.size[1]*m.scale);
 if(!entry&&p.mode==='read'&&['all','upper','body'].includes(pass))hero16TurnPage(c,m,f,r.acting15.u);
 c.restore();return true;
}

/* Continuous source-space gestures. Embedded with the V14 renderer. */
function hero14Turn(q,pivot,a){const C=Math.cos(a),S=Math.sin(a),x=q.x-pivot[0],y=q.y-pivot[1];return{x:pivot[0]+x*C-y*S,y:pivot[1]+x*S+y*C};}
function hero14WavePoint(p,point){
 const w=p.hero7.wave14,a=w.meta,[ex,ey]=a.elbow,[wx,wy]=a.wrist,dx=wx-ex,dy=wy-ey,L2=dx*dx+dy*dy,t=((point[0]-ex)*dx+(point[1]-ey)*dy)/L2;
 let q={x:point[0],y:point[1]};q=hero14Turn(q,a.wrist,w.angles.wrist*sm((t-.87)/.2));q=hero14Turn(q,a.elbow,w.angles.elbow*sm((t+.08)/.22));q=hero14Turn(q,a.pivot,w.angles.shoulder);
 return{x:w.shoulder.x+(q.x-a.pivot[0])*a.unit,y:w.shoulder.y+(q.y-a.pivot[1])*a.unit};
}
function prepareHero14Gesture(p){
 const r=p.hero7,V=p.gait3d.view,shoulder=r.translated(window.HERO14_ASSETS.shoulders[V].near);
 if(p.mode==='wave'){
  const a=window.HERO14_ASSETS.wave[V],cycle=TAU*p.t/a.period;
  r.wave14={key:a.key,crop:a.crop,meta:a,shoulder,angles:{shoulder:(V==='E'?.06:0)+.018*Math.sin(cycle),elbow:(V==='E'?.25:0)+.08*Math.sin(2*cycle-.4),wrist:(V==='E'?-.2:0)+.24*Math.sin(2*cycle)}};
  for(const[k,point]of Object.entries({elbow:a.elbow,wrist:a.wrist,handTip:a.handTip}))r.wave14[k]=hero14WavePoint(p,point);
  r.zero=false;
 }else{
  const list=window.HERO7_ACTIONS.parts.filter(a=>a.view===V&&a.action==='reach'&&a.attachmentType==='near'&&a.file),u=(1-Math.cos(mod(p.t/3.2)*TAU))/2,a=list[Math.min(list.length-1,Math.floor(u*list.length))];
  r.reach14={id:a.id,key:'rig_hero7_action_'+a.id,crop:[0,0,a.crop[2],a.crop[3]],meta:a,shoulder,oldShoulder:r.translated(a.zeroAnchor),angle:Math.sin(p.t*4)*.025};
  for(const[k,point]of Object.entries({elbow:a.elbow,wrist:a.end})){const q=hero14Turn({x:point[0],y:point[1]},a.pivot,r.reach14.angle),unit=185/a.sourceFigureHeight;r.reach14[k]={x:r.reach14.oldShoulder.x+(q.x-a.pivot[0])*unit,y:r.reach14.oldShoulder.y+(q.y-a.pivot[1])*unit};}
 }
 const gesture=r.wave14||r.reach14;
 for(const[k,q]of Object.entries({shoulder:gesture.shoulder,elbow:gesture.elbow,wrist:gesture.wrist}))r.joints['near_'+k]=q;
 // The legacy source-near chain is the actual debug/math-far chain.
 for(const[name,key]of [['shoulder_far','shoulder'],['arm_far','shoulder'],['forearm_far','elbow'],['hand_far','wrist']])if(p.bones[name])Object.assign(p.bones[name],{x:gesture[key].x*p.gait3d.flip,y:gesture[key].y});
 return p;
}
function hero14PaintMesh(c,im,crop,pos,unit,p,landmarks=[],resolution=[12,24]){
 const width=crop[2],height=crop[3],sample=hero11Raster(c,im,crop,unit*(p.scale*(p.hero7?.pixelDensity||1)));
 // Registered joints lie on cell vertices; regular cuts close to them are
 // removed to keep the cloth cells broad and numerically stable.
 const cuts=(length,count,axis)=>{const anchors=[0,length,...landmarks.map(q=>q[axis])],regular=Array.from({length:count-1},(_,i)=>(i+1)*length/count).filter(v=>anchors.every(a=>Math.abs(a-v)>8));return [...new Set([...anchors,...regular])].sort((a,b)=>a-b);},xs=cuts(width,resolution[0],0),ys=cuts(height,resolution[1],1);
 function tri(src,dst){
  const[u,v,w]=src,[a,b,d]=dst,den=u.x*(v.y-w.y)+v.x*(w.y-u.y)+w.x*(u.y-v.y);if(Math.abs(den)<1e-8)return;
  const co=(x,y,z)=>[(x*(v.y-w.y)+y*(w.y-u.y)+z*(u.y-v.y))/den,(x*(w.x-v.x)+y*(u.x-w.x)+z*(v.x-u.x))/den,(x*(v.x*w.y-w.x*v.y)+y*(w.x*u.y-u.x*w.y)+z*(u.x*v.y-v.x*u.y))/den],xx=co(a.x,b.x,d.x),yy=co(a.y,b.y,d.y),points=[a,b,d],sign=Math.sign((b.x-a.x)*(d.y-a.y)-(b.y-a.y)*(d.x-a.x))||1;
  if(Math.abs((b.x-a.x)*(d.y-a.y)-(b.y-a.y)*(d.x-a.x))<1e-8)return;
  const ns=points.map((q,i)=>{const z=points[(i+1)%3],dx=z.x-q.x,dy=z.y-q.y,L=Math.hypot(dx,dy)||1;return{x:sign*dy/L,y:-sign*dx/L};}),expanded=points.map((q,i)=>{const n=ns[i],m=ns[(i+2)%3],pad=Math.min(.6,.35/p.scale/Math.max(.002,1+n.x*m.x+n.y*m.y));return{x:q.x+(n.x+m.x)*pad,y:q.y+(n.y+m.y)*pad};});
  c.save();c.beginPath();expanded.forEach((q,i)=>i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y));c.closePath();c.clip();c.transform(xx[0],yy[0],xx[1],yy[1],xx[2],yy[2]);
  // Regular cells have no slivers. Bound UV extrapolation to their padded
  // rectangle; a second triangular AA edge would leave a mesh of pinholes.
  const pad=8,minX=Math.min(...src.map(q=>q.x))-pad,minY=Math.min(...src.map(q=>q.y))-pad,maxX=Math.max(...src.map(q=>q.x))+pad,maxY=Math.max(...src.map(q=>q.y))+pad;
  c.beginPath();c.rect(minX,minY,maxX-minX,maxY-minY);c.clip();
  c.drawImage(sample.image,...sample.crop,0,0,width,height);c.restore();
 }
 for(let row=1;row<ys.length;row++)for(let col=1;col<xs.length;col++){const x=xs[col-1],X=xs[col],y=ys[row-1],Y=ys[row],src=[{x,y},{x:X,y},{x,y:Y},{x:X,y:Y}],dst=src.map(q=>pos(q.x,q.y));tri([src[0],src[1],src[2]],[dst[0],dst[1],dst[2]]);tri([src[2],src[1],src[3]],[dst[2],dst[1],dst[3]]);}
}
function hero14DrawGesture(c,A,p){
 const r=p.hero7,w=r.wave14,reach=r.reach14,a=(w||reach).meta,im=A[(w||reach).key];if(!im)return;
 if(w){const crop=a.crop,points=[a.pivot,a.elbow,a.wrist,a.handTip].map(q=>[q[0]-crop[0],q[1]-crop[1]]);hero14PaintMesh(c,im,crop,(x,y)=>hero14WavePoint(p,[x+crop[0],y+crop[1]]),a.unit,p,points);}
 else{
  // The accepted forearm, cuff and hand are one rigid original draw. Only a
  // source-pixel upper sleeve bridges the corrected shoulder to the old elbow.
  const M=r.M,part=M.parts.near_arm,upper=A['rig_hero7_'+p.gait3d.view+'_near_arm'],s=r.k,sp=M.joints.near_shoulder,ep=M.joints.near_elbow,dx=(ep[0]-sp[0])*s,dy=(ep[1]-sp[1])*s,X=reach.elbow.x-reach.shoulder.x,Y=reach.elbow.y-reach.shoulder.y;
  if(upper){const b=part.spriteBox,h=Math.min(upper.height,ep[1]-b[1]-8);c.save();c.translate(reach.shoulder.x,reach.shoulder.y);c.rotate(Math.atan2(Y,X));c.scale(Math.hypot(X,Y)/Math.hypot(dx,dy),1);c.rotate(-Math.atan2(dy,dx));c.drawImage(upper,0,0,upper.width,h,(b[0]-sp[0])*s,(b[1]-sp[1])*s,upper.width*s,h*s);c.restore();}
  const unit=185/a.sourceFigureHeight;c.save();c.translate(reach.oldShoulder.x,reach.oldShoulder.y);c.rotate(reach.angle);c.drawImage(im,-a.pivotLocal[0]*unit,-a.pivotLocal[1]*unit,im.width*unit,im.height*unit);c.restore();
 }
}
function hero14DrawStraps(c,A,p){
 const r=p.hero7,M=r.M,a=window.HERO14_ASSETS.straps[p.gait3d.view],im=A[a.key];if(!im)return;const pivot=r.bodyPivot||{x:0,y:0};c.save();c.translate(pivot.x+r.bodyShift.x,pivot.y+r.bodyShift.y);c.rotate(r.bodyAngle||0);c.beginPath();c.rect(-200,-300,400,(M.joints.near_shoulder[1]+24-M.root[1])*r.k-pivot.y+300);c.clip();c.drawImage(im,-M.root[0]*r.k-pivot.x,-M.root[1]*r.k-pivot.y,im.width*r.k,im.height*r.k);c.restore();
}
function hero14DrawTrunk(c,A,p){
 const r=p.hero7,M=r.M,V=p.gait3d.view,a=window.HERO14_ASSETS.trunks[V],im=A[a.key];if(!im)return;const k=r.k,pivot=r.bodyPivot||{x:0,y:0};
 c.save();c.translate(pivot.x+r.bodyShift.x,pivot.y+r.bodyShift.y);c.rotate(r.bodyAngle||0);
 c.save();c.beginPath();a.clip.forEach(([x,y],i)=>{x=(x-M.root[0])*k-pivot.x;y=(y-M.root[1])*k-pivot.y;i?c.lineTo(x,y):c.moveTo(x,y);});c.closePath();c.clip();if(V==='E'){c.beginPath();[[-200,-300],[600,-300],[600,700],[126,700],[126,438],[90,412],[-200,412]].forEach(([x,y],i)=>{x=(x-M.root[0])*k-pivot.x;y=(y-M.root[1])*k-pivot.y;i?c.lineTo(x,y):c.moveTo(x,y);});c.closePath();c.clip();}const b=a.targetBox,bodyCrop=[a.crop[0],a.crop[1],a.crop[2],Math.round(a.crop[3]*.94)];c.drawImage(im,...bodyCrop,(b[0]-M.root[0])*k-pivot.x,(b[1]-M.root[1])*k-pivot.y,b[2]*k,b[3]*k);c.restore();
 // Preserve the approved neck and collar pixels without bringing back sleeves.
 const old=A['rig_hero7_'+V+'_underpaint'],part=M.parts.underpaint;if(old){const [nx,ny]=M.neck,b=part.spriteBox,x=nx-40,y=ny-15;c.drawImage(old,x-b[0],y-b[1],80,25,(x-M.root[0])*k-pivot.x,(y-M.root[1])*k-pivot.y,80*k,25*k);}
 c.restore();
}
function hero14DrawWaist(c,A,p,pass){
 const r=p.hero7,M=r.M,V=p.gait3d.view,a=window.HERO14_ASSETS.trunks[V],im=A[a.key];if(!im)return;
 const n=r.joints.near_hip,f=r.joints.far_hip,sn=M.joints.near_hip,sf=M.joints.far_hip,top=r.translated([(sn[0]+sf[0])/2,(sn[1]+sf[1])/2-31]),bottom={x:(n.x+f.x)/2,y:(n.y+f.y)/2+3},topHalf=Math.abs(sn[0]-sf[0])*r.k/2+(V==='E'?12:8),bottomHalf=Math.min(topHalf-1,Math.abs(n.x-f.x)/2+11);
 const b=a.crop,crop=[Math.round(b[0]+b[2]*.25),Math.round(b[1]+b[3]*.975),Math.round(b[2]*.5),Math.max(3,Math.round(b[3]*.018))];
 c.save();if(pass==='lower'){c.beginPath();c.rect(-110,-54,220,100);c.clip();}hero14PaintMesh(c,im,crop,(x,y)=>{const v=y/crop[3],half=mix(topHalf,bottomHalf,v);return{x:mix(top.x,bottom.x,v)+(x/crop[2]*2-1)*half,y:mix(top.y,bottom.y,v)};},r.k,p,[],[1,1]);c.restore();
}
function hero14DrawSocket(c,A,p){
 const r=p.hero7,M=r.M,V=p.gait3d.view;if(V!=='NE'||r.weight<=0)return;const a=M.parts.near_arm,im=A['rig_hero7_NE_near_arm'],b=a.spriteBox,pivot=r.bodyPivot;if(!im)return;const h=M.joints.near_shoulder[1]+4-b[1];c.save();c.translate(pivot.x+r.bodyShift.x,pivot.y+r.bodyShift.y);c.rotate(r.bodyAngle||0);c.drawImage(im,0,0,im.width,h,(b[0]-M.root[0])*r.k-pivot.x,(b[1]-M.root[1])*r.k-pivot.y,b[2]*r.k,h*r.k);c.restore();
}

/* Source-space rig. Original zero pixels and landmarks are the authority.
   This file is embedded in rig.js by build-hero-v14.mjs, not a separate loader. */
function prepareHero7Legacy(p){
 const g=p.gait3d,M=window.HERO7_PARTS?.directions[g.view];if(!M)return p;
 const k=185/M.zeroImageSize[1],F=g.flip,J=M.joints;
 const xy=a=>({x:(a[0]-M.root[0])*k,y:(a[1]-M.root[1])*k});
 const moving=!!p.options.walk,weight=p.options.route?(moving?sm(p.options.route.startAge/.18):1-sm((p.options.route.stopAge||0)/.24)):(moving?sm(p.t/.18):0);
 const restHip=g.profile.ankle+g.profile.upperLeg+g.profile.lowerLeg;
 const delta=q=>{const a=g.project(q);return {x:a.x*F,y:a.y};};
 const bodyShift={x:g.points.pelvis.l*.25,y:restHip-g.points.pelvis.z};
 const translated=a=>{const n=xy(a);return {x:n.x+bodyShift.x,y:n.y+bodyShift.y};};
 const joints={},segments=[],legs=[];
 const mean=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
 for(const [i,side]of ['near','far'].entries()){
  const physical=g.legs[i],lat=(i?-1:1)*-g.profile.hip;
  const rest={hip:v3(lat,0,restHip),knee:v3(lat,0,g.profile.ankle+g.profile.lowerLeg),ankle:v3(lat,0,g.profile.ankle)};
  for(const key of ['hip','knee','ankle']){
   const origin=xy(J[side+'_'+key]),n=delta(physical[key]),z=delta(rest[key]);
   joints[side+'_'+key]={x:origin.x+(n.x-z.x)*weight,y:origin.y+(n.y-z.y)*weight};
  }
  legs.push({side,phase:physical.u,planted:physical.planted,rotation:physical.roll*weight});
  const shoulder=translated(J[side+'_shoulder']),elbow0=xy(J[side+'_elbow']),wrist0=xy(J[side+'_wrist']),shoulder0=xy(J[side+'_shoulder']);
  const a=g.arms[i],sin=Math.sin(['S','SE','E','NE','N'].indexOf(g.view)*PI/4),cos=Math.cos(['S','SE','E','NE','N'].indexOf(g.view)*PI/4);
  // The view-specific sleeve is hinged at its original shoulder, never stretched sideways.
  const swing=a.swing*weight*(g.running?.85:.8),elbowFlex=(g.running?.50:.13)*weight;
  const upper={x:elbow0.x-shoulder0.x,y:elbow0.y-shoulder0.y},lower={x:wrist0.x-elbow0.x,y:wrist0.y-elbow0.y};
  const turn=(v,ang)=>({x:v.x*Math.cos(ang)-v.y*Math.sin(ang),y:v.x*Math.sin(ang)+v.y*Math.cos(ang)});
  const u=turn(upper,-swing*sin),l=turn(lower,-(swing+elbowFlex)*sin);
  const elbow={x:shoulder.x+u.x,y:shoulder.y+u.y+(Math.cos(swing)-1)*Math.abs(upper.y)*(1-sin)};
  const wrist={x:elbow.x+l.x,y:elbow.y+l.y+(Math.cos(swing+elbowFlex)-1)*Math.abs(lower.y)*(1-sin)+cos*swing*3};
  Object.assign(joints,{[side+'_shoulder']:shoulder,[side+'_elbow']:elbow,[side+'_wrist']:wrist});
 }
 p.hero7={M,k,xy,translated,joints,legs,bodyShift,weight,segments,zero:(p.t<=1e-6&&!p.options.route)||(weight<1e-6&&!['wave','reach','read','carry'].includes(p.mode))};
 // Expose the joints that are actually rendered, so the lab overlay is not a different skeleton.
 const named={pelvis:translated(M.parts.pelvis.pivot),spine:translated(M.neck),neck:translated(M.neck),head:translated(M.neck),bag:translated(M.parts.torso.pivot)};
 for(const [i,side]of ['near','far'].entries()){
  const mathSide=i?'near':'far';for(const [name,key]of [['thigh','hip'],['shin','knee'],['foot','ankle'],['arm','shoulder'],['shoulder','shoulder'],['forearm','elbow'],['hand','wrist']])named[name+'_'+mathSide]=joints[side+'_'+key];
 }
 for(const [name,q]of Object.entries(named))if(p.bones[name])Object.assign(p.bones[name],{x:q.x*F,y:q.y});
 return p;
}
// A heading is an authored camera view; pitch changes use separate drawings.
// All attachments share a measured ankle socket, heel and forefoot contacts.
function heroShoeCycle(view,u,running){
 const V=window.HERO9_SHOES?.views[view];if(!V)return null;
 const A=hero16Footwear(view,V.attachments),flat=A.flat,center=[(flat.heel[0]+flat.toe[0])/2,(flat.heel[1]+flat.toe[1])/2];
 // The returning foot must unfold through the intermediate toe-down and flat
 // drawings before lifting its toe for landing. Do not skip from a folded
 // recovery directly to heel strike: those are opposite visible surfaces.
 const keys=running?[[0,'heel'],[.075,'flat'],[.20,'flat'],[.34,'toe'],[.46,'recovery'],[.53,'recovery'],[.64,'toe'],[.78,'flat'],[.92,'heel'],[1,'heel']]
  :[[0,'heel'],[.12,'flat'],[.40,'flat'],[.62,'toe'],[.73,'toe'],[.86,'flat'],[.97,'heel'],[1,'heel']];
 let j=1;while(j<keys.length-1&&u>keys[j][0])j++;
 const a=keys[j-1],b=keys[j],t=sm((u-a[0])/(b[0]-a[0]));
 const activeAnchor=u<(running?.20:.40)?'heel':'toe';
 let entries=(a[1]===b[1]?[[a[1],1]]:[[a[1],1-t],[b[1],t]]).filter(q=>q[1]>1e-8);
 // Rear-oblique walking used the full recovery-grade toe drawing, raising
 // the ankle by 8.8 design pixels. Keep a modest walking push-off; running
 // retains the deeper fold. Contact timing and ground travel are unchanged.
 if(view==='NE'&&!running){
  const weights={};for(const [state,w]of entries){weights[state]=(weights[state]||0)+w*(state==='toe'?.60:1);if(state==='toe')weights.flat=(weights.flat||0)+w*.40;}
  entries=Object.entries(weights).filter(([,w])=>w>1e-8);
 }
 const layers=entries.map(([state,alpha])=>{
  const m=view==='N'&&state==='heel'?A.flat:A[state],contact=state==='heel'?'heel':state==='flat'?activeAnchor:'toe';
  const sideRun=view==='E'&&running,flatAngle=Math.atan2(flat.toe[1]-flat.heel[1],flat.toe[0]-flat.heel[0]),paintAngle=Math.atan2(m.toe[1]-m.heel[1],m.toe[0]-m.heel[0]),angle=sideRun?-(paintAngle-flatAngle)*.55:0,C=Math.cos(angle),S=Math.sin(angle),point=key=>{const x=(m[key][0]-m.pivot[0])*m.unit,y=(m[key][1]-m.pivot[1])*m.unit;return{x:x*C-y*S,y:x*S+y*C};},points={heel:point('heel'),toe:point('toe')},at=points[contact];
  const offset=sideRun?{x:(flat[contact][0]-center[0])*flat.unit-at.x,y:(flat[contact][1]-center[1])*flat.unit-at.y}:{x:(m.pivot[0]-m[contact][0]+flat[contact][0]-center[0])*m.unit,y:(m.pivot[1]-m[contact][1]+flat[contact][1]-center[1])*m.unit};
  return{state,alpha,meta:m,offset,points};
 });
 const offset=layers.reduce((o,a)=>({x:o.x+a.offset.x*a.alpha,y:o.y+a.offset.y*a.alpha}),{x:0,y:0});
 const vector=key=>layers.reduce((o,a)=>({x:o.x+a.points[key].x*a.alpha,y:o.y+a.points[key].y*a.alpha}),{x:0,y:0});
 const targetHeel=vector('heel'),targetToe=vector('toe');
 // Switch the visible surface at the projected edge-on moment, rather than
 // blindly at 50% time. This prevents folding a front/back sole strip inside out.
 const targetOrder=[0,targetHeel.y,targetToe.y];
 const eligible=layers.filter(l=>{
  if(!['S','N'].includes(view))return true;
  const a=l.meta,ys=[0,(a.heel[1]-a.pivot[1])*a.unit,(a.toe[1]-a.pivot[1])*a.unit];
  return ys.every((y,i)=>ys.every((z,j)=>(z-y)*(targetOrder[j]-targetOrder[i])>=-1e-7));
 });
 const selected=(eligible.length?eligible:layers).reduce((a,b)=>a.alpha>b.alpha?a:b),attachment=selected.meta;
 const hx=(attachment.heel[0]-attachment.pivot[0])*attachment.unit,hy=(attachment.heel[1]-attachment.pivot[1])*attachment.unit,tx=(attachment.toe[0]-attachment.pivot[0])*attachment.unit,ty=(attachment.toe[1]-attachment.pivot[1])*attachment.unit;
 const det=hx*ty-tx*hy;
 const warp=Math.abs(det)<=.05?[[0,0],[hy,targetHeel.y],[ty,targetToe.y]].sort((a,b)=>a[0]-b[0]):null;
 const matrix=warp?[1,0,0,1]:[(targetHeel.x*ty-targetToe.x*hy)/det,(targetHeel.y*ty-targetToe.y*hy)/det,(targetToe.x*hx-targetHeel.x*tx)/det,(targetToe.y*hx-targetHeel.y*tx)/det];
 const transformed=(x,y)=>({x:matrix[0]*x+matrix[2]*y,y:matrix[1]*x+matrix[3]*y});
 // Collinear front/back sockets need longitudinal strips: a single scale
 // cannot preserve the heel, ankle and toe while the visible sole rolls over.
 return{layers,selected,matrix,warp,offset,targetHeel,targetToe,heel:warp?targetHeel:transformed(hx,hy),toe:warp?targetToe:transformed(tx,ty),heading:V.heading,anchor:activeAnchor,anchorOffset:{x:(flat[activeAnchor][0]-center[0])*flat.unit,y:(flat[activeAnchor][1]-center[1])*flat.unit}};
}
// V11 uses one anatomical skeleton at every authored view. The old source
// landmarks register cloth only; they no longer invent different leg lengths.
function hero11Shoe(view,u,running){
 const source=heroShoeCycle(view,u,running);if(!source)return null;
 const size=.84,point=q=>({x:q.x*size,y:q.y*size});
 const layer=a=>({...a,offset:point(a.offset),meta:{...a.meta,unit:a.meta.unit*size}});
 return {...source,layers:source.layers.map(layer),selected:layer(source.selected),
  offset:point(source.offset),targetHeel:point(source.targetHeel),targetToe:point(source.targetToe),
  heel:point(source.heel),toe:point(source.toe),anchorOffset:point(source.anchorOffset),
  warp:source.warp?.map(a=>a.map(v=>v*size))};
}
function prepareHero7(p){
 const g=p.gait3d,M=window.HERO7_PARTS?.directions[g.view];if(!M)return p;
 if(!p.options.walk && Object.hasOwn(hero15ActionPeriods,p.mode) && (p.mode!=='idle'||!p.options.route||(p.options.route.stopAge||0)>=.24))return hero15Prepare(p);
 const pr=g.profile,k=185/M.zeroImageSize[1],F=g.flip,source=M.joints;
 const theta=['S','SE','E','NE','N'].indexOf(g.view)*PI/4,sn=Math.sin(theta),cs=Math.cos(theta);
 const actualSn=Math.sin(g.heading),actualCs=Math.cos(g.heading);
 const xy=a=>({x:(a[0]-M.root[0])*k,y:(a[1]-M.root[1])*k});
 const projected=q=>{const a=g.project(q);return{x:a.x*F,y:a.y};};
 const offset3=q=>{const x=q.x*F,l=x*actualCs,f=x*actualSn;return v3(l,f,(-l*actualSn+f*actualCs)*G-q.y);};
 const route=p.options.route,moving=!!p.options.walk;
 const weight=route?(moving?sm(route.startAge/.22):1-sm((route.stopAge||0)/.24)):(moving?sm(p.t/.22):0);
 const footNear=xy(source.near_ground),footFar=xy(source.far_ground);
 const headingIndex=mod(g.heading/TAU)*8,headingLo=Math.floor(headingIndex),headingMix=headingIndex-headingLo;
 const viewAt=index=>{const n=(index+8)%8;return {view:['S','SE','E','NE','N','NE','E','SE'][n],flip:n>4?-1:1};};
 const calibrate=(index,phase,shoeOnly=false)=>{
  const v=viewAt(index),m=window.HERO7_PARTS.directions[v.view],s=185/m.zeroImageSize[1];
  if(shoeOnly){const a=hero11Shoe(v.view,phase,g.running),b=hero11Shoe(v.view,.20,false);return{x:(a.offset.x-b.offset.x)*v.flip,y:a.offset.y+pr.ankle};}
  return{x:((m.joints.near_ground[0]+m.joints.far_ground[0])/2-m.root[0])*s*v.flip,y:((m.joints.near_ground[1]+m.joints.far_ground[1])/2-m.root[1])*s};
 };
 const calibration=(phase,shoeOnly=false)=>{const a=calibrate(headingLo,phase,shoeOnly),b=calibrate(headingLo+1,phase,shoeOnly);return{x:mix(a.x,b.x,headingMix)*F,y:mix(a.y,b.y,headingMix)};};
 const groundCenter=calibration(0);
 const hipNear=xy(source.near_hip),hipFar=xy(source.far_hip);
 const bodyPivot={x:(hipNear.x+hipFar.x)/2,y:(hipNear.y+hipFar.y)/2};
 const chains=[],joints={},legs=[],runArms={};
 let drop=0;
 for(const[i,side]of ['near','far'].entries()){
  const physicalIndex=F<0?1-i:i,foot=g.legs[physicalIndex],shoe=hero11Shoe(g.view,foot.u,g.running),flat=hero11Shoe(g.view,.20,false);
  const restShift=flat?{x:-flat.offset.x,y:0}:{x:0,y:0};
  const delta=shoe?offset3(calibration(foot.u,true)):v3(0,0,0);
  const ankle=add(foot.ankle,delta);
  if(g.running&&!foot.planted){const swing=clamp((foot.u-.34)/.66,0,1);ankle.z-=(2.5+2.5*Math.abs(cs))*Math.pow(Math.sin(Math.PI*swing),2);}
  const hip={...foot.hip,z:g.points.pelvis.z};
  const reach=pr.upperLeg+pr.lowerLeg-.045,flatDistance=Math.hypot(ankle.l-hip.l,ankle.f-hip.f);
  drop=Math.max(drop,hip.z-ankle.z-Math.sqrt(Math.max(.01,reach*reach-flatDistance*flatDistance)));
  chains.push({side,i,physicalIndex,foot,shoe,flat,restShift,ankle,hip});
 }
 const hipZ=g.points.pelvis.z-drop;
 const pelvisScreen=projected(v3(g.points.pelvis.l,0,hipZ));
 const bodyShift={x:(groundCenter.x+pelvisScreen.x-bodyPivot.x)*weight,y:(groundCenter.y+pelvisScreen.y-bodyPivot.y)*weight};
 const beat=TAU*(g.phase-(F<0?.5:0));
 // The chest tips into travel. The lateral bank follows the supporting foot,
 // while two small nods per stride follow compression and release.
 const bodyAngle=((g.running?.102:.027)*sn
   +Math.cos(beat-.8)*cs*(g.running?.016:.021)
   +Math.sin(2*beat-.35)*sn*(g.running?.013:.005))*weight;
 const translated=a=>{const q=xy(a),x=q.x-bodyPivot.x,y=q.y-bodyPivot.y,C=Math.cos(bodyAngle),S=Math.sin(bodyAngle);return{x:bodyPivot.x+x*C-y*S+bodyShift.x,y:bodyPivot.y+x*S+y*C+bodyShift.y};};
 for(const chain of chains){
  const {side,i,physicalIndex,foot,shoe,restShift}=chain;
  const hip={...chain.hip,z:hipZ},solved=solve(hip,chain.ankle,pr.upperLeg,pr.lowerLeg);
  const target={};
  for(const[name,point]of [['hip',hip],['knee',solved.knee],['ankle',solved.ankle]]){
   const actual=projected(point),rest=xy(source[side+'_'+name]);
   target[name]={x:groundCenter.x+actual.x,y:groundCenter.y+actual.y};
   joints[side+'_'+name]={x:mix(rest.x,target[name].x,weight),y:mix(rest.y,target[name].y,weight)};
  }
  const ankle=joints[side+'_ankle'];
  const sole=shoe?{x:ankle.x-shoe.offset.x-restShift.x,y:ankle.y-shoe.offset.y}:{...ankle};
  const contact=shoe?{x:ankle.x+shoe[shoe.anchor].x,y:ankle.y+shoe[shoe.anchor].y,kind:shoe.anchor,grounded:foot.planted}:{...sole};
  const ground=projected(v3(foot.ankle.l,foot.ankle.f,0));
  legs.push({side,physicalIndex,phase:foot.u,planted:foot.planted,rotation:foot.roll*weight*.65,
   upper:pr.upperLeg,lower:pr.lowerLeg,solved,origin:hip,goal:chain.ankle,shoe,sole,activeContact:contact,
   lane:pr.hip,depth:ground.y,restShift,anatomical:true});
  // Physical side, complete figure reflection and floor contact all use the
  // same correspondence. W is not an independently retimed E.
  const mathSide=foot.side;
  Object.assign(g.points,{['hip_'+mathSide]:hip,['thigh_'+mathSide]:hip,['shin_'+mathSide]:solved.knee,['foot_'+mathSide]:solved.ankle});
  // g.legs keeps the original ground-contact path for route capture. The
  // rendered shoe socket belongs to this attachment chain, not that path.
  const armPhase=mod(foot.u),angle=TAU*armPhase;
  // The arm passes the hip during single support. Its elbow closes on the
  // forward stroke; the trailing wrist lags as the shoulder reverses.
  const swing=-(g.running?.85:.43)*Math.cos(angle-.13)
    +(g.running?.045:.022)*Math.sin(2*angle-.40);
  const front=(1-Math.cos(angle-.68))*.5;
  const rearDepth=Math.max(0,-actualCs);
  // On a receding run the fist swings away from the viewer. Ease the bend
  // through that reach, keeping the outside of the sleeve visible at the hip.
  const flex=g.running?.82+(.66-.76*rearDepth*rearDepth)*front:.15+.22*front;
  const swingUnit=clamp(swing/(g.running?.78:.33),-1,1),out=physicalIndex===0?-1:1;
  const spread=g.running?.12-.035*swingUnit+.16*rearDepth*front:.075-.025*swingUnit;
  const foreSpread=(g.running?.025-.075*swingUnit:.015-.045*swingUnit)-(g.running?.25*Math.pow(Math.abs(actualCs),4):0);
  const upper=v3(out*Math.sin(spread),Math.sin(swing)*Math.cos(spread),-Math.cos(swing)*Math.cos(spread));
  const lower=v3(out*Math.sin(foreSpread),Math.sin(swing+flex)*Math.cos(foreSpread),-Math.cos(swing+flex)*Math.cos(foreSpread));
  const oldShoulder=translated(source[side+'_shoulder']),registeredShoulder=translated(window.HERO14_ASSETS?.shoulders[g.view]?.[side]||source[side+'_shoulder']),shoulder={x:mix(oldShoulder.x,registeredShoulder.x,weight),y:mix(oldShoulder.y,registeredShoulder.y,weight)};
  if(side==='far'&&g.view==='E')shoulder.x-=2.5*weight;
  if(g.running&&g.view==='E'&&side==='far')shoulder.x=mix(shoulder.x,translated(M.neck).x,weight);
  const u=projected(mul(upper,pr.upperArm)),v=projected(mul(lower,pr.forearm));
  const e0=xy(source[side+'_elbow']),w0=xy(source[side+'_wrist']);
  joints[side+'_shoulder']=shoulder;
  joints[side+'_elbow']={x:mix(e0.x,shoulder.x+u.x,weight),y:mix(e0.y,shoulder.y+u.y,weight)};
  joints[side+'_wrist']={x:mix(w0.x,shoulder.x+u.x+v.x,weight),y:mix(w0.y,shoulder.y+u.y+v.y,weight)};
  const arm=g.arms[physicalIndex];
  const distalDepth=(-upper.l*pr.upperArm-lower.l*pr.forearm)*actualSn+(upper.f*pr.upperArm+lower.f*pr.forearm)*actualCs;
  Object.assign(arm,{swing:swing*weight,flex:flex*weight,phase:armPhase,distalDepth});
  const oldAttachment=window.HERO8_ARMS?.views[g.view],pivotY={SE:228,E:200,NE:206}[g.view],attachment=oldAttachment?{...oldAttachment,pivot:pivotY?[oldAttachment.pivot[0],pivotY]:oldAttachment.pivot}:null;
  if(g.running&&attachment){
   // Separate side registration owns the artwork. It never overrides the
   // already solved elbow and wrist, and does not shorten the far skeleton.
   const anatomicalSide=side==='near'?'R':'L',registered=window.HERO12_ARMS?.views[g.view]?.[anatomicalSide];
   runArms[side]=registered?{...registered,pivot:g.view==='S'?[registered.pivot[0],registered.pivot[1]-30]:registered.pivot,mir:1}:{...attachment,mir:side==='far'&&g.view!=='E'?-1:1,unit:attachment.unit};
   if(g.view==='N'&&registered){
    // A rear-view fist travels mostly in depth. Preserve the bent silhouette
    // with a continuous shoulder-local transform as the visible arm shortens.
    const a=runArms[side],forward=(1-Math.cos(angle-.13))*.5;
    const scaleY=mix(1.17,.65,forward),scaleX=.87+.09*(1-forward);
    const shear=(side==='near'?1:-1)*(.10+.22*forward);
    const bind=point=>{
     const xx=(point[0]-a.pivot[0])*a.unit,yy=(point[1]-a.pivot[1])*a.unit;
     return {x:shoulder.x+xx*scaleX+yy*shear,y:shoulder.y+yy*scaleY};
    };
    const elbow=bind(a.elbow),wrist=bind(a.end);
    joints[side+'_elbow']={x:mix(e0.x,elbow.x,weight),y:mix(e0.y,elbow.y,weight)};
    joints[side+'_wrist']={x:mix(w0.x,wrist.x,weight),y:mix(w0.y,wrist.y,weight)};
    a.rearFrame=[scaleX,0,shear,scaleY];
   }
  }
 }
 p.hero7={M,k,xy,translated,joints,legs,runArms,bodyShift,bodyPivot,bodyAngle,beat,sideProjection:sn,weight,zero:weight<1e-7,v8:true,v9:true,v10:true,v11:true,v12:true,v13:true,v14:true,drop};
 hero16BindSleeves(p);
 const named={pelvis:translated(M.parts.pelvis.pivot),spine:translated(M.neck),neck:translated(M.neck),head:translated(M.neck),bag:translated(M.parts.torso.pivot)};
 for(const [i,side]of ['near','far'].entries()){
  const mathSide=chains[i].foot.side;
  for(const[name,key]of [['thigh','hip'],['shin','knee'],['foot','ankle'],['arm','shoulder'],['shoulder','shoulder'],['forearm','elbow'],['hand','wrist']])named[name+'_'+mathSide]=joints[side+'_'+key];
  const c=p.contacts[chains[i].physicalIndex],l=legs[i];
  // Preserve the public ground-path contact contract used by navigation and
  // start/stop capture. Rendered attachment landmarks are exposed separately.
  if(c){c.renderedSole={x:p.x+l.sole.x*F*p.scale,y:p.y+l.sole.y*p.scale};c.ankle={x:p.x+joints[side+'_ankle'].x*F*p.scale,y:p.y+joints[side+'_ankle'].y*p.scale};}
 }
 for(const[name,q]of Object.entries(named))if(p.bones[name])Object.assign(p.bones[name],{x:q.x*F,y:q.y});
 return p;
}

const hero11RasterCache=new WeakMap();
function hero11Raster(c,im,crop,pixelScale){
 const level=Math.max(0,Math.min(8,Math.floor(Math.log2(1/Math.max(.001,pixelScale)))));if(!level)return {image:im,crop};
 const canvas=(w,h)=>{if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(w,h);const d=c.canvas?.ownerDocument;if(d){const v=d.createElement('canvas');v.width=w;v.height=h;return v;}try{return new c.canvas.constructor(w,h);}catch{return null;}};
 let atlas=hero11RasterCache.get(im);if(!atlas){atlas=new Map();hero11RasterCache.set(im,atlas);}const key=crop.join(',');let levels=atlas.get(key);
 if(!levels){const cv=canvas(crop[2],crop[3]);if(!cv)return {image:im,crop};cv.hero11Source=im;cv.hero11Crop=crop.slice();cv.getContext('2d').drawImage(im,...crop,0,0,crop[2],crop[3]);levels=[cv];atlas.set(key,levels);}
 for(let i=levels.length;i<=level;i++){const old=levels[i-1],cv=canvas(Math.max(1,Math.ceil(old.width/2)),Math.max(1,Math.ceil(old.height/2)));if(!cv)break;cv.hero11Source=im;cv.hero11Crop=crop.slice();const cx=cv.getContext('2d');cx.imageSmoothingEnabled=true;cx.imageSmoothingQuality='high';cx.drawImage(old,0,0,old.width,old.height,0,0,cv.width,cv.height);levels.push(cv);}
 const image=levels[Math.min(level,levels.length-1)];return {image,crop:[0,0,image.width,image.height]};
}

const hero12AssetKeys=new WeakMap();
function hero12AssetOutline(A,image,crop){let keys=hero12AssetKeys.get(A);if(!keys){keys=new WeakMap();for(const[key,im]of Object.entries(A))if(im&&typeof im==='object')keys.set(im,key);hero12AssetKeys.set(A,keys);}return window.HERO12_OUTLINES?.[keys.get(image)+'|'+crop.join(',')];}

function drawHero7(c,A,p,pass){
 const basis=c.getTransform?.();
 p.hero7.pixelDensity=basis?Math.max(Math.hypot(basis.a,basis.b),Math.hypot(basis.c,basis.d)):1;
 if(!p.hero7.v11)return drawHero7Legacy(c,A,p,pass);
 const r=p.hero7,g=p.gait3d,M=r.M,V=g.view,F=g.flip,k=r.k,J=r.joints;
 const includeLower=['all','lower'].includes(pass),includeUpper=['all','upper','body'].includes(pass);
 const actionParts=window.HERO7_ACTIONS?.parts||[],action=p.mode==='carry'?'read':p.mode;
 const lookup=(act,type)=>actionParts.filter(a=>a.view===V&&a.action===act&&a.attachmentType===type&&a.file);
 c.save();c.translate(p.x,p.y);c.scale(p.scale*F,p.scale);
 function raw(part,offset=r.bodyShift){if(part==='underpaint'&&r.weight>0){hero14DrawTrunk(c,A,p);return;}const a=M.parts[part],im=A['rig_hero7_'+V+'_'+part];if(!a?.visible||!im)return;const b=a.spriteBox,hh=part==='underpaint'?Math.min(im.height,({S:606,SE:606,E:602,NE:606,N:606})[V]-400):im.height,pivot=r.bodyPivot||{x:0,y:0};c.save();c.translate(pivot.x+offset.x,pivot.y+offset.y);c.rotate(r.bodyAngle||0);if(part==='pelvis_cap'){const center=(b[0]+b[2]/2-M.root[0])*k-pivot.x;c.translate(center,0);c.scale(Math.max(.8,1-3/(b[2]*k)),1);c.translate(-center,0);}c.drawImage(im,0,0,im.width,hh,(b[0]-M.root[0])*k-pivot.x,(b[1]-M.root[1])*k-pivot.y,b[2]*k,hh*k);c.restore();}
 function segment(part,start,end){const a=M.parts[part],im=A['rig_hero7_'+V+'_'+part];if(!a?.visible||!im)return;const b=a.spriteBox,dx=(a.end[0]-a.pivot[0])*k,dy=(a.end[1]-a.pivot[1])*k,oldLen=Math.hypot(dx,dy),nx=end.x-start.x,ny=end.y-start.y;
  c.save();c.translate(start.x,start.y);c.rotate(Math.atan2(ny,nx));c.scale(clamp(Math.hypot(nx,ny)/oldLen,.52,1.08),1);c.rotate(-Math.atan2(dy,dx));c.drawImage(im,(b[0]-a.pivot[0])*k,(b[1]-a.pivot[1])*k,b[2]*k,b[3]*k);c.restore();
 }
 function triangle(im,src,dst,region,logicalSize){
  const [u,v,w]=src,[a,b,d]=dst,den=u.x*(v.y-w.y)+v.x*(w.y-u.y)+w.x*(u.y-v.y);if(Math.abs(den)<1e-7)return;
  const co=(x,y,z)=>[(x*(v.y-w.y)+y*(w.y-u.y)+z*(u.y-v.y))/den,(x*(w.x-v.x)+y*(u.x-w.x)+z*(v.x-u.x))/den,(x*(v.x*w.y-w.x*v.y)+y*(w.x*u.y-u.x*w.y)+z*(u.x*v.y-v.x*u.y))/den];
  if(Math.abs((b.x-a.x)*(d.y-a.y)-(b.y-a.y)*(d.x-a.x))<1e-8)return;
  const xx=co(a.x,b.x,d.x),yy=co(a.y,b.y,d.y),points=[a,b,d],sign=Math.sign((b.x-a.x)*(d.y-a.y)-(b.y-a.y)*(d.x-a.x))||1,pad=.42/p.scale;
  const normals=points.map((q,i)=>{const z=points[(i+1)%3],dx=z.x-q.x,dy=z.y-q.y,l=Math.hypot(dx,dy)||1;return{x:sign*dy/l,y:-sign*dx/l};});
  const expanded=points.map((q,i)=>{const n=normals[i],m=normals[(i+2)%3],v=Math.min(.8,pad/Math.max(.002,1+n.x*m.x+n.y*m.y));return{x:q.x+(n.x+m.x)*v,y:q.y+(n.y+m.y)*v};});
  c.save();c.beginPath();c.moveTo(expanded[0].x,expanded[0].y);for(const q of expanded.slice(1))c.lineTo(q.x,q.y);c.closePath();c.clip();c.transform(xx[0],yy[0],xx[1],yy[1],xx[2],yy[2]);if(region)c.drawImage(im,...region,0,0,logicalSize?.[0]??region[2],logicalSize?.[1]??region[3]);else c.drawImage(im,0,0);c.restore();
 }
 // Only a narrow bend band connects the view-specific source limb. Its original
 // cross-section is retained; feet and held objects are separate rigid artwork.
 function cloth(part,names,custom){
  const a=custom?.meta||M.parts[part],im=custom?.image||A['rig_hero7_'+V+'_'+part];if(!a?.visible||!im)return false;
  const b=a.spriteBox,rs=custom?.rest||names.map(n=>M.joints[n]),ts=custom?.targets||names.map(n=>J[n]),unit=custom?.unit||k;
  if(!custom){const offsets=rs.map((q,i)=>{const z=r.xy(q);return{x:ts[i].x-z.x,y:ts[i].y-z.y};});if(offsets.every(q=>Math.hypot(q.x-offsets[0].x,q.y-offsets[0].y)<.001)){c.drawImage(im,(b[0]-M.root[0])*k+offsets[0].x,(b[1]-M.root[1])*k+offsets[0].y,b[2]*k,b[3]*k);return true;}}
  const arm=names[0].includes('shoulder'),frontal=arm&&['S','N'].includes(V);
  const transforms=rs.slice(0,-1).map((u,i)=>{const v=rs[i+1],s=ts[i],t=ts[i+1],dx=(v[0]-u[0])*unit,dy=(v[1]-u[1])*unit,L=Math.hypot(dx,dy),X=t.x-s.x,Y=t.y-s.y,D=Math.hypot(X,Y)||.001;
   // A folded knee turns in depth. Its painted outside seam stays on the
   // same side while the projected shin shortens and travels upward.
   const normal=custom?.cuff?{x:-Math.sqrt(1-Math.pow(.52*X/D,2)),y:.52*X/D}:{x:-Y/D,y:X/D};
   return q=>{const xx=(q.x+b[0]-u[0])*unit,yy=(q.y+b[1]-u[1])*unit,l=(xx*dx+yy*dy)/L,n=(-xx*dy+yy*dx)/L;return{x:s.x+X*l/L+normal.x*n,y:s.y+Y*l/L+normal.y*n};};});
  const d1={x:rs[1][0]-rs[0][0],y:rs[1][1]-rs[0][1]},d2={x:rs[2][0]-rs[1][0],y:rs[2][1]-rs[1][1]},L1=Math.hypot(d1.x,d1.y),L2=Math.hypot(d2.x,d2.y),bisector={x:d1.x/L1+d2.x/L2,y:d1.y/L1+d2.y/L2},den=Math.hypot(bisector.x,bisector.y)||1,band=Math.max(2,Math.min(L1,L2)*.28);
  function pos(x,y){const absY=y+b[1];if(custom?.farSide){const z=sm((absY-rs[0][1])/(rs[1][1]-rs[0][1])),width=mix(.52,.85,z);x=rs[0][0]-b[0]+(x+b[0]-rs[0][0])*width;}const q={x,y},center=rs[1][1],span=5/unit;
   const blend=arm?sm(.5+((x+b[0]-rs[1][0])*bisector.x+(absY-rs[1][1])*bisector.y)/(den*band*2)):sm((absY-center+span)/(2*span));
   const z=transforms[0](q),w=transforms[1](q);let n={x:mix(z.x,w.x,blend),y:mix(z.y,w.y,blend)};
   // A forearm aimed toward the camera still has a hand with volume. Keeping
   // that distal patch in its view plane avoids turning it inside out.
   if(custom?.rigidDistal&&frontal){
    const along=((x+b[0]-rs[1][0])*d2.x+(absY-rs[1][1])*d2.y)/(L2*L2),w=sm((along-.12)/.63),hand={x:ts[2].x+(x+b[0]-rs[2][0])*unit,y:ts[2].y+(absY-rs[2][1])*unit};
    n={x:mix(n.x,hand.x,w),y:mix(n.y,hand.y,w)};
   }
   if(part.includes('leg')||custom?.leg){const anchor=custom?.rootAnchor||ts[0],weight=custom?.rootAnchor?sm((absY-rs[0][1])/45):sm((absY-rs[0][1]+20)/40),fixed={x:anchor.x+(x+b[0]-rs[0][0])*unit,y:anchor.y+(absY-rs[0][1])*unit};n={x:mix(fixed.x,n.x,weight),y:mix(fixed.y,n.y,weight)};}
   if(custom?.cuff){
    const a=custom.cuff,along=(absY-rs[1][1])/(rs[2][1]-rs[1][1]),w=sm((along-.40)/.52),xx=(x+b[0]-rs[2][0])*unit,yy=(absY-rs[2][1])*unit;
    const z=hero16HemProjection(a,ts,xx,yy);
    n={x:mix(n.x,z.x,w),y:mix(n.y,z.y,w)};
   }return custom?.cuff?hero16FoldVolume(n,x+b[0],absY,rs,ts,unit):n;
  }
  const width=custom?.region?.[2]||im.width,height=custom?.region?.[3]||im.height;
  const raster=hero11Raster(c,im,custom?.region||[0,0,im.width,im.height],unit*(p.scale*(p.hero7?.pixelDensity||1)));
  c.save();
  const registration=hero12AssetOutline(A,im,custom?.region||[0,0,im.width,im.height]);
  const path=points=>{c.beginPath();points.forEach(([x,y],i)=>{const q=pos(x,y);i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y);});c.closePath();c.clip();};
  if(arm&&registration?.length)path(registration);
  if(custom?.cuff)hero16TrouserSurface(c,custom,ts,im);
  if(custom?.armPart==='distal'){
   const dx=rs[1][0]-rs[0][0],dy=rs[1][1]-rs[0][1],length=Math.hypot(dx,dy),limit=length*(custom.rootOcclusion??.43);
   const distance=pt=>((pt[0]+b[0]-rs[0][0])*dx+(pt[1]+b[1]-rs[0][1])*dy)/length-limit;
   const polygon=[[0,0],[width,0],[width,height],[0,height]],clipped=[];
   for(let i=0;i<polygon.length;i++){const a=polygon[i],z=polygon[(i+1)%polygon.length],u=distance(a),v=distance(z);if(u>=0)clipped.push(a);if((u>=0)!==(v>=0)){const t=u/(u-v);clipped.push([mix(a[0],z[0],t),mix(a[1],z[1],t)]);}}if(clipped.length>=3)path(clipped);
  }
  const rows=arm?24:14;
  const cuts=[...new Set([0,height,...Array.from({length:rows-1},(_,i)=>(i+1)*height/rows),...(arm?[rs[1][1]-b[1]-band,rs[1][1]-b[1],rs[1][1]-b[1]+band]:custom?.cuff?[rs[1][1]+(rs[2][1]-rs[1][1])*.9-b[1],rs[2][1]-b[1]]:[])].filter(y=>y>=0&&y<=height))].sort((a,b)=>a-b);
  for(let row=1;row<cuts.length;row++){
   const y=cuts[row-1],w=cuts[row];let cells;
   for(const cols of arm?[1,2,4,8]:[1,2,4]){
    cells=[];let error=0;
    for(let col=0;col<cols;col++){
     const x=col*width/cols,z=(col+1)*width/cols,src=[{x,y},{x:z,y},{x,y:w},{x:z,y:w}],dst=src.map(q=>pos(q.x,q.y));cells.push({src,dst});
     const q=pos((x+z)/2,(y+w)/2);error=Math.max(error,Math.hypot(q.x-(dst[1].x+dst[2].x)/2,q.y-(dst[1].y+dst[2].y)/2));
    }
    if(error<.12/Math.max(.25,p.scale))break;
   }
   for(const {src,dst}of cells){triangle(raster.image,[src[0],src[1],src[2]],[dst[0],dst[1],dst[2]],raster.crop,[width,height]);triangle(raster.image,[src[2],src[1],src[3]],[dst[2],dst[1],dst[3]],raster.crop,[width,height]);}
  }
  c.restore();
  return true;
 }

 function shoe(side,sourceSide=side,front=false){
  const q=J[side+'_ankle'],leg=r.legs.find(l=>l.side===side),atlas=A.rig_hero9_shoes;
  if(r.v9&&leg.shoe&&atlas&&r.weight>0){
   // Display one solid attachment, with three-point registration to the
   // interpolated ankle/heel/toe. Alpha blends of two silhouettes looked like
   // extra transparent feet; only socket geometry interpolates here.
   const layer=leg.shoe.selected,a=layer.meta,b=a.crop,raster=hero11Raster(c,atlas,b,a.unit*(p.scale*(p.hero7?.pixelDensity||1)));
   c.save();
   if(front)hero16ClipFrontRim(c,leg.shoe,q);
   if(leg.shoe.warp){
    const knots=leg.shoe.warp;
    const yMap=y=>{if(y<=knots[0][0])return knots[0][1]+y-knots[0][0];if(y>=knots.at(-1)[0])return knots.at(-1)[1]+y-knots.at(-1)[0];let j=1;while(j<knots.length-1&&y>knots[j][0])j++;const aa=knots[j-1],bb=knots[j],v=(y-aa[0])/(bb[0]-aa[0]);return mix(aa[1],bb[1],v);};
    const cuts=[0,b[3],...knots.map(v=>v[0]/a.unit+a.pivot[1]-b[1]).filter(v=>v>0&&v<b[3])].sort((a,b)=>a-b);
    for(let n=1;n<cuts.length;n++){
     const y=cuts[n-1],yy=cuts[n],points=[{x:0,y},{x:b[2],y},{x:0,y:yy},{x:b[2],y:yy}],dst=points.map(v=>({x:q.x+(v.x+b[0]-a.pivot[0])*a.unit,y:q.y+yMap((v.y+b[1]-a.pivot[1])*a.unit)}));
     triangle(raster.image,[points[0],points[1],points[2]],[dst[0],dst[1],dst[2]],raster.crop,b.slice(2));triangle(raster.image,[points[2],points[1],points[3]],[dst[2],dst[1],dst[3]],raster.crop,b.slice(2));
    }
   }else{
    c.translate(q.x,q.y);c.transform(...leg.shoe.matrix,0,0);c.drawImage(raster.image,...raster.crop,(b[0]-a.pivot[0])*a.unit,(b[1]-a.pivot[1])*a.unit,b[2]*a.unit,b[3]*a.unit);
   }c.restore();
   return;
  }
  const a=M.parts[sourceSide+'_shoe'],im=A['rig_hero7_'+V+'_'+sourceSide+'_shoe'];if(!a?.visible||!im)return;const b=a.spriteBox,fit=side!==sourceSide?(M.joints[side+'_ground'][1]-M.joints[side+'_ankle'][1])/(M.joints[sourceSide+'_ground'][1]-M.joints[sourceSide+'_ankle'][1]):1;
  c.save();if(r.v9&&atlas)c.globalAlpha*=1-r.weight;c.translate(q.x,q.y);c.rotate(leg.rotation);c.drawImage(im,(b[0]-a.pivot[0])*k*fit,(b[1]-a.pivot[1])*k*fit,b[2]*k*fit,b[3]*k*fit);c.restore();
 }
 function leg(side){
  if(r.v9)shoe(side);
  const authored=window.HERO13_ASSETS?.legs[V]?.[side];
  if(r.weight>0&&authored&&A[authored.key]){
   const l=r.legs.find(l=>l.side===side),names=[side+'_hip',side+'_knee',side+'_ankle'];
   const frame=l.shoe?hero16CuffFrame(l.shoe,V,side):null;
   cloth('',names,{meta:{visible:true,spriteBox:authored.crop},image:A[authored.key],region:authored.crop,rest:[authored.pivot,authored.knee,authored.end],unit:authored.unit,leg:true,targets:hero16TrouserJoints(...names.map(n=>J[n]),V),rootAnchor:J[side+'_hip'],cuff:frame});
   if(l.shoe)shoe(side,side,true);
   return;
  }
  const rootAnchor=r.v11?J[side+'_hip']:(r.v10&&['E','NE'].includes(V)?r.translated(M.joints[side+'_hip']):null);
  const original=side==='far'&&window.HERO8_INFILL?.[V];
  if(original){const meta={...original,spriteBox:[original.spriteBox[0],original.spriteBox[1]-1.25,...original.spriteBox.slice(2)]};cloth('',[side+'_hip',side+'_knee',side+'_ankle'],{meta,image:A['rig_hero8_'+V+'_far_infill'],rest:[side+'_hip',side+'_knee',side+'_ankle'].map(n=>M.joints[n]),unit:k,leg:true,rootAnchor});}
  if(side==='far'&&V==='E'&&r.weight>0){
   // Both legs share the same side-facing contour. Use a second copy of the
   // approved side-view leg behind the body, with its own joints and rigid shoe;
   // the discarded generated full-leg patch had a ragged trouser edge and bent
   // its shoe with the knee mesh. Static zero still uses the untouched original.
   const a=M.parts.near_leg,im=A['rig_hero7_'+V+'_near_leg'];
   if(im){cloth('',[side+'_hip',side+'_knee',side+'_ankle'],{meta:a,image:im,rest:['near_hip','near_knee','near_ankle'].map(n=>M.joints[n]),unit:k,leg:true,farSide:!r.v11,rootAnchor});if(!r.v9)shoe(side,'near');return;}
  }
  const names=[side+'_hip',side+'_knee',side+'_ankle'];
  const rootCloth=rootAnchor?{meta:M.parts[side+'_leg'],image:A['rig_hero7_'+V+'_'+side+'_leg'],rest:names.map(n=>M.joints[n]),unit:k,leg:true,rootAnchor}:null;
  if(!cloth(side+'_leg',names,rootCloth)){segment(side+'_thigh',J[side+'_hip'],J[side+'_knee']);segment(side+'_shin',J[side+'_knee'],J[side+'_ankle']);}if(!r.v9)shoe(side);
 }
 function actionAttachment(a,anchor,angle=0,mirror=1,scaleAdjust=1){
  const im=A['rig_hero7_action_'+a.id];if(!im)return;const s=185/a.sourceFigureHeight;
  c.save();c.translate(anchor.x,anchor.y);c.rotate(angle);c.scale(mirror*scaleAdjust,scaleAdjust);c.drawImage(im,-a.pivotLocal[0]*s,-a.pivotLocal[1]*s,im.width*s,im.height*s);c.restore();
 }
 function arm(side,part='all'){
  if(hero16DrawSleeve(c,A,p,side,part))return;
  const rear=r.runArms[side];
  if(rear?.rearFrame&&part==='all'){
   const q=J[side+'_shoulder'],b=rear.crop,im=A[rear.key];
   if(im){c.save();c.translate(q.x,q.y);c.transform(...rear.rearFrame,0,0);
    c.drawImage(im,...b,(b[0]-rear.pivot[0])*rear.unit,(b[1]-rear.pivot[1])*rear.unit,b[2]*rear.unit,b[3]*rear.unit);c.restore();return;}
  }
  if(side==='near'&&['wave','reach'].includes(action)){
   const list=lookup(action,'near'),cycle=mod(p.t/(action==='wave'?2.8:3.2)),u=(1-Math.cos(cycle*TAU))/2;
   if(list.length){const index=Math.min(list.length-1,Math.floor(u*list.length)),a=list[index];actionAttachment(a,r.translated(a.zeroAnchor),Math.sin(p.t*4)*.025);return;}
  }
  // The far arm is a complete newly painted limb, including the shoulder and
  // elbow that the approved standing image hides. Keep the previous motion
  // targets; the body, not a pre-cut sleeve silhouette, supplies occlusion.
  const newFar=side==='far'&&!g.running&&r.weight>0&&window.HERO13_ASSETS?.farArms[V];
  if(newFar&&A[newFar.key]){const names=[side+'_shoulder',side+'_elbow',side+'_wrist'];cloth('',names,{meta:{visible:true,spriteBox:newFar.crop},image:A[newFar.key],region:newFar.crop,rest:[newFar.pivot,newFar.elbow,newFar.end],unit:newFar.unit});return;}
  const complete=side==='far'&&r.v10&&r.weight>0&&window.HERO10_FAR_ARMS?.views[V]?.[g.running?'run':'walk'];
  if(complete&&A.rig_hero10_far_arms){
   const a=complete,names=[side+'_shoulder',side+'_elbow',side+'_wrist'],anchor=J[names[0]],targets=names.map(n=>({x:a.mirror<0?2*anchor.x-J[n].x:J[n].x,y:J[n].y}));
   c.save();if(a.mirror<0){c.translate(2*anchor.x,0);c.scale(-1,1);}
   cloth('',names,{meta:{visible:true,spriteBox:a.crop},image:A.rig_hero10_far_arms,region:a.crop,rest:[a.pivot,a.elbow,a.end],targets,unit:a.unit,bentArm:g.running});c.restore();return;
  }
  if(g.running&&r.v8&&r.weight>0&&r.runArms[side]){
   const a=r.runArms[side],im=A[a.key||'rig_hero8_arms'];
   if(im){const fade=sm(r.weight),names=[side+'_shoulder',side+'_elbow',side+'_wrist'],anchor=J[names[0]],targets=names.map(n=>({x:a.mir<0?2*anchor.x-J[n].x:J[n].x,y:J[n].y}));c.save();c.globalAlpha*=1-fade;cloth(side+'_arm',names);c.restore();c.save();c.globalAlpha*=fade;if(a.mir<0){c.translate(2*anchor.x,0);c.scale(-1,1);}cloth('',names,{meta:{visible:true,spriteBox:a.crop},image:im,region:a.crop,rest:[a.pivot,a.elbow,a.end],targets,unit:a.unit,bentArm:true,rigidDistal:!!a.key,armPart:part,rootOcclusion:V==='S'?.94:(a.rootOcclusion??.43)});c.restore();return;}
  }
  if(g.running&&!r.v8&&r.weight>.75&&(side==='near'||V==='S'||V==='N')){
   const list=lookup('run','near');if(list.length){const phase=mod(g.phase+(side==='far'?.5:0)),front=-Math.cos(TAU*phase)>0,index=front?Math.min(1,list.length-1):0,a=list[index],mir=side==='far'?-1:1;
    const anchor=J[side+'_shoulder'],e=J[side+'_elbow'],sx=(a.elbow[0]-a.pivot[0])*mir,sy=a.elbow[1]-a.pivot[1],angle=Math.atan2(e.y-anchor.y,e.x-anchor.x)-Math.atan2(sy,sx),scale=clamp(Math.hypot(e.x-anchor.x,e.y-anchor.y)/(Math.hypot(sx,sy)*185/a.sourceFigureHeight),.72,1.05);actionAttachment(a,anchor,angle,mir,scale);return;}
  }
  if(!cloth(side+'_arm',[side+'_shoulder',side+'_elbow',side+'_wrist'])){segment(side+'_upperarm',J[side+'_shoulder'],J[side+'_elbow']);segment(side+'_forearm_hand',J[side+'_elbow'],J[side+'_wrist']);}
 }
 function bookGroup(){const list=lookup('read','arms_book');if(!list.length)return;const a=list[Math.floor(mod(p.t/5)*list.length)],q=r.translated(a.zeroAnchor);actionAttachment(a,{x:q.x,y:q.y+Math.sin(p.t*2)*.3});}
 function head(){
  const neck=r.translated(M.neck);
  const nod=(-r.bodyAngle*.46+Math.sin(2*r.beat-.85)*(g.running?.018:.007)*r.sideProjection*r.weight);
  c.save();c.translate(neck.x,neck.y);c.rotate(nod);
  c.translate(-neck.x,-neck.y+(g.running?.65:.3)*Math.cos(2*r.beat-.8)*r.weight);
  raw('head');c.restore();
 }
 if(r.zero&&pass==='all'){const im=A['rig_hero7_'+V+'_zero'];if(im)c.drawImage(im,-M.root[0]*k,-M.root[1]*k,M.zeroImageSize[0]*k,M.zeroImageSize[1]*k);c.restore();return p;}
 // The hand, sleeve and wrist stay together within each depth layer.
 const frontal=V==='N'||V==='S';
 if(includeUpper && pass!=='body' && !frontal)arm('far');
 if(includeLower){
  hero16DrawWaist(c,A,p);
  const order=[...r.legs].sort((a,b)=>a.depth-b.depth);
  for(const limb of order)leg(limb.side);
 }
 if(includeUpper){
  hero16DrawJacket(c,A,p);
  if(pass!=='body'){
   if(frontal)arm('far');
   arm('near');
   hero16DrawJacket(c,A,p,true);
   head();
  }
 }
 if(pass==='head')head();if(pass==='arms'){arm('far');arm('near');}
 c.restore();return p;
}

function drawHero7Legacy(c,A,p,pass){
 const r=p.hero7,g=p.gait3d,M=r.M,V=g.view,F=g.flip,k=r.k,J=r.joints;
 if(r.task16&&hero16DrawActing(c,A,p,pass))return p;
 if(r.acting15?.mode==='idle'&&pass==='all')return hero15DrawIdle(c,A,p);
 const includeLower=['all','lower'].includes(pass),includeUpper=['all','upper','body'].includes(pass);
 const actionParts=window.HERO7_ACTIONS?.parts||[],action=p.mode==='carry'?'read':p.mode;
 const lookup=(act,type)=>actionParts.filter(a=>a.view===V&&a.action===act&&a.attachmentType===type&&a.file);
 c.save();c.translate(p.x,p.y);c.scale(p.scale*F,p.scale);
 function raw(part,offset=r.bodyShift){if(part==='underpaint'&&(r.wave14||r.reach14)){hero14DrawTrunk(c,A,p);return;}const a=M.parts[part],im=A['rig_hero7_'+V+'_'+part];if(!a?.visible||!im)return;const b=a.spriteBox,hh=part==='underpaint'?Math.min(im.height,({S:606,SE:606,E:602,NE:606,N:606})[V]-400):im.height,pivot=r.bodyPivot||{x:0,y:0};c.save();c.translate(pivot.x+offset.x,pivot.y+offset.y);c.rotate(r.bodyAngle||0);c.drawImage(im,0,0,im.width,hh,(b[0]-M.root[0])*k-pivot.x,(b[1]-M.root[1])*k-pivot.y,b[2]*k,hh*k);c.restore();}
 function segment(part,start,end){const a=M.parts[part],im=A['rig_hero7_'+V+'_'+part];if(!a?.visible||!im)return;const b=a.spriteBox,dx=(a.end[0]-a.pivot[0])*k,dy=(a.end[1]-a.pivot[1])*k,oldLen=Math.hypot(dx,dy),nx=end.x-start.x,ny=end.y-start.y;
  c.save();c.translate(start.x,start.y);c.rotate(Math.atan2(ny,nx));c.scale(clamp(Math.hypot(nx,ny)/oldLen,.52,1.08),1);c.rotate(-Math.atan2(dy,dx));c.drawImage(im,(b[0]-a.pivot[0])*k,(b[1]-a.pivot[1])*k,b[2]*k,b[3]*k);c.restore();
 }
 function triangle(im,src,dst,region){
  const [u,v,w]=src,[a,b,d]=dst,den=u.x*(v.y-w.y)+v.x*(w.y-u.y)+w.x*(u.y-v.y);if(Math.abs(den)<1e-7)return;
  const co=(x,y,z)=>[(x*(v.y-w.y)+y*(w.y-u.y)+z*(u.y-v.y))/den,(x*(w.x-v.x)+y*(u.x-w.x)+z*(v.x-u.x))/den,(x*(v.x*w.y-w.x*v.y)+y*(w.x*u.y-u.x*w.y)+z*(u.x*v.y-v.x*u.y))/den];
  const xx=co(a.x,b.x,d.x),yy=co(a.y,b.y,d.y),points=[a,b,d],sign=Math.sign((b.x-a.x)*(d.y-a.y)-(b.y-a.y)*(d.x-a.x))||1,pad=.65/p.scale;
  const normals=points.map((q,i)=>{const z=points[(i+1)%3],dx=z.x-q.x,dy=z.y-q.y,l=Math.hypot(dx,dy)||1;return{x:sign*dy/l,y:-sign*dx/l};});
  const expanded=points.map((q,i)=>{const n=normals[i],m=normals[(i+2)%3],v=pad/Math.max(.002,1+n.x*m.x+n.y*m.y);return{x:q.x+(n.x+m.x)*v,y:q.y+(n.y+m.y)*v};});
  c.save();c.beginPath();c.moveTo(expanded[0].x,expanded[0].y);for(const q of expanded.slice(1))c.lineTo(q.x,q.y);c.closePath();c.clip();c.transform(xx[0],yy[0],xx[1],yy[1],xx[2],yy[2]);if(region)c.drawImage(im,...region,0,0,region[2],region[3]);else c.drawImage(im,0,0);c.restore();
 }
 // Only a narrow bend band connects the view-specific source limb. Its original
 // cross-section is retained; feet and held objects are separate rigid artwork.
 function cloth(part,names,custom){
  const a=custom?.meta||M.parts[part],im=custom?.image||A['rig_hero7_'+V+'_'+part];if(!a?.visible||!im)return false;
  const b=a.spriteBox,rs=custom?.rest||names.map(n=>M.joints[n]),ts=custom?.targets||names.map(n=>J[n]),unit=custom?.unit||k;
  if(!custom){const offsets=rs.map((q,i)=>{const z=r.xy(q);return{x:ts[i].x-z.x,y:ts[i].y-z.y};});if(offsets.every(q=>Math.hypot(q.x-offsets[0].x,q.y-offsets[0].y)<.001)){c.drawImage(im,(b[0]-M.root[0])*k+offsets[0].x,(b[1]-M.root[1])*k+offsets[0].y,b[2]*k,b[3]*k);return true;}}
  const transforms=rs.slice(0,-1).map((u,i)=>{const v=rs[i+1],s=ts[i],t=ts[i+1],dx=(v[0]-u[0])*unit,dy=(v[1]-u[1])*unit,L=Math.hypot(dx,dy),X=t.x-s.x,Y=t.y-s.y,D=Math.hypot(X,Y)||.001;return q=>{const xx=(q.x+b[0]-u[0])*unit,yy=(q.y+b[1]-u[1])*unit,l=(xx*dx+yy*dy)/L,n=(-xx*dy+yy*dx)/L;return{x:s.x+X*l/L-Y/D*n,y:s.y+Y*l/L+X/D*n};};});
  function pos(x,y){const absY=y+b[1];if(custom?.farSide){const z=sm((absY-rs[0][1])/(rs[1][1]-rs[0][1])),width=mix(.52,.85,z);x=rs[0][0]-b[0]+(x+b[0]-rs[0][0])*width;}const q={x,y},center=rs[1][1],span=5/unit;let t=(absY-center+span)/(2*span),n;if(t<=0)n=transforms[0](q);else if(t>=1)n=transforms[1](q);else{const z=transforms[0](q),w=transforms[1](q);t=sm(t);n={x:mix(z.x,w.x,t),y:mix(z.y,w.y,t)};}
   if(custom?.bentArm){const a={x:x+b[0],y:absY},distance=(u,v)=>{const dx=v[0]-u[0],dy=v[1]-u[1],t=clamp(((a.x-u[0])*dx+(a.y-u[1])*dy)/(dx*dx+dy*dy));return Math.hypot(a.x-u[0]-t*dx,a.y-u[1]-t*dy);};const du=distance(rs[0],rs[1]),dl=distance(rs[1],rs[2]),blend=sm(du/(du+dl+.001)),z=transforms[0](q),w=transforms[1](q);n={x:mix(z.x,w.x,blend),y:mix(z.y,w.y,blend)};}
   if(part.includes('leg')||custom?.leg){const anchor=custom?.rootAnchor||ts[0],weight=custom?.rootAnchor?sm((absY-rs[0][1])/45):sm((absY-rs[0][1]+20)/40),fixed={x:anchor.x+(x+b[0]-rs[0][0])*unit,y:anchor.y+(absY-rs[0][1])*unit};n={x:mix(fixed.x,n.x,weight),y:mix(fixed.y,n.y,weight)};}return n;}
  const width=custom?.region?.[2]||im.width,height=custom?.region?.[3]||im.height,rows=14,cols=custom?.bentArm?4:2;for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){const x=col*width/cols,z=(col+1)*width/cols,y=row*height/rows,w=(row+1)*height/rows,src=[{x,y},{x:z,y},{x,y:w},{x:z,y:w}],dst=src.map(q=>pos(q.x,q.y));triangle(im,[src[0],src[1],src[2]],[dst[0],dst[1],dst[2]],custom?.region);triangle(im,[src[2],src[1],src[3]],[dst[2],dst[1],dst[3]],custom?.region);}
  return true;
 }
 function shoe(side,sourceSide=side){
  const q=J[side+'_ankle'],leg=r.legs.find(l=>l.side===side),atlas=A.rig_hero9_shoes;
  if(r.v9&&leg.shoe&&atlas&&r.weight>0){
   // Display one solid attachment, with three-point registration to the
   // interpolated ankle/heel/toe. Alpha blends of two silhouettes looked like
   // extra transparent feet; only socket geometry interpolates here.
   const layer=leg.shoe.selected,a=layer.meta,b=a.crop;
   c.save();c.globalAlpha*=r.weight;
   if(leg.shoe.warp){
    const knots=leg.shoe.warp;
    const yMap=y=>{if(y<=knots[0][0])return knots[0][1]+y-knots[0][0];if(y>=knots.at(-1)[0])return knots.at(-1)[1]+y-knots.at(-1)[0];let j=1;while(j<knots.length-1&&y>knots[j][0])j++;const aa=knots[j-1],bb=knots[j],v=(y-aa[0])/(bb[0]-aa[0]);return mix(aa[1],bb[1],v);};
    const cuts=[0,b[3],...knots.map(v=>v[0]/a.unit+a.pivot[1]-b[1]).filter(v=>v>0&&v<b[3])].sort((a,b)=>a-b);
    for(let n=1;n<cuts.length;n++){
     const y=cuts[n-1],yy=cuts[n],points=[{x:0,y},{x:b[2],y},{x:0,y:yy},{x:b[2],y:yy}],dst=points.map(v=>({x:q.x+(v.x+b[0]-a.pivot[0])*a.unit,y:q.y+yMap((v.y+b[1]-a.pivot[1])*a.unit)}));
     triangle(atlas,[points[0],points[1],points[2]],[dst[0],dst[1],dst[2]],b);triangle(atlas,[points[2],points[1],points[3]],[dst[2],dst[1],dst[3]],b);
    }
   }else{
    c.translate(q.x,q.y);c.transform(...leg.shoe.matrix,0,0);c.drawImage(atlas,...b,(b[0]-a.pivot[0])*a.unit,(b[1]-a.pivot[1])*a.unit,b[2]*a.unit,b[3]*a.unit);
   }c.restore();
   if(r.weight>.99999)return;
  }
  const a=M.parts[sourceSide+'_shoe'],im=A['rig_hero7_'+V+'_'+sourceSide+'_shoe'];if(!a?.visible||!im)return;const b=a.spriteBox,fit=side!==sourceSide?(M.joints[side+'_ground'][1]-M.joints[side+'_ankle'][1])/(M.joints[sourceSide+'_ground'][1]-M.joints[sourceSide+'_ankle'][1]):1;
  c.save();if(r.v9&&atlas)c.globalAlpha*=1-r.weight;c.translate(q.x,q.y);c.rotate(leg.rotation);c.drawImage(im,(b[0]-a.pivot[0])*k*fit,(b[1]-a.pivot[1])*k*fit,b[2]*k*fit,b[3]*k*fit);c.restore();
 }
 function leg(side){
  const trim=side==='near'&&V==='NE'&&(r.wave14||r.reach14);if(trim){c.save();c.beginPath();[[-400,-400],[222,-400],[222,455],[238,486],[600,486],[600,1000],[-400,1000]].forEach((q,i)=>{const z=r.translated(q);i?c.lineTo(z.x,z.y):c.moveTo(z.x,z.y);});c.closePath();c.clip();}
  if(r.v9)shoe(side);
  const rootAnchor=r.v10&&['E','NE'].includes(V)?r.translated(M.joints[side+'_hip']):null;
  const original=side==='far'&&window.HERO8_INFILL?.[V];
  if(original){const meta={...original,spriteBox:[original.spriteBox[0],original.spriteBox[1]-1.25,...original.spriteBox.slice(2)]};cloth('',[side+'_hip',side+'_knee',side+'_ankle'],{meta,image:A['rig_hero8_'+V+'_far_infill'],rest:[side+'_hip',side+'_knee',side+'_ankle'].map(n=>M.joints[n]),unit:k,leg:true,rootAnchor});}
  if(side==='far'&&V==='E'&&r.weight>0){
   // Both legs share the same side-facing contour. Use a second copy of the
   // approved side-view leg behind the body, with its own joints and rigid shoe;
   // the discarded generated full-leg patch had a ragged trouser edge and bent
   // its shoe with the knee mesh. Static zero still uses the untouched original.
   const a=M.parts.near_leg,im=A['rig_hero7_'+V+'_near_leg'];
   if(im){cloth('',[side+'_hip',side+'_knee',side+'_ankle'],{meta:a,image:im,rest:['near_hip','near_knee','near_ankle'].map(n=>M.joints[n]),unit:k,leg:true,farSide:true,rootAnchor});if(!r.v9)shoe(side,'near');return;}
  }
  const names=[side+'_hip',side+'_knee',side+'_ankle'];
  const rootCloth=rootAnchor?{meta:M.parts[side+'_leg'],image:A['rig_hero7_'+V+'_'+side+'_leg'],rest:names.map(n=>M.joints[n]),unit:k,leg:true,rootAnchor}:null;
  if(!cloth(side+'_leg',names,rootCloth)){segment(side+'_thigh',J[side+'_hip'],J[side+'_knee']);segment(side+'_shin',J[side+'_knee'],J[side+'_ankle']);}if(!r.v9)shoe(side);if(trim)c.restore();
 }
 function actionAttachment(a,anchor,angle=0,mirror=1,scaleAdjust=1){
  const im=A['rig_hero7_action_'+a.id];if(!im)return;const s=185/a.sourceFigureHeight;
  c.save();c.translate(anchor.x,anchor.y);c.rotate(angle);c.scale(mirror*scaleAdjust,scaleAdjust);c.drawImage(im,-a.pivotLocal[0]*s,-a.pivotLocal[1]*s,im.width*s,im.height*s);c.restore();
 }
 function arm(side){
  if(side==='near'&&(r.wave14||r.reach14)){hero14DrawGesture(c,A,p);return;}
  if(side==='near'&&['wave','reach'].includes(action)){
   const list=lookup(action,'near'),cycle=mod(p.t/(action==='wave'?2.8:3.2)),u=(1-Math.cos(cycle*TAU))/2;
   if(list.length){const index=Math.min(list.length-1,Math.floor(u*list.length)),a=list[index];actionAttachment(a,r.translated(a.zeroAnchor),Math.sin(p.t*4)*.025);return;}
  }
  // The far arm is a complete newly painted limb, including the shoulder and
  // elbow that the approved standing image hides. Keep the previous motion
  // targets; the body, not a pre-cut sleeve silhouette, supplies occlusion.
  const complete=side==='far'&&r.v10&&r.weight>0&&window.HERO10_FAR_ARMS?.views[V]?.[g.running?'run':'walk'];
  if(complete&&A.rig_hero10_far_arms){
   const a=complete,names=[side+'_shoulder',side+'_elbow',side+'_wrist'],anchor=J[names[0]],targets=names.map(n=>({x:a.mirror<0?2*anchor.x-J[n].x:J[n].x,y:J[n].y}));
   c.save();if(a.mirror<0){c.translate(2*anchor.x,0);c.scale(-1,1);}
   cloth('',names,{meta:{visible:true,spriteBox:a.crop},image:A.rig_hero10_far_arms,region:a.crop,rest:[a.pivot,a.elbow,a.end],targets,unit:a.unit,bentArm:g.running});c.restore();return;
  }
  if(g.running&&r.v8&&r.weight>0&&r.runArms[side]){
   const a=r.runArms[side],im=A.rig_hero8_arms;
   if(im){const fade=sm(r.weight),names=[side+'_shoulder',side+'_elbow',side+'_wrist'],anchor=J[names[0]],targets=names.map(n=>({x:a.mir<0?2*anchor.x-J[n].x:J[n].x,y:J[n].y}));c.save();c.globalAlpha*=1-fade;cloth(side+'_arm',names);c.restore();c.save();c.globalAlpha*=fade;if(a.mir<0){c.translate(2*anchor.x,0);c.scale(-1,1);}cloth('',names,{meta:{visible:true,spriteBox:a.crop},image:im,region:a.crop,rest:[a.pivot,a.elbow,a.end],targets,unit:a.unit,bentArm:true});c.restore();return;}
  }
  if(g.running&&!r.v8&&r.weight>.75&&(side==='near'||V==='S'||V==='N')){
   const list=lookup('run','near');if(list.length){const phase=mod(g.phase+(side==='far'?.5:0)),front=-Math.cos(TAU*phase)>0,index=front?Math.min(1,list.length-1):0,a=list[index],mir=side==='far'?-1:1;
    const anchor=J[side+'_shoulder'],e=J[side+'_elbow'],sx=(a.elbow[0]-a.pivot[0])*mir,sy=a.elbow[1]-a.pivot[1],angle=Math.atan2(e.y-anchor.y,e.x-anchor.x)-Math.atan2(sy,sx),scale=clamp(Math.hypot(e.x-anchor.x,e.y-anchor.y)/(Math.hypot(sx,sy)*185/a.sourceFigureHeight),.72,1.05);actionAttachment(a,anchor,angle,mir,scale);return;}
  }
  if(!cloth(side+'_arm',[side+'_shoulder',side+'_elbow',side+'_wrist'])){segment(side+'_upperarm',J[side+'_shoulder'],J[side+'_elbow']);segment(side+'_forearm_hand',J[side+'_elbow'],J[side+'_wrist']);}
 }
 function readingSleeve(side,elbow){
  const part=side+'_arm',a=M.parts[part],im=A['rig_hero7_'+V+'_'+part];if(!a?.visible||!im)return;
  const shoulder=r.translated(window.HERO13_ASSETS?.shoulders[V]?.[side]||M.joints[side+'_shoulder']),rest=[M.joints[side+'_shoulder'],M.joints[side+'_elbow']],b=a.spriteBox;
  // Exclude the old relaxed hand. The original read-group cuff and hand remain.
  const dx=(rest[1][0]-rest[0][0])*k,dy=(rest[1][1]-rest[0][1])*k,L=Math.hypot(dx,dy),X=elbow.x-shoulder.x,Y=elbow.y-shoulder.y,D=Math.hypot(X,Y);
  c.save();c.translate(shoulder.x,shoulder.y);c.rotate(Math.atan2(Y,X)-Math.atan2(dy,dx));c.scale(1,D/L);
  const h=Math.min(im.height,M.joints[side+'_elbow'][1]-b[1]-9);
  c.drawImage(im,0,0,im.width,h,(b[0]-rest[0][0])*k,(b[1]-rest[0][1])*k,im.width*k,h*k);c.restore();
 }
 function bookGroup(){
  const list=lookup('read','arms_book');if(!list.length)return;const index=Math.floor(mod(p.t/5)*list.length),a=list[index],q=r.translated(a.zeroAnchor),breath=Math.sin(p.t*2)*.3;
  const targets={SE:[[[190,946],[331,946]],[[825,944],[969,948]]],NE:[[[305,930],null],[[909,930],null]]};
  const points=targets[V]?.[index];
  if(points)for(let i=0;i<2;i++){const pt=points[i];if(!pt)continue;const end={x:q.x+(pt[0]-a.pivot[0])*185/a.sourceFigureHeight,y:q.y+(pt[1]-a.pivot[1])*185/a.sourceFigureHeight+breath};readingSleeve(i?'far':'near',end);}
  actionAttachment(a,{x:q.x,y:q.y+breath});
 }
 function head(){raw('head');}
 if(r.zero&&pass==='all'){const im=A['rig_hero7_'+V+'_zero'];if(im)c.drawImage(im,-M.root[0]*k,-M.root[1]*k,M.zeroImageSize[0]*k,M.zeroImageSize[1]*k);c.restore();return p;}
 // The far arm sits behind the whole figure, including pelvis and trousers.
 // It becomes visible only when its own swing carries it past that silhouette.
 const bottomFar=r.v10&&r.weight>0&&!!window.HERO10_FAR_ARMS?.views[V];
 if(includeUpper&&pass!=='body'&&action!=='read'&&bottomFar)arm('far');
 if(includeLower){c.save();if(pass==='lower'){c.beginPath();c.rect(-110,-54,220,100);c.clip();}raw('underpaint');c.restore();if(r.wave14||r.reach14)hero14DrawWaist(c,A,p,pass);
  const order=r.v9?[...r.legs].sort((a,b)=>a.depth-b.depth).map(l=>l.side):['far','near'];for(const side of order)leg(side);
  if(!r.wave14&&!r.reach14)raw(M.parts.pelvis_cap?'pelvis_cap':'pelvis');}
 if(includeUpper){
  if(pass!=='all')raw('underpaint');else if(r.wave14||r.reach14)hero14DrawTrunk(c,A,p);
  const reading=action==='read',behind=reading&&['N','NE'].includes(V);
  if(pass!=='body'){if(behind)bookGroup();else if(!reading&&!bottomFar)arm('far');}
  raw('torso_clean' in M.parts?'torso_clean':'torso');
  if(pass!=='body'){if(reading&&!behind)bookGroup();else if(!reading)arm('near');}
  if(pass!=='body'&&(r.wave14||r.reach14))hero14DrawStraps(c,A,p);
  if(pass!=='body')head();
  if(pass!=='body'&&r.wave14&&V==='E'){c.save();c.beginPath();c.rect(r.wave14.shoulder.x+6,-300,200,r.wave14.shoulder.y+298);c.clip();hero14DrawGesture(c,A,p);c.restore();}
 }
 if(pass==='head')head();if(pass==='arms'){arm('far');arm('near');}
 c.restore();return p;
}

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
window.HeroRig={...old,pose,draw,debug,ik,version:'16.0-painted-joints',actionPeriod:action=>hero15ActionPeriods[action]??1/HERO_GAITS[action==='run'?'run':'walk'].cycles,period:(g,id='hero')=>1/gaitsFor(id)[g==='run'?'run':'walk'].cycles,solve3d:solve,directions:dirs,getProfile,profiles,gaits:HERO_GAITS,gaitsFor};
})();

Object.defineProperty(window.HeroRig,'renderFingerprint',{value:'15187009ee71ce3a'});
