import fs from 'node:fs';
const helper=fs.readFileSync(new URL('./hero-v16-acting.js',import.meta.url),'utf8');
const registration=fs.readFileSync(new URL('../assets/hero-v16-hands/registration.json',import.meta.url),'utf8');
function replaceOnce(source,needle,replacement) {
 const start=source.indexOf(needle);
 if(start<0||source.indexOf(needle,start+1)>=0)throw Error('Unexpected acting hook: '+needle.slice(0,88));
 return source.slice(0,start)+replacement+source.slice(start+needle.length);
}
export function transform(source){
 const routing=" if(['wave','reach'].includes(p.mode)&&!p.options.walk){prepareHero7Legacy(p);return prepareHero14Gesture(p);}\n if(['read','carry'].includes(p.mode)&&!p.options.walk)return prepareHero7Legacy(p);";
 source=replaceOnce(source,routing," if(!p.options.walk && Object.hasOwn(hero15ActionPeriods,p.mode) && (p.mode!=='idle'||!p.options.route||(p.options.route.stopAge||0)>=.24))return hero15Prepare(p);");
 const i=source.indexOf('function drawHero7Legacy(');
 if(i<0)throw Error('Missing legacy draw hook');
 const legacy=replaceOnce(source.slice(i)," const includeLower=", " if(r.task16&&hero16DrawActing(c,A,p,pass))return p;\n if(r.acting15?.mode==='idle'&&pass==='all')return hero15DrawIdle(c,A,p);\n const includeLower=");
 return 'const HERO16_TASK_PLATES='+registration+';\n'+helper+'\n'+source.slice(0,i)+legacy;
}
