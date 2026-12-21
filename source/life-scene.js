(function () {
  'use strict';
  // The seated pose and camera share a world-space anchor on the cushion.
  const cushion = Object.freeze({ x: 279, y: 665 });
  const W = 1536,
    H = 1024,
    TAU = Math.PI * 2;
  function path(c, p) {
    c.beginPath();
    p.forEach((v, i) => (i ? c.lineTo(...v) : c.moveTo(...v)));
    c.closePath();
  }
  function ellipse(c, x, y, rx, ry, fill) {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, TAU);
    c.fill();
  }
  function plane(c, p, w, h, fn) {
    c.save();
    c.transform(
      (p[1][0] - p[0][0]) / w,
      (p[1][1] - p[0][1]) / w,
      (p[2][0] - p[0][0]) / h,
      (p[2][1] - p[0][1]) / h,
      p[0][0],
      p[0][1]
    );
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    fn();
    c.restore();
  }
  function label(c, x, y, s, color = '#19486e') {
    c.save();
    c.font = 'bold 18px "Microsoft YaHei"';
    c.textAlign = 'center';
    const w = c.measureText(s).width + 20;
    c.fillStyle = '#fff8dfe8';
    c.strokeStyle = color;
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(x - w / 2, y, w, 28, 6);
    c.fill();
    c.stroke();
    c.fillStyle = color;
    c.fillText(s, x, y + 20);
    c.restore();
  }
  function shadow(c, x, y, scale = 1) {
    ellipse(c, x, y + 2, 30 * scale, 10 * scale, '#234c612b');
  }
  function icon(c, A, id, x, y, size, height = size) {
    if (window.LifeIcons?.draw(c, id, x, y, size, height)) return;
    const img = A['item_' + id];
    if (img) c.drawImage(img, x - size / 2, y - size * 0.79, size, size);
  }
  function drawStreet(c, A, t, active, fx) {
    // Existing object surfaces get local moving parts; the world painting stays still.
    plane(
      c,
      [
        [1394, 248],
        [1457, 262],
        [1381, 322],
      ],
      64,
      80,
      () => {
        c.fillStyle = '#183d63';
        c.fillRect(0, 0, 64, 80);
        c.strokeStyle = '#7ec3da22';
        for (let x = 0; x < 64; x += 8) {
          c.beginPath();
          c.moveTo(x, 0);
          c.lineTo(x, 80);
          c.stroke();
        }
        for (let i = 0; i < 16; i++) {
          c.fillStyle = ['#f3b457', '#c998d6', '#66c9bb'][i % 3];
          c.fillRect(((i * 3) % 8) * 8, 80 - (1 + Math.floor(i / 5)) * 8, 7, 7);
        }
        const y = (t * 17) % 58;
        c.fillStyle = '#72dadd';
        c.fillRect(24, y, 7, 7);
        c.fillRect(32, y, 7, 7);
        c.fillRect(32, y + 8, 7, 7);
      }
    );
    const holes = [
      [1253, 281],
      [1236, 299],
      [1271, 306],
      [1217, 315],
      [1251, 324],
      [1287, 333],
    ];
    holes.forEach(([x, y], i) => {
      const p = Math.sin(t * 2.4 + i * 1.7);
      if (p > 0.65) {
        c.save();
        ellipse(c, x, y - 4, 10, 8, '#985e3d');
        ellipse(c, x, y - 9, 9, 9, '#d69a59');
        ellipse(c, x - 3, y - 11, 1.6, 2, '#2e3749');
        ellipse(c, x + 3, y - 11, 1.6, 2, '#2e3749');
        ellipse(c, x, y - 7, 3, 2, '#ffe8b3');
        c.restore();
      }
    });
    // Lamps brighten gently, unlike large-screen bloom.
    [
      [514, 161],
      [565, 191],
      [1108, 175],
      [1449, 181],
      [709, 774],
    ].forEach(([x, y], i) => {
      const a = 0.09 + 0.045 * Math.sin(t * 1.5 + i);
      ellipse(c, x, y, 12, 20, `rgba(255,237,147,${a})`);
    });
    c.save();
    c.strokeStyle = '#daf9f1';
    c.globalAlpha = 0.4;
    c.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const y = 260 - ((t * 12 + i * 30) % 95),
        x = 657 + Math.sin(t + i) * 8;
      c.beginPath();
      c.arc(x, y, 2.4, 0, TAU);
      c.stroke();
    }
    c.restore();
    if (fx?.type === 'gacha' && fx.age < 2.6) {
      const p = fx.age;
      c.save();
      c.translate(321, 373);
      c.rotate(Math.min(1, p / 1.25) * TAU);
      c.fillStyle = '#fabb50';
      c.strokeStyle = '#8e6028';
      c.lineWidth = 4;
      c.beginPath();
      c.roundRect(-4, -4, 29, 12, 5);
      c.fill();
      c.stroke();
      c.restore();
      for (let i = 0; i < 7; i++) {
        const a = p * 6 + i * 1.3,
          x = 295 + Math.cos(a) * 20,
          y = 310 + Math.sin(a) * 17;
        ellipse(c, x, y, 7, 7, ['#ffb36e', '#87dedd', '#cbb0ee'][i % 3]);
      }
      if (p > 1.3) {
        const y = 414 + Math.min((p - 1.3) * 80, 23);
        ellipse(c, 309, y, 14, 14, '#ffd279');
        ellipse(c, 309, y - 4, 13, 8, '#8bd6dc');
      }
    }
    if (fx?.type === 'buy' && fx.age < 2) {
      const p = fx.age;
      plane(
        c,
        [
          [869, 269],
          [908, 281],
          [869, 300],
        ],
        40,
        30,
        () => {
          c.fillStyle = '#d2f5e8';
          c.fillRect(0, 0, 40, 30);
          c.fillStyle = '#298a73';
          c.fillRect(7, 7, 26, 4);
          c.fillRect(7, 16, 18, 3);
        }
      );
      c.save();
      c.translate(870, 306 - Math.sin(Math.min(1, p) * Math.PI) * 20);
      c.rotate(-0.15);
      c.fillStyle = '#fff9dc';
      c.fillRect(-8, -25, 24, 37);
      c.fillStyle = '#829a85';
      for (let i = 0; i < 4; i++) c.fillRect(-4, -18 + i * 6, 16, 2);
      c.restore();
    }
    if (active?.id === 'park') {
      ellipse(c, 973, 665, 35, 10, '#b8e4a344');
    }
  }
  function drawHome(c, A, t, state, fx) {
    const collectibles = Object.entries(state.inventory.cabinet).filter(([, n]) => n > 0);
    collectibles.forEach(([id, n], i) => {
      const row = Math.floor(i / 4),
        col = i % 4,
        x = 209 + col * 104,
        y = 284 + row * 98 - (x - 156) * 0.246;
      ellipse(c, x, y, 25, 6, '#82723933');
      icon(c, A, id, x, y + 2, 78, 75);
      if (n > 1) label(c, x + 24, y - 9, '×' + n, '#8b6f34');
    });
    const foods = Object.entries(state.inventory.fridge).filter(([, n]) => n > 0);
    foods.slice(0, 6).forEach(([id, n], i) => {
      const x = 1219 + (i % 2) * 43,
        y = 318 + Math.floor(i / 2) * 54;
      icon(c, A, id, x, y, 41, 45);
      if (n > 1) {
        c.save();
        c.font = 'bold 13px sans-serif';
        c.fillStyle = '#26545a';
        c.fillText('×' + n, x + 10, y - 2);
        c.restore();
      }
    });
    if (foods.length > 6) label(c, 1245, 445, '另 ' + (foods.length - 6) + ' 种', '#4c8a79');
    // Dust in the sunbeam and warm light in occupied shelves.
    c.save();
    c.globalCompositeOperation = 'screen';
    c.globalAlpha = 0.06 + 0.025 * Math.sin(t * 1.1);
    c.fillStyle = '#ffe8b0';
    path(c, [
      [180, 246],
      [567, 150],
      [567, 388],
      [180, 483],
    ]);
    c.fill();
    c.restore();
    for (let i = 0; i < 12; i++) {
      const x = 620 + ((i * 97) % 480) + Math.sin(t * 0.3 + i) * 9,
        y = 390 + ((i * 57) % 300) + Math.cos(t * 0.4 + i) * 12;
      ellipse(c, x, y, 2, 2, '#fff7d24a');
    }
    if (fx?.type === 'store' && fx.age < 2) {
      const p = fx.age,
        target = fx.to === 'cabinet' ? [385, 325] : [1246, 365];
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8 + p;
        c.save();
        c.globalAlpha = Math.max(0, 1 - p / 2);
        ellipse(c, target[0] + Math.cos(a) * p * 44, target[1] + Math.sin(a) * p * 35, 4, 4, '#ffdc78');
        c.restore();
      }
    }
  }
  function draw(c, A, layout, t, hero, selected, state, opts = {}) {
    const npcRigs = {},
      heroHeight = window.CozyCamera && layout.id === 'street' ? 186 : layout.heroHeight || 150,
      npcHeight = window.CozyCamera && layout.id === 'street' ? 184 : 148;
    if (!window.CozyCamera?.beginFrame(c)) c.clearRect(0, 0, W, H);
    c.save();
    const background = A['life_' + layout.id];
    if (background) {
      if (window.CozyCamera) window.CozyCamera.drawBackdrop(c, background);
      else c.drawImage(background, 0, 0, W, H);
    } else {
      c.fillStyle = '#f4ead2';
      c.fillRect(0, 0, W, H);
    }
    if (layout.id === 'street') drawStreet(c, A, t, selected, opts.fx);
    else drawHome(c, A, t, state, opts.fx);
    window.CozyScenes?.drawUnderActors(c, layout.id, t, state);
    if (selected) {
      c.save();
      c.strokeStyle = selected.color + 'a8';
      c.lineWidth = 3;
      c.setLineDash([7, 8]);
      c.beginPath();
      c.ellipse(...selected.spot, 35, 12, 0, 0, TAU);
      c.stroke();
      c.restore();
    }
    if (window.CozyWorld) {
      window.CozyWorld.drawStationPads(c, t, layout.points);
      const resting=opts.fx?.type==='sofa'&&!hero.walking;
      window.CozyWorld.drawGroundFX(c,t,resting?null:hero,'life_'+layout.id,heroHeight/150);
      if (hero.walking && opts.route) window.CozyWorld.drawBreadcrumbs(c, t, hero, opts.route);
    } else if (hero.walking && opts.route) {
      c.save();
      c.strokeStyle = '#fff8dbcc';
      c.lineWidth = 4;
      c.setLineDash([6, 13]);
      c.beginPath();
      c.moveTo(hero.x, hero.y);
      opts.route.slice(hero.segment || 1).forEach((p) => c.lineTo(p.x, p.y));
      c.stroke();
      c.restore();
    }
    const actors = [{ ...hero, type: 'hero' }];
    layout.npcs.forEach((n) => {
      const moving = opts.npcs?.[n.id];
      actors.push({ x: n.at[0], y: n.at[1], dir: n.dir, walking: false, ...moving, n, type: 'npc' });
    });
    const lifeNeighbors = window.CozyActing ? window.CozyActing.getSceneNeighbors(layout.id, t, hero, A) : [];
    lifeNeighbors.forEach((nb, idx) => actors.push({ x: nb.x, y: nb.y, type: 'castb', nb, idx }));
    if (window.CozyActing && layout.id === 'street' && opts.npcs?.guyan) {
      window.CozyActing.stepSocialPairs(
        'street',
        [{ id: 'guyan', name: '顾言', actorKey: 'street_guyan', x: opts.npcs.guyan.x, y: opts.npcs.guyan.y }],
        t
      );
    }
    actors
      .sort((a, b) => a.y - b.y)
      .forEach((a) => {
        c.save();
        for (const o of layout.occluders || []) {
          const mask = window.RoomScene.occlusionMaskAt(o, a.y);
          if (mask.length > 2) {
            c.beginPath();
            c.rect(0, 0, W, H);
            mask.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
            c.closePath();
            c.clip('evenodd');
          }
        }
        if(!(a.type==='hero'&&opts.fx?.type==='sofa'))shadow(
          c,
          a.x,
          a.y,
          a.type === 'hero' ? heroHeight / 150 : a.type === 'castb' ? a.nb.h / 150 : npcHeight / 150
        );
        if (a.type === 'castb' && window.CozyActing) {
          window.CozyActing.drawCastNeighbor(c, A, a.nb, t, a.idx + 3);
        } else if (a.type === 'hero') {
          const dir =
            opts.atPoint && selected && !a.walking
              ? window.RoomScene.direction(selected.look[0] - a.x, selected.look[1] - a.y)
              : a.dir;
          const settings = window.Locomotion.poseOptions(a, dir);
          const rest=opts.fx?.type==='sofa' && !a.walking;
          if(rest) {
            // Finish the turn first. Lower the pelvis toward the cushion,
            // reverse the order at the end and leave both feet grounded.
            const age=opts.fx.age;
            settings.route=undefined;
            settings.direction='SE';
            settings.paintedAction='sit';
            // The orange cushion is behind the reachable spot on the rug.
            // Both builds sit on the same seam with their feet in front.
            settings.cushion=cushion;
            settings.actionElapsed=age;
            const progress=Math.min(1,Math.max(0,(age-.24)/.72),Math.max(0,(3.46-age)/.67));
            settings.envelope=progress*progress*(3-2*progress);
          }
          settings.faceTime = t;
          const actions = {
            use: ['read','snack'], buy: ['read','display'], store: ['carry','display'],
            gacha: ['carry','display'], reward: ['wave','celebrate'], play: ['read','type'],
          };
          const task=actions[opts.fx?.type];
          const age=opts.fx?.displayAge??opts.fx?.age;
          const active=task && !a.walking && !a.route && age<3.2 && age>0;
          let time=t;
          if(active) {
            const [mode,action]=task;
            const turn=/W/.test(dir)?'SW':'SE';
            if(!window.CozyLoader || window.CozyLoader.isTaskReady(A,turn,mode)) {
              settings.route=undefined;
              settings.walk=false;
              settings.direction=turn;
              settings.heldItem=opts.fx.item;
              settings.paintedAction=action;
              time=window.RoomScene.perform(settings,mode,age,3.2);
            } else window.CozyLoader.prioritizeTask(turn,mode);
          }
          if (!rest && !active && window.CozyActing) time = window.CozyActing.applyHeroPose(a, settings, t, A);
          const drawH = () => {
            const hp = window.HeroRig.pose(a.x, a.y, heroHeight, time, settings);
            window.HeroRig.draw(c, A, hp);
            return hp;
          };
          const hp = window.CozyActing ? window.CozyActing.drawRiggedActor(c, 'hero', t, a.x, a.y, drawH) : drawH();
          window.CozyActing?.drawFaceAndEmote(c, 'hero', hp, 'hero', t, settings.mode);
        } else {
          const actorKey = layout.id + '_' + a.n.id;
          const nearHero = !a.walking && (Math.hypot(hero.x - a.x, hero.y - a.y) < 165 ||
            window.CozyActing?.speechFor?.(actorKey, t));
          const active = (selected?.npc === a.n.id || nearHero) && !hero.walking;
          const actName = a.walking
            ? a.gait
            : active && (nearHero || Math.floor(t) % 8 < 2)
              ? 'wave'
              : a.n.walk
                ? 'idle'
                : a.n.action;
          const drawP = () => {
            const pose = window.NPCMotion.pose(a.x, a.y, npcHeight, t, {
              ...window.Locomotion.poseOptions(
                a,
                active ? window.RoomScene.direction(hero.x - a.x, hero.y - a.y) : a.dir
              ),
              npc: a.n.id,
              action: actName,
              speaking: opts.speaking && selected?.npc === a.n.id,
            });
            window.NPCMotion.draw(c, A, pose);
            return pose;
          };
          const pose = window.CozyActing
            ? window.CozyActing.drawRiggedActor(c, actorKey, t, a.x, a.y, drawP)
            : drawP();
          window.CozyActing?.drawFaceAndEmote(c, actorKey, pose, 'npc', t, actName);
          if (a.n.walk)
            npcRigs[a.n.id] = {
              x: a.x,
              y: a.y,
              phase: pose.gait3d.phase,
              maxReach: pose.gait3d.maxReach,
              feet: pose.contacts.map((f) => ({ x: f.sole.x, y: f.sole.y, planted: f.planted })),
            };
        }
        c.restore();
      });
    window.CozyScenes?.drawOverActors(c, layout.id, t, state);
    if (opts.fx?.age < 2.4 && ['buy', 'use', 'store', 'reward'].includes(opts.fx.type)) {
      const p = opts.fx.age;
      c.save();
      c.globalAlpha = Math.max(0, 1 - p / 2.4);
      for (let i = 0; i < 6; i++) {
        c.fillStyle = ['#ffdb78', '#95e8dc', '#fffbe6'][i % 3];
        c.font = '24px sans-serif';
        c.fillText('✦', hero.x + Math.sin(i * 2 + p) * 35, hero.y - heroHeight * 0.87 - p * 28 - i * 7);
      }
      c.restore();
    }
    if (window.CozyWorld && layout.id === 'street') {
      const lift = window.CozyCamera ? 186 : 148;
      const npcBubbles = {
        ahe: ['✦ 扭蛋惊喜', '#e78b26', 36, -lift],
        xiaolan: ['🎮 街机挑战', '#db9530', 0, -lift],
        guyan: ['☕ 晚风散步', '#698d49', 0, -lift - 4],
      };
      layout.npcs.forEach((n, idx) => {
        const m = opts.npcs?.[n.id],
          nx = m ? m.x : n.at[0],
          ny = m ? m.y : n.at[1],
          b = npcBubbles[n.id];
        const reply = window.CozyActing?.speechFor?.('street_' + n.id, t);
        if (reply)
          window.CozyWorld.drawSpeechBubble(c, nx, ny - lift - 12, reply, '#53a392', t * 2.1 + idx * 1.5, true);
        else if (b && (t * 0.45 + idx) % 3 < 2.1)
          window.CozyWorld.drawSpeechBubble(c, nx + b[2], ny + b[3], b[0], b[1], t * 2.1 + idx * 1.5);
      });
    }
    if (!window.CozyWorld && !hero.walking) label(c, hero.x, hero.y + 13, '你', '#317d9b');
    if (window.CozyWorld) {
      window.CozyWorld.drawAtmosphere(c, t, layout.id, layout.id === 'street');
      window.CozyWorld.drawPopups(c);
    }
    if (opts.title) {
      c.fillStyle = '#163a5bdf';
      c.beginPath();
      c.roundRect(24, 23, 420, 85, 13);
      c.fill();
      c.fillStyle = '#fff5d4';
      c.font = 'bold 28px "Microsoft YaHei"';
      c.fillText('售前人生 · ' + (layout.id === 'home' ? '我的小家' : '星讯生活街'), 44, 59);
      c.font = '17px "Microsoft YaHei"';
      c.fillStyle = '#b7ded2';
      c.fillText('逛街 · 游玩 · 背包 · 收藏', 44, 88);
    }
    c.restore();
    return { npcRigs };
  }
  const registeredLayouts = new WeakMap();
  function paintedLayout(layout, image) {
    if (!/\/v17\/life\//.test(image?.currentSrc || image?.src || '')) return layout;
    if (registeredLayouts.has(layout)) return registeredLayouts.get(layout);
    const additions =
      layout.id === 'home'
        ? [
            {
              floor: [
                [117, 477],
                [565, 358],
                [590, 419],
                [552, 448],
                [136, 551],
              ],
              mask: null,
            },
            {
              floor: [
                [586, 360],
                [745, 321],
                [752, 382],
                [595, 429],
              ],
              mask: null,
            },
          ]
        : [
            {
              floor: [
                [881, 779],
                [915, 767],
                [953, 780],
                [923, 795],
              ],
              mask: [
                [881, 779],
                [893, 770],
                [894, 709],
                [903, 701],
                [903, 686],
                [920, 680],
                [937, 691],
                [936, 702],
                [947, 707],
                [948, 766],
                [953, 780],
                [923, 795],
              ],
            },
            {
              floor: [
                [925, 750],
                [1139, 666],
                [1165, 687],
                [950, 772],
              ],
              mask: [
                [925, 750],
                [931, 700],
                [960, 678],
                [984, 670],
                [999, 652],
                [1028, 665],
                [1051, 632],
                [1074, 624],
                [1102, 616],
                [1138, 605],
                [1150, 625],
                [1165, 687],
                [950, 772],
              ],
            },
            {
              floor: [
                [1277, 813],
                [1418, 757],
                [1510, 793],
                [1371, 851],
              ],
              mask: [
                [1277, 813],
                [1340, 780],
                [1369, 753],
                [1355, 709],
                [1331, 688],
                [1281, 679],
                [1252, 655],
                [1258, 628],
                [1285, 598],
                [1320, 586],
                [1348, 561],
                [1406, 543],
                [1458, 556],
                [1490, 581],
                [1534, 601],
                [1535, 708],
                [1491, 730],
                [1440, 740],
                [1414, 769],
                [1510, 793],
                [1371, 851],
              ],
            },
          ];
    const points = layout.points.map((point) =>
      layout.id === 'street' && point.id === 'park' ? { ...point, spot: [977, 646] } : point
    );
    const result = {
      ...layout,
      // Start on the rug inside the doorway. The exit marker remains on the mat.
      entrance: layout.id==='home' ? [765,798] : layout.entrance,
      points,
      navigation: {
        ...layout.navigation,
        // The orange sofa and the coffee table have separate footprints in
        // this painting. Keep the strip of rug in front of the cushion open.
        obstacles: [...layout.navigation.obstacles.map((poly,i)=>layout.id==='home' && i===0
          ? [[70,570],[201,564],[290,603],[316,652],[307,797],[118,819]] : poly),
          ...(layout.id==='home'?[[[356,795],[495,744],[571,785],[557,849],[398,904]]]:[]),
          ...additions.map((prop) => prop.floor)],
      },
      occluders: [...layout.occluders, ...additions.filter((prop) => prop.mask)],
    };
    registeredLayouts.set(layout, result);
    return result;
  }
  window.LifeScene = { draw, paintedLayout, cushion };
})();
