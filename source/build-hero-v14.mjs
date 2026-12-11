import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const file=path.join(root,'source/rig.js');
let source=fs.readFileSync(file,'utf8');
source=source.replace(/\/\/ HERO_V(?:[789]|10|11|12|13|14)_EMBED_START[\s\S]*?\/\/ HERO_V(?:[789]|10|11|12|13|14)_EMBED_END\r?\n/g,'');
source=source.replace(/hero:\{upperLeg:[^\n]+/,'hero:{upperLeg:17,lowerLeg:16,ankle:14,hip:10,spine:53,bodyH:54,bodyW:49,bodyOffsetY:-9,head:92,headH:84,upperArm:18,forearm:15,handScale:.92,armSwing:1,lean:.35,sway:.65,neckV:.14,heroV5:true,heroV6:true,heroV7:true},');
source=source.replace(/const HERO_GAITS=\{[^\n]+/,'const HERO_GAITS={walk:{stride:32,cycles:1.3},run:{stride:46,cycles:2.0}};');
// Original NPC motion shares this helper. Freeze its accepted 32/50 reference
// trajectory so retiming the hero cannot alter any of the existing cast.
source=source.replace(/function heroFoot\(u,running,stride(?:,npcReference=false)?\)\{/,'function heroFoot(u,running,stride,npcReference=false){');
source=source.replace('if(stride===(running?HERO_GAITS.run.stride:HERO_GAITS.walk.stride)){','if(npcReference||stride===(running?HERO_GAITS.run.stride:HERO_GAITS.walk.stride)){');
source=source.replace("const referenceStride=HERO_GAITS[running?'run':'walk'].stride;",'const referenceStride=running?50:32;');
source=source.replace('const foot=heroFoot(u,running,referenceStride);','const foot=heroFoot(u,running,referenceStride,true);');
source=source.replace('function draw(c,A,p,pass=', '// HERO_V14_EMBED_START\n'+fs.readFileSync(path.join(root,'source/hero-v14-renderer.js'),'utf8')+'\n// HERO_V14_EMBED_END\nfunction draw(c,A,p,pass=');
source=source.replace(/version:'(?:9\.0-directional-shoe-cycle|10\.0-far-arm-contact|11\.0-unified-motion|12\.0-registered-arms|13\.0-continuous-cloth|14\.0-connected-motion)'/g,"version:'14.0-connected-motion'");
fs.writeFileSync(file,source);
console.log('Hero V14: occluded inner arms, continuous gestures and calf isolation.');
