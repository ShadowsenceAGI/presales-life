/* Original 2D skeletal renderer. Independent region attachments, hierarchical
   transforms, analytical two-bone IK and distance-based world foot contacts.
   No licensed Spine runtime or .spine editor file is represented by this file. */
(function(){
'use strict';
const TAU=Math.PI*2,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t,sm=x=>{x=clamp(x);return x*x*(3-2*x)},len=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const pt=(x,y)=>({x,y}),add=(a,b)=>pt(a.x+b.x,a.y+b.y);
const mixp=(a,b,t)=>pt(lerp(a.x,b.x,t),lerp(a.y,b.y,t));
const hierarchy=[['root',null],['pelvis','root'],['spine','pelvis'],['neck','spine'],['head','neck'],['bag','spine'],
 ['shoulder_far','spine'],['arm_far','shoulder_far'],['forearm_far','arm_far'],['hand_far','forearm_far'],
 ['hip_far','pelvis'],['thigh_far','hip_far'],['shin_far','thigh_far'],['foot_far','shin_far'],
 ['shoulder_near','spine'],['arm_near','shoulder_near'],['forearm_near','arm_near'],['hand_near','forearm_near'],
 ['hip_near','pelvis'],['thigh_near','hip_near'],['shin_near','thigh_near'],['foot_near','shin_near']];

function ik(a,b,l1,l2,bend=1){
 let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),dd=clamp(d,Math.abs(l1-l2)+.01,l1+l2-.01);
 let base=Math.atan2(dy,dx),off=Math.acos(clamp((l1*l1+dd*dd-l2*l2)/(2*l1*dd),-1,1));
 const joint=pt(a.x+Math.cos(base+off*bend)*l1,a.y+Math.sin(base+off*bend)*l1);
 const end=d>l1+l2?pt(a.x+dx/d*dd,a.y+dy/d*dd):b;
 return {joint,end,error:len(end,b)};
}

// Stop-aware path: velocity eases over the first/last 0.18 seconds. The distance
// used by the gait and the position used by the root come from this same curve.
function route(t,nodes){
 const seg=[];let total=0,anatomicalTotal=0;
 for(let i=1;i<nodes.length;i++){
  const a=nodes[i-1],b=nodes[i],d=Math.hypot(b[1]-a[1],b[2]-a[2]);
  const anatomical=Math.hypot(b[1]-a[1],(b[2]-a[2])/.5);
  seg.push({a,b,d,start:total,anatomical,anatomicalStart:anatomicalTotal});total+=d;anatomicalTotal+=anatomical;
 }
 function at(s){
  s=clamp(s,0,total);
  for(const q of seg){if(q.d>0&&s<=q.start+q.d+.001){const u=clamp((s-q.start)/q.d);return pt(lerp(q.a[1],q.b[1],u),lerp(q.a[2],q.b[2],u));}}
  const n=nodes.at(-1);return pt(n[1],n[2]);
 }
 function segmentAtAnatomical(s){s=clamp(s,0,anatomicalTotal);return seg.find(q=>q.anatomical>0&&s<=q.anatomicalStart+q.anatomical+.001)||seg.slice().reverse().find(q=>q.anatomical>0);}
 function atAnatomical(s){s=clamp(s,0,anatomicalTotal);const q=segmentAtAnatomical(s);if(!q)return pt(nodes[0][1],nodes[0][2]);const u=clamp((s-q.anatomicalStart)/q.anatomical);return pt(lerp(q.a[1],q.b[1],u),lerp(q.a[2],q.b[2],u));}
 function headingAtAnatomical(s){const q=segmentAtAnatomical(s);return q?Math.atan2(q.b[1]-q.a[1],(q.b[2]-q.a[2])/.5):0;}
 let current=seg.at(-1),distance=total,speed=0,stopAge=0,dir='front',vx=1,vy=0;
 for(const q of seg){if(t<=q.b[0]){current=q;break}}
 if(t<=nodes[0][0]){current=seg[0];distance=0;stopAge=1;}
 else if(t>nodes.at(-1)[0]){const last=seg.at(-1);stopAge=t-(last.d<.01?last.a[0]:last.b[0]);}
 else {
  const q=current,dur=q.b[0]-q.a[0],u=clamp((t-q.a[0])/dur),e=Math.min(.18/dur,.18);
  const integrated=u<e?u*u/(2*e):u>1-e?(1-e)-(1-u)*(1-u)/(2*e):u-e/2;
  const f=integrated/(1-e),v=u<e?u/e:u>1-e?(1-u)/e:1;
  distance=q.start+q.d*f;speed=q.d/dur*v/(1-e);stopAge=q.d<.01?t-q.a[0]:0;
 }
 let q=current;
 if(q.d<.01){const j=seg.indexOf(q);q=seg.slice(0,j).reverse().find(s=>s.d>.01)||seg.find(s=>s.d>.01);}
 if(q){vx=(q.b[1]-q.a[1])/q.d;vy=(q.b[2]-q.a[2])/q.d;dir=q.b[3]||(vy<-.12?'back':'front');if(vx<-.05)dir=dir==='back'?'backleft':'left';}
 const p=at(distance),anatomicalDistance=current.anatomicalStart+(current.d?clamp((distance-current.start)/current.d)*current.anatomical:0);
 let heading=Math.atan2(vx,vy/.5);
 if(current.d>.01){const previous=seg.slice(0,seg.indexOf(current)).reverse().find(z=>z.d>.01);if(previous){const before=Math.atan2(previous.b[1]-previous.a[1],(previous.b[2]-previous.a[2])/.5);const delta=Math.atan2(Math.sin(heading-before),Math.cos(heading-before));heading=before+delta*sm((t-current.a[0])/.18);}}
 const ci=seg.indexOf(current),prior=seg[ci-1],startsFromRest=current.d>0&&(!prior||prior.d<.01);
 return {...p,walk:speed>.5,distance,speed,stopAge,dir,vx,vy,at,total,anatomicalDistance,anatomicalTotal,atAnatomical,headingAtAnatomical,heading,
  startAge:startsFromRest?Math.max(0,t-current.a[0]):Infinity,startPoint:pt(current.a[1],current.a[2]),startAnatomicalDistance:current.anatomicalStart};
}

function skeletonFromWorld(points,angles){
 const bones={},list=[];
 for(const [name,parent] of hierarchy){
  const p=points[name]||pt(0,0),par=parent?bones[parent]:null,angle=angles[name]??(par?par.rotation:0);
  const dx=p.x-(par?.x||0),dy=p.y-(par?.y||0),r=par?.rotation||0;
  const local={x:dx*Math.cos(r)+dy*Math.sin(r),y:-dx*Math.sin(r)+dy*Math.cos(r),rotation:angle-r};
  // Forward kinematics reapplies the hierarchy. These values drive attachments.
  const world={x:(par?.x||0)+local.x*Math.cos(r)-local.y*Math.sin(r),y:(par?.y||0)+local.x*Math.sin(r)+local.y*Math.cos(r),rotation:r+local.rotation};
  bones[name]={name,parent,...world,local};list.push(bones[name]);
 }
 return {bones,list};
}

function pose(x,y,h,t,o={}){
 const scale=h/200,face=o.flip||o.dir==='left'||o.dir==='backleft'?-1:1;
 const back=(o.dir||'').startsWith('back')||o.back===true,pj=!!o.pj;
 const routeState=o.route,walking=!!o.walk,running=o.gait==='run',stance=running?.44:.60,stride=(running?88:68)*scale;
 const distance=routeState?.distance??t*(o.speed||82),phase=distance/stride;
 const amount=walking?clamp((routeState?.speed??80)/(60*scale)):0;
 const breath=Math.sin(t*2.2)*.45,weight=walking?-Math.cos(phase*TAU*2)*1.8:breath;
 let pelvis=pt(face*Math.sin(phase*TAU)*1.2*amount,-58+weight),lean=walking?face*2.4*amount:0;
 let chest=pt(pelvis.x+lean,pelvis.y-44),neck=pt(chest.x,chest.y-10);
 const contacts=[];
 function foot(side){
  const off=side===0?0:.5,ph=phase+off,k=Math.floor(ph),u=ph-k,sign=side===0?-1:1;
  const lateral=pt(sign*11,sign*3);
  let p=pt(sign*12,-8+sign*3),contact=false;
  if(routeState&&(walking||routeState.distance>.01)){
   const contactS=(k-off)*stride+stride*stance/2;
   const a=add(routeState.at(contactS),pt(lateral.x*scale,lateral.y*scale));
   const b=add(routeState.at(contactS+stride),pt(lateral.x*scale,lateral.y*scale));
   let world=a;
   if(u<stance){contact=true;}else{const f=(u-stance)/(1-stance);world=mixp(a,b,sm(f));const lift=walking?1:1-sm((routeState.stopAge||0)/.24);world.y-=Math.sin(Math.PI*f)*(running?22:13)*scale*lift;contact=!walking&&lift===0;}
   p=pt((world.x-x)/scale,(world.y-y)/scale-8);
   contacts.push({side:sign,planted:contact,x:world.x,y:world.y,phase:u,contactS});
  }else if(walking){
   const u2=(phase+off)%1;
   p.x=lateral.x+face*(u2<stance?lerp(20,-20,u2/stance):lerp(-20,20,sm((u2-stance)/(1-stance))));
   p.y=-8+lateral.y-(u2<stance?0:13*Math.sin(Math.PI*(u2-stance)/(1-stance)));contact=u2<stance;
  }
  return p;
 }
 let feet=[foot(0),foot(1)];
 // Lower the support pelvis when a diagonal contact would overextend a leg.
 // Keeping the ankle target exact is more important than an arbitrary bob.
 if(walking||(routeState&&routeState.distance>.01)){let dy=0;feet.forEach((f,i)=>{const sg=i===0?-1:1,dx=f.x-(pelvis.x+sg*10);const allowed=Math.sqrt(Math.max(1,61.5*61.5-dx*dx));dy=Math.max(dy,f.y-(pelvis.y+sg*2)-allowed)});pelvis.y+=dy;chest.y+=dy;neck.y+=dy;}
 let mode=o.mode||'idle',sit=o.sit??0;
 if(sit>0){
  const seat=o.seat||pt(x,y-54*scale),local=pt((seat.x-x)/scale,(seat.y-y)/scale);
  pelvis=mixp(pelvis,local,sit);chest=pt(pelvis.x+face*4,pelvis.y-43);neck=pt(chest.x+face*2,chest.y-10);
  const seatedFeet=[pt(local.x+face*36-6,local.y+41),pt(local.x+face*36+13,local.y+48)];
  feet=feet.map((f,i)=>mixp(f,seatedFeet[i],sit));
 }
 if(mode==='bend'||mode==='wash'){const bend=o.bend??.8;chest.x+=face*15*bend;chest.y+=10*bend;neck.x+=face*23*bend;neck.y+=14*bend;}
 const pts={root:pt(0,0),pelvis,spine:chest,neck,head:neck,bag:pt(chest.x-face*9,chest.y+12)};
 const ang={root:0,pelvis:0,spine:Math.atan2(neck.x-pelvis.x,pelvis.y-neck.y)*.15,neck:0,head:Math.sin(t*1.7)*.012,bag:Math.sin(phase*TAU-.55)*.035*amount};
 let ikError=0;
 for(let i=0;i<2;i++){
  const side=i===0?'far':'near',sgn=i===0?-1:1;
  const hip=pt(pelvis.x+sgn*10,pelvis.y+sgn*2);
  let knee,end;
  const v=ik(hip,feet[i],31,31,-face);knee=v.joint;end=v.end;ikError=Math.max(ikError,v.error);
  pts['hip_'+side]=hip;pts['thigh_'+side]=hip;pts['shin_'+side]=knee;pts['foot_'+side]=end;
  ang['hip_'+side]=0;ang['thigh_'+side]=Math.atan2(knee.y-hip.y,knee.x-hip.x)-Math.PI/2;ang['shin_'+side]=Math.atan2(end.y-knee.y,end.x-knee.x)-Math.PI/2;
  ang['foot_'+side]=walking?Math.sin((phase+i*.5)*TAU)*.09*face:0;
  const shoulder=pt(chest.x+sgn*19,chest.y+5+sgn*3);
  let hand=pt(shoulder.x+face*Math.sin(phase*TAU+i*Math.PI)*14*amount,shoulder.y+43-Math.max(0,Math.cos(phase*TAU+i*Math.PI))*3*amount);
  if(mode==='wave'&&i===1) hand=pt(shoulder.x+face*(29+Math.sin(t*7)*4),shoulder.y-30);
  if(mode==='stretch')hand=pt(shoulder.x+sgn*19,shoulder.y-31);
  if(mode==='wash')hand=pt(neck.x+face*(20+i*5),neck.y-12+Math.sin(t*5+i)*3);
  if(mode==='read')hand=pt(pelvis.x+face*(35+i*14),pelvis.y-32+Math.sin(t*1.8+i)*.6);
  if(mode==='carry'&&i===1)hand=pt(chest.x+face*24,chest.y+28);
  const target=i===1?o.handNear:o.handFar;
  if(target){const w=o.reach??1;hand=mixp(hand,pt((target.x-x)/scale,(target.y-y)/scale),w);}
  const arm=ik(shoulder,hand,26,25,i===0?face:-face);
  pts['shoulder_'+side]=shoulder;pts['arm_'+side]=shoulder;pts['forearm_'+side]=arm.joint;pts['hand_'+side]=arm.end;
  ang['shoulder_'+side]=0;ang['arm_'+side]=Math.atan2(arm.joint.y-shoulder.y,arm.joint.x-shoulder.x)-Math.PI/2;
  ang['forearm_'+side]=Math.atan2(arm.end.y-arm.joint.y,arm.end.x-arm.joint.x)-Math.PI/2;
  ang['hand_'+side]=(mode==='wave'?.2*Math.sin(t*7):0);
 }
 const skeleton=skeletonFromWorld(pts,ang);
 const result={x,y,h,scale,t,face,back,pj,mode,sit,contacts,ikError,...skeleton,options:o};
 result.world=name=>pt(x+result.bones[name].x*scale,y+result.bones[name].y*scale);
 return result;
}

function draw(c,A,p,pass='all'){
 const {bones:b,scale:s,face:f,back,pj,mode}=p;
 function img(key,x,y,w,h,rot=0,flip=f,ax=.5,ay=.5){const im=A['rig_'+key];if(!im)return;c.save();c.translate(x,y);c.rotate(rot);c.scale(flip,1);c.drawImage(im,-w*ax,-h*ay,w,h);c.restore();}
 function attachment(key,bone,w,h,ax=.5,ay=.5,extra=0){const n=b[bone];img(key,n.x,n.y,w,h,n.rotation+extra,f,ax,ay);}
 function segment(key,start,end,w){const a=b[start],z=b[end],length=Math.hypot(z.x-a.x,z.y-a.y),r=Math.atan2(z.y-a.y,z.x-a.x)-Math.PI/2;img(key,a.x,a.y,w,length+9,r,1,.5,.12);}
 function limb(side){segment(pj?'pj_thigh':'thigh','thigh_'+side,'shin_'+side,22);segment(pj?'pj_shin':'shin','shin_'+side,'foot_'+side,19);attachment(back?'shoe_back':'shoe_front','foot_'+side,31,24,.43,.65);}
 function arm(side){segment(pj?'pj_upperarm':'upperarm','arm_'+side,'forearm_'+side,21);segment(pj?'pj_forearm':'forearm','forearm_'+side,'hand_'+side,19);attachment(mode==='wave'&&side==='near'?'wave_hand':mode==='carry'||mode==='read'?'grip':'hand','hand_'+side,16,19,.5,.13);}
 c.save();c.translate(p.x,p.y);c.scale(s,s);c.globalAlpha=p.options.alpha??1;
 if(pass==='all'||pass==='lower'){limb('far');limb('near');
  if(pj){c.fillStyle='#8ee2d0';c.strokeStyle='#14395a';c.lineWidth=2;c.beginPath();c.roundRect(b.pelvis.x-17,b.pelvis.y-10,34,23,8);c.fill();c.stroke();}
  else attachment('pelvis','pelvis',42,32,.5,.42);
 }
 if(pass==='all'||pass==='upper'||pass==='body'){
  if(!back&&!pj&&!p.options.noBag)attachment('backpack','bag',39,43,.78,.25);
  if(pass!=='body')arm('far');
  const torso=b.spine,hip=b.pelvis;
  img(pj?'pj_torso':back?'torso_back':'torso_front',(torso.x+hip.x)/2,(torso.y+hip.y)/2,57,62,Math.atan2(torso.x-hip.x,hip.y-torso.y)*.4,f);
  if(back&&!pj&&!p.options.noBag)attachment('backpack','bag',39,42,.55,.04);
  if(pass!=='body')arm('near');
  // Entire head is an indivisible attachment, above body/clothing. No crop mask.
  if(pass!=='body')attachment(back?'head_back':'head_front','head',88,88,.5,.94,p.mode==='read'?f*.055:0);
 }
 if(pass==='head')attachment(back?'head_back':'head_front','head',88,88,.5,.94,p.mode==='read'?f*.055:0);
 if(pass==='arms'){arm('far');arm('near');}
 c.restore();return p;
}
function debug(c,p){
 c.save();c.lineWidth=1.8;c.font='12px sans-serif';
 for(const b of p.list){if(!b.parent)continue;const a=p.bones[b.parent];c.strokeStyle='#5dffff';c.beginPath();c.moveTo(p.x+a.x*p.scale,p.y+a.y*p.scale);c.lineTo(p.x+b.x*p.scale,p.y+b.y*p.scale);c.stroke();c.fillStyle='#ff6688';c.beginPath();c.arc(p.x+b.x*p.scale,p.y+b.y*p.scale,2.8,0,TAU);c.fill();}
 for(const f of p.contacts){c.strokeStyle=f.planted?'#6fff92':'#ffbd55';c.lineWidth=3;c.strokeRect(f.x-6,f.y-2,12,4);}
 const hip=p.world('pelvis');c.strokeStyle='#fff600';c.beginPath();c.arc(hip.x,hip.y,6,0,TAU);c.stroke();c.restore();
}
window.HeroRig={pose,draw,debug,route,ik,hierarchy,version:'2.0-bone-ik',last:[]};
})();

/* V3: solve legs in the character's anatomical 3D plane, then project to the
   isometric camera. Artwork socket and ground sole are distinct coordinates. */
(function(){
'use strict';
const old=window.HeroRig;window.LegacyRig=window.LegacyRig||old;
const PI=Math.PI,TAU=2*PI,G=.50,ANKLE=17,L1=27,L2=28,UPPER_ARM=21,FOREARM=15.6;
const dirs=['S','SE','E','NE','N','NW','W','SW'];
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const sm=v=>{v=clamp(v);return v*v*(3-2*v)},mod=v=>(v%1+1)%1;
const v3=(l,f,z)=>({l,f,z}),add=(a,b)=>v3(a.l+b.l,a.f+b.f,a.z+b.z);
const mul=(a,s)=>v3(a.l*s,a.f*s,a.z*s),dot=(a,b)=>a.l*b.l+a.f*b.f+a.z*b.z;
const norm=a=>mul(a,1/(Math.hypot(a.l,a.f,a.z)||1)),sub=(a,b)=>add(a,mul(b,-1));
const sockDefaults={S:{x:.50303,y:.1,soleY:.965},SE:{x:.36458,y:.1,soleY:.965},E:{x:.34233,y:.1,soleY:.965},NE:{x:.42804,y:.1,soleY:.965},N:{x:.50911,y:.1,soleY:.965}};
function solve(hip,ankle){
 const d=sub(ankle,hip),dist=Math.hypot(d.l,d.f,d.z),u=norm(d),along=(L1*L1-L2*L2+dist*dist)/(2*Math.max(.01,dist));
 // Pole is anatomical forward, never arbitrary screen-left or screen-right.
 const pole=norm(sub(v3(0,1,0),mul(u,u.f)));
 const lift=Math.sqrt(Math.max(0,L1*L1-along*along));
 return {knee:add(hip,add(mul(u,along),mul(pole,lift))),pole,dist};
}
// A complete authored running recovery: toe-off -> heel fold -> knee drive
// -> lower-leg extension -> touchdown. Tangents are continuous at the loop.
function curve(u,keys){
 let j=1;while(j<keys.length-1&&u>keys[j][0])j++;
 const a=keys[j-1],b=keys[j],dt=b[0]-a[0],q=clamp((u-a[0])/dt),q2=q*q,q3=q2*q;
 return (2*q3-3*q2+1)*a[1]+(q3-2*q2+q)*dt*a[2]+(-2*q3+3*q2)*b[1]+(q3-q2)*dt*b[2];
}
function runFoot(u){
 const stance=.34,stride=120,a=stride*stance/2;
 if(u<stance)return {f:a-stride*u,lift:0};
 return {f:curve(u,[[.34,-a,-120],[.45,-31,0],[.58,-20,155],[.72,6,185],[.86,24,75],[.95,25,-60],[1,a,-120]]),
  lift:Math.max(0,curve(u,[[.34,0,0],[.44,25,190],[.58,37,0],[.72,27,-130],[.86,10,-110],[.95,2,-70],[1,0,0]]))};
}
function pose(x,y,h,t,o={}){
 if(o.legacy||(o.sit||0)>.001||['bend','wash','stretch'].includes(o.mode))return old.pose(x,y,h,t,o);
 const route=o.route,walking=!!o.walk,running=o.gait==='run',s=h/210;
 let heading=dirs.indexOf(o.direction)*PI/4;
 if(!o.direction){
  if(route&&Number.isFinite(route.vx))heading=route.heading??Math.atan2(route.vx,route.vy/G);
  else heading=({front:PI/4,back:PI*3/4,left:-PI/4,backleft:-PI*3/4})[o.dir]??0;
 }
 const index=(Math.round(heading/(PI/4))+8)%8,dir=dirs[index],view=index<=4?dir:dirs[8-index],flip=index>4?-1:1;
 const sn=Math.sin(heading),cs=Math.cos(heading),q=Math.hypot(sn,cs*G);
 const project=p=>({x:p.l*cs+p.f*sn,y:(-p.l*sn+p.f*cs)*G-p.z});
 const period=running?.60:.90,stride=running?120:72,stance=running?.34:.62;
 let phase=o.phase??(route?(route.anatomicalDistance??route.distance/q)/(s*stride):t/period);
 const feet=[],contacts=[];
 for(let i=0;i<2;i++){
  const side=i===0?'far':'near',l=i===0?-9:9,u=mod(phase+i*.5);
  const planted=walking&&u<stance,travel=stride*stance,a=travel*.5;
  let f=walking?(u<stance?a-stride*u:mix(-a,a,sm((u-stance)/(1-stance)))):0;
  let lift=walking&&u>=stance?Math.sin(PI*(u-stance)/(1-stance))*(running?23:10):0;
  if(walking&&running){const run=runFoot(u);f=run.f;lift=run.lift;}
  let lateral=l;
  if(route&&(walking||route.distance>0)){
   const cyc=Math.floor(phase+i*.5),base=(cyc-i*.5)*stride*s;
   const routeAt=route.atAnatomical||route.at,routeHeading=route.headingAtAnatomical||(()=>heading);
   const sa=base+a*s,sb=base+(a+stride)*s,aa=routeAt(sa),bb=routeAt(sb),ha=routeHeading(sa),hb=routeHeading(sb);
   const ca={x:aa.x+l*Math.cos(ha)*s,y:aa.y-l*Math.sin(ha)*G*s},cb={x:bb.x+l*Math.cos(hb)*s,y:bb.y-l*Math.sin(hb)*G*s},fSwing=running?clamp((runFoot(u).f-a+stride*u)/stride):sm((u-stance)/(1-stance));
   let world=u<stance?ca:{x:mix(ca.x,cb.x,fSwing),y:mix(ca.y,cb.y,fSwing)};
   if(!walking&&u>=stance){const settle=sm((route.stopAge||0)/.22),end=routeAt(route.anatomicalDistance),he=routeHeading(route.anatomicalDistance);world={x:mix(world.x,end.x+l*Math.cos(he)*s,settle),y:mix(world.y,end.y-l*Math.sin(he)*G*s,settle)};lift=running?runFoot(u).lift*(1-settle):Math.sin(PI*settle)*5;}
   if(walking&&route.startAge<.22){
    const startPhase=route.startAnatomicalDistance/(s*stride),su=mod(startPhase+i*.5),sk=Math.floor(startPhase+i*.5);
    const contactAtStart=(sk-i*.5)*stride*s+a*s;
    const restS=route.startAnatomicalDistance<.01||su>=stance?route.startAnatomicalDistance:contactAtStart;
    const rest=routeAt(restS),rh=routeHeading(restS),w=sm(route.startAge/.22);
    world={x:mix(rest.x+l*Math.cos(rh)*s,world.x,w),y:mix(rest.y-l*Math.sin(rh)*G*s,world.y,w)};lift*=w;
   }
   const dx=(world.x-x)/s,dy=(world.y-y)/s/G;
   lateral=dx*cs-dy*sn;f=dx*sn+dy*cs;
  }
  const ankle=v3(lateral,f,ANKLE+lift);
  const swingU=clamp((u-stance)/(1-stance));
  const roll=walking&&u>=stance?Math.sin(TAU*swingU)*(running?.27:.16)*sn:0;
  const settled=!walking&&(!route||route.distance<.01||u<stance||(route.stopAge||0)>=.22);
  feet.push({side,u,ankle,roll,planted:walking?(planted&&!(route?.startAge<.22)):settled});
 }
 const support=feet.filter(f=>f.planted);
 // Continuous pelvis curve. A support-set switch must never move the body abruptly.
 let hipZ=ANKLE+(walking&&running?51:54)+(walking?(running?4:1.0)*Math.cos(4*PI*(phase-.43)):0);
 for(let i=0;i<2;i++){const a=feet[i].ankle,l=i===0?-9:9,flat=Math.hypot(a.l-l,a.f);hipZ=Math.min(hipZ,a.z+Math.sqrt(Math.max(30*30,54.2**2-flat*flat)));}
 const lean=walking?(running?11:1.7):0,breath=walking?0:Math.sin(t*2)*.3;
 const P={root:v3(0,0,0),pelvis:v3(0,0,hipZ),spine:v3(0,lean,hipZ+43+breath),neck:v3(0,running?lean*54/43:lean+1,hipZ+54+breath)};
 P.head=P.neck;P.bag=v3(0,lean-15,hipZ+40);
 const legs=[],arms=[];let maxReach=0;
 for(let i=0;i<2;i++){
  const f=feet[i],side=f.side,l=i===0?-9:9,hip=v3(l,0,hipZ);
  // At a sharp authored path corner the pelvis lowers to retain reach; no knee branch switch.
  const flat=Math.hypot(f.ankle.l-l,f.ankle.f),height=Math.sqrt(Math.max(1,54.6**2-flat*flat));
  if(hip.z-f.ankle.z>height)hip.z=f.ankle.z+height;
  const solved=solve(hip,f.ankle);maxReach=Math.max(maxReach,solved.dist);
  Object.assign(P,{['hip_'+side]:hip,['thigh_'+side]:hip,['shin_'+side]:solved.knee,['foot_'+side]:f.ankle});
  legs.push({...f,hip,knee:solved.knee,pole:solved.pole,depth:-l*sn+f.ankle.f*cs*.45});
  const ground=project(v3(f.ankle.l,f.ankle.f,0)),ankle=project(f.ankle);
  contacts.push({side:i===0?-1:1,planted:f.planted,x:x+ground.x*s,y:y+ground.y*s,phase:f.u,
    ankle:{x:x+ankle.x*s,y:y+ankle.y*s},sole:{x:x+ankle.x*s,y:y+(ankle.y+ANKLE)*s}});
  // Compact chibi proportions, informed by CMU 35 and Geo/Lan overworld poses.
  // Shoulder and elbow have independent curves; the forearm is not a rigid L.
  const al=i===0?-22:22,out=i===0?-1:1,u=mod(phase+i*.5),a=(u-.025)*TAU;
  const shoulder=v3(al,running?lean*39/43:lean,hipZ+39);
  const swing=walking?-(running?.59:.27)*Math.cos(a)+(running?.035:.015)*Math.sin(2*a):0;
  const flex=walking?(running?
   curve(u,[[0,1.65,.6],[.17,1.84,0],[.38,1.66,-1.3],[.56,1.49,0],[.79,1.78,0],[1,1.65,.6]]):
   .49+.095*Math.sin(TAU*(u-.08))):.25;
  // The swing plane converges slightly toward the body's centre on the forward
  // stroke. This preserves readable front/back motion without screen offsets.
  const swingUnit=clamp(swing/(running?.59:.27),-1,1);
  const spread=walking?(running?.11:.09-.055*swingUnit):.07;
  const upperDir=v3(out*Math.sin(spread),Math.sin(swing)*Math.cos(spread),-Math.cos(swing)*Math.cos(spread));
  const lowerSpread=walking?(running?-.055:.015-.10*swingUnit):.015;
  const lowerDir=v3(out*Math.sin(lowerSpread),Math.sin(swing+flex)*Math.cos(lowerSpread),-Math.cos(swing+flex)*Math.cos(lowerSpread));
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
 const torsoRotation=running&&walking?Math.atan2(bones.spine.x-bones.pelvis.x,bones.pelvis.y-bones.spine.y):0;
 const shoulderSockets={S:[[.10,.40],[.90,.40]],SE:[[.16,.47],[.89,.32]],E:[[.34,.51],[.84,.31]],NE:[[.84,.49],[.10,.33]],N:[[.90,.40],[.10,.40]]};
 const torsoCenter={x:(bones.spine.x+bones.pelvis.x)/2,y:(bones.spine.y+bones.pelvis.y)/2},torsoWidth=view==='E'?42:53;
 for(let i=0;i<2;i++){
  const side=i===0?'far':'near',uv=shoulderSockets[view][flip<0?1-i:i],lx=(uv[0]-.5)*torsoWidth*flip,ly=(uv[1]-.5)*59;
  const anchor={x:torsoCenter.x+lx*Math.cos(torsoRotation)-ly*Math.sin(torsoRotation),y:torsoCenter.y+lx*Math.sin(torsoRotation)+ly*Math.cos(torsoRotation)};
  const dx=anchor.x-bones['shoulder_'+side].x,dy=anchor.y-bones['shoulder_'+side].y;
  for(const name of ['shoulder_','arm_','forearm_','hand_']){bones[name+side].x+=dx;bones[name+side].y+=dy;}
 }
 // Reaching and carrying remain controlled actions, independent of the gait cycle.
 for(const [i,side] of ['far','near'].entries()){
  const shoulder=bones['shoulder_'+side],target=i===1?o.handNear:o.handFar;
  let hand=target?{x:(target.x-x)/s,y:(target.y-y)/s}:null;
  if(!hand&&o.mode==='carry'&&i===1)hand={x:bones.spine.x+flip*17,y:bones.spine.y+27};
  if(!hand&&o.mode==='wave'&&i===1)hand={x:shoulder.x+flip*(24+Math.sin(t*6)*3),y:shoulder.y-24};
  if(hand){const w=target?(o.reach??1):1,orig=bones['hand_'+side],end={x:mix(orig.x,hand.x,w),y:mix(orig.y,hand.y,w)},sol=old.ik(shoulder,end,UPPER_ARM,FOREARM,i===0?flip:-flip);
   Object.assign(bones['forearm_'+side],sol.joint);Object.assign(bones['hand_'+side],sol.end);}
  const arm=arms[i],e=bones['forearm_'+side],w=bones['hand_'+side];
  arm.wristRotation=Math.atan2(w.y-e.y,w.x-e.x)-PI/2+(walking?.045*Math.sin(TAU*(arm.phase-.10))*sn:0);
 }
 for(const b of list){const par=b.parent?bones[b.parent]:{x:0,y:0,rotation:0};b.local={x:b.x-par.x,y:b.y-par.y,rotation:0};}
 const p={x,y,h,t,scale:s,face:flip,back:['N','NE','NW'].includes(dir),pj:!!o.pj,mode:o.mode||'idle',sit:0,bones,list,contacts,ikError:0,options:o,
  gait3d:{dir,view,flip,heading,project,points:P,legs,arms,phase,stance,stride,period,running,ankleHeight:ANKLE,maxReach,
   torsoRotation},kind:'anatomical-v3'};
 p.world=name=>({x:x+bones[name].x*s,y:y+bones[name].y*s});return p;
}
function draw(c,A,p,pass='all'){
 if(p.kind!=='anatomical-v3')return old.draw(c,A,p,pass);
 const g=p.gait3d,b=p.bones,s=p.scale,f=g.flip,view=g.view,pj=p.pj;
 const sock=(window.SHOE_SOCKETS||sockDefaults)[view];
 function image(key,x,y,w,h,ax=.5,ay=.5,rot=0,flip=f){const im=A[key];if(!im)return;c.save();c.translate(x,y);c.rotate(rot);c.scale(flip,1);c.drawImage(im,-w*ax,-h*ay,w,h);c.restore();}
 function part(key,bone,w,h,ax=.5,ay=.5,rot=0){const n=b[bone];image(key,n.x,n.y,w,h,ax,ay,rot);}
 function limbShape(a,k,z,width,color,shade){
  const unit=(u,v)=>{const l=Math.hypot(v.x-u.x,v.y-u.y)||1;return {x:-(v.y-u.y)/l,y:(v.x-u.x)/l}};
  const n1=unit(a,k),n2=unit(k,z),n={x:(n1.x+n2.x)/2,y:(n1.y+n2.y)/2};
  c.beginPath();c.moveTo(a.x+n1.x*width/2,a.y+n1.y*width/2);c.lineTo(k.x+n.x*width*.45,k.y+n.y*width*.45);c.lineTo(z.x+n2.x*width*.30,z.y+n2.y*width*.30);
  c.lineTo(z.x-n2.x*width*.30,z.y-n2.y*width*.30);c.lineTo(k.x-n.x*width*.45,k.y-n.y*width*.45);c.lineTo(a.x-n1.x*width/2,a.y-n1.y*width/2);c.closePath();
  c.fillStyle=color;c.strokeStyle='#142641';c.lineWidth=1.5;c.lineJoin='round';c.fill();c.stroke();
  c.beginPath();c.moveTo(a.x+n1.x*width*.25,a.y+n1.y*width*.25+3);c.lineTo(k.x+n.x*width*.24,k.y+n.y*width*.24);c.lineTo(z.x+n2.x*width*.14,z.y+n2.y*width*.14-2);c.strokeStyle=shade;c.lineWidth=3;c.stroke();
 }
 function leg(l){
  const a=b['thigh_'+l.side],k=b['shin_'+l.side],z=b['foot_'+l.side],im=A['dir_shoe_'+view];
  if(im){const sh=ANKLE/(sock.soleY-sock.y),sw=sh*im.width/im.height;image('dir_shoe_'+view,z.x,z.y,sw,sh,sock.x,sock.y,l.roll,f);}
  limbShape(a,k,z,17,pj?'#69c8b8':'#343e69',pj?'#b1f4db':'#53618b');
 }
 function arm(a){const side=a.side,shoulder=b['arm_'+side],elbow=b['forearm_'+side],hand=b['hand_'+side];
  // Authored cloth attachments retain a rounded shoulder, taper and folds.
  // Joint sockets overlap inside the fabric; no rectangular polygon sleeves.
  function sleeve(key,start,end,width,top,bottom){
   const len=Math.hypot(end.x-start.x,end.y-start.y),angle=Math.atan2(end.y-start.y,end.x-start.x)-PI/2;
   const height=len/(bottom-top);image(key,start.x,start.y,width,height,.5,top,angle,1);
  }
  sleeve(pj?'rig_pj_forearm':'rig_forearm',elbow,hand,9.3,.12,.87);
  sleeve(pj?'rig_pj_upperarm':'rig_upperarm',shoulder,elbow,11.7,.16,.86);
  const key=p.mode==='carry'?'rig_grip':p.mode==='wave'&&side==='near'?'rig_wave_hand':'rig_hand';
  image(key,hand.x,hand.y,9.3,11.7,.5,.13,a.wristRotation,f*(side==='far'?-1:1));
 }
 c.save();c.translate(p.x,p.y);c.scale(s,s);c.globalAlpha=p.options.alpha??1;
 if(pass==='all'||pass==='lower'){
  [...g.legs].sort((a,b)=>a.depth-b.depth).forEach(leg);
  if(pj)part('rig_pj_torso','pelvis',39,25,.5,.26);else part('dir_pelvis_'+view,'pelvis',g.view==='E'?32:41,29,.5,.30);
 }
 if(pass==='all'||pass==='upper'||pass==='body'){
  if(!p.back&&!pj&&!p.options.noBag)part('rig_backpack','bag',34,39,.5,.20,g.torsoRotation);
  const arms=[...g.arms].sort((a,b)=>a.depth-b.depth);
  // Direction-specific slots remain stable. The arm roots are calibrated to
  // the lower shoulder caps, leaving both straps visible above the sleeves.
  if(pass!=='body')for(const a of arms.filter(a=>a.layer==='back'))arm(a);
  const torso=b.spine,hip=b.pelvis;image(pj?'rig_pj_torso':'dir_torso_'+view,(torso.x+hip.x)/2,(torso.y+hip.y)/2,view==='E'?42:53,59,.5,.50,g.torsoRotation);
  if(p.back&&!pj&&!p.options.noBag)part('rig_backpack','bag',35,39,.5,.25,g.torsoRotation);
  if(pass!=='body')for(const a of arms.filter(a=>a.layer==='front'))arm(a);
  if(pass!=='body'){const im=A['dir_head_'+view];part('dir_head_'+view,'head',88,im?88*im.height/im.width:84,.5,.92);}
 }
 if(pass==='head'){const im=A['dir_head_'+view];part('dir_head_'+view,'head',88,im?88*im.height/im.width:84,.5,.92);}
 if(pass==='arms')g.arms.forEach(arm);
 c.restore();return p;
}
function debug(c,p){
 if(p.kind!=='anatomical-v3')return old.debug(c,p);
 c.save();c.lineWidth=2;for(const l of p.gait3d.legs){const a=p.world('thigh_'+l.side),k=p.world('shin_'+l.side),z=p.world('foot_'+l.side);c.strokeStyle='#02c9b4';c.beginPath();c.moveTo(a.x,a.y);c.lineTo(k.x,k.y);c.lineTo(z.x,z.y);c.stroke();for(const n of [a,k,z]){c.beginPath();c.arc(n.x,n.y,3,0,TAU);c.fillStyle='#ff528d';c.fill();}c.strokeStyle='#fff';c.beginPath();c.arc(z.x,z.y,6,0,TAU);c.stroke();}
 for(const arm of p.gait3d.arms){const a=p.world('arm_'+arm.side),e=p.world('forearm_'+arm.side),w=p.world('hand_'+arm.side);c.strokeStyle='#ec6e26';c.beginPath();c.moveTo(a.x,a.y);c.lineTo(e.x,e.y);c.lineTo(w.x,w.y);c.stroke();for(const n of [a,e,w]){c.beginPath();c.arc(n.x,n.y,2.5,0,TAU);c.fillStyle='#fff9dc';c.fill();}}
 for(const k of p.contacts){c.strokeStyle=k.planted?'#138c52':'#ed9622';c.lineWidth=3;c.beginPath();c.moveTo(k.sole.x-7,k.sole.y);c.lineTo(k.sole.x+7,k.sole.y);c.stroke();}c.restore();
}
window.HeroRig={...old,pose,draw,debug,version:'3.2-compact-articulated-arms',solve3d:solve,directions:dirs};
})();
