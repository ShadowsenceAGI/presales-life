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
 const width=crop[2],height=crop[3],sample=hero11Raster(c,im,crop,unit*p.scale);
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
 const A=V.attachments,flat=A.flat,center=[(flat.heel[0]+flat.toe[0])/2,(flat.heel[1]+flat.toe[1])/2];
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
 if(['wave','reach'].includes(p.mode)&&!p.options.walk){prepareHero7Legacy(p);return prepareHero14Gesture(p);}
 if(['read','carry'].includes(p.mode)&&!p.options.walk)return prepareHero7Legacy(p);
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
  const ankle=add(foot.ankle,delta),hip={...foot.hip,z:g.points.pelvis.z};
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
   const normal={x:-Y/D,y:X/D};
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
    const a=custom.cuff,along=(absY-rs[1][1])/(rs[2][1]-rs[1][1]),w=sm((along-.90)/.10),xx=(x+b[0]-rs[2][0])*unit,yy=(absY-rs[2][1])*unit;
    const z={x:ts[2].x+a[0]*xx+a[2]*yy,y:ts[2].y+a[1]*xx+a[3]*yy};
    n={x:mix(n.x,z.x,w),y:mix(n.y,z.y,w)};
   }return n;
  }
  const width=custom?.region?.[2]||im.width,height=custom?.region?.[3]||im.height;
  const raster=hero11Raster(c,im,custom?.region||[0,0,im.width,im.height],unit*p.scale);
  c.save();
  const registration=hero12AssetOutline(A,im,custom?.region||[0,0,im.width,im.height]);
  const path=points=>{c.beginPath();points.forEach(([x,y],i)=>{const q=pos(x,y);i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y);});c.closePath();c.clip();};
  if(arm&&registration?.length)path(registration);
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
  if(r.v9)shoe(side);
  const authored=window.HERO13_ASSETS?.legs[V]?.[side];
  if(r.weight>0&&authored&&A[authored.key]){
   const l=r.legs.find(l=>l.side===side),names=[side+'_hip',side+'_knee',side+'_ankle'];
   const frame=l.shoe?.matrix||[1,0,0,1];
   cloth('',names,{meta:{visible:true,spriteBox:authored.crop},image:A[authored.key],region:authored.crop,rest:[authored.pivot,authored.knee,authored.end],unit:authored.unit,leg:true,rootAnchor:J[side+'_hip'],cuff:frame});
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
 // The far arm sits behind the whole figure, including pelvis and trousers.
 // It becomes visible only when its own swing carries it past that silhouette.
 const layeredFrontal=r.v12&&g.running&&['S','N'].includes(V)&&r.weight>0;
 const backArms=r.v11&&V==='N'&&r.weight>0&&!layeredFrontal;
 const bottomFar=r.v10&&r.weight>0&&!!window.HERO10_FAR_ARMS?.views[V];
 if(includeUpper&&pass!=='body'&&backArms){arm('far');arm('near');}
 if(includeUpper&&pass!=='body'&&action!=='read'&&bottomFar)arm('far');
 if(includeLower){c.save();if(pass==='lower'){c.beginPath();c.rect(-110,-54,220,100);c.clip();}raw('underpaint');c.restore();hero14DrawWaist(c,A,p,pass);
  const order=r.v9?[...r.legs].sort((a,b)=>a.depth-b.depth).map(l=>l.side):['far','near'];for(const side of order)leg(side);
  if(!r.v14)raw(M.parts.pelvis_cap?'pelvis_cap':'pelvis');}
 if(includeUpper){
  if(pass!=='all')raw('underpaint');else if(r.weight>0)hero14DrawTrunk(c,A,p);
  const reading=action==='read',behind=reading&&['N','NE'].includes(V);
  if(pass!=='body'){if(behind)bookGroup();else if(!reading&&!bottomFar&&!backArms&&!layeredFrontal)arm('far');}
  if(layeredFrontal&&V==='N'&&pass!=='body'){arm('far');arm('near');}
  hero14DrawSocket(c,A,p);raw('torso_clean' in M.parts?'torso_clean':'torso');
  if(pass!=='body'){if(reading&&!behind)bookGroup();else if(!reading&&!backArms&&!layeredFrontal)arm('near');}
  if(pass!=='body'&&layeredFrontal&&V==='S')for(const side of ['far','near']){
   const l=r.legs.find(l=>l.side===side),a=g.arms[l.physicalIndex],alpha=V==='S'?1:sm((a.distalDepth+3.5)/6);
   if(alpha>0){c.save();c.globalAlpha*=alpha;arm(side,V==='S'?'all':'distal');c.restore();}
  }
  if(pass!=='body'&&layeredFrontal&&V==='S'){
   const im=A.rig_hero13_S_straps;if(im){const pivot=r.bodyPivot;c.save();c.translate(pivot.x+r.bodyShift.x,pivot.y+r.bodyShift.y);c.rotate(r.bodyAngle||0);c.drawImage(im,-M.root[0]*k-pivot.x,-M.root[1]*k-pivot.y,im.width*k,im.height*k);c.restore();}
   for(const side of ['far','near'])arm(side,'distal');
  }
  if(pass!=='body'&&g.running&&['SE','E','NE'].includes(V))hero14DrawStraps(c,A,p);
  if(pass!=='body')head();
 }
 if(pass==='head')head();if(pass==='arms'){arm('far');arm('near');}
 c.restore();return p;
}

function drawHero7Legacy(c,A,p,pass){
 const r=p.hero7,g=p.gait3d,M=r.M,V=g.view,F=g.flip,k=r.k,J=r.joints;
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
