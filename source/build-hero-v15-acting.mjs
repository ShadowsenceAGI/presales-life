import fs from 'node:fs';
const helper=fs.readFileSync(new URL('./hero-v15-acting.js',import.meta.url),'utf8');
function replaceOnce(source,needle,replacement) {
 const start=source.indexOf(needle);
 if(start<0||source.indexOf(needle,start+1)>=0)throw Error('Unexpected V14 acting hook: '+needle.slice(0,88));
 return source.slice(0,start)+replacement+source.slice(start+needle.length);
}
// Build from the frozen V14 renderer. No page-specific second renderer is loaded.
export function transform(source){
 const routing=" if(['wave','reach'].includes(p.mode)&&!p.options.walk){prepareHero7Legacy(p);return prepareHero14Gesture(p);}\n if(['read','carry'].includes(p.mode)&&!p.options.walk)return prepareHero7Legacy(p);";
 source=replaceOnce(source,routing," if(!p.options.walk && Object.hasOwn(hero15ActionPeriods,p.mode) && (p.mode!=='idle'||!p.options.route||(p.options.route.stopAge||0)>=.24))return hero15Prepare(p);");
 const i=source.indexOf('function drawHero7Legacy(');
 if(i<0)throw Error('Missing legacy draw hook');
 let legacy=source.slice(i);
 legacy=replaceOnce(legacy," const includeLower=", " if(r.acting15?.mode==='idle'&&pass==='all')return hero15DrawIdle(c,A,p);\n const includeLower=");
 legacy=replaceOnce(legacy," function arm(side){"," function arm(side){\n  if(side==='near'&&r.acting15&&(r.wave14||r.reach14)){hero15DrawGesture(c,A,p);return;}");
 legacy=replaceOnce(legacy," function bookGroup(){"," function bookGroup(){\n  if(r.acting15?.book){hero15DrawBook(c,A,p,readingSleeve);return;}");
 legacy=replaceOnce(legacy," function head(){raw('head');}"," function head(){if(r.acting15?.neck)hero15DrawHead(c,p,()=>raw('head'));else raw('head');}");
 legacy=replaceOnce(legacy,"c.clip();hero14DrawGesture(c,A,p);c.restore();}","c.clip();(r.acting15?hero15DrawGesture:hero14DrawGesture)(c,A,p);c.restore();}");
 return helper+'\n'+source.slice(0,i)+legacy;
}
