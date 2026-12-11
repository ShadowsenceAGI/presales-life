import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const write=(p,s)=>fs.writeFileSync(path.join(root,p),s);
const metadata=JSON.parse(read('assets/hero-v7/parts/metadata.json'));
const assets={};
const underpaint=fs.existsSync(path.join(root,'assets/hero-v7/underpaint/metadata.json'))?JSON.parse(read('assets/hero-v7/underpaint/metadata.json')):{};
const joints=fs.existsSync(path.join(root,'assets/hero-v7/joints/metadata.json'))?JSON.parse(read('assets/hero-v7/joints/metadata.json')):null;
for(const [view,m]of Object.entries(metadata.directions)){
 Object.assign(m.parts,m.convenience||{});
 if(joints?.directions?.[view])Object.assign(m.parts,joints.directions[view].parts);
 if(underpaint[view])m.parts.underpaint={...underpaint[view],visible:true};
 assets['rig_hero7_'+view+'_zero']={src:m.zeroFile};
 for(const [part,a]of Object.entries(m.parts))if(a.visible)assets['rig_hero7_'+view+'_'+part]={src:a.file};
}
const actionFile=path.join(root,'assets/hero-v7/actions/metadata.json');
const actions=fs.existsSync(actionFile)?JSON.parse(fs.readFileSync(actionFile,'utf8')):null;
if(actions)for(const a of actions.parts||[])if(a.file)assets['rig_hero7_action_'+a.id]={src:a.file};
write('assets/manifest.js',read('assets/manifest.js').split('// HERO_V7_ASSETS')[0]+'// HERO_V7_ASSETS\nwindow.HERO7_PARTS='+JSON.stringify(metadata)+';\nwindow.HERO7_ACTIONS='+JSON.stringify(actions)+';\nObject.assign(window.ASSET_MANIFEST,'+JSON.stringify(assets)+');\n');
let rig=read('source/rig.js').replace(/\/\/ HERO_V7_EMBED_START[\s\S]*?\/\/ HERO_V7_EMBED_END\n/g,'');
rig=rig.replace('function draw(c,A,p,pass=', '// HERO_V7_EMBED_START\n'+read('source/hero-v7-renderer.js')+'\n// HERO_V7_EMBED_END\nfunction draw(c,A,p,pass=');
write('source/rig.js',rig);console.log(JSON.stringify({assets:Object.keys(assets).length,actions:actions?.parts?.length||0}));
