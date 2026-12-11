import {createCanvas,loadImage} from './render-cast-b.mjs';
import {castBArmHelpers as H} from './author-cast-b-arms-v5.mjs';

// Independent anatomical hands for each view. R/L never mean screen left/right.
export async function applyCastBAnatomyV16(result,root){
 const ch=result.characters.tang;
 async function sheet(file,key){const src='assets/cast-b-v16/tang/'+file,im=await loadImage(root+'/'+src),c=createCanvas(im.width,im.height).getContext('2d');c.drawImage(im,0,0);result.images[key]={src};return{key,src,w:im.width,h:im.height,data:c.getImageData(0,0,im.width,im.height).data};}
 const arms=await sheet('relaxed-arms-corrected.png','cast_v16_tang_relaxed');
 const rows=[0,315,625,920,1280];
 const axes={
  E:{R:[[438,57],[451,166],[467,267]],L:[[839,59],[839,165],[842,266]]},
  W:{R:[[449,363],[446,470],[438,567]],L:[[837,361],[837,474],[824,570]]},
  NE:{R:[[442,670],[462,787],[490,877]],L:[[839,675],[847,780],[858,857]]},
  NW:{R:[[458,971],[449,1072],[449,1174]],L:[[840,967],[821,1089],[796,1180]]}
 };
 for(const[i,dir]of ['E','W','NE','NW'].entries()){
  const d=ch.assets.directional[dir];d.arms.idleWalk={};
  for(const[j,side]of ['R','L'].entries()){
   const crop=H.blob(arms.data,arms.w,arms.h,[j*arms.w/2,rows[i],(j+1)*arms.w/2,rows[i+1]]),points=axes[dir][side].map(([x,y])=>[x-crop[0],y-crop[1]]),[pivot,elbow,end]=points;
   const length=Math.hypot(elbow[0]-pivot[0],elbow[1]-pivot[1])+Math.hypot(end[0]-elbow[0],end[1]-elbow[1]);
   d.arms.idleWalk[side]={key:arms.key,crop,pivot,elbow,end,unit:(ch.profile.upperArm+ch.profile.forearm)/length,outline:H.outline(arms.data,arms.w,crop),directional:true,authoredDirection:dir,anatomicalSide:side,mirror:false,socket:d.sockets[side],sourceState:'idle-walk',sourceFile:arms.src,registration:{revision:'anatomy-v16',sourceAxes:axes[dir][side],independentAnatomicalPainting:true}};
  }
 }
 // Tuck only the hidden shoulder cap into the side torso; elbow and wrist stay fixed.
 ch.assets.directional.W.arms.idleWalk.R.capInset=3;
 for(const dir of ['NE','NW'])ch.assets.directional[dir].pantsRootFit={left:-12.4246,right:18.3987,overlap:3,releaseY:8,releaseX:6,openY:11};
 for(const dir of ['E','W'])ch.assets.directional[dir].pantsRootFit={left:-16.8566362545,right:9.46866986795,overlap:3,releaseY:8,releaseX:6,openY:11,walkOnly:true};
 const wave=await sheet('wave-rear.png','cast_v16_tang_wave_rear');
 const defs={
  NE:{region:[0,0,wave.w/2,wave.h],neck:[555,165],hem:[555,650],shoulderR:[682,279],elbow:[823,365],wrist:[901,182],handTip:[951,30],restShoulder:[339,298],restElbow:[321,485],restHand:[323,644],movingPolygon:[[690,232],[783,226],[831,137],[836,4],[1037,4],[1037,211],[934,433],[769,461],[695,393]]},
  NW:{region:[wave.w/2,0,wave.w,wave.h],neck:[1606,169],hem:[1606,647],shoulderR:[1760,278],elbow:[1932,323],wrist:[2051,176],handTip:[2120,40],restShoulder:[1418,308],restElbow:[1361,486],restHand:[1315,648],movingPolygon:[[1768,219],[1906,200],[1993,125],[1996,4],[2175,4],[2175,213],[2042,370],[1815,404]]}
 };
 for(const[dir,f]of Object.entries(defs)){
  const crop=H.blob(wave.data,wave.w,wave.h,f.region),local=([x,y])=>[x-crop[0],y-crop[1]],body=ch.assets.body.NE;
  const neckY=(body.artNeck[1]-.5)*body.renderHeight+body.renderOffset[1],hemY=body.renderOffset[1]+body.renderHeight/2;
  const a={key:wave.key,crop,sampling:'mipmap',unit:(hemY-neckY)/(f.hem[1]-f.neck[1]),movingPolygon:f.movingPolygon.map(local),motion:{elbowAmplitude:.035,wristAmplitude:.14},registration:{revision:'outward-wave-v16',direction:dir,anatomicalWaveSide:'R',sourceAspectPreserved:true}};
  for(const name of ['neck','hem','shoulderR','elbow','wrist','handTip','restShoulder','restElbow','restHand'])a[name]=local(f[name]);
  ch.assets.directional[dir].waveUpper=a;
 }
 return result;
}

