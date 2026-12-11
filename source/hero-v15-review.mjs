import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const local = createRequire(import.meta.url);
let canvas;
try {
  canvas = local('@napi-rs/canvas');
} catch {
  const bundled = createRequire(import.meta.url);
  canvas = bundled('@napi-rs/canvas');
}
export const {createCanvas,GlobalFonts} = canvas;
export const actions = {walk:'走路',run:'跑步',idle:'待机',wave:'挥手',reach:'伸手',read:'阅读',carry:'抱档案'};
export const directions = {S:'正面',SE:'右前',E:'右侧',NE:'右后',N:'背面',NW:'左后',W:'左侧',SW:'左前'};

export async function openRig() {
  const ctx = vm.createContext({window:{},console});
  for(const name of ['assets/manifest.js','source/rig-v32-reference.js','source/rig.js','source/locomotion.js']){
    if(name==='source/rig.js')ctx.window.PreviousRig=ctx.window.HeroRig;
    vm.runInContext(fs.readFileSync(path.join(root,name),'utf8'),ctx,{filename:name});
  }
  const assets={};
  for(const [key,{src}] of Object.entries(ctx.window.ASSET_MANIFEST)){
    if(!/^rig_hero(?:[789]|1[0-6])_/.test(key))continue;
    const img=new canvas.Image();
    img.src=fs.readFileSync(path.join(root,src));
    await img.decode();
    assets[key]=img;
  }
  const rig=ctx.window.HeroRig;
  function render(c,x,y,height,action,direction,phase){
    const walking=action==='walk'||action==='run';
    const pose=rig.pose(x,y,height,walking?2:phase*rig.actionPeriod(action),{
      direction,phase,walk:walking,gait:walking?action:'walk',mode:walking?'idle':action
    });
    rig.draw(c,assets,pose);
    return pose;
  }
  return {rig,render,locomotion:ctx.window.Locomotion};
}
