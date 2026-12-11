import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setup,createCanvas,drawActor,root} from './render-cast-b.mjs';
const {N,C,A}=await setup(),ids=Object.keys(C.characters),out=root+'/exports/cast-b';fs.mkdirSync(out,{recursive:true});
const directionLabels=[['S','正面'],['SE','右前'],['E','右侧'],['NE','右后'],['N','背面'],['NW','左后'],['W','左侧'],['SW','左前']];
const segments=[['idle','S',2,'站立 · 正面'],['idle','SE',2,'站立 · 右前'],['idle','E',2,'站立 · 右侧'],...['walk','run'].flatMap(a=>directionLabels.map(([d,l])=>[a,d,2,(a==='walk'?'走路':'跑步')+' · '+l])),['wave','SE',2,'挥手 · 右前']];
const width=1600,height=1080,fps=30,total=segments.reduce((s,a)=>s+a[2],0),cv=createCanvas(width,height),c=cv.getContext('2d');
const ff=spawn('C:/Users/13267/AppData/Local/Microsoft/WinGet/Links/ffmpeg.exe',['-hide_banner','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgba','-video_size',`${width}x${height}`,'-framerate',String(fps),'-i','pipe:0','-an','-c:v','libx264','-crf','19','-preset','fast','-pix_fmt','yuv420p','-movflags','+faststart',out+'/八位新伙伴-动作演示.mp4'],{windowsHide:true,stdio:['pipe','ignore','pipe']});
let error='';ff.stderr.on('data',d=>error+=d);let frame=0;const start=Date.now();
for(const [action,dir,duration,title] of segments){for(let k=0;k<duration*fps;k++){
 c.fillStyle='#edf4ef';c.fillRect(0,0,width,height);c.fillStyle='#18365d';c.textAlign='left';c.font='bold 32px YaHei';c.fillText('星讯未来街  /  八位新伙伴 B',42,54);c.font='20px YaHei';c.fillStyle='#71858a';c.fillText('站立 · 走路 · 跑步 · 挥手     /     大图与75px同帧',42,91);c.textAlign='right';c.fillStyle='#008e91';c.font='bold 26px YaHei';c.fillText(title,width-42,55);
 const t=k/fps;for(let i=0;i<ids.length;i++){const col=i%4,row=Math.floor(i/4),x=200+400*col,y=412+455*row;c.fillStyle='#fffaf0';c.beginPath();c.roundRect(24+col*400,116+row*455,352,430,20);c.fill();c.strokeStyle='#d6e2d9';c.lineWidth=1;c.stroke();
 drawActor(c,N,A,ids[i],action,dir,x,y,300,t);c.textAlign='center';c.fillStyle='#18365d';c.font='bold 22px YaHei';c.fillText(C.characters[ids[i]].name,x-30,y+40);c.fillStyle='#71858a';c.font='16px YaHei';c.fillText(C.characters[ids[i]].role,x-30,y+66);drawActor(c,N,A,ids[i],action,dir,x+112,y+78,75,t);
 }
 c.fillStyle='#cadbd2';c.fillRect(24,1049,width-48,3);c.fillStyle='#008e91';c.fillRect(24,1049,(width-48)*frame/(total*fps),3);
 if(k===Math.floor(fps*.5))fs.writeFileSync(out+`/对照-${action}-${dir}.png`,cv.toBuffer('image/png'));
 if(!ff.stdin.write(Buffer.from(c.getImageData(0,0,width,height).data)))await once(ff.stdin,'drain');frame++;
 }console.log(title+' done '+frame+'/'+total*fps);}
ff.stdin.end();const [code]=await once(ff,'exit');if(code)throw Error(error);fs.writeFileSync(out+'/video-metadata.json',JSON.stringify({fps,width,height,duration:total,frames:frame,secondsToRender:(Date.now()-start)/1000,segments},null,2));console.log('Video complete');
