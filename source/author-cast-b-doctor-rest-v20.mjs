import {createCanvas,loadImage} from './render-cast-b.mjs';
import {castBArmHelpers as H} from './author-cast-b-arms-v5.mjs';

// The lowered left arm is drawn in its real camera plane, attached to the
// torso. It has its own neutral pose instead of inheriting a walking hand.
export async function applyCastBDoctorRestV20(result,root){
 const ch=result.characters.xuan,key='cast_v20_xuan_torso_left',src='assets/cast-b-v20/xuan/torso-left-arm.png';
 const im=await loadImage(root+'/'+src),c=createCanvas(im.width,im.height).getContext('2d');c.drawImage(im,0,0);
 const data=c.getImageData(0,0,im.width,im.height).data;result.images[key]={src};
 const definitions={
  NE:{neck:[367,166],hem:[367,675],shoulder:[219,264],elbow:[209,453],wrist:[205,576],hand:[205,617],thumb:'forward-right',surface:'palm-side-edge'},
  NW:{neck:[922,168],hem:[922,683],shoulder:[798,296],elbow:[783,473],wrist:[752,602],hand:[750,652],thumb:'forward-left',surface:'dorsal-outer'},
  W:{neck:[1481,158],hem:[1481,681],shoulder:[1492,297],elbow:[1491,477],wrist:[1476,602],hand:[1479,657],thumb:'forward-left',surface:'dorsal-outer'}
 };
 for(const[i,[dir,f]]of Object.entries(definitions).entries()){
  const d=ch.assets.directional[dir],body=d.waveBody||ch.assets.body[dir==='W'?'E':'NE'];
  const crop=H.blob(data,im.width,im.height,[i*im.width/3,0,(i+1)*im.width/3,im.height]),local=([x,y])=>[x-crop[0],y-crop[1]];
  const neckY=(body.artNeck[1]-.5)*body.renderHeight+body.renderOffset[1],hemY=body.renderOffset[1]+body.renderHeight/2;
  const art={key,crop,sampling:'mipmap',unit:(hemY-neckY)/(f.hem[1]-f.neck[1]),widthScale:1.2,registration:{revision:'doctor-rest-v20',direction:dir,anatomicalSide:'L',thumbDirection:f.thumb,visibleSurface:f.surface,continuousShoulderCloth:true,renderWidthFit:'retains previous coat and raised-shoulder envelope'},sourceFile:src};
  for(const name of ['neck','hem','shoulder','elbow','wrist','hand'])art[name]=local(f[name]);
  // The new far-arm air gap must not expose the oversized hidden hip patch.
  // Preserve the central trouser face behind the coat vent; release at hem.
  if(dir==='NE')art.pantsMask=[[290,0],[1200,0],[1200,1700],[-500,1700],[-500,690],[235,680],[270,648],[290,620]].map(local);
  d.waveRestBody=art;
 }
 return result;
}
