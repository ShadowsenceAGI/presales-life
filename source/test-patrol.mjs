import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const c={window:{},console,Math};vm.createContext(c);for(const f of ['rig-v32-reference','rig','npc-rig','motion','locomotion','navigation','life-layouts','life-patrol']){if(f==='rig')c.window.PreviousRig=c.window.HeroRig;vm.runInContext(fs.readFileSync(`source/${f}.js`,'utf8'),c);}
const {Locomotion:L,HeroRig:R,LifePatrol:P,LifeLayouts,Navigation:N}=c.window;
const layout=LifeLayouts.street;let routes=0,maxHaltJump=0;
for(const age of [0,.2,.9,1.7,3,5,8,11]){
 const p=P.create(layout);for(let t=0;t<age;t+=.02)p.update(.02,{x:300,y:950,walking:false});p.yieldForRoute();const nav=p.navigation(),nodes=[layout.entrance,...layout.points.map(p=>p.spot)];
 for(const a of nodes)for(const b of nodes){if(a===b)continue;const r=N.route({x:a[0],y:a[1]},b,nav);assert.ok(r.points.length,`NPC at ${age}s must not block ${a} → ${b}`);routes++;for(let i=1;i<r.points.length;i++)assert.ok(N.segmentVisible(r.points[i-1],r.points[i],nav));}
 const before=p.actors.guyan;p.update(1,{x:900,y:900,walking:true});const after=p.actors.guyan;assert.equal(before.x,after.x);assert.equal(before.y,after.y);assert.equal(after.walking,false);
}
for(const gait of ['walk','run'])for(const age of [.25,.45,.71,1.1]){
 const m=L.create({height:150});m.move([{x:0,y:0},{x:400,y:180}],gait);m.advance(age);const old=m.state,po=R.pose(old.x,old.y,150,age,L.poseOptions(old));const s=m.halt(),pn=R.pose(s.x,s.y,150,age,L.poseOptions(s));
 const jump=Math.max(...pn.contacts.map((f,i)=>Math.hypot(f.sole.x-po.contacts[i].sole.x,f.sole.y-po.contacts[i].sole.y)));maxHaltJump=Math.max(maxHaltJump,jump);assert.ok(jump<1e-6,'Yield keeps both actual shoes continuous');m.advance(.25);assert.equal(m.state.route,null);assert.equal(m.state.walking,false);
}
const report={passed:true,patrolPositions:8,reroutesAroundNPC:routes,maxHaltJump};fs.mkdirSync('work/locomotion-audit',{recursive:true});fs.writeFileSync('work/locomotion-audit/patrol-acceptance.json',JSON.stringify(report,null,2));console.log(report);
