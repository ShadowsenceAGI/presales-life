/* Task animation in source-art space. Angles are authored once per painted
   camera view; the renderer reflects the entire character for the other three. */
const hero15ActionPeriods = {idle:4.8, wave:2.8, reach:3.2, read:4.8, carry:4.8};

function hero15Beat(u, keys) {
 let i=1;
 while(i<keys.length-1 && u>keys[i][0]) i++;
 const [t0,y0]=keys[i-1], [t1,y1]=keys[i];
 return mix(y0,y1,sm((u-t0)/(t1-t0)));
}

const hero15Lift=[[0,0],[.09,-.07],[.29,1],[.72,1],[.89,.19],[1,0]];
const hero15Hello=[[0,0],[.22,0],[.33,-.68],[.415,1],[.505,-.88],[.595,.8],[.68,-.42],[.77,.12],[.85,0],[1,0]];
const hero15Present=[[0,0],[.14,-.07],[.39,1],[.70,1],[.89,.19],[1,0]];
const hero15ReadLine=[[0,0],[.09,-.35],[.55,.78],[.66,-.60],[.90,.22],[1,0]];
const hero15Grip=[[0,0],[.52,0],[.62,.95],[.73,-.2],[.84,0],[1,0]];
const hero15Dir = {
 S:{waveSide:-1,push:0,reachUnit:.89,fold:-.82,twist:.86},
 SE:{waveSide:-1,push:.72,reachUnit:.87,fold:1.02,twist:-1.15},
 E:{waveSide:1,push:1,reachUnit:.87,fold:1.10,twist:-1.38},
 NE:{waveSide:1,push:.74,reachUnit:.90,fold:1.04,twist:-1.13},
 N:{waveSide:1,push:0,reachUnit:.95,fold:.26,twist:.18}
};
// Coordinates are in each cropped first reading cel. The wrists, elbows,
// dossier cover and occluded palms all follow its single rigid transform.
const hero15BookMarks = {
 S:{arms:[[[13,54],[27,48]],[[154,54],[141,48]]],cover:[[18,9],[148,17],[145,72],[21,65]],hands:[1,2]},
 SE:{arms:[[[25,63],[48,54]],[[166,63],[167,58]]],cover:[[55,25],[172,6],[167,66],[54,85]],hands:[1,2]},
 E:{arms:[[[29,69],[69,66]],[[107,74],[114,70]]],cover:[[74,47],[130,5],[141,16],[91,83]],hands:[1]},
 NE:{arms:[[[33,67],[50,58]],null],cover:[[29,27],[79,4],[89,15],[57,72]],hands:[1]},
 N:{arms:[[[154,65],[146,43]],[[23,69],[34,44]]],cover:[[23,21],[147,15],[151,66],[26,73]],hands:[2,3]}
};

function hero15Rotate(q,angle) {
 const c=Math.cos(angle),s=Math.sin(angle);
 return {x:q.x*c-q.y*s,y:q.x*s+q.y*c};
}
function hero15Move(q,pivot,angle,shift) {
 const v=hero15Rotate({x:q.x-pivot.x,y:q.y-pivot.y},angle);
 return {x:pivot.x+v.x+shift.x,y:pivot.y+v.y+shift.y};
}
function hero15Bind(p,side,chain) {
 const math=side==='near'?'far':'near',F=p.gait3d.flip,j=p.hero7.joints;
 for(const [i,key] of ['shoulder','elbow','wrist'].entries()) {
  j[side+'_'+key]=chain[i];
  const names=i===0?['shoulder_','arm_']:i===1?['forearm_']:['hand_'];
  for(const prefix of names) if(p.bones[prefix+math]) Object.assign(p.bones[prefix+math],{x:chain[i].x*F,y:chain[i].y});
 }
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

function hero15ReachPoint(r, x,y) {
 const a=r.meta,sp=a.pivot,ep=a.elbow,wp=a.end;
 const ux=ep[0]-sp[0],uy=ep[1]-sp[1],vx=wp[0]-ep[0],vy=wp[1]-ep[1];
 const l1=Math.hypot(ux,uy),l2=Math.hypot(vx,vy);
 const dx=ux/l1+vx/l2,dy=uy/l1+vy/l2;
 // Use a bisector around the painted elbow. The whole cuff and hand undergo a
 // single rigid forearm rotation, while only sleeve fabric takes the bend.
 const blend=sm(.5+((x-ep[0])*dx+(y-ep[1])*dy)/(Math.hypot(dx,dy)*Math.min(l1,l2)*.55));
 const q=hero14Turn({x,y},ep,r.lower*blend),v=hero14Turn(q,sp,r.upper);
 return {x:r.shoulder.x+(v.x-sp[0])*r.unit,y:r.shoulder.y+(v.y-sp[1])*r.unit};
}
function hero15BookPoint(b,pt) {
 const q=hero15Rotate({x:(pt[0]-b.meta.pivotLocal[0])*b.unit*(b.perspectiveX??1),y:(pt[1]-b.meta.pivotLocal[1])*b.unit*(b.perspectiveY??1)},b.angle);
 return {x:b.anchor.x+q.x,y:b.anchor.y+q.y};
}
function hero15Prepare(p) {
 prepareHero7Legacy(p);
 const r=p.hero7,V=p.gait3d.view,dir=hero15Dir[V],F=p.gait3d.flip,M=r.M,mode=p.mode;
 const envelope=Number.isFinite(p.options.envelope)?clamp(p.options.envelope):1;
 const u=mod(p.t/hero15ActionPeriods[mode]),phase=TAU*u,breath=(1-Math.cos(phase))*.5;
 const acting=r.acting15={mode,phase,u,breath:-1.5*breath,lean:.98*Math.sin(phase)-.20*Math.sin(phase*2)};
 if(mode==='idle'||((mode==='read'||mode==='carry')&&envelope<=.0001)){
  acting.mode='idle';
  acting.bands=hero15IdleBands(p);
  for(const b of Object.values(p.bones)){
   const q=hero15IdlePoint(p,{x:b.x*F,y:b.y});b.x=q.x*F;b.y=q.y;
  }
  for(const key of Object.keys(r.joints))r.joints[key]=hero15IdlePoint(p,r.joints[key]);
  return p;
 }
 const lift=hero15Beat(u,hero15Lift),wave=hero15Beat(u,hero15Hello),extension=hero15Beat(u,hero15Present);
 const scan=hero15Beat(u,hero15ReadLine),grip=hero15Beat(u,hero15Grip);
 const yaw=dir.push,handSide=dir.waveSide;
 const pivot=r.xy(M.parts.pelvis.pivot);
 const shift=mode==='reach'?{x:yaw*(extension*1.55-.20),y:-.5*extension}
  :mode==='wave'?{x:-handSide*.78*lift,y:-.67*lift}
  :{x:acting.lean*.32,y:acting.breath*.48};
 const heldItem=mode==='read'||mode==='carry';
 if(heldItem){shift.x*=envelope;shift.y*=envelope;}
 r.weight=0;r.zero=false;r.bodyShift=shift;r.bodyPivot=pivot;
 r.bodyAngle=mode==='reach'?yaw*.041*extension:mode==='wave'?-.015*handSide*lift:mode==='read'?.020*yaw:.008*yaw;
 if(heldItem)r.bodyAngle*=envelope;
 r.translated=source=>hero15Move(r.xy(source),pivot,r.bodyAngle,shift);
 acting.neck=r.translated(M.neck);
 acting.headAngle=mode==='read'?.048*yaw+.025*scan:mode==='carry'?-.010*yaw+.009*grip:mode==='wave'?-.027*handSide*lift+.010*wave:.024*yaw*extension;
 acting.headShift=mode==='read'?{x:.48*scan,y:1.25+.72*scan}:mode==='reach'?{x:.66*yaw*extension,y:.56*extension}:mode==='wave'?{x:-.22*handSide*lift,y:-.42*lift}:{x:0,y:-.3*grip};
 for(const [key,src] of [['spine',M.neck],['neck',M.neck],['pelvis',M.parts.pelvis.pivot],['bag',M.parts.torso.pivot]]){
  const q=r.translated(src);Object.assign(p.bones[key],{x:q.x*F,y:q.y});
 }
 p.bones.head.x=(acting.neck.x+acting.headShift.x)*F;p.bones.head.y=acting.neck.y+acting.headShift.y;
 for(const side of ['near','far'])hero15Bind(p,side,['shoulder','elbow','wrist'].map(name=>r.translated(M.joints[side+'_'+name])));
 const shoulder=r.translated(window.HERO14_ASSETS.shoulders[V].near),parts=window.HERO7_ACTIONS.parts;
 if(mode==='wave'){
  const a=window.HERO14_ASSETS.wave[V],down=1-lift;
  const w=r.wave14={key:a.key,crop:a.crop,meta:a,shoulder,angles:{
   shoulder:handSide*(down*1.36+.045*wave)+(V==='E'?.10:0),
   elbow:handSide*(down*.99+.14*wave)+(V==='E'?.10:0),
   wrist:handSide*(-down*.25+.32*wave)
  }};
  for(const name of ['elbow','wrist','handTip'])w[name]=hero14WavePoint(p,a[name]);
  hero15Bind(p,'near',[shoulder,w.elbow,w.wrist]);
 }else if(mode==='reach'){
  const list=parts.filter(a=>a.view===V&&a.action==='reach'&&a.attachmentType==='near'&&a.file);
  const a=list[list.length-1],gather=1-extension;
  const reach=r.reach14={id:a.id,key:'rig_hero7_action_'+a.id,meta:a,shoulder,unit:185/a.sourceFigureHeight*dir.reachUnit*(V==='S'?.75+.25*extension:1),upper:dir.fold*gather+.014*extension,lower:dir.twist*gather};
  reach.elbow=hero15ReachPoint(reach,...a.elbow);reach.wrist=hero15ReachPoint(reach,...a.end);
  hero15Bind(p,'near',[shoulder,reach.elbow,reach.wrist]);
 }else{
  const a=parts.find(part=>part.view===V&&part.action==='read'&&part.attachmentType==='arms_book'&&part.stage===0&&part.file);
  const marks=hero15BookMarks[V],anchor=r.translated(a.zeroAnchor),held=mode==='carry';
  const b=acting.book={meta:a,marks,envelope,unit:185/a.sourceFigureHeight*(held?.94:1),
   anchor:{x:anchor.x+(held?-2.4*yaw:0),y:anchor.y+(held?3.4-3.25*grip:-1.35*scan)},
   angle:r.bodyAngle+(held?-.075*yaw+.072*grip:.041*scan)};
  // Start edge-on at the picking hand. Both grips then meet the visible
  // corners as the object turns up into reading or carrying position.
  const take=sm((envelope-.12)/.78),nearGrip=marks.arms[0][1],rest=r.translated(M.joints.near_wrist);
  const target=hero15BookPoint(b,nearGrip);
  const gripAt={x:mix(rest.x,target.x,take),y:mix(rest.y,target.y,take)-1.9*Math.sin(Math.PI*take)};
  b.perspectiveX=.025+.975*take;b.perspectiveY=.06+.94*sm((envelope-.11)/.63);
  b.angle+=(1-take)*(.28*yaw+.09);
  const projectedGrip=hero15BookPoint(b,nearGrip);
  b.anchor.x+=gripAt.x-projectedGrip.x;b.anchor.y+=gripAt.y-projectedGrip.y;
  acting.headShift.x*=envelope;
  acting.headShift.y=acting.headShift.y*envelope+Math.sin(Math.PI*envelope)*1.4;
  acting.headAngle=acting.headAngle*envelope+yaw*Math.sin(Math.PI*envelope)*.038;
  p.bones.head.x=(acting.neck.x+acting.headShift.x)*F;p.bones.head.y=acting.neck.y+acting.headShift.y;
  const gather=sm((envelope-.23)/.48);
  for(const [i,side] of ['near','far'].entries()){
   const arm=marks.arms[i];if(!arm)continue;
   const [elbow,wrist]=arm.map((pt,j)=>{
    const source=r.translated(M.joints[side+'_'+(j?'wrist':'elbow')]),target=hero15BookPoint(b,pt);
    return {x:mix(source.x,target.x,gather),y:mix(source.y,target.y,gather)};
   });
   hero15Bind(p,side,[r.translated(window.HERO14_ASSETS.shoulders[V][side]),elbow,wrist]);
  }
 }
 return p;
}
function hero15DrawGesture(c,A,p) {
 const r=p.hero7,w=r.wave14;
 if(w){
  const a=w.meta,im=A[w.key],crop=a.crop;
  const landmarks=[a.pivot,a.elbow,a.wrist,a.handTip].map(q=>[q[0]-crop[0],q[1]-crop[1]]);
  hero14PaintMesh(c,im,crop,(x,y)=>hero14WavePoint(p,[x+crop[0],y+crop[1]]),a.unit,p,landmarks,[5,9]);
 }else{
  const reach=r.reach14,a=reach.meta,im=A[reach.key],crop=a.crop;
  const landmarks=[a.pivot,a.elbow,a.end].map(q=>[q[0]-crop[0],q[1]-crop[1]]);
  hero14PaintMesh(c,im,[0,0,im.width,im.height],(x,y)=>hero15ReachPoint(reach,x+crop[0],y+crop[1]),reach.unit,p,landmarks,[5,7]);
 }
}
function hero15BookPath(c,pts){c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();}
const hero15TurnPages={
 S:[[82,18],[146,6],[20,7]], SE:[[111,28],[177,7],[60,17]],
 E:[[122,19],[146,4],[90,11]], NE:[[61,15],[87,8],[33,19]]
};
function hero15Page(c,view,u) {
 const marks=hero15TurnPages[view];if(!marks||u<=.53||u>=.75)return;
 const f=sm((u-.53)/.22),rise=Math.sin(Math.PI*f),[spine,right,left]=marks;
 const end=[mix(right[0],left[0],f),mix(right[1],left[1],f)-9*rise];
 const mid=(spine[0]+end[0])/2,midY=(spine[1]+end[1])/2;
 c.beginPath();c.moveTo(...spine);
 c.quadraticCurveTo(mid,midY-5*rise,...end);
 c.quadraticCurveTo(mid+3*rise,midY+4*rise,...spine);
 c.closePath();c.fillStyle='#f1e5cb';c.fill();
 c.lineWidth=1;c.strokeStyle='#aa947c';c.stroke();
}
function hero15File(c,b) {
 const corners=b.marks.cover,[lt,rt,rb,lb]=corners;
 const at=(u,v)=>[mix(mix(lt[0],rt[0],u),mix(lb[0],rb[0],u),v),mix(mix(lt[1],rt[1],u),mix(lb[1],rb[1],u),v)];
 function face(points,fill,stroke,width=1){hero15BookPath(c,points);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.lineJoin='round';c.stroke();}}
 // A closed, expanding kraft file. Its gusset, flap crease, side tab and
 // stamped identifier read as the same object at every camera angle.
 face(corners.map(([x,y])=>[x+1.5,y+3]),'#a46d39','#563d31',2.6);
 face(corners,'#dfaf70','#634834',2.2);
 face([at(.03,.05),at(.97,.05),at(.96,.33),at(.16,.47),at(.04,.40)],'#edc68a','#ab7950',1.5);
 face([at(.68,.06),at(.93,.06),at(.93,.24),at(.68,.24)],'#b5523c');
 face([at(.21,.57),at(.52,.57),at(.52,.73),at(.21,.73)],'#f4e5bf','#bc9765');
 face([at(.24,.62),at(.45,.62),at(.45,.65),at(.24,.65)],'#636c63');
}
function hero15CropPath(c,meta,indices) {
 c.beginPath();
 for(const index of indices){
  const poly=meta.maskPolygons[index];
  poly.forEach(([x,y],i)=>i?c.lineTo(x-meta.crop[0],y-meta.crop[1]):c.moveTo(x-meta.crop[0],y-meta.crop[1]));c.closePath();
 }
}
function hero15DrawBook(c,A,p,readingSleeve) {
 const r=p.hero7,V=p.gait3d.view,b=r.acting15.book,a=b.meta,im=A['rig_hero7_action_'+a.id];
 if(!im)return;
 const take=b.envelope,hands=V==='N'?[3,2]:b.marks.hands,front=p.mode==='read';
 if((V==='SE'||V==='NE')&&take>=.61)for(const [i,arm] of b.marks.arms.entries())if(arm)readingSleeve(i?'far':'near',r.joints[(i?'far':'near')+'_elbow']);
 c.save();c.translate(b.anchor.x,b.anchor.y);c.rotate(b.angle);c.scale(b.unit*b.perspectiveX,b.unit*b.perspectiveY);c.translate(-a.pivotLocal[0],-a.pivotLocal[1]);
 if(take>.10){
  if(front){
   if(take<.9999){
    c.save();hero15CropPath(c,a,V==='N'?[0,1]:[0]);c.clip();
    c.fillStyle='#79432f';c.fillRect(0,0,im.width,im.height);
    hero15CropPath(c,a,hands);c.rect(-1,-1,im.width+2,im.height+2);c.clip('evenodd');c.drawImage(im,0,0);c.restore();
   }else c.drawImage(im,0,0);
   hero15Page(c,V,r.acting15.u);
  }else hero15File(c,b);
 }
 c.restore();
 if(front&&take>=.9999)return;
 // Hold the paper at consistently sized painted palms. The hands do not
 // squash with the narrowing book cover when it is brought up from the hip.
 for(const [i,side] of ['near','far'].entries()){
  const arm=b.marks.arms[i],wrist=r.joints[side+'_wrist'];
  if(take>=.61 && arm && hands[i]!==undefined){
   c.save();c.translate(wrist.x,wrist.y);c.rotate(b.angle);c.scale(b.unit,b.unit);c.translate(-arm[1][0],-arm[1][1]);
   hero15CropPath(c,a,[hands[i]]);c.clip();c.drawImage(im,0,0);c.restore();
  }else if(take<.61){
   const part=r.M.parts[side+'_arm'],src=A['rig_hero7_'+V+'_'+side+'_arm'];if(!part?.visible||!src)continue;
   const sh=r.joints[side+'_shoulder'],base=r.M.joints[side+'_shoulder'],hand=r.M.joints[side+'_wrist'];
   const dx=hand[0]-base[0],dy=hand[1]-base[1],nx=wrist.x-sh.x,ny=wrist.y-sh.y;
   c.save();c.translate(sh.x,sh.y);c.rotate(Math.atan2(ny,nx));c.scale(Math.hypot(nx,ny)/(r.k*Math.hypot(dx,dy)),1);c.rotate(-Math.atan2(dy,dx));
   const box=part.spriteBox;c.drawImage(src,(box[0]-base[0])*r.k,(box[1]-base[1])*r.k,box[2]*r.k,box[3]*r.k);c.restore();
  }
 }
}
function hero15DrawHead(c,p,paint) {
 const a=p.hero7.acting15,n=a.neck;
 c.save();c.translate(n.x+a.headShift.x,n.y+a.headShift.y);c.rotate(a.headAngle);c.translate(-n.x,-n.y);paint();c.restore();
}
