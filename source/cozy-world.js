(function (root) {
  'use strict';

  var W = 1536, H = 1024, TAU = Math.PI * 2;
  var AMBIENCE_KEY = 'xingxun-cozy-ambience';
  var ambience = 'day'; // 'day' | 'sunset' | 'night'
  try {
    var saved = root.localStorage && root.localStorage.getItem(AMBIENCE_KEY);
    if (saved === 'day' || saved === 'sunset' || saved === 'night') ambience = saved;
  } catch (_) {}

  var ambienceListeners = [];
  function setAmbience(next) {
    if (next !== 'day' && next !== 'sunset' && next !== 'night') return ambience;
    ambience = next;
    lightCacheKey = '';
    try {
      if (root.localStorage) root.localStorage.setItem(AMBIENCE_KEY, ambience);
    } catch (_) {}
    ambienceListeners.slice().forEach(function (fn) { try { fn(ambience); } catch (_) {} });
    return ambience;
  }
  function cycleAmbience() {
    var order = ['day', 'sunset', 'night'];
    return setAmbience(order[(order.indexOf(ambience) + 1) % order.length]);
  }
  function onAmbience(fn) {
    if (typeof fn === 'function') ambienceListeners.push(fn);
  }

  // Particle pools
  var motes = [];
  var ripples = [];
  var popups = [];
  let labels = null;
  let lastScene;
  var actorLast = Object.create(null);
  var lastTime = 0;

  // Lightweight deterministic cyber data-motes (no GC allocation per frame)
  var cyberMotes = Array.from({ length: 16 }, function (_, i) {
    return {
      seed: i * 1.73,
      x: (i * 193) % W,
      y: (i * 127) % H,
      size: 2.2 + (i % 3) * 0.9,
      speedX: 14 + (i % 5) * 4,
      speedY: 11 + (i % 4) * 3.5,
      tint: ['#00e5ff', '#38bdf8', '#8b5cf6', '#10b981'][i % 4]
    };
  });

  // Offscreen cached static lighting / glaze / lantern halo / vignette canvas
  var lightCache = null;
  var lightCtx = null;
  var lightCacheKey = '';

  // Town Overview Hero & Strolling Partners
  var TOWN_HERO_H = 160;
  var townMover = null;
  var townHero = { x: 560, y: 555, dir: 'SE', walking: false, gait: 'walk', phase: 0 };
  var townTarget = null;
  var townEnterCallback = null;
  var townLastT = 0;

  var TOWN_DOORS = {
    intel: [1085, 348],
    tender: [1315, 590],
    solution: [261, 517],
    demo: [638, 266],
    handoff: [271, 816],
    library: [1265, 902]
  };

  const TOWN_OCCLUDERS = [];
  function townProp(id, floor, mask) {
    TOWN_OCCLUDERS.push({id, floor, mask, left:Math.min(...mask.map(point=>point[0])), right:Math.max(...mask.map(point=>point[0])), top:Math.min(...mask.map(point=>point[1])), front:Math.max(...floor.map(point=>point[1]))});
  }
  function island(id, left, back, right, front, crown) {
    const floor=[left,back,right,front]; townProp(id,floor,[left,...crown,right,front]);
  }
  function lamp(id,x,y,h,width=12) {
    island(id,[x-width,y-5],[x,y-11],[x+width,y-6],[x,y+2],[[x-width,y-15],[x-5,y-18],[x-5,y-h+22],[x-10,y-h+18],[x-10,y-h+3],[x,y-h],[x+9,y-h+4],[x+9,y-h+21],[x+5,y-h+23],[x+5,y-18],[x+width,y-15]]);
  }
  townProp('demo',[[0,-80],[790,-80],[790,190],[494,253],[0,73]],[[0,0],[800,0],[804,102],[790,144],[790,190],[494,253],[0,73]]);
  townProp('intel',[[933,153],[1113,94],[1257,170],[1257,238],[1063,309],[933,252]],[[933,252],[933,132],[951,105],[1018,88],[1046,80],[1037,11],[1052,0],[1130,15],[1156,68],[1182,81],[1230,96],[1259,144],[1257,238],[1063,309]]);
  townProp('back-block',[[1150,-60],[1560,-60],[1560,90],[1459,180],[1211,85]],[[1150,0],[1560,0],[1560,90],[1459,180],[1211,85]]);
  townProp('solution', [[-45,215],[157,169],[337,314],[337,445],[0,571],[-45,545]],[[0,303],[12,250],[77,202],[161,175],[234,194],[284,227],[312,272],[323,305],[347,318],[348,361],[336,391],[337,445],[0,571]]);
  townProp('tender',[[1158,421],[1426,268],[1570,298],[1570,653],[1458,621],[1158,511]],[[1158,511],[1158,395],[1212,339],[1303,306],[1352,254],[1375,248],[1456,271],[1493,254],[1536,267],[1560,285],[1570,653],[1458,621]]);
  townProp('handoff',[[-45,636],[177,561],[381,626],[381,741],[23,874],[-45,849]],[[0,633],[61,612],[179,568],[226,583],[261,558],[356,577],[382,600],[381,741],[23,874],[0,859]]);
  townProp('library',[[1196,739],[1425,640],[1560,683],[1560,948],[1470,950],[1196,846]],[[1196,846],[1193,712],[1222,671],[1264,650],[1284,630],[1342,622],[1382,639],[1418,631],[1454,633],[1470,651],[1475,676],[1536,690],[1560,707],[1560,948],[1470,950]]);
  townProp('shuttle',[[726,440],[750,422],[815,398],[840,399],[844,409],[838,419],[770,450],[740,454],[727,450]],[[725,434],[727,419],[744,398],[768,391],[803,382],[826,383],[840,389],[844,398],[841,413],[830,421],[768,444],[742,445],[729,441]]);
  island('demo-flowers',[480,259],[537,238],[571,251],[515,276],[[481,243],[500,225],[518,231],[543,222],[566,236]]);
  island('demo-apron',[525,292],[600,257],[626,274],[550,308],[[527,278],[542,267],[555,268],[586,253],[614,260],[626,266]]);
  island('demo-east',[760,197],[797,177],[829,187],[787,213],[[761,179],[783,162],[807,151],[826,166]]);
  lamp('demo-kiosk',456,283,77,10);
  island('intel-west',[849,321],[904,300],[995,344],[936,372],[[848,299],[875,289],[869,266],[847,255],[841,233],[850,217],[859,202],[878,198],[896,183],[920,188],[933,203],[948,208],[941,228],[948,247],[927,265],[909,281],[910,293],[940,307],[962,313],[985,329]]);
  island('intel-east',[1193,252],[1258,222],[1286,239],[1222,269],[[1196,237],[1210,222],[1234,220],[1258,199],[1278,212],[1286,225]]);
  lamp('intel-lamp',962,385,133,14);
  island('solution-garden',[326,425],[374,401],[456,439],[406,461],[[327,402],[345,387],[356,378],[354,345],[333,335],[311,309],[314,273],[329,246],[350,230],[372,243],[390,260],[406,290],[399,321],[375,344],[370,376],[394,385],[414,409],[436,411],[454,425]]);
  island('solution-kiosk',[326,475],[372,453],[394,464],[349,484],[[327,410],[379,391],[395,398],[394,458]]);
  island('solution-tree',[0,569],[45,554],[75,574],[19,594],[[0,428],[20,432],[44,454],[58,479],[57,508],[39,525],[31,549],[52,550],[73,558]]);
  lamp('solution-lamp',216,588,100,13);
  island('tender-tree',[1071,511],[1111,488],[1162,516],[1120,536],[[1072,491],[1095,473],[1090,457],[1100,434],[1120,419],[1138,438],[1151,454],[1146,479],[1134,488],[1161,498]]);
  island('tender-kiosk',[1440,625],[1462,613],[1481,624],[1462,638],[[1441,563],[1457,551],[1482,560],[1481,618]]);
  island('handoff-van',[322,752],[385,719],[425,735],[357,779],[[321,718],[350,700],[383,689],[416,698],[425,713]]);
  island('handoff-tree',[382,732],[425,712],[461,725],[419,749],[[382,710],[395,688],[383,669],[379,639],[392,625],[397,606],[421,599],[442,616],[450,651],[441,674],[418,690],[417,710],[445,710],[460,716]]);
  lamp('handoff-sign',478,752,156,16);
  island('park-west',[538,797],[614,762],[686,790],[610,837],[[538,777],[561,754],[584,747],[606,747],[616,720],[591,708],[581,682],[587,649],[607,619],[637,604],[660,619],[677,646],[683,674],[666,703],[648,715],[647,745],[665,756],[684,775]]);
  island('park-northwest',[538,697],[665,644],[700,664],[575,726],[[539,685],[559,665],[586,670],[606,651],[632,646],[662,629],[689,642],[698,650]]);
  island('park-benches',[675,744],[922,635],[978,652],[737,772],[[676,716],[711,703],[748,690],[755,657],[739,636],[741,614],[762,591],[777,575],[800,577],[815,591],[822,607],[845,620],[833,641],[803,658],[802,681],[859,663],[867,650],[920,631],[953,624],[976,632]]);
  island('park-north',[838,600],[956,550],[1025,591],[886,646],[[838,584],[856,565],[879,567],[902,545],[923,537],[945,548],[956,540],[981,551],[1005,560],[1024,576]]);
  island('park-east',[966,652],[1058,600],[1145,637],[1068,686],[[966,631],[971,618],[952,601],[949,573],[964,551],[975,535],[1005,529],[1030,544],[1046,567],[1045,599],[1030,615],[1051,608],[1081,592],[1116,601],[1143,618]]);
  island('fountain',[726,849],[887,759],[1007,827],[850,925],[[727,814],[753,799],[796,788],[807,761],[826,747],[849,698],[859,690],[877,734],[887,743],[904,731],[920,724],[936,746],[956,762],[980,769],[1005,790]]);
  island('park-east-tree',[1062,828],[1120,800],[1181,820],[1114,854],[[1062,810],[1086,794],[1074,774],[1062,752],[1068,728],[1094,709],[1104,692],[1132,690],[1154,709],[1171,733],[1175,756],[1161,781],[1135,795],[1156,801],[1181,807]]);
  island('library-tree',[1168,706],[1213,684],[1252,704],[1203,727],[[1167,685],[1170,652],[1190,623],[1216,613],[1237,625],[1254,654],[1237,677],[1222,686]]);
  island('library-sign',[1178,886],[1194,870],[1235,886],[1210,904],[[1179,875],[1193,830],[1227,841],[1236,885]]);
  island('library-flowers',[1347,969],[1446,918],[1540,947],[1482,1003],[[1348,945],[1360,923],[1390,916],[1420,927],[1447,907],[1471,894],[1502,911],[1528,909],[1540,926]]);
  lamp('park-west-lamp',696,844,155,12); lamp('park-north-lamp',868,679,113,11); lamp('park-sign',993,950,148,17);
  island('park-south',[869,965],[1044,884],[1115,907],[904,989],[[869,945],[887,925],[910,925],[939,936],[980,918],[1014,890],[1048,868],[1074,857],[1096,873],[1112,888]]);
  townProp('foreground',[[92,1070],[426,886],[603,1024],[609,1080]],[[92,1024],[210,975],[275,946],[279,914],[321,887],[368,886],[402,909],[425,880],[439,874],[455,878],[604,1018],[609,1080]]);

  const townBoundary=[[32,371],[509,166],[824,126],[1322,126],[1502,236],[1502,991],[42,991]];
  const TOWN_NAV={radius:0,boundary:townBoundary,obstacles:TOWN_OCCLUDERS.map(prop=>root.Navigation?.inflatePolygon(prop.floor,12)||prop.floor)};
  const townEdges=[townBoundary,...TOWN_NAV.obstacles].flatMap(poly=>poly.map((point,index)=>[point,poly[(index+1)%poly.length]]));
  function closestOnEdge(x,y,[start,end]) {
    const dx=end[0]-start[0],dy=end[1]-start[1],along=Math.min(1,Math.max(0,((x-start[0])*dx+(y-start[1])*dy)/(dx*dx+dy*dy)));
    return {x:start[0]+dx*along,y:start[1]+dy*along};
  }
  let townCorners;
  function townSnap(x,y) {
    const nav=root.Navigation, point={x,y}; if(nav.isWalkable(point,TOWN_NAV)) return point;
    if(!townCorners){
      townCorners=townEdges.map(([start])=>({x:start[0],y:start[1]}));
      townEdges.forEach(([[ax,ay],[bx,by]],index)=>{ for(const [[cx,cy],[dx,dy]] of townEdges.slice(index+1)) {
        const det=(bx-ax)*(dy-cy)-(by-ay)*(dx-cx); if(Math.abs(det)<1e-8) continue;
        const s=((cx-ax)*(dy-cy)-(cy-ay)*(dx-cx))/det, t=((cx-ax)*(by-ay)-(cy-ay)*(bx-ax))/det;
        if(s>0&&s<1&&t>0&&t<1)townCorners.push({x:ax+s*(bx-ax),y:ay+s*(by-ay)});
      }}); townCorners=townCorners.filter(point=>nav.isWalkable(point,TOWN_NAV));
    }
    return townEdges.map(edge=>closestOnEdge(x,y,edge)).concat(townCorners).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y)).find(point=>nav.isWalkable(point,TOWN_NAV));
  }

  function clipTownActor(c,actor) {
    if(!root.RoomScene?.occlusionMaskAt) return;
    for(const prop of TOWN_OCCLUDERS){
      if(actor.y>=prop.front || actor.y<prop.top || actor.x+80<prop.left || actor.x-80>prop.right)continue;
      const mask=root.RoomScene.occlusionMaskAt(prop,actor.y); if(mask.length<3)continue;
      c.beginPath();c.rect(0,0,W,H);mask.forEach((point,index)=>index?c.lineTo(...point):c.moveTo(...point));c.closePath();c.clip('evenodd');
    }
  }

  var TOWN_LANTERNS = [
    [455, 232, 95], [965, 305, 95], [488, 600, 105], [696, 682, 105],
    [872, 560, 95], [984, 792, 110], [866, 765, 130], [1100, 260, 140],
    [1360, 480, 140], [270, 400, 135], [585, 195, 145], [200, 725, 135], [1340, 845, 145]
  ];
  var STREET_LANTERNS = [
    [295, 315, 150], [514, 175, 115], [565, 200, 115], [820, 290, 165],
    [1108, 185, 115], [1295, 295, 160], [1449, 190, 115], [709, 755, 145], [195, 645, 125]
  ];
  var ROOM_LAMPS = {
    intel: [[485, 260, 180], [675, 110, 140], [865, 110, 140], [1030, 455, 150]],
    tender: [[390, 250, 150], [760, 190, 155], [1180, 420, 160]],
    solution: [[400, 220, 155], [760, 470, 185], [1310, 320, 150]],
    demo: [[590, 180, 220], [1140, 340, 155]],
    handoff: [[580, 210, 150], [920, 210, 150], [810, 520, 170]],
    library: [[380, 200, 170], [810, 145, 150], [1185, 445, 180], [1230, 220, 175]],
    home: [[375, 300, 210], [730, 190, 170], [1240, 340, 165], [115, 515, 140], [1465, 465, 135]]
  };

  var townMoveVec = { x: 0, y: 0 };

  function ensureTownMover() {
    if (!townMover && root.Locomotion) {
      townMover = root.Locomotion.create({ height: TOWN_HERO_H, x: townHero.x, y: townHero.y, dir: 'SE', pace: 2.35 });
      townHero = townMover.state;
    }
    return townMover;
  }

  function moveTownHero(x, y, opts) {
    var m = ensureTownMover();
    if (!m || !root.Navigation || !Number.isFinite(x) || !Number.isFinite(y)) return false;
    opts = opts || {};
    const target=townSnap(x,y); if(!target)return false;
    const route=opts.route || root.Navigation.route(townHero,target,TOWN_NAV); if(!route.points.length)return false;
    root.CozyActing?.closeConversation?.();
    if(opts.title)root.CozyCamera?.recenter?.();
    townTarget = { ...target, points:route.points, born: lastTime, quiet: !!opts.quiet, title:opts.title||'' };
    townEnterCallback = typeof opts.onArrive === 'function' ? opts.onArrive : null;
    townHero = m.move(route.points, opts.gait || 'auto');
    if (!opts.quiet) spawnRipple(target.x, target.y, '#00e5ff');
    if (!townHero.walking) { const callback=townEnterCallback; townEnterCallback=null; townTarget=null; callback?.(); }
    return true;
  }

  function stepTownHero(vx, vy, gait) {
    var m = ensureTownMover();
    if (!m || !root.Navigation || !Number.isFinite(vx+vy) || !Math.hypot(vx,vy)) return false;
    var dot = townMoveVec.x * vx + townMoveVec.y * vy;
    if (townHero.walking && townTarget && townTarget.quiet && townHero.gait===gait && dot > 0.94 && (townHero.eta || 0) > 0.36) {
      return true;
    }
    townMoveVec = { x: vx, y: vy };
    const length=Math.hypot(vx,vy*.72), dx=vx/length, dy=vy*.72/length;
    function seek(ux,uy) {
      const point=dist=>({x:townHero.x+ux*dist,y:townHero.y+uy*dist});
      let low=0,high=200;
      if(root.Navigation.segmentVisible(townHero,point(high),TOWN_NAV))low=high;
      else for(let round=0;round<9;round++){const mid=(low+high)/2;if(root.Navigation.segmentVisible(townHero,point(mid),TOWN_NAV))low=mid;else high=mid;}
      return low>2?point(low):null;
    }
    let target=seek(dx,dy);
    if(!target){
      const tangents=[];
      for(const edge of townEdges){ const closest=closestOnEdge(townHero.x,townHero.y,edge);
        if(Math.hypot(closest.x-townHero.x,closest.y-townHero.y)>4)continue;
        let tx=edge[1][0]-edge[0][0],ty=edge[1][1]-edge[0][1]; const size=Math.hypot(tx,ty); tx/=size;ty/=size;
        const dot=tx*dx+ty*dy; if(Math.abs(dot)>.18)tangents.push([Math.abs(dot),Math.sign(dot)*tx,Math.sign(dot)*ty]);
      }
      for(const [,tx,ty] of tangents.sort((a,b)=>b[0]-a[0])){target=seek(tx,ty);if(target)break;}
    }
    if(target)return moveTownHero(target.x,target.y,{quiet:true,gait:gait||'run'});
    townTarget=null;townEnterCallback=null;townHero=m.halt();return false;
  }

  function stopTownHero() {
    townMoveVec = { x: 0, y: 0 };
    if (townMover && townTarget && townTarget.quiet) {
      townTarget = null;
      townHero = townMover.halt();
    }
  }

  function spawnRipple(x, y, color) {
    ripples.push({ x: x, y: y, age: 0, color: color || '#00e5ff' });
    if (ripples.length > 8) ripples.shift();
  }

  var EMOTES = [
    '◈ NOVA-AI 协同引擎在线！',
    '💡 架构灵感节点已捕获',
    '⚡ 全流程算力满格，出发！',
    '✦ 星讯未来街全息流光真惬意',
    '🎯 有据可依，精准签单！'
  ];
  var emoteIndex = 0;

  function spawnPopup(text, x, y, color) {
    popups.push({
      text: text,
      x: Number.isFinite(x) ? x : W * 0.5,
      y: Number.isFinite(y) ? y : H * 0.5,
      age: 0,
      color: color || '#00e5ff'
    });
    if (popups.length > 8) popups.shift();
  }

  function triggerHeroEmote(x, y) {
    if (root.CozyActing) {
      root.CozyActing.quickGreet();
      return;
    }
    var msg = EMOTES[emoteIndex % EMOTES.length];
    emoteIndex += 1;
    spawnPopup(msg, x, (y || 600) - 188, '#00e5ff');
    spawnRipple(x, y, '#00e5ff');
    root.CozyAudio?.sparkle();
  }

  function drawStationPads(c, t, points) {
    if (!Array.isArray(points)) return;
    c.save();
    for (var i = 0; i < points.length; i++) {
      var pt = points[i];
      var spot = pt.spot;
      if (!spot) continue;
      var pulse = 1 + Math.sin(t * 2.6 + i * 1.1) * 0.06;
      c.fillStyle = 'rgba(0, 229, 255, 0.12)';
      c.beginPath();
      c.ellipse(spot[0], spot[1], 32 * pulse, 11 * pulse, 0, 0, TAU);
      c.fill();
      c.strokeStyle = 'rgba(56, 189, 248, 0.48)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.ellipse(spot[0], spot[1], 24 * pulse, 8 * pulse, 0, 0, TAU);
      c.stroke();
    }
    c.restore();
  }

  function trackDust(key, x, y, walking, isRun, dt, scale) {
    var prev = actorLast[key];
    actorLast[key] = { x: x, y: y, cool: prev ? Math.max(0, prev.cool - dt) : 0 };
    if (!walking || !prev || dt <= 0) return;
    var moved = Math.hypot(x - prev.x, y - prev.y);
    if (moved < 0.35) return;
    if (key.indexOf('hero') === 0 && root.CozyAudio) {
      root.CozyAudio.step(isRun);
    }
    if (actorLast[key].cool > 0) return;
    actorLast[key].cool = isRun ? 0.11 : 0.21;
    var s = scale || 1;
    for (var i = 0; i < (isRun ? 2 : 1); i++) {
      motes.push({
        x: x + (Math.random() - 0.5) * 14 * s,
        y: y + (Math.random() - 0.3) * 6 * s,
        vx: -(x - prev.x) * 1.2 + (Math.random() - 0.5) * 12,
        vy: -10 - Math.random() * 14,
        r: (isRun ? 3.8 : 2.8) * s * (0.85 + Math.random() * 0.35),
        age: 0,
        life: isRun ? 0.48 : 0.38,
        color: i % 2 === 0 ? '#00e5ff' : '#8b5cf6'
      });
    }
    if (motes.length > 42) motes.splice(0, motes.length - 42);
  }

  function stepParticles(t) {
    var dt = lastTime ? Math.max(0, Math.min(0.1, t - lastTime)) : 0.016;
    lastTime = t;
    if (dt <= 0) return dt;
    for (var i = motes.length - 1; i >= 0; i--) {
      var d = motes[i];
      d.age += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.age >= d.life) motes.splice(i, 1);
    }
    for (var j = ripples.length - 1; j >= 0; j--) {
      ripples[j].age += dt;
      if (ripples[j].age >= 1.0) ripples.splice(j, 1);
    }
    for (var k = popups.length - 1; k >= 0; k--) {
      popups[k].age += dt;
      if (popups[k].age >= 2.1) popups.splice(k, 1);
    }
    return dt;
  }

  function drawGroundFX(c, t, hero, sceneKey, scale) {
    // The actors between the floor and the final overlay are depth sorted.
    // Collect their actual head poses before placing any text over the scene.
    if (lastScene && lastScene !== sceneKey) popups.length = 0;
    lastScene = sceneKey;
    labels = c.canvas?.ownerDocument && root.CozyCamera ? { reserved: [], bubbles: [] } : null;
    var dt = stepParticles(t);
    var s = scale || 1;
    if (hero) {
      trackDust('hero_' + sceneKey, hero.x, hero.y, !!hero.walking, hero.gait === 'run', dt, s);
    }

    // Sleek cyber ripples where the player clicked
    for (var i = 0; i < ripples.length; i++) {
      var rp = ripples[i];
      var p = rp.age / 1.0;
      var alpha = Math.max(0, 1 - p);
      c.save();
      c.globalAlpha = alpha * 0.9;
      c.strokeStyle = 'rgba(0, 229, 255, 0.35)';
      c.lineWidth = 4;
      c.beginPath();
      c.ellipse(rp.x, rp.y, (10 + p * 34) * s, (4 + p * 12) * s, 0, 0, TAU);
      c.stroke();
      c.strokeStyle = rp.color || '#00e5ff';
      c.lineWidth = 2;
      c.stroke();
      if (p < 0.72) {
        var bounce = Math.sin((p / 0.72) * Math.PI) * 12 * s;
        var py = rp.y - 7 * s - bounce;
        c.fillStyle = '#00e5ff';
        c.strokeStyle = '#0f172a';
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(rp.x, py - 6 * s);
        c.lineTo(rp.x + 5 * s, py);
        c.lineTo(rp.x, py + 6 * s);
        c.lineTo(rp.x - 5 * s, py);
        c.closePath();
        c.fill();
        c.stroke();
      }
      c.restore();
    }

    // Futuristic Hero Ground Telemetry Reticle
    if (hero) {
      var pulse = 1 + Math.sin(t * 3.4) * 0.06;
      c.save();
      c.fillStyle = 'rgba(0, 229, 255, 0.14)';
      c.beginPath();
      c.ellipse(hero.x, hero.y + 2, 31 * s * pulse, 10.5 * s * pulse, 0, 0, TAU);
      c.fill();
      c.strokeStyle = 'rgba(0, 229, 255, 0.85)';
      c.lineWidth = 2.0;
      c.setLineDash([10, 6]);
      c.lineDashOffset = -t * 16;
      c.beginPath();
      c.ellipse(hero.x, hero.y + 2, 28 * s * pulse, 9.5 * s * pulse, 0, 0, TAU);
      c.stroke();
      c.restore();
    }

    // Cyber Kinetic Footstep Sparks
    if (motes.length) {
      c.save();
      for (var j = 0; j < motes.length; j++) {
        var d = motes[j];
        var q = d.age / d.life;
        var r = d.r * (1 - q * 0.35);
        c.globalAlpha = Math.max(0, (1 - q) * 0.72);
        c.fillStyle = d.color;
        c.beginPath();
        c.arc(d.x, d.y, r, 0, TAU);
        c.fill();
      }
      c.restore();
    }
  }

  function drawBreadcrumbs(c, t, hero, points) {
    if (!hero || !hero.walking || !points || points.length < 2) return;
    var rest = [{ x: hero.x, y: hero.y }].concat(points.slice(hero.segment || 1));
    if (rest.length < 2) return;
    c.save();
    c.strokeStyle = 'rgba(0, 229, 255, 0.28)';
    c.lineWidth = 6.5;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.setLineDash([4, 16]);
    c.lineDashOffset = -t * 32;
    c.beginPath();
    c.moveTo(rest[0].x, rest[0].y);
    for (var i = 1; i < rest.length; i++) c.lineTo(rest[i].x, rest[i].y);
    c.stroke();

    c.strokeStyle = '#7dd3fc';
    c.lineWidth = 2.6;
    c.stroke();

    // Destination holographic waypoint diamond
    var end = rest[rest.length - 1];
    var bob = Math.sin(t * 4.5) * 3.5;
    c.setLineDash([]);
    c.fillStyle = 'rgba(0, 229, 255, 0.22)';
    c.strokeStyle = '#00e5ff';
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(end.x, end.y, 20, 7, 0, 0, TAU);
    c.fill();
    c.stroke();

    c.fillStyle = '#00e5ff';
    c.strokeStyle = '#0f172a';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(end.x, end.y - 23 + bob);
    c.lineTo(end.x + 6.5, end.y - 16 + bob);
    c.lineTo(end.x, end.y - 9 + bob);
    c.lineTo(end.x - 6.5, end.y - 16 + bob);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }

  const bubbleFont = '700 14px "PingFang SC", "Microsoft YaHei", sans-serif';
  const bubblePlates = new Map();

  function reserveHead(head) {
    if (labels) labels.reserved.push({ x: head.x, y: head.y, w: head.h * 0.62, h: head.h * 0.53 });
  }

  function overlaps(a, b) {
    return Math.abs(a.x - b.x) < a.w + b.w && Math.abs(a.y - b.y) < a.h + b.h;
  }

  function labelInset(vw, vh) {
    return vh <= 555 ? 58 : vw <= 670 ? 62 : vw <= 960 ? 84 : 100;
  }

  function drawSpeechBubble(c, x, y, text, accent, bobPhase, reply = false) {
    const by = y + Math.sin(bobPhase || 0) * 3;
    if (labels) {
      const bubble = { x, by, text, accent, reply };
      if (reply) labels.bubbles.unshift(bubble);
      else labels.bubbles.push(bubble);
      return;
    }
    // Offline renderers draw directly into their own canvas.
    paintBubble(c, x, by, text, accent);
  }

  function placeSpeech(c, { x, by, text, accent, reply }, reserved) {
    const p = root.CozyCamera.worldToScreen(x, by);
    const zoom = root.CozyCamera.state.totalScale;
    const inset = labelInset(root.innerWidth, root.innerHeight);
    if (p.x < inset - 8 || p.x > root.innerWidth - inset + 8 || p.y < 80 + 32 * zoom || p.y > root.innerHeight - 98) return;
    // Pin the tip to the speaker even if a narrow viewport requires
    // the rest of a direct answer to move away from a toolbar.
    if (reply && root.innerWidth > 2 * inset) {
      c.save();
      c.font = bubbleFont;
      const width = Math.max(48, c.measureText(text).width + 26) + 4;
      const size = Math.min((root.innerWidth - 2 * inset) / width, 1.25, Math.max(0.94, zoom));
      const edge = width * size / 2 + inset;
      const center = Math.max(edge, Math.min(root.innerWidth - edge, p.x));
      const factor = size / zoom;
      const cx = x + (center - p.x) / zoom;
      const box = { x: cx, y: by - 14 * factor, w: (width / 2 + 3) * factor, h: 20 * factor };
      if (!reserved.some(other => overlaps(box, other))) {
        reserved.push(box);
        c.translate(cx, by);
        c.scale(factor, factor);
        const tip = width / 2 - 19;
        paintBubble(c, 0, 0, text, accent, Math.max(-tip, Math.min(tip, (p.x - center) / size)));
      }
      c.restore();
      return;
    }
    const density = Math.max(2, Math.ceil(root.CozyCamera?.rasterScale || 1));
    const key = density + '\n' + (accent || '') + '\n' + text;
    let plate = bubblePlates.get(key);
    if (!plate) {
      plate = c.canvas.ownerDocument.createElement('canvas');
      const ctx = plate.getContext('2d');
      ctx.font = bubbleFont;
      const width = Math.ceil(Math.max(48, ctx.measureText(text).width + 26)) + 4;
      plate.width = width * density;
      plate.height = 40 * density; // 30px capsule, pointer and antialias margin
      ctx.scale(density, density);
      paintBubble(ctx, width / 2, 32, text, accent);
      if (bubblePlates.size >= 96) bubblePlates.delete(bubblePlates.keys().next().value);
      bubblePlates.set(key, plate);
    }
    const width = plate.width / density;
    const edge = width * zoom / 2 + inset;
    if (p.x < edge || p.x > root.innerWidth - edge) return;
    const box = { x, y: by - 14, w: width / 2 + 3, h: 20 };
    if (reserved.some(other => overlaps(box, other))) return;
    reserved.push(box);
    c.drawImage(plate, x - width / 2, by - 32, width, plate.height / density);
  }

  function paintBubble(c, bx, by, text, accent, tip = bx) {
    c.save();
    c.font = bubbleFont;
    var tw = c.measureText(text).width;
    var w = Math.max(48, tw + 26);
    var h = 30;
    var rx = bx - w / 2, ry = by - h;
    var strokeColor = accent || 'rgba(0, 229, 255, 0.72)';

    // Soft dark glow drop shadow
    c.fillStyle = 'rgba(2, 6, 23, 0.48)';
    c.beginPath();
    c.roundRect(rx, ry + 3, w, h, 15);
    c.fill();

    // Dark glass capsule
    c.fillStyle = 'rgba(10, 18, 34, 0.88)';
    c.strokeStyle = strokeColor;
    c.lineWidth = 1.6;
    c.beginPath();
    c.roundRect(rx, ry, w, h, 15);
    c.fill();
    c.stroke();

    // Clean cyber pointer tail
    c.fillStyle = 'rgba(10, 18, 34, 0.90)';
    c.beginPath();
    c.moveTo(tip - 5, ry + h - 0.5);
    c.lineTo(tip, ry + h + 6);
    c.lineTo(tip + 5, ry + h - 0.5);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(tip - 5, ry + h);
    c.lineTo(tip, ry + h + 6);
    c.lineTo(tip + 5, ry + h);
    c.stroke();

    c.fillStyle = accent || '#00e5ff';
    c.beginPath();
    c.arc(rx + 11, ry + h / 2, 3.2, 0, TAU);
    c.fill();

    c.fillStyle = '#f1f7ff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, bx + 4, ry + h / 2 + 0.5);
    c.restore();
  }

  function drawCyberScout(c, baseX, baseY, t, seed, accentColor) {
    var cycle = (t * 1.3 + seed) % 4.5;
    var hover = Math.sin(t * 4.2 + seed) * 3.5 + (cycle < 0.6 ? Math.sin((cycle / 0.6) * Math.PI) * 5 : 0);
    var dx = Math.sin(t * 0.55 + seed) * 16;
    var flip = Math.cos(t * 0.55 + seed) >= 0 ? 1 : -1;
    var x = baseX + dx, y = baseY - 12 - hover;

    c.save();
    c.translate(x, y);
    c.fillStyle = 'rgba(0, 229, 255, 0.18)';
    c.beginPath();
    c.ellipse(0, 16 + hover, 8, 2.8, 0, 0, TAU);
    c.fill();

    c.scale(flip, 1);
    c.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    c.lineWidth = 1.5;

    // Sleek cyber-drone shell
    c.fillStyle = '#1e293b';
    c.beginPath();
    c.ellipse(0, -3, 9, 5.5, -0.08, 0, TAU);
    c.fill();
    c.stroke();

    // Glowing holographic winglet
    c.fillStyle = accentColor || '#00e5ff';
    c.globalAlpha = 0.75 + 0.25 * Math.sin(t * 12 + seed);
    c.beginPath();
    c.ellipse(-2, -9, 6.5, 2.2, -0.25, 0, TAU);
    c.fill();

    // Cyber visor eye
    c.globalAlpha = 1;
    c.fillStyle = '#00e5ff';
    c.beginPath();
    c.arc(5, -3.5, 2, 0, TAU);
    c.fill();
    c.restore();
  }

  // Integrate the speed ramp on the painted floor. Both directions advance
  // the same distance clock, which stays frozen throughout each endpoint pause.
  function smoothPatrol(t, a, b, { speed = 76, cadence = 1.52 } = {}) {
    const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy);
    if (!length) return { x: a[0], y: a[1], outbound: true, moving: false, phase: 0 };
    const acceleration = speed / .28;
    const ramp = Math.min(.28, Math.sqrt(length / acceleration));
    const cruise = ramp * acceleration;
    const travel = length / cruise + ramp, legTime = travel + 1.8;
    const leg = Math.floor(t / legTime), age = t - leg * legTime;
    const outbound = leg % 2 === 0, moving = age > 0 && age < travel;
    let distance = length;
    if (age < ramp) distance = .5 * acceleration * age * age;
    else if (age < travel - ramp) distance = cruise * (age - ramp / 2);
    else if (age < travel) distance -= .5 * acceleration * (travel - age) ** 2;
    const fraction = outbound ? distance / length : 1 - distance / length;
    const stridePx = speed / cadence;
    return { x: a[0] + dx * fraction, y: a[1] + dy * fraction,
      outbound, moving, phase: (leg * length + distance) / stridePx };
  }

  const guyanPatrol = [[909, 501], [996, 462]];
  function townPartners(t) {
    const patrol = smoothPatrol(root.CozyActing?.patrolClock?.('town_guyan',t) ?? t, ...guyanPatrol);
    const onDuty = !root.CozyActing?.waitingFor?.('town_guyan');

    return [
      { kind: 'npc', actorKey: 'town_xiaolan', id: 'xiaolan', name: '小岚', x: 1050, y: 368, h: 150, dir: 'SW', action: (t % 9 < 2.2) ? 'wave' : 'tablet', bubble: '✦ 多智能体情报', accent: '#00e5ff' },
      { kind: 'npc', actorKey: 'town_guyan', id: 'guyan', name: '顾言', x: patrol.x, y: patrol.y, h: 158, dir: patrol.outbound ? 'NE' : 'SW', action: patrol.moving && onDuty ? 'walk' : 'idle', phase: patrol.phase, bubble: '📜 RAG 智能审校', accent: '#38bdf8' },
      { kind: 'npc', actorKey: 'town_xiaomai', id: 'xiaomai', name: '小麦', x: 372, y: 817, h: 151, dir: 'SE', action: (t % 11 < 2.4) ? 'wave' : 'check', bubble: '📦 零信任交付', accent: '#f59e0b' },
      { kind: 'npc', actorKey: 'town_ahe', id: 'ahe', name: '阿禾', x: 1060, y: 737, h: 149, dir: 'SW', action: 'read', bubble: '◈ 知识图谱蒸馏', accent: '#10b981' }
    ];
  }

  function drawTownMap(c, A, t) {
    var dt = townLastT ? Math.max(0, Math.min(0.1, t - townLastT)) : 0.016;
    townLastT = t;

    // 1. Base town illustration + futuristic scene micro-animations
    c.save();
    if (A.town && root.CozyCamera) root.CozyCamera.drawBackdrop(c, A.town);
    else if (A.town) c.drawImage(A.town, 0, 0, W, H);
    else { c.fillStyle = '#0f172a'; c.fillRect(0, 0, W, H); }
    root.CozyScenes?.drawUnderActors(c, 'town', t);

    // 2. Central plaza holographic fountain rings ([866, 765])
    c.save();
    for (var fi = 0; fi < 3; fi++) {
      var fp = ((t * 0.75 + fi * 0.33) % 1);
      c.globalAlpha = (1 - fp) * 0.6;
      c.strokeStyle = fi % 2 === 0 ? '#00e5ff' : '#8b5cf6';
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(866, 772, 12 + fp * 36, 6 + fp * 17, 0, 0, TAU);
      c.stroke();
    }
    c.restore();

    // 3. Pulsing cyber doorway pads for the 6 buildings
    var rooms = root.RoomData ? root.RoomData.rooms : [];
    for (var ri = 0; ri < rooms.length; ri++) {
      var r = rooms[ri];
      var mx = r.map[0], my = r.map[1] + 26;
      var pulse = 1 + Math.sin(t * 2.4 + ri) * 0.06;
      c.save();
      c.fillStyle = r.color + '2e';
      c.beginPath();
      c.ellipse(mx, my, 56 * pulse, 18 * pulse, 0, 0, TAU);
      c.fill();
      c.strokeStyle = 'rgba(0, 229, 255, 0.62)';
      c.lineWidth = 1.8;
      c.setLineDash([7, 6]);
      c.lineDashOffset = -t * 14;
      c.beginPath();
      c.ellipse(mx, my, 46 * pulse, 14.5 * pulse, 0, 0, TAU);
      c.stroke();
      c.restore();
    }

    // 4. Autonomous plaza scout drones
    drawCyberScout(c, 735, 725, t, 0.3, '#00e5ff');
    drawCyberScout(c, 962, 668, t, 2.1, '#8b5cf6');
    drawCyberScout(c, 646, 755, t, 3.7, '#10b981');

    // 5. Advance Town Hero & Strolling Partners
    var m = ensureTownMover();
    if (m) {
      var wasW = townHero.walking;
      townHero = m.advance(dt);
      if (wasW && !townHero.walking) {
        townTarget = null;
        if (townEnterCallback) {
          var cb = townEnterCallback;
          townEnterCallback = null;
          cb();
        }
      }
    }
    drawGroundFX(c, t, townHero, 'town_map', 0.92);
    if (townHero.walking && townTarget && !townTarget.quiet) {
      drawBreadcrumbs(c, t, townHero, townTarget.points);
    }

    var cast = townPartners(t);
    var guyan = cast.find(actor => actor.id === 'guyan');
    cast.push({ kind: 'hero', actorKey: 'hero', x: townHero.x, y: townHero.y, h: TOWN_HERO_H });

    if (root.CozyActing) {
      var townNeighbors = root.CozyActing.getSceneNeighbors('town', t, townHero, A);
      for (var tni = 0; tni < townNeighbors.length; tni++) cast.push(townNeighbors[tni]);
      root.CozyActing.stepSocialPairs('town', [{ id: 'guyan', name: '顾言', actorKey: 'town_guyan', x: guyan.x, y: guyan.y }], t);
    }

    cast.sort(function (a, b) { return a.y - b.y; });

    for (var ci = 0; ci < cast.length; ci++) {
      var actor = cast[ci];
      c.save();
      clipTownActor(c, actor);
      c.fillStyle = 'rgba(15, 23, 42, 0.34)';
      c.beginPath();
      c.ellipse(actor.x, actor.y + 2, 29, 10, 0, 0, TAU);
      c.fill();

      if (actor.kind === 'hero' && root.HeroRig && A.npc_ahe_S) {
        var hOpts = root.Locomotion ? root.Locomotion.poseOptions(townHero, townHero.dir || 'SE') : { direction: 'SE', mode: 'idle' };
        var hTime = t;
        hOpts.faceTime=t; hOpts.actorKey='town_hero';
        if (root.CozyActing) {
          hTime = root.CozyActing.applyHeroPose(townHero, hOpts, t, A);
        }
        var effDir = hOpts.direction || townHero.dir || 'SE';
        var waveReady = !root.CozyLoader || root.CozyLoader.isTaskReady(A, effDir, 'wave');
        if (hTime === t && !townHero.walking && !townHero.route && (!hOpts.mode || hOpts.mode === 'idle') && waveReady && (t % 11 < 2.4)) {
          hOpts.route = undefined;
          hOpts.direction = effDir;
          hTime = root.RoomScene ? root.RoomScene.perform(hOpts, 'wave', t % 11, 2.4) : t;
        }
        if (root.CozyActing) {
          var hPose = root.CozyActing.drawRiggedActor(c, 'hero', t, actor.x, actor.y, function () {
            var p = root.HeroRig.pose(actor.x, actor.y, actor.h, hTime, hOpts);
            root.HeroRig.draw(c, A, p);
            return p;
          });
          root.CozyActing.drawFaceAndEmote(c, 'hero', hPose, 'hero', t, hOpts.mode);
        } else {
          root.HeroRig.draw(c, A, root.HeroRig.pose(actor.x, actor.y, actor.h, hTime, hOpts));
        }
      } else if (actor.kind === 'castb' && root.CozyActing) {
        root.CozyActing.drawCastNeighbor(c, A, actor, t, ci);
      } else if (actor.kind === 'npc' && root.NPCMotion && A.npc_ahe_S) {
        var nAct = actor.action;
        var nDir = actor.dir;
        const reply = root.CozyActing?.speechFor?.(actor.actorKey, t);
        if (root.CozyActing && (reply || Math.hypot(townHero.x - actor.x, townHero.y - actor.y) < 165) && actor.action !== 'walk') {
          nAct = 'wave';
          nDir = root.RoomScene ? root.RoomScene.direction(townHero.x - actor.x, townHero.y - actor.y) : actor.dir;
        }
        var drawPartner = function () {
          var np = root.NPCMotion.pose(actor.x, actor.y, actor.h, t, {
            npc: actor.id,
            actorKey: actor.actorKey,
            direction: nDir,
            action: nAct,
            walk: nAct === 'walk',
            gait: 'walk',
            phase: actor.phase
          });
          root.NPCMotion.draw(c, A, np);
          return np;
        };
        var nPose = root.CozyActing
          ? root.CozyActing.drawRiggedActor(c, actor.actorKey, t, actor.x, actor.y, drawPartner)
          : drawPartner();
        root.CozyActing?.drawFaceAndEmote(c, actor.actorKey, nPose, 'npc', t, nAct);
        if (reply || Math.floor(t * .33 + ci) % 5 === 0 || Math.hypot(townHero.x - actor.x,townHero.y - actor.y)<195) {
          drawSpeechBubble(c, actor.x, actor.y - actor.h - 14, reply || actor.bubble, actor.accent, t * 2.2 + ci * 1.4, !!reply);
        }
      }
      c.restore();
    }

    root.CozyScenes?.drawOverActors(c, 'town', t);
    drawAtmosphere(c, t, 'town', true);
    drawPopups(c);
    c.restore();
  }

  function rebuildLightCache(sceneId, isOutdoor) {
    if (typeof document === 'undefined') return null;
    if (!lightCache) {
      lightCache = document.createElement('canvas');
      lightCache.width = W;
      lightCache.height = H;
      lightCtx = lightCache.getContext('2d');
    }
    if (!lightCtx) return null;

    var lc = lightCtx;
    lc.clearRect(0, 0, W, H);

    // 1. Static Time-of-Day Glaze
    if (ambience === 'sunset') {
      var sunWash = lc.createLinearGradient(0, 0, W * 0.85, H * 0.85);
      sunWash.addColorStop(0, 'rgba(255, 148, 86, 0.16)');
      sunWash.addColorStop(0.55, 'rgba(139, 92, 246, 0.08)');
      sunWash.addColorStop(1, 'rgba(15, 23, 42, 0.22)');
      lc.fillStyle = sunWash;
      lc.fillRect(0, 0, W, H);
    } else if (ambience === 'night') {
      lc.fillStyle = isOutdoor ? 'rgba(8, 15, 38, 0.44)' : 'rgba(10, 18, 42, 0.30)';
      lc.fillRect(0, 0, W, H);
    } else if (isOutdoor) {
      var skyWash = lc.createLinearGradient(0, 0, W * 0.65, H * 0.7);
      skyWash.addColorStop(0, 'rgba(125, 211, 252, 0.06)');
      skyWash.addColorStop(1, 'rgba(125, 211, 252, 0)');
      lc.fillStyle = skyWash;
      lc.fillRect(0, 0, W, H);
    }

    // 2. Baked Lantern / Cyber-Lamp Halos for Sunset & Night
    if (ambience === 'sunset' || ambience === 'night') {
      var lamps = sceneId === 'town'
        ? TOWN_LANTERNS
        : sceneId === 'street'
          ? STREET_LANTERNS
          : (ROOM_LAMPS[sceneId] || []);

      // Carve subtle clear pools out of the dark glaze around lamps
      if (ambience === 'night' && lamps.length) {
        lc.save();
        lc.globalCompositeOperation = 'destination-out';
        for (var ci = 0; ci < lamps.length; ci++) {
          var CL = lamps[ci];
          var cr = CL[2] * 1.15;
          var cg = lc.createRadialGradient(CL[0], CL[1], 4, CL[0], CL[1], cr);
          cg.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
          cg.addColorStop(0.55, 'rgba(0, 0, 0, 0.38)');
          cg.addColorStop(1, 'rgba(0, 0, 0, 0)');
          lc.fillStyle = cg;
          lc.beginPath();
          lc.arc(CL[0], CL[1], cr, 0, TAU);
          lc.fill();
        }
        lc.restore();
      }

      var strength = ambience === 'night' ? 0.36 : 0.22;
      for (var li = 0; li < lamps.length; li++) {
        var L = lamps[li];
        var rad = L[2] * (ambience === 'night' ? 1.2 : 0.95);
        var isCyan = (li % 3 === 1);
        var g = lc.createRadialGradient(L[0], L[1], 3, L[0], L[1], rad);
        if (isCyan) {
          g.addColorStop(0, 'rgba(125, 249, 255, ' + strength.toFixed(2) + ')');
          g.addColorStop(0.45, 'rgba(0, 229, 255, ' + (strength * 0.45).toFixed(2) + ')');
          g.addColorStop(1, 'rgba(0, 229, 255, 0)');
        } else {
          g.addColorStop(0, 'rgba(255, 232, 168, ' + strength.toFixed(2) + ')');
          g.addColorStop(0.45, 'rgba(245, 158, 11, ' + (strength * 0.42).toFixed(2) + ')');
          g.addColorStop(1, 'rgba(245, 158, 11, 0)');
        }
        lc.fillStyle = g;
        lc.beginPath();
        lc.arc(L[0], L[1], rad, 0, TAU);
        lc.fill();
      }
    }

    // 3. Subtle Carbon Clean-Tech Edge Vignette
    var vig = lc.createRadialGradient(W * 0.5, H * 0.48, H * 0.44, W * 0.5, H * 0.5, W * 0.64);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(0.84, 'rgba(6, 12, 24, 0.03)');
    vig.addColorStop(1, 'rgba(4, 9, 20, 0.22)');
    lc.fillStyle = vig;
    lc.fillRect(0, 0, W, H);

    return lightCache;
  }

  function drawAtmosphere(c, t, sceneId, isOutdoor) {
    // 1. Single fast drawImage blit of the pre-baked static glaze + lamp halos + vignette!
    var key = (sceneId || 'town') + '|' + ambience + '|' + (isOutdoor ? '1' : '0');
    if (key !== lightCacheKey || !lightCache) {
      lightCacheKey = key;
      rebuildLightCache(sceneId, isOutdoor);
    }
    if (lightCache && !root.CozyCamera?.drawStationaryLayer(c, lightCache, 'lighting', key)) {
      // This transparent plate contains only broad gradients. Linear sampling
      // preserves their falloff without refiltering a full-screen image.
      var quality = c.imageSmoothingQuality;
      c.imageSmoothingQuality = 'low';
      c.drawImage(lightCache, 0, 0);
      c.imageSmoothingQuality = quality;
    }

    // 2. Ultra-lightweight allocation-free animated cyber data-motes + subtle scanline pulse
    c.save();
    var count = isOutdoor ? cyberMotes.length : 9;
    var nightBoost = ambience === 'night' ? 0.35 : 0;
    for (var i = 0; i < count; i++) {
      var mt = cyberMotes[i];
      var lx = (mt.x + t * mt.speedX + Math.sin(t * 0.8 + mt.seed) * 20) % W;
      var ly = (mt.y - t * (isOutdoor ? mt.speedY : mt.speedY * 0.45) + Math.cos(t * 0.6 + mt.seed) * 12);
      ly = ((ly % H) + H) % H;
      var pulse = 0.22 + nightBoost + 0.28 * Math.sin(t * 1.9 + mt.seed);
      c.globalAlpha = pulse > 0 ? pulse : 0;
      c.fillStyle = mt.tint;
      c.fillRect(lx, ly, mt.size, mt.size);
    }
    c.restore();
  }

  function drawPopups(c) {
    const frame = labels;
    labels = null;
    if (!popups.length && !frame?.bubbles.length) return;
    // Project only transient results into the open area between the controls.
    // The camera can follow a seated hero while the message is rising.
    const camera = c.canvas?.ownerDocument && root.CozyCamera;
    const vw = root.innerWidth, vh = root.innerHeight;
    const inset = labelInset(vw, vh);
    for (var i = 0; i < popups.length; i++) {
      var p = popups[i];
      var q = p.age / 2.1;
      var alpha = q < 0.15 ? q / 0.15 : Math.max(0, 1 - (q - 0.55) / 0.45);
      var lift = Math.pow(q, 0.72) * 58;
      var scale = 1 - 0.25 * Math.pow(Math.max(0, 1 - q / 0.16), 3);
      c.save();
      c.font = '800 16px "PingFang SC", "Microsoft YaHei", sans-serif';
      var w = c.measureText(p.text).width + 28;
      let x = p.x, y = (p.originY ?? p.y) - lift;
      if (camera && vw > 2 * inset) {
        const zoom = camera.state.totalScale || 1;
        const size = Math.min((vw - 2 * inset) / w, 1.2, Math.max(0.87, zoom));
        const edge = inset + size * w / 2;
        const point = camera.worldToScreen(x, y);
        const left = Math.max(edge, Math.min(vw - edge, point.x));
        const minY = vh <= 555 ? 74 : 106;
        const maxY = vh - (vh <= 555 ? 100 : 163);
        const top = Math.max(minY, Math.min(maxY, point.y));
        x += (left - point.x) / zoom;
        y += (top - point.y) / zoom;
        scale *= size / zoom;
        if (frame) {
          const box = { x, y, w: (w / 2 + 3) * size / zoom, h: 22 * size / zoom };
          const low = y + (minY - top) / zoom, high = y + (maxY - top) / zoom;
          // Try above the face first, then below it near the top edge.
          // Keep the clearance as the result rises, even after a turn.
          for (const direction of [-1, 1]) {
            box.y = y;
            let hit;
            while ((hit = frame.reserved.find(r => overlaps(box, r)))) {
              box.y = hit.y + direction * (box.h + hit.h + 2);
            }
            if (box.y >= low && box.y <= high) break;
          }
          if (box.y < low || box.y > high) box.y = y;
          if (box.y < y) p.originY = box.y + lift;
          y = box.y;
          frame.reserved.push(box);
        }
      }
      c.translate(x, y);
      c.scale(scale, scale);
      c.globalAlpha = Math.min(1, Math.max(0, alpha));
      c.fillStyle = 'rgba(2, 6, 23, 0.55)';
      c.beginPath();
      c.roundRect(-w / 2, -14, w, 34, 17);
      c.fill();
      c.fillStyle = 'rgba(10, 18, 34, 0.92)';
      c.strokeStyle = p.color || '#00e5ff';
      c.lineWidth = 1.8;
      c.beginPath();
      c.roundRect(-w / 2, -17, w, 34, 17);
      c.fill();
      c.stroke();
      c.fillStyle = '#f1f7ff';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(p.text, 0, 0);
      c.restore();
    }
    if (frame?.bubbles.length && !root.document.documentElement.classList.contains('talking')) {
      for (const bubble of frame.bubbles) placeSpeech(c, bubble, frame.reserved);
    }
  }

  root.CozyWorld = {
    get ambience() { return ambience; },
    get townHero() { return townHero; },
    get tripTitle() { return townTarget?.title; },
    townDoors: TOWN_DOORS,
    townPartners,
    smoothPatrol,
    townNavigation: TOWN_NAV,
    townOccluders: TOWN_OCCLUDERS,
    setAmbience: setAmbience,
    cycleAmbience: cycleAmbience,
    onAmbience: onAmbience,
    spawnRipple: spawnRipple,
    spawnPopup: spawnPopup,
    reserveHead,
    triggerHeroEmote: triggerHeroEmote,
    drawStationPads: drawStationPads,
    moveTownHero: moveTownHero,
    stepTownHero: stepTownHero,
    stopTownHero: stopTownHero,
    cancelTownWalk: function () {
      if (!townMover || !townHero.walking) return false;
      root.CozyActing?.closeConversation?.();
      townTarget=null;townEnterCallback=null;townMoveVec={x:0,y:0};
      townHero=townMover.halt();
      return true;
    },
    drawTownMap: drawTownMap,
    drawGroundFX: drawGroundFX,
    drawBreadcrumbs: drawBreadcrumbs,
    drawSpeechBubble: drawSpeechBubble,
    drawAtmosphere: drawAtmosphere,
    drawPopups: drawPopups,
    trackDust: trackDust
  };
})(typeof window !== 'undefined' ? window : globalThis);
