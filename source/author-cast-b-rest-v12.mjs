import {createCanvas,loadImage} from './render-cast-b.mjs';
import {castBArmHelpers as H} from './author-cast-b-arms-v5.mjs';

// Directional pairs: anatomical R (far) and L (near), independently drawn.
// Registration is measured on the actual new art, not a mirrored bone swap.
const landmarks={
 SW:{R:{axis:[[553,212],[487,480],[408,701]],wrist:[435,586]},L:{axis:[[1227,215],[1299,480],[1350,725]],wrist:[1340,608]}},
 NW:{R:{axis:[[567,170],[635,450],[670,699]],wrist:[662,587]},L:{axis:[[1225,200],[1153,467],[1124,722]],wrist:[1134,595]}}
};
export async function applyCastBRestV12(result,root){
 const ch=result.characters.mom;
 for(const[dir,pair]of Object.entries(landmarks)){
  const src=`assets/cast-b-v12/mom/relaxed-${dir}.png`,key=`cast_v12_mom_rest_${dir}`;
  const im=await loadImage(root+'/'+src),ctx=createCanvas(im.width,im.height).getContext('2d');ctx.drawImage(im,0,0);
  const data=ctx.getImageData(0,0,im.width,im.height).data;result.images[key]={src};
  const d=ch.assets.directional[dir];d.arms.idleWalk={};
  for(const[i,side]of ['R','L'].entries()){
   const row=pair[side],crop=H.blob(data,im.width,im.height,[i*im.width/2,0,(i+1)*im.width/2,im.height]),local=([x,y])=>[x-crop[0],y-crop[1]],axis=row.axis.map(local),[pivot,elbow,end]=axis;
   const length=Math.hypot(elbow[0]-pivot[0],elbow[1]-pivot[1])+Math.hypot(end[0]-elbow[0],end[1]-elbow[1]);
   d.arms.idleWalk[side]={key,crop,pivot,elbow,end,wrist:local(row.wrist),unit:(ch.profile.upperArm+ch.profile.forearm)/length,outline:H.outline(data,im.width,crop),directional:true,authoredDirection:dir,anatomicalSide:side,mirror:false,socket:d.sockets[side],sourceState:'idle-walk',sourceFile:src,sourceAxes:row.axis,surface:side==='L'?'left hand dorsal outer face; thumb forward':'right hand inner/medial side; thumb forward',registration:{revision:'mom-rest-v12',points:'shoulder cap center / elbow / hand center; separate measured wrist'}};
  }
 }
 const n=ch.assets.directional.N;
 n.arms.idleWalk=Object.fromEntries(['R','L'].map(side=>[side,{...n.arms.relaxed[side],rootOcclusion:.42}]));
 n.restPose={distalForegroundSides:['R','L']};
 ch.assets.directional.SE.restPose={walkArmSwing:.40};
 return result;
}
