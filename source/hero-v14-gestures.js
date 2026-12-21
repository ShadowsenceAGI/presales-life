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
