import fs from 'node:fs';
// Complete generated sleeves, never slices from an occluded character image.
// Pixels are left untouched; the atlas rectangles only separate isolated parts.
const make=(crop,pivot,elbow,end,unit,mirror=1)=>({crop,pivot,elbow,end,unit,mirror});
const data={source:'assets/hero-v10/far-arms-rgba.png',sourceSize:[1536,1024],
 policy:'Six fully drawn far-left arms (three views, relaxed and flexed); whole limb goes behind torso and legs. Current joint motion is retained. Unmodified approved image remains the static zero.',
 views:{
  SE:{walk:make([125,45,320,495],[251,153],[299,300],[331,430],.095),run:make([100,550,410,360],[219,654],[258,801],[403,779],.105,-1)},
  E:{walk:make([620,45,280,495],[735,153],[766,302],[789,435],.095),run:make([600,550,400,360],[716,654],[745,813],[905,786],.105)},
  NE:{walk:make([1100,45,320,495],[1237,155],[1264,305],[1291,438],.09),run:make([1100,550,415,370],[1220,655],[1263,812],[1406,786],.10,-1)}
 }};
fs.writeFileSync('assets/hero-v10/far-arms.json',JSON.stringify(data,null,2));
console.log('Authored six complete far-arm sockets.');
