// Register the actual Cast B shoe atlases without resampling or modifying art.
// Run again after any source replacement; all measurements are recomputed.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let canvas;try{canvas=createRequire(import.meta.url)('@napi-rs/canvas');}catch{canvas=createRequire(import.meta.url)('@napi-rs/canvas');}
const {createCanvas,loadImage}=canvas;
const ids=['mom','luo','linche','granny','atuo','suke','xuan','tang'];
const views=['S','SE','E','NE','N'],states=['flat','heel','toe','lift'];
const widths={S:14,SE:18,E:21,NE:18,N:13};
const outDir=path.join(root,'work/cast-b');fs.mkdirSync(outDir,{recursive:true});
const round=n=>Math.round(n*1000)/1000;
const roundPt=p=>p.map(round);
// Visually identified opening neighborhoods in the actual cropped artwork.
// Each is [cx,cy,halfWidth,halfHeight,maxRGB]. The dark component is measured
// inside this neighborhood; this is not a generic crop-center attachment.
const openingHints={
 mom:{S:[.50,.16,.29,.13,100],SE:[.32,.17,.27,.17,100],E:[.30,.15,.30,.14,100],NE:[.62,.18,.27,.15,100],N:[.50,.16,.32,.14,100]},
 luo:{S:[.50,.15,.30,.13,85],SE:[.31,.15,.28,.15,85],E:[.29,.17,.29,.17,85],NE:[.48,.20,.30,.19,85],N:[.50,.16,.32,.15,85]},
 linche:{S:[.50,.13,.28,.10,55],SE:[.34,.09,.18,.09,55],E:[.30,.12,.23,.12,55],NE:[.43,.10,.20,.09,55],N:[.50,.09,.24,.09,55]},
 granny:{S:[.50,.12,.32,.12,95],SE:[.34,.13,.29,.13,95],E:[.34,.14,.28,.14,95],NE:[.45,.13,.30,.13,95],N:[.50,.13,.32,.13,95]},
 atuo:{S:[.50,.15,.29,.14,65],SE:[.35,.12,.25,.13,65],E:[.30,.12,.25,.13,65],NE:[.42,.13,.27,.14,65],N:[.50,.17,.30,.17,65]},
 suke:{S:[.50,.15,.30,.13,85],SE:[.31,.15,.28,.15,85],E:[.29,.17,.29,.17,85],NE:[.39,.18,.29,.18,85],N:[.50,.16,.32,.15,85]},
 xuan:{S:[.50,.12,.30,.12,75],SE:[.33,.13,.25,.13,75],E:[.29,.14,.27,.14,75],NE:[.44,.15,.28,.15,75],N:[.50,.13,.31,.13,75]},
 tang:{S:[.50,.08,.30,.07,48],SE:[.35,.09,.29,.07,48],E:[.31,.08,.27,.07,48],NE:[.40,.11,.27,.09,48],N:[.50,.11,.31,.09,48]},
};
// Contact locations represent the heel and forefoot soles, including projected
// hidden contacts. They are not the lower left/right corners of the sprite.
const contactUV={
 S:{flat:[[.50,.84],[.50,.97]],heel:[[.50,.96],[.50,.85]],toe:[[.50,.68],[.50,.97]],lift:[[.50,.60],[.50,.96]]},
 SE:{flat:[[.10,.74],[.90,.92]],heel:[[.10,.82],[.90,.80]],toe:[[.12,.60],[.89,.94]],lift:[[.12,.51],[.89,.94]]},
 E:{flat:[[.10,.85],[.91,.91]],heel:[[.10,.89],[.91,.80]],toe:[[.10,.59],[.91,.93]],lift:[[.10,.51],[.90,.94]]},
 NE:{flat:[[.17,.94],[.91,.58]],heel:[[.17,.94],[.91,.53]],toe:[[.17,.70],[.91,.82]],lift:[[.17,.62],[.91,.91]]},
 N:{flat:[[.50,.97],[.50,.82]],heel:[[.50,.97],[.50,.80]],toe:[[.50,.73],[.50,.94]],lift:[[.50,.61],[.50,.95]]}
};
function components(w,h,test){
 const seen=new Uint8Array(w*h),found=[];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=y*w+x;if(seen[k]||!test(x,y))continue;
  const q=[k];seen[k]=1;let minX=x,maxX=x,minY=y,maxY=y;
  for(let j=0;j<q.length;j++){const p=q[j],px=p%w,py=(p/w)|0;minX=Math.min(minX,px);maxX=Math.max(maxX,px);minY=Math.min(minY,py);maxY=Math.max(maxY,py);
   for(const [dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=px+dx,ny=py+dy;if(nx<0||ny<0||nx>=w||ny>=h)continue;const n=ny*w+nx;if(!seen[n]&&test(nx,ny)){seen[n]=1;q.push(n);}}
  }
  found.push({pixels:q,count:q.length,x:minX,y:minY,w:maxX-minX+1,h:maxY-minY+1});
 }
 return found.sort((a,b)=>b.count-a.count);
}
function alphaCrop(blobs,W,H,col,row,columns=5,rows=4){
 // The generator's actual shoes may cross the nominal equal-cell boundary.
 // Detect whole connected objects first, then assign by object centroid.
 const owned=blobs.filter(b=>Math.min(columns-1,Math.floor((b.x+b.w/2)/W*columns))===col&&Math.min(rows-1,Math.floor((b.y+b.h/2)/H*rows))===row),b=owned[0];
 if(!b||b.count<1000)throw Error(`Missing shoe in cell ${col},${row}`);
 const pad=3,x=Math.max(0,b.x-pad),y=Math.max(0,b.y-pad),right=Math.min(W,b.x+b.w+pad),bottom=Math.min(H,b.y+b.h+pad);
 return {crop:[x,y,right-x,bottom-y],alphaBounds:[b.x,b.y,b.w,b.h],alphaPixels:b.count,islandCount:owned.length-1,islandPixels:owned.slice(1).reduce((s,b)=>s+b.count,0)};
}
function opening(data,W,crop,id,view,state,overrideHint){
 const [ax,ay,w,h]=crop;
 let hint=overrideHint||openingHints[id]?.[view]||openingHints.luo[view];
 let [cx,cy,rx,ry,limit]=hint;
 // This atlas's raised-foot drawings expose the collar farther to the right;
 // the dark pull-tab seam on the left is not the ankle opening.
 if(id==='linche'&&['toe','lift'].includes(state)&&view==='SE') [cx,cy,rx,ry]=[.49,.085,.14,.075];
 if(id==='linche'&&['toe','lift'].includes(state)&&view==='E') [cx,cy,rx,ry]=[.43,.105,.17,.09];
 if(id==='linche'&&state==='lift'&&view==='NE') [cx,cy,rx,ry]=[.48,.08,.16,.07];
 if(id==='atuo'&&['toe','lift'].includes(state)&&view==='SE') [cx,cy,rx,ry]=[.44,.15,.25,.15];
 if(id==='atuo'&&['toe','lift'].includes(state)&&view==='E') [cx,cy,rx,ry]=[.40,.15,.25,.14];
 if(id==='atuo'&&['toe','lift'].includes(state)&&view==='NE') [cx,cy,rx,ry]=[.46,.12,.25,.13];
 if(id==='atuo'&&['toe','lift'].includes(state)&&view==='N') [cx,cy,rx,ry]=[.50,.10,.30,.09];
 if(id==='suke'&&['toe','lift'].includes(state)&&view==='E') [cx,cy,rx,ry]=[.37,.16,.22,.15];
 if(id==='suke'&&['toe','lift'].includes(state)&&view==='NE') [cx,cy,rx,ry]=[.47,.13,.23,.12];
 if(id==='xuan'&&['toe','lift'].includes(state)&&view==='E') [cx,cy,rx,ry]=[.42,.16,.22,.16];
 if(id==='xuan'&&['toe','lift'].includes(state)&&view==='NE') [cx,cy,rx,ry]=[.48,.16,.22,.16];
 // Recovery usually narrows the visible opening but retains the same ankle.
 if(state==='lift'&&['S','N'].includes(view))ry*=.82;
 const x0=Math.max(0,Math.floor((cx-rx)*w)),y0=Math.max(0,Math.floor((cy-ry)*h));
 const rw=Math.min(w-x0,Math.ceil(rx*w*2)),rh=Math.min(h-y0,Math.ceil(ry*h*2));
 const dark=components(rw,rh,(x,y)=>{const p=((ay+y0+y)*W+ax+x0+x)*4;return data[p+3]>220&&Math.max(data[p],data[p+1],data[p+2])<limit;});
 const fit=dark.filter(b=>b.w>w*.08&&b.h>2).sort((a,b)=>{const score=z=>z.count/(1+Math.hypot((x0+z.x+z.w/2)/w-cx,(y0+z.y+z.h/2)/h-cy)*12);return score(b)-score(a);})[0];
 if(id==='linche'&&view==='S'){
  const center=[w*.50,h*.135],mouth=[[w*.30,h*.13],[w*.50,h*.17],[w*.70,h*.13]];
  return {pivot:center,mouth,top:[[w*.28,h*.065],[w*.50,h*.035],[w*.72,h*.065]],method:'visually-authored hidden opening behind blue tongue',bounds:null,darkPixels:0};
 }
 if(id==='tang'&&['toe','lift'].includes(state)){
  const hidden={S:[.50,.11,.27,.105,.075,.105],SE:[.40,.11,.23,.105,.09,.18],E:[.40,.11,.24,.07,.11,.22],NE:[.48,.11,.23,.07,.12,.22],N:[.50,.10,.27,.12,.07,.12]}[view];
  if(view==='SE') {hidden[0]=state==='lift'?.50:.42;hidden[2]=.19;}
  if(view==='E') {hidden[0]=state==='lift'?.51:.42;hidden[2]=.17;}
  const [hx,hy,hr,ly,my,ry]=hidden,mouth=[[(hx-hr)*w,ly*h],[hx*w,my*h],[(hx+hr)*w,ry*h]];
  return {pivot:[hx*w,hy*h],mouth,top:mouth,method:'visually-authored projected opening hidden by pitched boot collar',bounds:null,darkPixels:0};
 }
 if(!fit)throw Error(`Opening not found ${id} ${view} ${state}`);
 const mask=new Set(fit.pixels),bx=x0+fit.x,by=y0+fit.y,bw=fit.w,bh=fit.h;
 const lowerAt=t=>{const tx=Math.round(fit.x+(fit.w-1)*t);let yy=fit.y;for(let x=Math.max(fit.x,tx-2);x<=Math.min(fit.x+fit.w-1,tx+2);x++)for(let y=fit.y;y<fit.y+fit.h;y++)if(mask.has(y*rw+x))yy=Math.max(yy,y);return [x0+tx,y0+yy];};
 const mouth=[lowerAt(.16),lowerAt(.50),lowerAt(.84)];
 const top=[lowerAt(.04),lowerAt(.25),lowerAt(.50),lowerAt(.75),lowerAt(.96)].map(([x,y])=>[x,y+1.5]);
 const pivot=[bx+bw*.50,by+bh*.65];
 return {pivot,mouth,top,method:'visually bounded dark opening; measured lower contour',bounds:[bx,by,bw,bh],darkPixels:fit.count};
}
function solePoint(data,W,crop,uv){
 const [ax,ay,w,h]=crop,px=Math.round(uv[0]*w);let bestY=-1,bestX=px;
 for(let x=Math.max(0,px-2);x<=Math.min(w-1,px+2);x++)for(let y=Math.floor(h*.4);y<h;y++){
  if(data[((ay+y)*W+ax+x)*4+3]>=180&&y>bestY){bestY=y;bestX=x;}
 }
 if(bestY<0)throw Error('No opaque sole at the visually identified contact x');
 return [bestX,bestY];
}
const output={version:'cast-b-shoe-fit-v1',coordinateSpace:'crop-local pixels',sourcePreserved:true,renderAcceptance:'not_run',imageSources:{},characters:{}};
const evidence={version:output.version,method:'full-atlas alpha>=80 components assigned by centroid to each 5x4 cell, largest retained; visually selected opening ROIs; actual dark-pixel lower contour; projected sole landmarks',sourceHashes:{},characters:{},blocked:[]};
for(const id of ids){
 const source=`assets/cast-b/${id}-shoes.png`,file=path.join(root,source);if(!fs.existsSync(file)){evidence.blocked.push({id,reason:'atlas not yet generated'});continue;}
 const im=await loadImage(file),c=createCanvas(im.width,im.height),ctx=c.getContext('2d');ctx.drawImage(im,0,0);const data=ctx.getImageData(0,0,im.width,im.height).data;
 const blobs=components(im.width,im.height,(x,y)=>data[(y*im.width+x)*4+3]>=80);
 const sha256=crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');evidence.sourceHashes[source]=sha256;
 output.imageSources[`cast_${id}_shoes`]=source;
 const person={source,sha256,views:{}},pe={dimensions:[im.width,im.height],views:{}};
 const overlay=createCanvas(im.width,im.height),g=overlay.getContext('2d');g.fillStyle='#d9e1e8';g.fillRect(0,0,im.width,im.height);g.drawImage(im,0,0);g.font='15px sans-serif';g.lineWidth=2;
 for(let v=0;v<5;v++){
  const view=views[v];person.views[view]={};pe.views[view]={};
  for(let r=0;r<4;r++){
   const state=states[r],bounds=alphaCrop(blobs,im.width,im.height,v,r),crop=bounds.crop,[x,y,w,h]=crop;
   const op=opening(data,im.width,crop,id,view,state),uv=contactUV[view][state];
   const side=['SE','E','NE'].includes(view);
   const heel=side?solePoint(data,im.width,crop,uv[0]):uv[0].map((q,i)=>q*crop[i+2]),toe=side?solePoint(data,im.width,crop,uv[1]):uv[1].map((q,i)=>q*crop[i+2]);
   const unit=widths[view]/bounds.alphaBounds[2];
   // The lower rim gets repainted over the inserted trouser. No artificial
   // ellipse or dark closing stroke is drawn by this registration.
   const edgePad=Math.max(8,w*.055),left=op.top[0],right=op.top.at(-1);
   const foreground=[[Math.max(1,left[0]-edgePad),left[1]+h*.035],...op.top,[Math.min(w-1,right[0]+edgePad),right[1]+h*.035],[w-1,h-1],[1,h-1]];
   const meta={key:`cast_${id}_shoes`,crop,pivot:roundPt(op.pivot),heel:roundPt(heel),toe:roundPt(toe),unit:Math.round(unit*1e6)/1e6,mouth:op.mouth.map(roundPt),foreground:foreground.map(roundPt)};
   person.views[view][state]=meta;
   pe.views[view][state]={...bounds,opening:{method:op.method,bounds:op.bounds,darkPixels:op.darkPixels},contacts:side?'opaque lower sole at visually identified heel and forefoot x':'projected hidden/visible sole points for frontal foreshortening',sourcePivot:roundPt([x+op.pivot[0],y+op.pivot[1]]),widthAt185:round(bounds.alphaBounds[2]*meta.unit),heightAt185:round(bounds.alphaBounds[3]*meta.unit),ankleToMeanSole:round(((heel[1]+toe[1])/2-op.pivot[1])*meta.unit),mouthWidthAt185:round(Math.hypot(...op.mouth[2].map((n,i)=>n-op.mouth[0][i]))*meta.unit)};
   g.strokeStyle='#3879c4';g.strokeRect(...crop);g.fillStyle='#10223d';g.fillText(`${view} ${state} ${(bounds.alphaBounds[2]*meta.unit).toFixed(1)}px`,x,y-8);
   const line=(pts,color)=>{g.strokeStyle=color;g.beginPath();pts.forEach(([xx,yy],i)=>i?g.lineTo(x+xx,y+yy):g.moveTo(x+xx,y+yy));g.stroke();};
   line(meta.foreground,'#bc21de');line(meta.mouth,'#00a25e');line([meta.heel,meta.toe],'#00a5d3');
   for(const [p,color]of[[meta.pivot,'#e82d24'],[meta.heel,'#2388ee'],[meta.toe,'#f29000']]){g.fillStyle=color;g.beginPath();g.arc(x+p[0],y+p[1],4,0,Math.PI*2);g.fill();}
  }
 }
 if(id==='mom'){
  person.warnings=['NE direction pending corrected source. Original NE cells actually face front-left; do not accept as rear view or silently mirror.'];
  pe.warnings=person.warnings;evidence.blocked.push({id,view:'NE',reason:person.warnings[0]});
 }
 output.characters[id]=person;evidence.characters[id]=pe;
 if(id==='mom'&&fs.existsSync(path.join(root,'assets/cast-b/momshoe.png'))){g.fillStyle='#d9e1e8ed';g.fillRect(im.width*3/5,0,im.width/5,im.height);g.fillStyle='#9b2538';g.font='17px sans-serif';for(let r=0;r<4;r++){g.fillText('NE SOURCE REPLACED',im.width*3/5+20,im.height*r/4+85);g.fillText('See mom-NE-corrected preview',im.width*3/5+20,im.height*r/4+111);}}
 fs.writeFileSync(path.join(outDir,`shoe-registration-${id}.png`),overlay.toBuffer('image/png'));
}
// The separately generated correction is genuine rear-right artwork. Keep the
// original 5x4 image intact, and redirect only mom's NE states to this 4x1 strip.
const repairSource='assets/cast-b/momshoe.png',repairFile=path.join(root,repairSource);
if(fs.existsSync(repairFile)&&output.characters.mom){
 const key='cast_mom_shoes_NE',im=await loadImage(repairFile),c=createCanvas(im.width,im.height),g=c.getContext('2d');g.drawImage(im,0,0);const data=g.getImageData(0,0,im.width,im.height).data;
 const blobs=components(im.width,im.height,(x,y)=>data[(y*im.width+x)*4+3]>=80),sha256=crypto.createHash('sha256').update(fs.readFileSync(repairFile)).digest('hex');
 evidence.sourceHashes[repairSource]=sha256;output.imageSources[key]=repairSource;
 const hints=[[.43,.23,.37,.22,100],[.43,.23,.37,.22,100],[.62,.20,.25,.20,100],[.68,.32,.21,.21,100]];
 const overlay=createCanvas(im.width,im.height),p=overlay.getContext('2d');p.fillStyle='#d9e1e8';p.fillRect(0,0,im.width,im.height);p.drawImage(im,0,0);p.lineWidth=3;p.font='22px sans-serif';
 for(let r=0;r<4;r++){
  const state=states[r],bounds=alphaCrop(blobs,im.width,im.height,r,0,4,1),crop=bounds.crop,[x,y,w,h]=crop,op=opening(data,im.width,crop,'mom','NE',state,hints[r]),uv=contactUV.NE[state],heel=solePoint(data,im.width,crop,uv[0]),toe=solePoint(data,im.width,crop,uv[1]),unit=18/bounds.alphaBounds[2];
  const edgePad=Math.max(8,w*.055),left=op.top[0],right=op.top.at(-1),foreground=[[Math.max(1,left[0]-edgePad),left[1]+h*.035],...op.top,[Math.min(w-1,right[0]+edgePad),right[1]+h*.035],[w-1,h-1],[1,h-1]];
  const meta={key,imageSrc:repairSource,crop,pivot:roundPt(op.pivot),heel,toe,unit:Math.round(unit*1e6)/1e6,mouth:op.mouth.map(roundPt),foreground:foreground.map(roundPt)};
  output.characters.mom.views.NE[state]=meta;
  evidence.characters.mom.views.NE[state]={...bounds,source:repairSource,opening:{method:op.method,bounds:op.bounds,darkPixels:op.darkPixels},contacts:'opaque lower sole at visually identified heel and forefoot x',sourcePivot:roundPt([x+op.pivot[0],y+op.pivot[1]]),widthAt185:round(bounds.alphaBounds[2]*meta.unit),heightAt185:round(bounds.alphaBounds[3]*meta.unit),ankleToMeanSole:round(((heel[1]+toe[1])/2-op.pivot[1])*meta.unit),mouthWidthAt185:round(Math.hypot(...op.mouth[2].map((n,i)=>n-op.mouth[0][i]))*meta.unit)};
  p.strokeStyle='#3879c4';p.strokeRect(...crop);p.fillStyle='#10223d';p.fillText(`mom NE ${state} 18px`,x,y-10);
  for(const [points,color]of [[meta.foreground,'#bc21de'],[meta.mouth,'#00a25e'],[[heel,toe],'#00a5d3']]){p.strokeStyle=color;p.beginPath();points.forEach(([xx,yy],i)=>i?p.lineTo(x+xx,y+yy):p.moveTo(x+xx,y+yy));p.stroke();}
  for(const [pt,color]of[[meta.pivot,'#e82d24'],[heel,'#2388ee'],[toe,'#f29000']]){p.fillStyle=color;p.beginPath();p.arc(x+pt[0],y+pt[1],6,0,Math.PI*2);p.fill();}
 }
 delete output.characters.mom.warnings;delete evidence.characters.mom.warnings;
 output.characters.mom.replacements={NE:{source:repairSource,key,sha256,dimensions:[im.width,im.height],layout:'4 columns x 1 row: flat heel toe lift',reason:'corrected source rear-right direction; no mirroring'}};
 evidence.characters.mom.replacements=output.characters.mom.replacements;evidence.blocked=evidence.blocked.filter(b=>!(b.id==='mom'&&b.view==='NE'));
 fs.writeFileSync(path.join(outDir,'shoe-registration-mom-NE-corrected.png'),overlay.toBuffer('image/png'));
}
fs.writeFileSync(path.join(root,'assets/cast-b/shoe-fit.json'),JSON.stringify(output,null,2)+'\n');
fs.writeFileSync(path.join(outDir,'shoe-registration-evidence.json'),JSON.stringify(evidence,null,2)+'\n');
console.log(JSON.stringify({characters:Object.keys(output.characters),attachments:Object.keys(output.characters).length*20,blocked:evidence.blocked,evidence:'work/cast-b/shoe-registration-evidence.json'},null,2));
