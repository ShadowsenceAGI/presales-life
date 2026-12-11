import fs from 'node:fs';import vm from 'node:vm';
import {root,createCanvas,loadArt,poseOptions,directions,people,makeRuntime} from './render-npc-v13.mjs';
const W=makeRuntime(),A=await loadArt(W.ASSET_MANIFEST),box={window:{},console};vm.createContext(box);
for(const f of ['manifest.js','reference','rig.js','npc-rig.js','locomotion.js']){if(f==='rig.js')box.window.PreviousRig=box.window.HeroRig;vm.runInContext(fs.readFileSync(f==='reference'?root+'/source/rig-v32-reference.js':root+'/work/npc-v14/baseline/'+f,'utf8'),box);}
const B=box.window,qa=root+'/work/npc-v14/qa',out=root+'/exports/npc-v14';
const text=(c,t,x,y,size=22)=>{c.font=`${size}px YaHei`;c.fillStyle='#193c55';c.fillText(t,x,y);};
function actor(R,c,x,y,h,id,action,dir,phase){const p=R.NPCRig.pose(x,y,h,2,poseOptions(id,action,dir,phase));R.NPCRig.draw(c,A,p);c.strokeStyle='#b7cabe';c.beginPath();c.moveTo(x-h*.3,y+4);c.lineTo(x+h*.3,y+4);c.stroke();return p;}
function sheet(w,h){const cv=createCanvas(w,h),c=cv.getContext('2d');c.fillStyle='#faf7ed';c.fillRect(0,0,w,h);return[cv,c];}
for(const action of ['walk','run']){
 const [cv,c]=sheet(1500,1500);text(c,'伙伴动作 · '+action+' · 同相位前后对照',30,42,28);
 for(let i=0;i<3;i++)for(let j=0;j<2;j++){const id=people[i+1][0];actor(j?W:B,c,250+i*500,730+j*680,560,id,action,'SE',.64);text(c,people[i+1][1]+' · '+(j?'本次':'之前'),130+i*500,100+j*680,22);}
 fs.writeFileSync(qa+'/'+action+'-compare.png',cv.toBuffer('image/png'));
}
for(const dir of ['SE','E','NE','S','N']){
 const [cv,c]=sheet(1680,1140);text(c,'跑步 · '+dir+' · 接触 / 下压 / 腾空 / 回收',30,38,27);
 for(let row=0;row<3;row++)for(let i=0;i<8;i++){const id=people[row+1][0],x=105+i*210,y=365+row*360;actor(W,c,x,y,260,id,'run',dir,i/8);text(c,people[row+1][1]+' '+(i/8).toFixed(3),x-70,y+26,16);}
 fs.writeFileSync(qa+'/run-'+dir+'-phases.png',cv.toBuffer('image/png'));
}
for(const action of ['idle','walk','run']){
 const [cv,c]=sheet(1400,2060);text(c,'伙伴 V14 · '+action+' / 八方向',30,40,25);
 for(let j=0;j<8;j++)for(let i=0;i<4;i++){const x=175+i*350,y=280+j*250;actor(W,c,x,y,185,people[i][0],action,directions[j],.2);text(c,people[i][1]+' · '+directions[j],x-50,y+28,15);}
 fs.writeFileSync(qa+'/'+action+'-eight-directions.png',cv.toBuffer('image/png'));
}
console.log('V14 review sheets rendered');
