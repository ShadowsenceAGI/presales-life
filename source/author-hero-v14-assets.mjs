import fs from 'node:fs';import vm from 'node:vm';import path from 'node:path';import {createRequire} from 'node:module';import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),dir=path.join(root,'assets/hero-v14');
const sharp=createRequire(import.meta.url)('sharp');
const b={window:{}};vm.createContext(b);vm.runInContext(fs.readFileSync(path.join(root,'assets/manifest.js'),'utf8'),b);const W=b.window;
async function normalizeMatte(original,dest){const{data,info}=await sharp(original).ensureAlpha().raw().toBuffer({resolveWithObject:true});let fixed=0;for(let i=3;i<data.length;i+=4)if(data[i]>=240&&data[i]<255){data[i]=255;fixed++;}await sharp(data,{raw:info}).png().toFile(dest);return{data,info,fixed};}
const{data,info,fixed:waveMattePixels}=await normalizeMatte(path.join(dir,'wave-original.png'),path.join(dir,'wave.png'));
const assets={version:'hero14-connected-arms',wave:{},shoulders:{S:{near:[80,313],far:[234,313]},SE:{near:[89,310],far:[234,310]},E:{near:[141,322],far:[204,313]},NE:{near:[216,318],far:[85,318]},N:{near:[238,315],far:[72,315]}}},manifest={rig_hero14_wave:{src:'assets/hero-v14/wave.png',width:info.width,height:info.height}};
const wave=[
 ['S',[40,145,360,490],[345,502],[180,506],[150,350],[148,183]],
 ['SE',[485,145,330,490],[748,505],[599,509],[582,350],[592,184]],
 ['E',[865,145,355,490],[935,520],[1075,500],[1121,355],[1159,190]],
 ['NE',[1280,145,410,490],[1345,520],[1499,510],[1544,352],[1573,195]],
 ['N',[1720,145,405,490],[1789,520],[1930,514],[1981,351],[1994,184]]
];
for(const[v,crop,pivot,elbow,wrist,handTip]of wave){
 const unit=33/(Math.hypot(elbow[0]-pivot[0],elbow[1]-pivot[1])+Math.hypot(wrist[0]-elbow[0],wrist[1]-elbow[1]));
 for(const pt of [pivot,elbow,wrist,handTip])if(data[(Math.round(pt[1])*info.width+Math.round(pt[0]))*4+3]<24)throw Error('Wave landmark outside paint '+v+' '+pt);
 assets.wave[v]={key:'rig_hero14_wave',crop,pivot,elbow,wrist,handTip,unit,anatomicalSide:'R',period:2.8};
}
// Original strap pixels provide occlusion without restoring a broad blue mask.
const ranges={S:[[60,125]],SE:[[65,145]],E:[[124,190]],NE:[[185,242]],N:[[205,266]]};
assets.straps={};
for(const v of ['S','SE','E','NE','N']){
 const z=await sharp(path.join(root,'assets/hero-v7/zero_'+v+'.png')).ensureAlpha().raw().toBuffer({resolveWithObject:true}),mask=new Uint8Array(z.info.width*z.info.height),out=Buffer.alloc(z.data.length);
 for(let y=280;y<403;y++)for(const[left,right]of ranges[v])for(let x=left;x<right;x++){const i=(y*z.info.width+x)*4,[r,g,bb,a]=z.data.subarray(i,i+4);if(a>40&&r>110&&g>35&&r>g*1.45&&g>bb*1.35)for(let yy=-2;yy<=2;yy++)for(let xx=-2;xx<=2;xx++)mask[(y+yy)*z.info.width+x+xx]=1;}
 for(let i=0;i<mask.length;i++)if(mask[i])z.data.copy(out,i*4,i*4,i*4+4);
 const file=v+'-straps.png',key='rig_hero14_'+v+'_straps';await sharp(out,{raw:z.info}).png().toFile(path.join(dir,file));manifest[key]={src:'assets/hero-v14/'+file,width:z.info.width,height:z.info.height};assets.straps[v]={key,source:'approved zero_'+v+' pixels'};
}
// Keep each accepted reach hand/cuff immobile while correcting its sleeve root.
assets.reach={};
for(const a of W.HERO7_ACTIONS.parts.filter(a=>a.action==='reach'&&a.file&&a.attachmentType==='near')){
 const raw=await sharp(path.join(root,a.file)).ensureAlpha().raw().toBuffer({resolveWithObject:true}),d=raw.data,m=raw.info;let l=m.width,t=m.height,r=0,bb=0;
 for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++){const i=(y*m.width+x)*4,[R,G,B,A]=d.subarray(i,i+4);if(A>80&&R>120&&G>60&&B>40&&R>G*1.12&&G>B*.95){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);bb=Math.max(bb,y);}}
 if(r<l){l=a.end[0]-a.crop[0]-9;t=a.end[1]-a.crop[1]-12;r=l+18;bb=t+18;}
 assets.reach[a.id]={handProtect:[l-3,t-4,r+4,bb+4],source:a.file};
}
const trunk=await normalizeMatte(path.join(dir,'trunks-original.png'),path.join(dir,'trunks.png'));assets.matteNormalization={threshold:240,wavePixels:waveMattePixels,trunkPixels:trunk.fixed,RGB:'unchanged',edgeAlphaBelow240:'unchanged',originals:'retained'};
manifest.rig_hero14_trunks={src:'assets/hero-v14/trunks.png',width:trunk.info.width,height:trunk.info.height};assets.trunks={};
function alphaBounds(d,m,x0=0,y0=0,x1=m.width,y1=m.height){let l=x1,t=y1,r=x0,b=y0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(d[(y*m.width+x)*4+3]>40){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);}return[l,t,r-l+1,b-t+1];}
function hull(points){points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),lo=[],hi=[];for(const p of points){while(lo.length>1&&cross(lo.at(-2),lo.at(-1),p)<=0)lo.pop();lo.push(p);}for(const p of points.slice().reverse()){while(hi.length>1&&cross(hi.at(-2),hi.at(-1),p)<=0)hi.pop();hi.push(p);}return lo.slice(0,-1).concat(hi.slice(0,-1));}
for(let col=0;col<5;col++){
 const v=['S','SE','E','NE','N'][col],m=W.HERO7_PARTS.directions[v],part=m.parts.torso_clean,old=await sharp(path.join(root,part.file)).ensureAlpha().raw().toBuffer({resolveWithObject:true}),bounds=alphaBounds(old.data,old.info),points=[];
 for(let y=0;y<old.info.height;y++){let l=old.info.width,r=0;for(let x=0;x<old.info.width;x++)if(old.data[(y*old.info.width+x)*4+3]>40){l=Math.min(l,x);r=Math.max(r,x);}if(r>=l)points.push([l+part.spriteBox[0],y+part.spriteBox[1]],[r+part.spriteBox[0],y+part.spriteBox[1]]);}
 const crop=alphaBounds(trunk.data,trunk.info,Math.floor(col*trunk.info.width/5),0,Math.floor((col+1)*trunk.info.width/5),trunk.info.height);
 assets.trunks[v]={key:'rig_hero14_trunks',crop,targetBox:[bounds[0]+part.spriteBox[0],bounds[1]+part.spriteBox[1],bounds[2],bounds[3]],clip:hull(points),role:'armless underlay only; approved torso stays above'};
}
fs.writeFileSync(path.join(dir,'registration.json'),JSON.stringify(assets,null,2));
let js=fs.readFileSync(path.join(root,'assets/manifest.js'),'utf8').replace(/\n?\/\/ HERO_V14_ASSETS_START[\s\S]*?\/\/ HERO_V14_ASSETS_END\r?\n?/g,'');js+='\n// HERO_V14_ASSETS_START\n'+Object.entries(manifest).map(([k,v])=>'window.ASSET_MANIFEST.'+k+'='+JSON.stringify(v)+';').join('\n')+'\nwindow.HERO14_ASSETS='+JSON.stringify(assets)+';\n// HERO_V14_ASSETS_END\n';fs.writeFileSync(path.join(root,'assets/manifest.js'),js);
const json=JSON.parse(fs.readFileSync(path.join(root,'assets/manifest.json'),'utf8'));Object.assign(json,manifest);fs.writeFileSync(path.join(root,'assets/manifest.json'),JSON.stringify(json,null,2));console.log(JSON.stringify({wave:5,reach:Object.keys(assets.reach).length,dimensions:[info.width,info.height]}));

