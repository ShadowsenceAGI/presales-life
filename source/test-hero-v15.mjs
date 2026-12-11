import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {root,createCanvas,openRig,actions,directions} from './hero-v15-review.mjs';

const {rig,render,locomotion}=await openRig();
const c=createCanvas(220,234).getContext('2d');
const rows=[];
for(const action of Object.keys(actions))for(const direction of Object.keys(directions)){
  const hashes=[];
  for(let index=0;index<=12;index++){
    c.clearRect(0,0,220,234);
    const pose=render(c,110,215,185,action,direction,index/12);
    assert(pose.list.every(b=>Number.isFinite(b.x+b.y)),action+' '+direction);
    const img=c.getImageData(0,0,220,234).data;
    let visible=0;
    for(let i=3;i<img.length;i+=4)if(img[i]>=160)visible++;
    assert(visible>3200,'Incomplete figure '+action+' '+direction);
    hashes.push(createHash('sha256').update(img).digest('hex'));
  }
  assert.equal(hashes[0],hashes.at(-1),action+' '+direction+' loop');
  const unique=new Set(hashes.slice(0,-1)).size;
  assert(unique>=5,'Static action '+action+' '+direction);
  rows.push({action,direction,uniquePoses:unique});
}
// Check the actual moving shoe as drawn. Between heel and toe contact the
// pivot changes, so compare successive frames only on the same contact patch.
let maxSlip=0,plantedFrames=0;
for(const gait of ['walk','run'])for(const [n,dir] of Object.keys(directions).entries()){
  const h=n*Math.PI/4,actor=locomotion.create({height:185});
  actor.move([{x:0,y:0},{x:400*Math.sin(h),y:200*Math.cos(h)}],gait);
  let prev;
  for(let frame=0;frame<150;frame++){
    const state=actor.advance(1/90);
    const p=rig.pose(state.x,state.y,185,frame/90,locomotion.poseOptions(state));
    const points=p.hero7.legs.map(l=>({x:p.x+l.activeContact.x*p.gait3d.flip,y:p.y+l.activeContact.y,kind:l.activeContact.kind,grounded:l.planted}));
    if(frame>22&&prev)points.forEach((foot,i)=>{
      if(!foot.grounded||!prev[i].grounded||foot.kind!==prev[i].kind)return;
      const slip=Math.hypot(foot.x-prev[i].x,foot.y-prev[i].y);
      assert(slip<.08,gait+' '+dir+' painted contact moved '+slip.toFixed(3)+' px');
      maxSlip=Math.max(maxSlip,slip);plantedFrames++;
    });
    prev=points;
  }
}
const result={renderer:rig.version,fingerprint:rig.renderFingerprint,totalClips:rows.length,loopSamples:rows.length*13,plantedFrames,maxSlip,clips:rows};
const out=path.join(root,'work','hero-v'+parseInt(rig.version),'qa');fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'clip-audit.json'),JSON.stringify(result,null,2));
console.log(result.totalClips+' clips, '+result.loopSamples+' painted poses, '+plantedFrames+' stance frames; maximum contact movement '+maxSlip.toFixed(5)+' px.');
