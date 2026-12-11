import fs from 'node:fs';
import {createCanvas,loadImage} from './render-cast-b.mjs';

const DIRECTIONS=['S','SE','E','NE','N','NW','W','SW'];
const IDS=['mom','luo','linche','granny','atuo','suke','xuan','tang'];
const WIDTH={mom:22,luo:18.5,linche:18.5,granny:24,atuo:18.5,suke:18.5,xuan:18.5,tang:24};
// Keep the approved garment widths and one physical shoe size through the
// turn. Projected heel-to-mouth height is not a reliable shoe-size measure:
// rear diagonals make it short without changing the size of the real shoe.
const SHOE_WIDTH={S:14.5,SE:18.5,E:21.45,NE:18.5,N:13.5,NW:18.5,W:21.45,SW:18.5};
const REPAIR={luo:{SE:0,E:1},suke:{E:0,W:1},tang:{SE:0}};
const FIT={
 S:{p:[.50,.15],heel:[.50,.80],toe:[.50,.96],mouth:[.29,.71,.18]},
 SE:{p:[.34,.16],heel:[.12,.73],toe:[.86,.94],mouth:[.17,.51,.19]},
 E:{p:[.35,.13],heel:[.10,.90],toe:[.94,.94],mouth:[.15,.56,.15]},
 NE:{p:[.42,.24],heel:[.25,.94],toe:[.88,.40],mouth:[.24,.59,.27]},
 N:{p:[.50,.18],heel:[.50,.96],toe:[.50,.65],mouth:[.28,.72,.21]},
 NW:{p:[.61,.24],heel:[.78,.94],toe:[.10,.40],mouth:[.43,.78,.27]},
 W:{p:[.65,.13],heel:[.92,.90],toe:[.06,.94],mouth:[.44,.85,.15]},
 SW:{p:[.66,.16],heel:[.88,.73],toe:[.14,.94],mouth:[.49,.83,.19]}
};

function simplify(points,tolerance=.35){
 if(points.length<3)return points;
 const a=points[0],b=points.at(-1),dx=b[0]-a[0],dy=b[1]-a[1],d2=dx*dx+dy*dy;let max=0,index=0;
 for(let i=1;i<points.length-1;i++){const p=points[i],t=d2?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/d2)):0,d=Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);if(d>max){max=d;index=i;}}
 return max>tolerance?[...simplify(points.slice(0,index+1),tolerance).slice(0,-1),...simplify(points.slice(index),tolerance)]:[a,b];
}

function components(data,W,H){
 const seen=new Uint8Array(W*H),out=[];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const k=y*W+x;if(seen[k]||data[k*4+3]<120)continue;
  const q=[k];seen[k]=1;let l=x,r=x,t=y,b=y;
  for(let z=0;z<q.length;z++){
   const a=q[z],xx=a%W,yy=Math.floor(a/W);l=Math.min(l,xx);r=Math.max(r,xx);t=Math.min(t,yy);b=Math.max(b,yy);
   for(const n of [xx?a-1:-1,xx<W-1?a+1:-1,yy?a-W:-1,yy<H-1?a+W:-1])if(n>=0&&!seen[n]&&data[n*4+3]>=120){seen[n]=1;q.push(n);}
  }
  if(q.length>500){
   const crop=[Math.max(0,l-1),Math.max(0,t-1),Math.min(W-l+1,r-l+3),Math.min(H-t+1,b-t+3)];
   const rows=new Map();
   for(const a of q){const x=a%W-crop[0],y=Math.floor(a/W)-crop[1],span=rows.get(y)||[Infinity,-Infinity];span[0]=Math.min(span[0],x);span[1]=Math.max(span[1],x);rows.set(y,span);}
   const left=[],right=[];
   for(const [y,[lo,hi]] of [...rows].sort((a,b)=>a[0]-b[0])){
    // A one-pixel apron keeps edge antialiasing while excluding pixels from
    // another shoe whose bounding rectangle overlaps this component.
    left.push([Math.max(0,lo-1),y]);
    right.push([Math.min(crop[2],hi+2),y]);
   }
   left[0][1]=Math.max(0,left[0][1]-1);right[0][1]=Math.max(0,right[0][1]-1);
   left.at(-1)[1]=Math.min(crop[3],left.at(-1)[1]+1);right.at(-1)[1]=Math.min(crop[3],right.at(-1)[1]+1);
   out.push({crop,cx:(l+r)/2,cy:(t+b)/2,count:q.length,outline:[...simplify(left),...simplify(right).reverse()]});
  }
 }
 return out;
}
async function read(root,path){
 const im=await loadImage(root+'/'+path),cv=createCanvas(im.width,im.height),c=cv.getContext('2d');c.drawImage(im,0,0);
 const data=c.getImageData(0,0,cv.width,cv.height).data;
 return {im,cv,data,components:components(data,cv.width,cv.height),path};
}
function pick(sheet,col,count,y0,y1){
 const W=sheet.cv.width,H=sheet.cv.height,x0=col*W/count,x1=(col+1)*W/count;
 const hits=sheet.components.filter(a=>a.cx>=x0&&a.cx<x1&&a.cy>=y0*H&&a.cy<y1*H);
 if(hits.length!==1)throw Error(`V5 crop is ambiguous: ${sheet.path} col=${col} y=${y0}-${y1}, count=${hits.length}`);
 return hits[0].crop;
}
function scan(sheet,crop,v){
 const [x,y,w,h]=crop,j=Math.max(0,Math.min(sheet.cv.height-1,y+Math.round(h*v)));let l=w,r=-1;
 for(let i=0;i<w;i++)if(sheet.data[(j*sheet.cv.width+x+i)*4+3]>150){l=Math.min(l,i);r=Math.max(r,i);}
 return r>=l?(l+r)/2:w/2;
}
function shape(sheet,crop){
 const [x,y,w,h]=crop,left=[],right=[];
 for(let j=1;j<h-1;j+=Math.max(2,Math.floor(h/38))){let lo=w,hi=-1;for(let i=0;i<w;i++)if(sheet.data[((y+j)*sheet.cv.width+x+i)*4+3]>120){lo=Math.min(lo,i);hi=Math.max(hi,i);}if(hi>=lo){left.push([lo,j]);right.push([hi,j]);}}
 return [...left,...right.reverse()];
}

/** Eight true direction atlases; R/L are anatomical, never near/far aliases.
 * Shoe phases are deliberately identified as derived small ankle rolls.
 * No old five-view shoe or mirrored calf is used by this authored registry.
 */
export async function applyCastBLowerV5(result,root){
 const registration={version:'cast-b-lower-v5-eight-directions',characters:{},policy:'Distinct new flat shoes per anatomical side and direction; heel/toe/recovery are explicit continuous roll derivatives.'};
 for(const id of IDS){
  const ch=result.characters[id],pantsPath=`assets/cast-b-v5/lower/${id==='mom'?'mom-lower-draft':id+'-pants'}.png`,shoePath=`assets/cast-b-v5/lower/${id}-shoes.png`;
  const p=await read(root,pantsPath),s=await read(root,shoePath),repair=REPAIR[id]?await read(root,`assets/cast-b-v5/lower/${id}-shoe-pairs.png`):null;
  const pk=`cast_v5_${id}_pants`,sk=`cast_v5_${id}_shoes`,rk=`cast_v5_${id}_shoe_pairs`;
  result.images[pk]={src:pantsPath};result.images[sk]={src:shoePath};if(repair)result.images[rk]={src:repair.path};
  ch.assets.directional??={};const written={};
  for(let vi=0;vi<8;vi++){
   const dir=DIRECTIONS[vi],slot=ch.assets.directional[dir]??={};slot.pants={};slot.shoes={};written[dir]={};
   for(const [si,side]of ['R','L'].entries()){
    const crop=pick(p,vi,8,si===0?0:.33,si===0?.33:.64),w=crop[2],h=crop[3];
    const pant={key:pk,crop,pivot:[scan(p,crop,.10),h*.10],knee:[scan(p,crop,.56),h*.56],end:[scan(p,crop,.96),h*.96],displayWidth:WIDTH[id],rootInset:['mom','granny','tang'].includes(id)?11:8,outline:shape(p,crop),authoredDirection:dir,anatomicalSide:side,directional:true,sourceKind:'new-directional-raster',mirror:false};
    slot.pants[side]=pant;
    const fixRow=REPAIR[id]?.[dir];let sc,shoeSheet,key;
    if(fixRow!==undefined){shoeSheet=repair;key=rk;const rows=id==='tang'?1:2;sc=pick(repair,si,2,fixRow/rows,(fixRow+1)/rows);}
    else{shoeSheet=s;key=sk;const row=vi<4?0:1,col=(vi%4)*2+si;sc=pick(s,col,8,row/2,(row+1)/2);}
    const sw=sc[2],sh=sc[3],fit=FIT[dir],pivot=fit.p.map((v,i)=>v*[sw,sh][i]),heel=fit.heel.map((v,i)=>v*[sw,sh][i]),toe=fit.toe.map((v,i)=>v*[sw,sh][i]);
    const mouth=[[fit.mouth[0]*sw,fit.mouth[2]*sh],[pivot[0],pivot[1]+sh*.025],[fit.mouth[1]*sw,fit.mouth[2]*sh]];
    const unit=SHOE_WIDTH[dir]/sw;
    const outline=shoeSheet.components.find(c=>c.crop.every((v,i)=>v===sc[i])).outline;
    const flat={key,crop:sc,pivot,heel,toe,mouth,unit,outline,foreground:[mouth[0],mouth[1],mouth[2],[mouth[2][0],mouth[2][1]+sh*.055],[mouth[1][0],mouth[1][1]+sh*.055],[mouth[0][0],mouth[0][1]+sh*.055]],authoredDirection:dir,anatomicalSide:side,directional:true,sourceKind:'new-directional-raster',state:'flat',mirror:false};
    slot.shoes[side]={flat};
    for(const [state,pitch]of [['heel',-.14],['toe',.24],['recovery',.12]])slot.shoes[side][state]={...flat,state,derivedPhase:{source:'flat',state,pitch}};
    written[dir][side]={pants:{key:pk,crop},shoe:{key,crop:sc,pivot,mouth,heel,toe,unit,outline},phasePolicy:'flat source with explicit heel/toe/recovery roll'};
   }
  }
  registration.characters[id]=written;
 }
 fs.writeFileSync(root+'/assets/cast-b-v5/lower/registration.json',JSON.stringify(registration,null,2));
 result.version='cast-b-20261030-directional-v5';
 return registration;
}
