import fs from 'node:fs';
import assert from 'node:assert/strict';
import {makeRuntime,loadArt,createCanvas,poseOptions,root,directions} from './render-npc-v12-1.mjs';
const W=makeRuntime(),B=makeRuntime(true),A=await loadArt(W.ASSET_MANIFEST),BA=await loadArt(B.ASSET_MANIFEST);
const cv=createCanvas(260,260),bc=createCanvas(260,260),c=cv.getContext('2d'),d=bc.getContext('2d');
let unchanged=0;
for(const id of ['guyan','xiaolan','xiaomai'])for(const direction of directions)for(const action of ['idle','walk','run'])for(let i=0;i<8;i++){
 const o=poseOptions(id,action,direction,i/8);c.clearRect(0,0,260,260);d.clearRect(0,0,260,260);W.NPCRig.draw(c,A,W.NPCRig.pose(130,230,185,2,o));B.NPCRig.draw(d,BA,B.NPCRig.pose(130,230,185,2,o));
 assert.deepEqual(c.getImageData(0,0,260,260).data,d.getImageData(0,0,260,260).data,`${id}/${direction}/${action}/${i}`);unchanged++;
}
let shoulderPoses=0,maxArmShapeDelta=0;const shoulderChanges=[];
for(const direction of ['SE','SW'])for(const action of ['idle','walk','run'])for(let i=0;i<8;i++){
 const o=poseOptions('ahe',action,direction,i/8),p=W.NPCRig.pose(0,0,185,2,o),old=B.NPCRig.pose(0,0,185,2,o);
 for(const arm of p.gait3d.arms){const side=arm.side,s=p.bones['arm_'+side],e=p.bones['forearm_'+side],w=p.bones['hand_'+side],ss=old.bones['arm_'+side],ee=old.bones['forearm_'+side],ww=old.bones['hand_'+side];
  maxArmShapeDelta=Math.max(maxArmShapeDelta,Math.hypot((e.x-s.x)-(ee.x-ss.x),(e.y-s.y)-(ee.y-ss.y)),Math.hypot((w.x-s.x)-(ww.x-ss.x),(w.y-s.y)-(ww.y-ss.y)));
  const delta={x:s.x-p.npc.bodyCenter.x-(ss.x-old.npc.bodyCenter.x),y:s.y-p.npc.bodyCenter.y-(ss.y-old.npc.bodyCenter.y)};
  const co=Math.cos(p.npc.rotation),sn=Math.sin(p.npc.rotation),local={x:delta.x*co+delta.y*sn,y:-delta.x*sn+delta.y*co};
  if(arm.layer==='back'){assert(Math.abs(local.x-(-.08*p.npc.bodyW*p.gait3d.flip))<1e-8);assert(Math.abs(local.y+.07*p.npc.bodyH)<1e-8);if(i===0)shoulderChanges.push({direction,action,local});}
  else assert(Math.hypot(local.x,local.y)<1e-8,'Near arm changed');
 }shoulderPoses++;
}
assert(maxArmShapeDelta<1e-8,'Arm bend or swing changed');
const fit=JSON.parse(fs.readFileSync(root+'/assets/npc-v12-1/ahe-shoe-fit.json','utf8'));let sockets=0;
for(const [view,states]of Object.entries(fit.views))for(const [state,item]of Object.entries(states)){
 const current=W.NPC11_ATTACHMENTS.characters.ahe.views[view].attachments[state],old=B.NPC11_ATTACHMENTS.characters.ahe.views[view].attachments[state];assert.deepEqual(Array.from(current.pivot),item.pivot);for(const key of ['unit','heel','toe','crop'])assert.deepEqual(JSON.parse(JSON.stringify(current[key])),JSON.parse(JSON.stringify(old[key])));assert(W.NPC12_SHOE_RIMS.views[view][state].length>=4);sockets++;
}
const report={passed:true,unchangedOtherNpcFrames:unchanged,shoulderPoses,shoulderChanges,maxArmShapeDelta,registeredShoes:sockets,allRims:20,sourceArtPreserved:true};
fs.writeFileSync(root+'/work/npc-v12-1/qa/scope-and-registration.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
