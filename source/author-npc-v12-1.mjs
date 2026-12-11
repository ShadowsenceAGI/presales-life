import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const fit=JSON.parse(fs.readFileSync(path.join(root,'assets/npc-v12-1/ahe-shoe-fit.json'),'utf8'));
const rims=JSON.parse(fs.readFileSync(path.join(root,'assets/npc-v12-1/ahe-shoe-front-rims.json'),'utf8'));
const data=JSON.parse(fs.readFileSync(path.join(root,'assets/npc-v11/attachments.json'),'utf8')).characters.ahe;
for(const [view,states]of Object.entries(fit.views))for(const [state,anchor]of Object.entries(states))data.views[view].attachments[state].pivot=anchor.pivot;
// Preserve the painted shoe scale, heel/toe contact and the other three NPCs.
let manifest=fs.readFileSync(path.join(root,'assets/manifest.js'),'utf8').split('// NPC_V12_1_SHOE_FIT')[0];
manifest+='// NPC_V12_1_SHOE_FIT\nwindow.NPC11_ATTACHMENTS.characters.ahe='+JSON.stringify(data)+';\n';
manifest+='window.NPC12_SHOE_RIMS='+JSON.stringify(rims)+';\n';
fs.writeFileSync(path.join(root,'assets/manifest.js'),manifest);
console.log('Ahe: 20 ankle sockets registered to her painted shoe openings.');
