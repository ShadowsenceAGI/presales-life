import fs from 'node:fs';
import assert from 'node:assert/strict';
import {makeRuntime,loadArt,createCanvas,poseOptions,root,directions,people} from './render-npc-v12-1.mjs';
import {previous} from './review-npc-v12-2.mjs';
const W=makeRuntime(),B=previous(),A=await loadArt(W.ASSET_MANIFEST),BA=await loadArt(B.ASSET_MANIFEST);
const cv=createCanvas(260,260),bc=createCanvas(260,260),c=cv.getContext('2d'),d=bc.getContext('2d');
let sameFrames=0,sameSkeletons=0,changedFrames=0,farFirst=0;
for(const [id]of people)for(const direction of directions)for(const action of ['idle','walk','run'])for(let i=0;i<16;i++){
 const o=poseOptions(id,action,direction,i/16),p=W.NPCRig.pose(130,230,185,2,o),old=B.NPCRig.pose(130,230,185,2,o);
 assert.equal(JSON.stringify(p.bones),JSON.stringify(old.bones),'Bone targets changed');sameSkeletons++;
 c.clearRect(0,0,260,260);d.clearRect(0,0,260,260);const calls=[];
 const proxy=new Proxy(c,{get(t,k){if(k==='drawImage')return(...args)=>{calls.push(args[0]);return t.drawImage(...args);};const v=t[k];return typeof v==='function'?v.bind(t):v;},set(t,k,v){t[k]=v;return true;}});
 W.NPCRig.draw(proxy,A,p);B.NPCRig.draw(d,BA,old);
 const targeted=id==='ahe'&&['SE','SW'].includes(direction);
 if(!targeted){assert.deepEqual(c.getImageData(0,0,260,260).data,d.getImageData(0,0,260,260).data,`${id}/${direction}/${action}/${i}`);assert(!calls.includes(A.rig_npc12_ahe_far_SE));sameFrames++;}
 else {const first=calls.indexOf(A.rig_npc12_ahe_far_SE),body=calls.indexOf(A.rig_npc12_ahe_outfit);assert(first>=0&&first<body,'Far arm must be behind torso');farFirst++;if(!Buffer.from(c.getImageData(0,0,260,260).data).equals(Buffer.from(d.getImageData(0,0,260,260).data)))changedFrames++;}
}
assert.deepEqual(JSON.stringify(W.NPC11_ATTACHMENTS),JSON.stringify(B.NPC11_ATTACHMENTS));
assert.equal(JSON.stringify(W.NPC12_AHE),JSON.stringify(B.NPC12_AHE));
assert.equal(JSON.stringify(W.NPC12_SHOE_RIMS),JSON.stringify(B.NPC12_SHOE_RIMS));
const art=A.rig_npc12_ahe_far_SE,scan=createCanvas(art.width,art.height),sc=scan.getContext('2d');sc.drawImage(art,0,0);const pixels=sc.getImageData(0,0,art.width,art.height).data;
let whiteShoulderPixels=0,clothPixels=0;
for(const a of Object.values(W.NPC12_FAR_SE)){for(let y=a.crop[1];y<a.pivot[1]+55;y++)for(let x=a.crop[0];x<a.pivot[0]+130;x++){
 const k=(y*art.width+x)*4,[r,g,b,alpha]=pixels.slice(k,k+4);if(alpha>220){clothPixels++;if(r>210&&g>210&&b>180)whiteShoulderPixels++;}
}}
assert(clothPixels>1000);assert.equal(whiteShoulderPixels,0,'White upper cap remains');
const report={passed:true,version:W.NPCRig.version,sameFrames,sameSkeletons,changedFrames,farFirst,whiteShoulderPixels,clothPixels,untouched:'all bone targets, torso, near arm, shoes, six other directions and three other NPCs'};
fs.writeFileSync(root+'/work/npc-v12-2/qa/scope-check.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
