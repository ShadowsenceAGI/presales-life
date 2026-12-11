import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {makeRuntime,loadArt,createCanvas,poseOptions,root} from './render-npc-v12-1.mjs';
export function previous(){const ctx={window:{},console};vm.createContext(ctx);for(const file of ['work/npc-v12-2/baseline/manifest.js','source/rig-v32-reference.js','work/npc-v12-2/baseline/rig.js','work/npc-v12-2/baseline/npc-rig.js','work/npc-v12-2/baseline/locomotion.js']){if(file.endsWith('/rig.js'))ctx.window.PreviousRig=ctx.window.HeroRig;vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx);}return ctx.window;}
export function label(c,s,x,y,size=20){c.fillStyle='#254a51';c.font=`${size}px YaHei`;c.fillText(s,x,y);}
export async function review(){
 const W=makeRuntime(),B=previous(),A=await loadArt(W.ASSET_MANIFEST),BA=await loadArt(B.ASSET_MANIFEST);
 const cv=createCanvas(1440,1160),c=cv.getContext('2d');c.fillStyle='#faf7ee';c.fillRect(0,0,1440,1160);
 label(c,'阿禾 · 前斜左肩衔接',40,48,29);
 const cases=[['站立','idle',0],['走路 · 前摆','walk',.2],['走路 · 后摆','walk',.7],['跑步 · 屈肘','run',.2]];
 for(let col=0;col<4;col++){label(c,cases[col][0],col*360+90,92,21);for(let row=0;row<2;row++){
  const [caption,action,phase]=cases[col],R=row?W:B,art=row?A:BA,x=col*360+180,y=500+row*530;
  const p=R.NPCRig.pose(x,y,330,2,poseOptions('ahe',action,'SE',phase));c.strokeStyle='#bbd0c8';c.beginPath();c.moveTo(x-140,y+2);c.lineTo(x+140,y+2);c.stroke();R.NPCRig.draw(c,art,p);
  label(c,row?'修正后':'修正前',x-35,y+35,18);
 }}
 fs.writeFileSync(root+'/work/npc-v12-2/qa/shoulder-before-after.png',cv.toBuffer('image/png'));
 for(const action of ['walk','run']){
  const cv=createCanvas(1600,1000),c=cv.getContext('2d');c.fillStyle='#faf7ee';c.fillRect(0,0,1600,1000);label(c,'阿禾 · '+(action==='walk'?'走路':'跑步')+' / 前斜左肩循环',30,43,26);
  for(let i=0;i<16;i++){const x=100+(i%8)*200,y=400+Math.floor(i/8)*470;const p=W.NPCRig.pose(x,y,255,2,poseOptions('ahe',action,'SE',i/16));W.NPCRig.draw(c,A,p);label(c,(i/16).toFixed(3),x-25,y+33,15);W.NPCRig.draw(c,A,W.NPCRig.pose(x,y+120,75,2,poseOptions('ahe',action,'SE',i/16)));}
  fs.writeFileSync(root+'/work/npc-v12-2/qa/'+action+'-phases.png',cv.toBuffer('image/png'));
 }
 console.log('Shoulder review and cycle sheets rendered.');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await review();
