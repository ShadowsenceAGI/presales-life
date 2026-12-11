import fs from 'node:fs';import vm from 'node:vm';import {createRequire} from 'node:module';
let cm;try{cm=createRequire(import.meta.url)('@napi-rs/canvas')}catch{cm=createRequire(import.meta.url)('@napi-rs/canvas')}
const {createCanvas,Image,GlobalFonts}=cm;GlobalFonts.registerFromPath('C:/Windows/Fonts/msyh.ttc','Microsoft YaHei');
const box={window:{},console};vm.createContext(box);
for(const p of ['assets/manifest.js','source/rig-v32-reference.js'])vm.runInContext(fs.readFileSync(p,'utf8'),box);box.window.PreviousRig=box.window.HeroRig;
for(const p of ['source/rig.js','source/npc-rig.js','source/data.js','source/motion.js','source/rooms.js','source/navigation.js','source/layouts.js','source/room-scene.js'])vm.runInContext(fs.readFileSync(p,'utf8'),box);
const A={},D=box.window.RoomData.rooms,S=box.window.RoomScene,N=box.window.Navigation;
for(const [k,v]of Object.entries({...box.window.ASSET_MANIFEST,...Object.fromEntries(D.map(r=>['room_'+r.id,{src:r.image}]))})){const im=new Image();im.src=fs.readFileSync(v.src);await im.decode();A[k]=im;}
function poly(c,p){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();}
for(const r of D){
 const cv=createCanvas(1536,1024),c=cv.getContext('2d');c.drawImage(A['room_'+r.id],0,0);
 for(const o of r.furniture){poly(c,o.floor);c.fillStyle='#ef423246';c.fill();c.strokeStyle='#aa211e';c.lineWidth=2;c.stroke();}
 c.font='bold 30px "Microsoft YaHei"';c.textAlign='center';
 for(const s of r.stations){const result=N.route(r.entrance,s.spot,r.navigation);c.strokeStyle=result.points.length?'#00ee99':'#ff0033';c.lineWidth=3;c.beginPath();result.points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.stroke();c.fillStyle=result.points.length?'#00482c':'#b5000b';c.beginPath();c.arc(...s.spot,20,0,7);c.fill();c.fillStyle='white';c.fillText(s.number,...[s.spot[0],s.spot[1]+10]);}
 c.fillStyle='#192dff';c.beginPath();c.arc(...r.entrance,16,0,7);c.fill();c.fillStyle='#ffed28';c.beginPath();c.arc(...r.npcPos,29,0,7);c.fill();
 fs.writeFileSync('work/qa/'+r.id+'-geometry.png',cv.toBuffer('image/png'));
 // Each sheet shows the actual final pose at every workstation, including
 // the same furniture masks used by the browser renderer.
 const sheet=createCanvas(1536,Math.ceil(r.stations.length/2)*552),g=sheet.getContext('2d');g.fillStyle='#edf3ed';g.fillRect(0,0,sheet.width,sheet.height);
 for(const s of r.stations){const frame=createCanvas(1536,1024),f=frame.getContext('2d');S.draw(f,A,r,6,{x:s.spot[0],y:s.spot[1],walking:false},s);const x=((s.number-1)%2)*768,y=Math.floor((s.number-1)/2)*552;g.drawImage(frame,x,y,768,512);g.fillStyle='#173d5b';g.font='bold 20px "Microsoft YaHei"';g.fillText(s.number+' '+s.title,x+20,y+540);}
 fs.writeFileSync('work/qa/'+r.id+'-station-poses.png',sheet.toBuffer('image/png'));
}
console.log('6 geometry sheets and 34 station poses rendered');

const strip=createCanvas(1536,6*382),sc=strip.getContext('2d');sc.fillStyle='#edf3ed';sc.fillRect(0,0,1536,6*382);
const destinations={intel:4,tender:4,solution:4,demo:2,handoff:2,library:1};
for(let ri=0;ri<D.length;ri++){const r=D[ri],s=r.stations[destinations[r.id]],from=r.id==='library'?r.stations[2].spot:r.entrance,rr=N.route(from,s.spot,r.navigation);for(let j=0;j<3;j++){const t=rr.length/190*(.25+j*.3),h=S.sample(rr.points,t),cv=createCanvas(1536,1024),ctx=cv.getContext('2d');S.draw(ctx,A,r,t,h,s,{trail:rr.points});sc.drawImage(cv,j*512,ri*382,512,341);sc.fillStyle='#173d5b';sc.font='18px "Microsoft YaHei"';sc.fillText(r.title+' · '+Math.round((.25+j*.3)*100)+'%',j*512+18,ri*382+370);}}
fs.writeFileSync('work/qa/六室路径中段核对.png',strip.toBuffer('image/png'));
