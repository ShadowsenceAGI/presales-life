import fs from 'node:fs';
import path from 'node:path';
import {createCanvas,Image,root} from './render-npc-v11.mjs';
const source='assets/npc-v12/ahe-outfit-rgba.png',im=new Image();
im.src=fs.readFileSync(path.join(root,source));await im.decode();
const cv=createCanvas(im.width,im.height),c=cv.getContext('2d');c.drawImage(im,0,0);
const px=c.getImageData(0,0,im.width,im.height).data;
const box=(x0,y0,x1,y1)=>{let l=x1,t=y1,r=x0,b=y0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(px[(y*im.width+x)*4+3]>40){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}return[l-2,t-2,r-l+5,b-t+5];};
const views=['S','SE','E','NE','N'];
const data={version:12,source,width:im.width,height:im.height,body:{},arms:{relaxed:{},bent:{}}};
// Landmarks are measured from this five-view painting in source pixels.
// Source shoulder, elbow, wrist follow sleeve centre, not its outer contour.
const relaxed=[[[167,600],[164,680],[171,748]],[[444,601],[448,682],[485,747]],[[718,600],[722,684],[733,752]],[[1003,600],[993,682],[970,747]],[[1282,600],[1283,683],[1284,752]]];
const bent=[[[143,891],[140,959],[190,946]],[[432,891],[436,962],[511,953]],[[706,891],[712,964],[790,954]],[[1011,891],[995,963],[944,950]],[[1280,891],[1287,960],[1326,948]]];
for(let i=0;i<5;i++){
 const boundaries=[0,320,600,865,1145,im.width],x0=boundaries[i],x1=boundaries[i+1],v=views[i];
 data.body[v]={crop:box(x0,40,x1,540),height:78,neckU:[.5,.49,.445,.49,.5][i],neckV:.065};
 for(const [state,range,anchors]of [['relaxed',[550,820],relaxed],['bent',[830,1075],bent]]){const [pivot,elbow,end]=anchors[i];data.arms[state][v]={crop:box(x0,range[0],x1,range[1]),pivot,elbow,end};}
}
fs.writeFileSync(path.join(root,'assets/npc-v12/ahe-attachments.json'),JSON.stringify(data,null,2));
let manifest=fs.readFileSync(path.join(root,'assets/manifest.js'),'utf8').split('// NPC_V12_ASSETS')[0];
manifest+='// NPC_V12_ASSETS\nwindow.NPC12_AHE='+JSON.stringify(data)+';\nwindow.ASSET_MANIFEST.rig_npc12_ahe_outfit={src:'+JSON.stringify(source)+'};\n';
fs.writeFileSync(path.join(root,'assets/manifest.js'),manifest);
console.log(JSON.stringify(data,null,2));
