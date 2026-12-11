// Local corrections to the accepted V8 wave art. Source pixels, the wrist
// attachment and the walking/running registrations remain unchanged.
export function applyCastBWaveV9(result){
 for(const ch of Object.values(result.characters)){
  for(const [dir,d] of Object.entries(ch.assets.directional)){
   const a=d.arms?.wave?.R;if(!a)continue;
   // An open palm must retain the same scale as its painted forearm. V8's
   // head-based cap shrank both palm and wrist to roughly half their artwork.
   a.handScale=1;
   a.registration={...a.registration,revision:'wave-v9-original-palm',palmScale:'same as source forearm'};
   // The relaxed left sleeve cap remains behind the back; its distal sleeve
   // and hand lie outside that surface and must not disappear under the bib.
   if(dir==='N')d.wavePose={restArmForeground:true};
  }
 }
 // Only Mom's raised right sleeve in E needs registration correction. The
 // approved W pose, left arm, neck, trunk and all non-wave poses stay fixed.
 result.characters.mom.assets.directional.E.arms.wave.R.rootOffset=[2.5,1];
 return result;
}
