import {createCanvas,loadImage} from './render-cast-b.mjs';
import {castBArmHelpers as H} from './author-cast-b-arms-v5.mjs';

// One canonical posterior LEFT hand: dorsal surface, thumb toward the torso.
// NW is the existing whole-actor reflection; run and wave keep V17 paintings.
export async function applyCastBRearArmV18(result,root){
 const ch=result.characters.tang,d=ch.assets.directional.NE;
 const src='assets/cast-b-v18/tang/left-arm-rear.png',key='cast_v18_tang_rear_left';
 const im=await loadImage(root+'/'+src),c=createCanvas(im.width,im.height).getContext('2d');c.drawImage(im,0,0);
 const data=c.getImageData(0,0,im.width,im.height).data,crop=H.blob(data,im.width,im.height,[0,0,im.width,im.height]);
 const sourceAxes=[[450,458],[508,820],[561,1160]],local=p=>[p[0]-crop[0],p[1]-crop[1]], [pivot,elbow,end]=sourceAxes.map(local);
 const length=Math.hypot(elbow[0]-pivot[0],elbow[1]-pivot[1])+Math.hypot(end[0]-elbow[0],end[1]-elbow[1]);
 const body=ch.assets.body.NE,old=d.sockets.L;
 const socketOverride=[old[0]+2/body.renderWidth,old[1]+2.4/body.renderHeight];
 result.images[key]={src};
 d.arms.idleWalk.L={key,crop,pivot,elbow,end,unit:(ch.profile.upperArm+ch.profile.forearm)/length,
  outline:H.outline(data,im.width,crop),directional:true,authoredDirection:'NE',anatomicalSide:'L',mirror:false,
  socket:socketOverride,socketOverride,sourceState:'idle-walk',sourceFile:src,
  registration:{revision:'rear-left-v18',sourceAxes,visibleSurface:'dorsal-ulnar',thumbEdge:'body-facing-right',socketShiftDesignPx:[2,2.4]}};
 return result;
}
