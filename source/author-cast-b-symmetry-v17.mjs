// The user selected whole-character reflection in V17. These direction pairs
// share the entire pose and its draw order, not separately mirrored limbs.
export function applyCastBSymmetryV17(result){
 const ch=result.characters.tang;
 ch.symmetry={SE:'SW',E:'W',NW:'NE'};
 ch.assets.directional.NE.arms.bent.L.capInset=3;
 // The side waving painting's neck and belt have the same source x. Align
 // that vertical axis with the standing pelvis instead of the old side socket.
 ch.assets.directional.W.wavePose={...ch.assets.directional.W.wavePose,centerStandingAxis:true};
 return result;
}
