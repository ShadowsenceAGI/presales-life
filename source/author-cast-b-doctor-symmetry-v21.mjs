// Resolve complete direction pairs before posing. A single canonical actor
// owns art, attachment depth, feet, head and debug coordinates on both sides.
export function applyCastBDoctorSymmetryV21(result){
 const ch=result.characters.xuan;
 ch.symmetry={SW:'SE',W:'E',NW:'NE'};
 // The previously accepted front greeting was authored SW, with SE as its
 // whole reflection. Keep that pair; explicit SW self prevents a cycle.
 ch.actionSymmetry={wave:{SE:'SW',SW:'SW'}};
 const widths={S:48,SE:43,E:36,NE:45,N:48};
 for(const[view,width]of Object.entries(widths)){
  const a=ch.assets.body[view],oldWidth=a.renderWidth,offset=a.renderOffset.slice();
  // Keep the accepted right-facing collar point and hem. Sleeve roots follow
  // their actual UV anchors in the same new garment box, including in gait.
  a.renderOffset=[offset[0]+(a.artNeck[0]-.5)*(oldWidth-width),offset[1]];
  a.renderWidth=width;
  a.sampling='mipmap';
  a.registration={...a.registration,revision:'doctor-symmetry-v21',previousWidth:oldWidth,neckAnchorPreserved:true,hemAnchorPreserved:true};
 }
 // Rear sleeve roots belong at the shoulder outline. Keeping their former
 // UV after tailoring would pull both arms inside the coat silhouette.
 const rear=ch.assets.directional.N;
 for(const side of ['R','L'])rear.arms.relaxed[side].sampling='mipmap';
 rear.sockets={R:[.89,.23],L:[.11,.23]};
 rear.armLayerPolicy={fullForegroundSides:['R','L'],excludeRunning:true,runSleeveCaps:{
  R:[[0,0],[91,0],[91,133],[73,140],[57,143],[38,144],[20,145],[0,137]],
  L:[[0,0],[93,0],[93,137],[75,139],[55,143],[37,144],[18,139],[0,133]]
 }};
 return result;
}
