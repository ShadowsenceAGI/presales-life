import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const {createCanvas,Image}=createRequire(import.meta.url)('@napi-rs/canvas');
const ids=['ahe','guyan','xiaolan','xiaomai'],views=['S','SE','E','NE','N'];
const shoes=JSON.parse(fs.readFileSync(path.join(root,'assets/hero-v9/shoes.json'),'utf8'));
const out={version:11,characters:{},arms:{}};
for(const [i,id]of ids.entries()){
 const data=structuredClone(shoes);data.source=`assets/npc-v11/${id}-shoes-rgba.png`;
 for(const [view,V]of Object.entries(data.views)){
  const flat=V.attachments.flat,h=(flat.heel[1]+flat.toe[1])/2-flat.pivot[1],unit=[14,15,14,14.5][i]/h;
  for(const a of Object.values(V.attachments))a.unit=unit;
 }
 out.characters[id]=data;
}
// Independently painted full arms. Coordinates are measured inside the cuff,
// elbow fold and rounded shoulder, never inferred from a visible occlusion.
const anchors={
 relaxed:[[[176,104],[167,173],[166,229]],[[451,104],[455,174],[481,227]],[[706,104],[709,172],[725,229]],[[972,104],[961,176],[932,224]],[[1225,104],[1225,173],[1220,228]]],
 bent:[[[153,112],[155,184],[180,219]],[[411,112],[420,185],[451,218]],[[689,113],[687,184],[732,217]],[[975,112],[977,184],[1015,221]],[[1241,115],[1241,180],[1238,218]]]
};
const offsets={relaxed:[0,264,528,790],bent:[0,257,520,782]};
for(const state of ['relaxed','bent']){
 const source=`assets/npc-v11/arms-${state}-rgba.png`,im=new Image();im.src=fs.readFileSync(path.join(root,source));await im.decode();
 const cv=createCanvas(im.width,im.height),c=cv.getContext('2d');c.drawImage(im,0,0);const px=c.getImageData(0,0,im.width,im.height).data;
 out.arms[state]={source,characters:{}};
 for(let r=0;r<4;r++){
  const data={};out.arms[state].characters[ids[r]]=data;
  for(let v=0;v<5;v++){
   const x0=Math.floor(v*im.width/5),x1=Math.floor((v+1)*im.width/5),y0=Math.floor(r*im.height/4),y1=Math.floor((r+1)*im.height/4);let l=x1,t=y1,rr=x0,b=y0;
   for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(px[(y*im.width+x)*4+3]>40){l=Math.min(l,x);t=Math.min(t,y);rr=Math.max(rr,x);b=Math.max(b,y);}
   const [pivot,elbow,end]=anchors[state][v].map(p=>[p[0],p[1]+offsets[state][r]]);
   data[views[v]]={crop:[l-2,t-2,rr-l+5,b-t+5],pivot,elbow,end};
  }
 }
}
fs.writeFileSync(path.join(root,'assets/npc-v11/attachments.json'),JSON.stringify(out,null,2));
let manifest=fs.readFileSync(path.join(root,'assets/manifest.js'),'utf8').split('// NPC_V11_ASSETS')[0];
manifest+='// NPC_V11_ASSETS\nwindow.NPC11_ATTACHMENTS='+JSON.stringify(out)+';\n';
for(const id of ids)manifest+=`window.ASSET_MANIFEST.rig_npc11_${id}_shoes={src:${JSON.stringify(out.characters[id].source)}};\n`;
for(const state of ['relaxed','bent'])manifest+=`window.ASSET_MANIFEST.rig_npc11_arms_${state}={src:${JSON.stringify(out.arms[state].source)}};\n`;
fs.writeFileSync(path.join(root,'assets/manifest.js'),manifest);
console.log('NPC: 80 directional shoe poses + 40 complete sleeves registered.');
