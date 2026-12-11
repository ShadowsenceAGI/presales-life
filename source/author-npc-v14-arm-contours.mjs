// Read source alpha to register an outline for edge-on running sleeves.
// Original artwork is never rewritten.
import fs from 'node:fs';import {root,createCanvas,makeRuntime,loadArt} from './render-npc-v13.mjs';
const W=makeRuntime(),A=await loadArt(W.ASSET_MANIFEST),out={};
for(const [id,d] of Object.entries(W.NPC13_CHARACTERS)){
 const im=A[d.key],cv=createCanvas(im.width,im.height),c=cv.getContext('2d');c.drawImage(im,0,0);const px=c.getImageData(0,0,im.width,im.height).data;out[id]={};
 for(const view of ['S','N'])out[id][view]=d.arms.bent[view].map(a=>{
  const [xx,yy,w,h]=a.crop,left=[],right=[];
  for(let y=0;y<h;y+=2){let lo=w,hi=-1;for(let x=0;x<w;x++)if(px[((yy+y)*im.width+xx+x)*4+3]>150){lo=Math.min(lo,x);hi=x;}if(hi>=0){left.push([Math.max(0,lo-.5),y]);right.push([Math.min(w,hi+.5),y]);}}
  return[...left,...right.reverse()];
 });
}
fs.writeFileSync(root+'/source/npc-v14-arm-contours.json',JSON.stringify(out));console.log('Registered source sleeve alpha contours; PNG files unchanged.');
