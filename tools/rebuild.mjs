import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root=fileURLToPath(new URL('../',import.meta.url));
const node=process.execPath, python=path.join(root,'tools/python/python.exe');
function run(program,args){
  console.log('\n> '+path.basename(program)+' '+args.join(' '));
  const result=spawnSync(program,args,{cwd:root,stdio:'inherit',windowsHide:true});
  if(result.error)throw result.error;
  if(result.status!==0)process.exit(result.status||1);
}
run(node,['source/build-hero-v16.mjs']);
run(python,['-B','-X','utf8','source/build-hero-lab-atlas.py']);
run(node,['source/stamp-assets.mjs']);
for(const script of ['source/build-hero-v16.mjs','source/stamp-assets.mjs'])run(node,[script,'--check']);
for(const script of ['source/validate.mjs','source/interaction.test.mjs','source/test-life-store.cjs',
  'source/test-life-games.cjs','source/test-life-navigation.mjs','source/test-hero-v15.mjs'])run(node,[script]);
console.log('\n重建与检查完成。');

