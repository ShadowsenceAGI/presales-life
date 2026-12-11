import fs from 'node:fs';
import vm from 'node:vm';
import {makeRuntime,loadArt,createCanvas,root} from './render-npc-v12.mjs';
const W=makeRuntime(),box={window:W,console};vm.createContext(box);vm.runInContext(fs.readFileSync(root+'/source/motion.js','utf8'),box);
const A=await loadArt(W.ASSET_MANIFEST),actions=['wave','read','carrybook','offerbook','point','think','celebrate'],dirs=['S','SE','E','NE','N','NW','W','SW'];
const cv=createCanvas(1400,920),c=cv.getContext('2d');c.fillStyle='#fffaf0';c.fillRect(0,0,1400,920);let poses=0;
for(const action of actions)for(const direction of dirs)for(const time of [0,.3,.7,1.2,2.1]){const p=W.NPCMotion.pose(0,0,185,time,{npc:'ahe',action,direction});for(const q of Object.values(p.bones))if(!Number.isFinite(q.x)||!Number.isFinite(q.y))throw Error('Invalid '+action+'/'+direction);poses++;}
for(const [r,action]of ['wave','read','carrybook','offerbook'].entries())for(const [i,direction]of dirs.slice(0,5).entries()){const x=140+280*i,y=205+225*r,p=W.NPCMotion.pose(x,y,185,1.2,{npc:'ahe',action,direction});W.NPCMotion.draw(c,A,p);c.fillStyle='#1b3c5a';c.font='16px YaHei';c.fillText(action+' / '+direction,x-45,y+20);}
fs.writeFileSync(root+'/work/npc-v12/qa/ahe-work-actions.png',cv.toBuffer('image/png'));
fs.writeFileSync(root+'/work/npc-v12/qa/work-action-checks.json',JSON.stringify({passed:true,poses,actions,directions:dirs,note:'Finite joint checks plus actual NPCMotion rendered contact sheet, reviewed separately.'},null,2));
console.log(poses+' Ahe work poses finite; actual public renderer contact sheet saved.');
