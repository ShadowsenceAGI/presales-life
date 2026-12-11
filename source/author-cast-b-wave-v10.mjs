import {createCanvas,loadImage} from './render-cast-b.mjs';
import {castBArmHelpers as H} from './author-cast-b-arms-v5.mjs';

// Absolute points measured on the new native-alpha paintings. Every slot is
// an independently painted anatomical side; no runtime mirroring is used.
const raised={
 SW:{cell:0,axes:[[500,520],[328,460],[230,280],[205,74]],surface:'three-quarter right palm'},
 W:{cell:1,axes:[[1164,540],[1000,483],[903,283],[901,75]],surface:'right hand ulnar edge'},
 NW:{cell:2,axes:[[1702,535],[1850,480],[1945,278],[1997,72]],surface:'right hand dorsum'}
};
const resting={
 W:{cell:2,axes:[[1101,133],[1098,360],[1068,590]],wrist:[1069,472],surface:'left hand lateral dorsum; thumb forward'},
 NW:{cell:3,axes:[[1495,134],[1515,373],[1560,590]],wrist:[1538,489],surface:'left hand oblique dorsum'},
 N:{cell:4,axes:[[1886,133],[1910,371],[1919,586]],wrist:[1917,479],surface:'left hand dorsum; medial thumb, nails visible'},
 SW:{cell:0,axes:[[460,240],[603,723],[620,1215]],wrist:[621,1006],surface:'left hand front-lateral; thumb toward torso'}
};
export async function applyCastBWaveV10(result,root){
 const ch=result.characters.mom;
 const images={
  right:{key:'cast_v10_mom_wave_R',src:'assets/cast-b-v10/mom/right-wave-west.png',cols:3},
  left:{key:'cast_v10_mom_rest_L',src:'assets/cast-b-v10/mom/left-relaxed-five.png',cols:5},
  leftSW:{key:'cast_v10_mom_rest_SW_L',src:'assets/cast-b-v10/mom/left-relaxed-SW.png',cols:1}
 };
 for(const v of Object.values(images)){const im=await loadImage(root+'/'+v.src),c=createCanvas(im.width,im.height).getContext('2d');c.drawImage(im,0,0);Object.assign(v,{im,data:c.getImageData(0,0,im.width,im.height).data});result.images[v.key]={src:v.src};}
 const make=(im,row,dir,side,state)=>{
  const crop=H.blob(im.data,im.im.width,im.im.height,[row.cell*im.im.width/im.cols,0,(row.cell+1)*im.im.width/im.cols,im.im.height]);
  const local=pt=>[pt[0]-crop[0],pt[1]-crop[1]],pts=row.axes.map(local),[pivot,elbow,end]=pts;
  const armAxisLength=Math.hypot(elbow[0]-pivot[0],elbow[1]-pivot[1])+Math.hypot(end[0]-elbow[0],end[1]-elbow[1]);
  const a={key:im.key,crop,pivot,elbow,end,unit:(ch.profile.upperArm+ch.profile.forearm)/armAxisLength,outline:H.outline(im.data,im.im.width,crop),directional:true,authoredDirection:dir,anatomicalSide:side,sourceState:state,mirror:false,sourceFile:im.src,sourceAxes:row.axes,armAxisLength,surface:row.surface,socket:ch.assets.directional[dir].sockets[side],registration:{revision:'mom-wave-v10-directional',points:'individually measured source landmarks'}};
  if(side==='R'){a.wrist=end;a.handTip=pts[3];a.handScale=1;a.palmLength=Math.hypot(pts[3][0]-end[0],pts[3][1]-end[1]);}
  else a.wrist=local(row.wrist);
  return a;
 };
 for(const [dir,row]of Object.entries(raised))ch.assets.directional[dir].arms.wave.R=make(images.right,row,dir,'R','wave');
 for(const [dir,row]of Object.entries(resting)){
  const d=ch.assets.directional[dir];d.arms.wave.L=make(dir==='SW'?images.leftSW:images.left,row,dir,'L','wave-rest');
  d.wavePose={...d.wavePose};delete d.wavePose.restHandFit;
 }
 // The accepted front pose keeps its source; only the palm mass is matched.
 ch.assets.directional.S.wavePose={...ch.assets.directional.S.wavePose,restHandFit:{wrist:[65,208],width:1.3,length:1.12,blend:18}};
 return result;
}
