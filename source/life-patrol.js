/* NPCs share the hero's gait clock. Yield in place while a player route is
   planned around them, instead of being pushed sideways by a draw-time offset. */
(function(){'use strict';
function create(layout){
 const entries=layout.npcs.filter(n=>n.walk).map(n=>({n,target:1,hold:false,wait:0,mover:window.Locomotion.create({height:148,character:n.id,x:n.at[0],y:n.at[1],dir:n.dir,pace:1.05})}));
 function pathTo(e){const s=e.mover.state,p=e.n.walk[e.target],r=window.Navigation.route(s,p,layout.navigation);if(r.points.length)e.mover.move(r.points,'walk');}
 for(const e of entries)pathTo(e);
 function yieldForRoute(){entries.forEach(e=>{e.mover.halt();e.hold=true;});}
 function update(dt,hero){if(dt<=0)return;for(const e of entries){
  const s=e.mover.state,near=Math.hypot(hero.x-s.x,hero.y-s.y)<110;
  const listening=window.CozyActing?.waitingFor?.(layout.id+'_'+e.n.id);
  if(hero.walking||near||listening){if(!e.hold)e.mover.halt();e.hold=true;e.mover.advance(dt);continue;}
  if(e.hold){e.hold=false;pathTo(e);}
  const next=e.mover.advance(dt);
  if(!next.walking){e.wait+=dt;if(e.wait>1.5){e.wait=0;e.target=1-e.target;pathTo(e);}}
 }}
 function navigation(){return {...layout.navigation,obstacles:[...layout.navigation.obstacles,...entries.map(e=>{const s=e.mover.state;return Array.from({length:8},(_,i)=>[s.x+Math.cos(i*Math.PI/4)*23,s.y+Math.sin(i*Math.PI/4)*16]);})]};}
 return {update,yieldForRoute,navigation,get actors(){return Object.fromEntries(entries.map(e=>[e.n.id,e.mover.state]));}};
}
window.LifePatrol={create};})();
