/* Task animation in source-art space. Angles are authored once per painted
   camera view; the renderer reflects the entire character for the other three. */
const hero15ActionPeriods = {idle:4.8, wave:2.8, reach:3.2, read:4.8, carry:4.8};

function hero15Beat(u, keys) {
 let i=1;
 while(i<keys.length-1 && u>keys[i][0]) i++;
 const [t0,y0]=keys[i-1], [t1,y1]=keys[i];
 return mix(y0,y1,sm((u-t0)/(t1-t0)));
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


// The acting atlas contains one intact drawing for each camera and task.
// Its two textures meet on the same native grid before display scaling.
const hero16Boards = new WeakMap();
const hero16Motion = {
 wave:[[0,.24],[.12,.14],[.28,.40],[.42,.05],[.54,.44],[.66,.08],[.78,.36],[.88,.20],[1,.24]],
 reach:[[0,.94],[.11,1],[.34,.13],[.45,.03],[.64,.06],[.76,.14],[.91,.83],[1,.94]],
 read:[[0,.32],[.18,.22],[.48,.04],[.63,.37],[.78,.18],[1,.32]],
 carry:[[0,.48],[.26,.54],[.51,.47],[.62,.11],[.74,.17],[.86,.43],[1,.48]]
};

function hero15Prepare(p) {
 prepareHero7Legacy(p);
 const r=p.hero7,view=p.gait3d.view,flip=p.gait3d.flip,mode=p.mode;
 const u=mod(p.t/hero15ActionPeriods[mode]),phase=TAU*u,breath=(1-Math.cos(phase))*.5;
 const acting=r.acting15={mode,u,breath:-1.5*breath,lean:.98*Math.sin(phase)-.20*Math.sin(phase*2)};
 if(mode==='idle'){
  acting.bands=hero15IdleBands(p);
  for(const b of Object.values(p.bones)){
   const q=hero15IdlePoint(p,{x:b.x*flip,y:b.y});b.x=q.x*flip;b.y=q.y;
  }
  for(const key of Object.keys(r.joints)) r.joints[key]=hero15IdlePoint(p,r.joints[key]);
  return p;
 }
 const key=view+'_'+mode,m=HERO16_TASK_PLATES[key];
 if(!m)return p;
 const amount=hero15Beat(u,hero16Motion[mode]);
 const holding=mode==='read'||mode==='carry';
 const stageEnvelope=holding?1:hero15Beat(u,[[0,0],[.03,0],[.255,1],[.745,1],[.96,0],[1,0]]);
 const envelope=Number.isFinite(p.options.envelope)?clamp(p.options.envelope):stageEnvelope;
 const opening=m.entry&&envelope<.79;
 let entryIndex=opening?Math.round((m.entry.frames-1)*envelope/.79):-1;
 // Skip the mid-entry chest-fist fold on wave plates so the arm lifts cleanly without snapping.
 if(opening&&mode==='wave'&&m.entry.frames>=18){
  const cleanFrames=[0,1,2,13,14,15,16,17,18];
  entryIndex=cleanFrames[Math.min(cleanFrames.length-1,Math.max(0,Math.round((cleanFrames.length-1)*envelope/.79)))];
 }
 const f=m.entry?mix(mode==='wave'?0.24:m.entry.home,amount,sm((envelope-.79)/.21)):amount;
 // The opening and release share one sequence, ending on the very frame
 // used to register the live gesture. Only the upper body transfers weight.
 const gestureWeight=opening?0:sm((envelope-.79)/.21);
 const lean=(mode==='reach'?.012*(1-f):mode==='wave'?-.004*Math.sin(phase):.003*Math.sin(phase))*(view==='S'||view==='N'?.34:1)*gestureWeight;
 const squash=1-(holding?.0019:.0026)*breath*gestureWeight;
 const task=r.task16={key,m,f,lean,squash,envelope,entryIndex};
 const track=opening?m.entry.track[entryIndex]:null;
 for(const [i,name] of (opening?m.entry.names:Object.keys(m.a)).entries()){
  const x=track?track[i*2]:mix(m.a[name][0],m.b[name][0],f);
  const y=track?track[i*2+1]:mix(m.a[name][1],m.b[name][1],f);
  const pt={x:x-lean*y,y:y*squash};
  if(name in r.joints)r.joints[name]=pt;
  const [side,part]=name.split('_');
  if(part) {
   const suffix=side==='near'?'far':'near';
   const names={hip:['thigh'],knee:['shin'],ankle:['foot'],shoulder:['arm','shoulder'],elbow:['forearm'],wrist:['hand']};
   for(const bone of names[part]||[])if(p.bones[bone+'_'+suffix])Object.assign(p.bones[bone+'_'+suffix],{x:pt.x*flip,y:pt.y});
  } else {
   const names=name==='neck'?['spine','neck','head']:[name];
   for(const bone of names)if(p.bones[bone])Object.assign(p.bones[bone],{x:pt.x*flip,y:pt.y});
  }
 }
 return p;
}
function hero16Surface(c,w,h) {
 if(typeof OffscreenCanvas==='function')return new OffscreenCanvas(w,h);
 if(typeof document!=='undefined'){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;return canvas;
 }
 return new c.canvas.constructor(w,h);
}
// A leaf first lifts from the right-hand stack, catches the light at the
// spine and settles to the left. Only its edge shows above the book cover.
function hero16TurnPage(c,m,amount,u){
 if(!m.page||u<=.49||u>=.77)return;
 const t=sm((u-.49)/.28),lift=Math.sin(Math.PI*t);
 const [hinge,right,left]=m.page[0].map((v,i)=>({
  x:mix(v[0],m.page[1][i][0],amount),y:mix(v[1],m.page[1][i][1],amount)
 }));
 const edge={x:mix(right.x,left.x,t),y:mix(right.y,left.y,t)-5.4*lift};
 const mx=(hinge.x+edge.x)*.5,my=(hinge.y+edge.y)*.5;
 c.beginPath();c.moveTo(hinge.x,hinge.y);
 c.quadraticCurveTo(mx+lift,my-3.8*lift,edge.x,edge.y);
 c.quadraticCurveTo(mx+3*lift,my+2.9*lift,hinge.x,hinge.y);
 c.closePath();c.fillStyle=t<.50?'#f7eedb':'#eadabf';c.fill();
 c.strokeStyle='#a89178';c.lineWidth=.42;c.stroke();
}
function hero16DrawActing(c,A,p,pass) {
 const r=p.hero7,task=r.task16,{m,key,f}=task,stem='rig_hero16_task_'+key;
 const base=A[stem+'_base'],atlas=A[stem+'_frames'];if(!base||!atlas)return false;
 const entry=task.entryIndex>=0?A[stem+'_entry']:null;
 let board=hero16Boards.get(base);
 if(!entry&&!board){
  const surface=hero16Surface(c,...m.size);
  board={surface,ctx:surface.getContext('2d'),last:-1};hero16Boards.set(base,board);
 }
 const sample=f*(m.frames-1),idx=Math.min(m.frames-1,Math.max(0,Math.round(sample)));
 if(!entry&&board.last!==idx){
  const target=board.ctx,[x,y,w,h]=m.patch;
  target.clearRect(0,0,...m.size);target.drawImage(base,0,0);
  // Crisp integer cel sampling eliminates additive ghosting on fingers and sleeve ink while minimizing redraws.
  const sx=(idx%m.cols)*(w+4)+2,sy=Math.floor(idx/m.cols)*(h+4)+2;
  target.globalCompositeOperation='source-over';target.globalAlpha=1;
  target.drawImage(atlas,sx,sy,w,h,x,y,w,h);
  board.last=idx;
 }
 c.save();c.translate(p.x,p.y);c.scale(p.scale*p.gait3d.flip,p.scale);
 c.globalAlpha*=p.options.alpha??1;
 if(pass!=='all'){
  const pelvis=p.bones.pelvis.y,neck=p.bones.neck.y;
  c.beginPath();
  if(pass==='lower')c.rect(-145,pelvis,290,180);
  if(pass==='upper')c.rect(-145,-250,290,250+pelvis);
  if(pass==='body')c.rect(-145,neck,290,pelvis-neck);
  if(pass==='head')c.rect(-145,-250,290,250+neck);
  if(pass==='arms'||pass==='hands')for(const side of ['near','far']){
   const j=r.joints,a=j[side+'_shoulder'],e=j[side+'_elbow'],w=j[side+'_wrist'];
   if(pass==='arms')for(const [one,two] of [[a,e],[e,w]]){
    const rad=8,x=two.x-one.x,y=two.y-one.y,l=Math.hypot(x,y)||1,nx=-y*rad/l,ny=x*rad/l;
    c.moveTo(one.x+nx,one.y+ny);c.lineTo(two.x+nx,two.y+ny);c.lineTo(two.x-nx,two.y-ny);c.lineTo(one.x-nx,one.y-ny);c.closePath();
   }
   c.moveTo(w.x+9,w.y);c.arc(w.x,w.y,9,0,TAU);
  }
  c.clip();
 }
 c.transform(1,0,-task.lean,task.squash,0,0);
 if(entry&&task.entryIndex===0&&A['rig_hero7_'+p.gait3d.view+'_zero']){
  const zero=A['rig_hero7_'+p.gait3d.view+'_zero'];
  c.drawImage(zero,-r.M.root[0]*r.k,-r.M.root[1]*r.k,r.M.zeroImageSize[0]*r.k,r.M.zeroImageSize[1]*r.k);
 }else if(entry){
  const data=m.entry,[w,h]=data.size,i=task.entryIndex;
  const sx=(i%data.cols)*(w+4)+2,sy=Math.floor(i/data.cols)*(h+4)+2;
  c.drawImage(entry,sx,sy,w,h,data.origin[0],data.origin[1],w*data.scale,h*data.scale);
 }else c.drawImage(board.surface,m.origin[0],m.origin[1],m.size[0]*m.scale,m.size[1]*m.scale);
 if(!entry&&p.mode==='read'&&['all','upper','body'].includes(pass))hero16TurnPage(c,m,f,r.acting15.u);
 c.restore();return true;
}
