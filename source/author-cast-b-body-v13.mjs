import {createCanvas,loadImage} from './render-cast-b.mjs';
import {castBArmHelpers as H} from './author-cast-b-arms-v5.mjs';

function local(art,uv){const m=art.mirror?-1:1;return{x:((uv[0]-.5)*art.renderWidth+art.renderOffset[0])*m,y:(uv[1]-.5)*art.renderHeight+art.renderOffset[1]};}
function inverse(art,p){const m=art.mirror?-1:1;return[(p.x/m-art.renderOffset[0])/art.renderWidth+.5,(p.y-art.renderOffset[1])/art.renderHeight+.5];}
export async function applyCastBBodyV13(result,root){
 const ch=result.characters.mom;
 // Smooth overlap around the existing independently animated trouser roots.
 // Only the lower corners are trimmed; source cloth, waist and centre remain.
 for(const view of ['SE','NE'])ch.assets.body[view].roundedHem={start:.70,inset:.10};
 const src='assets/cast-b-v13/mom/back-armless.png',key='cast_v13_mom_back_armless',im=await loadImage(root+'/'+src),ctx=createCanvas(im.width,im.height).getContext('2d');ctx.drawImage(im,0,0);
 const data=ctx.getImageData(0,0,im.width,im.height).data,crop=H.blob(data,im.width,im.height,[0,0,im.width,im.height]);crop[3]=1030-crop[1]+1;
 result.images[key]={src};
 const old=ch.assets.body.N,neck=local(old,old.artNeck),hem=old.renderOffset[1]+old.renderHeight/2;
 const shoulders=Object.fromEntries(['R','L'].map(side=>[side,local(old,ch.assets.directional.N.sockets[side])]));
 const sourceNeck=[625,180],scale=(hem-neck.y)/(1030-sourceNeck[1]),uv=([x,y])=>[(x-crop[0])/crop[2],(y-crop[1])/crop[3]],artNeck=uv(sourceNeck),width=crop[2]*scale,height=crop[3]*scale;
 const a={...old,key,crop,width:crop[2],height:crop[3],renderWidth:width,renderHeight:height,renderOffset:[neck.x-(artNeck[0]-.5)*width,neck.y-(artNeck[1]-.5)*height],artNeck,mirror:false,solidGarment:true,roundedHem:{start:.72,inset:.10},collar:[[430,150],[625,173],[818,148],[823,226],[625,246],[428,226]].map(uv),registration:{revision:'mom-body-v13-armless',sourceNeck,sourceCut:1030,neckAnchorPreserved:true,shoulderAnchorsPreserved:true}};
 ch.assets.body.N=a;
 for(const side of ['R','L'])ch.assets.directional.N.sockets[side]=inverse(a,shoulders[side]);
 ch.assets.directional.N.armLayerPolicy={fullForegroundSides:['R','L']};
 delete ch.assets.directional.N.restPose.distalForegroundSides;
 // The accepted side head is forward of its bone; connect the old collar
 // to that visible lower jaw without moving the head a second time.
 Object.assign(ch.assets.head.E,{neckBridgeForward:3.5,neckHalfWidth:4,neckBridgeTop:-5,neckBridgeBottom:6.3,neckBehindBody:true,neckSkin:'#fbd5b4'});
 return result;
}
