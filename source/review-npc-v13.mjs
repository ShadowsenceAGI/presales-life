import fs from 'node:fs';
import vm from 'node:vm';
import {makeRuntime,loadArt,createCanvas,root,poseOptions,directions} from './render-npc-v13.mjs';
const W=makeRuntime(),B=makeRuntime(true),A=await loadArt(W.ASSET_MANIFEST),BA=await loadArt(B.ASSET_MANIFEST);
const context={window:W,console};vm.createContext(context);vm.runInContext(fs.readFileSync(root+'/source/motion.js','utf8'),context);
const text=(c,s,x,y,size=20)=>{c.font=`${size}px YaHei`;c.fillStyle='#244b59';c.fillText(s,x,y);};
const people=[['guyan','顾言','修长利落 · 紫色西装与马甲'],['xiaolan','小岚','紧凑灵活 · 橙色工装与蓝袖'],['xiaomai','小麦','厚实稳健 · 配送夹克与卡其裤']];
{
 const cv=createCanvas(1440,1190),c=cv.getContext('2d');c.fillStyle='#fbf7ed';c.fillRect(0,0,1440,1190);text(c,'星讯未来街 · 三位伙伴的新形象',40,50,32);
 for(let i=0;i<3;i++){const [id,name,desc]=people[i],x=240+i*480;text(c,name,x-35,98,27);text(c,desc,x-166,135,20);for(let row=0;row<2;row++){const R=row?W:B,art=row?A:BA,y=575+row*530,p=R.NPCRig.pose(x,y,420,2,poseOptions(id,'idle','SE',0));c.strokeStyle='#c6d9cc';c.beginPath();c.moveTo(x-160,y+2);c.lineTo(x+160,y+2);c.stroke();R.NPCRig.draw(c,art,p);text(c,row?'重构后':'重构前',x-40,y+35,19);}}
 fs.writeFileSync(root+'/exports/npc-v13/三位伙伴重构对照.png',cv.toBuffer('image/png'));
}
const jobs={guyan:['tablet','point','think'],xiaolan:['repair','celebrate','tablet'],xiaomai:['carrybox','scan','wave']};let checks=0;
for(const[id,name]of people){
 const cv=createCanvas(1200,1140),c=cv.getContext('2d');c.fillStyle='#fbf7ed';c.fillRect(0,0,1200,1140);text(c,name+' · 职业动作衔接',32,44,28);
 for(const action of jobs[id])for(const direction of directions)for(const t of [0,.3,.7,1.2,2]){const p=W.NPCMotion.pose(0,0,185,t,{npc:id,action,direction});for(const b of Object.values(p.bones))if(!Number.isFinite(b.x)||!Number.isFinite(b.y))throw Error('nonfinite '+id+action+direction);checks++;}
 for(let r=0;r<3;r++)for(let j=0;j<3;j++){const x=200+j*400,y=360+r*365,action=jobs[id][r],direction=['SE','E','NE'][j],p=W.NPCMotion.pose(x,y,285,1.2,{npc:id,action,direction});W.NPCMotion.draw(c,A,p);text(c,action+' · '+direction,x-60,y+29,17);}
 fs.writeFileSync(root+'/work/npc-v13/qa/'+id+'-work-actions.png',cv.toBuffer('image/png'));
}
fs.writeFileSync(root+'/work/npc-v13/qa/work-checks.json',JSON.stringify({passed:true,poses:checks,jobs},null,2));console.log('Three-person comparison and work sheets; '+checks+' finite work poses.');
