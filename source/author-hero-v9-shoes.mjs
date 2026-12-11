// Authored sockets in the generated transparent atlas; no raster resampling.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const columns=[[25,260],[295,548],[570,860],[888,1140],[1175,1380]];
const rows=[[45,260],[300,505],[530,775],[785,1085]];
const views=['S','SE','E','NE','N'],states=['flat','heel','toe','recovery'];
// Each record: ankle cuff, heel contact and forefoot contact, in atlas pixels.
// Hidden contacts are projected landmarks, not the axis-aligned sprite bounds.
const sockets=[
 [[[138,104],[138,220],[138,242]],[[363,109],[327,211],[505,227]],[[650,111],[605,221],[822,216]],[[985,110],[929,220],[1095,189]],[[1268,100],[1268,240],[1268,214]]],
 [[[138,345],[138,448],[138,476]],[[368,352],[330,474],[509,422]],[[660,357],[605,476],[825,404]],[[986,348],[929,479],[1098,431]],[[1268,343],[1268,485],[1268,455]]],
 [[[138,622],[138,659],[138,754]],[[379,627],[330,653],[493,746]],[[665,617],[605,674],[817,744]],[[996,603],[935,671],[1090,745]],[[1268,578],[1268,677],[1268,745]]],
 [[[137,922],[137,950],[137,1050]],[[388,905],[332,919],[488,1044]],[[670,905],[608,902],[790,1044]],[[1005,886],[942,914],[1080,1044]],[[1268,861],[1268,910],[1268,1045]]]
];
const out={source:'assets/hero-v9/shoes-rgba.png',identityReference:'assets/hero-v5/hero-five-view-design.png',views:{}};
for(let v=0;v<5;v++){
 const unit=[.14,.14,.14,.14,.145][v],attachments={};
 for(let r=0;r<4;r++)attachments[states[r]]={crop:[columns[v][0],rows[r][0],columns[v][1]-columns[v][0],rows[r][1]-rows[r][0]],pivot:sockets[r][v][0],heel:sockets[r][v][1],toe:sockets[r][v][2],unit};
 out.views[views[v]]={heading:v*Math.PI/4,attachments};
}
fs.writeFileSync(path.join(root,'assets/hero-v9/shoes.json'),JSON.stringify(out,null,2));

