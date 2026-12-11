/* Source-space rig. Original zero pixels and landmarks are the authority.
   This file is embedded in rig.js by build-hero-v8.mjs, not a separate loader. */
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
function prepareHero7(p){
 const g=p.gait3d,M=window.HERO7_PARTS?.directions[g.view];if(!M)return p;
 // Non-locomotion interactions retain their own view-specific authored poses.
 if(['wave','reach','read','carry'].includes(p.mode)&&!p.options.walk)return prepareHero7Legacy(p);
 const k=185/M.zeroImageSize[1],F=g.flip,source=M.joints,theta=['S','SE','E','NE','N'].indexOf(g.view)*PI/4,sn=Math.sin(theta),cs=Math.cos(theta);
 const xy=a=>({x:(a[0]-M.root[0])*k,y:(a[1]-M.root[1])*k});
 const project=q=>({x:q.l*cs+q.f*sn,y:(-q.l*sn+q.f*cs)*G-q.z});
 // Lift a source-space vector into a fixed view plane. This is a per-view
 // rest rig, not independent displacement added to three unrelated joints.
 const unproject=q=>{const l=Math.abs(cs)>.1?q.x/cs:0,f=Math.abs(cs)>.1?0:q.x/sn;return v3(l,f,(-l*sn+f*cs)*G-q.y);};
 const moving=!!p.options.walk,route=p.options.route;
 const weight=route?(moving?sm(route.startAge/.22):1-sm((route.stopAge||0)/.24)):(moving?sm(p.t/.24):0);
 const restHip=g.profile.ankle+g.profile.upperLeg+g.profile.lowerLeg,chains=[],joints={},legs=[],runArms={};
 const latMotion=g.points.pelvis.l*.6;
 let bodyZ=g.points.pelvis.z-restHip;
 for(const [i,side]of ['near','far'].entries()){
  const hip0=xy(source[side+'_hip']),knee0=xy(source[side+'_knee']),ankle0=xy(source[side+'_ankle']);
  const rk=unproject({x:knee0.x-hip0.x,y:knee0.y-hip0.y}),ra=unproject({x:ankle0.x-hip0.x,y:ankle0.y-hip0.y});
  const upper=Math.hypot(rk.l,rk.f,rk.z),lower=Math.hypot(ra.l-rk.l,ra.f-rk.f,ra.z-rk.z);
  const foot=g.legs[i],lat=(i?-1:1)*-g.profile.hip,angleFlip=F;
  const delta=project(v3((foot.ankle.l-lat)*angleFlip,foot.ankle.f,foot.ankle.z-g.profile.ankle));
  // Route heading may lie between the eight artwork views. Keep its actual
  // projected contact, while the limb bends in this view's fixed forward plane.
  const live=g.project(v3(foot.ankle.l-lat,foot.ankle.f,foot.ankle.z-g.profile.ankle));
  const shift2={x:live.x*F,y:live.y};
  const df=foot.ankle.f,dl=Math.abs(cs)>.1?(shift2.x-df*sn)/cs:0;
  const dz=(-dl*sn+df*cs)*G-shift2.y;
  const target=add(ra,v3(dl,df,dz)),flat=Math.hypot(target.l-latMotion,target.f);
  const reach=upper+lower-.08;
  bodyZ=Math.min(bodyZ,target.z+Math.sqrt(Math.max(.1,reach*reach-flat*flat)));
  chains.push({side,i,hip0,knee0,ankle0,rk,ra,upper,lower,target,foot,shift2});
 }
 bodyZ*=weight;
 const bodyShift=project(v3(latMotion*weight,0,bodyZ));
 const bodyPivot={x:0,y:(xy(source.near_hip).y+xy(source.far_hip).y)/2};
 const bodyAngle=(g.running?.045:.012)*sn*weight+Math.sin(g.phase*TAU-.18)*.006*cs*weight;
 const translated=a=>{const q=xy(a),x=q.x-bodyPivot.x,y=q.y-bodyPivot.y;return{x:bodyPivot.x+x*Math.cos(bodyAngle)-y*Math.sin(bodyAngle)+bodyShift.x,y:bodyPivot.y+x*Math.sin(bodyAngle)+y*Math.cos(bodyAngle)+bodyShift.y};};
 for(const chain of chains){
  const {side,i,hip0,knee0,ankle0,rk,ra,upper,lower,target,foot,shift2}=chain;
  const h3=v3(latMotion*weight,0,bodyZ),a3=add(ra,mul(sub(target,ra),weight));
  const solved=solve(h3,a3,upper,lower),axis=norm(sub(solved.ankle,h3));
  // Blend the bend plane, not the solved knee. This preserves both authored
  // bone lengths throughout start/stop while meeting the original rest pose.
  const restVector=sub(rk,h3),restPole=norm(sub(restVector,mul(axis,restVector.l*axis.l+restVector.f*axis.f+restVector.z*axis.z)));
  const poleDot=clamp(restPole.l*solved.pole.l+restPole.f*solved.pole.f+restPole.z*solved.pole.z,-1,1),poleAngle=Math.acos(poleDot);
  let tangent=sub(solved.pole,mul(restPole,poleDot));
  if(Math.hypot(tangent.l,tangent.f,tangent.z)<1e-5)tangent=v3(axis.f*restPole.z-axis.z*restPole.f,axis.z*restPole.l-axis.l*restPole.z,axis.l*restPole.f-axis.f*restPole.l);
  tangent=norm(tangent);
  const pole=poleAngle<.0001?solved.pole:norm(add(mul(restPole,Math.cos(weight*poleAngle)),mul(tangent,Math.sin(weight*poleAngle))));
  const along=(upper*upper-lower*lower+solved.dist*solved.dist)/(2*solved.dist);
  solved.knee=add(h3,add(mul(axis,along),mul(pole,Math.sqrt(Math.max(0,upper*upper-along*along)))));solved.pole=pole;
  const hp=project(h3),kp=project(solved.knee),ap=project(solved.ankle);
  joints[side+'_hip']={x:hip0.x+hp.x,y:hip0.y+hp.y};
  joints[side+'_knee']={x:hip0.x+kp.x,y:hip0.y+kp.y};
  joints[side+'_ankle']={x:hip0.x+ap.x,y:hip0.y+ap.y};
  const ground=xy(source[side+'_ground']);let shoeVector={x:ground.x-ankle0.x,y:ground.y-ankle0.y};
  if(g.view==='E'&&side==='far'&&weight>0){const fit=(source.far_ground[1]-source.far_ankle[1])/(source.near_ground[1]-source.near_ankle[1]);shoeVector={x:(source.near_ground[0]-source.near_ankle[0])*k*fit,y:(source.near_ground[1]-source.near_ankle[1])*k*fit};}
  const rotation=foot.roll*weight*.65;
  legs.push({side,phase:foot.u,planted:foot.planted,rotation,upper,lower,solved,origin:h3,goal:a3,
   sole:{x:joints[side+'_ankle'].x+shoeVector.x*Math.cos(rotation)-shoeVector.y*Math.sin(rotation),y:joints[side+'_ankle'].y+shoeVector.x*Math.sin(rotation)+shoeVector.y*Math.cos(rotation)}});
  const shoulder=translated(source[side+'_shoulder']),shoulder0=xy(source[side+'_shoulder']),e0=xy(source[side+'_elbow']),w0=xy(source[side+'_wrist']);
  const upper0=unproject({x:e0.x-shoulder0.x,y:e0.y-shoulder0.y}),lower0=unproject({x:w0.x-e0.x,y:w0.y-e0.y});
  const a=g.arms[i],swing=a.swing*weight,flex=(g.running?(.92+.15*Math.sin(TAU*(a.phase-.10))):(.12+.05*Math.sin(TAU*(a.phase-.10))))*weight;
  const rotate=v=>ang=>v3(v.l,v.f*Math.cos(ang)-v.z*Math.sin(ang),v.f*Math.sin(ang)+v.z*Math.cos(ang));
  const u=project(rotate(upper0)(swing)),v=project(rotate(lower0)(swing+flex));
  const elbow={x:shoulder.x+u.x,y:shoulder.y+u.y},wrist={x:elbow.x+v.x,y:elbow.y+v.y};
  Object.assign(joints,{[side+'_shoulder']:shoulder,[side+'_elbow']:elbow,[side+'_wrist']:wrist});
  const attachment=window.HERO8_ARMS?.views[g.view];
  if(g.running&&attachment){
   const mir=side==='far'&&g.view!=='E'?-1:1,unit=attachment.unit*(side==='far'&&!['S','N'].includes(g.view)?.84:1);
   const u0={x:(attachment.elbow[0]-attachment.pivot[0])*unit*mir,y:(attachment.elbow[1]-attachment.pivot[1])*unit},v0={x:(attachment.end[0]-attachment.elbow[0])*unit*mir,y:(attachment.end[1]-attachment.elbow[1])*unit};
   const turn=(v,q)=>({x:v.x*Math.cos(q)-v.y*Math.sin(q),y:v.x*Math.sin(q)+v.y*Math.cos(q)});
   const angle=-a.swing*sn*weight,upper=turn(u0,angle),lower=turn(v0,angle+.055*Math.sin(TAU*(a.phase-.12))*weight);
   const ee={x:shoulder.x+upper.x,y:shoulder.y+upper.y+cs*Math.sin(a.swing)*3.5*weight};
   const ww={x:ee.x+lower.x,y:ee.y+lower.y+cs*Math.sin(a.swing+.2)*4.5*weight};
   joints[side+'_elbow']={x:mix(elbow.x,ee.x,weight),y:mix(elbow.y,ee.y,weight)};
   joints[side+'_wrist']={x:mix(wrist.x,ww.x,weight),y:mix(wrist.y,ww.y,weight)};
   runArms[side]={...attachment,mir,unit};
  }
 }
 p.hero7={M,k,xy,translated,joints,legs,runArms,bodyShift,bodyPivot,bodyAngle,weight,zero:weight<1e-7,v8:true};
 const named={pelvis:translated(M.parts.pelvis.pivot),spine:translated(M.neck),neck:translated(M.neck),head:translated(M.neck),bag:translated(M.parts.torso.pivot)};
 for(const [i,side]of ['near','far'].entries())for(const[name,key]of [['thigh','hip'],['shin','knee'],['foot','ankle'],['arm','shoulder'],['shoulder','shoulder'],['forearm','elbow'],['hand','wrist']])named[name+'_'+(i?'near':'far')]=joints[side+'_'+key];
 for(const[name,q]of Object.entries(named))if(p.bones[name])Object.assign(p.bones[name],{x:q.x*F,y:q.y});
 return p;
}
function drawHero7(c,A,p,pass){
 const r=p.hero7,g=p.gait3d,M=r.M,V=g.view,F=g.flip,k=r.k,J=r.joints;
 const includeLower=['all','lower'].includes(pass),includeUpper=['all','upper','body'].includes(pass);
 const actionParts=window.HERO7_ACTIONS?.parts||[],action=p.mode==='carry'?'read':p.mode;
 const lookup=(act,type)=>actionParts.filter(a=>a.view===V&&a.action===act&&a.attachmentType===type&&a.file);
 c.save();c.translate(p.x,p.y);c.scale(p.scale*F,p.scale);
 function raw(part,offset=r.bodyShift){const a=M.parts[part],im=A['rig_hero7_'+V+'_'+part];if(!a?.visible||!im)return;const b=a.spriteBox,hh=part==='underpaint'?Math.min(im.height,({S:606,SE:606,E:602,NE:606,N:606})[V]-400):im.height,pivot=r.bodyPivot||{x:0,y:0};c.save();c.translate(pivot.x+offset.x,pivot.y+offset.y);c.rotate(r.bodyAngle||0);c.drawImage(im,0,0,im.width,hh,(b[0]-M.root[0])*k-pivot.x,(b[1]-M.root[1])*k-pivot.y,b[2]*k,hh*k);c.restore();}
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
   if(part.includes('leg')||custom?.leg){const weight=sm((absY-rs[0][1]+20)/(40)),fixed={x:ts[0].x+(x+b[0]-rs[0][0])*unit,y:ts[0].y+(absY-rs[0][1])*unit};n={x:mix(fixed.x,n.x,weight),y:mix(fixed.y,n.y,weight)};}return n;}
  const width=custom?.region?.[2]||im.width,height=custom?.region?.[3]||im.height,rows=14,cols=custom?.bentArm?4:2;for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){const x=col*width/cols,z=(col+1)*width/cols,y=row*height/rows,w=(row+1)*height/rows,src=[{x,y},{x:z,y},{x,y:w},{x:z,y:w}],dst=src.map(q=>pos(q.x,q.y));triangle(im,[src[0],src[1],src[2]],[dst[0],dst[1],dst[2]],custom?.region);triangle(im,[src[2],src[1],src[3]],[dst[2],dst[1],dst[3]],custom?.region);}
  return true;
 }
 function shoe(side,sourceSide=side){const a=M.parts[sourceSide+'_shoe'],im=A['rig_hero7_'+V+'_'+sourceSide+'_shoe'];if(!a?.visible||!im)return;const q=J[side+'_ankle'],b=a.spriteBox,leg=r.legs.find(l=>l.side===side),fit=side!==sourceSide?(M.joints[side+'_ground'][1]-M.joints[side+'_ankle'][1])/(M.joints[sourceSide+'_ground'][1]-M.joints[sourceSide+'_ankle'][1]):1;c.save();c.translate(q.x,q.y);c.rotate(leg.rotation);c.drawImage(im,(b[0]-a.pivot[0])*k*fit,(b[1]-a.pivot[1])*k*fit,b[2]*k*fit,b[3]*k*fit);c.restore();}
 function leg(side){
  const original=side==='far'&&window.HERO8_INFILL?.[V];
  if(original){const meta={...original,spriteBox:[original.spriteBox[0],original.spriteBox[1]-1.25,...original.spriteBox.slice(2)]};cloth('',[side+'_hip',side+'_knee',side+'_ankle'],{meta,image:A['rig_hero8_'+V+'_far_infill'],rest:[side+'_hip',side+'_knee',side+'_ankle'].map(n=>M.joints[n]),unit:k,leg:true});}
  if(side==='far'&&V==='E'&&r.weight>0){
   // Both legs share the same side-facing contour. Use a second copy of the
   // approved side-view leg behind the body, with its own joints and rigid shoe;
   // the discarded generated full-leg patch had a ragged trouser edge and bent
   // its shoe with the knee mesh. Static zero still uses the untouched original.
   const a=M.parts.near_leg,im=A['rig_hero7_'+V+'_near_leg'];
   if(im){cloth('',[side+'_hip',side+'_knee',side+'_ankle'],{meta:a,image:im,rest:['near_hip','near_knee','near_ankle'].map(n=>M.joints[n]),unit:k,leg:true,farSide:true});shoe(side,'near');return;}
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
