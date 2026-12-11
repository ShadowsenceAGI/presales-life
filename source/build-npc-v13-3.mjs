import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import './build-npc-v13-2.mjs';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),file=root+'/source/npc-rig.js';
let s=fs.readFileSync(file,'utf8');
function replace(a,b){if(!s.includes(a))throw Error('V13.3 hook '+a.slice(0,80));s=s.replace(a,b);}
const start=s.indexOf(' function leg(l){'),end=s.indexOf(' function hand(a){',start);
if(start<0||end<0)throw Error('Missing trouser renderer');
s=s.slice(0,start)+fs.readFileSync(root+'/source/npc-v13-3-pants.js','utf8')+s.slice(end);
// Side contours only: the head and shirt collar hide their endpoints. Never
// stroke a horizontal seam across the neck or around the entire skin patch.
replace("c.fillStyle=skin;c.fill();",`c.fillStyle=skin;c.fill();
  c.beginPath();c.moveTo(tr.x,tr.y);c.bezierCurveTo(tr.x-f*.6,tr.y+5,br.x,br.y-3,br.x,br.y);
  c.moveTo(bl.x,bl.y);c.bezierCurveTo(bl.x,bl.y-3,tl.x+f*.6,tl.y+5,tl.x,tl.y);
  c.strokeStyle='#302127';c.lineWidth=.85;c.lineCap='round';c.stroke();`);
const contours=JSON.parse(fs.readFileSync(root+'/source/npc-v13-3-face-contours.json','utf8'));
replace("c.clip('evenodd');c.drawImage(im,0,0);c.restore();",`c.clip('evenodd');
  const cheek=${JSON.stringify(contours)}[view];
  if(cheek){
   const trace=()=>{for(let i=1;i<cheek.length-1;i++)c.quadraticCurveTo(...cheek[i],(cheek[i][0]+cheek[i+1][0])/2,(cheek[i][1]+cheek[i+1][1])/2);c.lineTo(...cheek.at(-1));};
   c.save();c.beginPath();c.moveTo(-16,-16);c.lineTo(im.width+16,-16);c.lineTo(im.width+16,cheek[0][1]);c.lineTo(...cheek[0]);trace();c.lineTo(cheek.at(-1)[0],im.height+16);c.lineTo(-16,im.height+16);c.closePath();c.clip();c.drawImage(im,0,0);c.restore();
   c.beginPath();c.moveTo(...cheek[0]);trace();c.strokeStyle='#302127';c.lineWidth=.85*im.height/hh;c.lineCap='round';c.lineJoin='round';c.stroke();
  }else c.drawImage(im,0,0);
  c.restore();`);
replace("version:'NPC-v13.2-garment-sockets'","version:'NPC-v13.3-natural-cuffs'");
fs.writeFileSync(file,s);
console.log('V13.3: natural cuff widths and continuous neck side contours.');
