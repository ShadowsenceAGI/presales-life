import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import './build-npc-v12.mjs';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),file=path.join(root,'source/npc-rig.js');let s=fs.readFileSync(file,'utf8');
function replace(a,b){if(!s.includes(a))throw Error('V13 hook missing: '+a.slice(0,100));s=s.replace(a,b);}
replace('const V=(l,f,z)',`for(const [id,data]of Object.entries(window.NPC13_CHARACTERS||{})){
 Object.assign(base.profiles[id],data.profile);
 const cfg=characters.find(c=>c.id===id);for(const key of ['pants','pantLight','cloth','light','shade','width'])cfg[key]=data[key];
}
const V=(l,f,z)`);
replace("const outfit=cfg.id==='ahe'?window.NPC12_AHE?.body[g.view]:null;","const redesigned=window.NPC13_CHARACTERS?.[cfg.id];\n const outfit=cfg.id==='ahe'?window.NPC12_AHE?.body[g.view]:redesigned?.body[g.view];");
replace("const uv=(outfit?garmentSockets:sockets)[g.view][g.flip<0?1-i:i]","const uv=(redesigned?outfit.sockets:(outfit?garmentSockets:sockets)[g.view])[g.flip<0?1-i:i]");
replace("function torso(){if(cfg.id==='ahe'",`function torso(){const d=window.NPC13_CHARACTERS?.[cfg.id];if(d&&A[d.key]){const a=d.body[view],n=p.npc;c.save();c.translate(n.bodyCenter.x,n.bodyCenter.y);c.rotate(n.rotation);c.scale(f*(a.mirror?-1:1),1);c.drawImage(A[d.key],...a.crop,-n.bodyW/2,-n.bodyH/2,n.bodyW,n.bodyH);c.restore();return;}if(cfg.id==='ahe'`);
replace("if(cfg.id!=='ahe'&&['S','SE','E'].includes(view))","if(cfg.id!=='ahe'&&!window.NPC13_CHARACTERS?.[cfg.id]&&['S','SE','E'].includes(view))");
replace("const ahe=p.npc.cfg.id==='ahe'&&window.NPC12_AHE;", "const ahe=p.npc.cfg.id==='ahe'&&window.NPC12_AHE,redesigned=window.NPC13_CHARACTERS?.[p.npc.cfg.id];");
replace('if(!p.npc11&&!ahe)return false;', 'if(!p.npc11&&!ahe&&!redesigned)return false;');
replace("const state=p.options.walk&&p.gait3d.running?'bent':'relaxed',data=window.NPC11_ATTACHMENTS.arms[state];",`const flexed=redesigned&&(p.job?.action&& !['idle','walk','point','wave'].includes(p.job.action)||arm.wave);
 const state=p.options.walk&&p.gait3d.running||flexed?'bent':'relaxed',data=window.NPC11_ATTACHMENTS.arms[state];`);
replace("const a=farSE?window.NPC12_FAR_SE[state]:ahe?window.NPC12_AHE.arms[state][p.gait3d.view]:data.characters[p.npc.cfg.id][p.gait3d.view],im=farSE?A.rig_npc12_ahe_far_SE:ahe?A.rig_npc12_ahe_outfit:A['rig_npc11_arms_'+state];",`const i=arm.side==='far'?0:1,index=p.gait3d.flip<0?1-i:i;
 const a=redesigned?redesigned.arms[state][p.gait3d.view][index]:farSE?window.NPC12_FAR_SE[state]:ahe?window.NPC12_AHE.arms[state][p.gait3d.view]:data.characters[p.npc.cfg.id][p.gait3d.view],im=redesigned?A[redesigned.key]:farSE?A.rig_npc12_ahe_far_SE:ahe?A.rig_npc12_ahe_outfit:A['rig_npc11_arms_'+state];`);
replace("mirror=['S','N'].includes(p.gait3d.view)?", "mirror=redesigned?F*(a.mirror||1):['S','N'].includes(p.gait3d.view)?");
replace('if(ahe){const dx1=', 'if(ahe||redesigned){const dx1=');
replace('const columns=ahe?8:3,rows=ahe?14:12;', 'const columns=ahe||redesigned?8:3,rows=ahe||redesigned?14:12;');
replace("if(p.npc11||cfg.id==='ahe')for", "if(p.npc11||cfg.id==='ahe'||window.NPC13_CHARACTERS?.[cfg.id])for");
replace("if(!p.npc11&&cfg.id!=='ahe')for", "if(!p.npc11&&cfg.id!=='ahe'&&!window.NPC13_CHARACTERS?.[cfg.id])for");
replace('function shoulderCover(a){const root=', 'function shoulderCover(a){if(window.NPC13_CHARACTERS?.[cfg.id])return;const root=');
// The three rebuilt characters also use their calibrated flat shoe at rest.
// This avoids the old idle shoe changing size as soon as a step starts.
replace('if(!data||(!p.options.walk&&!p.options.route))return p;', 'const redesigned=window.NPC13_CHARACTERS?.[n.cfg.id];\n if(!data||(!p.options.walk&&!p.options.route&&!redesigned))return p;');
replace('const route=p.options.route,weight=route?', 'const route=p.options.route,weight=redesigned&&!p.options.walk&&!route?0:route?');
replace('if(weight<1e-7)return p;', 'if(weight<1e-7&&!redesigned)return p;');
replace("r=ahe?[6.1,5.4,4.6]:[10.4,9.7,8]", "r=ahe?[6.1,5.4,4.6]:(window.NPC13_CHARACTERS?.[cfg.id]?.legRadii||[10.4,9.7,8])");
// In frontal shoe art the three anchors are nearly collinear. A tiny lateral
// socket correction must not become an enormous affine shear. Preserve width
// with longitudinal strips, including a separate lateral registration curve.
replace('const warp=Math.abs(det)<=.05?', "const frontal=!!window.NPC13_CHARACTERS?.[id]&&['S','N'].includes(view);\n const warp=frontal||Math.abs(det)<=.05?");
replace('return{layers,selected,matrix,warp,offset,targetHeel,targetToe,', 'const warpX=frontal?[[0,0],[hy,targetHeel.x-hx],[ty,targetToe.x-tx]].sort((a,b)=>a[0]-b[0]):null;\n return{layers,selected,matrix,warp,warpX,offset,targetHeel,targetToe,');
replace('c.save();c.translate(q.x,q.y);c.scale(F,1);', `const xMap=y=>{const k=shoe.warpX;if(!k)return 0;if(y<=k[0][0])return k[0][1];if(y>=k.at(-1)[0])return k.at(-1)[1];let j=1;while(j<k.length-1&&y>k[j][0])j++;return mix(k[j-1][1],k[j][1],(y-k[j-1][0])/Math.max(1e-8,k[j][0]-k[j-1][0]));};
 c.save();c.translate(q.x,q.y);c.scale(F,1);`);
replace('xx=knots?x:shoe.matrix', 'xx=knots?x+xMap(y):shoe.matrix');
replace("dst=src.map(v=>({x:(v.x+r[0]-a.pivot[0])*a.unit,y:yMap((v.y+r[1]-a.pivot[1])*a.unit)}));", "dst=src.map(v=>{const sy=(v.y+r[1]-a.pivot[1])*a.unit;return{x:(v.x+r[0]-a.pivot[0])*a.unit+xMap(sy),y:yMap(sy)}});");
replace("version:'NPC-v12.2-far-sleeve'","version:'NPC-v13-individual-outfits'");
fs.writeFileSync(file,s);console.log('V13: distinct proportions and costumes in idle, locomotion and work.');
