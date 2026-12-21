import {applyCastBRearArmV18} from './author-cast-b-rear-arm-v18.mjs';
import {applyCastBDoctorV19} from './author-cast-b-doctor-v19.mjs';
import {applyCastBDoctorRestV20} from './author-cast-b-doctor-rest-v20.mjs';
import fs from 'node:fs';
import {applyCastBV2} from './author-cast-b-v2.mjs';
import {applyCastBHeadV3} from './author-cast-b-head-v3.mjs';
import {applyCastBV4} from './author-cast-b-v4.mjs';
import {applyCastBBodyV5} from './author-cast-b-body-v5.mjs';
import {applyCastBArmsV5} from './author-cast-b-arms-v5.mjs';
import {applyCastBLowerV5} from './author-cast-b-lower-v5.mjs';
import {applyCastBBodyV6} from './author-cast-b-body-v6.mjs';
import {applyCastBLowerV6} from './author-cast-b-lower-v6.mjs';
import {applyCastBNeckV7} from './author-cast-b-neck-v7.mjs';
import {applyCastBOverallsV7} from './author-cast-b-overalls-v7.mjs';
import {applyCastBWaveV8} from './author-cast-b-wave-v8.mjs';
import {applyCastBWaveV9} from './author-cast-b-wave-v9.mjs';
import {applyCastBWaveV91} from './author-cast-b-wave-v9-1.mjs';
import {applyCastBWaveV10} from './author-cast-b-wave-v10.mjs';
import {applyCastBWaveV11} from './author-cast-b-wave-v11.mjs';
import {applyCastBRestV12} from './author-cast-b-rest-v12.mjs';
import {applyCastBBodyV13} from './author-cast-b-body-v13.mjs';
import {applyCastBDetailV14} from './author-cast-b-detail-v14.mjs';
import {applyCastBSeamsV15} from './author-cast-b-seams-v15.mjs';
import {applyCastBAnatomyV16} from './author-cast-b-anatomy-v16.mjs';
import {applyCastBSymmetryV17} from './author-cast-b-symmetry-v17.mjs';
import {applyCastBDoctorSymmetryV21} from './author-cast-b-doctor-symmetry-v21.mjs';
import {applyCastBDoctorDepthV22} from './author-cast-b-doctor-depth-v22.mjs';
import {createRequire} from 'node:module';
import {createCanvas,Image,root} from './render-npc-v12-1.mjs';
const {loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
const folder=root+'/assets/cast-b',people=JSON.parse(fs.readFileSync(folder+'/people.json')),views=['S','SE','E','NE','N'];
const profiles={mom:{head:68,bodyH:45,bodyW:40,upperLeg:17,lowerLeg:16,upperArm:15,forearm:12.5,hip:7.5,spine:39,ankle:10,walkStride:28,walkCycles:1.35,runStride:44,runCycles:2.05},luo:{head:67,bodyH:47,bodyW:44,upperLeg:18,lowerLeg:17,upperArm:16,forearm:13,hip:8.4,spine:42,ankle:10,walkStride:30,walkCycles:1.25,runStride:46,runCycles:1.9},linche:{head:69,bodyH:44,bodyW:40,upperLeg:17.5,lowerLeg:17,upperArm:15,forearm:12.5,hip:7.6,spine:40,ankle:10.5,walkStride:31,walkCycles:1.5,runStride:50,runCycles:2.3},granny:{elder:true,head:69,bodyH:43,bodyW:49,upperLeg:15,lowerLeg:14,upperArm:14,forearm:12,hip:8.7,spine:37,ankle:11,walkStride:24,walkCycles:1.18,runStride:35,runCycles:1.65},atuo:{head:71,bodyH:43,bodyW:43,upperLeg:17,lowerLeg:16.5,upperArm:15.5,forearm:13,hip:8.2,spine:40,ankle:10.5,walkStride:31,walkCycles:1.5,runStride:51,runCycles:2.3},suke:{head:70,bodyH:50,bodyW:38,upperLeg:17,lowerLeg:16,upperArm:15,forearm:12.5,hip:7.4,spine:40,ankle:10,walkStride:27,walkCycles:1.4,runStride:44,runCycles:2.1},xuan:{head:67,bodyH:46,bodyW:43,upperLeg:18,lowerLeg:17,upperArm:15.5,forearm:13,hip:8.2,spine:42,ankle:10,walkStride:30,walkCycles:1.3,runStride:46,runCycles:2.0},tang:{head:68,bodyH:45,bodyW:45,upperLeg:17,lowerLeg:16,upperArm:16,forearm:13,hip:8.5,spine:40,ankle:11,walkStride:28,walkCycles:1.25,runStride:42,runCycles:1.85}};
// Atlas gutters are authored by image; measure each real component rather than assuming a uniform crop.
const rowBounds={mom:[0,210,396,584,757,906,1090,1280],luo:[0,199,395,590,783,924,1095,1280],linche:[0,212,396,595,782,921,1082,1280],granny:[0,213,418,598,778,922,1090,1280],atuo:[0,204,391,596,793,937,1102,1280],suke:[0,192,414,602,786,925,1109,1280],xuan:[0,194,376,574,765,923,1094,1280],tang:[0,194,378,583,780,929,1101,1280]};
function blob(data,W,H,box){let [x0,y0,x1,y1]=box.map(Math.round),seen=new Uint8Array(W*H),best=[];for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){let k=y*W+x;if(seen[k]||data[k*4+3]<110)continue;let q=[k];seen[k]=1;for(let z=0;z<q.length;z++){let a=q[z],xx=a%W,yy=(a/W)|0;for(const b of [xx>x0?a-1:-1,xx<x1-1?a+1:-1,yy>y0?a-W:-1,yy<y1-1?a+W:-1])if(b>=0&&!seen[b]&&data[b*4+3]>=110){seen[b]=1;q.push(b);}}if(q.length>best.length)best=q;}let l=W,t=H,r=0,b=0;for(const k of best){l=Math.min(l,k%W);r=Math.max(r,k%W);t=Math.min(t,(k/W)|0);b=Math.max(b,(k/W)|0);}return [l-1,t-1,r-l+3,b-t+3];}
function scan(data,W,crop,v){const[x,y,w,h]=crop,Y=y+Math.round(h*v);let sum=0,count=0;for(let j=Math.max(y,Y-2);j<=Math.min(y+h-1,Y+2);j++)for(let i=x;i<x+w;i++)if(data[(j*W+i)*4+3]>130){sum+=i-x;count++;}return count?sum/count:w/2;}
function outline(data,W,r){const [x,y,w,h]=r,ls=[],rs=[];for(let j=1;j<h-1;j+=Math.max(2,Math.floor(h/32))){let a=w,b=0;for(let i=0;i<w;i++)if(data[((y+j)*W+x+i)*4+3]>120){a=Math.min(a,i);b=Math.max(b,i);}if(b>a){ls.push([a,j]);rs.push([b,j]);}}return [...ls,...rs.reverse()];}
const result={version:'cast-b-20261029',images:{},characters:{}};
for(const [id,p] of Object.entries(profiles)){p.bodyH+=12;p.bodyW+=12;p.spine+=10;p.hip+=1.8;p.upperArm+=2;p.forearm+=1.5;}
const shoeFile=folder+'/shoe-fit.json',shoeFit=fs.existsSync(shoeFile)?JSON.parse(fs.readFileSync(shoeFile)):{};
for(const person of people){const id=person.id,im=await loadImage(folder+'/'+id+'-atlas.png');const cv=createCanvas(im.width,im.height),c=cv.getContext('2d');c.drawImage(im,0,0);const data=c.getImageData(0,0,im.width,im.height).data,W=im.width,H=im.height,key='cast_'+id;
 result.images[key]={src:'assets/cast-b/'+id+'-atlas.png'};
 const ch={...person,profile:profiles[id],skin:'#f4be98',legRadii:[id==='granny'?8:7,id==='granny'?7:6.3,id==='granny'?6:5.5],assets:{head:{},body:{},arms:{relaxed:{},bent:{}},shoes:{}}};result.characters[id]=ch;
 for(let j=0;j<5;j++){let view=views[j],parts=[];for(let row=0;row<7;row++){const ys=rowBounds[id],crop=blob(data,W,H,[Math.max(0,(j-.09)*W/5),ys[row]*H/1280,Math.min(W,(j+1.09)*W/5),ys[row+1]*H/1280]);parts.push({key,crop,width:crop[2],height:crop[3]});}
 const head=parts[0],hr=head.crop;head.pivot=[hr[2]*[.51,.56,.65,.60,.5][j],hr[3]*[.96,.96,.96,.94,.97][j]];head.neckOverlap=1;ch.assets.head[view]=head;
 const body=parts[1];body.neck=[[.5,.13],[.48,.13],[.39,.12],[.53,.12],[.5,.12]][j];body.neck[1]+={mom:.075,luo:.02,linche:.045,granny:.02,atuo:.02,suke:.02,xuan:.04,tang:.02}[id];body.sockets=[[[.14,.28],[.86,.28]],[[.18,.28],[.82,.22]],[[.40,.28],[.54,.22]],[[.76,.28],[.22,.22]],[[.86,.28],[.14,.28]]][j];body.displayWidth=profiles[id].bodyW*[1,.94,.8,.94,1][j];ch.assets.body[view]=body;
 for(let row=2;row<6;row++){const a=parts[row],r=a.crop,w=r[2],h=r[3],bent=row>=4,px=scan(data,W,r,.13),bottom=scan(data,W,r,.87);a.pivot=[px,h*.14];if(!bent){a.elbow=[scan(data,W,r,.53),h*.53];a.end=[bottom,h*.89];}else{const dir=bottom>px?1:-1;a.elbow=[px-dir*w*.12,h*.73];a.end=[dir>0?w*.84:w*.17,h*.79];}a.outline=outline(data,W,r);(ch.assets.arms[bent?'bent':'relaxed'][view]??=[]).push(a);}
 const shoe=parts[6],w=shoe.crop[2],h=shoe.crop[3];shoe.pivot=[w*[.5,.34,.30,.38,.5][j],h*.17];shoe.heel=[w*(j===0||j===4?.5:.12),h*.88];shoe.toe=[w*(j===0||j===4?.5:.9),h*(j===4?.78:.96)];shoe.unit=profiles[id].ankle/(h*.75);ch.assets.shoes[view]={flat:shoe};
 }
 const fit=shoeFit.characters?.[id];if(fit){ch.assets.shoes=fit.views;result.images['cast_'+id+'_shoes']={src:'assets/cast-b/'+id+'-shoes.png'};}
 const group=people.indexOf(person)<4?1:2,row=people.indexOf(person)%4,pantsKey='cast_pants_'+group,legImage=await loadImage(folder+'/trousers'+group+'.png'),lc=createCanvas(legImage.width,legImage.height),lctx=lc.getContext('2d');lctx.drawImage(legImage,0,0);const ld=lctx.getImageData(0,0,lc.width,lc.height).data;
 result.images[pantsKey]={src:'assets/cast-b/trousers'+group+'.png'};ch.assets.pants={};
 for(let j=0;j<5;j++){const crop=blob(ld,lc.width,lc.height,[j*lc.width/5,row*lc.height/4,(j+1)*lc.width/5,(row+1)*lc.height/4]);if(j===4)crop[2]=Math.ceil(crop[2]*.5);if(group===1&&j===3&&[0,3].includes(row)){const remove=crop[2]*.37;crop[0]+=Math.round(remove);crop[2]-=Math.round(remove);}const w=crop[2],h=crop[3],a={key:pantsKey,crop,pivot:[scan(ld,lc.width,crop,.10),h*.10],knee:[scan(ld,lc.width,crop,.56),h*.56],end:[scan(ld,lc.width,crop,.95),h*.96],displayWidth:id==='granny'?20:18.5,outline:outline(ld,lc.width,crop)};ch.assets.pants[views[j]]=a;}
}
if(fs.existsSync(folder+'/momshoe.png'))result.images.cast_mom_shoes_NE={src:'assets/cast-b/momshoe.png'};
// The public archive contains the original 19 atlases. V2–V22 require
// additional historical paintings from the local art workspace.
if(process.argv.includes('--base')){
  fs.writeFileSync(folder+'/base.js','window.CAST_B='+JSON.stringify(result)+';\n');
} else {
await applyCastBV2(result,root,{blob,scan,outline});
applyCastBHeadV3(result);
await applyCastBV4(result,root,{blob,scan,outline});
await applyCastBBodyV5(result,root,{blob,scan,outline});
const armsV5=await applyCastBArmsV5(result,root,{blob,scan,outline});
if(armsV5.missingFiles.length)throw Error('Missing V5 arm sources: '+armsV5.missingFiles.join(', '));
await applyCastBLowerV5(result,root,{blob,scan,outline});
await applyCastBBodyV6(result,root);
await applyCastBLowerV6(result,root);
await applyCastBOverallsV7(result,root);
applyCastBNeckV7(result);
await applyCastBWaveV8(result,root);
applyCastBWaveV9(result);
applyCastBWaveV91(result);
await applyCastBWaveV10(result,root);
await applyCastBWaveV11(result,root);
await applyCastBRestV12(result,root);
await applyCastBBodyV13(result,root);
await applyCastBDetailV14(result,root);
await applyCastBSeamsV15(result,root);
await applyCastBAnatomyV16(result,root);
applyCastBSymmetryV17(result);
await applyCastBRearArmV18(result,root);
await applyCastBDoctorV19(result,root);
await applyCastBDoctorRestV20(result,root);
applyCastBDoctorSymmetryV21(result);
applyCastBDoctorDepthV22(result);
result.version='cast-b-20261031-doctor-depth-v22';
fs.writeFileSync(folder+'/manifest.json',JSON.stringify(result,null,2));fs.writeFileSync(folder+'/manifest.js','window.CAST_B='+JSON.stringify(result)+';\n');
}
console.log('Authored '+Object.keys(result.characters).length+' actors; '+Object.keys(result.images).length+' atlases');
