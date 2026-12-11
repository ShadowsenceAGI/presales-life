import fs from 'node:fs';
import {createCanvas,loadImage} from './render-cast-b.mjs';

// Bind attachments to the actual painted garment, not its old logical box.
// All tables use source-view SE; the runtime mirrors them together for SW.
export async function applyCastBV4(result,root,{blob,scan,outline}){
 const ids=['mom','luo','linche','granny','atuo','suke','xuan','tang'];
 const women=new Set(['mom','linche','granny','suke']);
 const depth={mom:.33,luo:.26,linche:1,granny:.26,atuo:.95,suke:.31,xuan:.70,tang:.13};
 const farSocket={mom:[.79,.16],luo:[.81,.18],linche:[.78,.15],granny:[.80,.18],atuo:[.78,.16],suke:[.79,.15],xuan:[.78,.16],tang:[.80,.18]};
 const path='assets/cast-b-v4/far-arms-SE.png',key='cast_v4_far_arms_SE';
 const im=await loadImage(root+'/'+path),cv=createCanvas(im.width,im.height),cx=cv.getContext('2d');cx.drawImage(im,0,0);
 const data=cx.getImageData(0,0,cv.width,cv.height).data;result.images[key]={src:path};
 const neckFit=JSON.parse(fs.readFileSync(root+'/assets/cast-b-v4/neck-fit-SE.json','utf8')).characters;
 for(const [i,id]of ids.entries()){
  const ch=result.characters[id],col=i%4,row=Math.floor(i/4),crop=blob(data,cv.width,cv.height,[col*cv.width/4,row*cv.height/2,(col+1)*cv.width/4,(row+1)*cv.height/2]);
  const h=crop[3],a={key,crop,pivot:[scan(data,cv.width,crop,.17),h*.17],elbow:[scan(data,cv.width,crop,.55),h*.55],end:[scan(data,cv.width,crop,.91),h*.91],outline:outline(data,cv.width,crop),perspectiveWidth:.88};
  ch.assets.arms.relaxed.SE[1]=a;
  ch.assets.body.SE.artSockets=[null,farSocket[id]];
  const fit=neckFit[id].SE;
  // Source neck and collar already overlap. A flat skin bridge produces a
  // conspicuous rectangular patch over the original shaded neck artwork.
  Object.assign(ch.assets.head.SE,{pivot:fit.head.pivot,neckOverlap:fit.head.neckOverlap,neckHalfWidth:0});
  Object.assign(ch.assets.body.SE,fit.body);
  ch.profile.runArmStyle=women.has(id)?'ahe':'bent';
  ch.profile.standingLateralDepth=depth[id];
 }
 result.version='cast-b-20261029-shoulder-v4';
}
