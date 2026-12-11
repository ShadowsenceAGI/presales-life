import fs from 'node:fs';
import path from 'node:path';
import {createCanvas,Image,root} from './render-npc-v12-1.mjs';
const views=['S','SE','E','NE','N'];
const anchors={
guyan:[
 [[[167,331],[166,398],[171,468]],[[443,332],[453,400],[493,470]],[[738,333],[749,397],[756,475]],[[1023,332],[1008,400],[977,475]],[[1286,332],[1286,397],[1285,474]]],
 [[[176,559],[169,636],[163,701]],[[450,560],[474,638],[513,700]],[[742,560],[746,638],[748,702]],[[1028,559],[996,640],[961,703]],[[1286,559],[1286,638],[1286,702]]],
 [[[141,791],[133,864],[191,852]],[[439,790],[448,866],[526,847]],[[730,790],[742,865],[821,845]],[[1028,791],[995,865],[942,842]],[[1284,790],[1297,865],[1345,836]]],
 [[[138,944],[126,1018],[183,1007]],[[444,944],[461,1018],[543,1000]],[[733,944],[752,1017],[821,999]],[[1027,944],[995,1020],[946,996]],[[1287,944],[1300,1018],[1346,992]]]
],
xiaolan:[
 [[[168,319],[166,393],[176,463]],[[446,319],[452,391],[491,463]],[[738,319],[746,391],[752,469]],[[1024,319],[1003,395],[981,469]],[[1286,319],[1286,393],[1286,469]]],
 [[[182,558],[176,635],[171,707]],[[505,558],[492,632],[455,705]],[[748,558],[748,640],[751,710]],[[1005,558],[1019,635],[1061,707]],[[1288,558],[1287,636],[1287,710]]],
 [[[148,794],[138,866],[191,853]],[[433,794],[449,867],[507,849]],[[728,793],[744,866],[807,853]],[[1031,794],[1000,868],[968,835]],[[1287,794],[1304,867],[1350,836]]],
 [[[190,945],[193,1016],[145,1003]],[[506,944],[496,1018],[442,1000]],[[760,945],[770,1015],[719,1021]],[[1041,945],[1014,1015],[969,983]],[[1290,945],[1302,1018],[1351,990]]]
],
xiaomai:[
 [[[160,306],[156,379],[165,440]],[[440,306],[454,378],[493,438]],[[726,307],[730,382],[737,449]],[[1020,306],[1006,380],[973,444]],[[1290,306],[1290,381],[1292,447]]],
 [[[159,530],[158,611],[162,668]],[[453,530],[479,607],[500,665]],[[731,530],[734,611],[738,676]],[[1009,530],[1008,610],[966,673]],[[1291,530],[1291,611],[1292,675]]],
 [[[139,757],[129,840],[186,822]],[[422,756],[438,837],[501,821]],[[711,758],[729,838],[801,823]],[[1034,758],[1009,838],[949,813]],[[1285,758],[1303,839],[1346,808]]],
 [[[183,934],[187,1008],[140,1007]],[[493,934],[499,1009],[449,1007]],[[733,934],[745,1010],[792,979]],[[1039,934],[1016,1010],[962,985]],[[1291,934],[1310,1010],[1350,977]]]
]};
const configs={
 guyan:{profile:{upperLeg:17.5,lowerLeg:18.5,hip:8.7,spine:49,bodyH:58,bodyW:51,head:80,upperArm:16.5,forearm:13,handScale:.88},legRadii:[7.8,7.2,6.3],pants:'#39404e',pantLight:'#576170',cloth:'#9671c2',light:'#b394dd',shade:'#70519d',width:40,neckX:[181,466,740,1028,1288]},
 xiaolan:{profile:{upperLeg:15.5,lowerLeg:15.5,hip:9,spine:45,bodyH:54,bodyW:50,head:80,upperArm:15.5,forearm:12.5,handScale:.88},legRadii:[8.6,7.8,6.7],pants:'#263d50',pantLight:'#3c586d',cloth:'#243f56',light:'#355772',shade:'#192d41',width:42,neckX:[171,479,745,1033,1293]},
 xiaomai:{profile:{upperLeg:16,lowerLeg:16.5,hip:10,spine:46,bodyH:56,bodyW:56,head:80,upperArm:16,forearm:12.5,handScale:.90},legRadii:[9.5,8.7,7.5],pants:'#9c8865',pantLight:'#b8a47c',cloth:'#e9b62d',light:'#ffd35b',shade:'#bb8722',width:46,neckX:[164,459,738,1007,1293]}
};
const out={};
for(const id of Object.keys(configs)){
 const cfg=configs[id],source=`assets/npc-v13/${id}-outfit-rgba.png`,im=new Image();im.src=fs.readFileSync(path.join(root,source));await im.decode();const cv=createCanvas(im.width,im.height),c=cv.getContext('2d');c.drawImage(im,0,0);const px=c.getImageData(0,0,im.width,im.height).data;
 const box=(x0,y0,x1,y1)=>{let l=x1,t=y1,r=x0,b=y0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(px[(y*im.width+x)*4+3]>70){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}return[l-2,t-2,r-l+5,b-t+5];};
 const data={...cfg,key:`rig_npc13_${id}_outfit`,source,body:{},arms:{relaxed:{},bent:{}}};delete data.neckX;out[id]=data;
 const xb=[0,320,610,890,1155,im.width],yb=id==='xiaomai'?[0,254,492,720,887,im.height]:[0,285,529,756,910,im.height];
 const sockets={S:[[.14,.32],[.86,.32]],SE:[[.18,.34],[.84,.28]],E:[[.40,.36],[.55,.29]],NE:[[.82,.34],[.18,.28]],N:[[.86,.32],[.14,.32]]};
 for(let i=0;i<5;i++){
  const view=views[i],crop=box(xb[i],yb[0],xb[i+1],yb[1]);let neckU=(cfg.neckX[i]-crop[0])/crop[2];if(view==='NE')neckU=1-neckU;
  data.body[view]={crop,height:cfg.profile.bodyH,neckU,neckV:id==='xiaolan'?.13:id==='xiaomai'?.1:.065,sockets:sockets[view],mirror:view==='NE'};
  for(let row=0;row<4;row++){const state=row<2?'relaxed':'bent',side=row%2,[pivot,elbow,end]=anchors[id][row][i];(data.arms[state][view]??=[])[side]={crop:box(xb[i],yb[row+1],xb[i+1],yb[row+2]),pivot,elbow,end,mirror:view==='NE'?-1:1};}
 }
}
fs.writeFileSync(path.join(root,'assets/npc-v13/attachments.json'),JSON.stringify(out,null,2));
let manifest=fs.readFileSync(path.join(root,'assets/manifest.js'),'utf8').split('// NPC_V13_ASSETS')[0];manifest+='// NPC_V13_ASSETS\nwindow.NPC13_CHARACTERS='+JSON.stringify(out)+';\n';
for(const data of Object.values(out))manifest+=`window.ASSET_MANIFEST.${data.key}={src:${JSON.stringify(data.source)}};\n`;
const fitFile=path.join(root,'assets/npc-v13/shoe-fit.json');if(fs.existsSync(fitFile)){const fit=JSON.parse(fs.readFileSync(fitFile,'utf8'));for(const [id,data]of Object.entries(fit.characters))for(const [view,states]of Object.entries(data.views))for(const [state,item]of Object.entries(states))manifest+=`window.NPC11_ATTACHMENTS.characters.${id}.views.${view}.attachments.${state}.pivot=${JSON.stringify(item.pivot)};\n`;}
fs.writeFileSync(path.join(root,'assets/manifest.js'),manifest);console.log('V13: three bodies, 60 separately painted arm attachments.');
