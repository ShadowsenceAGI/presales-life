import fs from 'node:fs';
import {createCanvas,loadImage} from './render-cast-b.mjs';

const DIRECTIONS=['S','SE','E','NE','N','NW','W','SW'];
const WIDTH={mom:20.5,luo:18.5,linche:16.5,granny:22.5,atuo:18.5,suke:16.5,xuan:18.5,tang:23.5};

function components(data,W,H){
 const seen=new Uint8Array(W*H),out=[];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const k=y*W+x;if(seen[k]||data[k*4+3]<120)continue;
  const q=[k];seen[k]=1;let l=x,r=x,t=y,b=y;
  for(let z=0;z<q.length;z++){
   const a=q[z],xx=a%W,yy=Math.floor(a/W);l=Math.min(l,xx);r=Math.max(r,xx);t=Math.min(t,yy);b=Math.max(b,yy);
   for(const n of [xx?a-1:-1,xx<W-1?a+1:-1,yy?a-W:-1,yy<H-1?a+W:-1])if(n>=0&&!seen[n]&&data[n*4+3]>=120){seen[n]=1;q.push(n);}
  }
  if(q.length>500)out.push({crop:[Math.max(0,l-1),Math.max(0,t-1),Math.min(W-l+1,r-l+3),Math.min(H-t+1,b-t+3)],cx:(l+r)/2,cy:(t+b)/2,count:q.length});
 }
 return out;
}
async function read(root,path){
 const im=await loadImage(root+'/'+path),cv=createCanvas(im.width,im.height),c=cv.getContext('2d');c.drawImage(im,0,0);
 const data=c.getImageData(0,0,cv.width,cv.height).data;
 return {data,W:cv.width,H:cv.height,components:components(data,cv.width,cv.height),path};
}
function pick(sheet,col,row){
 const hits=sheet.components.filter(a=>Math.floor(a.cx/sheet.W*8)===col&&Math.floor(a.cy/sheet.H*2)===row);
 if(hits.length!==1)throw Error(`V6 pants crop is ambiguous: ${sheet.path} col=${col} row=${row}, count=${hits.length}`);
 return hits[0].crop;
}
function span(sheet,crop,v){
 const [x,y,w,h]=crop,j=Math.max(0,Math.min(sheet.H-1,y+Math.round(h*v)));let l=w,r=-1;
 for(let i=0;i<w;i++)if(sheet.data[(j*sheet.W+x+i)*4+3]>150){l=Math.min(l,i);r=Math.max(r,i);}
 return r>=l?[l,r]:[w*.25,w*.75];
}
function center(sheet,crop,v){const [l,r]=span(sheet,crop,v);return(l+r)/2;}
function shape(sheet,crop){
 const [x,y,w,h]=crop,left=[],right=[];
 for(let j=1;j<h-1;j+=Math.max(2,Math.floor(h/52))){let lo=w,hi=-1;for(let i=0;i<w;i++)if(sheet.data[((y+j)*sheet.W+x+i)*4+3]>120){lo=Math.min(lo,i);hi=Math.max(hi,i);}if(hi>=lo){left.push([lo,j]);right.push([hi,j]);}}
 return [...left,...right.reverse()];
}

/** New neutral standing cloth in all eight actual directions and both
 * anatomical sides. Only pants are replaced; shoes, bodies and motion
 * parameters are untouched. The same neutral bind cloth follows the IK
 * during walking/running, avoiding a material swap when leaving idle.
 */
export async function applyCastBLowerV6(result,root){
 const report={version:'cast-b-lower-v6-neutral-straight',characters:{},policy:'New neutral straight-leg raster art; no idle-only texture switch; shoes and motion profile retained.'};
 for(const [id,width]of Object.entries(WIDTH)){
  const ch=result.characters[id],path=`assets/cast-b-v6/lower/${id}-pants.png`,sheet=await read(root,path),key=`cast_v6_${id}_pants`;
  if(sheet.components.length!==16)throw Error(`Expected 16 independent pants components for ${id}; got ${sheet.components.length}`);
  result.images[key]={src:path};ch.assets.directional??={};const entries={};
  for(const [vi,dir]of DIRECTIONS.entries()){
   const slot=ch.assets.directional[dir]??={};slot.pants={};entries[dir]={};
   for(const [si,side]of ['R','L'].entries()){
    const crop=pick(sheet,vi,si),h=crop[3];
    const pivot=[center(sheet,crop,.10),h*.10],knee=[center(sheet,crop,.56),h*.56],end=[center(sheet,crop,.96),h*.96];
    const art={key,crop,pivot,knee,end,displayWidth:width,rootInset:['mom','granny','tang'].includes(id)?11:8,outline:shape(sheet,crop),authoredDirection:dir,anatomicalSide:side,directional:true,sourceKind:'new-neutral-straight-leg-raster',neutral:true,mirror:false};
    slot.pants[side]=art;
    const expectedX=pivot[0]+(end[0]-pivot[0])*(knee[1]-pivot[1])/(end[1]-pivot[1]);
    entries[dir][side]={key,crop,pivot,knee,end,displayWidth:width,axisDeviationPixels:+Math.abs(knee[0]-expectedX).toFixed(2),axisDeviationAtDesignScale:+(Math.abs(knee[0]-expectedX)*width/crop[2]).toFixed(3)};
   }
  }
  report.characters[id]=entries;
 }
 fs.writeFileSync(root+'/assets/cast-b-v6/lower/registration.json',JSON.stringify(report,null,2));
 return report;
}
