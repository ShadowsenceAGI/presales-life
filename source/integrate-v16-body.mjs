import fs from 'node:fs';
export function transform(src){
 // Choose the texture reduction level using the actual display backing
 // pixels, including a high-DPI workbench or a scaled room viewport.
 const entry='function drawHero7(c,A,p,pass){';
 src=src.replace(entry,entry+`
 const basis=c.getTransform?.();
 p.hero7.pixelDensity=basis?Math.max(Math.hypot(basis.a,basis.b),Math.hypot(basis.c,basis.d)):1;`);
 src=src.replaceAll(/(hero11Raster\(c,[^\n;]*?)(p\.scale)([^;\n]*?\))/g,
  (_,before,base,after)=>before+'(p.scale*(p.hero7?.pixelDensity||1))'+after);
 const start=src.indexOf(' // The far arm sits behind the whole figure',src.indexOf('function drawHero7(c,'));
 const end=src.indexOf(" if(pass==='head')head();",start);
 if(start<0||end<0)throw Error('Missing moving figure paint order.');
 const paint=` // The hand, sleeve and wrist stay together within each depth layer.
 const frontal=V==='N'||V==='S';
 if(includeUpper && pass!=='body' && !frontal)arm('far');
 if(includeLower){
  hero16DrawWaist(c,A,p);
  const order=[...r.legs].sort((a,b)=>a.depth-b.depth);
  for(const limb of order)leg(limb.side);
 }
 if(includeUpper){
  hero16DrawJacket(c,A,p);
  if(pass!=='body'){
   if(frontal)arm('far');
   arm('near');
   hero16DrawJacket(c,A,p,true);
   head();
  }
 }
`;
 const body=fs.readFileSync(new URL('./hero-v16-body.js',import.meta.url),'utf8');
 return body+'\n'+src.slice(0,start)+paint+src.slice(end);
}
