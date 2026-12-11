import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const sharp=createRequire(import.meta.url)('sharp');
const folder=path.join(root,'assets/hero-v13');
const assets={version:'hero13-continuous-cloth',created:'2026-11-05',legs:{},farArms:{}};
// Metadata-only encoding removes embedded provenance SVG unsupported by the
// native acceptance renderer. Pixel identity is checked before registration.
for(const kind of ['legs','far-arms']){
 const original=path.join(folder,kind+'-original.png'),runtime=path.join(folder,kind+'.png');
 await sharp(original).png().toFile(runtime);
 const old=await sharp(original).ensureAlpha().raw().toBuffer(),now=await sharp(runtime).ensureAlpha().raw().toBuffer();
 if(!old.equals(now))throw Error('PNG normalization changed source pixels');
}
const {data,info}=await sharp(path.join(folder,'legs.png')).ensureAlpha().raw().toBuffer({resolveWithObject:true});
function bounds(buffer,meta,x0,y0,x1,y1){let l=x1,t=y1,r=x0,b=y0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(buffer[(y*meta.width+x)*4+3]>40){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);}if(r<=l)throw Error('Empty sprite cell');return[Math.max(x0,l-3),Math.max(y0,t-3),Math.min(x1,r+4)-Math.max(x0,l-3),Math.min(y1,b+4)-Math.max(y0,t-3)];}
for(let col=0;col<5;col++)for(let row=0;row<2;row++){
 const view=['S','SE','E','NE','N'][col],side=row?'far':'near',crop=bounds(data,info,Math.floor(col*info.width/5),Math.floor(row*info.height/2),Math.floor((col+1)*info.width/5),Math.floor((row+1)*info.height/2));
 const [x,y,w,h]=crop,hip=[x+w*.5,y+h*.26],end=[x+w*.5,y+h*.96],knee=[x+w*.5,hip[1]+(end[1]-hip[1])*17/33];
 // Top quarter is hidden under the garment; visible anatomy is fixed 17/16.
 assets.legs[view]??={};assets.legs[view][side]={key:'rig_hero13_legs',crop,pivot:hip,knee,end,unit:33/(end[1]-hip[1]),view,side,rootOverlap:12,cuffInsertion:1.2};
}
const armRaw=await sharp(path.join(folder,'far-arms.png')).ensureAlpha().raw().toBuffer({resolveWithObject:true});
for(let col=0;col<2;col++){
 const view=['SE','NE'][col],crop=bounds(armRaw.data,armRaw.info,Math.floor(col*armRaw.info.width/2),0,Math.floor((col+1)*armRaw.info.width/2),armRaw.info.height),[x,y,w,h]=crop;
 const pivot=[x+w*.45,y+h*.16],elbow=[x+w*.53,y+h*.53],end=[x+w*.57,y+h*.85];
 assets.farArms[view]={key:'rig_hero13_far_arms',crop,pivot,elbow,end,unit:33/(end[1]-pivot[1]),view,anatomicalSide:'L',mirror:1,thumbInnerEdge:view==='SE'?'screen-left':'screen-right'};
}
assets.shoulders={S:{near:[80,313],far:[234,313]},SE:{near:[89,310],far:[259,310]},E:{near:[141,322],far:[204,313]},NE:{near:[216,318],far:[63,318]},N:{near:[238,315],far:[72,315]}};
fs.writeFileSync(path.join(folder,'registration.json'),JSON.stringify(assets,null,2));
// Detach the approved orange shoulder straps without repainting their pixels.
// These are the only torso pixels restored over the continuous frontal arms.
const zero=await sharp(path.join(root,'assets/hero-v7/zero_S.png')).ensureAlpha().raw().toBuffer({resolveWithObject:true});
const mask=new Uint8Array(zero.info.width*zero.info.height),straps=Buffer.alloc(zero.data.length);
for(let y=285;y<403;y++)for(let x=60;x<260;x++){const i=(y*zero.info.width+x)*4,[r,g,b,a]=zero.data.subarray(i,i+4);if((x<125||x>200)&&a>40&&r>110&&g>35&&r>g*1.45&&g>b*1.35)for(let yy=-2;yy<=2;yy++)for(let xx=-2;xx<=2;xx++)mask[(y+yy)*zero.info.width+x+xx]=1;}
for(let i=0;i<mask.length;i++)if(mask[i])zero.data.copy(straps,i*4,i*4,i*4+4);
await sharp(straps,{raw:zero.info}).png().toFile(path.join(folder,'S-shoulder-straps.png'));
assets.straps={S:{key:'rig_hero13_S_straps',source:'approved zero_S source pixels',figureSize:[zero.info.width,zero.info.height],registration:'same body transform as original torso'}};
fs.writeFileSync(path.join(folder,'registration.json'),JSON.stringify(assets,null,2));
const manifest={rig_hero13_legs:{src:'assets/hero-v13/legs.png',width:info.width,height:info.height},rig_hero13_far_arms:{src:'assets/hero-v13/far-arms.png',width:armRaw.info.width,height:armRaw.info.height},rig_hero13_S_straps:{src:'assets/hero-v13/S-shoulder-straps.png',width:zero.info.width,height:zero.info.height}};
let js=fs.readFileSync(path.join(root,'assets/manifest.js'),'utf8').replace(/\n?\/\/ HERO_V13_ASSETS_START[\s\S]*?\/\/ HERO_V13_ASSETS_END\r?\n?/g,'');
js+='\n// HERO_V13_ASSETS_START\n'+Object.entries(manifest).map(([k,v])=>'window.ASSET_MANIFEST.'+k+'='+JSON.stringify(v)+';').join('\n')+'\nwindow.HERO13_ASSETS='+JSON.stringify(assets)+';\n// HERO_V13_ASSETS_END\n';
fs.writeFileSync(path.join(root,'assets/manifest.js'),js);
const json=JSON.parse(fs.readFileSync(path.join(root,'assets/manifest.json'),'utf8'));Object.assign(json,manifest);fs.writeFileSync(path.join(root,'assets/manifest.json'),JSON.stringify(json,null,2));
console.log(JSON.stringify(assets));
