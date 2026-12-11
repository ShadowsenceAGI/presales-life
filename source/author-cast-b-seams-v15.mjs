import {createCanvas,loadImage} from './render-cast-b.mjs';
import {castBArmHelpers as H} from './author-cast-b-arms-v5.mjs';

export async function applyCastBSeamsV15(result,root){
 const ch=result.characters.tang;
 async function sheet(file,key){const src='assets/cast-b-v15/tang/'+file,im=await loadImage(root+'/'+src),cv=createCanvas(im.width,im.height),c=cv.getContext('2d');c.drawImage(im,0,0);result.images[key]={src};return{key,w:im.width,h:im.height,pixels:c.getImageData(0,0,im.width,im.height).data};}
 const body=await sheet('torso.png','cast_v15_tang_torso');
 for(const[i,view]of ['E','NE'].entries()){
  const old=ch.assets.body[view],crop=H.blob(body.pixels,body.w,body.h,[i*body.w/2,0,(i+1)*body.w/2,body.h]);
  const oldW=old.renderWidth,oldH=old.renderHeight,off=old.renderOffset;
  const oldNeck=old.artNeck?[(old.artNeck[0]-.5)*oldW+off[0],(old.artNeck[1]-.5)*oldH+off[1]]:[(old.neck[0]-.5)*old.displayWidth,(old.neck[1]-.5)*ch.profile.bodyH];
  const hem=off[1]+oldH/2,sourceNeck=i?[1101,89]:[423,109],sourceHem=i?944:942,unit=(hem-oldNeck[1])/(sourceHem-sourceNeck[1]);
  const width=crop[2]*unit,height=crop[3]*unit,uv=([x,y])=>[(x-crop[0])/crop[2],(y-crop[1])/crop[3]],neck=uv(sourceNeck),offset=[oldNeck[0]-(neck[0]-.5)*width,oldNeck[1]-(neck[1]-.5)*height];
  ch.assets.body[view]={...old,key:body.key,crop,width:crop[2],height:crop[3],renderWidth:width,renderHeight:height,renderOffset:offset,artNeck:neck,solidGarment:true,clipOutline:false,clothPatches:false,collar:null,sampling:'mipmap',registration:{revision:'seam-v15',sourceNeck,sourceHem,sourceAspectPreserved:true}};
  for(const dir of i?['NE','NW']:['E','W'])for(const side of ['R','L']){const sock=ch.assets.directional[dir].sockets[side],x=(sock[0]-.5)*oldW+off[0],y=(sock[1]-.5)*oldH+off[1];ch.assets.directional[dir].sockets[side]=[(x-offset[0])/width+.5,(y-offset[1])/height+.5];}
 }
 const wave=await sheet('wave-upper.png','cast_v15_tang_wave_upper'),side=await sheet('wave-side.png','cast_v15_tang_wave_side');
 const defs={
  E:{sheet:side,region:[0,0,side.w/2,side.h],neck:[553,221],hem:[553,613],shoulderR:[519,320],elbow:[640,389],wrist:[704,260],handTip:[704,108],restShoulder:[513,308],restElbow:[475,447],restHand:[475,545],movingPolygon:[[595,435],[585,325],[633,90],[781,70],[794,300],[735,430]]},
  W:{sheet:side,region:[side.w/2,0,side.w,side.h],neck:[1505,235],hem:[1505,614],shoulderR:[1415,334],elbow:[1345,384],wrist:[1261,278],handTip:[1232,150],restShoulder:[1538,347],restElbow:[1518,476],restHand:[1495,586],movingPolygon:[[1410,426],[1285,428],[1176,281],[1174,125],[1320,121],[1412,300]]},
  NE:{sheet:wave,region:[0,wave.h/2,wave.w/2,wave.h],neck:[439,641],hem:[439,931],shoulderR:[520,704],elbow:[583,752],wrist:[604,664],handTip:[602,564],restShoulder:[329,713],restElbow:[321,827],restHand:[334,906],movingPolygon:[[548,795],[544,720],[540,551],[657,542],[671,725],[636,798]]},
  NW:{sheet:wave,region:[wave.w/2,wave.h/2,wave.w,wave.h],neck:[1084,646],hem:[1084,931],shoulderR:[1180,710],elbow:[1212,715],wrist:[1201,657],handTip:[1200,569],restShoulder:[984,730],restElbow:[947,830],restHand:[924,926],movingPolygon:[[1164,745],[1155,682],[1140,550],[1265,541],[1280,693],[1240,758]]}
 };
 for(const[dir,f]of Object.entries(defs)){
  const crop=H.blob(f.sheet.pixels,f.sheet.w,f.sheet.h,f.region),local=pt=>[pt[0]-crop[0],pt[1]-crop[1]],body=ch.assets.body[dir==='E'||dir==='W'?'E':'NE'];
  const neckY=(body.artNeck[1]-.5)*body.renderHeight+body.renderOffset[1],hemY=body.renderOffset[1]+body.renderHeight/2;
  const art={key:f.sheet.key,crop,sampling:'mipmap',unit:(hemY-neckY)/(f.hem[1]-f.neck[1]),movingPolygon:f.movingPolygon.map(local),motion:{elbowAmplitude:.065,wristAmplitude:.18},registration:{revision:'unified-shoulder-v15',direction:dir,anatomicalWaveSide:'R',sourceAspectPreserved:true}};
  for(const name of ['neck','hem','shoulderR','elbow','wrist','handTip','restShoulder','restElbow','restHand'])art[name]=local(f[name]);
  ch.assets.directional[dir].waveUpper=art;
 }
 return result;
}
