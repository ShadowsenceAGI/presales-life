(function(){
'use strict';
const $=id=>document.getElementById(id),stage=$('npc-stage'),loading=$('npc-loading');
const people=[
 {id:'ahe',name:'阿禾',role:'图书馆员',phrase:'轻轻走，慢慢发现。'},
 {id:'guyan',name:'顾言',role:'方案顾问',phrase:'步子从容，心里有数。'},
 {id:'xiaolan',name:'小岚',role:'演示工程师',phrase:'一有新点子，就想出发。'},
 {id:'xiaomai',name:'小麦',role:'交付专员',phrase:'脚步利落，准时到达。'}
];
const actions=[['idle','站立','看自然站姿与肩、胯、脚的位置。'],['walk','走路','看左右换步、低抬脚与自然摆臂。'],['run','跑步','看屈膝回收、落地缓冲与屈肘摆臂。']];
const directions=[['NW','↖','左后方'],['N','↑','背面'],['NE','↗','右后方'],['W','←','左侧'],['','方向',''],['E','→','右侧'],['SW','↙','左前方'],['S','↓','正面'],['SE','↘','右前方']];
const stripDirections=['S','SE','E','NE','N','NW','W','SW'];
const state={person:'ahe',action:'walk',direction:'SE',paused:false,speed:1,height:185,skeleton:false,time:0,ready:false,error:null};
let rig,assets,last=0,selectedPose=null;
const personCanvases=[],directionCanvases=[];
function script(src){return new Promise((resolve,reject)=>{const element=document.createElement('script');element.src=src+'?v='+encodeURIComponent(document.body.dataset.previewBuild||'npc-v11');element.onload=resolve;element.onerror=()=>reject(new Error('未能读取 '+src));document.head.appendChild(element);});}
async function setup(){
 await script('assets/manifest.js');
 await script('source/rig-v32-reference.js');window.PreviousRig=window.HeroRig;
 await script('source/rig.js');await script('source/npc-rig.js');rig=window.NPCRig;
 if(!rig||typeof rig.pose!=='function'||typeof rig.draw!=='function')throw new Error('伙伴动作尚未准备好');
 const entries=Object.entries(window.ASSET_MANIFEST||{}).filter(([key])=>/^(rig_npc(?:11|12|13)_|npc_)/.test(key));
 if(!entries.length)throw new Error('没有找到伙伴素材');
 assets={};let count=0;const pending=entries.slice();
 async function loadNext(){while(pending.length){const [key,meta]=pending.shift(),image=new Image(),revision=encodeURIComponent(document.body.dataset.previewBuild||'npc-v11');
  await new Promise((resolve,reject)=>{let retry=0;image.onload=resolve;image.onerror=()=>{if(retry++===0)image.src=meta.src+'?v='+revision+'&retry=1';else reject(new Error('素材未能读取：'+meta.src));};image.src=meta.src+'?v='+revision;});
  assets[key]=image;count++;if(!state.error)loading.textContent='正在准备伙伴… '+count+' / '+entries.length;
 }}
 await Promise.all(Array.from({length:4},loadNext));
 state.ready=true;stage.dataset.ready='true';document.body.dataset.ready='true';stage.dataset.build=rig.version||'NPC V11';document.body.dataset.build=rig.version||'NPC V11';loading.hidden=true;
 syncControls();render();requestAnimationFrame(frame);
}
function chooseAction(action){state.action=action;state.time=0;state.paused=action==='idle';syncControls();render();}
function chooseDirection(direction){state.direction=direction;syncControls();render();}
function choosePerson(person){state.person=person;syncControls();render();}
for(const person of people){
 const button=document.createElement('button'),canvas=document.createElement('canvas'),heading=document.createElement('span'),name=document.createElement('b'),role=document.createElement('span'),marker=document.createElement('span'),phrase=document.createElement('span');
 button.type='button';button.className='person';button.dataset.person=person.id;button.setAttribute('aria-label','选择'+person.name+'，查看八个方向');button.addEventListener('click',()=>choosePerson(person.id));
 canvas.className='person-canvas';canvas.width=280;canvas.height=265;canvas.setAttribute('aria-hidden','true');
 heading.className='person-heading';name.className='person-name';name.textContent=person.name;role.className='person-role';role.textContent=person.role;marker.className='person-marker';marker.textContent='✓';marker.setAttribute('aria-hidden','true');
 heading.append(name,role,marker);phrase.className='person-phrase';phrase.textContent=person.phrase;button.append(canvas,heading,phrase);$('people-grid').appendChild(button);personCanvases.push({canvas,person:person.id});
}
for(const [id,label] of actions){const button=document.createElement('button');button.type='button';button.dataset.action=id;button.textContent=label;button.addEventListener('click',()=>chooseAction(id));$('action-choices').appendChild(button);}
for(const [id,arrow,label] of directions){const item=document.createElement(id?'button':'span');item.textContent=arrow;if(id){item.type='button';item.dataset.direction=id;item.title=label;item.setAttribute('aria-label',label);item.addEventListener('click',()=>chooseDirection(id));}else item.className='compass-center';$('direction-choices').appendChild(item);}
for(const direction of stripDirections){const dir=directions.find(d=>d[0]===direction),button=document.createElement('button'),canvas=document.createElement('canvas'),label=document.createElement('b');button.type='button';button.className='direction-preview';button.dataset.stripDirection=direction;button.setAttribute('aria-label','查看'+dir[2]);button.addEventListener('click',()=>chooseDirection(direction));canvas.width=130;canvas.height=134;canvas.setAttribute('aria-hidden','true');label.textContent=dir[1]+' '+dir[2];button.append(canvas,label);$('direction-strip').appendChild(button);directionCanvases.push({canvas,direction});}
function syncControls(){
 document.querySelectorAll('[data-person]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.person===state.person)));
 document.querySelectorAll('[data-action]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.action===state.action)));
 document.querySelectorAll('[data-direction]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.direction===state.direction)));
 document.querySelectorAll('[data-strip-direction]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.stripDirection===state.direction)));
 $('play-toggle').textContent=state.paused?'继续播放':'暂停';$('play-toggle').setAttribute('aria-pressed',String(state.paused));
 $('pose-caption').textContent=actions.find(a=>a[0]===state.action)[1]+' · '+directions.find(d=>d[0]===state.direction)[2];
 $('size-caption').textContent=(state.height===75?'原场景大小':'放大观察')+' · '+state.height+' px';
 $('action-note').textContent=actions.find(a=>a[0]===state.action)[2];$('selected-name').textContent=people.find(p=>p.id===state.person).name;
 $('pose-step').disabled=!state.ready||state.action==='idle';$('step-button').disabled=!state.ready;$('play-toggle').disabled=!state.ready;
}
function togglePlay(){if(!state.ready)return;state.paused=!state.paused;last=0;syncControls();render();}
function step(){if(!state.ready)return;state.paused=true;state.time+=1/30;syncControls();render();}
$('play-toggle').addEventListener('click',togglePlay);$('step-button').addEventListener('click',step);
$('pose-step').addEventListener('click',()=>{if(!state.ready||state.action==='idle')return;state.paused=true;const period=selectedPose?.gait3d?.period||window.HeroRig.period(state.action,state.person);state.time=(Math.floor(state.time/period*8+.0001)+1)/8*period;syncControls();render();});
$('reset-button').addEventListener('click',()=>chooseAction('idle'));
$('speed-select').addEventListener('change',event=>{state.speed=Number(event.target.value);render();});
$('size-select').addEventListener('change',event=>{state.height=Number(event.target.value);syncControls();render();});
$('skeleton-toggle').addEventListener('change',event=>{state.skeleton=event.target.checked;render();});
document.addEventListener('keydown',event=>{if(event.target.closest('button,input,select,textarea,a,[contenteditable]'))return;if(event.code==='Space'){event.preventDefault();togglePlay();}else if(event.code==='ArrowRight'){event.preventDefault();step();}});
document.addEventListener('visibilitychange',()=>{last=0;});
function surface(canvas,height){const width=Math.max(1,canvas.getBoundingClientRect().width),dpr=Math.min(2,window.devicePixelRatio||1),pixelWidth=Math.round(width*dpr),pixelHeight=Math.round(height*dpr);if(canvas.width!==pixelWidth||canvas.height!==pixelHeight){canvas.width=pixelWidth;canvas.height=pixelHeight;}canvas.style.height=height+'px';const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,width,height);return {c,w:width,h:height};}
function floor(c,w,h,y){c.save();c.strokeStyle='#d2dbca65';c.lineWidth=1;for(let x=-w;x<w*2;x+=48){c.beginPath();c.moveTo(x,h);c.lineTo(x+w*.3,h*.57);c.stroke();}for(let j=h*.66;j<h;j+=23){c.beginPath();c.moveTo(0,j);c.lineTo(w,j);c.stroke();}c.strokeStyle='#9eb8ac';c.beginPath();c.moveTo(18,y+3);c.lineTo(w-18,y+3);c.stroke();c.restore();}
function actor(c,x,y,height,person,direction,debug){const walking=state.action!=='idle',pose=rig.pose(x,y,height,state.time,{npc:person,direction,walk:walking,gait:state.action==='run'?'run':'walk',mode:'idle'});c.save();c.fillStyle='#163d7814';c.beginPath();c.ellipse(x,y+1,height*.17,height*.034,0,0,Math.PI*2);c.fill();c.restore();rig.draw(c,assets,pose);if(debug&&typeof rig.debug==='function')rig.debug(c,pose);return pose;}
function render(){
 if(!state.ready)return;const started=performance.now();
 try{
  const poses={};
  for(const item of personCanvases){const main=surface(item.canvas,265),baseline=234;floor(main.c,main.w,main.h,baseline);const pose=actor(main.c,main.w/2,baseline,state.height,item.person,state.direction,state.skeleton);poses[item.person]={phase:pose.gait3d?.phase,period:pose.gait3d?.period,view:pose.gait3d?.view};if(item.person===state.person)selectedPose=pose;}
  for(const item of directionCanvases){const small=surface(item.canvas,134);actor(small.c,small.w/2,111,75,state.person,item.direction,false);}
  $('time-caption').textContent=state.time.toFixed(2)+' s';stage.dataset.time=state.time.toFixed(6);
  const proof={person:state.person,action:state.action,direction:state.direction,paused:state.paused,speed:state.speed,height:state.height,skeleton:state.skeleton,time:Number(state.time.toFixed(6)),rigVersion:rig.version,phase:selectedPose?.gait3d?.phase,period:selectedPose?.gait3d?.period,people:poses};
  stage.dataset.state=JSON.stringify(proof);document.body.dataset.state=stage.dataset.state;stage.dataset.renderMs=(performance.now()-started).toFixed(2);
 }catch(error){fail(error);}
}
function frame(ms){if(state.error)return;if(last&&!state.paused&&!document.hidden)state.time+=Math.min(.1,(ms-last)/1000)*state.speed;last=ms;render();requestAnimationFrame(frame);}
function fail(error){state.error=String(error?.message||error);state.ready=false;stage.dataset.ready='error';stage.dataset.state=JSON.stringify({error:state.error});document.body.dataset.ready='error';document.body.dataset.state=stage.dataset.state;loading.hidden=false;loading.className='error';loading.textContent='伙伴暂时未能显示。'+state.error+'。请刷新重试。';syncControls();console.error(error);}
window.addEventListener('resize',render);syncControls();setup().catch(fail);
})();
