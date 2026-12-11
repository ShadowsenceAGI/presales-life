import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out=path.join(root,'work/attachments-v43');fs.mkdirSync(out,{recursive:true});
const {createCanvas,Image,GlobalFonts}=createRequire(import.meta.url)('@napi-rs/canvas');
GlobalFonts.registerFromPath('C:/Windows/Fonts/msyh.ttc','YaHei');
function runtime(prefix){const b={window:{},console};vm.createContext(b);for(const file of ['assets/manifest.js','source/rig-v32-reference.js',...['rig','npc-rig','motion'].map(n=>prefix+n+'.js')])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),b);return b.window;}
const old=runtime('work/attachments-v43-before/'),now=runtime('source/'),A={};
for(const [key,meta]of Object.entries(now.ASSET_MANIFEST).filter(([k])=>/^(rig_|dir_|npc_)/.test(k))){const im=new Image();im.src=fs.readFileSync(path.join(root,meta.src));await im.decode();A[key]=im;}
const ids=['hero','ahe','guyan','xiaolan','xiaomai'],names=['主角','阿禾','顾言','小岚','小麦'];
function pose(rt,id,action,dir,phase,x=0,y=0,h=185){return id==='hero'?rt.HeroRig.pose(x,y,h,phase,{direction:dir,walk:action!=='idle',gait:action,phase}):rt.NPCMotion.pose(x,y,h,phase,{npc:id,action,direction:dir,phase});}
function draw(rt,id,c,p){(id==='hero'?rt.HeroRig:rt.NPCMotion).draw(c,A,p);}
let poses=0,maxAttachmentError=0,maxFootDifference=0,heroFootRevisionDelta=0;
const canvas=createCanvas(260,260),c=canvas.getContext('2d');
for(const id of ids)for(const dir of now.HeroRig.directions)for(const action of ['idle','walk','run'])for(let frame=0;frame<24;frame++){
 const p=pose(now,id,action,dir,frame/24,130,235),before=pose(old,id,action,dir,frame/24,130,235);
 c.clearRect(0,0,260,260);draw(now,id,c,p);poses++;
 for(const side of ['far','near']){const a=p.bones['foot_'+side],b=before.bones['foot_'+side],delta=Math.hypot(a.x-b.x,a.y-b.y);if(id==='hero')heroFootRevisionDelta=Math.max(heroFootRevisionDelta,delta);else maxFootDifference=Math.max(maxFootDifference,delta);}
 if(id==='hero'){
  const g=p.gait3d,bag=p.bones.bag,dx=bag.x-g.torsoCenter.x,dy=bag.y-g.torsoCenter.y;
  const lx=(dx*Math.cos(g.torsoRotation)+dy*Math.sin(g.torsoRotation))*g.flip,ly=-dx*Math.sin(g.torsoRotation)+dy*Math.cos(g.torsoRotation);
  maxAttachmentError=Math.max(maxAttachmentError,Math.hypot(lx-g.bagLocal.x,ly-g.bagLocal.y));
 }
 // Thigh roots remain covered by the jacket, even after the fixed pants
 // attachment is removed. Read real rendered alpha around both hip sockets.
 for(const side of ['far','near']){const hip=p.world('thigh_'+side),alpha=c.getImageData(Math.round(hip.x)-1,Math.round(hip.y)-1,3,3).data;assert([...alpha].filter((_,i)=>i%4===3).some(v=>v>240),`${id} ${dir} ${action} open hip seam`);}
}
// V6 deliberately revises the hero gait. Its world-space support-foot lock is
// checked by test-hero-v6.mjs; the unchanged NPC gait must still match V4.2.
assert(maxAttachmentError<1e-8);assert(maxFootDifference===0,'NPC contact positions must remain unchanged');
const oldPelvisKeys=Object.keys(A).filter(k=>k.startsWith('dir_pelvis_'));let oldPelvisDraws=0;
const oldImages=new Set(oldPelvisKeys.map(k=>A[k]));const drawImage=c.drawImage.bind(c);c.drawImage=(im,...args)=>{if(oldImages.has(im))oldPelvisDraws++;return drawImage(im,...args);};
for(const dir of now.HeroRig.directions)draw(now,'hero',c,pose(now,'hero','run',dir,.36,130,235));
assert.equal(oldPelvisDraws,0,'Fixed pants sprite must no longer overlay animated legs');
function sheet(width,height,title){const cv=createCanvas(width,height),ctx=cv.getContext('2d');ctx.fillStyle='#edf3ed';ctx.fillRect(0,0,width,height);ctx.font='bold 26px YaHei';ctx.fillStyle='#18365d';ctx.fillText(title,24,39);return {cv,ctx};}
const proof=sheet(1400,720,'衣物连接回归 · 裤腿随骨架运动，肩带与衣身共用坐标');
const views=['S','SE','E','NE','N','NW','SW'];
for(let row=0;row<2;row++)for(let col=0;col<views.length;col++){
 const rt=row?now:old,x=col*200+100,y=row*315+345;
 proof.ctx.fillStyle=row?'#0c897e':'#758c84';proof.ctx.font='15px YaHei';proof.ctx.fillText(`${row?'当前版':'历史 V4.2'} · ${views[col]}`,x-78,y-260);
 draw(rt,'hero',proof.ctx,pose(rt,'hero','walk',views[col],.76,x,y-25,210));
}
fs.writeFileSync(path.join(out,'hero-attachment-comparison.png'),proof.cv.toBuffer('image/png'));
const cast=sheet(1440,1250,'五位伙伴 · 八方向裤腿与衣摆连接检查');
for(let row=0;row<5;row++)for(let col=0;col<8;col++){
 const x=col*180+90,y=row*235+265;
 cast.ctx.font='13px YaHei';cast.ctx.fillStyle='#597873';cast.ctx.fillText(`${names[row]} · ${now.HeroRig.directions[col]}`,x-52,y-190);
 draw(now,ids[row],cast.ctx,pose(now,ids[row],row%2?'run':'walk',now.HeroRig.directions[col],.76,x,y,160));
}
fs.writeFileSync(path.join(out,'cast-eight-directions.png'),cast.cv.toBuffer('image/png'));
fs.writeFileSync(path.join(out,'acceptance.json'),JSON.stringify({poses,maxAttachmentError,maxNPCFootDifference:maxFootDifference,heroFootRevisionDelta,oldPelvisDraws,hipSeams:'all covered',version:now.HeroRig.version},null,2));
console.log(JSON.stringify({poses,maxAttachmentError,maxNPCFootDifference:maxFootDifference,heroFootRevisionDelta,oldPelvisDraws,hipSeams:'all covered'}));
