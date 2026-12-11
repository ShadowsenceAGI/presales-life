// Side heads were registered at an overly rearward point. Move only the
// artwork toward the facing direction; the existing collar, body and gait
// keep their accepted geometry. E is mirrored to W by the shared renderer.
export function applyCastBHeadV3(result){
 const forward={mom:6.5,luo:6,linche:5.5,granny:6,atuo:6.5,suke:6,xuan:6,tang:6};
 for(const [id,pixels] of Object.entries(forward)){
  const c=result.characters[id],head=c.assets.head.E;
  // Convert the 185px design-space correction back to atlas-local pixels.
  // Authoring starts from the original atlas each time, so this is idempotent.
  const H=head.displayHeight||c.profile.head;
  head.pivot[0]-=pixels*head.crop[3]/H;
  head.registration={revision:'head-v3',forwardDesignPx:pixels};
 }
 result.version='cast-b-20261029-head-v3';
}
