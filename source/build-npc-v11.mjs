import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),file=path.join(root,'source/npc-rig.js');
let s=fs.readFileSync(path.join(root,'source/npc-rig-v43-reference.js'),'utf8').replace(/\r\n/g,'\n');
const hero=fs.readFileSync(path.join(root,'source/hero-v10-renderer.js'),'utf8');
const shoes=hero.slice(hero.indexOf('function heroShoeCycle('),hero.indexOf('function prepareHero7(p)'))
 .replace('function heroShoeCycle(view,u,running)','function npcShoeCycle(id,view,u,running,blend=1)')
 .replace('window.HERO9_SHOES?.views[view]','window.NPC11_ATTACHMENTS?.characters[id]?.views[view]')
 .replace(/\bsm\(/g,'npcSmooth(')
 .replace('const layers=entries.map',`if(blend<1){const weights={flat:1-blend};for(const[state,w]of entries)weights[state]=(weights[state]||0)+w*blend;entries=Object.entries(weights).filter(([,w])=>w>1e-8);}\n const layers=entries.map`);
const renderer=fs.readFileSync(path.join(root,'source/npc-v11-renderer.js'),'utf8');
s=s.replace('function pose(x,y,h,t,o={}){','// NPC_V11_EMBED_START\n'+renderer+'\n'+shoes+'\n// NPC_V11_EMBED_END\nfunction pose(x,y,h,t,o={}){');
s=s.replace('return p;\n}\nfunction draw','return prepareNpc11(p);\n}\nfunction draw');
s=s.replace("function shoe(l){const", "function shoe(l){if(npcDrawShoe(c,A,p,l))return;const");
s=s.replace("function arm(a){const", "function arm(a){if(npcDrawArm(c,A,p,a))return;const");
s=s.replace("const legs=[...g.legs].sort((a,b)=>a.depth-b.depth);legs.forEach(leg);", "const arms=[...g.arms].sort((a,b)=>a.depth-b.depth);\n if(p.npc11)for(const a of arms.filter(a=>a.layer==='back'))arm(a);\n const legs=[...g.legs].sort((a,b)=>a.depth-b.depth);legs.forEach(leg);");
s=s.replace("const arms=[...g.arms].sort((a,b)=>a.depth-b.depth);for(const a of arms.filter(a=>a.layer==='back')){arm(a);shoulderCover(a);}torso();", "if(!p.npc11)for(const a of arms.filter(a=>a.layer==='back')){arm(a);shoulderCover(a);}torso();");
s=s.replace("period:a=>['run','walk'].includes(a)?base.period(a)","period:(a,id='ahe')=>['run','walk'].includes(a)?base.period(a,id)").replace("version:'NPC-v4.3-connected-clothing'","version:'NPC-v11-directional-motion'");
fs.writeFileSync(file,s);console.log('NPC V11 embedded without touching hero renderer.');
