// Side-on running: the far shoulder projects inside the torso, near its
// neck/shoulder centerline, rather than on the forward edge of the coat.
// W uses the complete reflection of E, including this hidden attachment.
export function applyCastBDoctorDepthV22(result){
 const ch=result.characters.xuan;
 ch.assets.directional.E.runPose={
  sockets:{L:[ch.assets.body.E.artNeck[0],.24]},
  backSides:['L'],
  registration:{revision:'doctor-depth-v22',scope:'E/W run only',reason:'far shoulder inside torso; entire arm below body and legs'}
 };
 return result;
}
