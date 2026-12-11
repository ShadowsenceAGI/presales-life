import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import './build-npc-v13-3.mjs';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),file=root+'/source/npc-rig.js';
let s=fs.readFileSync(file,'utf8');
function replace(a,b){if(!s.includes(a))throw Error('V14 hook missing: '+a.slice(0,90));s=s.replace(a,b);}
// Refit the old torso's painted sleeve socket behind the separately moving
// sleeve. This changes silhouette only; all accepted shoulder bones stay put.
const drawBody=`c.drawImage(A[d.key],...a.crop,-n.bodyW/2,-n.bodyH/2,n.bodyW,n.bodyH);`;
replace(drawBody,`{
 const smooth=npcSmooth,both=['S','N'].includes(view);c.save();
 const tighten=cfg.id==='guyan'?2.3:cfg.id==='xiaomai'?2.1:0;
 {
  const r=a.crop,map=(x,y)=>{const u=x/r[2],v=y/r[3],hem=smooth((v-.44)/.56),front=['S','SE','E'].includes(view),shift=front?-tighten*hem*smooth((u-.45)/.55):tighten*.55*hem*(1-2*u),shoulder=4.2*Math.sin(Math.PI*npcClamp((v-.10)/.55))*(smooth((.38-u)/.38)-(both?smooth((u-.62)/.38):0));return{x:(u-.5)*n.bodyW+shift+shoulder,y:(v-.5)*n.bodyH};};
  for(let row=0;row<16;row++)for(let col=0;col<8;col++){const x=col*r[2]/8,z=(col+1)*r[2]/8,y=row*r[3]/16,w=(row+1)*r[3]/16,src=[{x,y},{x:z,y},{x,y:w},{x:z,y:w}],dst=src.map(q=>map(q.x,q.y));npcTriangle(c,A[d.key],[src[0],src[1],src[2]],[dst[0],dst[1],dst[2]],r,p.scale);npcTriangle(c,A[d.key],[src[2],src[1],src[3]],[dst[2],dst[1],dst[3]],r,p.scale);}
 }c.restore();
}`);
// Running thighs enter vertically into the garment, instead of extending the
// entire diagonal thigh backwards outside the hem. The calf/cuff is unchanged.
replace(`hip={x:boneHip.x+(boneHip.x-knee.x)/upperLength*7.5,y:boneHip.y+(boneHip.y-knee.y)/upperLength*7.5}`,`hip=g.running?{x:boneHip.x,y:boneHip.y-10}:{x:boneHip.x+(boneHip.x-knee.x)/upperLength*7.5,y:boneHip.y+(boneHip.y-knee.y)/upperLength*7.5}`);
// Front/back foreshortening can make a sleeve triangle nearly edge-on. Bound
// only these new running sleeves' antialias overlap; an unbounded miter would
// send a thin line far outside the limb despite valid bone targets.
replace('function npcTriangle(c,im,src,dst,region,scale){','function npcTriangle(c,im,src,dst,region,scale,miterLimit=Infinity){');
replace('v=pad/Math.max(.002,1+n.x*m.x+n.y*m.y);','v=Math.min(miterLimit,pad/Math.max(.002,1+n.x*m.x+n.y*m.y));');
const sleeveContours=JSON.parse(fs.readFileSync(root+'/source/npc-v14-arm-contours.json','utf8'));
replace('function npcDrawArm(c,A,p,arm){',`const NPC14_ARM_OUTLINE=${JSON.stringify(sleeveContours)};\nfunction npcDrawArm(c,A,p,arm){`);
replace(' const columns=ahe||redesigned?8:3,rows=ahe||redesigned?14:12;',` const outline=redesigned&&p.options.walk&&p.gait3d.running?NPC14_ARM_OUTLINE[p.npc.cfg.id]?.[p.gait3d.view]?.[index]:null;
 if(outline){c.save();c.beginPath();outline.forEach(([x,y],i)=>{const pt=pos(x,y);i?c.lineTo(pt.x,pt.y):c.moveTo(pt.x,pt.y)});c.closePath();c.clip();}
 const columns=ahe||redesigned?8:3,rows=ahe||redesigned?14:12;`);
replace('npcTriangle(c,im,[src[0],src[1],src[2]],[dst[0],dst[1],dst[2]],r,p.scale);npcTriangle(c,im,[src[2],src[1],src[3]],[dst[2],dst[1],dst[3]],r,p.scale);\n }\n return true;\n}\n\nfunction npcShoeCycle',`npcTriangle(c,im,[src[0],src[1],src[2]],[dst[0],dst[1],dst[2]],r,p.scale,redesigned&&p.gait3d.running?1:Infinity);npcTriangle(c,im,[src[2],src[1],src[3]],[dst[2],dst[1],dst[3]],r,p.scale,redesigned&&p.gait3d.running?1:Infinity);
 }
 if(outline)c.restore();return true;
}

function npcShoeCycle`);
replace("version:'NPC-v13.3-natural-cuffs'","version:'NPC-v14-tailored-running'");
fs.writeFileSync(file,s);
// Run-only changes in the shared gait source. Walk, Ahe and hero keep exactly
// the old equations. Locomotion consumes the same gaitsFor table for distance.
let rig=fs.readFileSync(root+'/work/npc-v14/baseline/rig.js','utf8');
function gaitReplace(a,b){if(!rig.includes(a))throw Error('V14 gait hook missing '+a);rig=rig.replace(a,b);}
for(const [old,now] of [[52,58],[50,56],[48,54]])gaitReplace(`run:{stride:${old},cycles:${old===52?'2.15':old===50?'2.5':'2.25'}}`,`run:{stride:${now},cycles:${old===52?'2.15':old===50?'2.5':'2.25'}}`);
gaitReplace(`const swing=profile.armSwing`,`const maleRun=running&&['guyan','xiaolan','xiaomai'].includes(character);\n  const swing=profile.armSwing`);
gaitReplace(`(running?.52:.25)`,`(running?(maleRun?.64:.52):.25)`);
gaitReplace(`running?.60+.25*sm(front):.18`, `running?(maleRun?1.18+.28*sm(front):.60+.25*sm(front)):.18`);
gaitReplace(`const lowerDir=v3(out*Math.sin(lowerSpread),Math.sin(swing+flex)*Math.cos(lowerSpread),-Math.cos(swing+flex)*Math.cos(lowerSpread));`,`const forearmSpread=maleRun?lowerSpread-.34*Math.pow(Math.abs(cs),4):lowerSpread;
  const lowerDir=v3(out*Math.sin(forearmSpread),Math.sin(swing+flex)*Math.cos(forearmSpread),-Math.cos(swing+flex)*Math.cos(forearmSpread));`);
fs.writeFileSync(root+'/source/rig.js',rig);
console.log('V14: sleeve sockets, fitted outer hem and male run-only gait.');
