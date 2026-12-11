// Rebuild from the preserved V4.3 construction plus the calibrated movement
// helpers. V12 changes the shoe/hip registration and Ahe's authorized outfit.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import './build-npc-v11.mjs';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),file=path.join(root,'source/npc-rig.js');
let s=fs.readFileSync(file,'utf8');
function replace(a,b){if(!s.includes(a))throw Error('NPC V12 hook missing: '+a.slice(0,90));s=s.replace(a,b);}
replace("color:'#59bba7',cloth:'#8dc3ac',light:'#b6dfbd',shade:'#669e90',pants:'#40576a',pantLight:'#638193'","color:'#59bba7',cloth:'#8fbaa5',light:'#b4d1ba',shade:'#648d7d',pants:'#384d53',pantLight:'#536a6c'");
replace("width:43,depth:8.2,head:82,kind:'vest'","width:35,depth:7.2,head:82,kind:'cardigan-skirt'");
replace("const bodyW=profile.bodyW*(g.view==='E'?.78:1),bodyH=profile.bodyH,rotation=g.torsoRotation;",`const outfit=cfg.id==='ahe'?window.NPC12_AHE?.body[g.view]:null;
 const bodyH=outfit?.height??profile.bodyH,bodyW=outfit?bodyH*outfit.crop[2]/outfit.crop[3]:profile.bodyW*(g.view==='E'?.78:1),rotation=g.torsoRotation;`);
replace("/2-breath};","/2-breath+(bodyH-profile.bodyH)/2};");
replace("const uv=sockets[g.view][g.flip<0?1-i:i],anchor=uvPoint(...uv)",`const garmentSockets={S:[[.245,.205],[.755,.205]],SE:[[.235,.205],[.70,.11]],E:[[.395,.215],[.64,.17]],NE:[[.75,.205],[.25,.18]],N:[[.755,.205],[.245,.205]]};
  const uv=(outfit?garmentSockets:sockets)[g.view][g.flip<0?1-i:i],anchor=uvPoint(...uv)`);
replace("const neckV=profile.neckV+({S:0,SE:.012,E:.008,NE:-.015,N:-.02}[g.view]);\n const neck=uvPoint(collars[cfg.id][g.view],neckV)","const neckV=outfit?.neckV??(profile.neckV+({S:0,SE:.012,E:.008,NE:-.015,N:-.02}[g.view]));\n const neck=uvPoint(outfit?.neckU??collars[cfg.id][g.view],neckV)");
replace("function leg(l){shoe(l);rounded(b['thigh_'+l.side],b['shin_'+l.side],b['foot_'+l.side],10.4,9.7,8,cfg.pants,cfg.pantLight);}",`function leg(l){shoe(l);const ahe=cfg.id==='ahe',r=ahe?[6.1,5.4,4.6]:[10.4,9.7,8],shin=b['shin_'+l.side],ankle=b['foot_'+l.side],L=Math.hypot(ankle.x-shin.x,ankle.y-shin.y)||1;
 const cuff=ahe?{x:ankle.x+(ankle.x-shin.x)/L*.7,y:ankle.y+(ankle.y-shin.y)/L*.7}:ankle;
 rounded(b['thigh_'+l.side],shin,cuff,...r,cfg.pants,cfg.pantLight);if(ahe)npcDrawShoe(c,A,p,l,true);}`);
replace("function torso(){const",`function torso(){if(cfg.id==='ahe'&&window.NPC12_AHE&&A.rig_npc12_ahe_outfit){const a=window.NPC12_AHE.body[view],n=p.npc;c.save();c.translate(n.bodyCenter.x,n.bodyCenter.y);c.rotate(n.rotation);c.scale(f*(view==='NE'?-1:1),1);c.drawImage(A.rig_npc12_ahe_outfit,...a.crop,-n.bodyW/2,-n.bodyH/2,n.bodyW,n.bodyH);c.restore();return;}const`);
replace("if(['S','SE','E'].includes(view)){","if(cfg.id!=='ahe'&&['S','SE','E'].includes(view)){");
replace("if(!p.npc11)return false;\n const state=p.gait3d.running?'bent':'relaxed',data=window.NPC11_ATTACHMENTS.arms[state],a=data.characters[p.npc.cfg.id][p.gait3d.view],im=A['rig_npc11_arms_'+state];if(!im)return false;",`const ahe=p.npc.cfg.id==='ahe'&&window.NPC12_AHE;
 if(!p.npc11&&!ahe)return false;
 const state=p.options.walk&&p.gait3d.running?'bent':'relaxed',data=window.NPC11_ATTACHMENTS.arms[state];
 // This is the anatomical far arm for SE (and the corresponding SW mirror),
 // not the near sleeve mirrored across the body. Preserve every bone target.
 const farSE=ahe&&p.gait3d.view==='SE'&&arm.layer==='back'&&window.NPC12_FAR_SE&&A.rig_npc12_ahe_far_SE;
 const a=farSE?window.NPC12_FAR_SE[state]:ahe?window.NPC12_AHE.arms[state][p.gait3d.view]:data.characters[p.npc.cfg.id][p.gait3d.view],im=farSE?A.rig_npc12_ahe_far_SE:ahe?A.rig_npc12_ahe_outfit:A['rig_npc11_arms_'+state];if(!im)return false;`);
// Ahe also uses complete far sleeve art at rest; artwork occlusion stays real.
replace("if(p.npc11)for(const a of arms.filter", "if(p.npc11||cfg.id==='ahe')for(const a of arms.filter");
replace("if(!p.npc11)for(const a of arms.filter", "if(!p.npc11&&cfg.id!=='ahe')for(const a of arms.filter");
replace("c.drawImage(A.rig_npc12_ahe_outfit,...a.crop,-n.bodyW/2,-n.bodyH/2,n.bodyW,n.bodyH);",`if(!p.npc11){c.drawImage(A.rig_npc12_ahe_outfit,...a.crop,-n.bodyW/2,-n.bodyH/2,n.bodyW,n.bodyH);}else{
 const r=a.crop,weight=p.npc11.weight,phase=g.phase*TAU,sway=Math.sin(phase-.45)*(g.running?1.15:.7)*weight;
 const map=(x,y)=>{const u=x/r[2],v=y/r[3],loose=Math.max(0,(v-.52)/.48)**2;return{x:(u-.5)*n.bodyW+sway*loose,y:(v-.5)*n.bodyH+Math.cos(phase*2)*.25*weight*loose};};
 for(let j=0;j<12;j++){const y=j*r[3]/12,z=(j+1)*r[3]/12,src=[{x:0,y},{x:r[2],y},{x:0,y:z},{x:r[2],y:z}],dst=src.map(q=>map(q.x,q.y));npcTriangle(c,A.rig_npc12_ahe_outfit,[src[0],src[1],src[2]],[dst[0],dst[1],dst[2]],r,p.scale);npcTriangle(c,A.rig_npc12_ahe_outfit,[src[2],src[1],src[3]],[dst[2],dst[1],dst[3]],r,p.scale);}
 }`);
// A bent sleeve runs across source X as well as Y. Its elbow skinning boundary
// follows the two painted bone tangents; a horizontal scanline stretches fists.
replace("const absY=y+r[1],blend=npcSmooth((absY-rest[1][1]+20)/40),u=transforms[0](x,y),v=transforms[1](x,y);",`const absY=y+r[1];let blend=npcSmooth((absY-rest[1][1]+20)/40);
  if(ahe){const dx1=rest[1][0]-rest[0][0],dy1=rest[1][1]-rest[0][1],dx2=rest[2][0]-rest[1][0],dy2=rest[2][1]-rest[1][1],L1=Math.hypot(dx1,dy1),L2=Math.hypot(dx2,dy2),nx=dx1/L1+dx2/L2,ny=dy1/L1+dy2/L2,den=Math.hypot(nx,ny);blend=npcSmooth(.5+((x+r[0]-rest[1][0])*nx+(absY-rest[1][1])*ny)/(den*36));}
  const u=transforms[0](x,y),v=transforms[1](x,y);`);
replace("for(let row=0;row<12;row++)for(let col=0;col<3;col++){\n  const x=col*r[2]/3,z=(col+1)*r[2]/3,y=row*r[3]/12,w=(row+1)*r[3]/12", "const columns=ahe?8:3,rows=ahe?14:12;\n for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){\n  const x=col*r[2]/columns,z=(col+1)*r[2]/columns,y=row*r[3]/rows,w=(row+1)*r[3]/rows");
replace("version:'NPC-v11-directional-motion'","version:'NPC-v12.2-far-sleeve'");
fs.writeFileSync(file,s);console.log('NPC V12: anatomical hip registration and Ahe outfit.');
