/* Source-space rig. Original zero pixels and landmarks are the authority.
   This file is embedded in rig.js by build-hero-v7.mjs, not a separate loader. */
function prepareHero7(p){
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
function drawHero7(c,A,p,pass){
 const r=p.hero7,g=p.gait3d,M=r.M,V=g.view,F=g.flip,k=r.k,J=r.joints;
 const includeLower=['all','lower'].includes(pass),includeUpper=['all','upper','body'].includes(pass);
 const actionParts=window.HERO7_ACTIONS?.parts||[],action=p.mode==='carry'?'read':p.mode;
 const lookup=(act,type)=>actionParts.filter(a=>a.view===V&&a.action===act&&a.attachmentType===type&&a.file);
 c.save();c.translate(p.x,p.y);c.scale(p.scale*F,p.scale);
 function raw(part,offset=r.bodyShift){const a=M.parts[part],im=A['rig_hero7_'+V+'_'+part];if(!a?.visible||!im)return;const b=a.spriteBox,hh=part==='underpaint'?Math.min(im.height,({S:606,SE:606,E:602,NE:606,N:606})[V]-400):im.height;c.drawImage(im,0,0,im.width,hh,(b[0]-M.root[0])*k+offset.x,(b[1]-M.root[1])*k+offset.y,b[2]*k,hh*k);}
 function segment(part,start,end){const a=M.parts[part],im=A['rig_hero7_'+V+'_'+part];if(!a?.visible||!im)return;const b=a.spriteBox,dx=(a.end[0]-a.pivot[0])*k,dy=(a.end[1]-a.pivot[1])*k,oldLen=Math.hypot(dx,dy),nx=end.x-start.x,ny=end.y-start.y;
  c.save();c.translate(start.x,start.y);c.rotate(Math.atan2(ny,nx));c.scale(clamp(Math.hypot(nx,ny)/oldLen,.52,1.08),1);c.rotate(-Math.atan2(dy,dx));c.drawImage(im,(b[0]-a.pivot[0])*k,(b[1]-a.pivot[1])*k,b[2]*k,b[3]*k);c.restore();
 }
 function triangle(im,src,dst){
  const [u,v,w]=src,[a,b,d]=dst,den=u.x*(v.y-w.y)+v.x*(w.y-u.y)+w.x*(u.y-v.y);if(Math.abs(den)<1e-7)return;
  const co=(x,y,z)=>[(x*(v.y-w.y)+y*(w.y-u.y)+z*(u.y-v.y))/den,(x*(w.x-v.x)+y*(u.x-w.x)+z*(v.x-u.x))/den,(x*(v.x*w.y-w.x*v.y)+y*(w.x*u.y-u.x*w.y)+z*(u.x*v.y-v.x*u.y))/den];
  const xx=co(a.x,b.x,d.x),yy=co(a.y,b.y,d.y),points=[a,b,d],sign=Math.sign((b.x-a.x)*(d.y-a.y)-(b.y-a.y)*(d.x-a.x))||1,pad=.65/p.scale;
  const normals=points.map((q,i)=>{const z=points[(i+1)%3],dx=z.x-q.x,dy=z.y-q.y,l=Math.hypot(dx,dy)||1;return{x:sign*dy/l,y:-sign*dx/l};});
  const expanded=points.map((q,i)=>{const n=normals[i],m=normals[(i+2)%3],v=pad/Math.max(.002,1+n.x*m.x+n.y*m.y);return{x:q.x+(n.x+m.x)*v,y:q.y+(n.y+m.y)*v};});
  c.save();c.beginPath();c.moveTo(expanded[0].x,expanded[0].y);for(const q of expanded.slice(1))c.lineTo(q.x,q.y);c.closePath();c.clip();c.transform(xx[0],yy[0],xx[1],yy[1],xx[2],yy[2]);c.drawImage(im,0,0);c.restore();
 }
 // Only a narrow bend band connects the view-specific source limb. Its original
 // cross-section is retained; feet and held objects are separate rigid artwork.
 function cloth(part,names,custom){
  const a=custom?.meta||M.parts[part],im=custom?.image||A['rig_hero7_'+V+'_'+part];if(!a?.visible||!im)return false;
  const b=a.spriteBox,rs=custom?.rest||names.map(n=>M.joints[n]),ts=names.map(n=>J[n]),unit=custom?.unit||k;
  if(!custom){const offsets=rs.map((q,i)=>{const z=r.xy(q);return{x:ts[i].x-z.x,y:ts[i].y-z.y};});if(offsets.every(q=>Math.hypot(q.x-offsets[0].x,q.y-offsets[0].y)<.001)){c.drawImage(im,(b[0]-M.root[0])*k+offsets[0].x,(b[1]-M.root[1])*k+offsets[0].y,b[2]*k,b[3]*k);return true;}}
  const transforms=rs.slice(0,-1).map((u,i)=>{const v=rs[i+1],s=ts[i],t=ts[i+1],dx=(v[0]-u[0])*unit,dy=(v[1]-u[1])*unit,L=Math.hypot(dx,dy),X=t.x-s.x,Y=t.y-s.y,D=Math.hypot(X,Y)||.001;return q=>{const xx=(q.x+b[0]-u[0])*unit,yy=(q.y+b[1]-u[1])*unit,l=(xx*dx+yy*dy)/L,n=(-xx*dy+yy*dx)/L;return{x:s.x+X*l/L-Y/D*n,y:s.y+Y*l/L+X/D*n};};});
  function pos(x,y){const q={x,y},absY=y+b[1],center=rs[1][1],span=5/unit;let t=(absY-center+span)/(2*span),n;if(t<=0)n=transforms[0](q);else if(t>=1)n=transforms[1](q);else{const z=transforms[0](q),w=transforms[1](q);t=sm(t);n={x:mix(z.x,w.x,t),y:mix(z.y,w.y,t)};}
   if(part.includes('leg')||custom){const weight=sm((absY-rs[0][1]+20)/(40)),fixed={x:ts[0].x+(x+b[0]-rs[0][0])*unit,y:ts[0].y+(absY-rs[0][1])*unit};n={x:mix(fixed.x,n.x,weight),y:mix(fixed.y,n.y,weight)};}return n;}
  const rows=14,cols=2;for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){const x=col*im.width/cols,z=(col+1)*im.width/cols,y=row*im.height/rows,w=(row+1)*im.height/rows,src=[{x,y},{x:z,y},{x,y:w},{x:z,y:w}],dst=src.map(q=>pos(q.x,q.y));triangle(im,[src[0],src[1],src[2]],[dst[0],dst[1],dst[2]]);triangle(im,[src[2],src[1],src[3]],[dst[2],dst[1],dst[3]]);}
  return true;
 }
 function shoe(side,sourceSide=side){const a=M.parts[sourceSide+'_shoe'],im=A['rig_hero7_'+V+'_'+sourceSide+'_shoe'];if(!a?.visible||!im)return;const q=J[side+'_ankle'],b=a.spriteBox,leg=r.legs.find(l=>l.side===side);c.save();c.translate(q.x,q.y);c.rotate(leg.rotation);c.drawImage(im,(b[0]-a.pivot[0])*k,(b[1]-a.pivot[1])*k,b[2]*k,b[3]*k);c.restore();}
 function leg(side){
  if(side==='far'&&V==='E'&&r.weight>0){
   // Both legs share the same side-facing contour. Use a second copy of the
   // approved side-view leg behind the body, with its own joints and rigid shoe;
   // the discarded generated full-leg patch had a ragged trouser edge and bent
   // its shoe with the knee mesh. Static zero still uses the untouched original.
   const a=M.parts.near_leg,im=A['rig_hero7_'+V+'_near_leg'];
   if(im){cloth('',[side+'_hip',side+'_knee',side+'_ankle'],{meta:a,image:im,rest:['near_hip','near_knee','near_ankle'].map(n=>M.joints[n]),unit:k});shoe(side,'near');return;}
  }
  if(!cloth(side+'_leg',[side+'_hip',side+'_knee',side+'_ankle'])){segment(side+'_thigh',J[side+'_hip'],J[side+'_knee']);segment(side+'_shin',J[side+'_knee'],J[side+'_ankle']);}shoe(side);
 }
 function actionAttachment(a,anchor,angle=0,mirror=1,scaleAdjust=1){
  const im=A['rig_hero7_action_'+a.id];if(!im)return;const s=185/a.sourceFigureHeight;
  c.save();c.translate(anchor.x,anchor.y);c.rotate(angle);c.scale(mirror*scaleAdjust,scaleAdjust);c.drawImage(im,-a.pivotLocal[0]*s,-a.pivotLocal[1]*s,im.width*s,im.height*s);c.restore();
 }
 function arm(side){
  if(side==='near'&&['wave','reach'].includes(action)){
   const list=lookup(action,'near'),cycle=mod(p.t/(action==='wave'?2.8:3.2)),u=(1-Math.cos(cycle*TAU))/2;
   if(list.length){const index=Math.min(list.length-1,Math.floor(u*list.length)),a=list[index];actionAttachment(a,r.translated(a.zeroAnchor),Math.sin(p.t*4)*.025);return;}
  }
  if(g.running&&r.weight>.75&&(side==='near'||V==='S'||V==='N')){
   const list=lookup('run','near');if(list.length){const phase=mod(g.phase+(side==='far'?.5:0)),front=-Math.cos(TAU*phase)>0,index=front?Math.min(1,list.length-1):0,a=list[index],mir=side==='far'?-1:1;
    const anchor=J[side+'_shoulder'],e=J[side+'_elbow'],sx=(a.elbow[0]-a.pivot[0])*mir,sy=a.elbow[1]-a.pivot[1],angle=Math.atan2(e.y-anchor.y,e.x-anchor.x)-Math.atan2(sy,sx),scale=clamp(Math.hypot(e.x-anchor.x,e.y-anchor.y)/(Math.hypot(sx,sy)*185/a.sourceFigureHeight),.72,1.05);actionAttachment(a,anchor,angle,mir,scale);return;}
  }
  if(!cloth(side+'_arm',[side+'_shoulder',side+'_elbow',side+'_wrist'])){segment(side+'_upperarm',J[side+'_shoulder'],J[side+'_elbow']);segment(side+'_forearm_hand',J[side+'_elbow'],J[side+'_wrist']);}
 }
 function bookGroup(){const list=lookup('read','arms_book');if(!list.length)return;const a=list[Math.floor(mod(p.t/5)*list.length)],q=r.translated(a.zeroAnchor);actionAttachment(a,{x:q.x,y:q.y+Math.sin(p.t*2)*.3});}
 function head(){raw('head');}
 if(r.zero&&pass==='all'){const im=A['rig_hero7_'+V+'_zero'];if(im)c.drawImage(im,-M.root[0]*k,-M.root[1]*k,M.zeroImageSize[0]*k,M.zeroImageSize[1]*k);c.restore();return p;}
 if(includeLower){c.save();if(pass==='lower'){c.beginPath();c.rect(-110,-54,220,100);c.clip();}raw('underpaint');c.restore();leg('far');leg('near');raw(M.parts.pelvis_cap?'pelvis_cap':'pelvis');}
 if(includeUpper){
  if(pass!=='all')raw('underpaint');
  const reading=action==='read',behind=reading&&['N','NE'].includes(V);
  if(pass!=='body'){if(behind)bookGroup();else if(!reading)arm('far');}
  raw('torso_clean' in M.parts?'torso_clean':'torso');
  if(pass!=='body'){if(reading&&!behind)bookGroup();else if(!reading)arm('near');}
  if(pass!=='body')head();
 }
 if(pass==='head')head();if(pass==='arms'){arm('far');arm('near');}
 c.restore();return p;
}
