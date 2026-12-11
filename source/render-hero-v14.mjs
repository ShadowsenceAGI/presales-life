import fs from 'node:fs';import vm from 'node:vm';import {createRequire} from 'node:module';import {spawn} from 'node:child_process';
const {createCanvas,Image,GlobalFonts}=createRequire(import.meta.url)('@napi-rs/canvas');
GlobalFonts.registerFromPath('C:/Windows/Fonts/msyh.ttc','YaHei');
const out='work/hero-v14/renders';fs.mkdirSync(out,{recursive:true});
function runtime(baseline=false){const b={window:{},console};vm.createContext(b);for(const f of [baseline?'work/hero-v14/baseline/assets/manifest.js':'assets/manifest.js','source/rig-v32-reference.js',baseline?'work/hero-v14/baseline/source/rig.js':'source/rig.js']){if(f.endsWith('/rig.js'))b.window.PreviousRig=b.window.HeroRig;vm.runInContext(fs.readFileSync(f,'utf8'),b);}return b.window;}
const W=runtime(),B=runtime(true),A={};for(const[k,m]of Object.entries(W.ASSET_MANIFEST).filter(([k])=>/^rig_hero(?:[789]|10|12|13|14)_/.test(k))){const im=new Image;im.src=fs.readFileSync(m.src);await im.decode();A[k]=im;}
const dirs=['S','SE','E','NE','N','NW','W','SW'];
function cv(w,h){const v=createCanvas(w,h),c=v.getContext('2d');c.fillStyle='#f8f5eb';c.fillRect(0,0,w,h);return[v,c];}
function label(c,s,x,y,z=20){c.fillStyle='#18365d';c.font=z+'px YaHei';c.fillText(s,x,y);}
function actor(c,H,x,y,h,action,dir,phase=.125,t=2){const p=H.pose(x,y,h,t,{direction:dir,walk:['walk','run'].includes(action),gait:action,mode:['walk','run'].includes(action)?'idle':action,phase});H.draw(c,A,p);return p;}
function save(v,name){fs.writeFileSync(out+'/'+name+'.png',v.toBuffer('image/png'));}
if(!process.argv.includes('--video-only')){
 const[v,c]=cv(1600,1600);for(let row=0;row<4;row++)for(let col=0;col<5;col++){const dir=['S','SE','E','NE','N'][col],action=['run','walk','wave','reach'][row];label(c,action+' '+dir,70+col*320,30+row*400);actor(c,W.HeroRig,160+col*320,385+row*400,300,action,dir);}save(v,'current-contact');
 for(const action of ['run','walk','wave','reach'])for(const direction of ['S','SE','E','NE','N']){
  const[v,c]=cv(2000,920);label(c,action+' / '+direction+' · V13 上 / V14 下 · 周期内八相位',25,30,25);
  const period=({wave:2.8,reach:3.2})[action];
  for(let row=0;row<2;row++)for(let col=0;col<8;col++){actor(c,row?W.HeroRig:B.HeroRig,125+250*col,440+450*row,300,action,direction,col/8,period?col/8*period:2);label(c,(col/8).toFixed(3),90+250*col,465+450*row,16);}save(v,'compare-'+action+'-'+direction);
 }
 const[v2,c2]=cv(1600,850);for(let i=0;i<8;i++){const x=100+i*200;label(c2,dirs[i],x-20,32);actor(c2,W.HeroRig,x,360,285,'run',dirs[i]);actor(c2,W.HeroRig,x,510,75,'run',dirs[i]);actor(c2,W.HeroRig,x,835,285,'read',dirs[i],.125,3.1);}save(v2,'eight-directions');
 for(const action of ['wave','reach']){const[v,c]=cv(1600,600);for(let i=0;i<8;i++){const x=100+i*200;label(c,action+' '+dirs[i],x-55,32);actor(c,W.HeroRig,x,430,300,action,dirs[i],.25,1.05);actor(c,W.HeroRig,x,560,75,action,dirs[i],.25,1.05);}save(v,'eight-'+action);}
}
if(process.argv.includes('--video')||process.argv.includes('--video-only')){
 const fps=60,duration=27,[v,c]=cv(1280,850),file='exports/hero-v14/hero-v14-review.mp4',pending='exports/hero-v14/hero-v14-review.pending.mp4';fs.mkdirSync('exports/hero-v14',{recursive:true});
 const enc=spawn('ffmpeg',['-y','-hide_banner','-loglevel','error','-f','rawvideo','-pixel_format','rgba','-video_size',`${v.width}x${v.height}`,'-framerate',String(fps),'-i','pipe:0','-an','-c:v','libx264','-threads','4','-profile:v','baseline','-level','3.2','-preset','fast','-crf','21','-bf','0','-pix_fmt','yuv420p','-movflags','+faststart',pending],{windowsHide:true,stdio:['pipe','ignore','pipe']});let err='';enc.stderr.on('data',b=>err+=b);const done=new Promise((res,rej)=>enc.on('close',n=>n?rej(Error(err)):res()));
 // Canvas native backing stores are large. Reuse a fixed pool even when
 // multiple action cycles would otherwise leave thousands of surfaces live.
 const cache=new Map(),tileCount=384;
 function cached(H,dir,action,clock,h){
  const period=({wave:2.8,reach:3.2})[action]||H.period(action),n=Math.round(period*fps),phase=(clock/period%1+1)%1,idx=Math.floor(phase*n)%n,key=[H.version,dir,action,idx,h].join('/');
  if(cache.has(key))return cache.get(key);
  let tile;
  if(cache.size===tileCount){const oldest=cache.keys().next().value;tile=cache.get(oldest);cache.delete(oldest);}else tile=createCanvas(240,300);
  const context=tile.getContext('2d');context.clearRect(0,0,tile.width,tile.height);actor(context,H,120,285,h,action,dir,idx/n,['wave','reach'].includes(action)?idx/n*period:2);cache.set(key,tile);return tile;
 }
 for(let f=0;f<duration*fps;f++){
  const t=f/fps,action=t<6?'run':t<10?'walk':t<17?'wave':'reach',slow=t>=3&&t<6||t>=14&&t<17,clock=t<6?(t<3?t:3+(t-3)*.25):t<10?t-6:t<17?(t<14?t-10:4+(t-14)*.25):t-17,small=t>=23;c.fillStyle='#f8f5eb';c.fillRect(0,0,1280,850);label(c,'主角 V14 · 内侧遮挡、肩袖、侧跑与连续挥手',25,35,26);label(c,small?'75 px · 左右整体镜像':({run:'跑步',walk:'走路',wave:'挥手',reach:'伸手'})[action]+(slow?' · ¼ 慢放':' · 正常速度'),25,70);
  for(let row=0;row<2;row++)for(let col=0;col<4;col++){const dir=(small?['SW','SE','W','E']:['S','SW','W','NW'])[col],act=small?(col<2?'run':'wave'):action,x=160+320*col,y=415+400*row,H=row?W.HeroRig:B.HeroRig;c.drawImage(cached(H,dir,act,clock,small?75:255),x-120,y-285);label(c,(row?'V14':'V13')+' · '+dir,x-50,y+25,18);}
  await new Promise((resolve,reject)=>enc.stdin.write(v.data(),error=>error?reject(error):resolve()));if(f%180===0)console.log('Video '+f+'/'+duration*fps);
 }enc.stdin.end();await done;fs.renameSync(pending,file);console.log(file);
}
console.log(W.HeroRig.version);
