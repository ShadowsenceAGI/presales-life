import fs from 'node:fs';import path from 'node:path';import {fileURLToPath}from'node:url';import './build-npc-v13.mjs';const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),file=root+'/source/npc-rig.js';let s=fs.readFileSync(file,'utf8');function replace(a,b){if(!s.includes(a))throw Error('V13.1 hook '+a.slice(0,70));s=s.replace(a,b);}
replace('for(const q of [s,e,w]){q.x+=dx;q.y+=dy;}',`for(const q of [s,e,w]){q.x+=dx;q.y+=dy;}
  // Foreshorten the anatomical far arm in its own oblique view, anchored
  // inside the sleeve socket; do not shrink/shift the near arm.
  const isFar=-al*Math.sin(g.heading)<0;
  if(cfg.id==='guyan'&&isFar&&['SE','E','NE'].includes(g.view)){
   const inset=g.view==='E'?1:2.0,up=g.view==='E'?.6:1.5,foreshorten=g.view==='E'?.92:.93;
   for(const q of [e,w]){q.x=s.x+(q.x-s.x)*foreshorten;q.y=s.y+(q.y-s.y)*foreshorten;}
   for(const q of [s,e,w]){q.x-=g.flip*inset;q.y-=up;}
  }`);
replace('Object.assign(b.neck,neck);Object.assign(b.head,neck);',`Object.assign(b.neck,neck);Object.assign(b.head,neck);
 const neckFit=window.NPC131_JOINTS?.[cfg.id]?.[g.view];if(neckFit)b.head.y+=neckFit.lower;`);
replace("const rim=foreground&&p.npc.cfg.id==='ahe'?window.NPC12_SHOE_RIMS?.views[chain.artView]?.[rimState]:null;", "const rims=p.npc.cfg.id==='ahe'?window.NPC12_SHOE_RIMS:p.npc.cfg.id==='guyan'?window.NPC131_GUYAN_RIMS:null;\n const rim=foreground?rims?.views[chain.artView]?.[rimState]:null;");
replace("const cuff=ahe?", "if(cfg.id==='guyan')r=[r[0],r[1],4.1];\n const cuff=(ahe||cfg.id==='guyan')?");
replace("const ahe=cfg.id==='ahe',r=", "const ahe=cfg.id==='ahe';let r=");
replace("if(ahe)npcDrawShoe(c,A,p,l,true);", "if(ahe||cfg.id==='guyan')npcDrawShoe(c,A,p,l,true);");
const old="if(im){const hh=p.npc.profile.head,ww=hh*im.width/im.height;c.save();c.translate(b.head.x,b.head.y);c.scale(f,1);c.drawImage(im,-ww*(meta?.anchor??.5),-hh*.97,ww,hh);c.restore();}";
replace(old,`if(im){const hh=p.npc.profile.head,ww=hh*im.width/im.height,fit=window.NPC131_JOINTS?.[cfg.id]?.[view],anchor=meta?.anchor??.5;
  if(fit){
   const n=p.npc,body=cfg.id==='ahe'?window.NPC12_AHE:window.NPC13_CHARACTERS[cfg.id],art=body.body[view],r=art.crop;
   const project=pt=>{const x=((pt[0]-r[0])/r[2]-.5)*n.bodyW*f,y=((pt[1]-r[1])/r[3]-.5)*n.bodyH;return{x:n.bodyCenter.x+x*Math.cos(n.rotation)-y*Math.sin(n.rotation),y:n.bodyCenter.y+x*Math.sin(n.rotation)+y*Math.cos(n.rotation)}};
   const lip=fit.collar.map(project),sy=b.head.y+(fit.cut/im.height-.97)*hh,xx=px=>b.head.x+(px/im.width-anchor)*ww*f;
   const tl={x:xx(fit.skin[0]),y:sy-.6},tr={x:xx(fit.skin[1]),y:sy-.6},bl={x:lip[0].x,y:Math.max(...lip.map(v=>v.y))+1},br={x:lip[2].x,y:Math.max(...lip.map(v=>v.y))+1};
   // One continuous skin connection, sampled from the original neck interior.
   // The lower exported black contour is hidden by the actual front collar.
   const region=[fit.skin[0],fit.cut-2,fit.skin[1]-fit.skin[0],2],src=[{x:0,y:0},{x:region[2],y:0},{x:0,y:2},{x:region[2],y:2}];
   
   npcTriangle(c,im,[src[0],src[1],src[2]],[tl,tr,bl],region,p.scale);npcTriangle(c,im,[src[2],src[1],src[3]],[bl,tr,br],region,p.scale);
   c.save();c.translate(b.head.x,b.head.y);c.scale(f,1);c.drawImage(im,0,0,im.width,fit.cut,-ww*anchor,-hh*.97,ww,hh*fit.cut/im.height);c.restore();
   // Foreground is the original neckline itself, not a dark separator stroke.
   c.save();c.beginPath();c.moveTo(lip[0].x-f*7,lip[0].y);c.lineTo(lip[0].x,lip[0].y);c.quadraticCurveTo(lip[1].x,lip[1].y,lip[2].x,lip[2].y);c.lineTo(lip[2].x+f*7,lip[2].y);c.lineTo(lip[2].x+f*7,br.y+3);c.lineTo(lip[0].x-f*7,bl.y+3);c.closePath();c.clip();torso();c.restore();
  }else{c.save();c.translate(b.head.x,b.head.y);c.scale(f,1);c.drawImage(im,-ww*anchor,-hh*.97,ww,hh);c.restore();}
 }`);
replace("version:'NPC-v13-individual-outfits'","version:'NPC-v13.1-joint-seams'");fs.writeFileSync(file,s);console.log('V13.1: joined necks, perspective far arm and inserted trouser cuffs.');
