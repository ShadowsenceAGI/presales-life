import {createCanvas,loadImage} from './render-cast-b.mjs';
import {castBArmHelpers as H} from './author-cast-b-arms-v5.mjs';

export async function applyCastBWaveV11(result,root){
 const ch=result.characters.mom,dir=ch.assets.directional;
 const src='assets/cast-b-v11/mom/rest-NW-right.png',key='cast_v11_mom_rest_NW_right',im=await loadImage(root+'/'+src),c=createCanvas(im.width,im.height).getContext('2d');
 c.drawImage(im,0,0);const data=c.getImageData(0,0,im.width,im.height).data,crop=H.blob(data,im.width,im.height,[0,0,im.width,im.height]);
 const axes=[[550,230],[555,820],[536,1245]],wrist=[540,1025],local=([x,y])=>[x-crop[0],y-crop[1]],pts=axes.map(local),[pivot,elbow,end]=pts;
 const armAxisLength=Math.hypot(elbow[0]-pivot[0],elbow[1]-pivot[1])+Math.hypot(end[0]-elbow[0],end[1]-elbow[1]);
 result.images[key]={src};
 // Keep the existing rest-chain/socket. The new painting reverses the
 // erroneous hand silhouette as requested; the thumb points forward/left.
 dir.NW.arms.wave.L={key,crop,pivot,elbow,end,wrist:local(wrist),unit:(ch.profile.upperArm+ch.profile.forearm)/armAxisLength,perspectiveWidth:1.28,outline:H.outline(data,im.width,crop),directional:true,authoredDirection:'NW',anatomicalSide:'L',paintedHandShape:'right-hand rear-oblique',sourceState:'wave-rest',mirror:false,sourceFile:src,sourceAxes:axes,armAxisLength,surface:'rear-oblique right-hand shape; forward thumb on screen left',socket:dir.NW.sockets.L,registration:{revision:'mom-wave-v11-requested-hand',points:'shoulder / elbow / hand bone; separate measured wrist'}};
 const fits={
  NW:{wrist:local(wrist),width:1.30,length:1.38,blend:40},
  N:{wrist:dir.N.arms.wave.L.wrist,width:1.71,length:1.58,blend:18},
  S:{wrist:[65,208],width:1.87,length:1.27,blend:18},
  SW:{wrist:dir.SW.arms.wave.L.wrist,width:1.82,length:1.45,blend:40}
 };
 for(const [d,restHandFit]of Object.entries(fits))dir[d].wavePose={...dir[d].wavePose,restHandFit};
 return result;
}
