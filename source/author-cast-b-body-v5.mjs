import fs from 'node:fs';
import {createCanvas,loadImage} from './render-cast-b.mjs';

// Only the four original non-V2 torsos are replaced. The neck's old world
// anchor is retained; complete cloth is painted under independent arm assets.
export async function applyCastBBodyV5(result,root,{blob}){
 const ids=['linche','atuo','suke','xuan'],views=['S','SE','E','NE','N'];
 const src='assets/cast-b-v5/body/solid-torsos.png',key='cast_v5_solid_torsos';
 if(!fs.existsSync(root+'/'+src))throw Error('Missing Cast B V5 solid torsos');
 const im=await loadImage(root+'/'+src),cv=createCanvas(im.width,im.height),cx=cv.getContext('2d');cx.drawImage(im,0,0);
 const data=cx.getImageData(0,0,cv.width,cv.height).data;
 result.images[key]={src};
 const necks={
  linche:[[.50,.095],[.46,.085],[.42,.065],[.58,.065],[.50,.065]],
  atuo:[[.50,.11],[.47,.095],[.42,.065],[.56,.065],[.50,.065]],
  suke:[[.50,.095],[.47,.080],[.43,.060],[.57,.055],[.50,.055]],
  xuan:[[.50,.10],[.47,.08],[.43,.06],[.57,.055],[.50,.055]]
 };
 // Anatomical R/L, expressed in the actual screen-oriented garment box.
 // Shoulder roots lie inside cloth, beneath the natural sleeve cap.
 const sockets={S:{R:[.18,.23],L:[.82,.23]},SE:{R:[.22,.23],L:[.89,.21]},E:{R:[.33,.24],L:[.68,.22]},NE:{R:[.80,.24],L:[.14,.22]},N:{R:[.82,.23],L:[.18,.23]}};
 for(const [row,id]of ids.entries()){
  const ch=result.characters[id];ch.assets.directional??={};
  for(const [col,view]of views.entries()){
   const old=ch.assets.body[view],oldW=old.renderWidth??old.displayWidth??ch.profile.bodyW,oldH=old.renderHeight??ch.profile.bodyH,oldOffset=old.renderOffset??[0,0],oldNeck=old.artNeck??old.neck;
   const oldAnchor=[(oldNeck[0]-.5)*oldW+oldOffset[0],(oldNeck[1]-.5)*oldH+oldOffset[1]];
   const crop=blob(data,cv.width,cv.height,[col*cv.width/5,row*cv.height/4,(col+1)*cv.width/5,(row+1)*cv.height/4]);
   const uv=necks[id][col],W=oldW,H=oldH,offset=[oldAnchor[0]-(uv[0]-.5)*W,oldAnchor[1]-(uv[1]-.5)*H];
   const a={...old,key,crop,width:crop[2],height:crop[3],solidGarment:true,clipOutline:false,clothPatches:false,renderWidth:W,renderHeight:H,renderOffset:offset,artNeck:uv,registration:{revision:'solid-body-v5',neckAnchorPreserved:true}};
   delete a.artSockets;
   // The old collar polygon was in the old source atlas. Clear it rather than
   // repainting an unrelated sliver over the new short neck.
   delete a.collar;
   ch.assets.body[view]=a;
   const base=sockets[view],adjust=id==='suke'?.015:0;
   (ch.assets.directional[view]??={}).sockets={R:[...base.R],L:[...base.L]};
   ch.assets.directional[view].sockets.R[1]+=adjust;ch.assets.directional[view].sockets.L[1]+=adjust;
  }
  for(const [view,mirror]of [['NW','NE'],['W','E'],['SW','SE']]){
   const s=ch.assets.directional[mirror].sockets;
   (ch.assets.directional[view]??={}).sockets={R:[1-s.L[0],s.L[1]],L:[1-s.R[0],s.R[1]]};
  }
 }
 return result;
}
