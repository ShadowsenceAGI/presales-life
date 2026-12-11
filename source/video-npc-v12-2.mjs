import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {makeRuntime,loadArt,createCanvas,poseOptions,root} from './render-npc-v12-1.mjs';
import {previous,label} from './review-npc-v12-2.mjs';
const W=makeRuntime(),B=previous(),A=await loadArt(W.ASSET_MANIFEST),BA=await loadArt(B.ASSET_MANIFEST);
const file=root+'/exports/npc-v12-2/ahe-shoulder-review.mp4',cv=createCanvas(1280,720),c=cv.getContext('2d'),fps=30,duration=14;
const encoder=spawn('ffmpeg',['-y','-hide_banner','-loglevel','error','-f','image2pipe','-vcodec','png','-framerate',String(fps),'-i','pipe:0','-an','-c:v','libx264','-profile:v','baseline','-level','4.0','-preset','fast','-crf','20','-g','30','-bf','0','-pix_fmt','yuv420p','-movflags','+faststart',file],{windowsHide:true,stdio:['pipe','ignore','pipe']});let error='';encoder.stderr.on('data',b=>error+=b);const done=once(encoder,'close');
for(let f=0;f<duration*fps;f++){
 const t=f/fps,action=t<2?'idle':t<6?'walk':t<10?'run':'walk',dir=t<12?'SE':'SW',local=t>=10?(t-10)*.25+2:t+2;
 c.fillStyle='#faf7ee';c.fillRect(0,0,1280,720);label(c,'阿禾 · 左肩衔接修正',40,48,30);label(c,({idle:'站立',walk:'走路',run:'跑步'}[action])+(t>=10?' · ¼ 慢放':' · 正常速度')+(dir==='SW'?' · 镜像方向':' · 右前视角'),40,82,19);
 for(let j=0;j<2;j++){const R=j?W:B,art=j?A:BA,x=320+j*640,y=565;label(c,j?'修正后 · 绿袖圆肩':'修正前 · 肩头白边',x-130,127,23);const p=R.NPCRig.pose(x,y,400,local,poseOptions('ahe',action,dir));c.strokeStyle='#c5d5ce';c.beginPath();c.moveTo(x-150,y+3);c.lineTo(x+150,y+3);c.stroke();R.NPCRig.draw(c,art,p);R.NPCRig.draw(c,art,R.NPCRig.pose(x+200,y,75,local,poseOptions('ahe',action,dir)));label(c,'游戏尺寸',x+166,y+28,15);}
 label(c,'同一骨架、同一时刻，仅替换前斜远侧左臂素材。',40,666,18);c.fillStyle='#dce5dc';c.fillRect(40,698,1200,3);c.fillStyle='#149f9c';c.fillRect(40,698,1200*(f+1)/(duration*fps),3);
 if(!encoder.stdin.write(await cv.encode('png')))await once(encoder.stdin,'drain');if(f%150===0)console.log('video '+f+'/'+duration*fps);
}
encoder.stdin.end();const [code]=await done;if(code!==0)throw Error(error);console.log(file);
