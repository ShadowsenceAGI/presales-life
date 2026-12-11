/** Reproducible V6 review boards + 12 s actual-rig movie. No generated animation.
 * node source/render-hero-v6.mjs [--stills-only | --video-only | --travel-only]
 * PNG frames stream directly into ffmpeg; only six review snapshots are retained.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {createHash} from 'node:crypto';

const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out=path.join(root,'work/hero-v6/renders');fs.mkdirSync(out,{recursive:true});
const {createCanvas,Image,GlobalFonts}=createRequire(import.meta.url)('@napi-rs/canvas');
GlobalFonts.registerFromPath('C:/Windows/Fonts/msyh.ttc','YaHei');
const sources=['assets/manifest.js','source/rig-v32-reference.js','source/rig.js'];
const context={window:{},console};vm.createContext(context);
for(const file of sources){if(file==='source/rig.js')context.window.PreviousRig=context.window.HeroRig;vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context,{filename:file});}
const H=context.window.HeroRig,A={};
for(const [key,meta]of Object.entries(context.window.ASSET_MANIFEST).filter(([key])=>/^(dir_|rig_)/.test(key))){const im=new Image();im.src=fs.readFileSync(path.join(root,meta.src));await im.decode();A[key]=im;}
if(!H.getProfile('hero').heroV6||!A.rig_hero6_body_SE)throw Error('V6 rig and textured assets are required; refusing to label an older render V6.');
const colors={paper:'#f7f5ed',ink:'#173a5c',muted:'#69817e',line:'#d2ded7',cyan:'#177e85',orange:'#dd7a28'};
const views=['S','SE','E','NE','N'],viewNames={S:'正面',SE:'前斜',E:'侧面',NE:'后斜',N:'背面',NW:'后斜·左',W:'侧面·左',SW:'前斜·左'};
const outputs=[],sourceHashes=Object.fromEntries(sources.map(file=>[file,createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex')]));
function label(c,text,x,y,size=20,color=colors.ink,align='left',weight='normal'){c.font=`${weight} ${size}px YaHei`;c.fillStyle=color;c.textAlign=align;c.fillText(text,x,y);}
function line(c,x1,y1,x2,y2,color=colors.line,width=1){c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=width;c.stroke();}
function paper(w,h,title,subtitle){const cv=createCanvas(w,h),c=cv.getContext('2d');c.fillStyle=colors.paper;c.fillRect(0,0,w,h);label(c,title,36,52,29,colors.ink,'left','bold');if(subtitle)label(c,subtitle,36,84,17,colors.muted);return {cv,c};}
function pose(x,y,h,t,action,direction,phase){return H.pose(x,y,h,t,{direction,walk:['walk','run'].includes(action),gait:action==='run'?'run':'walk',mode:action,phase});}
function actor(c,x,y,h,t,action,direction,phase){return H.draw(c,A,pose(x,y,h,t,action,direction,phase));}
const bounds={};
for(const direction of H.directions){const cv=createCanvas(400,340),c=cv.getContext('2d');actor(c,200,300,185,0,'idle',direction,0);const d=c.getImageData(0,0,400,340).data;let minX=400,minY=340,maxX=0,maxY=0;for(let y=0;y<340;y++)for(let x=0;x<400;x++)if(d[(y*400+x)*4+3]>127){minX=Math.min(x,minX);minY=Math.min(y,minY);maxX=Math.max(x,maxX);maxY=Math.max(y,maxY);}bounds[direction]={minX,minY,maxX,maxY,height:maxY-minY+1,rootToBottom:maxY-300};}
function sameHeight(c,x,bottom,visibleHeight,direction){const q=bounds[direction],scale=visibleHeight/q.height;actor(c,x,bottom-q.rootToBottom*scale,185*scale,0,'idle',direction,0);}
function ground(c,x,y,width){line(c,x-width/2,y,x+width/2,y,'#a9c4b7',1.5);}
function save(cv,name){fs.writeFileSync(path.join(out,name),cv.toBuffer('image/png'));outputs.push(name);}

if(!process.argv.includes('--video-only')&&!process.argv.includes('--travel-only')){
 // Normalize the reference PNG decoder input only; its pixels are not retouched.
 // This RGB PNG is readable in browsers/ffmpeg but rejected by the bundled Skia.
 const referenceFile=path.join(root,'assets/hero-v5/hero-five-view-design.png');
 const decoded=spawnSync(process.env.FFMPEG_PATH||'ffmpeg',['-v','error','-i',referenceFile,'-frames:v','1','-f','image2pipe','-vcodec','png','-pix_fmt','rgba','pipe:1'],{windowsHide:true,maxBuffer:20*1024*1024});
 if(decoded.status!==0)throw Error('Reference PNG decoding failed: '+decoded.stderr.toString());
 const design=new Image();design.src=decoded.stdout;await design.decode();
 const board=paper(1600,1110,'主角 V6 · 五向设计与实际运行对照','上排：设计原稿 ｜ 下排：实时骨架渲染 ｜ 统一可见身高 370 px，保持各自宽高比例');
 const boxes=[[20,342],[363,678],[717,1020],[1055,1378],[1428,1740]],xs=[180,490,800,1110,1420];
 label(board.c,'设计原稿',36,125,19,colors.cyan,'left','bold');
 for(let i=0;i<5;i++){const [left,right]=boxes[i],w=(right-left)/635*370;board.c.drawImage(design,left,140,right-left,635,xs[i]-w/2,151,w,370);label(board.c,`${viewNames[views[i]]} · ${views[i]}`,xs[i],555,21,colors.ink,'center','bold');}
 line(board.c,36,588,1564,588);label(board.c,'实际运行渲染',36,625,19,colors.cyan,'left','bold');
 for(let i=0;i<5;i++){ground(board.c,xs[i],1034,240);sameHeight(board.c,xs[i],1034,370,views[i]);label(board.c,viewNames[views[i]],xs[i],1072,20,colors.ink,'center');}
 save(board.cv,'hero-v6-design-vs-runtime.png');

 const phases=[.10,.35,.60,.85],close=paper(1600,1900,'主角 V6 · 走跑关节近景','实际运行渲染 ｜ 固定相位 0.10 / 0.35 / 0.60 / 0.85 ｜ 角色绘制高度 370 px');
 const rows=[['walk','E','行走 · 侧面'],['walk','NE','行走 · 后斜'],['run','E','跑步 · 侧面'],['run','NE','跑步 · 后斜']];
 for(let r=0;r<rows.length;r++){const [action,direction,title]=rows[r],top=110+r*440,bottom=top+375;label(close.c,title,35,top+13,21,colors.cyan,'left','bold');for(let i=0;i<4;i++){const x=200+400*i;ground(close.c,x,bottom+4,270);actor(close.c,x,bottom,370,phases[i]*H.period(action),action,direction,phases[i]);label(close.c,`相位 ${phases[i].toFixed(2)}`,x,bottom+40,19,colors.muted,'center');}if(r<3)line(close.c,36,top+425,1564,top+425);}
 save(close.cv,'hero-v6-gait-closeups.png');
}

let videoMetadata;
if(!process.argv.includes('--stills-only')&&!process.argv.includes('--travel-only')){
 const W=1600,HT=1000,FPS=30,DURATION=12,cv=createCanvas(W,HT),c=cv.getContext('2d'),movie=path.join(out,'hero-v6-actual-motion-12s.mp4');
 const ffmpeg=process.env.FFMPEG_PATH||'ffmpeg',ffprobe=process.env.FFPROBE_PATH||'ffprobe';
 const enc=spawn(ffmpeg,['-y','-hide_banner','-loglevel','warning','-f','image2pipe','-vcodec','png','-framerate',String(FPS),'-i','pipe:0','-an','-c:v','libx264','-preset','medium','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',movie],{windowsHide:true,stdio:['pipe','ignore','pipe']});
 let errorLog='';enc.stderr.on('data',chunk=>{errorLog=(errorLog+chunk).slice(-8000)});const completion=new Promise((resolve,reject)=>{enc.on('error',reject);enc.on('close',code=>code===0?resolve():reject(Error(`ffmpeg exited ${code}: ${errorLog}`)));});
 enc.stdin.on('error',()=>{});
 const snapshots=new Set([0,90,135,225,285,345]);
 function frame(t){
  c.fillStyle=colors.paper;c.fillRect(0,0,W,HT);label(c,'主角 V6',40,58,35,colors.ink,'left','bold');label(c,'实际运行渲染 · 正常速度 1×',40,91,20,colors.muted);label(c,`${t.toFixed(1)} / 12.0 秒`,1560,58,21,colors.muted,'right');
  let action,direction,local,title;
  if(t<3){action='idle';direction=H.directions[Math.min(7,Math.floor(t/.375))];local=t;title='站立与八方向转身';}
  else if(t<7.5){action='walk';local=t-3;direction=['SE','E','NE'][Math.min(2,Math.floor(local/1.5))];title='行走 · '+viewNames[direction];}
  else{action='run';local=t-7.5;direction=['SE','E','NE'][Math.min(2,Math.floor(local/1.5))];title='跑步 · '+viewNames[direction];}
  const phase=action==='idle'?0:local/H.period(action),baseY=655;
  // One fixed render scale across directions; no per-frame reframing or pose retiming.
  const renderHeight=400*185/bounds.SE.height;
  ground(c,510,baseY,610);actor(c,510,baseY,renderHeight,t,action,direction,phase);
  label(c,title,945,225,31,colors.ink,'left','bold');label(c,'同一主角 · 同一套实时贴图与骨架',945,268,20,colors.muted);
  const descriptions=action==='idle'?['检查头身比例、肩部遮挡','观察背包与肩带的方向变化']:action==='walk'?['落脚 → 承重 → 经过 → 离地','观察膝部伸展与手臂反向摆动']:['接触 → 压低 → 蹬地 → 腾空','观察收腿、前摆与手肘延迟'];
  descriptions.forEach((text,i)=>label(c,text,945,338+i*42,23,colors.ink));
  label(c,'原地观察，保留场景中的正常动作节奏',945,480,18,colors.muted);
  line(c,40,716,1560,716);label(c,'八方向同步观察',40,752,21,colors.cyan,'left','bold');
  for(let i=0;i<8;i++){const d=H.directions[i],x=105+i*198;ground(c,x,937,150);actor(c,x,937,132,t,action,d,phase);label(c,d,x,971,18,d===direction?colors.orange:colors.muted,'center',d===direction?'bold':'normal');}
  c.fillStyle=colors.cyan;c.fillRect(40,989,1520*(t/DURATION),4);
 }
 for(let i=0;i<FPS*DURATION;i++){frame(i/FPS);const png=await cv.encode('png');if(snapshots.has(i))save(cv,`hero-v6-video-frame-${String(i).padStart(3,'0')}.png`);if(!enc.stdin.write(png))await once(enc.stdin,'drain');}
 enc.stdin.end();await completion;outputs.push(path.basename(movie));
 const probe=spawnSync(ffprobe,['-v','error','-show_entries','format=duration,size:stream=codec_name,width,height,r_frame_rate,nb_frames,codec_type','-of','json',movie],{windowsHide:true,encoding:'utf8'});
 if(probe.status!==0)throw Error('ffprobe failed: '+probe.stderr);videoMetadata=JSON.parse(probe.stdout);
 const video=videoMetadata.streams.find(x=>x.codec_type==='video');if(!video||Number(video.nb_frames)!==360||Math.abs(Number(videoMetadata.format.duration)-12)>.05||videoMetadata.streams.some(x=>x.codec_type==='audio'))throw Error('Unexpected video duration/frame count/audio');
 fs.writeFileSync(path.join(out,'hero-v6-video-probe.json'),JSON.stringify(videoMetadata,null,2));
}
let travelMetadata;
if(!process.argv.includes('--stills-only')){
 const W=1920,HT=820,FPS=30,DURATION=8,cv=createCanvas(W,HT),c=cv.getContext('2d');
 const movie=path.join(out,'hero-v6-ground-travel-8s.mp4'),ffmpeg=process.env.FFMPEG_PATH||'ffmpeg',ffprobe=process.env.FFPROBE_PATH||'ffprobe';
 const enc=spawn(ffmpeg,['-y','-hide_banner','-loglevel','warning','-f','image2pipe','-vcodec','png','-framerate',String(FPS),'-i','pipe:0','-an','-c:v','libx264','-preset','medium','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',movie],{windowsHide:true,stdio:['pipe','ignore','pipe']});
 let errorLog='';enc.stderr.on('data',chunk=>{errorLog=(errorLog+chunk).slice(-8000)});const completion=new Promise((resolve,reject)=>{enc.on('error',reject);enc.on('close',code=>code===0?resolve():reject(Error(`ffmpeg travel render exited ${code}: ${errorLog}`)));});enc.stdin.on('error',()=>{});
 const snapshots=new Set([0,30,60,90,120,150,180,210,239]);
 const contactSheet=paper(1440,740,'主角 V6 · 固定镜头连续帧','实际位移裁片；每行使用相同裁切位置，保留人物与地面刻线的相对移动');
 const contactFrames={walk:[0,4,8,12,16,20],run:[120,122,125,127,130,132]};
 label(contactSheet.c,'行走 · 覆盖一个完整步态循环',18,116,20,colors.cyan,'left','bold');
 label(contactSheet.c,'跑步 · 覆盖一个完整步态循环',18,425,20,colors.cyan,'left','bold');
 const panels=[{left:40,width:900,height:185,label:'185 px · 放大观察'},{left:980,width:900,height:75,label:'75 px · 游戏内尺寸'}];
 const last=[null,null],samples=[],metrics=panels.map(p=>({height:p.height,maxSupportFootSlip:0,maxClockError:0,plantedSamples:0}));
 function travelPose(panel,t){
  const gait=t<4?'walk':'run',local=t<4?t:t-4,spec=H.gaits[gait],scale=panel.height/185;
  const speed=spec.stride*spec.cycles*scale,distance=speed*local,origin=panel.left+80,y=495,heading=Math.PI/2;
  // A straight steady-speed route in actual scene pixels. No camera panning,
  // speed-up, root-only translation, or independent wall-clock limb phase.
  const route={character:'hero',distance,anatomicalDistance:distance,phaseOffset:0,startAnatomicalDistance:0,startAge:Infinity,stopAge:0,
   heading,vx:1,vy:0,atAnatomical:q=>({x:origin+q,y,heading}),headingAtAnatomical:()=>heading};
  const p=H.pose(origin+distance,y,panel.height,t,{walk:true,gait,route,mode:gait});
  return {p,gait,local,speed,distance,origin};
 }
 function frame(t,index){
  c.fillStyle=colors.paper;c.fillRect(0,0,W,HT);label(c,'主角 V6 · 实际位移与落脚观察',40,55,32,colors.ink,'left','bold');
  label(c,'E 侧面 · 正常速度 1× · 0–4 秒行走，4–8 秒回到起点跑步',40,91,21,colors.muted);label(c,`${t.toFixed(1)} / 8.0 秒`,1880,55,21,colors.muted,'right');
  const gait=t<4?'walk':'run';label(c,gait==='walk'?'行走':'跑步',40,150,29,colors.cyan,'left','bold');
  if(t>=4&&t<4.55)label(c,'切换测试：已回到起点',240,149,21,colors.orange);
  for(let j=0;j<panels.length;j++){
   const panel=panels[j],state=travelPose(panel,t),{p,origin,speed,distance}=state,floor=p.y;
   label(c,panel.label,panel.left+20,207,24,colors.ink,'left','bold');
   label(c,`位移 ${speed.toFixed(1)} px / 秒`,panel.left+20,244,19,colors.muted);
   // All floor marks remain fixed in world pixels. The two panes use the
   // same 50 px spacing; the 75 px hero is not enlarged for presentation.
   c.save();c.beginPath();c.rect(panel.left,270,panel.width,315);c.clip();
   for(let x=origin;x<panel.left+panel.width;x+=50){line(c,x,280,x,535,'#e4e7df',1);line(c,x,535,x,547,'#9fb6ad',1);if((x-origin)%100===0)label(c,String(x-origin),x,574,17,colors.muted,'center');}
   line(c,panel.left,535,panel.left+panel.width,535,'#9fb6ad',1.5);
   // Perspective separates the two feet by a few pixels. These are their
   // two ground rails, not an artificial common baseline that erases depth.
   const footDepth=H.getProfile('hero').hip*.5*panel.height/185;
   line(c,panel.left,floor-footDepth,panel.left+panel.width,floor-footDepth,'#d9e2d9',1);
   line(c,panel.left,floor+footDepth,panel.left+panel.width,floor+footDepth,'#d9e2d9',1);
   H.draw(c,A,p);
   for(const f of p.contacts)if(f.planted){line(c,f.sole.x-5,f.sole.y+2,f.sole.x+5,f.sole.y+2,colors.cyan,2);}
   c.restore();
   label(c,`已前进 ${distance.toFixed(1)} px`,panel.left+20,632,22,colors.ink);
   label(c,`每完整步态循环前进 ${(H.gaits[gait].stride*panel.height/185).toFixed(1)} px`,panel.left+20,669,19,colors.muted);
   const prev=last[j];if(prev&&prev.gait===gait){
    metrics[j].maxClockError=Math.max(metrics[j].maxClockError,Math.abs(distance-prev.distance-(p.gait3d.phase-prev.p.gait3d.phase)*H.gaits[gait].stride*panel.height/185));
    for(let k=0;k<2;k++){const f=p.contacts[k],old=prev.p.contacts[k];if(f.planted&&old.planted&&Math.floor(p.gait3d.phase+k*.5)===Math.floor(prev.p.gait3d.phase+k*.5)){metrics[j].maxSupportFootSlip=Math.max(metrics[j].maxSupportFootSlip,Math.hypot(f.sole.x-old.sole.x,f.sole.y-old.sole.y));metrics[j].plantedSamples++;}}
   }
   last[j]=state;if(snapshots.has(index))samples.push({frame:index,time:t,height:panel.height,gait,x:p.x,y:p.y,distance,speed,phase:p.gait3d.phase,contacts:p.contacts.map(f=>({planted:f.planted,sole:f.sole}))});
  }
  line(c,960,185,960,700,colors.line);line(c,40,722,1880,722,colors.line);label(c,'地面刻线固定为 50 px；青色短线标出正在承重的脚底。镜头保持不动。',40,768,21,colors.muted);
  c.fillStyle=colors.cyan;c.fillRect(40,809,1840*t/DURATION,4);
 }
 for(let i=0;i<FPS*DURATION;i++){frame(i/FPS,i);for(const [gait,list]of Object.entries(contactFrames)){const slot=list.indexOf(i);if(slot>=0){const top=gait==='walk'?125:434;contactSheet.c.drawImage(cv,55,280,240,255,slot*240,top,240,255);label(contactSheet.c,`${(i/FPS).toFixed(3)} 秒`,slot*240+120,top+278,17,colors.muted,'center');}}const png=await cv.encode('png');if(snapshots.has(i))save(cv,`hero-v6-travel-frame-${String(i).padStart(3,'0')}.png`);if(!enc.stdin.write(png))await once(enc.stdin,'drain');}
 save(contactSheet.cv,'hero-v6-travel-contact-sheet.png');
 enc.stdin.end();await completion;outputs.push(path.basename(movie));
 const probe=spawnSync(ffprobe,['-v','error','-show_entries','format=duration,size:stream=codec_name,width,height,r_frame_rate,nb_frames,codec_type','-of','json',movie],{windowsHide:true,encoding:'utf8'});
 if(probe.status!==0)throw Error('Travel ffprobe failed: '+probe.stderr);travelMetadata=JSON.parse(probe.stdout);const video=travelMetadata.streams.find(v=>v.codec_type==='video');
 if(!video||Number(video.nb_frames)!==240||Math.abs(Number(travelMetadata.format.duration)-8)>.05||travelMetadata.streams.some(x=>x.codec_type==='audio'))throw Error('Unexpected travel movie duration/frame count/audio');
 if(metrics.some(m=>m.maxSupportFootSlip>1e-6||m.maxClockError>1e-6))throw Error('The travel preview has broken ground contacts or distance-clock coupling.');
 fs.writeFileSync(path.join(out,'hero-v6-ground-travel-probe.json'),JSON.stringify(travelMetadata,null,2));
 fs.writeFileSync(path.join(out,'hero-v6-ground-travel-report.json'),JSON.stringify({rigVersion:H.version,sourceHashes,renderedAt:new Date().toISOString(),metrics,samples,video:travelMetadata,note:'Actual E-direction steady-speed routes. Geometry/contacts checked separately from subjective visual quality; both sizes draw at 1:1 output pixels. Root resets only at the labelled 4 s gait switch.'},null,2));
}
const report={renderedAt:new Date().toISOString(),rigVersion:H.version,sourceHashes,bounds,outputs,video:videoMetadata,travelVideo:travelMetadata,note:'All runtime images and movie frames call the same current HeroRig.pose/draw. Design comparison crops are reference only. Render again after final rig edits.'};
fs.writeFileSync(path.join(out,'hero-v6-render-report.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({out,rigVersion:H.version,outputs,video:videoMetadata,travelVideo:travelMetadata},null,2));
