(function(){
'use strict';
const $=id=>document.getElementById(id),stage=$('cast-stage'),loading=$('cast-loading');
const people=[
 {id:'mom',name:'妈妈 · 林暖',role:'家人',phrase:'一起走走，看看街上的新鲜事。'},
 {id:'luo',name:'罗叔',role:'便利店店长',phrase:'街坊要的东西，都记在心里。'},
 {id:'linche',name:'林澈',role:'社区巡警',phrase:'走一圈，看看大家都好不好。'},
 {id:'granny',name:'叶婆婆',role:'社区园丁',phrase:'花草慢慢长，日子慢慢过。'},
 {id:'atuo',name:'阿拓',role:'街机店主',phrase:'来一局？新纪录等着你。'},
 {id:'suke',name:'苏珂',role:'咖啡师',phrase:'今天，也给自己留一点香气。'},
 {id:'xuan',name:'许安',role:'社区医生',phrase:'先照顾好自己，再忙也不迟。'},
 {id:'tang',name:'老唐',role:'维修师傅',phrase:'小毛病，咱们一件件修好。'}
];
const actions=[['idle','站立','看自然站姿与头、肩、衣摆的连接。'],['walk','走路','看左右换步、低抬脚与自然摆臂。'],['run','跑步','看屈膝回收、落地缓冲与屈肘摆臂。'],['wave','挥手','看抬臂、屈肘与手腕的招呼动作。']];
const directions=[['NW','↖','左后方'],['N','↑','背面'],['NE','↗','右后方'],['W','←','左侧'],['','方向',''],['E','→','右侧'],['SW','↙','左前方'],['S','↓','正面'],['SE','↘','右前方']];
const order=['S','SE','E','NE','N','NW','W','SW'];
const state={person:'mom',action:'idle',direction:'SE',paused:true,speed:1,height:185,skeleton:false,travel:false,time:0,ready:false,error:null};
const initial=new URLSearchParams(location.search);
if(people.some(p=>p.id===initial.get('person')))state.person=initial.get('person');
if(order.includes(initial.get('direction')))state.direction=initial.get('direction');
if(actions.some(a=>a[0]===initial.get('action')))state.action=initial.get('action');
if(state.action!=='idle')state.paused=false;
const galleries=[],strips=[],peripheralByCanvas=new WeakMap(),surfaceCache=new WeakMap();let selectedPreview={canvas:$('selected-canvas'),visible:true,main:true};
// Preview cycles are cached as complete 60 Hz phase loops, not as a static
// thumbnail.  The study canvas deliberately stays live so its route, landing
// and skeleton inspection remain exact.  A bounded LRU avoids retaining old
// characters after the player changes selection.
const previewFrames=new Map(),PREVIEW_CACHE_BYTES=96*1024*1024;let previewBytes=0,previewTick=0,previewHits=0,previewMisses=0,previewFallbacks=0;
let rig,assets={},last=0,lastPaint=0,lastStatusPaint=0,layoutEpoch=0,lastRenderMs=0,route=null,selectedPose=null,proof={},loaded=0;
// The central study and every on-screen preview share the same display frames.
// IntersectionObserver only stops canvases after they leave the viewport; a
// card or direction preview that the player can see is never deliberately
// downsampled or frozen during playback.
const peripheralObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{let changed=false;for(const entry of entries){const item=peripheralByCanvas.get(entry.target);if(item&&item.visible!==entry.isIntersecting){item.visible=entry.isIntersecting;changed=true;}}if(changed&&state.ready)render('visible');},{threshold:0}):null;
function observePeripheral(item){if(peripheralObserver){peripheralByCanvas.set(item.canvas,item);peripheralObserver.observe(item.canvas);}}
// The large study canvas is live whenever it can be seen.  When scrolled
// away, retain its pose/proof calculation but avoid an unnecessary draw while
// visible gallery or strip previews continue at display cadence.
observePeripheral(selectedPreview);
const build=document.body.dataset.build,PI=Math.PI,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const locomoting=()=>state.action==='walk'||state.action==='run';
function script(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src+'?v='+encodeURIComponent(build);s.onload=resolve;s.onerror=()=>reject(Error('未能读取 '+src));document.head.appendChild(s);});}
function setLoading(text){loading.textContent=text;}
async function setup(){
 await script('assets/cast-b/manifest.js');await script('source/cast-b-rig.js');rig=window.CastBRig;
 if(!rig||typeof rig.pose!=='function'||typeof rig.draw!=='function'||typeof rig.gaitsFor!=='function')throw Error('B 组动作程序尚未准备好');
 const manifest=window.CAST_B;if(!manifest?.characters)throw Error('没有找到 B 组角色清单');
 for(const person of people){const record=manifest.characters[person.id];if(!record)throw Error('角色清单缺少 '+person.name);for(const key of ['name','role','phrase'])if(record[key])person[key]=record[key];}
 const entries=Object.entries(manifest.images||{});if(!entries.length)throw Error('没有找到 B 组图像素材');
 let cursor=0;async function worker(){while(cursor<entries.length){const [key,record]=entries[cursor++],src=typeof record==='string'?record:record.src;if(!src)throw Error('素材路径为空：'+key);const image=new Image();
  await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('素材未能读取：'+src));image.src=src+(src.includes('?')?'&':'?')+'v='+encodeURIComponent(build);});
  if(!image.naturalWidth||!image.naturalHeight)throw Error('素材为空：'+src);assets[key]=image;loaded++;setLoading('正在准备 B 组伙伴… '+loaded+' / '+entries.length);
 }}
 await Promise.all(Array.from({length:Math.min(4,entries.length)},worker));
 for(const entry of galleries){const person=people.find(p=>p.id===entry.person);entry.name.textContent=person.name;entry.role.textContent=person.role;entry.button.setAttribute('aria-label','选择'+person.name+'，查看动作和八个方向');}
 state.ready=true;stage.dataset.ready='true';document.body.dataset.ready='true';document.body.dataset.rig=rig.version||'Cast B';loading.hidden=true;syncControls();render();requestAnimationFrame(frame);
}
function resetRoute(){route=null;}
function choosePerson(id){if(!people.some(p=>p.id===id))return;state.person=id;resetRoute();syncControls();render();}
function chooseDirection(id){if(!order.includes(id))return;state.direction=id;resetRoute();syncControls();render();}
function chooseAction(id){if(!actions.some(a=>a[0]===id))return;state.action=id;state.time=0;state.paused=id==='idle';if(!locomoting())state.travel=false;resetRoute();last=0;syncControls();render();}
for(const person of people){
 const button=document.createElement('button'),canvas=document.createElement('canvas'),name=document.createElement('span'),role=document.createElement('span'),marker=document.createElement('span'),heading=document.createElement('span');
 button.type='button';button.className='cast-person';button.dataset.person=person.id;button.setAttribute('aria-label','选择'+person.name+'，查看动作和八个方向');button.addEventListener('click',()=>choosePerson(person.id));
 canvas.width=280;canvas.height=265;canvas.setAttribute('aria-hidden','true');name.textContent=person.name;heading.className='person-name';marker.className='person-marker';marker.textContent='✓';marker.setAttribute('aria-hidden','true');heading.append(name,marker);role.className='person-role';role.textContent=person.role;button.append(canvas,heading,role);$('cast-gallery').appendChild(button);const item={button,canvas,name,role,person:person.id,visible:true};galleries.push(item);observePeripheral(item);
}
for(const [id,label] of actions){const button=document.createElement('button');button.type='button';button.dataset.action=id;button.textContent=label;button.addEventListener('click',()=>chooseAction(id));$('action-choices').appendChild(button);}
for(const [id,arrow,label] of directions){const item=document.createElement(id?'button':'span');item.textContent=arrow;if(id){item.type='button';item.dataset.direction=id;item.title=label;item.setAttribute('aria-label',label);item.addEventListener('click',()=>chooseDirection(id));}else item.className='compass-center';$('direction-choices').appendChild(item);}
for(const direction of order){const dir=directions.find(d=>d[0]===direction),button=document.createElement('button'),canvas=document.createElement('canvas'),label=document.createElement('b');button.type='button';button.className='direction-preview';button.dataset.stripDirection=direction;button.setAttribute('aria-label','查看'+dir[2]);button.addEventListener('click',()=>chooseDirection(direction));canvas.width=130;canvas.height=137;canvas.setAttribute('aria-hidden','true');label.textContent=dir[1]+' '+dir[2];button.append(canvas,label);$('direction-strip').appendChild(button);const item={canvas,direction,visible:true};strips.push(item);observePeripheral(item);}
function syncControls(){
 document.querySelectorAll('[data-person]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.person===state.person)));
 document.querySelectorAll('[data-action]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.action===state.action)));
 document.querySelectorAll('[data-direction]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.direction===state.direction)));
 document.querySelectorAll('[data-strip-direction]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.stripDirection===state.direction)));
 $('play-toggle').textContent=state.paused?'继续播放':'暂停';$('play-toggle').setAttribute('aria-pressed',String(state.paused));
 $('size-caption').textContent=(state.height===75?'场景尺寸':'放大观察')+' · '+state.height+' px';
 const person=people.find(p=>p.id===state.person);$('selected-name').textContent=person.name;$('strip-name').textContent=person.name;$('selected-role').textContent=person.role;$('selected-phrase').textContent=person.phrase;
 $('action-note').textContent=actions.find(a=>a[0]===state.action)[2];$('travel-toggle').checked=state.travel;$('skeleton-toggle').checked=state.skeleton;
 $('travel-note').textContent=state.travel?'步相由路程驱动；在端点收脚后再返回。':'走 / 跑时沿短路线往返；到点收脚，再转身。';
 $('pose-step').disabled=!state.ready||state.action==='idle';$('step-button').disabled=!state.ready;$('play-toggle').disabled=!state.ready;$('reset-button').disabled=!state.ready;$('travel-toggle').disabled=!state.ready;
 $('play-status').classList.toggle('paused',state.paused);$('play-status').lastElementChild.textContent=state.error?'素材未就绪':!state.ready?'正在准备':state.paused?'已暂停':'同步播放';
}
function togglePlay(){if(!state.ready)return;state.paused=!state.paused;last=0;syncControls();render();}
function step(dt=1/60){if(!state.ready)return;state.paused=true;advance(dt);syncControls();render();}
function advance(dt){state.time+=dt;if(state.travel&&locomoting()){ensureRoute();advanceRoute(dt);}}
function surface(canvas,height){let cached=surfaceCache.get(canvas),dpr=Math.min(2,window.devicePixelRatio||1);if(!cached||cached.epoch!==layoutEpoch||cached.height!==height||cached.dpr!==dpr){const w=Math.max(1,canvas.getBoundingClientRect().width),pw=Math.round(w*dpr),ph=Math.round(height*dpr);if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}cached={w,h:height,dpr,epoch:layoutEpoch,height};surfaceCache.set(canvas,cached);}const c=canvas.getContext('2d');c.setTransform(cached.dpr,0,0,cached.dpr,0,0);c.clearRect(0,0,cached.w,cached.h);return {c,w:cached.w,h:cached.h};}
function vector(direction){const angle=order.indexOf(direction)*PI/4;return {x:Math.sin(angle),y:Math.cos(angle)*.5,angle};}
function routeGeometry(){const width=$('selected-canvas').getBoundingClientRect().width,v=vector(state.direction),sx=Math.max(100,width-150),sy=state.height===75?125:74;const length=Math.min(235,sx/Math.max(.001,Math.abs(v.x)),sy/Math.max(.001,Math.abs(v.y)));return {width,v,length,cx:width/2,cy:state.height===75?226:254};}
function beginLeg(reverse){const g=routeGeometry(),direction=order[(order.indexOf(state.direction)+(reverse?4:0))%8],v=vector(direction),start={x:g.cx-g.v.x*g.length/2*(reverse?-1:1),y:g.cy-g.v.y*g.length/2*(reverse?-1:1)},spec=rig.gaitsFor(state.person)[state.action],stride=spec.stride*state.height/185,speed=stride*spec.cycles,ramp=Math.min(.28,g.length/speed),duration=g.length/speed+ramp;
 route={reverse,direction,v,start,length:g.length,age:0,distance:0,stride,speed,ramp,duration,stopAge:0,walking:true,width:g.width};
}
function ensureRoute(){if(!route)beginLeg(false);}
function updateDistance(){const r=route,t=Math.min(r.age,r.duration),a=r.ramp,v=r.speed,d=r.duration;r.walking=r.age<d;r.stopAge=Math.max(0,r.age-d);r.distance=t<a?v*t*t/(2*a):t<d-a?v*(t-a/2):r.length-v*(d-t)*(d-t)/(2*a);r.distance=clamp(r.distance,0,r.length);}
function advanceRoute(dt){let remaining=dt;while(remaining>1e-8){const until=route.duration+.58-route.age,part=Math.min(remaining,until);route.age+=part;remaining-=part;updateDistance();if(route.age>=route.duration+.58-1e-8){const reverse=!route.reverse;beginLeg(reverse);}}}
function makeRoute(x,y,height,direction){const factor=height/state.height,distance=route.distance*factor,v=vector(direction),at=s=>({x:x+(s-distance)*v.x,y:y+(s-distance)*v.y});return {character:state.person,distance:distance*Math.hypot(v.x,v.y),anatomicalDistance:distance,at,atAnatomical:at,heading:v.angle,headingAtAnatomical:()=>v.angle,vx:v.x,vy:v.y,startAge:Math.min(route.age,route.duration),startAnatomicalDistance:0,stopAge:route.stopAge,phaseOffset:0};}
function floor(c,w,h,baseline){c.save();c.lineWidth=1;c.strokeStyle='#c7d5c753';for(let x=-w;x<w*2;x+=47){c.beginPath();c.moveTo(x,h);c.lineTo(x+w*.27,h*.55);c.stroke();}for(let y=h*.58;y<h;y+=24){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();}c.strokeStyle='#a8beb1';c.beginPath();c.moveTo(15,baseline+3);c.lineTo(w-15,baseline+3);c.stroke();c.restore();}
function routeFloor(c){const r=route,g=routeGeometry(),a={x:g.cx-g.v.x*r.length/2,y:g.cy-g.v.y*r.length/2},b={x:g.cx+g.v.x*r.length/2,y:g.cy+g.v.y*r.length/2};c.save();c.strokeStyle='#749c8d';c.lineWidth=1.4;c.setLineDash([4,6]);c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();c.setLineDash([]);for(let i=0;i<=r.length;i+=20){const q={x:a.x+g.v.x*i,y:a.y+g.v.y*i},n={x:-g.v.y,y:g.v.x};c.beginPath();c.moveTo(q.x-n.x*4,q.y-n.y*4);c.lineTo(q.x+n.x*4,q.y+n.y*4);c.stroke();}for(const [q,label]of [[a,'A'],[b,'B']]){c.fillStyle='#fffaf0';c.beginPath();c.arc(q.x,q.y,5,0,PI*2);c.fill();c.stroke();c.font='10px "Microsoft YaHei",sans-serif';c.fillStyle='#607d80';c.textAlign='center';c.fillText(label,q.x,q.y+21);}c.restore();}
function actor(c,x,y,height,id,direction,useRoute=false,debug=false,poseTime=state.time,paint=true){const moving=locomoting(),routeOptions=useRoute?makeRoute(x,y,height,direction):null,options={npc:id,direction,walk:useRoute?route.walking:moving,gait:state.action==='run'?'run':'walk',mode:state.action==='wave'?'wave':'idle'};if(routeOptions)options.route=routeOptions;
 const pose=rig.pose(x,y,height,poseTime,options);if(!paint)return pose;c.save();c.fillStyle='#163d7814';c.beginPath();c.ellipse(x,y+1,height*.17,height*.034,0,0,PI*2);c.fill();c.restore();rig.draw(c,assets,pose);if(debug&&typeof rig.debug==='function')rig.debug(c,pose);return pose;
}
function previewBounds(height){return height===75?{w:88,h:110,base:98}:{w:172,h:232,base:219};}
function previewSlot(id,direction,height,poseTime=state.time){const period=rig.period(state.action,id),slots=Math.max(1,Math.ceil(period*60)),phase=((poseTime%period)+period)%period;return {period,slots,slot:Math.min(slots-1,Math.floor(phase*60)),key:[id,state.action,direction,height,slots].join('|')};}
function trimPreviewCache(){while(previewBytes>PREVIEW_CACHE_BYTES&&previewFrames.size){let oldestKey,oldest=Infinity;for(const [key,value]of previewFrames){if(value.tick<oldest){oldest=value.tick;oldestKey=key;}}const entry=previewFrames.get(oldestKey);previewBytes-=entry.bytes;previewFrames.delete(oldestKey);}}
function cachedPreview(id,direction,height,poseTime=state.time){if(!locomoting()||state.paused||state.speed!==1){previewFallbacks++;return null;}const dpr=Math.min(2,window.devicePixelRatio||1),slot=previewSlot(id,direction,height,poseTime),key=slot.key+'|'+dpr+'|'+slot.slot;let entry=previewFrames.get(key);if(entry){previewHits++;entry.tick=++previewTick;return entry;}previewMisses++;
 const b=previewBounds(height),canvas=document.createElement('canvas');canvas.width=Math.round(b.w*dpr);canvas.height=Math.round(b.h*dpr);const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);
 actor(c,b.w/2,b.base,height,id,direction,false,false,slot.slot/60);
 entry={canvas,w:b.w,h:b.h,base:b.base,bytes:canvas.width*canvas.height*4,tick:++previewTick};previewFrames.set(key,entry);previewBytes+=entry.bytes;trimPreviewCache();return entry;
}
function previewActor(c,x,y,height,id,direction,poseTime=state.time){const cached=cachedPreview(id,direction,height,poseTime);if(!cached)return actor(c,x,y,height,id,direction,false,false,poseTime);c.drawImage(cached.canvas,0,0,cached.canvas.width,cached.canvas.height,x-cached.w/2,y-cached.base,cached.w,cached.h);return null;}
function stableRoutePreviewActor(c,x,y,height,id,direction){
 // A route fixes phaseOffset at zero while mirrored in-place views use +.5.
 // The 8×8 bone equivalence check guards this conversion; transition/settle
 // frames stay live because their feet intentionally differ from in-place.
 const stable=route&&route.walking&&route.age>=.22&&route.stopAge===0;
 if(!stable)return actor(c,x,y,height,id,direction,true,false);
  const phase=route.distance/route.stride-(rig.routePreviewOffset?rig.routePreviewOffset(id,direction):(order.indexOf(direction)>4?.5:0)),time=phase*rig.period(state.action,id);
 return previewActor(c,x,y,height,id,direction,time);
}
let partsKey='';
function renderParts(direction){
 const key=state.person+'|'+direction+'|'+state.action;if(key===partsKey)return;partsKey=key;
  const cv=$('parts-canvas'),c=cv.getContext('2d'),sourceDirection=rig.sourceDirection?.(state.person,direction,state.action)||direction,mirrored=sourceDirection!==direction,set=window.CAST_B.characters[state.person].assets.directional?.[sourceDirection];
 c.clearRect(0,0,cv.width,cv.height);c.fillStyle='#fffaf0';c.fillRect(0,0,cv.width,cv.height);
 $('parts-caption').textContent=people.find(p=>p.id===state.person).name+' · '+directions.find(d=>d[0]===direction)[2];
 const waveUpper=state.action==='wave'?set?.waveUpper:null;
 const waveRight=state.action==='wave'?set?.arms?.wave?.R:null,armLabel=waveRight?'右挥手臂':'右臂';
 const waveLeft=state.action==='wave'?set?.arms?.wave?.L:null;
 const idleWalk=['idle','walk'].includes(state.action)?set?.arms?.idleWalk:null;
  const side=mirrored?['L','R']:['R','L'],rest=s=>(s==='R'?waveRight:waveLeft)||idleWalk?.[s]||set?.arms?.relaxed?.[s];
  const cells=[[mirrored?'右臂':armLabel,rest(side[0])],[mirrored&&waveRight?'左挥手臂':'左臂',rest(side[1])],['右屈臂',set?.arms?.bent?.[side[0]]],['左屈臂',set?.arms?.bent?.[side[1]]],['右裤腿',set?.pants?.[side[0]]],['左裤腿',set?.pants?.[side[1]]],['右鞋',set?.shoes?.[side[0]]?.flat],['左鞋',set?.shoes?.[side[1]]?.flat]];
 if(waveUpper)cells[0]=['衣身与双臂 · 连贯肩袖',waveUpper];
 if(state.action==='wave'&&set?.waveRestBody)cells[mirrored?0:1]=[mirrored?'衣身与右垂臂':'衣身与左垂臂',set.waveRestBody];
 cells.forEach(([label,a],i)=>{if(waveUpper&&i===1)return;const x=i*150,w=waveUpper&&i===0?300:150;c.fillStyle=i%2?'#edf3e8':'#f7f8ee';c.fillRect(x+5,12,w-10,208);if(a&&assets[a.key]){const r=a.crop,s=Math.min((w-46)/r[2],170/r[3]),dx=x+w/2-r[2]*s/2,dy=108-r[3]*s/2;c.save();if(mirrored){c.translate(x+w/2,0);c.scale(-1,1);c.translate(-x-w/2,0);}if(i>=6&&a.outline?.length){c.beginPath();a.outline.forEach(([u,v],j)=>j?c.lineTo(dx+u*s,dy+v*s):c.moveTo(dx+u*s,dy+v*s));c.closePath();c.clip();}c.drawImage(assets[a.key],...r,dx,dy,r[2]*s,r[3]*s);c.restore();}c.fillStyle='#18365d';c.font='bold 17px "Microsoft YaHei",sans-serif';c.textAlign='center';c.fillText(label,x+w/2,246);});
}
function render(mode='all'){if(!state.ready||state.error)return;const started=performance.now();try{
 const movingRoute=state.travel&&locomoting();if(movingRoute)ensureRoute();
 const allPeripheral=mode==='all',drawItem=item=>allPeripheral||item.visible;
 for(const item of galleries)if(drawItem(item)){const s=surface(item.canvas,265);previewActor(s.c,s.w/2,234,185,item.person,state.direction);}
 const mainCanvas=$('selected-canvas'),drawMain=allPeripheral||selectedPreview.visible,cachedMain=surfaceCache.get(mainCanvas),mainW=cachedMain?.w||mainCanvas.getBoundingClientRect().width,baseline=state.height===75?226:254;
 let main;if(drawMain){main=surface(mainCanvas,330);floor(main.c,main.w,main.h,baseline);}
 let x=mainW/2,y=baseline,direction=state.direction;if(movingRoute){if(drawMain)routeFloor(main.c);x=route.start.x+route.v.x*route.distance;y=route.start.y+route.v.y*route.distance;direction=route.direction;}
 selectedPose=actor(drawMain?main.c:null,x,y,state.height,state.person,direction,movingRoute,state.skeleton,state.time,drawMain);
 if(allPeripheral)renderParts(direction);for(const item of strips)if(drawItem(item)){const s=surface(item.canvas,137);if(movingRoute)stableRoutePreviewActor(s.c,s.w/2,110,75,state.person,item.direction);else previewActor(s.c,s.w/2,110,75,state.person,item.direction);}
 const renderMs=performance.now()-started;lastRenderMs=renderMs;proof={person:state.person,action:state.action,direction:state.direction,actualDirection:direction,paused:state.paused,speed:state.speed,height:state.height,skeleton:state.skeleton,travel:state.travel,time:Number(state.time.toFixed(6)),phase:selectedPose.gait3d?.phase,period:selectedPose.gait3d?.period,rigVersion:rig.version,imageCount:loaded,people:people.map(p=>p.id),route:movingRoute?{distance:route.distance,length:route.length,phase:route.distance/route.stride,stride:route.stride,walking:route.walking,stopAge:route.stopAge,x,y,reverse:route.reverse}:null};
 if(mode==='all'||started-lastStatusPaint>=1000/12){$('pose-caption').textContent=actions.find(a=>a[0]===state.action)[1]+' · '+directions.find(d=>d[0]===direction)[2];$('travel-caption').textContent=movingRoute?(route.walking?(route.reverse?'B → A 返回':'A → B 出发'):'端点停步 · 收脚')+' · '+route.distance.toFixed(1)+' / '+route.length.toFixed(1)+' 地面 px':'原地观察 · 角色脚底对齐地面';$('time-caption').textContent=state.time.toFixed(2)+' s';stage.dataset.time=state.time.toFixed(6);stage.dataset.state=JSON.stringify(proof);document.body.dataset.state=stage.dataset.state;stage.dataset.peripheral=mode;stage.dataset.visibleGalleries=String(galleries.filter(item=>item.visible).length);stage.dataset.visibleStrips=String(strips.filter(item=>item.visible).length);stage.dataset.renderMs=renderMs.toFixed(2);lastStatusPaint=started;}
 }catch(error){fail(error);}}
function frame(ms){if(state.error)return;if(last&&!state.paused&&!document.hidden)advance(Math.min(.1,(ms-last)/1000)*state.speed);last=ms;if(!document.hidden&&(!state.paused||lastPaint===0)){render('visible');lastPaint=ms;}requestAnimationFrame(frame);}
function fail(error){state.error=String(error?.message||error);state.ready=false;document.body.dataset.ready='error';stage.dataset.ready='error';const text=JSON.stringify({error:state.error});document.body.dataset.state=text;stage.dataset.state=text;loading.hidden=false;loading.className='error';loading.textContent='B 组伙伴暂时未能显示。'+state.error+'。素材准备好后请刷新此页。';syncControls();console.error(error);}
function nextPose(){if(!state.ready||state.action==='idle')return;if(state.travel&&locomoting()){ensureRoute();if(!route.walking)advance(route.duration+.58-route.age+1/240);const startDistance=route.distance,startReverse=route.reverse,target=(Math.floor(startDistance/route.stride*8+1e-6)+1)/8*route.stride;state.paused=true;for(let n=0;n<1200;n++){advance(1/240);if(route.reverse!==startReverse||route.distance>=target-1e-8||!route.walking&&target>route.length)break;}syncControls();render();return;}const period=rig.period(state.action,state.person),next=(Math.floor(state.time/period*8+1e-6)+1)/8*period;step(Math.max(1/240,next-state.time));}
 $('play-toggle').addEventListener('click',togglePlay);$('step-button').addEventListener('click',()=>step());$('pose-step').addEventListener('click',nextPose);$('reset-button').addEventListener('click',()=>chooseAction('idle'));
 $('speed-select').addEventListener('change',event=>{state.speed=Number(event.target.value);render();});$('size-select').addEventListener('change',event=>{state.height=Number(event.target.value);resetRoute();syncControls();render();});$('skeleton-toggle').addEventListener('change',event=>{state.skeleton=event.target.checked;render();});
 $('travel-toggle').addEventListener('change',event=>{state.travel=event.target.checked;if(state.travel&&!locomoting()){state.action='walk';state.time=0;state.paused=false;}resetRoute();syncControls();render();});
 document.addEventListener('keydown',event=>{if(event.target.closest('button,input,select,textarea,a,[contenteditable]'))return;if(event.code==='Space'){event.preventDefault();togglePlay();}else if(event.code==='ArrowRight'){event.preventDefault();step();}});
 document.addEventListener('visibilitychange',()=>{last=0;});window.addEventListener('resize',()=>{layoutEpoch++;resetRoute();render();});
 window.CastBLab=Object.freeze({snapshot:()=>JSON.parse(JSON.stringify(proof)),telemetry:()=>({renderMs:lastRenderMs,visibleGalleries:galleries.filter(item=>item.visible).length,visibleStrips:strips.filter(item=>item.visible).length,previewCache:{entries:previewFrames.size,bytes:previewBytes,hits:previewHits,misses:previewMisses,fallbacks:previewFallbacks}}),get ready(){return state.ready;},get build(){return build;}});
 syncControls();setup().catch(fail);
})();
