import fs from 'node:fs';
import {createCanvas,loadImage} from './render-cast-b.mjs';
export const castBArmDirections=['S','SE','E','NE','N','NW','W','SW'];
const ids=['mom','luo','linche','granny','atuo','suke','xuan','tang'];
// Cell order is anatomical R,L for two directions per row. These are distinct
// painted cells, never a mirrored reuse of a near arm for the hidden arm.
const bentAxes={
 S:{R:[[.57,.14],[.46,.62],[.45,.88]],L:[[.44,.14],[.55,.62],[.55,.88]]},
 SE:{R:[[.24,.14],[.35,.66],[.83,.88]],L:[[.24,.14],[.40,.66],[.85,.88]]},
 E:{R:[[.25,.12],[.29,.78],[.84,.86]],L:[[.27,.12],[.28,.79],[.86,.82]]},
 NE:{R:[[.24,.15],[.42,.84],[.86,.46]],L:[[.24,.15],[.42,.84],[.86,.46]]},
 N:{R:[[.40,.20],[.56,.79],[.78,.13]],L:[[.70,.20],[.43,.79],[.18,.13]]},
 NW:{R:[[.77,.17],[.61,.84],[.13,.35]],L:[[.77,.17],[.61,.84],[.13,.35]]},
 W:{R:[[.77,.14],[.66,.74],[.15,.88]],L:[[.76,.14],[.66,.74],[.15,.88]]},
 SW:{R:[[.74,.14],[.62,.59],[.15,.87]],L:[[.74,.14],[.62,.59],[.15,.87]]}
};
// Painted garment boxes, not the old logical full-body rectangle. Individual
// actor offsets keep sleeves nestled into shoulder fabric, without widening it.
const sockets={
 mom:{S:[[.15,.24],[.85,.24]],SE:[[.16,.25],[.85,.20]],E:[[.37,.27],[.60,.22]],NE:[[.81,.25],[.19,.20]],N:[[.85,.24],[.15,.24]]},
 luo:{S:[[.14,.29],[.86,.29]],SE:[[.17,.29],[.85,.23]],E:[[.37,.29],[.59,.24]],NE:[[.81,.28],[.18,.23]],N:[[.85,.29],[.15,.29]]},
 linche:{S:[[.15,.27],[.85,.27]],SE:[[.18,.28],[.84,.22]],E:[[.38,.29],[.59,.23]],NE:[[.81,.28],[.20,.23]],N:[[.85,.27],[.15,.27]]},
 granny:{S:[[.15,.25],[.85,.25]],SE:[[.17,.26],[.85,.21]],E:[[.38,.27],[.59,.22]],NE:[[.81,.26],[.20,.21]],N:[[.85,.25],[.15,.25]]},
 atuo:{S:[[.14,.27],[.86,.27]],SE:[[.17,.28],[.85,.22]],E:[[.38,.28],[.60,.23]],NE:[[.82,.27],[.18,.22]],N:[[.85,.27],[.15,.27]]},
 suke:{S:[[.15,.25],[.85,.25]],SE:[[.18,.26],[.83,.21]],E:[[.38,.27],[.59,.22]],NE:[[.81,.26],[.20,.21]],N:[[.85,.25],[.15,.25]]},
 xuan:{S:[[.14,.27],[.86,.27]],SE:[[.17,.28],[.84,.22]],E:[[.38,.28],[.59,.23]],NE:[[.81,.27],[.19,.22]],N:[[.85,.27],[.15,.27]]},
 tang:{S:[[.14,.28],[.86,.28]],SE:[[.17,.29],[.85,.23]],E:[[.37,.29],[.59,.24]],NE:[[.82,.28],[.18,.23]],N:[[.86,.28],[.14,.28]]}
};
function cellCrop(data,W,H,box){const [x0,y0,x1,y1]=box.map(Math.round),seen=new Uint8Array(W*H);let largest=[];for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const k=y*W+x;if(seen[k]||data[k*4+3]<110)continue;const q=[k];seen[k]=1;for(let z=0;z<q.length;z++){const p=q[z],xx=p%W,yy=p/W|0;for(const n of [xx>x0?p-1:-1,xx<x1-1?p+1:-1,yy>y0?p-W:-1,yy<y1-1?p+W:-1])if(n>=0&&!seen[n]&&data[n*4+3]>=110){seen[n]=1;q.push(n);}}if(q.length>largest.length)largest=q;}if(!largest.length)throw Error('Empty arm atlas cell');let l=x1,t=y1,r=x0,b=y0;for(const k of largest){l=Math.min(l,k%W);r=Math.max(r,k%W);t=Math.min(t,k/W|0);b=Math.max(b,k/W|0);}return [Math.max(x0,l-1),Math.max(y0,t-1),Math.min(x1-1,r+1)-Math.max(x0,l-1)+1,Math.min(y1-1,b+1)-Math.max(y0,t-1)+1];}
function scan(data,W,crop,v){const[x,y,w,h]=crop,Y=y+Math.round(h*v);let sum=0,count=0;for(let j=Math.max(y,Y-2);j<=Math.min(y+h-1,Y+2);j++)for(let i=x;i<x+w;i++)if(data[(j*W+i)*4+3]>130){sum+=i-x;count++;}return count?sum/count:w/2;}
function outline(data,W,r){const [x,y,w,h]=r,ls=[],rs=[];for(let j=1;j<h-1;j+=Math.max(2,Math.floor(h/40))){let a=w,b=0;for(let i=0;i<w;i++)if(data[((y+j)*W+x+i)*4+3]>120){a=Math.min(a,i);b=Math.max(b,i);}if(b>a){ls.push([a,j]);rs.push([b,j]);}}return [...ls,...rs.reverse()];}
function socketFor(id,dir,side){const i=castBArmDirections.indexOf(dir),view=i<=4?dir:castBArmDirections[8-i],flip=i>4,slot=flip?(side==='R'?1:0):(side==='R'?0:1),uv=sockets[id][view][slot];return [flip?1-uv[0]:uv[0],uv[1]];}
export const castBArmHelpers={blob:cellCrop,scan,outline};
export async function applyCastBArmsV5(result,root,helpers={}){
 const warnings=[],written=[];
 for(const id of ids){const ch=result.characters[id];if(!ch)continue;ch.assets.directional??={};
  for(const state of ['relaxed','bent']){
   const rel=`assets/cast-b-v5/arms/${id}-${state}.png`;if(!fs.existsSync(root+'/'+rel)){warnings.push(rel);continue;}
   const im=await loadImage(root+'/'+rel),cv=createCanvas(im.width,im.height),cx=cv.getContext('2d');cx.drawImage(im,0,0);const data=cx.getImageData(0,0,cv.width,cv.height).data,key=`cast_v5_${id}_arms_${state}`;result.images[key]={src:rel};
   for(const [di,dir]of castBArmDirections.entries())for(const [si,side]of ['R','L'].entries()){
    const row=Math.floor(di/2),col=di%2*2+si,crop=cellCrop(data,cv.width,cv.height,[col*cv.width/4,row*cv.height/4,(col+1)*cv.width/4,(row+1)*cv.height/4]),w=crop[2],h=crop[3];
    let axes;if(state==='relaxed')axes=[.15,.55,.88].map(v=>[scan(data,cv.width,crop,v),h*v]);else axes=bentAxes[dir][side].map(([u,v])=>[w*u,h*v]);
    const d=ch.assets.directional[dir]??={};d.arms??={relaxed:{},bent:{}};d.arms[state]??={};d.sockets??={};d.sockets[side]??=socketFor(id,dir,side);
    const relaxed=d.arms.relaxed?.[side],unit=relaxed?.unit??(ch.profile.upperArm+ch.profile.forearm)/(Math.hypot(axes[1][0]-axes[0][0],axes[1][1]-axes[0][1])+Math.hypot(axes[2][0]-axes[1][0],axes[2][1]-axes[1][1]));
    d.arms[state][side]={key,crop,pivot:axes[0],elbow:axes[1],end:axes[2],unit,outline:outline(data,cv.width,crop),authoredDirection:dir,anatomicalSide:side,mirror:false,socket:d.sockets[side],sourceState:state,sourceFile:rel};written.push(`${id}:${dir}:${side}:${state}`);
   }
  }
 }
 result.version='cast-b-20261030-eight-direction-v5';return {written:written.length,missingFiles:warnings};
}
