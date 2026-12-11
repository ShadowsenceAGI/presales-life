import fs from 'node:fs';
const sourceText=fs.readFileSync(new URL('./hero-v16-run-arms.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const contours=fs.readFileSync(new URL('../assets/hero-v16-arms/registration.json',import.meta.url),'utf8');
export function transform(source){
  const bind=' const named={pelvis:translated(M.parts.pelvis.pivot),spine:translated(M.neck),neck:translated(M.neck),head:translated(M.neck),bag:translated(M.parts.torso.pivot)};';
  const scope=source.indexOf('function prepareHero7(p){');
  const entry=source.indexOf(bind,scope);
  const arm=" function arm(side,part='all'){";
  if(scope<0||entry<0||source.split(arm).length!==2)throw Error('V16 sleeve integration hook missing');
  return 'const hero16SleeveContours='+contours+';\n'+sourceText+'\n'+(source.slice(0,entry)+' hero16BindSleeves(p);\n'+source.slice(entry)).replace(arm,arm+"\n  if(hero16DrawSleeve(c,A,p,side,part))return;");
}
