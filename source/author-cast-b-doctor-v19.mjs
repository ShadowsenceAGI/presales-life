import {createCanvas,loadImage} from './render-cast-b.mjs';
import {castBArmHelpers as H} from './author-cast-b-arms-v5.mjs';

// The accepted SW greeting owns its complete SE reflection. Locomotion keeps
// all existing direction-specific paintings and bone timing.
export async function applyCastBDoctorV19(result,root){
 const ch=result.characters.xuan;
 ch.actionSymmetry={wave:{SE:'SW'}};
 const src='assets/cast-b-v19/xuan/rear-left-arms.png',key='cast_v19_xuan_rear_left';
 const im=await loadImage(root+'/'+src),c=createCanvas(im.width,im.height).getContext('2d');c.drawImage(im,0,0);
 const pixels=c.getImageData(0,0,im.width,im.height).data;
 result.images[key]={src};
 const defs={NE:{width:45,axes:[[333,200],[393,437],[475,700]],shoulder:[-19.5,-10.15],foreground:true},NW:{width:45,axes:[[896,200],[870,437],[917,700]],shoulder:[-14,-9],foreground:true},N:{width:49,axes:[[1445,200],[1445,437],[1450,700]],shoulder:[-20.6,-9.57],foreground:true}};
 for(const [i,[dir,f]]of Object.entries(defs).entries()){
  const d=ch.assets.directional[dir],old=ch.assets.body[dir==='NW'?'NE':dir],neck=old.artNeck;
  const width=f.width,oldOffset=old.renderOffset,offset=[oldOffset[0]+(neck[0]-.5)*(old.renderWidth-width),oldOffset[1]];
  d.waveBody={...old,renderWidth:width,renderOffset:offset,registration:{...old.registration,revision:'doctor-wave-v19',neckAnchorPreserved:true}};
  // Socket UVs are registered in the real screen-facing garment box. For NW
  // its painting offset is reflected too, not only its normalized U values.
  const rightOld=d.sockets.R,right=[(rightOld[0]-.5)*old.renderWidth+oldOffset[0],(rightOld[1]-.5)*old.renderHeight+oldOffset[1]];
  if(dir==='NW')right[0]-=2*oldOffset[0];
  const localSocket=([x,y])=>[(x-offset[0])/width+.5,(y-offset[1])/old.renderHeight+.5];
  const sockets={R:localSocket(right),L:localSocket(f.shoulder)};
  d.wavePose={...d.wavePose,sockets,restArmForeground:false,restArmLayer:'front'};
  const crop=H.blob(pixels,im.width,im.height,[i*im.width/3,0,(i+1)*im.width/3,im.height]);
  const [pivot,elbow,end]=f.axes.map(([x,y])=>[x-crop[0],y-crop[1]]),length=Math.hypot(elbow[0]-pivot[0],elbow[1]-pivot[1])+Math.hypot(end[0]-elbow[0],end[1]-elbow[1]);
  d.arms.wave.L={key,crop,pivot,elbow,end,unit:(ch.profile.upperArm+ch.profile.forearm)/length*1.04,outline:H.outline(pixels,im.width,crop),directional:true,authoredDirection:dir,anatomicalSide:'L',mirror:false,rootOcclusion:.16,sourceState:'wave-rest',sourceFile:src,socket:sockets.L,registration:{revision:'doctor-wave-v19',sourceAxes:f.axes,visibleSurface:'dorsal',thumbEdge:'body-facing-right'}};
 }
 return result;
}
