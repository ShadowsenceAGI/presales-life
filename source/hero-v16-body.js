// Each pose uses one continuous painted jacket. Boxes are measured in the
// five original figure coordinate systems, including their natural hem.
const hero16Jackets={
 S: {crop:[73,187,327,387],box:[64,259,185,207]},
 SE:{crop:[500,186,330,389],box:[61,252,196,211]},
 E: {crop:[885,188,324,386],box:[44,255,195,207]},
 NE:{crop:[1289,188,347,387],box:[37,252,212,211]},
 N: {crop:[1758,187,344,388],box:[56,254,200,209]}
};
// Only the fabric between the thighs belongs to the shared pelvis. The two
// painted legs cover its side edges as their hips move independently.
function hero16DrawWaist(c,A,p){
 const r=p.hero7,V=p.gait3d.view,M=r.M,k=r.k,im=A['rig_hero7_'+V+'_zero'];
 if(!im)return;
 const hips=[M.joints.near_hip[0],M.joints.far_hip[0]].sort((a,b)=>a-b);
 const middle=(hips[0]+hips[1])/2,top=445,base={S:489,SE:499,E:487,NE:500,N:489}[V];
 const half=Math.max(16,(hips[1]-hips[0])*.66);
 const pivot=r.bodyPivot;
 c.save();c.translate(pivot.x+r.bodyShift.x,pivot.y+r.bodyShift.y);
 c.rotate(r.bodyAngle);c.translate(-pivot.x-M.root[0]*k,-pivot.y-M.root[1]*k);
 c.scale(k,k);c.beginPath();
 c.moveTo(middle-half,top);c.lineTo(middle+half,top);
 c.quadraticCurveTo(middle+half+2,base+18,middle+7,base+10);
 c.quadraticCurveTo(middle,base-8,middle-7,base+10);
 c.quadraticCurveTo(middle-half-2,base+18,middle-half,top);c.closePath();c.clip();
 c.drawImage(im,middle-half-3,top,half*2+6,base+21-top,middle-half-3,top,half*2+6,base+21-top);
 c.restore();
}
function hero16DrawJacket(c,A,p,gearOnly=false){
 const r=p.hero7,V=p.gait3d.view,k=r.k,jacket=hero16Jackets[V];
 const image=A[gearOnly?'rig_hero16_gear':'rig_hero14_trunks'];
 if(!image)return;
 const [x,y,w,h]=jacket.box,origin=r.M.root,pivot=r.bodyPivot||{x:0,y:0};
 c.save();
 if(gearOnly){
  // The raised forearm crosses the backpack webbing. Keep its cuff and hand
  // on the same side of the strap even when the projected arm folds tightly.
  const sides=V==='S'?['near','far']:V==='N'?[]:['near'];
  for(const side of sides){
   const elbow=r.joints[side+'_elbow'],hand=r.joints[side+'_wrist'];
   const a=Math.atan2(hand.y-elbow.y,hand.x-elbow.x),radius=8.5;
   c.beginPath();c.rect(-250,-280,500,340);
   c.moveTo(elbow.x+Math.cos(a+Math.PI/2)*radius,elbow.y+Math.sin(a+Math.PI/2)*radius);
   c.arc(elbow.x,elbow.y,radius,a+Math.PI/2,a+3*Math.PI/2);
   c.arc(hand.x,hand.y,radius,a-Math.PI/2,a+Math.PI/2);
   c.closePath();c.clip('evenodd');
  }
 }
 c.translate(pivot.x+r.bodyShift.x,pivot.y+r.bodyShift.y);
 c.rotate(r.bodyAngle||0);
 c.drawImage(image,...jacket.crop,(x-origin[0])*k-pivot.x,(y-origin[1])*k-pivot.y,w*k,h*k);
 c.restore();
}
