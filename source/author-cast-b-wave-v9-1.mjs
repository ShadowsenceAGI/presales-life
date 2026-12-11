// A local palm registration for Mom's relaxed left hand during the back wave.
// The wrist is measured on the N/L relaxed painting, not inferred from the
// hand bone (which is registered inside the palm).
export function applyCastBWaveV91(result){
 const d=result.characters.mom.assets.directional.N;
 d.wavePose={...d.wavePose,restHandFit:{wrist:[43,208],width:1.4,length:1.25,blend:18}};
 return result;
}
