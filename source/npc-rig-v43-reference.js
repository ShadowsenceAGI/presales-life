/* NPC renderer. V3.3 locomotion with per-character clothing and a shared
   anatomical shoulder socket for torso, sleeve root and seam cover. */
(function(){
'use strict';
const base=window.HeroRig,PI=Math.PI,TAU=2*PI,mix=(a,b,t)=>a+(b-a)*t;
const characters=[
 {id:'ahe',name:'阿禾',role:'图书馆员',color:'#59bba7',cloth:'#8dc3ac',light:'#b6dfbd',shade:'#669e90',pants:'#40576a',pantLight:'#638193',shoe:'#c68854',skin:'#ffd0ac',width:43,depth:8.2,head:82,kind:'vest'},
 {id:'guyan',name:'顾言',role:'方案顾问',color:'#9274bc',cloth:'#986cda',light:'#b998ed',shade:'#704db2',pants:'#41465d',pantLight:'#677087',shoe:'#5e506c',skin:'#f3c39b',width:48,depth:9.2,head:83,kind:'blazer'},
 {id:'xiaolan',name:'小岚',role:'演示工程师',color:'#ee8968',cloth:'#ff7908',light:'#ffa52a',shade:'#dc5507',pants:'#344f65',pantLight:'#5a7992',shoe:'#ed8c53',skin:'#ffd0aa',width:44,depth:8.7,head:82,kind:'workwear'},
 {id:'xiaomai',name:'小麦',role:'交付专员',color:'#d6aa40',cloth:'#f3b20e',light:'#ffcf45',shade:'#d19305',pants:'#324b67',pantLight:'#537594',shoe:'#2d658a',skin:'#eeb17a',width:48,depth:9.5,head:82,kind:'delivery'}
];
const V=(l,f,z)=>({l,f,z});
// Measured inside the collar opening of each torso, not the sprite box centre.
// A shared E=.60 anchor put the neck ahead of the shoulder on several outfits.
const collars={
 ahe:{S:.50,SE:.51,E:.50,NE:.50,N:.50},
 guyan:{S:.50,SE:.54,E:.49,NE:.50,N:.50},
 xiaolan:{S:.50,SE:.50,E:.46,NE:.50,N:.50},
 xiaomai:{S:.50,SE:.53,E:.56,NE:.50,N:.50}
};
function pose(x,y,h,t,o={}){
 const cfg=characters.find(c=>c.id===o.npc)||characters[0],wave=o.mode==='wave';
 const p=base.pose(x,y,h,t,{...o,mode:'idle',noBag:true});const g=p.gait3d,b=p.bones;
 const u=o.phase??t/1.6,breath=!o.walk?Math.sin(u*TAU)*.65:0;
 const profile=g.profile,lean=g.points.spine.f,hip=g.points.pelvis.z;
 const proj=g.project,tp=(l,f,z)=>proj(V(l,f+lean*z/profile.spine,hip+z+breath));
 const bodyW=profile.bodyW*(g.view==='E'?.78:1),bodyH=profile.bodyH,rotation=g.torsoRotation;
 const bodyCenter={x:(b.spine.x+b.pelvis.x)/2,y:(b.spine.y+b.pelvis.y)/2-breath};
 const uvPoint=(u,v)=>{const x=(u-.5)*bodyW*g.flip,y=(v-.5)*bodyH;return {x:bodyCenter.x+x*Math.cos(rotation)-y*Math.sin(rotation),y:bodyCenter.y+x*Math.sin(rotation)+y*Math.cos(rotation)}};
 // Perspective comes from where the shoulder sits INSIDE the torso, not just draw order.
 const sockets={S:[[.135,.32],[.865,.32]],SE:[[.18,.34],[.72,.27]],E:[[.35,.34],[.49,.27]],NE:[[.81,.34],[.29,.27]],N:[[.865,.32],[.135,.32]]};
 const waveIndex=Math.abs(Math.sin(g.heading))<.1?(Math.cos(g.heading)>0?1:0):(Math.sin(g.heading)>0?0:1);
 const roots=[];
 for(let i=0;i<2;i++){
  const side=i===0?'far':'near',sign=i?1:-1,al=sign*(cfg.width/2-3.6);
  const origin=g.points['shoulder_'+side],shoulder=V(al,lean*.79,hip+profile.spine*.79+breath);
  const elbow0=g.points['forearm_'+side],hand0=g.points['hand_'+side];
  let elbow=V(shoulder.l+elbow0.l-origin.l,shoulder.f+elbow0.f-origin.f,shoulder.z+elbow0.z-origin.z);
  let hand=V(shoulder.l+hand0.l-origin.l,shoulder.f+hand0.f-origin.f,shoulder.z+hand0.z-origin.z);
  const s=proj(shoulder),e=proj(elbow),w=proj(hand);
  const uv=sockets[g.view][g.flip<0?1-i:i],anchor=uvPoint(...uv),dx=anchor.x-s.x,dy=anchor.y-s.y;
  for(const q of [s,e,w]){q.x+=dx;q.y+=dy;}
  if(wave&&i===waveIndex){
   const right=Math.sign(s.x-bodyCenter.x)||1;
   const target={x:s.x+right*(24+Math.sin(u*TAU)*2),y:s.y-15+Math.cos(u*TAU)*2};
   const sol=base.ik(s,target,profile.upperArm,profile.forearm,right);Object.assign(e,sol.joint);Object.assign(w,sol.end);
  }
  for(const key of ['shoulder_','arm_'])Object.assign(b[key+side],s);
  Object.assign(b['forearm_'+side],e);Object.assign(b['hand_'+side],w);
  g.arms[i].layer=Math.abs(Math.sin(g.heading))<.1?(Math.cos(g.heading)>0?'front':'back'):(-al*Math.sin(g.heading)>0?'front':'back');
  g.arms[i].depth=-al*Math.sin(g.heading);g.arms[i].wave=wave&&i===waveIndex;
  g.arms[i].perspective=g.arms[i].layer==='back'&&g.view!=='N'?(g.view==='E'?.82:.88):1;
  roots.push({side,...s,uv,coverRadius:7.4});
 }
 // Attach neck and head to the same moving torso centre.
 const neckV=profile.neckV+({S:0,SE:.012,E:.008,NE:-.015,N:-.02}[g.view]);
 const neck=uvPoint(collars[cfg.id][g.view],neckV);Object.assign(b.neck,neck);Object.assign(b.head,neck);
 p.npc={cfg,profile,tp,roots,bodyW,bodyH,bodyCenter,rotation,breath,mode:o.mode||'idle',phase:u};p.options=o;p.world=name=>({x:x+b[name].x*p.scale,y:y+b[name].y*p.scale});
 return p;
}
function draw(c,A,p,pass='all'){
 const {cfg,tp,roots}=p.npc,g=p.gait3d,b=p.bones,f=g.flip,view=g.view;
 const front=Math.cos(g.heading)>=-.01,sideSign=Math.sin(g.heading)>=0?-1:1;
 const edge='#263647';
 function path(points,color,stroke=edge,width=1.5){c.beginPath();points.forEach((pt,i)=>i?c.lineTo(pt.x,pt.y):c.moveTo(pt.x,pt.y));c.closePath();c.fillStyle=color;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.lineJoin='round';c.stroke();}}
 function line(points,col,width=1.5){c.beginPath();points.forEach((pt,i)=>i?c.lineTo(pt.x,pt.y):c.moveTo(pt.x,pt.y));c.strokeStyle=col;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.stroke();}
 function rounded(a,k,z,r1,r2,r3,color,light,openRoot=false){
  const normal=(u,v)=>{const l=Math.hypot(v.x-u.x,v.y-u.y)||1;return {x:-(v.y-u.y)/l,y:(v.x-u.x)/l}};
  const n1=normal(a,k),n2=normal(k,z),n={x:(n1.x+n2.x)/2,y:(n1.y+n2.y)/2};
  const off=(p,n,r)=>({x:p.x+n.x*r,y:p.y+n.y*r});const al=off(a,n1,r1),ar=off(a,n1,-r1),kl=off(k,n,r2),kr=off(k,n,-r2),zl=off(z,n2,r3),zr=off(z,n2,-r3);
  const at=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)}),m1=at(al,kl,.65),m2=at(kl,zl,.4),m3=at(zr,kr,.6),m4=at(kr,ar,.35);
  c.beginPath();c.moveTo(al.x,al.y);c.lineTo(m1.x,m1.y);c.quadraticCurveTo(kl.x,kl.y,m2.x,m2.y);c.lineTo(zl.x,zl.y);c.quadraticCurveTo(z.x+1,z.y+1,zr.x,zr.y);c.lineTo(m3.x,m3.y);c.quadraticCurveTo(kr.x,kr.y,m4.x,m4.y);c.lineTo(ar.x,ar.y);if(!openRoot)c.closePath();c.fillStyle=color;c.strokeStyle=edge;c.lineWidth=1.45;c.lineJoin='round';c.fill();c.stroke();
  if(light){c.beginPath();c.moveTo(a.x-1.5,a.y+2);c.quadraticCurveTo(k.x-1.5,k.y,z.x-1.5,z.y-2);c.strokeStyle=light;c.lineWidth=2.5;c.lineCap='round';c.stroke();}
 }
 function shoe(l){const a=b['foot_'+l.side],key=`npc_shoe_${cfg.id}_${view}`,im=A[key],meta=window.ASSET_MANIFEST[key];
  if(!im)return;const hh=p.npc.profile.ankle/(meta.soleY-meta.sockY),ww=Math.max(view==='E'?28:24,hh*im.width/im.height*1.36);
  c.save();c.translate(a.x,a.y);c.rotate(l.roll);c.scale(f,1);c.drawImage(im,-ww*meta.sockX,-hh*meta.sockY,ww,hh);c.restore();
 }
 function leg(l){shoe(l);rounded(b['thigh_'+l.side],b['shin_'+l.side],b['foot_'+l.side],10.4,9.7,8,cfg.pants,cfg.pantLight);}
 function hand(a){const w=b['hand_'+a.side],e=b['forearm_'+a.side],rot=Math.atan2(w.y-e.y,w.x-e.x)-PI/2;
  c.save();c.translate(w.x,w.y);c.rotate(rot);const hs=(a.perspective??1)*(p.npc.profile.handScale||1);c.scale(hs,hs);const rx=view==='E'?6.1:6.7;
  c.beginPath();c.moveTo(-rx*.84,-2.8);c.bezierCurveTo(-rx-1,-1.1,-rx-1,5.3,-rx*.46,8.2);c.bezierCurveTo(-rx*.05,10.3,rx*.76,8.6,rx,5.1);c.bezierCurveTo(rx+1.3,1.6,rx*.65,-2.6,rx*.8,-2.8);c.closePath();c.fillStyle=cfg.skin;c.strokeStyle='#624636';c.lineWidth=1.2;c.fill();c.stroke();
  line([{x:-rx*.64,y:3.4},{x:-rx*.05,y:3.8}],'#b07955',.9);line([{x:-rx*.85,y:-2},{x:rx*.8,y:-2}],cfg.shade,2.4);
  if(a.wave){c.beginPath();c.ellipse(0,4,6.4,7.1,0,0,TAU);c.fillStyle=cfg.skin;c.fill();c.strokeStyle='#624636';c.lineWidth=1.2;c.stroke();line([{x:-2,y:1},{x:0,y:5}],'#b07955',.8);}
  c.restore();
 }
 function arm(a){const s=b['arm_'+a.side],e=b['forearm_'+a.side],w=b['hand_'+a.side],q=a.perspective??1;rounded(s,e,w,(['S','N'].includes(view)?5.8:8)*q,6.7*q,5.7*q,a.layer==='back'?cfg.shade:cfg.cloth,a.layer==='back'?null:cfg.light,true);hand(a);}
 function torso(){const key=`npc_body_${cfg.id}_${view}`,im=A[key],n=p.npc;if(!im)return;c.save();c.translate(n.bodyCenter.x,n.bodyCenter.y);c.rotate(n.rotation);c.scale(f,1);c.drawImage(im,-n.bodyW/2,-n.bodyH/2,n.bodyW,n.bodyH);c.restore();}
 function shoulderCover(a){const root=b['arm_'+a.side];c.save();c.beginPath();if(['S','N'].includes(view)){c.ellipse(root.x,root.y-1,8.5,10.5,0,0,TAU);}else{c.ellipse(root.x,root.y-2.5,9,9.5,0,PI,TAU);c.quadraticCurveTo(root.x,root.y+3,root.x-9,root.y-2.5);c.closePath();}c.clip();torso();c.restore();}

 c.save();c.translate(p.x,p.y);c.scale(p.scale,p.scale);c.globalAlpha*=p.options.alpha??1;c.lineJoin='round';
 if(pass==='hands'){for(const a of g.arms)if(p.npc.gripSides?.includes(a.side))hand(a);c.restore();return p;}
 const legs=[...g.legs].sort((a,b)=>a.depth-b.depth);legs.forEach(leg);
 // The jacket overlaps the two independently moving thigh roots. Do not add
 // a fixed shorts block over them; it creates a second, rigid pair of legs.
 const arms=[...g.arms].sort((a,b)=>a.depth-b.depth);for(const a of arms.filter(a=>a.layer==='back')){arm(a);shoulderCover(a);}torso();
 for(const a of arms.filter(a=>a.layer==='front')){arm(a);shoulderCover(a);}
 // Neck overlaps both body collar and head's exported neck socket.

 const key=`npc_${cfg.id}_${view}`,im=A[key],meta=window.ASSET_MANIFEST?.[key];
 if(im){const hh=p.npc.profile.head,ww=hh*im.width/im.height;c.save();c.translate(b.head.x,b.head.y);c.scale(f,1);c.drawImage(im,-ww*(meta?.anchor??.5),-hh*.97,ww,hh);c.restore();}
 // The front collar covers the lower neck, not the hair or face. The head is
 // still a whole attachment; this is a small piece of foreground clothing.
 if(['S','SE','E'].includes(view)){
  const n=p.npc;c.save();c.translate(n.bodyCenter.x,n.bodyCenter.y);c.rotate(n.rotation);c.scale(f,1);
  const xy=(u,v)=>[(u-.5)*n.bodyW,(v-.5)*n.bodyH];
  const u=collars[cfg.id][view],lip=view==='E'?[[u-.13,.13],[u,.225],[u+.13,.17]]:[[u-.15,.145],[u,.25],[u+.15,.145]];
  c.beginPath();c.moveTo(...xy(...lip[0]));c.quadraticCurveTo(...xy(...lip[1]),...xy(...lip[2]));c.lineTo(...xy(lip[2][0],.3));c.lineTo(...xy(lip[0][0],.3));c.closePath();c.clip();
  const body=A[`npc_body_${cfg.id}_${view}`];c.drawImage(body,-n.bodyW/2,-n.bodyH/2,n.bodyW,n.bodyH);c.restore();
 }
 c.restore();return p;
}
function debug(c,p){base.debug(c,p);c.save();for(const s of p.npc.roots){const x=p.x+s.x*p.scale,y=p.y+s.y*p.scale;c.strokeStyle='#ff4081';c.lineWidth=2;c.beginPath();c.arc(x,y,8.2*p.scale,0,TAU);c.stroke();c.fillStyle='#fff9e5';c.beginPath();c.arc(x,y,2.5,0,TAU);c.fill();}c.restore();}
window.NPCRig={characters,pose,draw,debug,directions:base.directions,route:base.route,period:a=>['run','walk'].includes(a)?base.period(a):a==='wave'?1.5:2.8,version:'NPC-v4.3-connected-clothing'};
})();
