// Independent in-memory verification; no manifest/renderer/rig is written.
import fs from 'node:fs';import vm from 'node:vm';import crypto from 'node:crypto';import {createRequire} from 'node:module';
const root='H:/售前人生/星讯生活街_v4',out=root+'/assets/hero-v7/joints';
const {createCanvas,Image,GlobalFonts}=createRequire(import.meta.url)('@napi-rs/canvas');GlobalFonts.registerFromPath('C:/Windows/Fonts/msyh.ttc','YaHei');
const context={window:{},console};vm.createContext(context);
const renderer=fs.readFileSync(root+'/source/hero-v7-renderer.js','utf8');
for(const f of ['assets/manifest.js','source/rig-v32-reference.js','source/rig.js']){
 let source=fs.readFileSync(root+'/'+f,'utf8');
 if(f==='source/rig.js'){context.window.PreviousRig=context.window.HeroRig;source=source.replace(/\/\/ HERO_V7_EMBED_START[\s\S]*?\/\/ HERO_V7_EMBED_END\n/,'// HERO_V7_EMBED_START\n'+renderer+'\n// HERO_V7_EMBED_END\n');}
 vm.runInContext(source,context);
}
const H=context.window.HeroRig,A={};
for(const [key,m]of Object.entries(context.window.ASSET_MANIFEST).filter(([k])=>/^rig_hero7_/.test(k))){const im=new Image();im.src=fs.readFileSync(root+'/'+m.src);await im.decode();A[key]=im;}
function render(name){
 const cv=createCanvas(1600,1000),c=cv.getContext('2d');c.fillStyle='#f7f5eb';c.fillRect(0,0,1600,1000);c.font='24px YaHei';c.fillStyle='#16344c';c.fillText(name==='side-phases-before'?'当前渲染器 · 原附件':'当前渲染器 · 补齐裤腰根部＋短腰片（内存替换）',24,36);
 for(let row=0;row<2;row++)for(let i=0;i<8;i++){
  const mode=row?'run':'walk',phase=i/8,p=H.pose(100+i*200,450+row*470,300,2,{direction:'E',walk:true,gait:mode,mode,phase});H.draw(c,A,p);
  c.font='16px YaHei';c.fillStyle='#16344c';c.fillText(`${mode} · ${phase.toFixed(3)}`,35+i*200,485+row*470);
 }
 fs.writeFileSync(out+'/'+name+'.png',cv.toBuffer('image/png'));
}
render('side-phases-before');
const joints=JSON.parse(fs.readFileSync(out+'/metadata.json','utf8'));
for(const [d,v]of Object.entries(joints.directions))for(const [name,part]of Object.entries(v.parts)){
 const target=name==='pelvis_cap'?'pelvis':name;
 context.window.HERO7_PARTS.directions[d].parts[target]=part;
 const im=new Image();im.src=fs.readFileSync(root+'/'+part.file);await im.decode();A[`rig_hero7_${d}_${target}`]=im;
}
render('side-phases-root-patched');
fs.writeFileSync(out+'/renderer-evidence.json',JSON.stringify({rendererSource:'source/hero-v7-renderer.js',rendererSHA256:crypto.createHash('sha256').update(renderer).digest('hex'),runtimeModifiedOnly:true,changes:['near_leg','far_leg','pelvis alias to pelvis_cap'],caveat:'Underpaint and motion/occlusion logic remain exactly the current renderer; these previews isolate attachment substitution, not a completed renderer fix.'},null,2));
console.log(out);
