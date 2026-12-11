(function(){'use strict';
const R=window.NPCRig,H=window.HeroRig,TAU=Math.PI*2;
const mix=(a,b,t)=>a+(b-a)*t,clamp=x=>Math.max(0,Math.min(1,x));
const common=['idle','walk','run','wave'];
function pose(x,y,h,t,o={}){
 const action=o.action||'idle',walking=o.walk||['walk','run'].includes(action)||o.carryWalk;
 const p=R.pose(x,y,h,t,{...o,walk:walking,gait:o.gait||(action==='run'?'run':'walk'),mode:action==='wave'?'wave':'idle',phase:o.phase??(o.route?undefined:walking?t/H.period(o.gait||action,o.npc||o.character||o.route?.character||R.characters[0].id):t/2.8)});
 p.job={action,t,weight:o.weight??1,prop:null};if(common.includes(action))return p;
 const g=p.gait3d,b=p.bones,profile=g.profile,workShift=(profile.spine-43)*.48,near=g.arms.find(a=>a.layer==='front')||g.arms[0],far=g.arms.find(a=>a!==near),hip=g.points.pelvis.z;
 const w=p.job.weight,osc=Math.sin(t*TAU/2.8),tp=(l,f,z)=>g.project({l,f,z:hip+z+workShift+p.npc.breath});
 const target=(a,l,f,z)=>{
  const s=b['arm_'+a.side],q=tp(l,f,z),sol=H.ik(s,q,g.profile.upperArm,g.profile.forearm,Math.sign(s.x-p.npc.bodyCenter.x)||1);
  for(const [key,v] of [['forearm_',sol.joint],['hand_',sol.end]]){const old=b[key+a.side];old.x=mix(old.x,v.x,w);old.y=mix(old.y,v.y,w);}
  a.wave=false;
 };
 const grip=(kind,z=22,f=12)=>{p.job.prop={kind,z,f};p.npc.gripSides=g.arms.map(a=>a.side);g.arms.forEach((a,i)=>target(a,i?13:-13,f,z));};
 if(action==='read')grip('book',25+osc*.6,10);
 if(action==='carrybook')grip('closedBook',23,9);
 if(action==='offerbook'||action==='offerplan')grip(action==='offerbook'?'closedBook':'paper',25,12+osc);
 if(action==='tablet'||action==='type'||action==='check'){
  grip(action==='check'?'paper':'tablet',25,10);
  const a=near;target(a,-5,15,28+Math.sin(t*8)*1.4);
 }
 if(action==='carrybox')grip('box',23,10);
 if(action==='scan'){grip('scanner',25,10);target(near,-6,15,28+Math.sin(t*3)*1.4);}
 if(action==='repair'){grip('tablet',24,10);target(near,-4,15,29+Math.sin(t*5)*2);p.job.tool='wrench';}
 if(action==='think'){const s=b['arm_'+near.side],q={x:s.x+Math.sign(-s.x)*11,y:s.y-12};const sol=H.ik(s,q,g.profile.upperArm,g.profile.forearm,Math.sign(s.x)||-1);Object.assign(b['forearm_'+near.side],sol.joint);Object.assign(b['hand_'+near.side],sol.end);p.npc.gripSides=[near.side];}
 if(action==='point'){
  const s=b['arm_'+near.side],out=Math.sign(s.x)||-1,q={x:s.x+out*28,y:s.y-8+osc};const sol=H.ik(s,q,g.profile.upperArm,g.profile.forearm,out);Object.assign(b['forearm_'+near.side],sol.joint);Object.assign(b['hand_'+near.side],sol.end);
 }
 if(action==='celebrate')for(const a of g.arms){const s=b['arm_'+a.side],out=Math.sign(s.x)||1,q={x:s.x+out*14,y:s.y-22-Math.sin(t*5)*2},sol=H.ik(s,q,g.profile.upperArm,g.profile.forearm,out);Object.assign(b['forearm_'+a.side],sol.joint);Object.assign(b['hand_'+a.side],sol.end);}
 return p;
}
function prop(c,p){const j=p.job;if(!j?.prop)return;const g=p.gait3d,hip=g.points.pelvis.z,v=j.prop,t=j.t;
 const P=(l,f,z)=>g.project({l,f,z:hip+z+(g.profile.spine-43)*.48+p.npc.breath});
 const poly=(coords,fill,stroke='#24384b',width=1.1)=>{c.beginPath();coords.forEach((v,i)=>{const q=P(...v);i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y)});c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle=stroke;c.lineWidth=width;c.lineJoin='round';c.stroke();};
 const line=(coords,col,w=1)=>{c.beginPath();coords.forEach((v,i)=>{const q=P(...v);i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y)});c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.stroke();};
 const z=v.z,f=v.f;c.save();c.translate(p.x,p.y);c.scale(p.scale,p.scale);c.globalAlpha*=j.weight;
 if(v.kind==='box'){
  poly([[-15,f-8,z+13],[15,f-8,z+13],[15,f+8,z+13],[-15,f+8,z+13]],'#f9d590');
  poly([[-15,f+8,z+13],[15,f+8,z+13],[15,f+8,z-9],[-15,f+8,z-9]],'#dbab5d');
  poly([[15,f-8,z+13],[15,f+8,z+13],[15,f+8,z-9],[15,f-8,z-9]],'#b98742');
  poly([[-4,f+8.2,z+12],[4,f+8.2,z+12],[4,f+8.2,z-9],[-4,f+8.2,z-9]],'#f4e7bf', '#dfcc9f',.5);
 } else if(v.kind==='book'){
  for(const side of [-1,1]){
   poly([[0,f+1,z+12],[side*16,f-2,z+10],[side*16,f+3,z-9],[0,f+5,z-9]],'#fff3d4','#2e816d',2);
   for(let i=0;i<4;i++)line([[side*3,f+1,z+7-i*3],[side*13,f,z+6-i*3]],'#a4a496',.65);
  }
  // One thin turning leaf, pivoted on the centre binding.
  const u=(t%3)/3,edge=Math.cos(u*Math.PI)*15;
  if(u<.7)poly([[0,f+1,z+12],[edge,f-3,z+12+Math.sin(u*Math.PI)*4],[edge,f+3,z-9],[0,f+5,z-9]],'#fffbe9','#c9baa2',.6);
 } else{
  const tablet=v.kind==='tablet'||v.kind==='scanner',col=tablet?'#153d63':v.kind==='closedBook'?'#4c9b89':'#f9f2df';
  poly([[-14,f,z+13],[14,f,z+13],[14,f,z-10],[-14,f,z-10]],col);
  if(tablet){poly([[-11,f+.4,z+10],[11,f+.4,z+10],[11,f+.4,z-7],[-11,f+.4,z-7]],'#95e0df','#4c9bb6',.6);for(let i=0;i<3;i++)line([[-8,f+.6,z+6-i*4],[4+Math.sin(t*2+i)*3,f+.6,z+6-i*4]],i===2?'#f5b447':'#21667c',1.2);}
  else if(v.kind==='paper'){for(let i=0;i<4;i++)line([[-9,f+.3,z+8-i*4],[9,f+.3,z+8-i*4]],'#73939c',.7);if(j.action==='check')for(let i=0;i<Math.floor(t%4)+1;i++)line([[-10,f+.5,z+8-i*4],[-8,f+.5,z+6-i*4],[-5,f+.5,z+10-i*4]],'#299779',1);}
  else{line([[-10,f+.4,z+11],[-10,f+.4,z-9]],'#dbe8c8',1);const q=P(0,f+.6,z+3);c.fillStyle='#fff5d8';c.font='bold 7px sans-serif';c.textAlign='center';c.fillText('IT',q.x,q.y);}
 }
 if(j.tool==='wrench'){const a=p.gait3d.arms.find(a=>a.layer==='front')||p.gait3d.arms[0],q=p.bones['hand_'+a.side];c.strokeStyle='#607e8f';c.lineWidth=2.3;c.beginPath();c.moveTo(q.x,q.y);c.lineTo(q.x+4,q.y-10);c.stroke();c.beginPath();c.arc(q.x+5,q.y-12,3,.4,5.2);c.stroke();}
 c.restore();
}
function draw(c,A,p){const back=Math.cos(p.gait3d.heading)<0;if(back)prop(c,p);R.draw(c,A,p);if(!back){prop(c,p);if(p.job?.prop)R.draw(c,A,p,'hands');}}
window.NPCMotion={pose,draw,common};
})();
