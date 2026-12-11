import fs from 'node:fs';
import {createCanvas,loadImage} from './render-cast-b.mjs';

// Coordinates below are measurements of the approved raster, in source pixels.
// There is no sleeve-removal mask and no geometry that repaints the clothing.
const GROUPS={A:[['mom','S'],['mom','SE'],['luo','S'],['luo','SE'],['linche','S'],['linche','SE'],['granny','S'],['granny','SE']],B:[['atuo','S'],['atuo','SE'],['suke','S'],['suke','SE'],['xuan','S'],['xuan','SE'],['tang','S'],['tang','SE']]};
const FIT={
 mom:{S:{neck:[204,144],waist:203,cut:434,maxW:40,shoulders:[[87,178],[321,178]],collar:[[155,136],[204,153],[254,136],[266,172],[145,172]]},SE:{neck:[573,145],waist:586,cut:434,maxW:37.5,shoulders:[[473,180],[682,174]],collar:[[529,131],[571,153],[617,157],[636,183],[521,177]]}},
 luo:{S:{neck:[955,111],waist:955,maxW:47,shoulders:[[824,192],[1085,192]],collar:[[914,109],[955,122],[996,109],[1010,155],[901,155]]},SE:{neck:[1352,116],waist:1359,maxW:42.5,shoulders:[[1227,193],[1466,184]],collar:[[1312,106],[1353,123],[1398,128],[1412,166],[1302,151]]}},
 linche:{S:{neck:[204,605],waist:205,maxW:48,shoulders:[[81,656],[328,656]],collar:[[159,615],[205,638],[251,615],[270,670],[141,670]]},SE:{neck:[587,610],waist:594,maxW:44,shoulders:[[475,657],[691,650]],collar:[[534,602],[581,628],[630,643],[651,677],[526,662]]}},
 granny:{S:{neck:[973,616],waist:971,cut:910,maxW:46,shoulders:[[838,654],[1100,654]],collar:[[930,607],[973,632],[1016,607],[1047,662],[905,662]]},SE:{neck:[1364,611],waist:1361,cut:910,maxW:42,shoulders:[[1233,650],[1464,649]],collar:[[1317,590],[1355,617],[1402,639],[1423,668],[1307,647]]}},
 atuo:{S:{neck:[208,136],waist:210,maxW:52,shoulders:[[91,195],[331,195]],collar:[[157,129],[207,154],[259,129],[276,180],[143,180]]},SE:{neck:[606,139],waist:602,maxW:46,shoulders:[[482,200],[706,181]],collar:[[565,124],[607,149],[654,157],[674,189],[553,179]]}},
 suke:{S:{neck:[952,136],waist:953,maxW:47,shoulders:[[843,188],[1058,188]],collar:[[911,118],[951,152],[995,118],[1019,181],[886,181]]},SE:{neck:[1344,143],waist:1350,maxW:43,shoulders:[[1232,186],[1445,181]],collar:[[1305,119],[1344,146],[1386,158],[1411,187],[1293,171]]}},
 xuan:{S:{neck:[208,577],waist:210,maxW:52,shoulders:[[83,648],[337,648]],collar:[[157,567],[208,582],[260,567],[281,614],[137,614]]},SE:{neck:[607,576],waist:610,maxW:47,shoulders:[[482,650],[710,642]],collar:[[567,562],[606,582],[646,577],[668,614],[550,610]]}},
 tang:{S:{neck:[961,574],waist:962,maxW:50,shoulders:[[839,658],[1088,658]],collar:[[914,561],[960,575],[1007,561],[1030,609],[890,609]]},SE:{neck:[1344,580],waist:1357,maxW:45,shoulders:[[1236,654],[1453,649]],collar:[[1305,565],[1343,582],[1386,579],[1409,620],[1288,610]]}}
};

function opaqueBounds(p,w,h,region){
 const [l,t,r,b]=region.map(Math.round);let x0=r,y0=b,x1=l,y1=t,count=0;
 for(let y=t;y<b;y++)for(let x=l;x<r;x++)if(p[(y*w+x)*4+3]>180){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);count++;}
 if(count<100)throw Error('V6 torso cell is empty');return [x0-1,y0-1,x1-x0+3,y1-y0+3];
}
export async function applyCastBBodyV6(result,root){
 for(const[group,slots]of Object.entries(GROUPS)){
  const src=`assets/cast-b-v6/body/group-${group}.png`,key=`cast_v6_torso_${group.toLowerCase()}`;
  if(!fs.existsSync(root+'/'+src))throw Error('Missing V6 tailored body '+src);
  const im=await loadImage(root+'/'+src),cv=createCanvas(im.width,im.height),cx=cv.getContext('2d');cx.drawImage(im,0,0);const data=cx.getImageData(0,0,im.width,im.height).data;
  result.images[key]={src};
  for(const[index,[id,view]]of slots.entries()){
   const ch=result.characters[id],old=ch.assets.body[view],fit=FIT[id][view],row=index>>2,col=index%4;
   // The B sheet's two left coats extend just beyond a mathematical 384px cell.
   // These gutter boundaries retain the complete silhouettes without a cutoff.
   const gutter=group==='B'?[0,414,776,1158,1536]:[0,394,765,1168,1536];
   const crop=opaqueBounds(data,im.width,im.height,[gutter[col],row*512,gutter[col+1],(row+1)*512]);
   if(fit.cut)crop[3]=Math.min(crop[3],fit.cut-crop[1]);
   const oldH=old.renderHeight??old.displayHeight??ch.profile.bodyH,oldOffset=old.renderOffset??[0,0],hem=oldOffset[1]+oldH/2;
   const scale=Math.min(oldH/crop[3],fit.maxW/crop[2]),height=crop[3]*scale,width=crop[2]*scale;
   const uv=([x,y])=>[(x-crop[0])/crop[2],(y-crop[1])/crop[3]];
   const artNeck=uv(fit.neck),offset=[-(fit.waist-crop[0]-crop[2]/2)*scale,hem-height/2];
   const body={...old,key,crop,width:crop[2],height:crop[3],solidGarment:true,clipOutline:false,clothPatches:false,renderWidth:width,renderHeight:height,renderOffset:offset,artNeck,collar:fit.collar.map(uv),registration:{revision:'tailored-body-v6',sourceAspectPreserved:true,sourceNeck:fit.neck,sourceShoulders:fit.shoulders,sourceWaist:fit.waist,hemAnchor:hem}};
   delete body.artSockets;ch.assets.body[view]=body;
   ch.assets.directional??={};const sockets={R:uv(fit.shoulders[0]),L:uv(fit.shoulders[1])};(ch.assets.directional[view]??={}).sockets=sockets;
   const head=ch.assets.head[view];head.neckHalfWidth=group==='B'?(id==='suke'?2.9:3.25):0;head.neckOverlap=.7;
   if(id==='linche'&&view==='S')head.pivot=[95,178];
   if(view==='SE')(ch.assets.directional.SW??={}).sockets={R:[1-sockets.L[0],sockets.L[1]],L:[1-sockets.R[0],sockets.R[1]]};
  }
 }
 return result;
}
