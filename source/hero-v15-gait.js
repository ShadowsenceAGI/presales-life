// Phase is the distance travelled in strides. Horizontal swing keys are in
// stride lengths, so a shoe enters and leaves stance at road speed.
const hero15WalkSwing = [
 [0.62,-0.31,-1], [0.68,-0.343,0], [0.76,-0.205,2.7],
 [0.87,0.146,3.2], [0.955,0.329,0], [1,0.31,-1]
];
const hero15RunSwing = [
 [0.34,-0.17,-1], [0.445,-0.227,0], [0.55,-0.16,1.4],
 [0.72,0.123,1.84], [0.855,0.247,0], [1,0.17,-1]
];
const hero15WalkClearance = [[0.62,0,0],[0.73,4.2,28],[0.79,5.3,0],[0.89,3.1,-37],[0.96,0.6,-25],[1,0,0]];
const hero15RunClearance = [[0.34,0,0],[0.43,5.6,76],[0.565,10.4,0],[0.68,8.6,-28],[0.84,4.2,-35],[0.95,0.7,-24],[1,0,0]];
function hero15Foot(u,running,stride){
 const stance=running?.34:.62;
 if(u<stance)return {f:stride*(stance/2-u),lift:0};
 return {f:stride*curve(u,running?hero15RunSwing:hero15WalkSwing),
  lift:Math.max(0,curve(u,running?hero15RunClearance:hero15WalkClearance))};
}
// Depth of compression after each impact, in model pixels. The run's high
// point occurs in flight; a walk straightens over the single support foot.
const hero15WalkDrop = [[0,2.7,8],[.22,4.2,0],[.50,2.2,-8],[.72,.8,0],[1,2.7,8]];
const hero15RunDrop = [[0,3.0,17],[.25,6.1,0],[.51,2.8,-20],[.78,-1.2,0],[1,3.0,17]];
function hero15Compression(phase,running){
 return curve(mod(phase*2),running?hero15RunDrop:hero15WalkDrop);
}
