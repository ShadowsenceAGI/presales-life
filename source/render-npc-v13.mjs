import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import crypto from 'node:crypto';
export const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require=createRequire(import.meta.url);
let canvasRuntime;try{canvasRuntime=require('@napi-rs/canvas');}catch(error){if(error.code!=='MODULE_NOT_FOUND')throw error;canvasRuntime=createRequire(import.meta.url)('@napi-rs/canvas');}
export const {createCanvas,Image,GlobalFonts}=canvasRuntime;
GlobalFonts.registerFromPath('C:/Windows/Fonts/msyh.ttc','YaHei');
export const people=[['ahe','阿禾','轻轻走，慢慢发现'],['guyan','顾言','步子从容，心里有数'],['xiaolan','小岚','有了点子，就想出发'],['xiaomai','小麦','脚步利落，准时到达']];
export const directions=['S','SE','E','NE','N','NW','W','SW'];
const directionNames=['正面','右前','右侧','右后','背面','左后','左侧','左前'];
export function makeRuntime(baseline=false){const context={window:{},console};vm.createContext(context);const prefix=baseline?'work/npc-v13/baseline/':'source/';for(const file of [baseline?'work/npc-v13/baseline/manifest.js':'assets/manifest.js','source/rig-v32-reference.js',prefix+'rig.js',prefix+'npc-rig.js',prefix+'locomotion.js']){if(file===prefix+'rig.js')context.window.PreviousRig=context.window.HeroRig;vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context,{filename:file});}return context.window;}
export function inputFiles(w){return [...new Set(['source/rig.js','source/npc-rig.js','source/npc-v11-renderer.js','source/build-npc-v12.mjs','source/locomotion.js','assets/manifest.js','assets/npc-v11/attachments.json','assets/npc-v12-1/ahe-shoe-fit.json','assets/npc-v13/attachments.json','source/build-npc-v13.mjs',...Object.entries(w.ASSET_MANIFEST).filter(([key])=>/^(rig_|npc_|dir_)/.test(key)).map(([,meta])=>meta.src)])];}
export async function loadArt(manifest){const art={};for(const [key,meta]of Object.entries(manifest).filter(([key])=>/^(rig_|npc_|dir_)/.test(key))){const image=new Image();image.src=fs.readFileSync(path.join(root,meta.src));await image.decode();art[key]=image;}return art;}
export function poseOptions(person,action,direction,phase){return{npc:person,direction,walk:action==='walk'||action==='run',gait:action==='run'?'run':'walk',mode:['walk','run'].includes(action)?'idle':action,...(phase===undefined?{}:{phase})};}
function text(c,s,x,y,size=20,color='#18365d',weight='400'){c.fillStyle=color;c.font=`${weight} ${size}px YaHei`;c.fillText(s,x,y);}
function floor(c,x,y,w){c.strokeStyle='#c5d6cd';c.lineWidth=1;c.beginPath();c.moveTo(x-w/2,y+3);c.lineTo(x+w/2,y+3);c.stroke();}
function bg(c,w,h){c.fillStyle='#f9f6ec';c.fillRect(0,0,w,h);}
async function reviewVideo(out){
 const source=path.join(out,'npc-v13-motion.mp4'),target=path.join(out,'npc-v13-motion-review.mp4');
 const encoder=spawn('ffmpeg',['-y','-hide_banner','-loglevel','error','-i',source,'-vf','scale=1280:-2','-an','-c:v','libx264','-profile:v','baseline','-level','4.0','-preset','fast','-crf','21','-g','30','-bf','0','-pix_fmt','yuv420p','-movflags','+faststart',target],{windowsHide:true,stdio:['ignore','ignore','pipe']});let error='';encoder.stderr.on('data',b=>error+=b);const [code]=await once(encoder,'close');if(code!==0)throw Error(error);
 const manifestFile=path.join(out,'render-manifest.json'),manifest=JSON.parse(fs.readFileSync(manifestFile,'utf8'));manifest.reviewFile='npc-v13-motion-review.mp4';manifest.reviewProfile={codec:'H.264 Constrained Baseline',level:'4.0',bFrames:0,width:1280};fs.writeFileSync(manifestFile,JSON.stringify(manifest,null,2));console.log(target);
}
async function main(){
 const out=path.join(root,'exports/npc-v13'),qa=path.join(root,'work/npc-v13/qa');fs.mkdirSync(out,{recursive:true});fs.mkdirSync(qa,{recursive:true});
 if(process.argv.includes('--review-only')){await reviewVideo(out);return;}
 const W=makeRuntime(),N=W.NPCRig,inputs=inputFiles(W),hash=file=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex'),inputHashes=Object.fromEntries(inputs.map(file=>[file,hash(file)])),A=await loadArt(W.ASSET_MANIFEST);
 const actor=(c,x,y,h,t,person,action,dir,phase)=>{const p=N.pose(x,y,h,t,poseOptions(person,action,dir,phase));c.fillStyle='#173d7815';c.beginPath();c.ellipse(x,y+1,h*.17,h*.035,0,0,Math.PI*2);c.fill();N.draw(c,A,p);return p;};
 for(const action of ['idle','walk','run']){
  const cv=createCanvas(1400,2100),c=cv.getContext('2d');bg(c,1400,2100);text(c,'伙伴 V13 · '+({idle:'站姿与新服装',walk:'八方向行走',run:'八方向跑步'}[action]),30,43,28,'#18365d','700');
  people.forEach((p,i)=>text(c,p[1],175+i*350-18,81,19));
  for(let row=0;row<8;row++){const y=305+row*250;text(c,directionNames[row],22,y-175,14,'#608179');for(let col=0;col<4;col++){const x=175+col*350;floor(c,x,y,245);actor(c,x,y,185,2,people[col][0],action,directions[row],.2);}}
  fs.writeFileSync(path.join(qa,`npc-v13-${action}-eight-directions.png`),cv.toBuffer('image/png'));
 }
 for(const action of ['walk','run']){
  const cv=createCanvas(1680,1300),c=cv.getContext('2d');bg(c,1680,1300);text(c,'伙伴 V13 · 侧面'+(action==='walk'?'走路':'跑步')+'关键姿势',28,41,27,'#18365d','700');
  for(let row=0;row<4;row++){const y=350+row*300;text(c,people[row][1],22,y-235,18);for(let i=0;i<8;i++){const x=105+i*210;floor(c,x,y,155);actor(c,x,y,185,2,people[row][0],action,'E',i/8);text(c,(i/8).toFixed(3),x-20,y+25,13,'#608179');}}
  fs.writeFileSync(path.join(qa,`npc-v13-side-${action}-phases.png`),cv.toBuffer('image/png'));
 }
 {
  const B=makeRuntime(true),oldArt=await loadArt(B.ASSET_MANIFEST),cv=createCanvas(1600,1780),c=cv.getContext('2d');bg(c,1600,1780);
  text(c,'伙伴 V13 · 腰腿连接实绘对照',28,40,28,'#18365d','700');text(c,'青圈：原始髋根＋整体下沉；红点：当前实际裤腿根。阿禾本轮只校准远肩与鞋口。',28,72,16,'#608179');
  const columns=[['V12.2 侧面','E',.2,true,false],['V13 侧面','E',.2,false,false],['V13 后摆 · 髋根叠加','E',.62,false,true],['V13 后斜 · 髋根叠加','NE',.2,false,true]];
  columns.forEach((col,i)=>text(c,col[0],i*400+50,112,17));
  for(let row=0;row<4;row++){const id=people[row][0],y=465+row*420;text(c,people[row][1],20,y-290,18,'#18365d','700');for(let col=0;col<4;col++){
   const [,dir,phase,before,overlay]=columns[col],x=200+col*400,r=before?B.NPCRig:N,art=before?oldArt:A,p=r.pose(x,y,270,2,poseOptions(id,'walk',dir,phase));floor(c,x,y,280);r.draw(c,art,p);
   if(overlay&&p.npc11){for(const chain of p.npc11.chains){const original=p.gait3d.project(chain.leg.hip),expected={x:p.x+original.x*p.scale,y:p.y+(original.y+p.npc11.drop)*p.scale},actual=p.bones['thigh_'+chain.leg.side];c.strokeStyle='#03a6b0';c.lineWidth=2;c.beginPath();c.arc(expected.x,expected.y,7,0,Math.PI*2);c.stroke();c.fillStyle='#e94d61';c.beginPath();c.arc(p.x+actual.x*p.scale,p.y+actual.y*p.scale,2.5,0,Math.PI*2);c.fill();}}
   text(c,'同相位 '+phase.toFixed(2)+' · 270 px',x-70,y+30,13,'#608179');
  }}
  fs.writeFileSync(path.join(qa,'npc-v13-waist-join-comparison.png'),cv.toBuffer('image/png'));
 }
 {
  const cv=createCanvas(1400,1120),c=cv.getContext('2d');bg(c,1400,1120);text(c,'阿禾 V13 · 新服装五向与走跑',28,42,28,'#18365d','700');
  for(let row=0;row<3;row++)for(let i=0;i<5;i++){const action=['idle','walk','run'][row],x=140+i*280,y=360+row*350;floor(c,x,y,220);actor(c,x,y,235,2,'ahe',action,directions[i],.2);text(c,({idle:'站立',walk:'走路',run:'跑步'}[action])+' · '+directionNames[i],x-50,y+28,16);}
  fs.writeFileSync(path.join(qa,'ahe-v13-preserved-actions.png'),cv.toBuffer('image/png'));
 }
 console.log('Contact sheets saved: '+qa);
 if(!process.argv.includes('--video'))return;
 const w=1440,h=820,fps=30,duration=22,cv=createCanvas(w,h),c=cv.getContext('2d'),file=path.join(out,'npc-v13-motion.mp4');
 const encoder=spawn('ffmpeg',['-y','-hide_banner','-loglevel','error','-f','image2pipe','-vcodec','png','-framerate',String(fps),'-i','pipe:0','-an','-c:v','libx264','-preset','fast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',file],{windowsHide:true,stdio:['pipe','ignore','pipe']});let error='';encoder.stderr.on('data',b=>error+=b);const completed=new Promise((resolve,reject)=>{encoder.on('error',reject);encoder.on('close',code=>code===0?resolve():reject(Error(error)));});
 for(let frame=0;frame<duration*fps;frame++){
  const t=frame/fps,section=t<2?'idle':t<10?'walk':t<18?'run':t<20?'slow':'small',action=section==='idle'?'idle':section==='run'?'run':section==='small'?'run':'walk';
  const index=section==='walk'?Math.min(7,Math.floor(t-2)):section==='run'?Math.min(7,Math.floor(t-10)):section==='idle'?1:2,dir=directions[index],height=section==='small'?75:240;
  const local=section==='slow'?2+(t-18)*.25:t+2;
  bg(c,w,h);text(c,'星讯未来街 · 伙伴动作',50,60,32,'#18365d','700');
  const label=section==='idle'?'四位伙伴 · 自然站姿':section==='walk'?'走路 · '+directionNames[index]:section==='run'?'跑步 · '+directionNames[index]:section==='slow'?'侧面换步 · ¼ 慢放':'回到游戏大小 · 75 px';
  text(c,label,50,104,22,'#608179');c.strokeStyle='#c8d9d3';c.beginPath();c.moveTo(50,135);c.lineTo(1390,135);c.stroke();
  for(let i=0;i<4;i++){const x=180+i*360,y=490;floor(c,x,y,270);actor(c,x,y,height,local,people[i][0],action,dir);text(c,people[i][1],x-29,552,27,'#18365d','700');text(c,people[i][2],x-103,586,17,'#608179');
   if(section!=='small'){const p=N.pose(x,707,75,local,poseOptions(people[i][0],action,dir));N.draw(c,A,p);}
  }
  text(c,section==='small'?'同一套动作，回到街上的尺寸。':'上方放大观察 · 下方为游戏尺寸',50,773,16,'#608179');
  c.fillStyle='#dce5dc';c.fillRect(50,792,1340,3);c.fillStyle='#149f9c';c.fillRect(50,792,1340*(frame+1)/(duration*fps),3);
  if(!encoder.stdin.write(await cv.encode('png')))await once(encoder.stdin,'drain');
  if(frame%150===0)console.log(`video ${frame}/${duration*fps}`);
 }
 encoder.stdin.end();await completed;console.log(file);
 fs.writeFileSync(path.join(out,'render-manifest.json'),JSON.stringify({createdAt:new Date().toISOString(),rigVersion:N.version,file:'npc-v13-motion.mp4',duration,width:w,height:h,fps,inputHashes,unchangedInputs:Object.fromEntries(inputs.map(file=>[file,inputHashes[file]===hash(file)])),source:'Normal NPCRig.pose and NPCRig.draw; no alternate visual renderer.',timeline:[{from:0,to:2,action:'idle',view:'SE'},{from:2,to:10,action:'walk',views:directions},{from:10,to:18,action:'run',views:directions},{from:18,to:20,action:'walk',view:'E',speed:.25},{from:20,to:22,action:'run',view:'E',height:75}]},null,2));
 await reviewVideo(out);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();



