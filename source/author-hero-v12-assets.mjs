import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const {createCanvas,Image}=createRequire(import.meta.url)('@napi-rs/canvas');
const box={window:{},console};vm.createContext(box);vm.runInContext(fs.readFileSync(path.join(root,'assets/manifest.js'),'utf8'),box);const W=box.window;
const source='assets/hero-v12/registered-arms.png',key='rig_hero12_arms';
const arms={source,sourceSize:[1263,1246],version:'hero12-independent-frontal-arms',coordinateSpace:'absolute source pixels',views:{
 S:{R:{crop:[148,98,295,438],pivot:[296,215],elbow:[235,390],end:[331,449],unit:.095},L:{crop:[819,98,296,438],pivot:[964,215],elbow:[1027,390],end:[932,449],unit:.095}},
 N:{L:{crop:[166,713,316,430],pivot:[301,822],elbow:[267,1011],end:[415,1062],unit:.085},R:{crop:[781,713,316,430],pivot:[961,822],elbow:[997,1011],end:[850,1062],unit:.085}}
}};
for(const [direction,sides]of Object.entries(arms.views))for(const[side,a]of Object.entries(sides))Object.assign(a,{key,authoredDirection:direction,anatomicalSide:side,state:'bent',mirror:1,rootOcclusion:.43,registration:'hero12-independent-frontal-arms'});
fs.writeFileSync(path.join(root,'assets/hero-v12/arms.json'),JSON.stringify(arms,null,2));
// Extract the actual connected alpha perimeter. This only registers original
// pixels: no source image is resized, painted, cut or otherwise overwritten.
function simplify(points,eps){if(points.length<4)return points;const first=points[0],last=points.at(-1),dx=last[0]-first[0],dy=last[1]-first[1],den=dx*dx+dy*dy;let far=0,idx=0;for(let i=1;i<points.length-1;i++){const p=points[i],t=den?Math.max(0,Math.min(1,((p[0]-first[0])*dx+(p[1]-first[1])*dy)/den)):0,d=Math.hypot(p[0]-first[0]-t*dx,p[1]-first[1]-t*dy);if(d>far){far=d;idx=i;}}return far>eps?[...simplify(points.slice(0,idx+1),eps).slice(0,-1),...simplify(points.slice(idx),eps)]:[first,last];}
function outline(im,crop){
 const [sx,sy,w,h]=crop,cv=createCanvas(w,h),c=cv.getContext('2d');c.drawImage(im,sx,sy,w,h,0,0,w,h);const d=c.getImageData(0,0,w,h).data;
 const inside=(x,y)=>x>=0&&x<w&&y>=0&&y<h&&d[(y*w+x)*4+3]>48,edges=new Map();
 const add=(x,y,X,Y)=>{const k=x+','+y;if(!edges.has(k))edges.set(k,[]);edges.get(k).push([X,Y]);};
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(inside(x,y)){if(!inside(x,y-1))add(x,y,x+1,y);if(!inside(x+1,y))add(x+1,y,x+1,y+1);if(!inside(x,y+1))add(x+1,y+1,x,y+1);if(!inside(x-1,y))add(x,y+1,x,y);}
 const loops=[];while(edges.size){const key=edges.keys().next().value,start=key.split(',').map(Number),points=[start];let current=start;for(let n=0;n<w*h*2;n++){const k=current.join(','),nexts=edges.get(k);if(!nexts?.length)break;const next=nexts.pop();if(!nexts.length)edges.delete(k);points.push(next);current=next;if(next[0]===start[0]&&next[1]===start[1])break;}if(points.length>4)loops.push(points);}
 const area=a=>Math.abs(a.slice(1).reduce((s,p,i)=>s+a[i][0]*p[1]-a[i][1]*p[0],0));const best=loops.sort((a,b)=>area(b)-area(a))[0];if(!best)throw Error('Missing alpha contour');return simplify(best,1.2);
}
const manifest={...W.ASSET_MANIFEST,[key]:{src:source,width:1263,height:1246}},images=new Map(),outlines={};
async function register(k,crop){if(!images.has(k)){const im=new Image();im.src=fs.readFileSync(path.join(root,manifest[k].src));await im.decode();images.set(k,im);}const im=images.get(k),r=crop||[0,0,im.width,im.height];outlines[k+'|'+r.join(',')]=outline(im,r);}
for(const[k,a]of Object.entries(manifest))if(/^rig_hero7_(S|SE|E|NE|N)_(near_arm|far_arm|near_leg|far_leg)$/.test(k)||/^rig_hero8_.*_far_infill$/.test(k))await register(k);
for(const a of Object.values(W.HERO8_ARMS.views))await register('rig_hero8_arms',a.crop);
for(const v of Object.values(W.HERO10_FAR_ARMS.views))for(const a of Object.values(v))await register('rig_hero10_far_arms',a.crop);
for(const sides of Object.values(arms.views))for(const a of Object.values(sides))await register(key,a.crop);
fs.writeFileSync(path.join(root,'assets/hero-v12/alpha-outlines.json'),JSON.stringify(outlines));
const provenance={created:'2026-11-04',method:'built-in image_gen, signed-in account',source,sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,source))).digest('hex'),referenceFiles:['assets/hero-v5/hero-five-view-design.png','assets/hero-v8/run-arms-rgba.png'],scope:'Four separately authored front/back bent arms only; no original or NPC pixels changed',experienceSource:'H:/售前人生/NPC制作资料提取_20261104/交付/NPC制作资料库/docs/制作经验手册.md',decisions:['Register actual anatomical R/L and direction','Keep complete shoulder caps under torso','Reveal only distal arm above garment where appropriate','Clip warped cloth by actual alpha contour as well as capped triangle miter']};
Object.assign(provenance,{promptFile:'assets/hero-v12/generation-prompt.txt',encodedOriginal:'assets/hero-v12/generated-arms-original.png',normalization:'Metadata-only PNG rewrite for native decoder compatibility; raw RGBA pixels verified identical'});
fs.writeFileSync(path.join(root,'assets/hero-v12/provenance.json'),JSON.stringify(provenance,null,2));
let js=fs.readFileSync(path.join(root,'assets/manifest.js'),'utf8').replace(/\n?\/\/ HERO_V12_ASSETS_START[\s\S]*?\/\/ HERO_V12_ASSETS_END\r?\n?/g,'');
js+='\n// HERO_V12_ASSETS_START\nwindow.ASSET_MANIFEST.'+key+'='+JSON.stringify(manifest[key])+';\nwindow.HERO12_ARMS='+JSON.stringify(arms)+';\nwindow.HERO12_OUTLINES='+JSON.stringify(outlines)+';\n// HERO_V12_ASSETS_END\n';fs.writeFileSync(path.join(root,'assets/manifest.js'),js);
const json=JSON.parse(fs.readFileSync(path.join(root,'assets/manifest.json'),'utf8'));json[key]=manifest[key];fs.writeFileSync(path.join(root,'assets/manifest.json'),JSON.stringify(json,null,2));
console.log(JSON.stringify({arms:4,registeredClothContours:Object.keys(outlines).length,source}));
