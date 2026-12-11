import fs from'node:fs';import path from'node:path';import{fileURLToPath}from'node:url';import './build-npc-v13-1.mjs';const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),file=root+'/source/npc-rig.js';let s=fs.readFileSync(file,'utf8');function replace(a,b){if(!s.includes(a))throw Error('V13.2 hook '+a.slice(0,80));s=s.replace(a,b);}
replace('if(neckFit)b.head.y+=neckFit.lower;',"if(neckFit)b.head.y+=neckFit.lower;if(cfg.id==='guyan')b.head.y+=({S:.6,SE:2.8,E:4.3}[g.view]||0);");
// The clothing top must terminate at the actual shirt collar. Exported skin
// caps in both head and torso are not two anatomical necks.
replace("c.scale(f*(a.mirror?-1:1),1);c.drawImage(A[d.key],...a.crop",`c.scale(f*(a.mirror?-1:1),1);if(cfg.id==='guyan'&&window.NPC131_JOINTS?.guyan[view]){const v=window.NPC131_JOINTS.guyan[view].collar.map(pt=>({x:((pt[0]-a.crop[0])/a.crop[2]-.5)*n.bodyW,y:((pt[1]-a.crop[1])/a.crop[3]-.5)*n.bodyH}));c.beginPath();c.moveTo(-n.bodyW/2,-n.bodyH/2);c.lineTo(v[0].x,v[0].y);c.quadraticCurveTo(v[1].x,v[1].y,v[2].x,v[2].y);c.lineTo(n.bodyW/2,-n.bodyH/2);c.lineTo(n.bodyW/2,n.bodyH/2);c.lineTo(-n.bodyW/2,n.bodyH/2);c.closePath();c.clip();}c.drawImage(A[d.key],...a.crop`);
const legStart=s.indexOf(' function leg(l){'),legEnd=s.indexOf(' function hand(a){',legStart);if(legStart<0||legEnd<0)throw Error('Missing leg hook');s=s.slice(0,legStart)+fs.readFileSync(root+'/source/npc-v13-2-pants.js','utf8')+s.slice(legEnd);
replace("const rim=foreground?rims?.views[chain.artView]?.[rimState]:null;", "const rim=foreground?(window.NPC132_SHOES?.[p.npc.cfg.id]?.views[chain.artView]?.[rimState]?.foreground||rims?.views[chain.artView]?.[rimState]):null;");
const head=`if(im){const hh=p.npc.profile.head,ww=hh*im.width/im.height,fit=window.NPC131_JOINTS?.[cfg.id]?.[view],anchor=meta?.anchor??.5;`;
replace(head,`if(im&&cfg.id==='guyan'&&['S','SE','E'].includes(view)){
  const n=p.npc,a=window.NPC13_CHARACTERS.guyan.body[view],fit=window.NPC131_JOINTS.guyan[view],hh=n.profile.head,ww=hh*im.width/im.height,anchor=meta.anchor,r=a.crop;
  const project=pt=>{const x=((pt[0]-r[0])/r[2]-.5)*n.bodyW*f,y=((pt[1]-r[1])/r[3]-.5)*n.bodyH;return{x:n.bodyCenter.x+x*Math.cos(n.rotation)-y*Math.sin(n.rotation),y:n.bodyCenter.y+x*Math.sin(n.rotation)+y*Math.cos(n.rotation)}};
  const lip=fit.collar.map(project),cx=(lip[0].x+lip[2].x)/2,top=Math.min(lip[0].y,lip[2].y)-11,topHalf=Math.abs(lip[2].x-lip[0].x)*.48;
  const tl={x:cx-f*topHalf,y:top},tr={x:cx+f*topHalf,y:top},bl={x:lip[0].x,y:Math.max(...lip.map(q=>q.y))+1},br={x:lip[2].x,y:bl.y};
  c.beginPath();c.moveTo(tl.x,tl.y);c.lineTo(tr.x,tr.y);c.bezierCurveTo(tr.x-f*.6,tr.y+5,br.x,br.y-3,br.x,br.y);c.lineTo(bl.x,bl.y);c.bezierCurveTo(bl.x,bl.y-3,tl.x+f*.6,tl.y+5,tl.x,tl.y);c.closePath();const skin=c.createLinearGradient(0,top,0,bl.y);skin.addColorStop(0,'#ec9f72');skin.addColorStop(1,'#fac094');c.fillStyle=skin;c.fill();
  c.save();c.translate(b.head.x,b.head.y);c.scale(f*ww/im.width,hh/im.height);c.translate(-im.width*anchor,-im.height*.97);
  // Preserve the face/hair pixels. Remove only the exported neck below the jaw.
  const jaw={S:[[133,381],[195,405],[256,381]],SE:[[138,363],[183,385],[249,387]],E:[[134,373],[184,351],[249,378]]}[view];
  c.beginPath();c.rect(0,0,im.width,im.height);c.moveTo(...jaw[0]);c.quadraticCurveTo(...jaw[1],...jaw[2]);c.lineTo(jaw[2][0]+3,im.height);c.lineTo(jaw[0][0]-3,im.height);c.closePath();c.clip('evenodd');c.drawImage(im,0,0);c.restore();
  c.save();c.beginPath();c.moveTo(lip[0].x-f*7,lip[0].y);c.lineTo(lip[0].x,lip[0].y);c.quadraticCurveTo(lip[1].x,lip[1].y,lip[2].x,lip[2].y);c.lineTo(lip[2].x+f*7,lip[2].y);c.lineTo(lip[2].x+f*7,br.y+3);c.lineTo(lip[0].x-f*7,bl.y+3);c.closePath();c.clip();torso();c.restore();
 }else ${head}`);
replace("version:'NPC-v13.1-joint-seams'","version:'NPC-v13.2-garment-sockets'");fs.writeFileSync(file,s);console.log('V13.2 garment-root and independent-neck registration.');
