import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {transform as acting} from './integrate-v16-acting.mjs';
import {transform as sleeves} from './integrate-v16-arms.mjs';
import {transform as cuffs} from './integrate-v16-cuffs.mjs';
import {transform as coat} from './integrate-v16-body.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = file => fs.readFileSync(path.join(root,file),'utf8');
const source = name => read('source/'+name).replace(/\r\n/g,'\n');
const check = process.argv.includes('--check');
const stage = process.argv.includes('--stage');
const stageDir = path.join(root,'work/hero-v16/qa/staged');
if(stage)fs.mkdirSync(stageDir,{recursive:true});
function output(file,content) {
  if(stage)fs.writeFileSync(path.join(stageDir,path.basename(file)),content);
  else if(check){
    if(read(file)!==content)throw Error('Generated file needs a rebuild: '+file);
  } else fs.writeFileSync(path.join(root,file),content);
}
const images = {rig_hero16_gear:{src:'assets/hero-v16/gear.png',width:2172,height:724},
  ...JSON.parse(read('assets/hero-v16-hands/manifest-delta.json'))};
const plates = JSON.parse(read('assets/hero-v16-hands/registration.json'));
const sheetSize = (width,height,count,cols) =>
  [(width+4)*cols,(height+4)*Math.ceil(count/cols)];
for(const [pose,plate] of Object.entries(plates)){
  const [, ,w,h]=plate.patch;
  const expected={base:plate.size,frames:sheetSize(w,h,plate.frames,plate.cols),
    entry:sheetSize(...plate.entry.size,plate.entry.frames,plate.entry.cols)};
  for(const [layer,[width,height]] of Object.entries(expected)){
    const meta=images['rig_hero16_task_'+pose+'_'+layer];
    if(meta?.width!==width || meta?.height!==height)throw Error('Stale texture registration: '+pose+' '+layer);
  }
}
const marker = '// HERO_V16_IMAGES_START';
const manifest = read('assets/manifest.js').split(marker)[0].trimEnd()+'\n'+marker+'\n'+
  'Object.assign(window.ASSET_MANIFEST,'+JSON.stringify(images)+');\n';
const original = JSON.parse(read('assets/manifest.json'));
for(const key of Object.keys(original))if(key.startsWith('rig_hero16_'))delete original[key];
const renderer = coat(cuffs(sleeves(acting(source('hero-v15-renderer.js')))));
const result = source('rig-base.js').replace("version:'15.0-street-motion'","version:'16.0-painted-joints'")
  .replace('/* HERO_RENDERER */',()=>source('hero-v15-gait.js')+'\n'+renderer);
const hash = createHash('sha256').update(result).update(manifest);
for(const image of Object.values(images)){
  const bytes=fs.readFileSync(path.join(root,image.src));
  if(image.src.endsWith('.webp')){
    // The authoring pipeline writes lossless VP8L. Check the real bitmap
    // before publishing the manifest used to index each animation frame.
    if(bytes.toString('ascii',12,16)!=='VP8L')throw Error('Expected a lossless sprite: '+image.src);
    const bits=bytes.readUInt32LE(21);
    if((bits&0x3fff)+1!==image.width || ((bits>>>14)&0x3fff)+1!==image.height)
      throw Error('Sprite dimensions changed: '+image.src);
  }
  hash.update(bytes);
}
const fingerprint=hash.digest('hex').slice(0,16);
output('assets/manifest.js',manifest);
output('assets/manifest.json',JSON.stringify({...original,...images},null,2)+'\n');
output('source/rig.js',result+"\nObject.defineProperty(window.HeroRig,'renderFingerprint',{value:'"+fingerprint+"'});\n");
console.log('V16 '+fingerprint+' · '+Object.keys(images).length+' registered images');
