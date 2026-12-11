import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {root,openRig,createCanvas,GlobalFonts,actions,directions} from './hero-v15-review.mjs';

const {rig,render}=await openRig();
const output=path.join(root,'exports','hero-v'+parseInt(rig.version));
fs.mkdirSync(output,{recursive:true});
if(fs.existsSync('C:/Windows/Fonts/msyh.ttc'))GlobalFonts.registerFromPath('C:/Windows/Fonts/msyh.ttc','YaHei');
if(fs.existsSync('C:/Windows/Fonts/simsun.ttc'))GlobalFonts.registerFromPath('C:/Windows/Fonts/simsun.ttc','Song');
const size=[1280,720],frame=createCanvas(...size),c=frame.getContext('2d');
const fps=30,dirs=Object.entries(directions),list=Object.entries(actions);
const notes={walk:'落跟、承重、过腿、蹬地',run:'压低重心，蹬地后腾空',idle:'双脚着地，肩背随呼吸起伏',wave:'抬肘，招手，收回',reach:'预备，伸手，停留，收回',read:'双手托书，低头扫读，翻页',carry:'双手托住档案袋，调整握点'};
function text(s,x,y,font,color){c.font=font;c.fillStyle=color;c.fillText(s,x,y);}
function paint(action,title,phase,height=193){
  c.fillStyle='#f6f2e6';c.fillRect(0,0,...size);
  c.fillStyle='#24493e';c.fillRect(0,0,1280,88);
  text('售前人生',46,54,'bold 35px Song','#f6efdc');
  text('星讯未来街  /  主角动作台',220,53,'22px YaHei','#e1dec9');
  c.textAlign='right';text(title,1230,56,'bold 36px Song','#fff3d7');c.textAlign='left';
  for(let i=0;i<8;i++){
    const [dir,name]=dirs[i],col=i%4,row=Math.floor(i/4),x=162+col*319,y=325+row*262;
    c.fillStyle='#d4ccba';c.fillRect(x-118,y+1,236,1);
    c.save();c.fillStyle='#25453923';c.beginPath();c.ellipse(x,y+1,25,5,0,0,Math.PI*2);c.fill();c.restore();
    render(c,x,y,height,action,dir,phase);
    c.textAlign='center';text(name,x,y+38,'21px YaHei','#264b3f');c.textAlign='left';
  }
  c.fillStyle='#d4ccba';c.fillRect(45,658,1190,1);
  text(notes[action],46,692,'20px YaHei','#43574c');
  let x=1000;for(const [key] of list){c.fillStyle=key===action?'#b44936':'#cfc7b6';c.fillRect(x,680,25,4);x+=32;}
}
paint('run','跑步',.38);
fs.writeFileSync(path.join(output,'八方向跑步.png'),frame.toBuffer('image/png'));
if(process.argv.includes('--video')){
  const filename=path.join(output,'主角八方向动作.mp4');
  const enc=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','1280x720','-r',String(fps),'-i','pipe:0','-an','-c:v','libx264','-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',filename],{windowsHide:true,stdio:['pipe','ignore','inherit']});
  const done=once(enc,'close');
  for(const [action,title] of list){
    const moving=['walk','run'].includes(action),period=rig.actionPeriod(action);
    const duration=period*(moving?(action==='run'?5:4):1),frames=Math.round(duration*fps);
    for(let i=0;i<frames;i++){
      paint(action,title,((i/frames)*(moving?(action==='run'?5:4):1))%1);
      const pixels=Buffer.from(c.getImageData(0,0,...size).data.buffer);
      if(!enc.stdin.write(pixels))await once(enc.stdin,'drain');
    }
  }
  enc.stdin.end();
  if((await done)[0]!==0)throw Error('Video encoding failed');
}
