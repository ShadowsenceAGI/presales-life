import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
import './navigation.test.mjs';import './validate-room-routes.mjs';
const c={window:{},console};vm.createContext(c);for(const p of ['assets/manifest.js','source/rooms.js','source/navigation.js','source/layouts.js','source/room-scene.js'])vm.runInContext(fs.readFileSync(p,'utf8'),c);
const ids=new Set();for(const r of c.window.RoomData.rooms){assert(fs.existsSync(r.image));for(const s of r.stations){assert(!ids.has(s.id));ids.add(s.id);assert(s.source&&s.title&&s.pin&&s.spot);}}
for(const a of Object.values(c.window.ASSET_MANIFEST))assert(fs.existsSync(a.src));assert.equal(ids.size,34);
const S=c.window.RoomScene,slopingShelf={floor:[[100,200],[200,300],[200,350],[100,250]],mask:[[100,100],[200,200],[200,350],[100,250]]};
assert.equal(S.occlusionMaskAt(slopingShelf,351).length,0,'actor in front must not be clipped');
const mask=S.occlusionMaskAt(slopingShelf,300);assert(mask.length>=3&&mask.every(p=>p[0]>=150&&p[0]<=200),'only foreground part of a diagonal furniture edge may occlude the actor');
assert.equal(Math.min(...S.occlusionMaskAt(slopingShelf,199).map(p=>p[0])),100,'edge masks do not depend on the actor anchor x');
assert.equal(S.sample([],1),null,'unreachable routes cannot animate through furniture');
assert.deepEqual(JSON.parse(JSON.stringify(S.sample([{x:1,y:2}],0))),{x:1,y:2,walking:false,dir:'NW',segment:1});
console.log('34 entries, local assets, depth-edge clipping, and stationary/unreachable samples passed');

