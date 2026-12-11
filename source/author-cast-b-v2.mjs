import fs from 'node:fs';
import {createCanvas,loadImage} from './render-cast-b.mjs';

// Garment registration only. Accepted head, arm, shoe and anatomical profiles
// are deliberately inherited without changing even a single anchor.
export async function applyCastBV2(result,root,helpers){
 const {blob,scan,outline}=helpers,views=['S','SE','E','NE','N'];
 const fit={mom:{w:.80,h:45,pants:22},luo:{w:.85,h:59},granny:{w:.76,h:45,pants:24},tang:{w:.88,h:57,pants:24}};
 const rows={mom:[390,675,985],granny:[400,700,990],tang:[345,655,990]};
 for(const [id,f] of Object.entries(fit)){
  const path=`assets/cast-b-v2/${id}-torso.png`;
  if(!fs.existsSync(root+'/'+path))throw Error('Missing approved garment '+path);
  const im=await loadImage(root+'/'+path),cv=createCanvas(im.width,im.height),c=cv.getContext('2d');c.drawImage(im,0,0);const d=c.getImageData(0,0,cv.width,cv.height).data,key='cast_v2_'+id+'_torso';
  result.images[key]={src:path};const ch=result.characters[id];
  for(let j=0;j<5;j++){
   const a=ch.assets.body[views[j]],crop=blob(d,cv.width,cv.height,[j*cv.width/5,0,(j+1)*cv.width/5,cv.height]);
   // Bib garment stops above the fixed crotch in the source sheet. The two
   // independent trouser attachments own everything below the upper hip.
   if(id==='mom'||id==='granny')crop[3]=Math.round(crop[3]*(id==='mom'?.68:.77));
   const neckU=[.5,.49,.40,.54,.5][j],neckV=id==='mom'?.105:id==='luo'?.10:.08;
   const W=a.displayWidth*f.w,H=f.h,oldH=ch.profile.bodyH;
   Object.assign(a,{key,crop,width:crop[2],height:crop[3],solidGarment:true,renderWidth:W,renderHeight:H,renderOffset:[(a.neck[0]-.5)*a.displayWidth-(neckU-.5)*W,(a.neck[1]-.5)*oldH-(neckV-.5)*H]});
  }
  if(!f.pants)continue;
  const lp=`assets/cast-b-v2/${id}-garment.png`,li=await loadImage(root+'/'+lp),lc=createCanvas(li.width,li.height),ctx=lc.getContext('2d');ctx.drawImage(li,0,0);const ld=ctx.getImageData(0,0,lc.width,lc.height).data,pk='cast_v2_'+id+'_pants';result.images[pk]={src:lp};
  for(let j=0;j<5;j++)ch.assets.pants[views[j]]=[0,1].map(row=>{
   const crop=blob(ld,lc.width,lc.height,[j*lc.width/5,rows[id][row]*lc.height/1024,(j+1)*lc.width/5,rows[id][row+1]*lc.height/1024]),w=crop[2],h=crop[3];
   return {key:pk,crop,pivot:[scan(ld,lc.width,crop,.10),h*.10],knee:[scan(ld,lc.width,crop,.56),h*.56],end:[scan(ld,lc.width,crop,.95),h*.96],displayWidth:f.pants,rootInset:11,outline:outline(ld,lc.width,crop)};
  });
 }
 result.version='cast-b-20261029-garment-v2';
}
