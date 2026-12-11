import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
// Measured on the dedicated SE far-left sleeve artwork. These are image-space
// registration points only; the existing shoulder, elbow and wrist targets stay fixed.
const attachments={
 relaxed:{crop:[312,118,292,779],pivot:[422,175],elbow:[444,480],end:[494,738]},
 bent:{crop:[774,145,589,529],pivot:[887,200],elbow:[925,562],end:[1230,548]}
};
fs.writeFileSync(path.join(root,'assets/npc-v12-2/far-se-attachments.json'),JSON.stringify(attachments,null,2));
let manifest=fs.readFileSync(path.join(root,'assets/manifest.js'),'utf8').split('// NPC_V12_2_FAR_SE')[0];
manifest+='// NPC_V12_2_FAR_SE\nwindow.ASSET_MANIFEST.rig_npc12_ahe_far_SE='+JSON.stringify({src:'assets/npc-v12-2/ahe-far-se-rgba.png',width:1536,height:1024})+';\n';
manifest+='window.NPC12_FAR_SE='+JSON.stringify(attachments)+';\n';
fs.writeFileSync(path.join(root,'assets/manifest.js'),manifest);
console.log('Ahe: dedicated SE far-left shoulder art, relaxed and bent.');
