import {createCanvas,loadImage} from './render-cast-b.mjs';
import {castBArmHelpers as H} from './author-cast-b-arms-v5.mjs';

// Each pair is independently painted for SW: anatomical R on the source
// left (inner hand), anatomical L on the right (back of hand, thumb forward).
const sheets=[
 {file:'luo-linche-SW.png',ids:['luo','linche'],axes:[
  {R:[[526,96],[471,256],[420,406]],L:[[1010,96],[1052,264],[1101,415]]},
  {R:[[534,600],[468,769],[418,915]],L:[[1009,598],[1057,773],[1101,918]]}
 ]},
 {file:'granny-suke-SW.png',ids:['granny','suke'],axes:[
  {R:[[455,142],[398,303],[352,461]],L:[[943,143],[993,310],[1049,468]]},
  {R:[[455,676],[401,832],[350,992]],L:[[940,679],[992,839],[1055,1008]]}
 ]},
 {file:'atuo-xuan-SW.png',ids:['atuo','xuan'],axes:[
  {R:[[517,89],[453,279],[395,424]],L:[[1009,89],[1062,288],[1125,435]]},
  {R:[[521,591],[464,777],[407,934]],L:[[1013,591],[1069,785],[1132,939]]}
 ]},
 {file:'tang-SW.png',ids:['tang'],axes:[
  {R:[[551,204],[485,460],[410,696]],L:[[1229,205],[1302,470],[1350,708]]}
 ]}
];
export async function applyCastBDetailV14(result,root){
 for(const sheet of sheets){
  const src='assets/cast-b-v14/'+sheet.file,key='cast_v14_'+sheet.ids.join('_')+'_SW';
  const image=await loadImage(root+'/'+src),cv=createCanvas(image.width,image.height),c=cv.getContext('2d');c.drawImage(image,0,0);
  const pixels=c.getImageData(0,0,image.width,image.height).data;result.images[key]={src};
  for(const[row,id]of sheet.ids.entries()){
   const ch=result.characters[id],d=ch.assets.directional.SW;
   for(const[col,side]of ['R','L'].entries()){
    const crop=H.blob(pixels,image.width,image.height,[col*image.width/2,row*image.height/sheet.ids.length,(col+1)*image.width/2,(row+1)*image.height/sheet.ids.length]);
    const sourceAxes=sheet.axes[row][side],axes=sourceAxes.map(([x,y])=>[x-crop[0],y-crop[1]]),[pivot,elbow,end]=axes;
    const length=Math.hypot(elbow[0]-pivot[0],elbow[1]-pivot[1])+Math.hypot(end[0]-elbow[0],end[1]-elbow[1]);
    d.arms.relaxed[side]={key,crop,pivot,elbow,end,unit:(ch.profile.upperArm+ch.profile.forearm)/length,outline:H.outline(pixels,image.width,crop),directional:true,authoredDirection:'SW',anatomicalSide:side,mirror:false,socket:d.sockets[side],sourceState:'relaxed',sourceFile:src,sourceAxes,surface:side==='L'?'left hand dorsal; thumb forward':'right hand inner-medial; thumb forward',registration:{revision:'handedness-v14',points:'measured shoulder/elbow/hand center'}};
   }
  }
 }
 const mom=result.characters.mom;
 const sideHead=mom.assets.head.E;
 sideHead.pivot[1]-=4*sideHead.crop[3]/(sideHead.displayHeight||mom.profile.head);
 sideHead.registration={...(sideHead.registration||{}),revision:'neck-alignment-v14',lowerDesignPx:4};
 mom.assets.directional.S.arms.wave.R.rootOcclusion=.08;
 const tang=result.characters.tang;
 tang.assets.head.SE.pivot[0]=100;
 tang.assets.head.SE.registration={...(tang.assets.head.SE.registration||{}),revision:'tang-neck-axis-v14',sourcePixelsUnchanged:true};
 const src='assets/cast-b-v14/tang-back-body.png',key='cast_v14_tang_back_body',image=await loadImage(root+'/'+src),cv=createCanvas(image.width,image.height),c=cv.getContext('2d');c.drawImage(image,0,0);
 const pixels=c.getImageData(0,0,image.width,image.height).data,crop=H.blob(pixels,image.width,image.height,[0,0,image.width,image.height]);result.images[key]={src};
 const old=tang.assets.body.N,oldH=old.renderHeight,oldW=old.renderWidth,oldOffset=old.renderOffset;
 const neck={x:0,y:(old.neck[1]-.5)*tang.profile.bodyH},hem=oldOffset[1]+oldH/2;
 const shoulders=Object.fromEntries(['R','L'].map(side=>{const uv=tang.assets.directional.N.sockets[side];return[side,{x:(uv[0]-.5)*oldW+oldOffset[0],y:(uv[1]-.5)*oldH+oldOffset[1]}];}));
 const sourceNeck=[555,145],scale=(hem-neck.y)/(crop[1]+crop[3]-sourceNeck[1]),width=crop[2]*scale,height=crop[3]*scale,uv=([x,y])=>[(x-crop[0])/crop[2],(y-crop[1])/crop[3]],artNeck=uv(sourceNeck);
 const offset=[neck.x-(artNeck[0]-.5)*width,neck.y-(artNeck[1]-.5)*height];
 tang.assets.body.N={...old,key,crop,width:crop[2],height:crop[3],renderWidth:width,renderHeight:height,renderOffset:offset,artNeck,solidGarment:true,registration:{revision:'tang-natural-armholes-v14',sourceNeck,neckAnchorPreserved:true,hemAnchorPreserved:true,sourceAspectPreserved:true}};
 for(const side of ['R','L']){const a=shoulders[side];tang.assets.directional.N.sockets[side]=[(a.x-offset[0])/width+.5,(a.y-offset[1])/height+.5];}
 tang.assets.directional.N.armLayerPolicy={fullForegroundSides:['R','L'],excludeRunning:true,runSleeveCaps:{
  R:[[0,0],[95,0],[95,163],[85,166],[70,170],[50,174],[30,176],[12,174],[0,169]],
  L:[[0,0],[95,0],[95,169],[83,174],[65,176],[45,174],[25,170],[10,166],[0,163]]
 }};
 tang.assets.directional.S.arms.wave.R.rootOcclusion=.08;
 tang.assets.directional.S.wavePose={...(tang.assets.directional.S.wavePose||{}),shoulderCover:{side:'R',offset:[1,3.5],radii:[8,12]}};
 return result;
}
