import fs from 'node:fs';import {spawn} from 'node:child_process';import {once} from 'node:events';import crypto from 'node:crypto';
import {root,createCanvas,makeRuntime,loadArt,poseOptions,directions,people} from './render-npc-v13.mjs';
const W=makeRuntime(),A=await loadArt(W.ASSET_MANIFEST),out=root+'/exports/npc-v14',w=1280,h=720,fps=30,seconds=26,cv=createCanvas(w,h),c=cv.getContext('2d');
const target=out+'/npc-v14-motion.mp4',enc=spawn('ffmpeg',['-y','-hide_banner','-loglevel','error','-f','image2pipe','-vcodec','png','-framerate','30','-i','pipe:0','-an','-c:v','libx264','-profile:v','baseline','-level','4.0','-crf','20','-preset','fast','-bf','0','-pix_fmt','yuv420p','-movflags','+faststart',target],{windowsHide:true,stdio:['pipe','ignore','pipe']});let err='';enc.stderr.on('data',b=>err+=b);const done=once(enc,'close');
function text(s,x,y,size=22){c.fillStyle='#193c55';c.font=`${size}px YaHei`;c.fillText(s,x,y);}
for(let f=0;f<fps*seconds;f++){
 const t=f/fps,slow=t>=18,action=t<2?'idle':t<10?'walk':'run',dir=t<2?'SE':t<18?directions[Math.floor(t-(t<10?2:10))]:t<22?'SE':'S',local=slow?2+(t-18)*.25:t+2;
 c.fillStyle='#faf7ed';c.fillRect(0,0,w,h);text('伙伴 V14 · 肩线、衣摆与屈臂跑步',35,48,28);text(({idle:'自然站姿',walk:'原有走路节奏',run:slow?'跑步 · ¼ 慢放':'跑步 · 正常速度'}[action])+' / '+dir,35,89,21);
 for(let i=0;i<4;i++){const x=160+i*320;for(const [y,height] of [[450,280],[635,75]]){const p=W.NPCRig.pose(x,y,height,local,poseOptions(people[i][0],action,dir));W.NPCRig.draw(c,A,p);c.strokeStyle='#b7cabe';c.beginPath();c.moveTo(x-height*.35,y+4);c.lineTo(x+height*.35,y+4);c.stroke();}text(people[i][1],x-26,500,25);}
 text('上方放大观察 · 下方为 75 px 游戏尺寸',35,690,17);
 if(!enc.stdin.write(await cv.encode('png')))await once(enc.stdin,'drain');if(f%180===0)console.log('video '+f+'/'+fps*seconds);
}
enc.stdin.end();const[code]=await done;if(code!==0)throw Error(err);
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(root+'/'+f)).digest('hex'),files=['assets/manifest.js','source/rig.js','source/npc-rig.js','source/motion.js','source/locomotion.js','source/build-npc-v14.mjs'];
fs.writeFileSync(out+'/render-manifest.json',JSON.stringify({version:W.NPCRig.version,createdAt:new Date().toISOString(),file:'npc-v14-motion.mp4',width:w,height:h,fps,seconds,frames:fps*seconds,codec:'H264 Constrained Baseline',bFrames:0,source:'NPCRig.pose / NPCRig.draw, same renderer as npc-lab and life scenes',inputHashes:Object.fromEntries(files.map(f=>[f,hash(f)])),videoSha256:hash('exports/npc-v14/npc-v14-motion.mp4')},null,2));console.log(target);
