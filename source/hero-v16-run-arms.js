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
    const raster=hero11Raster(c,im,b,p.scale*art.unit);
    c.drawImage(raster.image,...raster.crop,b[0]-px,b[1]-py,b[2],b[3]);c.restore();
  }else{
    const pos=(x,y)=>hero16SurfacePoint(arm,x,y);
    c.save();
    if(part==='distal')cuffMask((x,y)=>pos(x-b[0],y-b[1]));
    hero14PaintMesh(c,im,b,pos,art.unit,p,[],[8,14]);c.restore();
  }
}


