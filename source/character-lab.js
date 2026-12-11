(function(){
'use strict';
const $=id=>document.getElementById(id),stage=$('lab-stage'),loading=$('lab-loading');
const people=[{id:'hero',name:'主角',role:'售前架构师'},{id:'ahe',name:'阿禾',role:'图书馆员'},{id:'guyan',name:'顾言',role:'方案顾问'},{id:'xiaolan',name:'小岚',role:'演示工程师'},{id:'xiaomai',name:'小麦',role:'交付专员'}];
const actions=[['idle','站立','停下来，先看头、身体与双脚的关系。'],['walk','走路','看落脚、换重心与手臂摆动能否接在一起。'],['run','跑步','看提膝、收脚、前摆与落地的完整循环。'],['wave','挥手','检查肩膀抬起时，袖口和身体有没有分开。'],['read','读书','看两只手能否自然托住书本。'],['offerplan','递方案','看身体朝向、手腕和纸张是否接得上。'],['carrybox','搬箱','看抱持位置和双臂的遮挡。'],['tablet','操作平板','看一手托住、一手操作的动作关系。']];
const directions=[['NW','↖','左后方'],['N','↑','背面'],['NE','↗','右后方'],['W','←','左侧'],['','朝向',''],['E','→','右侧'],['SW','↙','左前方'],['S','↓','正面'],['SE','↘','右前方']];
const requested=new URLSearchParams(location.search).get('character');
const state={person:people.some(p=>p.id===requested)?requested:'hero',action:'idle',direction:'SE',paused:false,speed:1,height:185,skeleton:false,time:0,ready:false,error:null};
let versions,assets,last=0,lastStateWrite=-1;
function script(src){return new Promise((resolve,reject)=>{const s=document.createElement('script'),revision=document.body.dataset.previewBuild;s.src=src+(revision?(src.includes('?')?'&':'?')+'v='+encodeURIComponent(revision):'');s.onload=resolve;s.onerror=()=>reject(new Error('未能读取 '+src));document.head.appendChild(s);});}
async function setup(){
 await script('assets/manifest.js');await script('source/rig-v32-reference.js');window.PreviousRig=window.HeroRig;
 for(const name of ['rig','npc-rig','motion'])await script('assets/character-study/v43/'+name+'.js');
 window.BeforeHeroRig=window.HeroRig;window.BeforeNPCRig=window.NPCRig;window.BeforeNPCMotion=window.NPCMotion;
 const before={hero:window.BeforeHeroRig,npc:window.BeforeNPCRig,motion:window.BeforeNPCMotion};
 window.HeroRig=window.PreviousRig;
 for(const name of ['rig','npc-rig','motion'])await script('source/'+name+'.js');
 versions={before,after:{hero:window.HeroRig,npc:window.NPCRig,motion:window.NPCMotion}};
 const entries=Object.entries(window.ASSET_MANIFEST||{}).filter(([k])=>/^(npc_|dir_|rig_)/.test(k));assets={};let complete=0;
 await Promise.all(entries.map(async([key,meta])=>{const im=new Image();await new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=()=>reject(new Error('素材未能读取：'+meta.src));im.src=meta.src;});assets[key]=im;complete++;loading.textContent='正在准备五位伙伴… '+complete+' / '+entries.length;}));
 state.ready=true;stage.dataset.ready='true';loading.hidden=true;render();requestAnimationFrame(frame);
}
function choosePerson(id){state.person=id;if(id==='hero'&&!heroSupports(state.action))state.action='idle';syncControls();render();}
function heroSupports(action){return ['idle','walk','run','wave'].includes(action);}
for(const person of people){const button=document.createElement('button');button.type='button';button.dataset.person=person.id;button.innerHTML='<b>'+person.name+'</b><small>'+person.role+'</small>';button.addEventListener('click',()=>choosePerson(person.id));$('cast-choices').appendChild(button);}
for(const [id,label]of actions){const button=document.createElement('button');button.type='button';button.dataset.action=id;button.textContent=label;button.addEventListener('click',()=>{state.action=id;state.time=0;syncControls();render();});$('action-choices').appendChild(button);}
for(const [id,arrow,label]of directions){const button=document.createElement(id?'button':'span');if(id){button.type='button';button.dataset.direction=id;button.title=label;button.setAttribute('aria-label',label);button.addEventListener('click',()=>{state.direction=id;syncControls();render();});}else button.className='compass-center';button.textContent=arrow;$('direction-choices').appendChild(button);}
function syncControls(){
 document.querySelectorAll('[data-person]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.person===state.person)));
 document.querySelectorAll('[data-action]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.action===state.action));b.disabled=state.person==='hero'&&!heroSupports(b.dataset.action);b.title=b.disabled?'选择一位伙伴，查看这个工作动作。':'';});
 document.querySelectorAll('[data-direction]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.direction===state.direction)));
 $('play-toggle').textContent=state.paused?'继续播放':'暂停';$('play-toggle').setAttribute('aria-pressed',String(state.paused));
 const person=people.find(p=>p.id===state.person),action=actions.find(a=>a[0]===state.action),dir=directions.find(d=>d[0]===state.direction);
 $('comparison-caption').textContent=person.name+' · '+action[1]+' · '+dir[2];$('action-note').textContent=action[2]+(state.person==='hero'?' 读书等工作动作可切换到伙伴查看。':'');
 $('size-caption').textContent=(state.height===75?'实景大小':'放大观察')+' · 两侧均以 '+state.height+' 为绘制尺度';
}
$('play-toggle').addEventListener('click',()=>{state.paused=!state.paused;syncControls();render();});
function step(){state.paused=true;state.time+=1/30;syncControls();render();}
$('step-button').addEventListener('click',step);$('reset-button').addEventListener('click',()=>{state.time=0;render();});
$('speed-select').addEventListener('change',e=>{state.speed=Number(e.target.value);render();});$('size-select').addEventListener('change',e=>{state.height=Number(e.target.value);syncControls();render();});$('skeleton-toggle').addEventListener('change',e=>{state.skeleton=e.target.checked;render();});
document.addEventListener('keydown',e=>{if(/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.target.tagName))return;if(e.code==='Space'){e.preventDefault();state.paused=!state.paused;syncControls();render();}else if(e.code==='ArrowRight'){e.preventDefault();step();}});
document.addEventListener('visibilitychange',()=>{last=0;});
function pose(version,id,x,y,h,action,time,direction){
 if(id==='hero'){return version.hero.pose(x,y,h,time,{direction,walk:action==='walk'||action==='run',gait:action==='run'?'run':'walk',mode:action==='wave'?'wave':'idle'});}
 return version.motion.pose(x,y,h,time,{npc:id,direction,action});
}
function actor(c,version,id,x,y,h,action,time,direction,debug=false){
 const p=pose(version,id,x,y,h,action,time,direction);c.save();c.fillStyle='#18365d13';c.beginPath();c.ellipse(x,y+2,h*.155,h*.034,0,0,Math.PI*2);c.fill();c.restore();
 (id==='hero'?version.hero:version.motion).draw(c,assets,p);
 if(debug){if(id==='hero')version.hero.debug(c,p);else version.npc.debug(c,p);}return p;
}
function floor(c,w,h,base){c.clearRect(0,0,w,h);c.strokeStyle='#d9e3d340';c.lineWidth=1;for(let x=-w;x<w*2;x+=74){c.beginPath();c.moveTo(x,h);c.lineTo(x+w*.38,84);c.stroke();}for(let y=132;y<h;y+=43){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();}c.strokeStyle='#8cafa66b';c.lineWidth=1;c.beginPath();c.moveTo(24,base+3);c.lineTo(w-24,base+3);c.stroke();}
// A drawing scale remains readable at narrow widths; never squeeze a 1280px
// artwork down to phone width and call the resulting 20px person "75px".
function surface(id,height){const canvas=$(id),w=Math.max(300,canvas.getBoundingClientRect().width),dpr=Math.min(2,window.devicePixelRatio||1);if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(height*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(height*dpr);}canvas.style.height=height+'px';const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);return {c,w,h:height};}
function renderCast(){const cols=$('cast-canvas').getBoundingClientRect().width<500?3:5,rows=Math.ceil(people.length/cols),{c,w,h}=surface('cast-canvas',rows*205);c.clearRect(0,0,w,h);for(let i=0;i<people.length;i++){const p=people[i],x=w/cols*(i%cols+.5),y=Math.floor(i/cols)*205+175;c.fillStyle=p.id===state.person?'#d6e8da80':'#eaf0df60';c.beginPath();c.ellipse(x,y,Math.min(48,w/cols*.45),10,0,0,Math.PI*2);c.fill();actor(c,versions.after,p.id,x,y,160,'idle',state.time,'SE');c.fillStyle='#607c78';c.font='11px "Microsoft YaHei",sans-serif';c.textAlign='center';c.fillText(p.name,x,y+22);}}
function render(){if(!state.ready)return;try{
 const {c,w}=surface('compare-canvas',320),base=255;floor(c,w,320,base);c.fillStyle='#dff0e636';c.fillRect(w/2,0,w/2,320);c.strokeStyle='#d1dfd4';c.setLineDash([5,7]);c.beginPath();c.moveTo(w/2,20);c.lineTo(w/2,300);c.stroke();c.setLineDash([]);
 const before=actor(c,versions.before,state.person,w/4,base,state.height,state.action,state.time,state.direction,state.skeleton),after=actor(c,versions.after,state.person,w*3/4,base,state.height,state.action,state.time,state.direction,state.skeleton);
 c.textAlign='center';c.font='12px "Microsoft YaHei",sans-serif';c.fillStyle='#729089';c.fillText('脚底基准',w/4,295);c.fillText('脚底基准',w*3/4,295);
 renderCast();const small=surface('scale-canvas',168),sc=small.c;sc.clearRect(0,0,small.w,168);sc.strokeStyle='#a8c4b7';sc.beginPath();sc.moveTo(10,112);sc.lineTo(small.w-10,112);sc.stroke();
 for(let i=0;i<people.length;i++){const person=people[i],act=person.id==='hero'&&!heroSupports(state.action)?'idle':state.action,x=small.w/5*(i+.5);actor(sc,versions.after,person.id,x,109,75,act,state.time,state.direction);sc.textAlign='center';sc.font='11px "Microsoft YaHei",sans-serif';sc.fillStyle='#5e7d7b';sc.fillText(person.name,x,146);}
 $('time-caption').textContent='动作时间 '+state.time.toFixed(2)+' 秒';stage.dataset.time=state.time.toFixed(6);stage.dataset.state=JSON.stringify({character:state.person,action:state.action,direction:state.direction,paused:state.paused,speed:state.speed,height:state.height,skeleton:state.skeleton,time:Number(state.time.toFixed(6)),beforePhase:before.gait3d?.phase,afterPhase:after.gait3d?.phase});
 }catch(error){fail(error);}}
function frame(ms){if(state.error)return;if(last&&!state.paused&&!document.hidden)state.time+=Math.min(.1,(ms-last)/1000)*state.speed;last=ms;render();requestAnimationFrame(frame);}
function fail(error){state.error=String(error?.message||error);state.ready=false;stage.dataset.ready='error';stage.dataset.state='error';loading.hidden=false;loading.className='error';loading.textContent='对照台暂时未能打开。'+state.error+'。请刷新重试；素材没有加载成功时不会显示空白人物。';console.error(error);}
syncControls();setup().catch(fail);
})();
// Reference footage stays under the viewer's playback control.
document.querySelectorAll('[data-seek]').forEach(button=>button.addEventListener('click',()=>{const video=document.getElementById('study-video');video.currentTime=Number(button.dataset.seek);video.pause();}));

