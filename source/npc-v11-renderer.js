/* Embedded by build-npc-v11.mjs. Moving NPC attachments only; old zero/work
   poses are retained. Every character has authored front/oblique/side/rear art. */
const npcClamp=v=>Math.max(0,Math.min(1,v));
const npcSmooth=v=>{v=npcClamp(v);return v*v*(3-2*v)};
function prepareNpc11(p){
 const g=p.gait3d,b=p.bones,n=p.npc,data=window.NPC11_ATTACHMENTS;
 if(!data||(!p.options.walk&&!p.options.route))return p;
 const route=p.options.route,weight=route?(p.options.walk?npcSmooth(route.startAge/.22):1-npcSmooth((route.stopAge||0)/.24)):npcSmooth(p.t/.24);
 if(weight<1e-7)return p;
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

function npcTriangle(c,im,src,dst,region,scale){
 const[u,v,w]=src,[a,b,d]=dst,den=u.x*(v.y-w.y)+v.x*(w.y-u.y)+w.x*(u.y-v.y);if(Math.abs(den)<1e-8)return;
 const co=(x,y,z)=>[(x*(v.y-w.y)+y*(w.y-u.y)+z*(u.y-v.y))/den,(x*(w.x-v.x)+y*(u.x-w.x)+z*(v.x-u.x))/den,(x*(v.x*w.y-w.x*v.y)+y*(w.x*u.y-u.x*w.y)+z*(u.x*v.y-v.x*u.y))/den];
 const xx=co(a.x,b.x,d.x),yy=co(a.y,b.y,d.y),pts=[a,b,d],sgn=Math.sign((b.x-a.x)*(d.y-a.y)-(b.y-a.y)*(d.x-a.x))||1;
 const normals=pts.map((p,i)=>{const q=pts[(i+1)%3],dx=q.x-p.x,dy=q.y-p.y,L=Math.hypot(dx,dy)||1;return{x:sgn*dy/L,y:-sgn*dx/L}});
 const pad=.5/scale,expanded=pts.map((p,i)=>{const n=normals[i],m=normals[(i+2)%3],v=pad/Math.max(.002,1+n.x*m.x+n.y*m.y);return{x:p.x+(n.x+m.x)*v,y:p.y+(n.y+m.y)*v}});
 c.save();c.beginPath();expanded.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();c.clip();c.transform(xx[0],yy[0],xx[1],yy[1],xx[2],yy[2]);c.drawImage(im,...region,0,0,region[2],region[3]);c.restore();
}

function npcDrawShoe(c,A,p,leg,foreground=false){
 const chain=p.npc11?.chains.find(q=>q.leg.side===leg.side),im=A['rig_npc11_'+p.npc.cfg.id+'_shoes'];if(!chain||!im)return false;
 const shoe=chain.shoe,a=shoe.selected.meta,r=a.crop,q=p.bones['foot_'+leg.side],F=chain.artFlip;
 const rimState=chain.artView==='N'&&shoe.selected.state==='heel'?'flat':shoe.selected.state;
 const rim=foreground&&p.npc.cfg.id==='ahe'?window.NPC12_SHOE_RIMS?.views[chain.artView]?.[rimState]:null;
 if(foreground&&!rim)return false;
 const knots=shoe.warp,yMap=y=>{if(!knots)return y;if(y<=knots[0][0])return knots[0][1]+y-knots[0][0];if(y>=knots.at(-1)[0])return knots.at(-1)[1]+y-knots.at(-1)[0];let j=1;while(j<knots.length-1&&y>knots[j][0])j++;const aa=knots[j-1],bb=knots[j];return mix(aa[1],bb[1],(y-aa[0])/(bb[0]-aa[0]));};
 c.save();c.translate(q.x,q.y);c.scale(F,1);
 if(rim){
  // Repaint only the collar/tongue's foreground edge after the stocking. The
  // traced source polygon follows the SAME selected shoe deformation.
  c.beginPath();rim.forEach((pt,i)=>{const x=(pt[0]-a.pivot[0])*a.unit,y=(pt[1]-a.pivot[1])*a.unit,xx=knots?x:shoe.matrix[0]*x+shoe.matrix[2]*y,yy=knots?yMap(y):shoe.matrix[1]*x+shoe.matrix[3]*y;i?c.lineTo(xx,yy):c.moveTo(xx,yy);});c.closePath();c.clip();
 }
 if(shoe.warp){
  const cuts=[0,r[3],...knots.map(v=>v[0]/a.unit+a.pivot[1]-r[1]).filter(v=>v>0&&v<r[3])].sort((a,b)=>a-b);
  for(let k=1;k<cuts.length;k++){
   const y=cuts[k-1],z=cuts[k],src=[{x:0,y},{x:r[2],y},{x:0,y:z},{x:r[2],y:z}],dst=src.map(v=>({x:(v.x+r[0]-a.pivot[0])*a.unit,y:yMap((v.y+r[1]-a.pivot[1])*a.unit)}));
   npcTriangle(c,im,[src[0],src[1],src[2]],[dst[0],dst[1],dst[2]],r,p.scale);npcTriangle(c,im,[src[2],src[1],src[3]],[dst[2],dst[1],dst[3]],r,p.scale);
  }
 }else{c.transform(...shoe.matrix,0,0);c.drawImage(im,...r,(r[0]-a.pivot[0])*a.unit,(r[1]-a.pivot[1])*a.unit,r[2]*a.unit,r[3]*a.unit);}
 c.restore();return true;
}

function npcDrawArm(c,A,p,arm){
 if(!p.npc11)return false;
 const state=p.gait3d.running?'bent':'relaxed',data=window.NPC11_ATTACHMENTS.arms[state],a=data.characters[p.npc.cfg.id][p.gait3d.view],im=A['rig_npc11_arms_'+state];if(!im)return false;
 const names=['arm_','forearm_','hand_'],targets=names.map(n=>p.bones[n+arm.side]),rest=[a.pivot,a.elbow,a.end],r=a.crop;
 const pr=p.npc.profile,unit=(pr.upperArm+pr.forearm)/(Math.hypot(rest[1][0]-rest[0][0],rest[1][1]-rest[0][1])+Math.hypot(rest[2][0]-rest[1][0],rest[2][1]-rest[1][1]));
 const F=p.gait3d.flip,mirror=['S','N'].includes(p.gait3d.view)?(targets[0].x>p.npc.bodyCenter.x?-1:1):F;
 const q=arm.perspective??1;
 const transforms=rest.slice(0,-1).map((u,i)=>{
  const v=rest[i+1],s=targets[i],t=targets[i+1],dx=(v[0]-u[0])*unit,dy=(v[1]-u[1])*unit,L=Math.hypot(dx,dy),X=t.x-s.x,Y=t.y-s.y,D=Math.hypot(X,Y)||1;
  return (x,y)=>{const xx=(x+r[0]-u[0])*unit,yy=(y+r[1]-u[1])*unit,l=(xx*dx+yy*dy)/L,n=(-xx*dy+yy*dx)/L*q*mirror;return{x:s.x+X*l/L-Y/D*n,y:s.y+Y*l/L+X/D*n}};
 });
 const pos=(x,y)=>{
  const absY=y+r[1],blend=npcSmooth((absY-rest[1][1]+20)/40),u=transforms[0](x,y),v=transforms[1](x,y);
  return{x:mix(u.x,v.x,blend),y:mix(u.y,v.y,blend)};
 };
 for(let row=0;row<12;row++)for(let col=0;col<3;col++){
  const x=col*r[2]/3,z=(col+1)*r[2]/3,y=row*r[3]/12,w=(row+1)*r[3]/12,src=[{x,y},{x:z,y},{x,y:w},{x:z,y:w}],dst=src.map(q=>pos(q.x,q.y));
  npcTriangle(c,im,[src[0],src[1],src[2]],[dst[0],dst[1],dst[2]],r,p.scale);npcTriangle(c,im,[src[2],src[1],src[3]],[dst[2],dst[1],dst[3]],r,p.scale);
 }
 return true;
}
