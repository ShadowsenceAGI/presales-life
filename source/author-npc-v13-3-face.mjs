// Read the original silhouette to author a small runtime clipping contour.
// No raster asset is modified, and the face interior is never repainted.
import fs from 'node:fs';
import {makeRuntime,loadArt,createCanvas,root} from './render-npc-v13.mjs';
const W=makeRuntime(),A=await loadArt(W.ASSET_MANIFEST),data={};
for(const [view,from,to] of [['SE',293,394],['E',302,390]]){
 const im=A['npc_guyan_'+view],cv=createCanvas(im.width,im.height),c=cv.getContext('2d');
 c.drawImage(im,0,0);const pixels=c.getImageData(0,0,im.width,im.height).data;
 const edge=y=>{for(let x=im.width-1;x>=0;x--)if(pixels[(y*im.width+x)*4+3]>160)return x;throw Error('No face contour');};
 const smooth=y=>(edge(y-1)+edge(y)*2+edge(y+1))/4,points=[];
 for(let y=from;y<=to;y+=2){const x=smooth(y),dx=smooth(y+2)-smooth(y-2),dy=4,L=Math.hypot(dx,dy),inset=6*Math.min(1,(y-from)/12);points.push([+(x-dy/L*inset).toFixed(3),+(y+dx/L*inset).toFixed(3)]);}
 data[view]=points;
}
fs.writeFileSync(root+'/source/npc-v13-3-face-contours.json',JSON.stringify(data,null,2));
console.log('Authored lower-cheek/jaw contours from original alpha edges.');
