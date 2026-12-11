import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let lib;try{lib=createRequire(import.meta.url)('@napi-rs/canvas');}catch{lib=createRequire(import.meta.url)('@napi-rs/canvas');}
const {createCanvas,Image,GlobalFonts}=lib;GlobalFonts.registerFromPath('C:/Windows/Fonts/msyh.ttc','YaHei');
function runtime(prefix){const box={window:{},console};vm.createContext(box);for(const f of ['assets/manifest.js','source/rig-v32-reference.js',...['rig','npc-rig','motion'].map(n=>prefix+n+'.js')])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),box,{filename:f});return box.window;}
const before=runtime('assets/character-study/v41/'),after=runtime('source/'),assets={};
for(const [key,value]of Object.entries(after.ASSET_MANIFEST).filter(([key])=>/^(rig_|dir_|npc_)/.test(key))){const im=new Image();im.src=fs.readFileSync(path.join(root,value.src));await im.decode();assets[key]=im;}
const ids=['hero','ahe','guyan','xiaolan','xiaomai'],names=['主角','阿禾','顾言','小岚','小麦'];
const canvas=createCanvas(1200,650),c=canvas.getContext('2d');c.fillStyle='#edf3ed';c.fillRect(0,0,1200,650);c.fillStyle='#18365d';c.font='bold 27px YaHei';c.fillText('手臂与腿脚重新配平',25,42);c.font='14px YaHei';c.fillStyle='#63827e';c.fillText('同一绘制尺度 · 身高与腿长保持 · 调整肩、肘、腕和手掌',25,70);
const measurements=[];
for(let row=0;row<2;row++)for(let i=0;i<5;i++){
 const rt=row?after:before,id=ids[i],x=25+i*235,y=100+row*270;
 c.fillStyle=row?'#fff9ea':'#f7f8f1';c.fillRect(x,y,220,255);c.fillStyle=row?'#12877b':'#71857f';c.font='bold 14px YaHei';c.fillText(`${row?'本版 V4.2':'上一版 V4.1'} · ${names[i]}`,x+12,y+24);
 const opts={direction:'SE',phase:0,npc:id,action:'idle'},p=id==='hero'?rt.HeroRig.pose(x+110,y+225,185,0,opts):rt.NPCMotion.pose(x+110,y+225,185,0,opts);
 c.fillStyle='#b6c8bc55';c.beginPath();c.ellipse(x+110,y+227,30,6,0,0,Math.PI*2);c.fill();(id==='hero'?rt.HeroRig:rt.NPCMotion).draw(c,assets,p);
 const pr=p.gait3d.profile;measurements.push({version:row?'4.2':'4.1',id,arm:pr.upperArm+pr.forearm,leg:pr.upperLeg+pr.lowerLeg,handScale:pr.handScale||1,ankle:pr.ankle});
}
const out=path.join(root,'assets/character-study');fs.writeFileSync(path.join(out,'v42-arm-comparison.png'),canvas.toBuffer('image/png'));
fs.writeFileSync(path.join(root,'work/proportion-v42/proportion-measurements.json'),JSON.stringify(measurements,null,2));console.log('Rendered v42-arm-comparison.png');
