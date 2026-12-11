import fs from 'node:fs';import vm from 'node:vm';import {createRequire} from 'node:module';import {spawn} from 'node:child_process';import {once} from 'node:events';
const {createCanvas,Image,GlobalFonts}=createRequire(import.meta.url)('@napi-rs/canvas');
GlobalFonts.registerFromPath('C:/Windows/Fonts/msyh.ttc','YaHei');
const out='work/hero-v13/renders';fs.mkdirSync(out,{recursive:true});
function runtime(baseline=false){const b={window:{},console};vm.createContext(b);for(const f of [baseline?'work/hero-v13/baseline/assets/manifest.js':'assets/manifest.js','source/rig-v32-reference.js',baseline?'work/hero-v13/baseline/source/rig.js':'source/rig.js']){if(f.endsWith('/rig.js'))b.window.PreviousRig=b.window.HeroRig;vm.runInContext(fs.readFileSync(f,'utf8'),b);}return b.window;}
const W=runtime(),B=runtime(true),A={};for(const[k,m]of Object.entries(W.ASSET_MANIFEST).filter(([k])=>/^rig_hero(?:[789]|10|12|13)_/.test(k))){const im=new Image;im.src=fs.readFileSync(m.src);await im.decode();A[k]=im;}
const dirs=['S','SE','E','NE','N','NW','W','SW'];
function cv(w,h){const v=createCanvas(w,h),c=v.getContext('2d');c.fillStyle='#f8f5eb';c.fillRect(0,0,w,h);return[v,c];}
function label(c,s,x,y,z=20){c.fillStyle='#18365d';c.font=z+'px YaHei';c.fillText(s,x,y);}
function actor(c,H,x,y,h,action,dir,phase=.125,t=2){const p=H.pose(x,y,h,t,{direction:dir,walk:['walk','run'].includes(action),gait:action,mode:['walk','run'].includes(action)?'idle':action,phase});H.draw(c,A,p);return p;}
function save(v,name){fs.writeFileSync(out+'/'+name+'.png',v.toBuffer('image/png'));}
if(!process.argv.includes('--video-only')){
 const[v,c]=cv(1800,1200);for(let row=0;row<3;row++)for(let col=0;col<6;col++){const dir=['S','SE','E','NE','N','NW'][col],action=['run','walk','read'][row];label(c,action+' '+dir,70+col*300,30+row*390);actor(c,W.HeroRig,150+col*300,370+row*390,300,action,dir);}save(v,'current-contact');
 for(const action of ['run','walk','read'])for(const direction of ['S','SE','NE']){
  const[v,c]=cv(2000,920);label(c,action+' / '+direction+' · V12 上 / V13 下 · 完整周期',25,30,25);
  for(let row=0;row<2;row++)for(let col=0;col<8;col++){actor(c,row?W.HeroRig:B.HeroRig,125+250*col,440+450*row,300,action,direction,col/8,action==='read'?col*.63:2);label(c,(col/8).toFixed(3),90+250*col,465+450*row,16);}save(v,'compare-'+action+'-'+direction);
 }
 const[v2,c2]=cv(1600,850);for(let i=0;i<8;i++){const x=100+i*200;label(c2,dirs[i],x-20,32);actor(c2,W.HeroRig,x,360,285,'run',dirs[i]);actor(c2,W.HeroRig,x,510,75,'run',dirs[i]);actor(c2,W.HeroRig,x,835,285,'read',dirs[i],.125,3.1);}save(v2,'eight-directions');
}
if(process.argv.includes('--video')||process.argv.includes('--video-only')){
 const fps=60,duration=22,[v,c]=cv(1280,850),file='exports/hero-v13/hero-v13-review.mp4';fs.mkdirSync('exports/hero-v13',{recursive:true});
 const enc=spawn('ffmpeg',['-y','-hide_banner','-loglevel','error','-f','image2pipe','-vcodec','png','-framerate','60','-i','pipe:0','-an','-c:v','libx264','-profile:v','baseline','-level','3.2','-preset','fast','-crf','21','-bf','0','-pix_fmt','yuv420p','-movflags','+faststart',file],{windowsHide:true,stdio:['pipe','ignore','pipe']});let err='';enc.stderr.on('data',b=>err+=b);const done=new Promise((res,rej)=>enc.on('close',n=>n?rej(Error(err)):res()));
 const cache=new Map();function cached(H,dir,action,phase,t){const h=t>=19?75:255,n=action==='read'?150:Math.round(H.period(action)*60),idx=Math.floor((phase%1+1)%1*n),key=[H.version,dir,action,idx,h].join('/');if(!cache.has(key)){const tile=createCanvas(300,350);actor(tile.getContext('2d'),H,150,325,h,action,dir,idx/n,action==='read'?idx/30:2);cache.set(key,tile);}return cache.get(key);}
 for(let f=0;f<duration*fps;f++){
  const t=f/fps,action=t<6?'run':t<12?'walk':'read',slow=t>=3&&t<6,phase=action==='read'?(t-12)/5:(t*(slow?.25:1))/W.HeroRig.period(action);c.fillStyle='#f8f5eb';c.fillRect(0,0,1280,850);label(c,'主角 V13 · 肩根、裤腿、手性与阅读连接',25,35,26);label(c,action==='read'?(t>=19?'阅读 · 场景尺寸75px':'阅读 · 两次翻页阶段'):action==='walk'?'走路 · 正常速度':slow?'跑步 · ¼ 慢放':'跑步 · 正常速度',25,70);
  for(let row=0;row<2;row++)for(let col=0;col<4;col++){const dir=['S','SW','NW','SE'][col],x=160+320*col,y=415+400*row,H=row?W.HeroRig:B.HeroRig;c.drawImage(cached(H,dir,action,phase,t),x-150,y-325);label(c,(row?'V13':'V12')+' · '+dir,x-50,y+25,18);}
  if(!enc.stdin.write(await v.encode('png')))await once(enc.stdin,'drain');if(f%180===0)console.log('Video '+f+'/'+duration*fps);
 }enc.stdin.end();await done;console.log(file);
}
console.log(W.HeroRig.version);
