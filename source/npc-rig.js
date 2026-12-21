/* NPC renderer. V3.3 locomotion with per-character clothing and a shared
   anatomical shoulder socket for torso, sleeve root and seam cover. */
(function(){
'use strict';
const base=window.HeroRig,PI=Math.PI,TAU=2*PI,mix=(a,b,t)=>a+(b-a)*t;
const characters=[
 {id:'ahe',name:'阿禾',role:'图书馆员',color:'#59bba7',cloth:'#8fbaa5',light:'#b4d1ba',shade:'#648d7d',pants:'#384d53',pantLight:'#536a6c',shoe:'#c68854',skin:'#ffd0ac',width:35,depth:7.2,head:82,kind:'cardigan-skirt'},
 {id:'guyan',name:'顾言',role:'方案顾问',color:'#9274bc',cloth:'#986cda',light:'#b998ed',shade:'#704db2',pants:'#41465d',pantLight:'#677087',shoe:'#5e506c',skin:'#f3c39b',width:48,depth:9.2,head:83,kind:'blazer'},
 {id:'xiaolan',name:'小岚',role:'演示工程师',color:'#ee8968',cloth:'#ff7908',light:'#ffa52a',shade:'#dc5507',pants:'#344f65',pantLight:'#5a7992',shoe:'#ed8c53',skin:'#ffd0aa',width:44,depth:8.7,head:82,kind:'workwear'},
 {id:'xiaomai',name:'小麦',role:'交付专员',color:'#d6aa40',cloth:'#f3b20e',light:'#ffcf45',shade:'#d19305',pants:'#324b67',pantLight:'#537594',shoe:'#2d658a',skin:'#eeb17a',width:48,depth:9.5,head:82,kind:'delivery'}
];
for(const [id,data]of Object.entries(window.NPC13_CHARACTERS||{})){
 Object.assign(base.profiles[id],data.profile);
 const cfg=characters.find(c=>c.id===id);for(const key of ['pants','pantLight','cloth','light','shade','width'])cfg[key]=data[key];
}
const V=(l,f,z)=>({l,f,z});
// Measured inside the collar opening of each torso, not the sprite box centre.
// A shared E=.60 anchor put the neck ahead of the shoulder on several outfits.
const collars={
 ahe:{S:.50,SE:.51,E:.50,NE:.50,N:.50},
 guyan:{S:.50,SE:.54,E:.49,NE:.50,N:.50},
 xiaolan:{S:.50,SE:.50,E:.46,NE:.50,N:.50},
 xiaomai:{S:.50,SE:.53,E:.56,NE:.50,N:.50}
};
// NPC_V11_EMBED_START
/* Embedded by build-npc-v11.mjs. Moving NPC attachments only; old zero/work
   poses are retained. Every character has authored front/oblique/side/rear art. */
const npcClamp=v=>Math.max(0,Math.min(1,v));
const npcSmooth=v=>{v=npcClamp(v);return v*v*(3-2*v)};
function prepareNpc11(p){
 const g=p.gait3d,b=p.bones,n=p.npc,data=window.NPC11_ATTACHMENTS;
 const redesigned=window.NPC13_CHARACTERS?.[n.cfg.id];
 if(!data||(!p.options.walk&&!p.options.route&&!redesigned))return p;
 const route=p.options.route,weight=redesigned&&!p.options.walk&&!route?0:route?(p.options.walk?npcSmooth(route.startAge/.22):1-npcSmooth((route.stopAge||0)/.24)):npcSmooth(p.t/.24);
 if(weight<1e-7&&!redesigned)return p;
 const F=g.flip,pr=n.profile,offset3=(x,y)=>{
  const sn=Math.sin(g.heading),cs=Math.cos(g.heading),f=Math.abs(sn)>.2?x/sn:0,l=Math.abs(sn)>.2?0:x/cs;
  return {l,f,z:(-l*sn+f*cs)*.5-y};
 };
 const plus=(a,d)=>({l:a.l+d.l,f:a.f+d.f,z:a.z+d.z});
 const chains=[];
 let drop=0;
 for(const [i,leg] of g.legs.entries()){
  // A loaded shoe keeps its touchdown-facing until it lifts. Turning the
  // body's view must not mirror a planted heel across the ground contact.
  let artHeading=g.heading;
  if(route&&leg.u<g.stance){
   const cycle=Math.floor(g.phase+i*.5),at=(cycle-i*.5-(route.phaseOffset||0)+g.stance/2)*g.stride*p.scale;
   artHeading=route.headingAtAnatomical?.(at)??g.heading;
   const previous=route.transition,oldFoot=previous?.feet?.[i];
   if(previous?.same&&oldFoot?.planted&&Math.floor(previous.phase+i*.5)===cycle&&Number.isFinite(oldFoot.artHeading))artHeading=oldFoot.artHeading;
  }
  if(!p.options.walk&&Number.isFinite(route?.restFeet?.[i]?.artHeading))artHeading=route.restFeet[i].artHeading;
  const index=(Math.round(artHeading/(PI/4))+8)%8,artFlip=index>4?-1:1,artView=['S','SE','E','NE','N'][index>4?8-index:index];
  const flat=npcShoeCycle(n.cfg.id,artView,.20,false),shoe=npcShoeCycle(n.cfg.id,artView,leg.u,g.running,weight);
  // A shoe's ankle is behind its sole centre. This is an attachment-space
  // registration, NOT a reason to pull the anatomical hip behind the torso.
  // Keep the same registration throughout start / loop / stop and lock it to
  // the loaded shoe's facing, so pitching still keeps the support point fixed.
  const restShift={x:-flat.offset.x*artFlip,y:0};
  const delta=offset3(shoe.offset.x*artFlip+restShift.x,shoe.offset.y+pr.ankle);
  const hip={...leg.hip},ankle=plus(leg.ankle,delta),reach=pr.upperLeg+pr.lowerLeg-.04;
  const horizontal=(ankle.l-hip.l)**2+(ankle.f-hip.f)**2;
  drop=Math.max(drop,hip.z-ankle.z-Math.sqrt(Math.max(.01,reach*reach-horizontal)));
  chains.push({leg,shoe,hip,ankle,artHeading,artView,artFlip,restShift,visibleRoot:{...b['thigh_'+leg.side]}});
 }
 // Move the complete upper body coherently only as far as support reach needs.
 if(drop>0){
  for(const key of ['pelvis','spine','neck','head','bag','shoulder_far','arm_far','forearm_far','hand_far','shoulder_near','arm_near','forearm_near','hand_near'])if(b[key])b[key].y+=drop;
  n.bodyCenter.y+=drop;for(const a of n.roots)a.y+=drop;
 }
 for(const chain of chains){
  const {leg,shoe,hip,ankle}=chain;hip.z-=drop;chain.visibleRoot.y+=drop;
  const solved=base.solve3d(hip,ankle,pr.upperLeg,pr.lowerLeg);
  Object.assign(chain,{knee:solved.knee,ankle:solved.ankle,requestedAnkle:ankle,clamped:solved.clamped});
  for(const [name,key]of [['thigh','hip'],['shin','knee'],['foot','ankle']])Object.assign(b[name+'_'+leg.side],g.project(chain[key]));
  // The final rendered chain lives in npc11/bones. Keep gait3d.legs as the
  // ground-motion chain: halt/reroute captures its ground lift. Replacing
  // that lift with an articulated shoe ankle would apply toe-off twice.
  for(const [name,key]of [['thigh','hip'],['shin','knee'],['foot','ankle']])g.points[name+'_'+leg.side]=chain[key];
  chain.shoe=shoe;
 }
 p.npc11={weight,chains,drop};return p;
}

function npcTriangle(c,im,src,dst,region,scale,miterLimit=Infinity){
 const[u,v,w]=src,[a,b,d]=dst,den=u.x*(v.y-w.y)+v.x*(w.y-u.y)+w.x*(u.y-v.y);if(Math.abs(den)<1e-8)return;
 const co=(x,y,z)=>[(x*(v.y-w.y)+y*(w.y-u.y)+z*(u.y-v.y))/den,(x*(w.x-v.x)+y*(u.x-w.x)+z*(v.x-u.x))/den,(x*(v.x*w.y-w.x*v.y)+y*(w.x*u.y-u.x*w.y)+z*(u.x*v.y-v.x*u.y))/den];
 const xx=co(a.x,b.x,d.x),yy=co(a.y,b.y,d.y),pts=[a,b,d],sgn=Math.sign((b.x-a.x)*(d.y-a.y)-(b.y-a.y)*(d.x-a.x))||1;
 const normals=pts.map((p,i)=>{const q=pts[(i+1)%3],dx=q.x-p.x,dy=q.y-p.y,L=Math.hypot(dx,dy)||1;return{x:sgn*dy/L,y:-sgn*dx/L}});
 const pad=.5/scale,expanded=pts.map((p,i)=>{const n=normals[i],m=normals[(i+2)%3],v=Math.min(miterLimit,pad/Math.max(.002,1+n.x*m.x+n.y*m.y));return{x:p.x+(n.x+m.x)*v,y:p.y+(n.y+m.y)*v}});
 c.save();c.beginPath();expanded.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();c.clip();c.transform(xx[0],yy[0],xx[1],yy[1],xx[2],yy[2]);c.drawImage(im,...region,0,0,region[2],region[3]);c.restore();
}

function npcDrawShoe(c,A,p,leg,foreground=false){
 const chain=p.npc11?.chains.find(q=>q.leg.side===leg.side),im=A['rig_npc11_'+p.npc.cfg.id+'_shoes'];if(!chain||!im)return false;
 const shoe=chain.shoe,a=shoe.selected.meta,r=a.crop,q=p.bones['foot_'+leg.side],F=chain.artFlip;
 const rimState=chain.artView==='N'&&shoe.selected.state==='heel'?'flat':shoe.selected.state;
 const rims=p.npc.cfg.id==='ahe'?window.NPC12_SHOE_RIMS:p.npc.cfg.id==='guyan'?window.NPC131_GUYAN_RIMS:null;
 const rim=foreground?(window.NPC132_SHOES?.[p.npc.cfg.id]?.views[chain.artView]?.[rimState]?.foreground||rims?.views[chain.artView]?.[rimState]):null;
 if(foreground&&!rim)return false;
 const knots=shoe.warp,yMap=y=>{if(!knots)return y;if(y<=knots[0][0])return knots[0][1]+y-knots[0][0];if(y>=knots.at(-1)[0])return knots.at(-1)[1]+y-knots.at(-1)[0];let j=1;while(j<knots.length-1&&y>knots[j][0])j++;const aa=knots[j-1],bb=knots[j];return mix(aa[1],bb[1],(y-aa[0])/(bb[0]-aa[0]));};
 const xMap=y=>{const k=shoe.warpX;if(!k)return 0;if(y<=k[0][0])return k[0][1];if(y>=k.at(-1)[0])return k.at(-1)[1];let j=1;while(j<k.length-1&&y>k[j][0])j++;return mix(k[j-1][1],k[j][1],(y-k[j-1][0])/Math.max(1e-8,k[j][0]-k[j-1][0]));};
 c.save();c.translate(q.x,q.y);c.scale(F,1);
 if(rim){
  // Repaint only the collar/tongue's foreground edge after the stocking. The
  // traced source polygon follows the SAME selected shoe deformation.
  c.beginPath();rim.forEach((pt,i)=>{const x=(pt[0]-a.pivot[0])*a.unit,y=(pt[1]-a.pivot[1])*a.unit,xx=knots?x+xMap(y):shoe.matrix[0]*x+shoe.matrix[2]*y,yy=knots?yMap(y):shoe.matrix[1]*x+shoe.matrix[3]*y;i?c.lineTo(xx,yy):c.moveTo(xx,yy);});c.closePath();c.clip();
 }
 if(shoe.warp){
  const cuts=[0,r[3],...knots.map(v=>v[0]/a.unit+a.pivot[1]-r[1]).filter(v=>v>0&&v<r[3])].sort((a,b)=>a-b);
  for(let k=1;k<cuts.length;k++){
   const y=cuts[k-1],z=cuts[k],src=[{x:0,y},{x:r[2],y},{x:0,y:z},{x:r[2],y:z}],dst=src.map(v=>{const sy=(v.y+r[1]-a.pivot[1])*a.unit;return{x:(v.x+r[0]-a.pivot[0])*a.unit+xMap(sy),y:yMap(sy)}});
   npcTriangle(c,im,[src[0],src[1],src[2]],[dst[0],dst[1],dst[2]],r,p.scale);npcTriangle(c,im,[src[2],src[1],src[3]],[dst[2],dst[1],dst[3]],r,p.scale);
  }
 }else{c.transform(...shoe.matrix,0,0);c.drawImage(im,...r,(r[0]-a.pivot[0])*a.unit,(r[1]-a.pivot[1])*a.unit,r[2]*a.unit,r[3]*a.unit);}
 c.restore();return true;
}

const NPC14_ARM_OUTLINE={"guyan":{"S":[[[46.5,2],[38.5,4],[34.5,6],[31.5,8],[28.5,10],[26.5,12],[23.5,14],[21.5,16],[20.5,18],[18.5,20],[17.5,22],[16.5,24],[15.5,26],[14.5,28],[13.5,30],[12.5,32],[12.5,34],[11.5,36],[11.5,38],[10.5,40],[10.5,42],[9.5,44],[9.5,46],[9.5,48],[8.5,50],[8.5,52],[7.5,54],[7.5,56],[6.5,58],[6.5,60],[5.5,62],[5.5,64],[4.5,66],[4.5,68],[4.5,70],[3.5,72],[3.5,74],[3.5,76],[3.5,78],[2.5,80],[2.5,82],[2.5,84],[2.5,86],[2.5,88],[2.5,90],[2.5,92],[2.5,94],[2.5,96],[2.5,98],[3.5,100],[3.5,102],[3.5,104],[4.5,106],[4.5,108],[5.5,110],[6.5,112],[7.5,114],[8.5,116],[10.5,118],[11.5,120],[13.5,122],[15.5,124],[17.5,126],[19.5,128],[23.5,130],[27.5,132],[32.5,134],[46.5,136],[50.5,136],[68.5,134],[77.5,132],[84.5,130],[88.5,128],[91.5,126],[100.5,124],[104.5,122],[106.5,120],[107.5,118],[108.5,116],[115.5,114],[119.5,112],[133.5,110],[136.5,108],[138.5,106],[140.5,104],[141.5,102],[142.5,100],[144.5,98],[145.5,96],[146.5,94],[146.5,92],[147.5,90],[148.5,88],[149.5,86],[149.5,84],[149.5,82],[149.5,80],[150.5,78],[150.5,76],[150.5,74],[149.5,72],[149.5,70],[148.5,68],[146.5,66],[143.5,64],[139.5,62],[131.5,60],[86.5,58],[87.5,56],[88.5,54],[88.5,52],[88.5,50],[89.5,48],[89.5,46],[89.5,44],[89.5,42],[89.5,40],[89.5,38],[89.5,36],[88.5,34],[88.5,32],[87.5,30],[86.5,28],[86.5,26],[85.5,24],[84.5,22],[83.5,20],[82.5,18],[80.5,16],[78.5,14],[76.5,12],[74.5,10],[71.5,8],[68.5,6],[64.5,4],[57.5,2]],[[49.5,2],[42.5,4],[37.5,6],[34.5,8],[31.5,10],[28.5,12],[26.5,14],[24.5,16],[23.5,18],[21.5,20],[20.5,22],[19.5,24],[18.5,26],[17.5,28],[16.5,30],[15.5,32],[15.5,34],[14.5,36],[14.5,38],[13.5,40],[13.5,42],[12.5,44],[12.5,46],[12.5,48],[11.5,50],[11.5,52],[11.5,54],[10.5,56],[9.5,58],[8.5,60],[8.5,62],[7.5,64],[7.5,66],[6.5,68],[6.5,70],[5.5,72],[5.5,74],[4.5,76],[4.5,78],[3.5,80],[3.5,82],[3.5,84],[2.5,86],[2.5,88],[2.5,90],[2.5,92],[2.5,94],[2.5,96],[2.5,98],[3.5,100],[3.5,102],[3.5,104],[4.5,106],[5.5,108],[6.5,110],[6.5,112],[7.5,114],[9.5,116],[10.5,118],[12.5,120],[14.5,122],[17.5,124],[19.5,126],[23.5,128],[27.5,130],[35.5,132],[65.5,132],[76.5,130],[83.5,128],[86.5,126],[89.5,124],[97.5,122],[103.5,120],[106.5,118],[108.5,116],[109.5,114],[110.5,112],[115.5,110],[118.5,108],[131.5,106],[134.5,104],[136.5,102],[137.5,100],[139.5,98],[141.5,96],[142.5,94],[143.5,92],[144.5,90],[145.5,88],[146.5,86],[146.5,84],[147.5,82],[147.5,80],[148.5,78],[148.5,76],[148.5,74],[148.5,72],[148.5,70],[147.5,68],[146.5,66],[144.5,64],[142.5,62],[138.5,60],[132.5,58],[88.5,56],[88.5,54],[89.5,52],[89.5,50],[89.5,48],[90.5,46],[90.5,44],[90.5,42],[90.5,40],[90.5,38],[90.5,36],[89.5,34],[89.5,32],[89.5,30],[88.5,28],[87.5,26],[87.5,24],[86.5,22],[85.5,20],[84.5,18],[83.5,16],[81.5,14],[79.5,12],[77.5,10],[75.5,8],[72.5,6],[68.5,4],[61.5,2]]],"N":[[[31.5,4],[26.5,6],[22.5,8],[19.5,10],[16.5,12],[14.5,14],[12.5,16],[10.5,18],[9.5,20],[7.5,22],[6.5,24],[5.5,26],[5.5,28],[4.5,30],[3.5,32],[3.5,34],[2.5,36],[2.5,38],[1.5,40],[1.5,42],[1.5,44],[1.5,46],[1.5,48],[2.5,50],[2.5,52],[2.5,54],[3.5,56],[3.5,58],[4.5,60],[4.5,62],[5.5,64],[6.5,66],[7.5,68],[7.5,70],[8.5,72],[9.5,74],[10.5,76],[11.5,78],[12.5,80],[12.5,82],[12.5,84],[12.5,86],[12.5,88],[12.5,90],[12.5,92],[13.5,94],[13.5,96],[13.5,98],[13.5,100],[14.5,102],[14.5,104],[14.5,106],[15.5,108],[16.5,110],[17.5,112],[18.5,114],[19.5,116],[20.5,118],[21.5,120],[23.5,122],[25.5,124],[27.5,126],[30.5,128],[32.5,130],[37.5,132],[43.5,134],[66.5,134],[72.5,132],[77.5,130],[82.5,128],[86.5,126],[90.5,124],[93.5,122],[96.5,120],[98.5,118],[101.5,116],[103.5,114],[105.5,112],[109.5,110],[111.5,108],[113.5,106],[114.5,104],[116.5,102],[116.5,100],[118.5,98],[121.5,96],[123.5,94],[125.5,92],[126.5,90],[127.5,88],[128.5,86],[129.5,84],[129.5,82],[130.5,80],[130.5,78],[130.5,76],[130.5,74],[130.5,72],[129.5,70],[128.5,68],[128.5,66],[127.5,64],[126.5,62],[124.5,60],[123.5,58],[120.5,56],[117.5,54],[113.5,52],[86.5,50],[86.5,48],[86.5,46],[86.5,44],[86.5,42],[85.5,40],[85.5,38],[84.5,36],[84.5,34],[83.5,32],[82.5,30],[81.5,28],[80.5,26],[79.5,24],[78.5,22],[77.5,20],[76.5,18],[74.5,16],[72.5,14],[69.5,12],[67.5,10],[64.5,8],[60.5,6],[55.5,4]],[[35.5,4],[30.5,6],[26.5,8],[23.5,10],[20.5,12],[18.5,14],[16.5,16],[14.5,18],[12.5,20],[11.5,22],[10.5,24],[8.5,26],[7.5,28],[6.5,30],[5.5,32],[4.5,34],[4.5,36],[3.5,38],[3.5,40],[2.5,42],[2.5,44],[2.5,46],[2.5,48],[2.5,50],[2.5,52],[2.5,54],[2.5,56],[2.5,58],[3.5,60],[3.5,62],[4.5,64],[4.5,66],[5.5,68],[6.5,70],[7.5,72],[8.5,74],[9.5,76],[10.5,78],[11.5,80],[12.5,82],[13.5,84],[15.5,86],[15.5,88],[15.5,90],[16.5,92],[16.5,94],[16.5,96],[17.5,98],[17.5,100],[18.5,102],[18.5,104],[19.5,106],[20.5,108],[20.5,110],[21.5,112],[22.5,114],[23.5,116],[25.5,118],[26.5,120],[28.5,122],[30.5,124],[32.5,126],[35.5,128],[38.5,130],[42.5,132],[48.5,134],[72.5,134],[79.5,132],[84.5,130],[88.5,128],[92.5,126],[95.5,124],[99.5,122],[102.5,120],[105.5,118],[107.5,116],[109.5,114],[111.5,112],[114.5,110],[116.5,108],[119.5,106],[121.5,104],[122.5,102],[123.5,100],[124.5,98],[125.5,96],[128.5,94],[130.5,92],[131.5,90],[133.5,88],[134.5,86],[135.5,84],[136.5,82],[137.5,80],[137.5,78],[138.5,76],[138.5,74],[137.5,72],[137.5,70],[137.5,68],[136.5,66],[135.5,64],[134.5,62],[133.5,60],[131.5,58],[129.5,56],[127.5,54],[123.5,52],[118.5,50],[89.5,48],[89.5,46],[89.5,44],[88.5,42],[88.5,40],[88.5,38],[87.5,36],[87.5,34],[86.5,32],[85.5,30],[84.5,28],[83.5,26],[82.5,24],[81.5,22],[79.5,20],[78.5,18],[76.5,16],[75.5,14],[72.5,12],[70.5,10],[66.5,8],[63.5,6],[58.5,4]]]},"xiaolan":{"S":[[[45.5,4],[39.5,6],[36.5,8],[33.5,10],[30.5,12],[27.5,14],[25.5,16],[23.5,18],[21.5,20],[19.5,22],[18.5,24],[17.5,26],[15.5,28],[14.5,30],[13.5,32],[12.5,34],[12.5,36],[11.5,38],[10.5,40],[10.5,42],[10.5,44],[9.5,46],[9.5,48],[9.5,50],[9.5,52],[9.5,54],[9.5,56],[9.5,58],[9.5,60],[8.5,62],[7.5,64],[7.5,66],[6.5,68],[5.5,70],[5.5,72],[4.5,74],[4.5,76],[3.5,78],[3.5,80],[3.5,82],[2.5,84],[2.5,86],[2.5,88],[2.5,90],[2.5,92],[2.5,94],[2.5,96],[2.5,98],[2.5,100],[2.5,102],[3.5,104],[3.5,106],[4.5,108],[4.5,110],[5.5,112],[6.5,114],[7.5,116],[8.5,118],[9.5,120],[10.5,122],[12.5,124],[14.5,126],[16.5,128],[18.5,130],[22.5,132],[25.5,134],[30.5,136],[37.5,138],[72.5,138],[79.5,136],[83.5,134],[87.5,132],[98.5,130],[103.5,128],[104.5,126],[112.5,124],[117.5,122],[129.5,120],[133.5,118],[136.5,116],[137.5,114],[138.5,112],[139.5,110],[141.5,108],[143.5,106],[143.5,104],[144.5,102],[144.5,100],[144.5,98],[145.5,96],[146.5,94],[146.5,92],[146.5,90],[146.5,88],[146.5,86],[145.5,84],[145.5,82],[145.5,80],[145.5,78],[144.5,76],[143.5,74],[141.5,72],[139.5,70],[135.5,68],[129.5,66],[89.5,64],[90.5,62],[91.5,60],[92.5,58],[93.5,56],[94.5,54],[94.5,52],[95.5,50],[95.5,48],[95.5,46],[95.5,44],[95.5,42],[95.5,40],[95.5,38],[94.5,36],[94.5,34],[93.5,32],[92.5,30],[92.5,28],[91.5,26],[90.5,24],[89.5,22],[88.5,20],[86.5,18],[85.5,16],[83.5,14],[81.5,12],[79.5,10],[76.5,8],[72.5,6],[67.5,4]],[[90.5,4],[86.5,6],[82.5,8],[79.5,10],[77.5,12],[75.5,14],[73.5,16],[71.5,18],[70.5,20],[69.5,22],[68.5,24],[66.5,26],[65.5,28],[64.5,30],[64.5,32],[63.5,34],[62.5,36],[62.5,38],[62.5,40],[61.5,42],[61.5,44],[61.5,46],[61.5,48],[61.5,50],[16.5,52],[12.5,54],[10.5,56],[8.5,58],[7.5,60],[7.5,62],[6.5,64],[4.5,66],[3.5,68],[3.5,70],[3.5,72],[3.5,74],[3.5,76],[2.5,78],[2.5,80],[2.5,82],[2.5,84],[2.5,86],[3.5,88],[3.5,90],[3.5,92],[4.5,94],[5.5,96],[6.5,98],[8.5,100],[10.5,102],[15.5,104],[20.5,106],[23.5,108],[25.5,110],[30.5,112],[34.5,114],[35.5,116],[36.5,118],[39.5,120],[43.5,122],[50.5,124],[53.5,126],[55.5,128],[58.5,130],[62.5,132],[69.5,134],[81.5,136],[113.5,136],[120.5,134],[124.5,132],[128.5,130],[130.5,128],[133.5,126],[135.5,124],[137.5,122],[138.5,120],[140.5,118],[141.5,116],[142.5,114],[143.5,112],[144.5,110],[145.5,108],[146.5,106],[147.5,104],[147.5,102],[148.5,100],[148.5,98],[149.5,96],[149.5,94],[149.5,92],[149.5,90],[149.5,88],[149.5,86],[149.5,84],[149.5,82],[149.5,80],[148.5,78],[148.5,76],[148.5,74],[148.5,72],[147.5,70],[147.5,68],[146.5,66],[146.5,64],[146.5,62],[145.5,60],[145.5,58],[145.5,56],[145.5,54],[145.5,52],[145.5,50],[145.5,48],[145.5,46],[144.5,44],[144.5,42],[144.5,40],[143.5,38],[143.5,36],[142.5,34],[141.5,32],[140.5,30],[139.5,28],[138.5,26],[137.5,24],[136.5,22],[134.5,20],[133.5,18],[131.5,16],[129.5,14],[126.5,12],[124.5,10],[121.5,8],[117.5,6],[113.5,4]]],"N":[[[39.5,2],[31.5,4],[27.5,6],[24.5,8],[21.5,10],[19.5,12],[16.5,14],[14.5,16],[12.5,18],[11.5,20],[9.5,22],[8.5,24],[7.5,26],[6.5,28],[5.5,30],[4.5,32],[3.5,34],[2.5,36],[2.5,38],[1.5,40],[1.5,42],[1.5,44],[1.5,46],[1.5,48],[1.5,50],[2.5,52],[2.5,54],[2.5,56],[3.5,58],[3.5,60],[4.5,62],[5.5,64],[6.5,66],[7.5,68],[7.5,70],[8.5,72],[9.5,74],[9.5,76],[10.5,78],[11.5,80],[11.5,82],[11.5,84],[12.5,86],[12.5,88],[12.5,90],[12.5,92],[12.5,94],[13.5,96],[13.5,98],[13.5,100],[13.5,102],[14.5,104],[14.5,106],[15.5,108],[15.5,110],[16.5,112],[16.5,114],[17.5,116],[18.5,118],[18.5,120],[20.5,122],[21.5,124],[22.5,126],[23.5,128],[25.5,130],[26.5,132],[29.5,134],[31.5,136],[34.5,138],[38.5,140],[43.5,142],[70.5,142],[76.5,140],[80.5,138],[85.5,136],[89.5,134],[93.5,132],[97.5,130],[100.5,128],[102.5,126],[103.5,124],[105.5,122],[107.5,120],[110.5,118],[111.5,116],[113.5,114],[115.5,112],[116.5,110],[116.5,108],[117.5,106],[119.5,104],[121.5,102],[123.5,100],[124.5,98],[126.5,96],[128.5,94],[129.5,92],[130.5,90],[131.5,88],[132.5,86],[132.5,84],[132.5,82],[132.5,80],[132.5,78],[132.5,76],[131.5,74],[129.5,72],[129.5,70],[128.5,68],[127.5,66],[126.5,64],[123.5,62],[118.5,60],[116.5,58],[104.5,56],[88.5,54],[88.5,52],[88.5,50],[88.5,48],[88.5,46],[88.5,44],[88.5,42],[87.5,40],[87.5,38],[86.5,36],[86.5,34],[85.5,32],[84.5,30],[83.5,28],[82.5,26],[81.5,24],[79.5,22],[78.5,20],[76.5,18],[74.5,16],[72.5,14],[70.5,12],[68.5,10],[65.5,8],[62.5,6],[57.5,4],[50.5,2]],[[38.5,2],[31.5,4],[27.5,6],[24.5,8],[21.5,10],[18.5,12],[16.5,14],[14.5,16],[12.5,18],[11.5,20],[10.5,22],[8.5,24],[7.5,26],[6.5,28],[5.5,30],[4.5,32],[4.5,34],[3.5,36],[3.5,38],[2.5,40],[2.5,42],[2.5,44],[2.5,46],[2.5,48],[2.5,50],[2.5,52],[3.5,54],[3.5,56],[3.5,58],[4.5,60],[5.5,62],[6.5,64],[6.5,66],[7.5,68],[8.5,70],[9.5,72],[10.5,74],[11.5,76],[12.5,78],[13.5,80],[14.5,82],[15.5,84],[15.5,86],[16.5,88],[16.5,90],[16.5,92],[17.5,94],[17.5,96],[18.5,98],[18.5,100],[18.5,102],[19.5,104],[20.5,106],[20.5,108],[21.5,110],[22.5,112],[23.5,114],[24.5,116],[25.5,118],[26.5,120],[27.5,122],[29.5,124],[31.5,126],[33.5,128],[35.5,130],[38.5,132],[42.5,134],[47.5,136],[56.5,138],[62.5,138],[75.5,136],[81.5,134],[87.5,132],[91.5,130],[95.5,128],[99.5,126],[103.5,124],[106.5,122],[108.5,120],[110.5,118],[112.5,116],[115.5,114],[118.5,112],[120.5,110],[121.5,108],[123.5,106],[124.5,104],[124.5,102],[125.5,100],[128.5,98],[130.5,96],[132.5,94],[134.5,92],[136.5,90],[138.5,88],[139.5,86],[140.5,84],[140.5,82],[141.5,80],[141.5,78],[141.5,76],[141.5,74],[141.5,72],[141.5,70],[140.5,68],[139.5,66],[138.5,64],[138.5,62],[137.5,60],[136.5,58],[134.5,56],[132.5,54],[129.5,52],[127.5,50],[124.5,48],[91.5,46],[91.5,44],[90.5,42],[90.5,40],[90.5,38],[89.5,36],[88.5,34],[88.5,32],[87.5,30],[85.5,28],[84.5,26],[82.5,24],[81.5,22],[79.5,20],[77.5,18],[76.5,16],[74.5,14],[72.5,12],[69.5,10],[66.5,8],[62.5,6],[58.5,4],[50.5,2]]]},"xiaomai":{"S":[[[37.5,4],[32.5,6],[29.5,8],[26.5,10],[24.5,12],[22.5,14],[20.5,16],[18.5,18],[16.5,20],[15.5,22],[13.5,24],[12.5,26],[11.5,28],[10.5,30],[10.5,32],[9.5,34],[8.5,36],[8.5,38],[7.5,40],[7.5,42],[6.5,44],[6.5,46],[6.5,48],[6.5,50],[6.5,52],[6.5,54],[6.5,56],[6.5,58],[6.5,60],[6.5,62],[6.5,64],[6.5,66],[6.5,68],[6.5,70],[6.5,72],[6.5,74],[6.5,76],[5.5,78],[5.5,80],[5.5,82],[4.5,84],[4.5,86],[4.5,88],[3.5,90],[3.5,92],[3.5,94],[3.5,96],[2.5,98],[2.5,100],[2.5,102],[2.5,104],[2.5,106],[2.5,108],[2.5,110],[2.5,112],[2.5,114],[3.5,116],[3.5,118],[3.5,120],[4.5,122],[5.5,124],[6.5,126],[7.5,128],[8.5,130],[9.5,132],[11.5,134],[13.5,136],[15.5,138],[18.5,140],[22.5,142],[26.5,144],[36.5,146],[56.5,146],[76.5,144],[80.5,142],[83.5,140],[85.5,138],[86.5,136],[92.5,134],[101.5,132],[103.5,130],[105.5,128],[112.5,126],[127.5,124],[130.5,122],[133.5,120],[134.5,118],[135.5,116],[135.5,114],[136.5,112],[137.5,110],[137.5,108],[138.5,106],[138.5,104],[139.5,102],[140.5,100],[142.5,98],[142.5,96],[142.5,94],[142.5,92],[142.5,90],[142.5,88],[140.5,86],[139.5,84],[138.5,82],[138.5,80],[138.5,78],[136.5,76],[135.5,74],[133.5,72],[129.5,70],[80.5,68],[81.5,66],[82.5,64],[83.5,62],[84.5,60],[85.5,58],[85.5,56],[86.5,54],[86.5,52],[87.5,50],[87.5,48],[87.5,46],[86.5,44],[86.5,42],[86.5,40],[86.5,38],[85.5,36],[85.5,34],[84.5,32],[83.5,30],[82.5,28],[81.5,26],[80.5,24],[79.5,22],[78.5,20],[76.5,18],[74.5,16],[73.5,14],[71.5,12],[69.5,10],[66.5,8],[63.5,6],[58.5,4]],[[81.5,2],[74.5,4],[71.5,6],[67.5,8],[64.5,10],[62.5,12],[60.5,14],[58.5,16],[56.5,18],[55.5,20],[54.5,22],[53.5,24],[52.5,26],[51.5,28],[50.5,30],[50.5,32],[49.5,34],[48.5,36],[48.5,38],[48.5,40],[48.5,42],[48.5,44],[48.5,46],[48.5,48],[48.5,50],[48.5,52],[48.5,54],[49.5,56],[49.5,58],[50.5,60],[51.5,62],[52.5,64],[53.5,66],[54.5,68],[55.5,70],[27.5,72],[19.5,74],[13.5,76],[9.5,78],[7.5,80],[5.5,82],[4.5,84],[3.5,86],[3.5,88],[3.5,90],[3.5,92],[2.5,94],[2.5,96],[2.5,98],[2.5,100],[2.5,102],[2.5,104],[3.5,106],[4.5,108],[6.5,110],[8.5,112],[9.5,114],[10.5,116],[11.5,118],[13.5,120],[14.5,122],[15.5,124],[17.5,126],[19.5,128],[24.5,130],[47.5,132],[50.5,134],[61.5,136],[65.5,138],[69.5,140],[73.5,142],[93.5,142],[105.5,140],[113.5,138],[118.5,136],[122.5,134],[124.5,132],[126.5,130],[128.5,128],[130.5,126],[131.5,124],[132.5,122],[133.5,120],[134.5,118],[135.5,116],[135.5,114],[136.5,112],[136.5,110],[136.5,108],[136.5,106],[136.5,104],[136.5,102],[136.5,100],[136.5,98],[135.5,96],[135.5,94],[135.5,92],[134.5,90],[134.5,88],[134.5,86],[133.5,84],[133.5,82],[132.5,80],[132.5,78],[131.5,76],[131.5,74],[130.5,72],[129.5,70],[129.5,68],[129.5,66],[128.5,64],[128.5,62],[128.5,60],[128.5,58],[128.5,56],[128.5,54],[128.5,52],[128.5,50],[128.5,48],[128.5,46],[128.5,44],[127.5,42],[127.5,40],[126.5,38],[126.5,36],[125.5,34],[125.5,32],[124.5,30],[123.5,28],[122.5,26],[121.5,24],[120.5,22],[119.5,20],[117.5,18],[116.5,16],[114.5,14],[112.5,12],[110.5,10],[107.5,8],[104.5,6],[100.5,4],[92.5,2]]],"N":[[[38.5,2],[28.5,4],[24.5,6],[21.5,8],[19.5,10],[16.5,12],[14.5,14],[13.5,16],[11.5,18],[9.5,20],[8.5,22],[7.5,24],[6.5,26],[5.5,28],[4.5,30],[4.5,32],[3.5,34],[3.5,36],[2.5,38],[2.5,40],[2.5,42],[2.5,44],[2.5,46],[2.5,48],[2.5,50],[2.5,52],[2.5,54],[2.5,56],[3.5,58],[3.5,60],[4.5,62],[4.5,64],[5.5,66],[5.5,68],[6.5,70],[6.5,72],[7.5,74],[7.5,76],[8.5,78],[8.5,80],[8.5,82],[8.5,84],[8.5,86],[9.5,88],[9.5,90],[9.5,92],[9.5,94],[9.5,96],[10.5,98],[10.5,100],[10.5,102],[11.5,104],[11.5,106],[11.5,108],[12.5,110],[12.5,112],[13.5,114],[13.5,116],[14.5,118],[14.5,120],[15.5,122],[16.5,124],[17.5,126],[18.5,128],[19.5,130],[20.5,132],[21.5,134],[22.5,136],[24.5,138],[26.5,140],[29.5,142],[32.5,144],[36.5,146],[45.5,148],[57.5,148],[68.5,146],[75.5,144],[81.5,142],[85.5,140],[89.5,138],[91.5,136],[93.5,134],[95.5,132],[97.5,130],[98.5,128],[100.5,126],[102.5,124],[104.5,122],[107.5,120],[108.5,118],[110.5,116],[111.5,114],[112.5,112],[114.5,110],[116.5,108],[117.5,106],[119.5,104],[120.5,102],[121.5,100],[122.5,98],[122.5,96],[122.5,94],[122.5,92],[123.5,90],[123.5,88],[124.5,86],[124.5,84],[123.5,82],[123.5,80],[123.5,78],[122.5,76],[121.5,74],[120.5,72],[119.5,70],[117.5,68],[115.5,66],[112.5,64],[109.5,62],[97.5,60],[78.5,58],[79.5,56],[79.5,54],[79.5,52],[79.5,50],[79.5,48],[79.5,46],[79.5,44],[79.5,42],[79.5,40],[78.5,38],[78.5,36],[77.5,34],[77.5,32],[76.5,30],[75.5,28],[74.5,26],[73.5,24],[72.5,22],[71.5,20],[70.5,18],[68.5,16],[67.5,14],[65.5,12],[62.5,10],[59.5,8],[56.5,6],[52.5,4],[43.5,2]],[[31.5,4],[26.5,6],[22.5,8],[19.5,10],[16.5,12],[15.5,14],[13.5,16],[11.5,18],[10.5,20],[9.5,22],[7.5,24],[6.5,26],[5.5,28],[4.5,30],[4.5,32],[3.5,34],[3.5,36],[2.5,38],[2.5,40],[1.5,42],[1.5,44],[1.5,46],[1.5,48],[1.5,50],[1.5,52],[2.5,54],[2.5,56],[2.5,58],[3.5,60],[4.5,62],[4.5,64],[5.5,66],[6.5,68],[7.5,70],[8.5,72],[9.5,74],[10.5,76],[11.5,78],[12.5,80],[12.5,82],[13.5,84],[14.5,86],[14.5,88],[14.5,90],[14.5,92],[14.5,94],[14.5,96],[14.5,98],[15.5,100],[15.5,102],[15.5,104],[16.5,106],[16.5,108],[16.5,110],[17.5,112],[17.5,114],[18.5,116],[18.5,118],[19.5,120],[20.5,122],[21.5,124],[22.5,126],[23.5,128],[24.5,130],[25.5,132],[27.5,134],[29.5,136],[31.5,138],[33.5,140],[37.5,142],[41.5,144],[51.5,146],[56.5,146],[67.5,144],[72.5,142],[77.5,140],[81.5,138],[85.5,136],[89.5,134],[92.5,132],[94.5,130],[96.5,128],[98.5,126],[99.5,124],[100.5,122],[101.5,120],[102.5,118],[103.5,116],[105.5,114],[107.5,112],[109.5,110],[110.5,108],[111.5,106],[112.5,104],[115.5,102],[117.5,100],[119.5,98],[120.5,96],[122.5,94],[123.5,92],[124.5,90],[124.5,88],[124.5,86],[124.5,84],[125.5,82],[125.5,80],[125.5,78],[125.5,76],[125.5,74],[125.5,72],[125.5,70],[124.5,68],[122.5,66],[121.5,64],[119.5,62],[118.5,60],[115.5,58],[111.5,56],[107.5,54],[81.5,52],[81.5,50],[81.5,48],[81.5,46],[81.5,44],[80.5,42],[80.5,40],[80.5,38],[79.5,36],[79.5,34],[78.5,32],[77.5,30],[77.5,28],[76.5,26],[75.5,24],[73.5,22],[72.5,20],[70.5,18],[69.5,16],[67.5,14],[65.5,12],[62.5,10],[59.5,8],[56.5,6],[51.5,4]]]}};
function npcDrawArm(c,A,p,arm){
 const ahe=p.npc.cfg.id==='ahe'&&window.NPC12_AHE,redesigned=window.NPC13_CHARACTERS?.[p.npc.cfg.id];
 if(!p.npc11&&!ahe&&!redesigned)return false;
 const flexed=redesigned&&(p.job?.action&& !['idle','walk','point','wave'].includes(p.job.action)||arm.wave);
 const state=p.options.walk&&p.gait3d.running||flexed?'bent':'relaxed',data=window.NPC11_ATTACHMENTS.arms[state];
 // This is the anatomical far arm for SE (and the corresponding SW mirror),
 // not the near sleeve mirrored across the body. Preserve every bone target.
 const farSE=ahe&&p.gait3d.view==='SE'&&arm.layer==='back'&&window.NPC12_FAR_SE&&A.rig_npc12_ahe_far_SE;
 const i=arm.side==='far'?0:1,index=p.gait3d.flip<0?1-i:i;
 const a=redesigned?redesigned.arms[state][p.gait3d.view][index]:farSE?window.NPC12_FAR_SE[state]:ahe?window.NPC12_AHE.arms[state][p.gait3d.view]:data.characters[p.npc.cfg.id][p.gait3d.view],im=redesigned?A[redesigned.key]:farSE?A.rig_npc12_ahe_far_SE:ahe?A.rig_npc12_ahe_outfit:A['rig_npc11_arms_'+state];if(!im)return false;
 const names=['arm_','forearm_','hand_'],targets=names.map(n=>p.bones[n+arm.side]),rest=[a.pivot,a.elbow,a.end],r=a.crop;
 const pr=p.npc.profile,unit=(pr.upperArm+pr.forearm)/(Math.hypot(rest[1][0]-rest[0][0],rest[1][1]-rest[0][1])+Math.hypot(rest[2][0]-rest[1][0],rest[2][1]-rest[1][1]));
 const F=p.gait3d.flip,mirror=redesigned?F*(a.mirror||1):['S','N'].includes(p.gait3d.view)?(targets[0].x>p.npc.bodyCenter.x?-1:1):F;
 const q=arm.perspective??1;
 const transforms=rest.slice(0,-1).map((u,i)=>{
  const v=rest[i+1],s=targets[i],t=targets[i+1],dx=(v[0]-u[0])*unit,dy=(v[1]-u[1])*unit,L=Math.hypot(dx,dy),X=t.x-s.x,Y=t.y-s.y,D=Math.hypot(X,Y)||1;
  return (x,y)=>{const xx=(x+r[0]-u[0])*unit,yy=(y+r[1]-u[1])*unit,l=(xx*dx+yy*dy)/L,n=(-xx*dy+yy*dx)/L*q*mirror;return{x:s.x+X*l/L-Y/D*n,y:s.y+Y*l/L+X/D*n}};
 });
 const pos=(x,y)=>{
  const absY=y+r[1];let blend=npcSmooth((absY-rest[1][1]+20)/40);
  if(ahe||redesigned){const dx1=rest[1][0]-rest[0][0],dy1=rest[1][1]-rest[0][1],dx2=rest[2][0]-rest[1][0],dy2=rest[2][1]-rest[1][1],L1=Math.hypot(dx1,dy1),L2=Math.hypot(dx2,dy2),nx=dx1/L1+dx2/L2,ny=dy1/L1+dy2/L2,den=Math.hypot(nx,ny);blend=npcSmooth(.5+((x+r[0]-rest[1][0])*nx+(absY-rest[1][1])*ny)/(den*36));}
  const u=transforms[0](x,y),v=transforms[1](x,y);
  return{x:mix(u.x,v.x,blend),y:mix(u.y,v.y,blend)};
 };
 const outline=redesigned&&p.options.walk&&p.gait3d.running?NPC14_ARM_OUTLINE[p.npc.cfg.id]?.[p.gait3d.view]?.[index]:null;
 if(outline){c.save();c.beginPath();outline.forEach(([x,y],i)=>{const pt=pos(x,y);i?c.lineTo(pt.x,pt.y):c.moveTo(pt.x,pt.y)});c.closePath();c.clip();}
 const columns=ahe||redesigned?8:3,rows=ahe||redesigned?14:12;
 for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
  const x=col*r[2]/columns,z=(col+1)*r[2]/columns,y=row*r[3]/rows,w=(row+1)*r[3]/rows,src=[{x,y},{x:z,y},{x,y:w},{x:z,y:w}],dst=src.map(q=>pos(q.x,q.y));
  npcTriangle(c,im,[src[0],src[1],src[2]],[dst[0],dst[1],dst[2]],r,p.scale,redesigned&&p.gait3d.running?1:Infinity);npcTriangle(c,im,[src[2],src[1],src[3]],[dst[2],dst[1],dst[3]],r,p.scale,redesigned&&p.gait3d.running?1:Infinity);
 }
 if(outline)c.restore();return true;
}

function npcShoeCycle(id,view,u,running,blend=1){
 const V=window.NPC11_ATTACHMENTS?.characters[id]?.views[view];if(!V)return null;
 const A=V.attachments,flat=A.flat,center=[(flat.heel[0]+flat.toe[0])/2,(flat.heel[1]+flat.toe[1])/2];
 // The returning foot must unfold through the intermediate toe-down and flat
 // drawings before lifting its toe for landing. Do not skip from a folded
 // recovery directly to heel strike: those are opposite visible surfaces.
 const keys=running?[[0,'heel'],[.075,'flat'],[.20,'flat'],[.34,'toe'],[.46,'recovery'],[.53,'recovery'],[.64,'toe'],[.78,'flat'],[.92,'heel'],[1,'heel']]
  :[[0,'heel'],[.12,'flat'],[.40,'flat'],[.62,'toe'],[.73,'toe'],[.86,'flat'],[.97,'heel'],[1,'heel']];
 let j=1;while(j<keys.length-1&&u>keys[j][0])j++;
 const a=keys[j-1],b=keys[j],t=npcSmooth((u-a[0])/(b[0]-a[0]));
 const activeAnchor=u<(running?.20:.40)?'heel':'toe';
 let entries=(a[1]===b[1]?[[a[1],1]]:[[a[1],1-t],[b[1],t]]).filter(q=>q[1]>1e-8);
 // Rear-oblique walking used the full recovery-grade toe drawing, raising
 // the ankle by 8.8 design pixels. Keep a modest walking push-off; running
 // retains the deeper fold. Contact timing and ground travel are unchanged.
 if(view==='NE'&&!running){
  const weights={};for(const [state,w]of entries){weights[state]=(weights[state]||0)+w*(state==='toe'?.60:1);if(state==='toe')weights.flat=(weights.flat||0)+w*.40;}
  entries=Object.entries(weights).filter(([,w])=>w>1e-8);
 }
 if(blend<1){const weights={flat:1-blend};for(const[state,w]of entries)weights[state]=(weights[state]||0)+w*blend;entries=Object.entries(weights).filter(([,w])=>w>1e-8);}
 const layers=entries.map(([state,alpha])=>{
  const m=view==='N'&&state==='heel'?A.flat:A[state],contact=state==='heel'?'heel':state==='flat'?activeAnchor:'toe';
  const offset={x:(m.pivot[0]-m[contact][0]+flat[contact][0]-center[0])*m.unit,y:(m.pivot[1]-m[contact][1]+flat[contact][1]-center[1])*m.unit};
  return{state,alpha,meta:m,offset};
 });
 const offset=layers.reduce((o,a)=>({x:o.x+a.offset.x*a.alpha,y:o.y+a.offset.y*a.alpha}),{x:0,y:0});
 const vector=key=>layers.reduce((o,a)=>({x:o.x+(a.meta[key][0]-a.meta.pivot[0])*a.meta.unit*a.alpha,y:o.y+(a.meta[key][1]-a.meta.pivot[1])*a.meta.unit*a.alpha}),{x:0,y:0});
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
 const frontal=!!window.NPC13_CHARACTERS?.[id]&&['S','N'].includes(view);
 const warp=frontal||Math.abs(det)<=.05?[[0,0],[hy,targetHeel.y],[ty,targetToe.y]].sort((a,b)=>a[0]-b[0]):null;
 const matrix=warp?[1,0,0,1]:[(targetHeel.x*ty-targetToe.x*hy)/det,(targetHeel.y*ty-targetToe.y*hy)/det,(targetToe.x*hx-targetHeel.x*tx)/det,(targetToe.y*hx-targetHeel.y*tx)/det];
 const transformed=(x,y)=>({x:matrix[0]*x+matrix[2]*y,y:matrix[1]*x+matrix[3]*y});
 // Collinear front/back sockets need longitudinal strips: a single scale
 // cannot preserve the heel, ankle and toe while the visible sole rolls over.
 const warpX=frontal?[[0,0],[hy,targetHeel.x-hx],[ty,targetToe.x-tx]].sort((a,b)=>a[0]-b[0]):null;
 return{layers,selected,matrix,warp,warpX,offset,targetHeel,targetToe,heel:warp?targetHeel:transformed(hx,hy),toe:warp?targetToe:transformed(tx,ty),heading:V.heading,anchor:activeAnchor,anchorOffset:{x:(flat[activeAnchor][0]-center[0])*flat.unit,y:(flat[activeAnchor][1]-center[1])*flat.unit}};
}

// NPC_V11_EMBED_END
function pose(x,y,h,t,o={}){
 const cfg=characters.find(c=>c.id===o.npc)||characters[0],wave=o.mode==='wave';
 const p=base.pose(x,y,h,t,{...o,mode:'idle',noBag:true});const g=p.gait3d,b=p.bones;
 const u=o.phase??t/1.6,breath=!o.walk?Math.sin(u*TAU)*.65:0;
 const profile=g.profile,lean=g.points.spine.f,hip=g.points.pelvis.z;
 const proj=g.project,tp=(l,f,z)=>proj(V(l,f+lean*z/profile.spine,hip+z+breath));
 const redesigned=window.NPC13_CHARACTERS?.[cfg.id];
 const outfit=cfg.id==='ahe'?window.NPC12_AHE?.body[g.view]:redesigned?.body[g.view];
 const bodyH=outfit?.height??profile.bodyH,bodyW=outfit?bodyH*outfit.crop[2]/outfit.crop[3]:profile.bodyW*(g.view==='E'?.78:1),rotation=g.torsoRotation;
 const bodyCenter={x:(b.spine.x+b.pelvis.x)/2,y:(b.spine.y+b.pelvis.y)/2-breath+(bodyH-profile.bodyH)/2};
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
  const garmentSockets={S:[[.245,.205],[.755,.205]],SE:[[.235,.205],[.70,.11]],E:[[.395,.215],[.64,.17]],NE:[[.75,.205],[.25,.18]],N:[[.755,.205],[.245,.205]]};
  const uv=(redesigned?outfit.sockets:(outfit?garmentSockets:sockets)[g.view])[g.flip<0?1-i:i],anchor=uvPoint(...uv),dx=anchor.x-s.x,dy=anchor.y-s.y;
  for(const q of [s,e,w]){q.x+=dx;q.y+=dy;}
  // Foreshorten the anatomical far arm in its own oblique view, anchored
  // inside the sleeve socket; do not shrink/shift the near arm.
  const isFar=-al*Math.sin(g.heading)<0;
  if(cfg.id==='guyan'&&isFar&&['SE','E','NE'].includes(g.view)){
   const inset=g.view==='E'?1:2.0,up=g.view==='E'?.6:1.5,foreshorten=g.view==='E'?.92:.93;
   for(const q of [e,w]){q.x=s.x+(q.x-s.x)*foreshorten;q.y=s.y+(q.y-s.y)*foreshorten;}
   for(const q of [s,e,w]){q.x-=g.flip*inset;q.y-=up;}
  }
  if(wave&&i===waveIndex){
   const right=Math.sign(s.x-bodyCenter.x)||1;
   const target={x:s.x+right*(13+Math.sin(u*TAU)*3.4),y:s.y-20+Math.cos(u*TAU)*1.6};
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
 const neckV=outfit?.neckV??(profile.neckV+({S:0,SE:.012,E:.008,NE:-.015,N:-.02}[g.view]));
 const neck=uvPoint(outfit?.neckU??collars[cfg.id][g.view],neckV);Object.assign(b.neck,neck);Object.assign(b.head,neck);
 const neckFit=window.NPC131_JOINTS?.[cfg.id]?.[g.view];if(neckFit)b.head.y+=neckFit.lower;if(cfg.id==='guyan')b.head.y+=({S:.6,SE:2.8,E:4.3}[g.view]||0);
 p.npc={cfg,profile,tp,roots,bodyW,bodyH,bodyCenter,rotation,breath,mode:o.mode||'idle',phase:u};p.options=o;p.world=name=>({x:x+b[name].x*p.scale,y:y+b[name].y*p.scale});
 return prepareNpc11(p);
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
 function shoe(l){if(npcDrawShoe(c,A,p,l))return;const a=b['foot_'+l.side],key=`npc_shoe_${cfg.id}_${view}`,im=A[key],meta=window.ASSET_MANIFEST[key];
  if(!im)return;const hh=p.npc.profile.ankle/(meta.soleY-meta.sockY),ww=Math.max(view==='E'?28:24,hh*im.width/im.height*1.36);
  c.save();c.translate(a.x,a.y);c.rotate(l.roll);c.scale(f,1);c.drawImage(im,-ww*meta.sockX,-hh*meta.sockY,ww,hh);c.restore();
 }
 function leg(l){
 if(!window.NPC132_SHOES?.[cfg.id]){shoe(l);const ahe=cfg.id==='ahe';let r=ahe?[6.1,5.4,4.6]:(window.NPC13_CHARACTERS?.[cfg.id]?.legRadii||[10.4,9.7,8]),shin=b['shin_'+l.side],ankle=b['foot_'+l.side],L=Math.hypot(ankle.x-shin.x,ankle.y-shin.y)||1;
 if(cfg.id==='guyan')r=[r[0],r[1],4.1];
 const cuff=(ahe||cfg.id==='guyan')?{x:ankle.x+(ankle.x-shin.x)/L*.7,y:ankle.y+(ankle.y-shin.y)/L*.7}:ankle;
 rounded(b['thigh_'+l.side],shin,cuff,...r,cfg.pants,cfg.pantLight);if(ahe||cfg.id==='guyan')npcDrawShoe(c,A,p,l,true);return;}
 shoe(l);const chain=p.npc11.chains.find(q=>q.leg.side===l.side),shape=chain.shoe,a=shape.selected.meta,rimState=chain.artView==='N'&&shape.selected.state==='heel'?'flat':shape.selected.state,data=window.NPC132_SHOES[cfg.id].views[chain.artView][rimState],ankle=b['foot_'+l.side],knots=shape.warp;
 const warp=(y,k,slope)=>{if(!k)return slope?y:0;if(y<=k[0][0])return k[0][1]+(slope?y-k[0][0]:0);if(y>=k.at(-1)[0])return k.at(-1)[1]+(slope?y-k.at(-1)[0]:0);let j=1;while(j<k.length-1&&y>k[j][0])j++;return mix(k[j-1][1],k[j][1],(y-k[j-1][0])/(k[j][0]-k[j-1][0]));};
 const map=point=>{const x=(point[0]-a.pivot[0])*a.unit,y=(point[1]-a.pivot[1])*a.unit;return{x:ankle.x+chain.artFlip*(knots?x+warp(y,shape.warpX,false):shape.matrix[0]*x+shape.matrix[2]*y),y:ankle.y+(knots?warp(y,knots,true):shape.matrix[1]*x+shape.matrix[3]*y)}};
 const boneHip=b['thigh_'+l.side],knee=b['shin_'+l.side],upperLength=Math.hypot(knee.x-boneHip.x,knee.y-boneHip.y)||1,hip=g.running?{x:boneHip.x,y:boneHip.y-10}:{x:boneHip.x+(boneHip.x-knee.x)/upperLength*7.5,y:boneHip.y+(boneHip.y-knee.y)/upperLength*7.5},rad=window.NPC13_CHARACTERS[cfg.id].legRadii,normal=(u,v)=>{const L=Math.hypot(v.x-u.x,v.y-u.y)||1;return{x:-(v.y-u.y)/L,y:(v.x-u.x)/L}},n1=normal(hip,knee),n2=normal(knee,ankle),n={x:(n1.x+n2.x)/2,y:(n1.y+n2.y)/2},off=(p,n,r)=>({x:p.x+n.x*r,y:p.y+n.y*r});
 // Keep the trouser leg a fabric tube, like Ahe. The inner shoe opening is an
// attachment anchor, not the visible trouser width. It must not pinch the calf.
 const raw=[map(data.insertion.left),map(data.insertion.right)],middle=map(data.insertion.center),cx=(raw[0].x+raw[1].x)/2,cy=(raw[0].y+raw[1].y)/2,aperture=Math.hypot(raw[1].x-raw[0].x,raw[1].y-raw[0].y)||1,axis=n2,radius=rad[2]*.90,ends=[{x:cx-axis.x*radius,y:cy-axis.y*radius},{x:cx+axis.x*radius,y:cy+axis.y*radius}];ends.sort((u,v)=>(v.x-ankle.x)*n2.x+(v.y-ankle.y)*n2.y-((u.x-ankle.x)*n2.x+(u.y-ankle.y)*n2.y));
 const [zl,zr]=ends,al=off(hip,n1,rad[0]),ar=off(hip,n1,-rad[0]),kl=off(knee,n,rad[1]),kr=off(knee,n,-rad[1]),at=(u,v,t)=>({x:mix(u.x,v.x,t),y:mix(u.y,v.y,t)}),m1=at(al,kl,.65),m2=at(kl,zl,.55),m3=at(zr,kr,.45),m4=at(kr,ar,.35);
 c.fillStyle=cfg.pants;c.strokeStyle=edge;c.lineWidth=1.45;c.lineJoin='round';c.beginPath();c.moveTo(al.x,al.y);c.lineTo(m1.x,m1.y);c.quadraticCurveTo(kl.x,kl.y,m2.x,m2.y);c.lineTo(zl.x,zl.y);c.quadraticCurveTo(middle.x,middle.y,zr.x,zr.y);c.lineTo(m3.x,m3.y);c.quadraticCurveTo(kr.x,kr.y,m4.x,m4.y);c.lineTo(ar.x,ar.y);c.closePath();c.fill();
 c.beginPath();c.moveTo(al.x,al.y);c.lineTo(m1.x,m1.y);c.quadraticCurveTo(kl.x,kl.y,m2.x,m2.y);c.lineTo(zl.x,zl.y);c.moveTo(zr.x,zr.y);c.lineTo(m3.x,m3.y);c.quadraticCurveTo(kr.x,kr.y,m4.x,m4.y);c.lineTo(ar.x,ar.y);c.stroke();
 c.beginPath();c.moveTo(hip.x-1.5,hip.y+2);const stop=at(knee,middle,.77);c.quadraticCurveTo(knee.x-1.5,knee.y,stop.x-1.5,stop.y);c.strokeStyle=cfg.pantLight;c.lineWidth=2.5;c.lineCap='round';c.stroke();npcDrawShoe(c,A,p,l,true);
 }
 function hand(a){const w=b['hand_'+a.side],e=b['forearm_'+a.side],rot=Math.atan2(w.y-e.y,w.x-e.x)-PI/2;
  c.save();c.translate(w.x,w.y);c.rotate(rot);const hs=(a.perspective??1)*(p.npc.profile.handScale||1);c.scale(hs,hs);const rx=view==='E'?6.1:6.7;
  c.beginPath();c.moveTo(-rx*.84,-2.8);c.bezierCurveTo(-rx-1,-1.1,-rx-1,5.3,-rx*.46,8.2);c.bezierCurveTo(-rx*.05,10.3,rx*.76,8.6,rx,5.1);c.bezierCurveTo(rx+1.3,1.6,rx*.65,-2.6,rx*.8,-2.8);c.closePath();c.fillStyle=cfg.skin;c.strokeStyle='#624636';c.lineWidth=1.2;c.fill();c.stroke();
  line([{x:-rx*.64,y:3.4},{x:-rx*.05,y:3.8}],'#b07955',.9);line([{x:-rx*.85,y:-2},{x:rx*.8,y:-2}],cfg.shade,2.4);
  if(a.wave){c.beginPath();c.ellipse(0,4,6.4,7.1,0,0,TAU);c.fillStyle=cfg.skin;c.fill();c.strokeStyle='#624636';c.lineWidth=1.2;c.stroke();line([{x:-2,y:1},{x:0,y:5}],'#b07955',.8);}
  c.restore();
 }
 function arm(a){if(npcDrawArm(c,A,p,a))return;const s=b['arm_'+a.side],e=b['forearm_'+a.side],w=b['hand_'+a.side],q=a.perspective??1;rounded(s,e,w,(['S','N'].includes(view)?5.8:8)*q,6.7*q,5.7*q,a.layer==='back'?cfg.shade:cfg.cloth,a.layer==='back'?null:cfg.light,true);hand(a);}
 function torso(){const d=window.NPC13_CHARACTERS?.[cfg.id];if(d&&A[d.key]){const a=d.body[view],n=p.npc;c.save();c.translate(n.bodyCenter.x,n.bodyCenter.y);c.rotate(n.rotation);c.scale(f*(a.mirror?-1:1),1);if(cfg.id==='guyan'&&window.NPC131_JOINTS?.guyan[view]){const v=window.NPC131_JOINTS.guyan[view].collar.map(pt=>({x:((pt[0]-a.crop[0])/a.crop[2]-.5)*n.bodyW,y:((pt[1]-a.crop[1])/a.crop[3]-.5)*n.bodyH}));c.beginPath();c.moveTo(-n.bodyW/2,-n.bodyH/2);c.lineTo(v[0].x,v[0].y);c.quadraticCurveTo(v[1].x,v[1].y,v[2].x,v[2].y);c.lineTo(n.bodyW/2,-n.bodyH/2);c.lineTo(n.bodyW/2,n.bodyH/2);c.lineTo(-n.bodyW/2,n.bodyH/2);c.closePath();c.clip();}{
 const smooth=npcSmooth,both=['S','N'].includes(view);c.save();
 const tighten=cfg.id==='guyan'?2.3:cfg.id==='xiaomai'?2.1:0;
 {
  const r=a.crop,map=(x,y)=>{const u=x/r[2],v=y/r[3],hem=smooth((v-.44)/.56),front=['S','SE','E'].includes(view),shift=front?-tighten*hem*smooth((u-.45)/.55):tighten*.55*hem*(1-2*u),shoulder=4.2*Math.sin(Math.PI*npcClamp((v-.10)/.55))*(smooth((.38-u)/.38)-(both?smooth((u-.62)/.38):0));return{x:(u-.5)*n.bodyW+shift+shoulder,y:(v-.5)*n.bodyH};};
  for(let row=0;row<16;row++)for(let col=0;col<8;col++){const x=col*r[2]/8,z=(col+1)*r[2]/8,y=row*r[3]/16,w=(row+1)*r[3]/16,src=[{x,y},{x:z,y},{x,y:w},{x:z,y:w}],dst=src.map(q=>map(q.x,q.y));npcTriangle(c,A[d.key],[src[0],src[1],src[2]],[dst[0],dst[1],dst[2]],r,p.scale);npcTriangle(c,A[d.key],[src[2],src[1],src[3]],[dst[2],dst[1],dst[3]],r,p.scale);}
 }c.restore();
}c.restore();return;}if(cfg.id==='ahe'&&window.NPC12_AHE&&A.rig_npc12_ahe_outfit){const a=window.NPC12_AHE.body[view],n=p.npc;c.save();c.translate(n.bodyCenter.x,n.bodyCenter.y);c.rotate(n.rotation);c.scale(f*(view==='NE'?-1:1),1);if(!p.npc11){c.drawImage(A.rig_npc12_ahe_outfit,...a.crop,-n.bodyW/2,-n.bodyH/2,n.bodyW,n.bodyH);}else{
 const r=a.crop,weight=p.npc11.weight,phase=g.phase*TAU,sway=Math.sin(phase-.45)*(g.running?1.15:.7)*weight;
 const map=(x,y)=>{const u=x/r[2],v=y/r[3],loose=Math.max(0,(v-.52)/.48)**2;return{x:(u-.5)*n.bodyW+sway*loose,y:(v-.5)*n.bodyH+Math.cos(phase*2)*.25*weight*loose};};
 for(let j=0;j<12;j++){const y=j*r[3]/12,z=(j+1)*r[3]/12,src=[{x:0,y},{x:r[2],y},{x:0,y:z},{x:r[2],y:z}],dst=src.map(q=>map(q.x,q.y));npcTriangle(c,A.rig_npc12_ahe_outfit,[src[0],src[1],src[2]],[dst[0],dst[1],dst[2]],r,p.scale);npcTriangle(c,A.rig_npc12_ahe_outfit,[src[2],src[1],src[3]],[dst[2],dst[1],dst[3]],r,p.scale);}
 }c.restore();return;}const key=`npc_body_${cfg.id}_${view}`,im=A[key],n=p.npc;if(!im)return;c.save();c.translate(n.bodyCenter.x,n.bodyCenter.y);c.rotate(n.rotation);c.scale(f,1);c.drawImage(im,-n.bodyW/2,-n.bodyH/2,n.bodyW,n.bodyH);c.restore();}
 function shoulderCover(a){if(window.NPC13_CHARACTERS?.[cfg.id])return;const root=b['arm_'+a.side];c.save();c.beginPath();if(['S','N'].includes(view)){c.ellipse(root.x,root.y-1,8.5,10.5,0,0,TAU);}else{c.ellipse(root.x,root.y-2.5,9,9.5,0,PI,TAU);c.quadraticCurveTo(root.x,root.y+3,root.x-9,root.y-2.5);c.closePath();}c.clip();torso();c.restore();}

 c.save();c.translate(p.x,p.y);c.scale(p.scale,p.scale);c.globalAlpha*=p.options.alpha??1;c.lineJoin='round';
 if(pass==='hands'){for(const a of g.arms)if(p.npc.gripSides?.includes(a.side))hand(a);c.restore();return p;}
 const arms=[...g.arms].sort((a,b)=>a.depth-b.depth);
 if(p.npc11||cfg.id==='ahe'||window.NPC13_CHARACTERS?.[cfg.id])for(const a of arms.filter(a=>a.layer==='back'))arm(a);
 const legs=[...g.legs].sort((a,b)=>a.depth-b.depth);legs.forEach(leg);
 // The jacket overlaps the two independently moving thigh roots. Do not add
 // a fixed shorts block over them; it creates a second, rigid pair of legs.
 if(!p.npc11&&cfg.id!=='ahe'&&!window.NPC13_CHARACTERS?.[cfg.id])for(const a of arms.filter(a=>a.layer==='back')){arm(a);shoulderCover(a);}torso();
 for(const a of arms.filter(a=>a.layer==='front')){arm(a);shoulderCover(a);}
 // Neck overlaps both body collar and head's exported neck socket.

 const key=`npc_${cfg.id}_${view}`,im=A[key],meta=window.ASSET_MANIFEST?.[key];
 if(im&&cfg.id==='guyan'&&['S','SE','E'].includes(view)){
  const n=p.npc,a=window.NPC13_CHARACTERS.guyan.body[view],fit=window.NPC131_JOINTS.guyan[view],hh=n.profile.head,ww=hh*im.width/im.height,anchor=meta.anchor,r=a.crop;
  const project=pt=>{const x=((pt[0]-r[0])/r[2]-.5)*n.bodyW*f,y=((pt[1]-r[1])/r[3]-.5)*n.bodyH;return{x:n.bodyCenter.x+x*Math.cos(n.rotation)-y*Math.sin(n.rotation),y:n.bodyCenter.y+x*Math.sin(n.rotation)+y*Math.cos(n.rotation)}};
  const lip=fit.collar.map(project),cx=(lip[0].x+lip[2].x)/2,top=Math.min(lip[0].y,lip[2].y)-11,topHalf=Math.abs(lip[2].x-lip[0].x)*.48;
  const tl={x:cx-f*topHalf,y:top},tr={x:cx+f*topHalf,y:top},bl={x:lip[0].x,y:Math.max(...lip.map(q=>q.y))+1},br={x:lip[2].x,y:bl.y};
  c.beginPath();c.moveTo(tl.x,tl.y);c.lineTo(tr.x,tr.y);c.bezierCurveTo(tr.x-f*.6,tr.y+5,br.x,br.y-3,br.x,br.y);c.lineTo(bl.x,bl.y);c.bezierCurveTo(bl.x,bl.y-3,tl.x+f*.6,tl.y+5,tl.x,tl.y);c.closePath();const skin=c.createLinearGradient(0,top,0,bl.y);skin.addColorStop(0,'#ec9f72');skin.addColorStop(1,'#fac094');c.fillStyle=skin;c.fill();
  c.beginPath();c.moveTo(tr.x,tr.y);c.bezierCurveTo(tr.x-f*.6,tr.y+5,br.x,br.y-3,br.x,br.y);
  c.moveTo(bl.x,bl.y);c.bezierCurveTo(bl.x,bl.y-3,tl.x+f*.6,tl.y+5,tl.x,tl.y);
  c.strokeStyle='#302127';c.lineWidth=.85;c.lineCap='round';c.stroke();
  c.save();c.translate(b.head.x,b.head.y);c.scale(f*ww/im.width,hh/im.height);c.translate(-im.width*anchor,-im.height*.97);
  // Preserve the face/hair pixels. Remove only the exported neck below the jaw.
  const jaw={S:[[133,381],[195,405],[256,381]],SE:[[138,363],[183,385],[249,387]],E:[[134,373],[184,351],[249,378]]}[view];
  c.beginPath();c.rect(0,0,im.width,im.height);c.moveTo(...jaw[0]);c.quadraticCurveTo(...jaw[1],...jaw[2]);c.lineTo(jaw[2][0]+3,im.height);c.lineTo(jaw[0][0]-3,im.height);c.closePath();c.clip('evenodd');
  const cheek={"SE":[[350,293],[349.78,295.243],[349.004,297.125],[348.051,299.553],[347.869,301.97],[347.039,303.62],[346.429,306.455],[347.103,308.106],[347.012,309.374],[347.429,312.455],[348.103,314.106],[348,315],[348,317],[348.012,318.626],[347.929,319.545],[347.103,321.894],[347.103,323.894],[346.523,325.21],[346.023,327.21],[345.382,328.893],[344.753,330.595],[343.883,332.317],[343.021,334.058],[341.912,335.82],[340.806,337.601],[339.306,339.601],[337.912,341.82],[336.95,343.4],[335.623,344.896],[333.757,346.757],[331.757,348.757],[329.757,350.757],[327.888,352.631],[326.002,354.315],[323.135,356.411],[321.135,358.411],[318.824,360.075],[316.016,361.946],[312.855,363.89],[309.691,365.838],[306.191,367.838],[302.855,369.89],[299.852,371.747],[296.255,373.543],[291.505,375.543],[287.563,377.517],[282.819,379.411],[277.74,381.347],[272.448,383.143],[260.722,385.089],[248.816,387.32]],"E":[[372,302],[370.28,303.757],[369.015,305.752],[367.84,307.272],[366.255,308.596],[364.478,310.509],[363.132,311.893],[362.383,313.317],[361.383,315.317],[360.383,317.317],[359.383,319.317],[358.383,321.317],[357.383,323.317],[356.383,325.317],[355.383,327.317],[354.383,329.317],[353.383,331.317],[352.662,332.82],[351.162,334.82],[349.883,337.317],[348.883,339.317],[348.021,341.058],[346.912,342.82],[345.806,344.601],[344.162,346.82],[342.883,349.317],[342.021,351.058],[340.912,352.82],[339.806,354.601],[338.162,356.82],[337.021,359.058],[335.912,360.82],[334.521,363.058],[333.662,364.82],[332.162,366.82],[331.021,369.058],[330.343,370.216],[328.757,371.757],[327.135,373.411],[325.273,374.791],[322.266,376.256],[314.615,378.012],[261.403,380.01],[244.545,382.179],[239.929,388.545]]}[view];
  if(cheek){
   const trace=()=>{for(let i=1;i<cheek.length-1;i++)c.quadraticCurveTo(...cheek[i],(cheek[i][0]+cheek[i+1][0])/2,(cheek[i][1]+cheek[i+1][1])/2);c.lineTo(...cheek.at(-1));};
   c.save();c.beginPath();c.moveTo(-16,-16);c.lineTo(im.width+16,-16);c.lineTo(im.width+16,cheek[0][1]);c.lineTo(...cheek[0]);trace();c.lineTo(cheek.at(-1)[0],im.height+16);c.lineTo(-16,im.height+16);c.closePath();c.clip();c.drawImage(im,0,0);c.restore();
   c.beginPath();c.moveTo(...cheek[0]);trace();c.strokeStyle='#302127';c.lineWidth=.85*im.height/hh;c.lineCap='round';c.lineJoin='round';c.stroke();
  }else c.drawImage(im,0,0);
  c.restore();
  c.save();c.beginPath();c.moveTo(lip[0].x-f*7,lip[0].y);c.lineTo(lip[0].x,lip[0].y);c.quadraticCurveTo(lip[1].x,lip[1].y,lip[2].x,lip[2].y);c.lineTo(lip[2].x+f*7,lip[2].y);c.lineTo(lip[2].x+f*7,br.y+3);c.lineTo(lip[0].x-f*7,bl.y+3);c.closePath();c.clip();torso();c.restore();
 }else if(im){const hh=p.npc.profile.head,ww=hh*im.width/im.height,fit=window.NPC131_JOINTS?.[cfg.id]?.[view],anchor=meta?.anchor??.5;
  if(fit){
   const n=p.npc,body=cfg.id==='ahe'?window.NPC12_AHE:window.NPC13_CHARACTERS[cfg.id],art=body.body[view],r=art.crop;
   const project=pt=>{const x=((pt[0]-r[0])/r[2]-.5)*n.bodyW*f,y=((pt[1]-r[1])/r[3]-.5)*n.bodyH;return{x:n.bodyCenter.x+x*Math.cos(n.rotation)-y*Math.sin(n.rotation),y:n.bodyCenter.y+x*Math.sin(n.rotation)+y*Math.cos(n.rotation)}};
   const lip=fit.collar.map(project),sy=b.head.y+(fit.cut/im.height-.97)*hh,xx=px=>b.head.x+(px/im.width-anchor)*ww*f;
   const tl={x:xx(fit.skin[0]),y:sy-.6},tr={x:xx(fit.skin[1]),y:sy-.6},bl={x:lip[0].x,y:Math.max(...lip.map(v=>v.y))+1},br={x:lip[2].x,y:Math.max(...lip.map(v=>v.y))+1};
   // One continuous skin connection, sampled from the original neck interior.
   // The lower exported black contour is hidden by the actual front collar.
   const region=[fit.skin[0],fit.cut-2,fit.skin[1]-fit.skin[0],2],src=[{x:0,y:0},{x:region[2],y:0},{x:0,y:2},{x:region[2],y:2}];
   
   npcTriangle(c,im,[src[0],src[1],src[2]],[tl,tr,bl],region,p.scale);npcTriangle(c,im,[src[2],src[1],src[3]],[bl,tr,br],region,p.scale);
   c.save();c.translate(b.head.x,b.head.y);c.scale(f,1);c.drawImage(im,0,0,im.width,fit.cut,-ww*anchor,-hh*.97,ww,hh*fit.cut/im.height);c.restore();
   // Foreground is the original neckline itself, not a dark separator stroke.
   c.save();c.beginPath();c.moveTo(lip[0].x-f*7,lip[0].y);c.lineTo(lip[0].x,lip[0].y);c.quadraticCurveTo(lip[1].x,lip[1].y,lip[2].x,lip[2].y);c.lineTo(lip[2].x+f*7,lip[2].y);c.lineTo(lip[2].x+f*7,br.y+3);c.lineTo(lip[0].x-f*7,bl.y+3);c.closePath();c.clip();torso();c.restore();
  }else{c.save();c.translate(b.head.x,b.head.y);c.scale(f,1);c.drawImage(im,-ww*anchor,-hh*.97,ww,hh);c.restore();}
 }
 // The front collar covers the lower neck, not the hair or face. The head is
 // still a whole attachment; this is a small piece of foreground clothing.
 if(cfg.id!=='ahe'&&!window.NPC13_CHARACTERS?.[cfg.id]&&['S','SE','E'].includes(view)){
  const n=p.npc;c.save();c.translate(n.bodyCenter.x,n.bodyCenter.y);c.rotate(n.rotation);c.scale(f,1);
  const xy=(u,v)=>[(u-.5)*n.bodyW,(v-.5)*n.bodyH];
  const u=collars[cfg.id][view],lip=view==='E'?[[u-.13,.13],[u,.225],[u+.13,.17]]:[[u-.15,.145],[u,.25],[u+.15,.145]];
  c.beginPath();c.moveTo(...xy(...lip[0]));c.quadraticCurveTo(...xy(...lip[1]),...xy(...lip[2]));c.lineTo(...xy(lip[2][0],.3));c.lineTo(...xy(lip[0][0],.3));c.closePath();c.clip();
  const body=A[`npc_body_${cfg.id}_${view}`];c.drawImage(body,-n.bodyW/2,-n.bodyH/2,n.bodyW,n.bodyH);c.restore();
 }
 c.restore();return p;
}
function debug(c,p){base.debug(c,p);c.save();for(const s of p.npc.roots){const x=p.x+s.x*p.scale,y=p.y+s.y*p.scale;c.strokeStyle='#ff4081';c.lineWidth=2;c.beginPath();c.arc(x,y,8.2*p.scale,0,TAU);c.stroke();c.fillStyle='#fff9e5';c.beginPath();c.arc(x,y,2.5,0,TAU);c.fill();}c.restore();}
window.NPCRig={characters,pose,draw,debug,directions:base.directions,route:base.route,period:(a,id='ahe')=>['run','walk'].includes(a)?base.period(a,id):a==='wave'?1.5:2.8,version:'NPC-v14-tailored-running'};
})();
