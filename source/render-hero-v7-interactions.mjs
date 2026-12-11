import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import {createRequire} from 'node:module';import {fileURLToPath} from 'node:url';import {spawn} from 'node:child_process';import {once} from 'node:events';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),out=path.join(root,'work/hero-v7/renders');fs.mkdirSync(out,{recursive:true});
const {createCanvas,Image,GlobalFonts}=createRequire(import.meta.url)('@napi-rs/canvas');GlobalFonts.registerFromPath('C:/Windows/Fonts/msyh.ttc','YaHei');
const context={window:{},console};vm.createContext(context);for(const f of ['assets/manifest.js','source/rig-v32-reference.js','source/rig.js']){if(f==='source/rig.js')context.window.PreviousRig=context.window.HeroRig;vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),context);}
const H=context.window.HeroRig,A={};for(const [key,m]of Object.entries(context.window.ASSET_MANIFEST).filter(([k])=>/^rig_hero7_/.test(k))){const im=new Image();im.src=fs.readFileSync(path.join(root,m.src));await im.decode();A[key]=im;}
const views=['S','SE','E','NE','N'];
function actor(c,x,y,h,t,mode,dir,phase){const p=H.pose(x,y,h,t,{direction:dir,walk:['walk','run'].includes(mode),gait:mode==='run'?'run':'walk',mode,phase});H.draw(c,A,p);return p;}
function label(c,s,x,y,size=20){c.font=`${size}px YaHei`;c.fillStyle='#1e4057';c.fillText(s,x,y);}
function save(cv,name){fs.writeFileSync(path.join(out,name),cv.toBuffer('image/png'));}
const cv=createCanvas(1600,1230),c=cv.getContext('2d');c.fillStyle='#f7f5eb';c.fillRect(0,0,1600,1230);label(c,'V7 · 原稿零姿势 / 同一角色行走 / 同一角色跑步',30,40,26);
for(let row=0;row<3;row++)for(let i=0;i<5;i++){const dir=views[i],mode=['idle','read','wave'][row];actor(c,160+i*320,400+row*390,320,2,mode,dir,.2);label(c,mode+' · '+dir,100+i*320,425+row*390);}
save(cv,'hero-v7-zero-vs-parts.png');
const grid=createCanvas(1600,1020),g=grid.getContext('2d');g.fillStyle='#f7f5eb';g.fillRect(0,0,1600,1020);label(g,'V7 · 侧面逐帧 / 低幅走动与跑步',25,35,25);
for(let row=0;row<2;row++)for(let i=0;i<8;i++){const phase=i/8,mode=row?'run':'walk';actor(g,100+i*200,470+row*480,300,2,mode,'E',phase);label(g,phase.toFixed(3),60+i*200,500+row*480,16);}
save(grid,'hero-v7-side-phases.png');
if(process.argv.includes('--video')){
 const w=1440,h=860,fps=30,duration=10,video=createCanvas(w,h),ctx=video.getContext('2d'),file=path.join(out,'hero-v7-motion.mp4');
 const enc=spawn('ffmpeg',['-y','-hide_banner','-loglevel','error','-f','image2pipe','-vcodec','png','-framerate',String(fps),'-i','pipe:0','-an','-c:v','libx264','-preset','fast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',file],{windowsHide:true,stdio:['pipe','ignore','pipe']});let err='';enc.stderr.on('data',b=>err+=b);const done=new Promise((r,j)=>{enc.on('error',j);enc.on('close',v=>v===0?r():j(Error(err)));});
 for(let f=0;f<duration*fps;f++){const t=f/fps,mode=t<2?'idle':t<6?'walk':'run',local=t<2?t:t<6?t-2:t-6;ctx.fillStyle='#f7f5eb';ctx.fillRect(0,0,w,h);label(ctx,'主角 V7 · 原稿零姿势与收敛动作',30,48,30);label(ctx,mode==='idle'?'零姿势':mode==='walk'?'行走 · 正常速度':'跑步 · 正常速度',30,85,20);for(let i=0;i<5;i++){actor(ctx,144+i*288,575,370,local,mode,views[i]);label(ctx,views[i],128+i*288,620,22);actor(ctx,144+i*288,790,100,local,mode,views[i]);}if(!enc.stdin.write(await video.encode('png')))await once(enc.stdin,'drain');}enc.stdin.end();await done;console.log(file);
}
console.log(out);
