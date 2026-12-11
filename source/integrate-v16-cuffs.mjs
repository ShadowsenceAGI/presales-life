import fs from 'node:fs';
const helper=fs.readFileSync(new URL('./hero-v16-cuffs.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
function one(text,search,change){const at=text.indexOf(search);if(at<0)throw Error('V16 cuff hook not found: '+search.slice(0,60));return text.slice(0,at)+change+text.slice(at+search.length);}
export function transform(source){
 let result=one(source,'const A=V.attachments,flat=A.flat','const A=hero16Footwear(view,V.attachments),flat=A.flat');
 result=one(result,'const ankle=add(foot.ankle,delta),hip=','const ankle=add(foot.ankle,delta);\n  if(g.running&&!foot.planted){const swing=clamp((foot.u-.34)/.66,0,1);ankle.z-=(2.5+2.5*Math.abs(cs))*Math.pow(Math.sin(Math.PI*swing),2);}\n  const hip=');
 result=one(result,'function shoe(side,sourceSide=side){','function shoe(side,sourceSide=side,front=false){');
 result=one(result,'c.save();c.globalAlpha*=r.weight;\n   if(leg.shoe.warp)', 'c.save();\n   if(front)hero16ClipFrontRim(c,leg.shoe,q);\n   if(leg.shoe.warp)');
 result=one(result,'if(r.weight>.99999)return;','return;');
 result=one(result,"rootAnchor:J[side+'_hip'],cuff:frame});\n   return;","rootAnchor:J[side+'_hip'],cuff:frame});\n   if(l.shoe)shoe(side,side,true);\n   return;");
 result=one(result,'const frame=l.shoe?.matrix||[1,0,0,1];','const frame=l.shoe?hero16CuffFrame(l.shoe,V,side):null;');
 result=one(result,'leg:true,rootAnchor:J[side+\'_hip\'],cuff:frame','leg:true,targets:hero16TrouserJoints(...names.map(n=>J[n]),V),rootAnchor:J[side+\'_hip\'],cuff:frame');
 result=one(result,'const normal={x:-Y/D,y:X/D};',`// A folded knee turns in depth. Its painted outside seam stays on the
   // same side while the projected shin shortens and travels upward.
   const normal=custom?.cuff?{x:-Math.sqrt(1-Math.pow(.52*X/D,2)),y:.52*X/D}:{x:-Y/D,y:X/D};`);
 result=one(result,'w=sm((along-.90)/.10),xx=', 'w=sm((along-.40)/.52),xx=');
 result=one(result,'const z={x:ts[2].x+a[0]*xx+a[2]*yy,y:ts[2].y+a[1]*xx+a[3]*yy};','const z=hero16HemProjection(a,ts,xx,yy);');
 result=one(result,'   }return n;','   }return custom?.cuff?hero16FoldVolume(n,x+b[0],absY,rs,ts,unit):n;');
 result=one(result,'if(arm&&registration?.length)path(registration);','if(arm&&registration?.length)path(registration);\n  if(custom?.cuff)hero16TrouserSurface(c,custom,ts,im);');
 result=one(result,'const layer=leg.shoe.selected,a=layer.meta,b=a.crop;','const layer=leg.shoe.selected,a=layer.meta,b=a.crop,raster=hero11Raster(c,atlas,b,a.unit*p.scale);');
 result=one(result,'triangle(atlas,[points[0],points[1],points[2]],[dst[0],dst[1],dst[2]],b);triangle(atlas,[points[2],points[1],points[3]],[dst[2],dst[1],dst[3]],b);','triangle(raster.image,[points[0],points[1],points[2]],[dst[0],dst[1],dst[2]],raster.crop,b.slice(2));triangle(raster.image,[points[2],points[1],points[3]],[dst[2],dst[1],dst[3]],raster.crop,b.slice(2));');
 result=one(result,'c.drawImage(atlas,...b,(b[0]-a.pivot','c.drawImage(raster.image,...raster.crop,(b[0]-a.pivot');
 return helper+'\n'+result;
}
