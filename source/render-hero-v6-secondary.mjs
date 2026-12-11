import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),out=path.join(root,'work/hero-v6/review');
fs.mkdirSync(out,{recursive:true});
const {createCanvas,Image,GlobalFonts}=createRequire(import.meta.url)('@napi-rs/canvas');
GlobalFonts.registerFromPath('C:/Windows/Fonts/msyh.ttc','YaHei');
const w={window:{},console};vm.createContext(w);
for(const f of ['assets/manifest.js','source/rig-v32-reference.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),w);
w.window.PreviousRig=w.window.HeroRig;
const source=fs.readFileSync(path.join(root,'source/rig.js'),'utf8');vm.runInContext(source,w);
const H=w.window.HeroRig,A={};
for(const [key,meta]of Object.entries(w.window.ASSET_MANIFEST).filter(([key])=>/^(dir_|rig_)/.test(key))){const im=new Image();im.src=fs.readFileSync(path.join(root,meta.src));await im.decode();A[key]=im;}
function paper(width,height,title){const cv=createCanvas(width,height),c=cv.getContext('2d');c.fillStyle='#f5f2e9';c.fillRect(0,0,width,height);c.fillStyle='#18365d';c.font='bold 24px YaHei';c.fillText(title,25,35);return{cv,c};}
const cases=[];
function actor(c,x,y,action,direction,phase,t,record=true){
 const p=H.pose(x,y,444,t,{direction,walk:action==='run',gait:action==='run'?'run':'walk',mode:action,phase});
 c.strokeStyle='#a2bdb6';c.lineWidth=1;c.beginPath();c.moveTo(x-125,y);c.lineTo(x+125,y);c.stroke();H.draw(c,A,p);
 c.fillStyle='#18365d';c.font='20px YaHei';c.fillText(`${action} ${direction} · phase ${phase} · t ${t}`,x-155,y+42);
 if(record)cases.push({action,direction,phase,t});
}
const run=paper(2000,1240,'V6 正面 / 背面跑步 · 实际渲染验证');
for(const [r,direction]of ['S','N'].entries())for(const [i,phase]of [0,.25,.5,.625,.75].entries())actor(run.c,200+i*400,540+r*600,'run',direction,phase,0);
fs.writeFileSync(path.join(out,'secondary-run-S-N.png'),run.cv.toBuffer('image/png'));
const actions=paper(1440,1870,'V6 动作接口 · 实际渲染验证');
for(const [r,action]of ['wave','reach','read'].entries())for(const [i,direction]of ['SE','E','NE'].entries())actor(actions.c,240+i*480,540+r*610,action,direction,.28,action==='reach'?1.2:.8);
fs.writeFileSync(path.join(out,'secondary-actions.png'),actions.cv.toBuffer('image/png'));
for(const spec of cases){const s=paper(600,650,'V6 局部验证');actor(s.c,300,550,spec.action,spec.direction,spec.phase,spec.t,false);fs.writeFileSync(path.join(out,`${spec.action}-${spec.direction}-${spec.phase}-${spec.t}.png`),s.cv.toBuffer('image/png'));}
const report={rigVersion:H.version,rigSha256:crypto.createHash('sha256').update(source).digest('hex'),cases,note:'Verification renders only. No animation or artwork was changed.'};
fs.writeFileSync(path.join(out,'secondary-review.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
