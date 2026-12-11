import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import {createRequire} from 'node:module';import {fileURLToPath} from 'node:url';import {spawn} from 'node:child_process';import {once} from 'node:events';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),out=path.join(root,'work/hero-v12/renders');fs.mkdirSync(out,{recursive:true});
const {createCanvas,Image,GlobalFonts}=createRequire(import.meta.url)('@napi-rs/canvas');GlobalFonts.registerFromPath('C:/Windows/Fonts/msyh.ttc','YaHei');
function runtime(baseline=false){const box={window:{},console};vm.createContext(box);for(const f of [baseline?'work/hero-v12/baseline/assets/manifest.js':'assets/manifest.js','source/rig-v32-reference.js',baseline?'work/hero-v12/baseline/source/rig.js':'source/rig.js']){if(f.endsWith('/rig.js'))box.window.PreviousRig=box.window.HeroRig;vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),box,{filename:f});}return box.window;}
const W=runtime(),B=runtime(true),H=W.HeroRig,A={};
for(const [key,m]of Object.entries(W.ASSET_MANIFEST).filter(([k])=>/^rig_hero(?:[789]|10|11|12)_/.test(k))){const im=new Image();im.src=fs.readFileSync(path.join(root,m.src));await im.decode();A[key]=im;}
const refBox={window:{},console};vm.createContext(refBox);for(const f of ['assets/cast-b/manifest.js','source/cast-b-rig.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),refBox,{filename:f});
const C=refBox.window.CAST_B,N=refBox.window.CastBRig,CA={},keys=new Set();
function collect(o){if(!o||typeof o!=='object')return;if(o.key)keys.add(o.key);for(const v of Object.values(o))collect(v);}collect(C.characters.xuan.assets);
for(const key of keys){const m=C.images[key];if(!m)continue;const im=new Image();try{im.src=fs.readFileSync(path.join(root,m.src));await im.decode();}catch(error){const sharp=createRequire(import.meta.url)('sharp');im.src=await sharp(path.join(root,m.src)).png().toBuffer();await im.decode();console.log('Normalized decoder input: '+m.src);}CA[key]=im;}
const dirs=['S','SE','E','NE','N','NW','W','SW'],names=['正面','右前','右侧','右后','背面','左后','左侧','左前'];
function label(c,s,x,y,size=22){c.font=`${size}px YaHei`;c.fillStyle='#1e4057';c.textAlign='left';c.fillText(s,x,y);}
function actor(c,R,assets,x,y,h,action,dir,phase){const p=R.pose(x,y,h,2,{...(R===N?{npc:'xuan'}:{}),direction:dir,walk:['walk','run'].includes(action),gait:action==='run'?'run':'walk',mode:['walk','run'].includes(action)?'idle':action,...(phase===undefined?{}:{phase})});c.fillStyle='#163d7810';c.beginPath();c.ellipse(x,y+2,h*.14,h*.025,0,0,Math.PI*2);c.fill();R.draw(c,assets,p);return p;}
function canvas(w,h){const cv=createCanvas(w,h),c=cv.getContext('2d');c.fillStyle='#f7f5eb';c.fillRect(0,0,w,h);return[cv,c];}
function save(cv,name){fs.writeFileSync(path.join(out,name+'.png'),cv.toBuffer('image/png'));}
// Cycle samples match the approximately 60 Hz cache used by the NPC viewer.
// Render each actual runtime pose once; the 60 fps video reuses its pixels.
const videoFrames=new Map();
function videoActor(c,x,y,h,action,dir,phase){const count=Math.round(H.period(action)*60),frame=Math.floor(((phase%1+1)%1)*count)%count,key=[h,action,dir,frame].join('/');let tile=videoFrames.get(key);if(!tile){tile=createCanvas(360,400);actor(tile.getContext('2d'),H,A,180,360,h,action,dir,frame/count);videoFrames.set(key,tile);}c.drawImage(tile,x-180,y-360);}
if(!process.argv.includes('--video-only')){
 for(const action of ['walk','run']){
  const[cv,c]=canvas(1600,1320);label(c,`V12 · ${action==='run'?'跑步':'走路'} / 八方向 · 同相位`,30,40,28);
  for(let i=0;i<8;i++){const x=200+(i%4)*400,y=535+Math.floor(i/4)*620;actor(c,H,A,x,y,370,action,dirs[i],.12);label(c,names[i],x-35,y+43,23);actor(c,H,A,x,y+150,75,action,dirs[i],.12);}save(cv,'hero-v12-'+action+'-eight');
 }
 for(const view of ['E','SE','NE','S','N']){
  const[cv,c]=canvas(2000,1300);label(c,`V11 / V12 / 许安参考 · ${view} 跑步逐帧（身份原画保留）`,30,40,28);
  for(let row=0;row<3;row++){label(c,['原主角 V11','新主角 V12','参考许安'][row],20,90+row*400,24);for(let j=0;j<8;j++){const x=125+j*250,y=410+row*400,phase=j/8;actor(c,[B.HeroRig,H,N][row],row===2?CA:A,x,y,290,'run',view,phase);label(c,phase.toFixed(3),x-30,y+31,17);}}save(cv,'compare-run-'+view);
 }
}
if(process.argv.includes('--video')||process.argv.includes('--video-only')){
 const w=1440,h=980,fps=60,duration=20,[cv,c]=canvas(w,h),file=path.join(out,'hero-v12-motion.mp4');
 const enc=spawn('ffmpeg',['-y','-hide_banner','-loglevel','error','-f','image2pipe','-vcodec','png','-framerate',String(fps),'-i','pipe:0','-an','-c:v','libx264','-preset','fast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',file],{windowsHide:true,stdio:['pipe','ignore','pipe']});let err='';enc.stderr.on('data',b=>err+=b);const done=new Promise((res,rej)=>{enc.on('error',rej);enc.on('close',n=>n===0?res():rej(Error(err)));});
 for(let f=0;f<duration*fps;f++){
  const t=f/fps,action=t<5?'walk':'run',slow=t>=10&&t<16,small=t>=16,tt=t<5?t:t<10?t-5:t<16?(t-10)*.25:t-16;
  c.fillStyle='#f7f5eb';c.fillRect(0,0,w,h);label(c,'主角 V12 · 统一骨架与八方向走跑',30,44,28);label(c,small?'场景尺寸 75 px':slow?'跑步 · ¼ 慢放':action==='walk'?'走路 · 正常速度':'跑步 · 正常速度',30,80,21);
  for(let i=0;i<8;i++){const x=180+(i%4)*360,y=475+Math.floor(i/4)*430;c.strokeStyle='#c9d9cf';c.beginPath();c.moveTo(x-115,y+4);c.lineTo(x+115,y+4);c.stroke();videoActor(c,x,y,small?75:285,action,dirs[i],tt/(H.period(action)));label(c,names[i],x-28,y+42,20);}
  if(!enc.stdin.write(await cv.encode('png')))await once(enc.stdin,'drain');if(f%120===0)console.log('Video frames '+f+'/'+(duration*fps));
 }enc.stdin.end();await done;
 const dest=path.join(root,'exports/hero-v12');fs.mkdirSync(dest,{recursive:true});fs.copyFileSync(file,path.join(dest,'hero-v12-motion.mp4'));
 const r=spawn('ffmpeg',['-y','-hide_banner','-loglevel','error','-i',file,'-vf','scale=1280:-2','-c:v','libx264','-profile:v','baseline','-level','3.2','-preset','fast','-crf','22','-g','60','-bf','0','-pix_fmt','yuv420p','-movflags','+faststart','-an',path.join(dest,'hero-v12-motion-review.mp4')],{windowsHide:true,stdio:['ignore','ignore','pipe']});let er='';r.stderr.on('data',b=>er+=b);const[code]=await once(r,'close');if(code!==0)throw Error(er);
 console.log('Video rendered: '+file);
}
console.log(JSON.stringify({rig:H.version,reference:N.version,output:out}));
