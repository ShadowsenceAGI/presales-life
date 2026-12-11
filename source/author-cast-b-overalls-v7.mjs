import fs from 'node:fs';
import {createCanvas,loadImage} from './render-cast-b.mjs';

// Native, separately drawn views. The fourth mother drawing is a NW source,
// deliberately registered as a mirrored NE torso; limbs retain their 8 views.
const VIEWS=['S','SE','E','NE','N'];
const FIT={
 mom:{gutters:[0,490,930,1280,1695,2172],
  S:{neck:[250,160],cut:535},SE:{neck:[696,153],cut:535},
  E:{neck:[1043,112],cut:575},NE:{neck:[1463,116],cut:535,mirror:true},N:{neck:[1904,114],cut:535}},
 granny:{gutters:[0,480,940,1272,1690,2172],
  S:{neck:[250,161],cut:535},SE:{neck:[708,158],cut:535},
  E:{neck:[1057,121],cut:550},NE:{neck:[1492,117],cut:535},N:{neck:[1913,115],cut:535}}
};
function localPoint(art,profile,uv,{logical=false,flip=1}={}){
 const w=logical?(art.displayWidth||profile.bodyW):(art.renderWidth||art.displayWidth||profile.bodyW);
 const h=logical?(art.displayHeight||profile.bodyH):(art.renderHeight||art.displayHeight||profile.bodyH);
 const off=logical?[0,0]:(art.renderOffset||[0,0]),m=art.mirror?-1:1;
 return {x:((uv[0]-.5)*w+off[0])*m*flip,y:(uv[1]-.5)*h+off[1]};
}
function inversePoint(art,p){const m=art.mirror?-1:1;return[(p.x/m-art.renderOffset[0])/art.renderWidth+.5,(p.y-art.renderOffset[1])/art.renderHeight+.5];}
function cropBounds(d,w,h,l,r,cut){let x0=r,y0=h,x1=l,y1=0;for(let y=0;y<cut;y++)for(let x=l;x<r;x++)if(d[(y*w+x)*4+3]>200){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}if(x1<=x0)throw Error('Empty overall source');return[x0-1,y0-1,x1-x0+3,cut-y0+1];}

export async function applyCastBOverallsV7(result,root){
 for(const id of ['mom','granny']){
  const ch=result.characters[id],src=`assets/cast-b-v7/overalls/${id}-torso-color.png`,key=`cast_v7_overalls_${id}`;
  if(!fs.existsSync(root+'/'+src))throw Error('Missing final native overall source: '+src);
  const im=await loadImage(root+'/'+src),cv=createCanvas(im.width,im.height),c=cv.getContext('2d');c.drawImage(im,0,0);const d=c.getImageData(0,0,im.width,im.height).data;
  result.images[key]={src};
  for(const[vi,view]of VIEWS.entries()){
   const fit=FIT[id][view],old=ch.assets.body[view],dirs=view==='SE'?['SE','SW']:view==='E'?['E','W']:view==='NE'?['NE','NW']:[view];
   const preserved={};for(const dir of dirs){preserved[dir]={};for(const side of ['R','L']){const socket=ch.assets.directional[dir]?.sockets?.[side];if(socket)preserved[dir][side]=localPoint(old,ch.profile,socket);}}
   const neck=localPoint(old,ch.profile,old.artNeck||old.neck,{logical:!old.artNeck}),oldH=old.renderHeight||ch.profile.bodyH,hem=(old.renderOffset?.[1]||0)+oldH/2;
   const crop=cropBounds(d,im.width,im.height,FIT[id].gutters[vi],FIT[id].gutters[vi+1],fit.cut),scale=(hem-neck.y)/(fit.cut-fit.neck[1]);
   const width=crop[2]*scale,height=crop[3]*scale,m=fit.mirror?-1:1;
   const uv=([x,y])=>[(x-crop[0])/crop[2],(y-crop[1])/crop[3]],artNeck=uv(fit.neck);
   const renderOffset=[neck.x/m-(artNeck[0]-.5)*width,neck.y-(artNeck[1]-.5)*height];
   const body={...old,key,crop,width:crop[2],height:crop[3],solidGarment:true,clipOutline:false,clothPatches:false,mirror:!!fit.mirror,sampling:'mipmap',renderWidth:width,renderHeight:height,renderOffset,artNeck,
    registration:{revision:'continuous-overalls-v7',sourceAspectPreserved:true,sourcePixelsUnchanged:true,sourceView:fit.mirror?'NW':view,displayView:view,sourceNeck:fit.neck,sourceCutY:fit.cut,hemAnchor:hem,preservedNeckLocal:neck}};
   // A source-local rim below the attachment keeps the natural shirt/collar
   // in front of the short existing skin bridge. No head or limb crop changes.
   body.collar=[[-37,0],[0,4],[37,0],[44,27],[-44,27]].map(([dx,dy])=>uv([fit.neck[0]+dx,fit.neck[1]+dy]));
   delete body.artSockets;ch.assets.body[view]=body;
   for(const dir of dirs)for(const side of ['R','L'])if(preserved[dir][side])ch.assets.directional[dir].sockets[side]=inversePoint(body,preserved[dir][side]);
  }
 }
 return result;
}
