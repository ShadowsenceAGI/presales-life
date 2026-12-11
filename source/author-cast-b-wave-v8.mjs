import fs from 'node:fs';
import {createCanvas,loadImage} from './render-cast-b.mjs';
import {castBArmHelpers} from './author-cast-b-arms-v5.mjs';
export const castBWaveDirections=['S','SE','E','NE','N','NW','W','SW'];
// Per-view measurements in absolute SOURCE pixels: shoulder, elbow, wrist,
// longest-finger tip. They are not copied normalized coordinates.
export const castBWaveAxes={
 mom:[
  [[325,301],[224,286],[182,188],[165,70]],
  [[783,315],[710,285],[677,190],[666,77]],
  [[1091,326],[1151,290],[1197,192],[1204,77]],
  [[1489,309],[1557,282],[1612,188],[1620,76]],
  [[202,743],[281,701],[324,600],[329,490]],
  [[648,741],[725,704],[777,609],[802,504]],
  [[1166,729],[1085,704],[1027,610],[1017,495]],
  [[1633,720],[1569,695],[1527,611],[1511,507]]
 ],
 luo:[
  [[295,376],[183,338],[133,244],[129,120]],
  [[675,376],[572,337],[512,243],[497,126]],
  [[916,381],[995,344],[1027,241],[1020,123]],
  [[1295,377],[1389,335],[1426,240],[1447,124]],
  [[144,853],[235,799],[276,712],[295,600]],
  [[519,853],[610,794],[656,707],[680,598]],
  [[1033,859],[936,822],[895,726],[897,604]],
  [[1431,856],[1330,807],[1275,718],[1249,602]]
 ],
 linche:[
  [[330,309],[224,292],[194,196],[176,80]],
  [[773,310],[680,291],[644,205],[622,100]],
  [[1037,310],[1101,311],[1152,215],[1145,101]],
  [[1483,310],[1543,284],[1581,205],[1605,106]],
  [[192,743],[308,709],[348,633],[360,533]],
  [[735,747],[650,707],[632,634],[624,532]],
  [[1176,743],[1097,719],[1048,642],[1045,535]],
  [[1590,740],[1488,706],[1427,628],[1407,531]]
 ],
 granny:[
  [[295,315],[194,291],[134,204],[111,104]],
  [[682,323],[583,287],[523,209],[496,113]],
  [[939,322],[999,296],[1050,208],[1049,112]],
  [[1264,314],[1361,282],[1406,203],[1416,108]],
  [[133,808],[232,778],[278,696],[299,602]],
  [[520,807],[620,773],[660,687],[669,594]],
  [[1036,806],[952,773],[900,703],[884,601]],
  [[1435,811],[1335,782],[1271,699],[1240,601]]
 ],
 atuo:[
  [[284,352],[199,334],[158,242],[151,121]],
  [[688,353],[587,332],[547,245],[537,119]],
  [[908,364],[966,343],[1007,238],[998,117]],
  [[1245,353],[1328,340],[1374,238],[1400,118]],
  [[139,858],[211,836],[263,725],[280,622]],
  [[518,855],[597,833],[656,727],[653,620]],
  [[1031,855],[954,833],[896,735],[884,613]],
  [[1426,855],[1342,836],[1273,740],[1262,620]]
 ],
 suke:[
  [[333,311],[231,287],[179,204],[156,96]],
  [[754,310],[657,287],[602,204],[575,98]],
  [[1054,313],[1125,288],[1195,208],[1194,93]],
  [[1432,314],[1540,289],[1576,208],[1596,96]],
  [[173,743],[276,721],[324,637],[339,531]],
  [[582,742],[681,718],[718,640],[729,537]],
  [[1177,751],[1074,720],[1007,644],[999,530]],
  [[1602,745],[1501,715],[1436,639],[1403,534]]
 ],
 xuan:[
  [[300,333],[211,310],[161,205],[134,84]],
  [[743,326],[654,305],[597,209],[558,94]],
  [[1059,335],[1119,310],[1170,204],[1174,86]],
  [[1463,346],[1552,316],[1604,205],[1621,92]],
  [[177,763],[270,740],[302,634],[318,519]],
  [[600,760],[698,732],[740,642],[761,541]],
  [[1153,770],[1082,734],[1037,641],[1031,517]],
  [[1600,771],[1505,741],[1432,644],[1399,534]]
 ],
 tang:[
  [[326,314],[227,287],[185,200],[165,96]],
  [[768,310],[669,277],[629,198],[603,96]],
  [[1065,314],[1149,294],[1190,204],[1197,100]],
  [[1483,318],[1573,287],[1615,205],[1630,94]],
  [[185,747],[276,703],[317,621],[334,513]],
  [[757,739],[662,704],[618,619],[597,520]],
  [[1190,741],[1105,699],[1051,621],[1043,512]],
  [[1641,731],[1537,692],[1490,620],[1484,514]]
 ]
};

export async function applyCastBWaveV8(result,root){
 for(const[id,axes]of Object.entries(castBWaveAxes)){
  const ch=result.characters[id];if(!ch)continue;
  const src=`assets/cast-b-v8/wave/${id}-wave.png`,key=`cast_v8_${id}_wave_right`;
  if(!fs.existsSync(root+'/'+src))throw Error('Missing wave source '+src);
  const im=await loadImage(root+'/'+src),cv=createCanvas(im.width,im.height),c=cv.getContext('2d');c.drawImage(im,0,0);const data=c.getImageData(0,0,im.width,im.height).data;
  result.images[key]={src};
  for(const[i,dir]of castBWaveDirections.entries()){
   const row=i>>2,col=i%4,crop=castBArmHelpers.blob(data,im.width,im.height,[col*im.width/4,row*im.height/2,(col+1)*im.width/4,(row+1)*im.height/2]);
   const pts=axes[i].map(([x,y])=>[x-crop[0],y-crop[1]]),[pivot,elbow,wrist,handTip]=pts;
   const armAxisLength=Math.hypot(elbow[0]-pivot[0],elbow[1]-pivot[1])+Math.hypot(wrist[0]-elbow[0],wrist[1]-elbow[1]),unit=(ch.profile.upperArm+ch.profile.forearm)/armAxisLength;
   const palmLength=Math.hypot(handTip[0]-wrist[0],handTip[1]-wrist[1]),targetHand=ch.profile.head*.135;
   ch.assets.directional??={};const d=ch.assets.directional[dir]??={};d.arms??={};d.arms.wave??={};
   d.arms.wave.R={key,crop,pivot,elbow,wrist,end:[...wrist],handTip,unit,directional:true,authoredDirection:dir,anatomicalSide:'R',sourceState:'wave',mirror:false,sourceFile:src,sourceAxes:axes[i],armAxisLength,palmLength,handScale:Math.min(1,targetHand/(palmLength*unit)),socket:d.sockets?.R,registration:{revision:'wave-v8-source-measured',points:'shoulder / elbow / wrist / finger tip'}};
  }
 }
 return result;
}
