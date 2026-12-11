// Pixel registration on the existing shoe atlas. Each cel records its ankle
// opening, then the outer, front, and inner edge of the foreground shoe collar.
const hero16ShoeOpenings = {"S":{"flat":[[137.3,99.6],[95.6,94.7],[134.1,110.8],[175.8,94.7]],"heel":[[136.7,344.4],[100.0,341.3],[135.1,352.0],[171.9,339.8]],"toe":[[136.5,601.3],[87.2,584.9],[131.0,614.1],[184.1,588.5]],"recovery":[[136.9,888.0],[76.5,854.4],[134.7,910.4],[195.1,863.4]]},
 "SE":{"flat":[[365.6,101.2],[336.7,93.1],[364.0,117.2],[400.9,88.3]],"heel":[[360.8,349.0],[339.4,339.8],[362.3,356.6],[394.4,336.7]],"toe":[[380.9,592.2],[346.2,568.4],[375.4,606.8],[432.1,590.3]],"recovery":[[404.7,870.1],[355.4,823.1],[400.2,883.5],[456.2,881.3]]},
 "E":{"flat":[[651.7,111.7],[618.3,98.3],[648.3,121.7],[686.7,91.7]],"heel":[[661.7,355.0],[625.0,350.0],[660.0,368.3],[691.7,336.7]],"toe":[[694.3,603.1],[657.8,590.3],[688.8,612.3],[727.2,606.8]],"recovery":[[708.8,856.6],[657.3,823.1],[702.1,858.9],[746.9,883.5]]},
 "NE":{"flat":[[989.1,109.2],[957.0,99.6],[982.7,123.6],[1022.8,96.3]],"heel":[[989.0,350.5],[958.4,344.4],[989.0,364.3],[1016.5,336.7]],"toe":[[1030.6,594.0],[1001.4,568.4],[1025.1,597.6],[1054.4,610.4]],"recovery":[[1058.1,861.1],[1026.8,823.1],[1051.4,865.6],[1076.1,885.7]]},
 "N":{"flat":[[1268.1,96.3],[1232.8,89.9],[1268.1,110.8],[1296.9,89.9]],"heel":[[1265.3,345.9],[1231.6,338.2],[1265.3,359.7],[1294.3,339.8]],"toe":[[1268.2,573.9],[1239.0,570.2],[1266.4,588.5],[1297.5,573.9]],"recovery":[[1269.0,827.5],[1233.2,825.3],[1266.8,849.9],[1300.4,829.8]]}};
const hero16CalibratedShoes = new WeakMap();
function hero16Footwear(view, original) {
 let result=hero16CalibratedShoes.get(original);
 if(result)return result;
 result={};
 for(const [state,record] of Object.entries(original)){
  const [pivot,...rim]=hero16ShoeOpenings[view][state];
  const aligned=(view==='S'||view==='N')?[record.pivot[0],pivot[1]]:pivot;
  result[state]={...record,pivot:aligned,rim};
 }
 hero16CalibratedShoes.set(original,result);
 return result;
}
// Project a painted atlas point through the very transform used for that shoe.
function hero16ShoePoint(shoe, point){
 const m=shoe.selected.meta,x=(point[0]-m.pivot[0])*m.unit,y=(point[1]-m.pivot[1])*m.unit;
 if(!shoe.warp){const a=shoe.matrix;return {x:x*a[0]+y*a[2],y:x*a[1]+y*a[3]};}
 const knots=shoe.warp;
 if(y<=knots[0][0])return {x,y:y-knots[0][0]+knots[0][1]};
 if(y>=knots.at(-1)[0])return {x,y:y-knots.at(-1)[0]+knots.at(-1)[1]};
 const j=knots.findIndex(pair=>pair[0]>=y),a=knots[j-1],b=knots[j];
 return {x,y:mix(a[1],b[1],(y-a[0])/(b[0]-a[0]))};
}
function hero16ClipFrontRim(c,shoe,q){
 const a=shoe.selected.meta,[x,y,w,h]=a.crop,[left,front,right]=a.rim;
 const polygon=[[x,left[1]],left,front,right,[x+w,right[1]],[x+w,y+h],[x,y+h]];
 c.beginPath();
 polygon.forEach((point,i)=>{const v=hero16ShoePoint(shoe,point);if(i)c.lineTo(q.x+v.x,q.y+v.y);else c.moveTo(q.x+v.x,q.y+v.y);});
 c.closePath();c.clip();
}
// Left/right hem positions and upper-leg half-width in the original garment artwork.
const hero16PantHem={
 S:{near:[-8.4,7.9,10.75],far:[-7.9,7.9,10.75]},SE:{near:[-8.5,4.1,10.46],far:[-5.9,6.9,9.81]},
 E:{near:[-8.1,4.1,9.32],far:[-4.7,7.6,9.42]},NE:{near:[-7.4,5.1,10.17],far:[-5.3,7.5,9.87]},
 N:{near:[-8.0,8.5,11.27],far:[-8.1,8.1,11.27]}
};
function hero16CuffFrame(shoe,view,side){
 const [left,,right]=shoe.selected.meta.rim;
 const a=hero16ShoePoint(shoe,left),b=hero16ShoePoint(shoe,right);
 const angle=clamp(Math.atan2(b.y-a.y,b.x-a.x),-.72,.72);
 const hem=hero16PantHem[view][side],half=(hem[1]-hem[0])/2;
 return {cos:Math.cos(angle),sin:Math.sin(angle),mid:(hem[1]+hem[0])/2,width:hem[2],
  scale:clamp((Math.hypot(b.y-a.y,b.x-a.x)*.5+.8)/half,.57,1.0),
  x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,half};
}
function hero16HemProjection(frame,targets,xx,yy){
 const {cos,sin,mid,half,scale,x,y}=frame;
 const dx=(xx-mid)*scale,rimDepth=clamp((xx-mid)/half,-1,1);
 // Preserve the thickness of the ribbed knit under foreshortening. Its tip
 // sits above the tongue, with the painted outside corners curving upwards.
 const across=dx,vertical=yy-1.12*rimDepth*rimDepth+.65;
 return {x:targets[2].x+x+cos*across-sin*vertical,y:targets[2].y+y+sin*across+cos*vertical};
}
function hero16FoldVolume(point,sourceX,sourceY,rest,targets,unit){
 const height=targets[2].y-targets[0].y,squeeze=1-sm((height-9)/22);
 if(!squeeze)return point;
 const across=clamp((sourceX-rest[1][0])*unit/10,-1,1);
 const atKnee=(sourceY-rest[1][1])*unit,band=Math.exp(-atKnee*atKnee/60)*squeeze;
 // Even a completely foreshortened trouser knee has a rounded front and
 // rounded side edges. Preserve those two transverse dimensions in screen space.
 return {x:point.x-.95*across*band,y:point.y+4.15*(1-across*across)*band};
}
// The trouser front covers the lower shin as a leg folds in depth. Project the
// visible crease between hip and shoe to keep that fabric surface facing out.
// This is a cloth landmark; ankle transforms and sole contacts remain rigid.
function hero16TrouserJoints(hip,knee,ankle,view){
 const gap=({S:4,SE:3.2,E:1.6,NE:2.2,N:3.6})[view],soft=1.2;
 const ceiling=ankle.y-gap,floor=hip.y+Math.min(2.8,(ankle.y-hip.y)*.25);
 const capped=(knee.y+ceiling-Math.hypot(knee.y-ceiling,soft))*.5;
 const visibleY=(capped+floor+Math.hypot(capped-floor,soft))*.5;
 return [hip,{x:knee.x,y:visibleY},ankle];
}
const hero16Ellipse=Array.from({length:18},(_,i)=>[Math.cos(i*Math.PI/9),Math.sin(i*Math.PI/9)]);
function hero16TrouserSurface(c,custom,targets,texture){
 const [hip,knee,ankle]=targets,a=custom.cuff,b=custom.region;
 const width=a.width;
 const hem={x:ankle.x+a.x,y:ankle.y+a.y+.45};
 const squeeze=1-sm((ankle.y-hip.y-9)/24);
 const dx=knee.x-hem.x,dy=knee.y-hem.y,lateral=dx*dx/Math.max(.1,dx*dx+dy*dy);
 const nodes=[
  [hip.x,hip.y-10.8,width*.96,1.2,1,0],
  [hip.x,hip.y-1,width,4.6,1,0],
  [knee.x,knee.y,width*(.85-.13*squeeze),4.65+1.6*lateral,1,0],
  [mix(knee.x,hem.x,.61),mix(knee.y,hem.y,.61)-.5,width*(.78-.08*squeeze),3.2+3.4*lateral,1,0],
  [hem.x+a.sin*2.35,hem.y-a.cos*2.35,a.half*a.scale+.6,2.1,a.cos,a.sin],
  [hem.x,hem.y,a.half*a.scale,.92,a.cos,a.sin]
 ];
 // The envelope of adjacent padded cloth sections gives the horizontal shin
 // a real cross section even when ankle and knee project onto the same row.
 function envelope(inset){
  const rings=nodes.map(([x,y,w,h,co,si])=>hero16Ellipse.map(([u,v])=>{
   const ru=Math.max(.25,w-inset),rv=Math.max(.25,h-inset);
   const ax=u*co+v*si,ay=-u*si+v*co,extent=Math.hypot(ru*ax,rv*ay);
   const xx=ru*ru*ax/extent,yy=rv*rv*ay/extent;
   return {x:x+co*xx-si*yy,y:y+si*xx+co*yy,d:x*u+y*v+extent};
  }));
  c.beginPath();
  for(let i=1;i<rings.length;i++){
   const poly=rings[i].map((p,j)=>p.d>rings[i-1][j].d?p:rings[i-1][j]),last=poly.at(-1);
   c.moveTo((last.x+poly[0].x)/2,(last.y+poly[0].y)/2);
   for(let j=0;j<poly.length;j++){const p=poly[j],q=poly[(j+1)%poly.length];c.quadraticCurveTo(p.x,p.y,(p.x+q.x)/2,(p.y+q.y)/2);}
   c.closePath();
  }
 }
 envelope(0);c.fillStyle='#212a40';c.fill();
 envelope(.56);c.clip();
 const minX=Math.min(...nodes.map(n=>n[0]-n[2]-2)),maxX=Math.max(...nodes.map(n=>n[0]+n[2]+2));
 const top=hip.y-14,bottom=Math.max(hem.y+6,knee.y+6);
 // The opaque center of the very same cel fills folds that face the viewer.
 // Its surface survives the crossing of thigh and calf without mesh pinholes.
 c.drawImage(texture,b[0]+b[2]*.34,b[1]+4,b[2]*.32,b[3]-14,minX,top,maxX-minX,bottom-top+1);
}
