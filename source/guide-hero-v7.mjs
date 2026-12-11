import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createCanvas,Image}=require('@napi-rs/canvas');
const root=decodeURIComponent(new URL('../',import.meta.url).pathname).replace(/^\/(\w:)/,'$1');
const X={window:{},console};vm.createContext(X);
for(const file of ['source/rig-v32-reference.js','source/rig.js']){if(file.endsWith('/rig.js'))X.window.PreviousRig=X.window.HeroRig;vm.runInContext(fs.readFileSync(root+file,'utf8'),X);}
const H=X.window.HeroRig,P=H.profiles.hero;
Object.assign(P,{upperLeg:14.5,lowerLeg:14.5,ankle:17,hip:10,spine:48,bodyH:54,bodyW:50,bodyOffsetY:-6,upperArm:17,forearm:15,head:92,headH:81,neckV:.15});
const dirs=['S','SE','E','NE','N'];
fs.mkdirSync(root+'work/hero-v7/guides',{recursive:true});
function seg(c,a,b,color,w){c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();}
for(const V of dirs){
 const im=new Image();im.src=fs.readFileSync(root+`assets/hero-v7/zero_${V}.png`);await im.decode();
 for(const gait of ['walk','run']){
  const cv=createCanvas(1536,1440),c=cv.getContext('2d');c.fillStyle='#f6f6ee';c.fillRect(0,0,1536,1440);
  for(let i=0;i<12;i++){
   const x=(i%4)*384+192,y=Math.floor(i/4)*480+425,s=1.7;
   const p=H.pose(x,y,185*s,i/12*H.period(gait),{direction:V,walk:true,gait,mode:gait,phase:i/12});
   const b=p.bones,g=p.gait3d;
   c.save();c.translate(x,y);c.scale(s,s);
   const arms=[...g.arms].sort((a,b)=>a.depth-b.depth);
   const arm=(a)=>{const col=a.side==='near'?'#db4b4b':'#4383db';seg(c,b['arm_'+a.side],b['forearm_'+a.side],col,8);seg(c,b['forearm_'+a.side],b['hand_'+a.side],col,8);c.fillStyle='#e9b287';c.beginPath();c.arc(b['hand_'+a.side].x,b['hand_'+a.side].y,4,0,Math.PI*2);c.fill();};
   for(const a of arms.filter(a=>a.layer==='back'))arm(a);
   for(const l of [...g.legs].sort((a,b)=>a.depth-b.depth)){
    const col=l.side==='near'?'#db4b4b':'#4383db';seg(c,b['thigh_'+l.side],b['shin_'+l.side],col,9);seg(c,b['shin_'+l.side],b['foot_'+l.side],col,9);
    const a=b['foot_'+l.side];c.fillStyle=col;c.beginPath();c.ellipse(a.x+4*Math.sin(g.heading),a.y+10,12,7,-l.roll,0,Math.PI*2);c.fill();
   }
   c.fillStyle='#c8d8df';c.strokeStyle='#7492a0';c.lineWidth=1;
   const width=V==='E'?32:V==='NE'?43:45;
   c.beginPath();c.roundRect(-width/2,b.pelvis.y-52,width,54,7);c.fill();c.stroke();
   for(const a of arms.filter(a=>a.layer==='front'))arm(a);
   const hh=im.height*.46,w=im.width/im.height*185; c.drawImage(im,0,0,im.width,hh,-w/2,b.pelvis.y-134,w,185*.46);
   c.restore();
   c.font='15px sans-serif';c.fillStyle='#66756c';c.textAlign='center';c.fillText(`${i+1}`,x,y+28);
  }
  fs.writeFileSync(root+`work/hero-v7/guides/${gait}_${V}.png`,cv.toBuffer('image/png'));
 }
}
