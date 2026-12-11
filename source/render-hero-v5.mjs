import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),out=path.join(root,'work/hero-v5/renders');fs.mkdirSync(out,{recursive:true});
const {createCanvas,Image,GlobalFonts}=createRequire(import.meta.url)('@napi-rs/canvas');
GlobalFonts.registerFromPath('C:/Windows/Fonts/msyh.ttc','YaHei');
const w={window:{},console};vm.createContext(w);for(const f of ['assets/manifest.js','source/rig-v32-reference.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),w);w.window.PreviousRig=w.window.HeroRig;vm.runInContext(fs.readFileSync(path.join(root,'source/rig.js'),'utf8'),w);
const H=w.window.HeroRig,A={};for(const [key,meta]of Object.entries(w.window.ASSET_MANIFEST).filter(([key])=>/^(dir_|rig_)/.test(key))){const im=new Image();im.src=fs.readFileSync(path.join(root,meta.src));await im.decode();A[key]=im;}
function actor(c,x,y,height,action,direction,phase,t=phase){H.draw(c,A,H.pose(x,y,height,t,{direction,walk:['walk','run'].includes(action),gait:action==='run'?'run':'walk',mode:action,phase}));}
function paper(width,height,title){const cv=createCanvas(width,height),c=cv.getContext('2d');c.fillStyle='#f7f5ed';c.fillRect(0,0,width,height);c.fillStyle='#18365d';c.font='bold 25px YaHei';c.fillText(title,28,38);return {cv,c};}
const actions=['idle','walk','run','wave','reach','read'];
const sheet=paper(1440,6*270+65,'主角 V5 · 八方向真实动作抽样');
for(let r=0;r<actions.length;r++)for(let i=0;i<8;i++){const x=i*180+90,y=r*270+300;actor(sheet.c,x,y,185,actions[r],H.directions[i],.28,.8);sheet.c.fillStyle='#5b7777';sheet.c.font='14px YaHei';sheet.c.fillText(`${actions[r]} · ${H.directions[i]}`,x-50,y+24);}
fs.writeFileSync(path.join(out,'hero-actions-eight-views.png'),sheet.cv.toBuffer('image/png'));
const phases=paper(1600,850,'走跑关键帧 · 正前斜视 / 侧视');
for(let r=0;r<4;r++)for(let i=0;i<8;i++){const action=r<2?'walk':'run',dir=r%2?'E':'SE',x=i*200+100,y=r*200+225;actor(phases.c,x,y,155,action,dir,i/8);phases.c.fillStyle='#5b7777';phases.c.font='12px YaHei';phases.c.fillText(`${action} ${dir} · ${i+1}/8`,x-58,y+25);}
fs.writeFileSync(path.join(out,'hero-gait-phases.png'),phases.cv.toBuffer('image/png'));
const comp=paper(1100,570,'原图的身形 → 实时角色 · 同高对照');const im=new Image();im.src=fs.readFileSync(path.join(root,'assets/hero-v5/approved-reference.png'));await im.decode();
// Display the user-supplied crop, without repainting; character from y32 to245.
comp.c.drawImage(im,20,32,125,214,90,100,216,370);actor(comp.c,510,470,370, 'idle','SE',0);actor(comp.c,825,470,370,'idle','NE',0);
for(const [x,label]of [[200,'用户选定原图'],[510,'本版 · 前斜'],[825,'本版 · 后斜']]){comp.c.fillStyle='#18365d';comp.c.font='19px YaHei';comp.c.textAlign='center';comp.c.fillText(label,x,525);}fs.writeFileSync(path.join(out,'hero-reference-comparison.png'),comp.cv.toBuffer('image/png'));
console.log(JSON.stringify({version:H.version,out,boards:3}));
