// Six front-facing heads only. Raise the complete original head slightly;
// the existing short skin bridge ends under the unchanged foreground collar.
// Torso scale, shoulders, bones, motion and every other direction stay intact.
const FIT={
 luo:{overlap:2.2,halfWidth:3.3},
 linche:{overlap:2.8,halfWidth:0},
 atuo:{overlap:2.3,halfWidth:3.25},
 suke:{overlap:2.3,halfWidth:2.9},
 xuan:{overlap:2.3,halfWidth:3.25},
 tang:{overlap:2.1,halfWidth:3.25}
};
export function applyCastBNeckV7(result){
 for(const[id,fit]of Object.entries(FIT)){
  const head=result.characters[id].assets.head.S;
  head.neckOverlap=fit.overlap;head.neckHalfWidth=fit.halfWidth;
  head.registration={...(head.registration||{}),neckRevision:'front-natural-neck-v7',sourcePixelsUnchanged:true};
 }
 return result;
}
