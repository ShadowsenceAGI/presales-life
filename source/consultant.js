// Local coordinates in the character's sagittal plane. The root is between the soles.
// One continuous cycle covers two contacts, including the return to the first foot.
(function (root) {
  'use strict';
  const tau = 2 * Math.PI;
  const ink = '#141b42',
    snow = '#fafaff',
    blue = '#3754ed',
    light = '#53f7ff';
  const paths = new Map();
  const mix = (a, b, v) => a + (b - a) * v;
  const ease = (v) => {
    v = Math.min(1, Math.max(0, v));
    return v * v * (3 - 2 * v);
  };
  // The forearm provides the wrist axis. Only a relaxed hand samples the
  // turnaround. Open palms, the thumb on a screen, and bent running fingers
  // each have a different silhouette. Keep the wrist inside the same cuff.
  function drawHand(c, b, pose, run, weight, glove, relaxed) {
    const { tx, ty, wrist, out, open } = b;
    const { pointing, hold, gesture, breath } = pose;
    const grip = hold ? ease((gesture - 0.015) / 0.1) : 0;
    const close = ease(((pose.jog ?? +run) * weight - 0.12) / 0.72);
    const curl = Math.max(open, close, grip);
    const tone = glove
      ? ['#191730', '#2d2842', '#585575', '#8885a1', '#aeaabf']
      : ['#48213a', '#ae5f51', '#e69975', '#ffd1ad', '#fff1d8'];
    const [outline, crease, shade, base, lit] = tone;
    c.save();
    if (b.support) c.globalAlpha *= 1 - ease((gesture - 0.44) / 0.27);
    c.translate(tx, ty);
    c.rotate(wrist);
    c.scale(pose.body.hand, pose.body.hand);
    if (curl < 1) {
      c.save();
      c.globalAlpha *= 1 - curl;
      relaxed();
      c.restore();
    }
    if (curl > 0.001) {
      c.globalAlpha *= curl;
      c.scale(-out, 1);
      c.lineCap = c.lineJoin = 'round';
      const skin = c.createLinearGradient(-8, 5, 8, 2);
      skin.addColorStop(0, shade);
      skin.addColorStop(0.26, base);
      skin.addColorStop(0.7, lit);
      skin.addColorStop(1, base);
      function pen(d, fill = skin, stroke = outline, width = 1.03) {
        if (!paths.has(d)) paths.set(d, new Path2D(d));
        const path = paths.get(d);
        if (fill) {
          c.fillStyle = fill;
          c.fill(path);
        }
        if (stroke) {
          c.strokeStyle = stroke;
          c.lineWidth = width;
          c.stroke(path);
        }
      }
      if (open > 0 && !pointing) {
        // Separate finger roots and a lower, opposable thumb. Fan out near
        // the reversal of a wave, with the little finger following the palm.
        c.scale(0.96, 0.98);
        c.save();
        c.translate(0, 11);
        for (let k = 0; k < 4; k++) {
          c.save();
          c.translate(-5.14 + k * 3.38, [0, 1, 1, 0.1][k]);
          c.rotate([0.31, 0.092, -0.09, -0.28][k] * (0.76 + 0.24 * open) + 0.025 * breath * k);
          c.scale([0.85, 1, 1.02, 1][k], [0.68, 0.9, 1, 0.85][k] * (0.74 + 0.26 * open));
          pen('M-1.9 -3L-1.8 4Q-1.65 7 -1.45 10.4Q-1.2 12.3 .05 12.3Q1.5 12.25 1.48 10.5L1.93 5L1.75 -3Z');
          pen('M-1.34 1L-1.05 8.1L.06 10L-.23 2Z', shade, null);
          pen('M-1 4.4L.55 4.2', null, crease, 0.45);
          c.restore();
        }
        c.restore();
        pen(
          'M-4.5 -2L4.3 -2Q4.4 .6 6.9 3.7L10.8 7Q12.7 8.4 12.3 9.8Q11.6 11.6 9.6 10.2L7.4 8.8L6.5 12.4L3 12.6L.5 13.1L-3 12.8L-6.5 11.7Q-7.6 7.9 -5.1 2Z',
          skin,
          null
        );
        pen(
          'M-6.5 11.7Q-7.6 7.9 -5.1 2L-4.5 -2M4.3 -2Q4.4 .6 6.9 3.7L10.8 7Q12.7 8.4 12.3 9.8Q11.6 11.6 9.6 10.2L7.4 8.8L6.5 12.4',
          null
        );
        pen('M-4.9 1L2.9 1L-2.8 3.2Q-5.4 7.7 -4.5 12L-6 11.2L-6.3 7Z', shade, null);
        pen('M1 4Q2 8 6.7 9.1M-4.2 9.4Q-.1 10.3 2.9 9.2M-3.5 1.3L1.2 1.5', null, crease, 0.62);
      } else if (open > 0) {
        pen(
          'M-4.5 -2L4.7 -2Q4.3 1 6 4L8.2 9Q8.8 11.4 6 12L5.1 23.9Q4.5 26.5 2.5 25L1.1 14.8L-2 15Q-5 14.6 -6.9 11L-7.7 7L-5.1 3Z'
        );
        pen('M-7.2 7Q-5.4 11.4 1 11L1.4 14.1L-2 14.4Q-6 13.3 -7.2 7Z', shade, null);
        pen(
          'M-4.5 12L-4.2 9M-1.6 14L-1.6 10M5.4 4Q2.9 4.6 1 8L-1.4 9Q-1.8 10.7 .7 10.8L5.2 9.5',
          null,
          crease,
          0.8
        );
      } else if (grip > 0) {
        // Fold each finger from the knuckle into the palm in turn. The thumb
        // crosses the grip last, rather than dissolving one hand into another.
        const curve = ease((gesture - 0.13) / 0.42);
        pen('M-5 -2L4.9 -2Q5 1 6.6 5L6.3 10.2Q4 14.2 -3.1 13L-6.6 10.3Q-7.5 6.1 -5 2Z', skin);
        pen('M-5.5 2Q-6 8.6 -3.4 10.4L2.3 12.6L-4.5 11.8L-6.2 9L-6.5 6Z', shade, null);
        for (let k = 0; k < 4; k++) {
          const curl = ease((gesture - 0.08 - k * 0.037) / 0.4);
          const span = [0.78, 0.94, 1, 0.94][k];
          c.save();
          c.translate(-5 + k * 3.28, 9.4);
          c.rotate((1 - curl) * [0.18, 0.08, 0.01, -0.06][k] - 0.12 * curl);
          c.scale(k === 0 ? 0.88 : 1, span * (1 - 0.55 * curl));
          pen('M-1.88 -1.1L-1.76 4.9L-1.2 11.4Q.3 13.3 1.55 11.1L1.84 5.3L1.82 -1.4', skin, crease, 0.72);
          pen('M-1.4 2L-1.1 9.6Q-.55 12.4 .85 11.2L.2 4.9Z', shade, null);
          pen('M-1.2 5.2L.65 4.9', null, crease, 0.58);
          c.restore();
        }
        c.save();
        c.translate(5.3, 3.1);
        c.rotate(-0.32 + curve * 0.57);
        pen('M-.5 -.7Q3 .6 3.2 4.8L2.2 10.4Q.4 12.1 -.6 10.2L-.9 6.6L-3.3 4.8', skin, crease, 0.85);
        pen('M.4 7.1L1.8 7.9L1.5 9.8L.4 9.8Z', lit, null);
        c.restore();
      } else {
        // The fingers roll underneath instead of forming a rectangular fist.
        c.rotate(0.11);
        pen(
          'M-4.9 -2L4.8 -2Q5.1 1.1 7.2 3.4L8.1 8Q9.4 11.2 7.2 12.8L4.1 15.5L.5 16.4L-2.8 15.7L-6.4 13.8L-7.9 9.5Q-8.4 7 -5.4 2Z'
        );
        pen('M-4.9 0L4.9 0L-2 2.4L-5.2 8.3Q-4 12 3.9 14.2L-.2 15.9L-5.8 13.3L-7.4 8.3Z', shade, null);
        pen('M-4.8 13.2L-4 10M-1.4 14.7L-.8 11.5M1.8 15.5L2.3 12.7M-5 5L-3.9 4', null, crease, 0.72);
        pen('M5.9 3.7Q9 5.7 7.5 9.4L.7 11.2Q-1.3 10.2 .7 8.4L4 6.9L3.1 5.3', skin, crease, 0.89);
        pen('M-.4 4.2L1.4 3.4L2.1 5.1L.1 6.7Z', lit, null);
      }
    }
    c.restore();
  }

  function drawItem(c, p, hand) {
    const { rear, hold, gesture, propX, propY, propAngle, elapsed, action, book, carrying, editing, arms } = p;
    if (!hold || rear || gesture < 0.04) return;
    c.save();
    c.globalAlpha *= ease((gesture - 0.37) / 0.37);
    const reveal = ease((gesture - 0.64) / 0.34);
    // Keep the prop between the two hands until it is fully lifted.
    const center = (arms[0].tx + arms[1].tx) / 2;
    const liftY = (arms[0].ty + arms[1].ty) / 2 - 6;
    c.translate(mix(center, propX, reveal), mix(liftY, propY, reveal));
    c.rotate(propAngle + 0.07 * (1 - reveal));
    c.scale((0.97 + 0.03 * reveal) * p.propScale, (0.83 + 0.17 * reveal) * p.propScale);
    c.lineJoin = c.lineCap = 'round';
    const box = (x, y, w, h, r, color, edge) => {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      c.fillStyle = color;
      c.fill();
      if (edge) {
        c.strokeStyle = edge;
        c.lineWidth = 1.4;
        c.stroke();
      }
    };
    const line = (x, y, u, v, color, width = 1.3) => {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(u, v);
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
    };
    const page = (s, cover, paper) => {
      c.beginPath();
      c.moveTo(0, -13);
      c.quadraticCurveTo(s * 12, -19, s * 27, -17);
      c.lineTo(s * 27, 14);
      c.quadraticCurveTo(s * 12, 13, 0, 18);
      c.closePath();
      c.fillStyle = paper;
      c.fill();
      c.strokeStyle = cover;
      c.lineWidth = 1.5;
      c.stroke();
    };
    if (p.item) {
      const ok = root.LifeIcons?.draw(c, p.item, 0, 18, 47, 45);
      if (!ok) box(-15, -14, 30, 27, 7, '#ffbe71', ink);
      // The small tray gives narrow bottle silhouettes a supporting surface.
      box(-21, 14, 42, 4, 2, '#e5f9fe', '#2f5276');
    } else if (action === 'carrybox') {
      box(-28, -17, 56, 35, 2, '#df9555', '#683839');
      box(-29, -18, 58, 8, 2, '#ffce83', '#733d39');
      box(-5, -17, 10, 17, 1, '#ffe4a7');
      box(7, -5, 16, 12, 1.5, '#fff5da');
      for (let x = 10; x < 20; x += 2) line(x, -2, x, 3, ink, x % 3 === 1 ? 1.4 : 0.8);
      line(-20, 9, -10, 9, '#693533', 1.5);
    } else if (carrying && !book) {
      box(-29, -19, 28, 12, 3, '#df8e2c', ink);
      box(-28, -15, 56, 33, 3, '#fffada', ink);
      box(-29, -9, 58, 28, 3, '#ffbd52', ink);
      box(-21, -3, 24, 10, 2, snow);
      line(-17, 2, -3, 2, '#977044', 2);
      box(11, -9, 7, 28, 0, '#e98536');
    } else if (book) {
      const plan = action === 'blueprint';
      const edge = plan ? '#143e75' : '#284059';
      for (const s of [-1, 1]) {
        page(s, edge, plan ? '#2168a0' : '#fff6da');
        if (plan) {
          for (let k = -10; k <= 11; k += 5) line(s * 3, k, s * 25, k - 2, '#4aa2cc', 0.7);
          box(s > 0 ? 6 : -21, -8, 14, 9, 1, '#67c8ff47', '#dcffff');
          line(s * 9, 2, s * 9, 8, light);
          line(s * 9, 8, s * 21, 8, light);
        } else {
          line(s * 5, -8, s * 19, -11, '#244660', 2);
          for (let k = 0; k < 4; k++) line(s * 5, k * 4 - 3, s * (k === 3 ? 15 : 22), k * 4 - 5, '#a88364', 1.1);
        }
        line(0, 18, s * 28, 15, edge, 2.6);
      }
      const turn = (elapsed * 0.52 + 0.48) % 1;
      if (!plan && turn < 0.31) {
        c.save();
        c.scale(Math.cos(Math.PI * ease(turn / 0.31)), 1);
        page(1, '#a68968', '#fffbec');
        for (let k = 0; k < 5; k++) line(5, k * 4 - 8, 21, k * 4 - 10, '#b3a290', 1);
        c.restore();
      }
      line(2, 16, 2, 22, '#e05b44', 2);
    } else if (action === 'write') {
      box(-24, -18, 49, 39, 3, '#764b38', ink);
      box(-21, -15, 43, 32, 1, '#fff6e3');
      box(-8, -20, 17, 6, 2, '#a9c6ce', ink);
      for (let k = 0; k < 4; k++) line(-15, k * 6 - 8, 15, k * 6 - 8, '#bbcbd8');
      for (let k = 0; k < 3; k++)
        line(-13, k * 6 - 10, mix(-13, 9, ease(((elapsed * 0.8 - k * 0.35) % 1) * 3)), k * 6 - 10, '#1a5174', 1.6);
    } else {
      box(-25, -17, 50, 35, 5, '#192948', '#0c142c');
      box(-21, -13, 42, 26, 2, '#14507e', '#5de7ff');
      if (action === 'scan' || action === 'repair') {
        for (let x = -13; x < 14; x += 3) line(x, -7, x, 7, '#ddf6ff', x % 2 ? 1 : 2);
        line(-17, 8 * Math.sin(elapsed * 4), 17, 8 * Math.sin(elapsed * 4), light, 2.4);
      } else {
        for (let j = 0; j < 3; j++) {
          const y = j * 7 - 8;
          box(-14, y - 1, 4, 4, 1, j < elapsed * 2 ? '#82ffe7' : '#296496');
          line(-6, y, 13 - j * 2, y, '#91d4ff', 1.6);
        }
      }
      box(-2, 14, 4, 1.4, 0.7, '#adbad5');
    }
    // In profile the supporting palm is behind the object. Only the
    // curled fingertips and thumb cross its edge, above the painted cover.
    if (arms[1].support) {
      c.save();
      c.globalAlpha *= ease((gesture - 0.45) / 0.23);
      c.translate(p.item ? 19 : carrying ? 28 : book ? 27 : 24, p.item ? 14 : carrying ? 9 : 6);
      if (p.item) c.scale(0.79, 0.78);
      c.rotate(-0.035);
      const [skin, lit, shade, border] = p.gloves
        ? ['#55536d', '#8a899e', '#38364f', '#19162e']
        : ['#ffccac', '#ffe6c9', '#d88e72', '#602c34'];
      c.beginPath();
      c.roundRect(-1, -6.4, 6.7, 15, 3.1);
      c.fillStyle = shade;
      c.fill();
      c.strokeStyle = border;
      c.lineWidth = 0.85;
      c.stroke();
      for (let k = 0; k < 4; k++) {
        const w = [10, 12, 11, 8][k],
          y = -7 + k * 3.5;
        c.save();
        c.translate(4, y);
        c.rotate((1.5 - k) * 0.085);
        c.beginPath();
        c.roundRect(-w, 0, w, 4.15, 2);
        c.fillStyle = skin;
        c.fill();
        c.strokeStyle = border;
        c.lineWidth = 0.8;
        c.stroke();
        line(-w + 1.5, 1.4, -w + 3.1, 1.4, lit, 0.95);
        line(-w + 5.5, 2.7, -w + 5, 3.4, shade, 0.55);
        c.restore();
      }
      c.restore();
    }
    c.restore();
    c.save();
    c.globalAlpha *= ease((gesture - 0.34) / 0.22);
    if (action === 'write') {
      const { tx, ty } = arms[0];
      c.lineCap = 'round';
      const dx = 23 + 3 * Math.sin(elapsed * 6);
      for (const [color, w] of [
        [ink, 3.5],
        ['#71cdf9', 1.5],
      ]) {
        c.strokeStyle = color;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(tx - 4, ty - 15);
        c.lineTo(tx + dx, ty + 6);
        c.stroke();
      }
    }
    for (const b of arms) hand(b, b === arms[0]);
    c.restore();
  }
  // Original painting coordinates in each 2172 x 724 turnaround. A cut
  // stores its pivot in the source image. Bones define a second pivot too.
  const cut = (x, y, w, h, px, py, path, ex, ey) => ({ x, y, w, h, px, py, path, ex, ey });
  function face(mouth, ...eyes) {
    const [x, y, w, h] = mouth;
    return {
      painted: true,
      eyes: eyes.map(([x, y, w, h]) => ({ x, y, w, h })),
      mouth: { x, y, w, h },
      skinColor: '#ffdfcd',
      lidLight: '#fff0e0',
      lashColor: '#28172f',
    };
  }
  const sky = {
    s: 0.435,
    heads: {
      S: [
        cut(120, 2, 240, 227, 249, 218, 'M120 0H360V217H286L271 221Q250 229 222 219L210 217H120Z'),
        face([235, 193, 27, 12], [191, 147, 43, 39], [263, 146, 43, 39]),
      ],
      SE: [
        cut(540, 0, 238, 227, 666, 216, 'M540 0H778V218H711Q691 230 654 215H540Z'),
        face([686, 191, 24, 11], [647, 144, 42, 41], [710, 146, 22, 39]),
      ],
      E: [
        cut(960, 0, 236, 228, 1080, 214, 'M960 0H1196V224H1139Q1118 224 1092 213L1048 215H960Z'),
        face([1146, 194, 10, 9], [1123, 144, 34, 41]),
      ],
      NE: [cut(1372, 0, 240, 226, 1499, 216, 'M1372 0H1612V222H1543Q1508 208 1458 216H1372Z')],
      N: [cut(1810, 0, 242, 224, 1925, 216, 'M1810 0H2052V217H1961Q1928 209 1885 217H1810Z')],
    },
    shoulder: 261,
    fly: {
      front: cut(196, 377, 108, 65, 249, 377, 'M199 385L299 386L302 397L263 420Q257 433 248 431L213 419L194 397Z'),
      back: cut(1865, 366, 118, 68, 1925, 367, 'M1869 375L1979 375L1979 396L1931 427L1917 427L1869 399Z'),
    },
    body: {
      S: cut(
        180,
        208,
        134,
        197,
        249,
        404,
        'M189 216L219 214Q248 233 280 214L310 216L298 239Q316 296 299 318L310 364L302 385L195 386L191 350L199 318L196 242Z'
      ),
      SE: cut(
        614,
        208,
        137,
        197,
        677,
        404,
        'M614 215L651 213Q687 228 725 220L717 244L735 276L741 350L731 382L625 383L648 316L636 244Z'
      ),
      E: cut(
        1036,
        209,
        127,
        197,
        1093,
        404,
        'M1043 217L1085 211L1136 219L1129 244Q1152 271 1156 365L1146 385L1058 386L1068 332L1055 244Z'
      ),
      NE: cut(
        1440,
        208,
        140,
        197,
        1496,
        404,
        'M1443 215L1519 211L1556 221L1546 248L1531 267L1531 335L1536 383L1449 384L1438 325Z'
      ),
      N: cut(
        1851,
        208,
        143,
        197,
        1924,
        404,
        'M1868 216L1926 210L1982 215L1974 246L1978 337L1985 382L1864 382L1872 323L1873 240Z'
      ),
    },
    bags: {
      SE: cut(559, 230, 102, 151, 641, 257, 'M644 234L641 276L630 370L558 381L559 242Z'),
      E: cut(986, 221, 100, 154, 1073, 255, 'M987 236L1054 231L1079 248L1056 288L1042 370H985Z'),
      NE: cut(
        1395,
        228,
        141,
        144,
        1493,
        257,
        'M1394 227L1513 239L1504 257L1523 343Q1504 375 1418 359Q1399 328 1395 273Z'
      ),
      N: cut(
        1857,
        222,
        138,
        149,
        1925,
        257,
        'M1864 263L1884 232L1927 240L1970 233L1984 273L1982 350Q1968 376 1878 361L1863 340Z'
      ),
    },
    tag: cut(264, 258, 42, 63, 281, 263, 'M274 262L287 260L292 268L297 269L304 313L272 318L266 268L274 267Z'),
    upper: cut(
      1043,
      231,
      76,
      113,
      1081,
      263,
      'M1049 270Q1054 238 1080 239Q1110 240 1114 273L1106 307L1108 326Q1076 352 1052 324L1048 294Z',
      1080,
      326
    ),
    lower: cut(
      1034,
      295,
      91,
      116,
      1080,
      322,
      'M1052 302L1103 302L1107 326Q1128 357 1111 375L1100 388L1103 405Q1080 403 1065 410L1060 388Q1033 372 1046 344Z',
      1083,
      406
    ),
    hand: cut(
      1061,
      399,
      60,
      78,
      1083,
      406,
      'M1067 408Q1080 402 1102 405Q1114 425 1114 444Q1113 455 1107 447Q1100 479 1082 466Q1065 463 1067 436Z'
    ),
    thigh: cut(
      163,
      379,
      94,
      177,
      216,
      408,
      'M198 382L250 387L248 451L235 517Q235 547 205 548Q177 546 173 521L177 487L168 479L176 429L185 424Z',
      208,
      524
    ),
    stripe: cut(
      246,
      378,
      83,
      176,
      280,
      408,
      'M248 385L299 381L312 430L321 504L316 514Q317 545 295 548Q265 550 261 525L250 451Z',
      290,
      524
    ),
    shin: cut(
      154,
      500,
      90,
      148,
      205,
      524,
      'M177 514Q209 499 235 515L233 532L227 546Q242 574 223 605L226 620L216 629L215 644L171 644L170 627L162 616L168 604Q154 573 176 539L173 522Z',
      193,
      641
    ),
    boots: {
      S: cut(133, 628, 102, 94, 192, 641, 'M133 630H235V722H133Z'),
      SE: cut(669, 625, 131, 95, 714, 641, 'M669 652L690 638L720 637L736 628Q760 633 765 654L800 678V720H669Z'),
      E: cut(
        1007,
        627,
        160,
        95,
        1059,
        641,
        'M1007 647L1058 643L1081 637L1095 629L1104 636L1114 655L1167 681V722H1007Z'
      ),
      NE: cut(
        1480,
        629,
        129,
        93,
        1521,
        642,
        'M1486 655L1500 642L1536 639L1542 631L1565 638L1571 655L1609 675V722H1486Z'
      ),
      N: cut(1811, 631, 106, 90, 1870, 643, 'M1811 632H1917V721H1811Z'),
    },
  };
  const classic = {
    s: 0.452,
    heads: {
      S: [
        cut(54, 0, 360, 315, 237, 302, 'M54 0H414V300H294Q249 320 179 300H54Z'),
        face([222, 270, 40, 14], [154, 203, 71, 59], [262, 202, 64, 59]),
      ],
      SE: [
        cut(477, 0, 353, 316, 669, 301, 'M477 0H830V305H738Q715 313 630 299H477Z'),
        face([704, 269, 30, 14], [639, 202, 70, 58], [738, 201, 34, 60]),
      ],
      E: [
        cut(904, 0, 333, 318, 1083, 302, 'M904 0H1237V313H1163L1118 303Q1088 298 1049 303H904Z'),
        face([1180, 276, 11, 11], [1130, 204, 49, 58]),
      ],
      NE: [cut(1321, 0, 345, 312, 1515, 303, 'M1321 0H1666V306H1589L1528 299L1452 305H1321Z')],
      N: [cut(1764, 0, 362, 310, 1945, 302, 'M1764 0H2126V302H2008L1953 296L1870 303H1764Z')],
    },
    shoulder: 343,
    fly: {
      front: cut(165, 426, 143, 68, 235, 428, 'M171 443L289 444L296 455L247 481L235 485L169 461Z'),
      back: cut(1875, 430, 140, 65, 1947, 436, 'M1880 445L2008 445L2008 457L1953 487L1937 487L1880 461Z'),
    },
    body: {
      S: cut(
        149,
        292,
        171,
        164,
        236,
        453,
        'M154 299L193 298Q239 318 287 298L317 302L299 325L294 391L304 424L290 449L169 445L166 415L176 371L174 326Z'
      ),
      SE: cut(
        592,
        292,
        169,
        164,
        676,
        453,
        'M593 303L635 295L691 306L744 305L730 327L751 391L735 446L623 445L634 384L610 326Z'
      ),
      E: cut(
        1033,
        291,
        135,
        165,
        1098,
        453,
        'M1038 304L1086 298L1159 311L1143 333L1164 439L1158 451L1053 446L1056 368Z'
      ),
      NE: cut(
        1432,
        290,
        167,
        164,
        1505,
        453,
        'M1448 302L1528 298L1595 308L1571 344L1557 419L1550 448L1441 449L1437 360Z'
      ),
      N: cut(
        1860,
        290,
        164,
        164,
        1944,
        453,
        'M1863 302L1935 296L2021 301L2002 336L2016 440L1984 449L1875 447L1885 341Z'
      ),
    },
    bags: {
      SE: cut(527, 310, 107, 149, 630, 343, 'M527 319L612 313L619 348L596 451L529 454Z'),
      E: cut(972, 310, 103, 151, 1074, 343, 'M973 321L1040 312L1057 331L1049 451L981 456Z'),
      NE: cut(1397, 313, 149, 145, 1501, 343, 'M1397 325L1514 316L1529 357L1537 435Q1493 463 1414 447L1399 427Z'),
      N: cut(
        1873,
        313,
        145,
        143,
        1945,
        343,
        'M1878 333L1904 316L1993 321L2012 361L2001 437L1986 450L1900 449L1881 437Z'
      ),
    },
    tag: cut(255, 336, 50, 67, 275, 343, 'M266 341L281 339L284 348L293 347L302 393L266 397L258 350L267 349Z'),
    upper: cut(
      1047,
      317,
      78,
      94,
      1084,
      345,
      'M1054 357Q1056 324 1082 324Q1114 321 1119 356L1107 395Q1087 413 1052 391Z',
      1083,
      390
    ),
    lower: cut(
      1036,
      375,
      93,
      88,
      1083,
      392,
      'M1057 382L1105 382L1113 402Q1128 427 1104 439L1106 454Q1082 446 1058 455L1057 442L1043 429L1043 414Z',
      1083,
      451
    ),
    hand: cut(
      1050,
      445,
      67,
      68,
      1082,
      450,
      'M1057 454Q1080 446 1103 454L1108 478Q1108 496 1100 489L1096 500Q1091 510 1076 505Q1054 505 1057 454Z'
    ),
    thigh: cut(
      125,
      434,
      117,
      133,
      201,
      454,
      'M173 439L237 449L229 511Q216 564 160 548L141 541L137 527L147 480L157 479Z',
      180,
      533
    ),
    stripe: cut(
      231,
      436,
      96,
      131,
      269,
      454,
      'M236 449L290 440L310 473L320 525Q320 549 282 552Q259 552 250 538L236 501Z',
      282,
      533
    ),
    shin: cut(
      122,
      515,
      98,
      110,
      174,
      538,
      'M137 554Q156 526 194 538Q206 540 207 553L212 580L206 595L196 605L194 615L140 615L128 586L130 572Z',
      166,
      607
    ),
    boots: {
      S: cut(100, 589, 113, 103, 162, 608, 'M100 598H213V692H100Z'),
      SE: cut(660, 590, 141, 101, 711, 608, 'M665 624L682 605L709 605L725 594L753 594L764 625L801 647V691H665Z'),
      E: cut(
        1000,
        595,
        151,
        99,
        1057,
        613,
        'M1003 622L1040 614L1057 609L1077 602L1097 605L1104 625L1142 650L1146 683L1123 694H1003Z'
      ),
      NE: cut(1490, 593, 145, 102, 1534, 613, 'M1492 632L1503 609L1553 610L1568 599L1589 614L1635 648V693H1493Z'),
      N: cut(1803, 597, 125, 97, 1871, 610, 'M1803 598H1928V694H1803Z'),
    },
  };
  // A small separate bone pivots in the painted hair whorl. The line at
  // the base of each tuft overlaps the crown, well above the fringe.
  function crest(x, y, seam, left, right, inner, outer) {
    const piece = cut(
      left,
      0,
      right - left,
      y + 1,
      x,
      y,
      'M' +
        left +
        ' 0H' +
        right +
        'V' +
        seam +
        'H' +
        outer +
        'L' +
        x +
        ' ' +
        y +
        'L' +
        inner +
        ' ' +
        seam +
        'H' +
        left +
        'Z'
    );
    return { piece, seam };
  }
  sky.crests = {
    S: crest(269, 67, 39, 187, 300, 249, 293),
    SE: crest(695, 65, 39, 607, 722, 673, 717),
    E: crest(1121, 65, 39, 1025, 1147, 1097, 1140),
    NE: crest(1526, 65, 37, 1433, 1552, 1499, 1547),
    N: crest(1902, 63, 37, 1875, 1987, 1879, 1929),
  };
  classic.crests = {
    S: crest(266, 73, 38, 161, 311, 237, 296),
    SE: crest(707, 77, 40, 584, 740, 670, 728),
    E: crest(1154, 70, 39, 1024, 1178, 1119, 1171),
    NE: crest(1558, 68, 39, 1430, 1590, 1527, 1581),
    N: crest(1908, 74, 39, 1878, 2013, 1885, 1942),
  };
  const designs = { sky, classic };
  function draw(
    c,
    view,
    u,
    weight,
    run,
    t,
    action,
    expression,
    envelope,
    plates,
    cycleLength,
    elapsed,
    heading,
    motion = {}
  ) {
    const pose = root.StarRig.posture(view, u, weight, run, t, action, envelope, elapsed, {
      ...motion,
      stride: cycleLength ?? motion.stride,
      heading: heading ?? motion.heading,
    });
    const { body, rear, profile, hip, rock, shoulder, spine, neckX, neckY, headTilt, arms, legs, packLag } = pose;
    const atlas = (plates.get(body.id) || plates.get('atlas')).image;
    const art = designs[body.id],
      side = view === 'E' ? 1 : view.length === 2 ? Math.SQRT1_2 : 0;
    const small = body.id === 'classic';
    const s = art.s;
    c.save();
    c.lineJoin = c.lineCap = 'round';
    function sample({ x, y, w, h, path }) {
      if (!paths.has(path)) paths.set(path, new Path2D(path));
      c.clip(paths.get(path));
      c.drawImage(atlas, x, y, w, h, x, y, w, h);
    }
    function piece(part, x, y, w = s, h = w, angle = 0) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.scale(w, h);
      c.translate(-part.px, -part.py);
      sample(part);
      c.restore();
    }
    // A sleeve retains its width when its projected endpoints converge.
    // Bone orientation stays continuous through the elbow and cuff.
    function link(part, x, y, tx, ty, width) {
      const { px, py, ex, ey } = part;
      const ratio = Math.hypot(tx - x, ty - y) / Math.hypot(ex - px, ey - py);
      c.save();
      c.translate(x, y);
      c.rotate(Math.atan2(x - tx, ty - y));
      c.scale(width, Math.max(0.04, ratio));
      c.rotate(-Math.atan2(px - ex, ey - py));
      c.translate(-px, -py);
      sample(part);
      c.restore();
    }
    function stroke(x, y, tx, ty, width, color) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(tx, ty);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    }
    function chain(x, y, jx, jy, tx, ty, r1, r2, colors) {
      function fabric(ax, ay, bx, by, r) {
        const n = r / (Math.hypot(bx - ax, by - ay) || 1);
        const dx = (by - ay) * n,
          dy = (ax - bx) * n;
        const g = c.createLinearGradient(ax - dx, ay - dy, ax + dx, ay + dy);
        colors.forEach((col, k) => g.addColorStop(k / (colors.length - 1), col));
        stroke(ax, ay, bx, by, r * 2, g);
      }
      stroke(x, y, jx, jy, r1 * 2 + 2, ink);
      stroke(jx, jy, tx, ty, r2 * 2 + 2, ink);
      fabric(jx, jy, tx, ty, r2);
      fabric(x, y, jx, jy, r1);
    }
    function rounded(x, y, w, h, r, fill, edge = ink, line = 1) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      c.fillStyle = fill;
      c.fill();
      if (edge) {
        c.strokeStyle = edge;
        c.lineWidth = line;
        c.stroke();
      }
    }
    function leg({ hx, hip, kx, ky, ax, ay, lateral, pitch, i }) {
      const pocket = i < 0,
        far = side && i > 0;
      const cuff = Math.min(0.5, 6 / Math.max(1, Math.hypot(ay - ky, ax - kx)));
      chain(hx, hip, kx, ky, mix(ax, kx, cuff), mix(ay, ky, cuff), small ? 15.7 : 13.3, small ? 13.5 : 11.4, [
        '#201c35',
        '#393954',
        '#32324b',
        '#2d2944',
        '#24223e',
      ]);
      link(art.shin, kx, ky, ax, ay, -lateral * s);
      link(pocket ? art.thigh : art.stripe, hx, hip, kx, ky, (pocket ? -1 : 1) * lateral * s);
      const shoe = art.boots[view];
      const mirror = side ? 1 : -lateral;
      const yScale = body.heel / (shoe.y + shoe.h - (small ? 7 : 9) - shoe.py);
      c.save();
      c.translate(ax, ay);
      c.rotate(pitch);
      rounded(-9.1, -5, 18.2, 11, 3, '#23223a');
      piece(shoe, 0, 0, mirror * s * (far ? 0.97 : 1), yScale);
      c.restore();
    }
    function hand(joint) {
      drawHand(c, joint, pose, run, weight, false, () => {
        const k = small ? 0.407 : 0.392;
        piece(art.hand, 0, -0.9, k * (profile ? 1 : -joint.out), k);
      });
    }
    function arm(joint) {
      const { sx, sy, ex, ey, tx, ty, out } = joint;
      const cuff = Math.min(0.65, 8 / Math.max(1, Math.hypot(tx - ex, ty - ey)));
      chain(sx, sy, ex, ey, mix(tx, ex, cuff), mix(ty, ey, cuff), 11.3, 11.2, [
        '#6b6d9b',
        '#b1afdf',
        '#fcfaff',
        '#e9e7f5',
        '#988ebf',
      ]);
      link(art.upper, sx, sy, ex, ey, -out * s);
      link(art.lower, ex, ey, tx, ty, -out * s);
      c.save();
      c.translate(tx, ty);
      c.rotate(Math.atan2(ex - tx, ty - ey));
      rounded(-8.5, -6, 17, 7, 1.9, '#242237', ink, 1);
      stroke(-6, -4, 5, -4, 0.8, '#57526a');
      c.restore();
      hand(joint);
    }
    function bag() {
      if (!art.bags[view]) return;
      const size = small ? 0.45 : 0.44;
      c.save();
      c.translate(pose.chestX, shoulder + packLag);
      c.rotate(spine * 0.76);
      if (!rear) {
        const x = -side * (small ? 25 : 20);
        rounded(x - 17, -7, 29, 52, 13, '#272640');
        rounded(x - 18, 1, 15, 34, 7, '#f1f2fc');
        rounded(x - 19, 11, 18, 8, 3, '#272641');
        rounded(x - 18, 12, 4, 6, 1, light);
      }
      piece(art.bags[view], rear ? -(view === 'NE' ? 5 : 0) : -(small ? 8 : 7), 0, size, size, -0.012 * packLag);
      c.restore();
    }
    function jacket() {
      const torso = art.body[view];
      const h = (hip - shoulder) / Math.cos(spine),
        stretch = h / (torso.py - art.shoulder);
      const waist = profile ? 18 : side ? 21 : 24;
      const span = small ? waist + 3 : waist;
      c.save();
      c.translate(rock, hip);
      c.rotate(spine);
      rounded(-span, -h - 5, span * 2, h + 6, 12, '#27263b');
      rounded(-span - 1, -h - 8, span * 2 + 2, h - 4, 11, '#d8d2ee');
      rounded(-span - 1, -17, span * 2 + 2, 10, 4, '#201f34');
      stroke(0, -h - 3, 0, -h - 17, 19, ink);
      stroke(0, -h - 3, 0, -h - 17, 16, '#f9cbb4');
      piece(torso, 0, 0, s, stretch);
      // Overlap the trousers at the moving pelvis with the painted fly.
      const cloth = art.fly[rear ? 'back' : 'front'];
      piece(cloth, 0, -11, s * (profile ? 0.73 : side ? 0.86 : 1), s);
      if (view === 'S' || view === 'SE') {
        const x = view === 'S' ? (small ? 17 : 14) : small ? 22 : 19.1;
        const y = -h + (view === 'S' ? 0 : 1);
        if (Math.abs(pose.badgeSwing) > 0.018) {
          c.save();
          c.translate(x, y);
          c.rotate(-0.13);
          rounded(-6, -0.5, 12, 22, 1, '#f6f5ff', '#282437', 1);
          stroke(-4, 0, -4, 20, 1.2, '#c1cbea');
          stroke(2, 2, 2, 17, 1, '#afb4d1');
          c.restore();
        }
        piece(art.tag, x, y, s, stretch, pose.badgeSwing);
      }
      c.restore();
    }
    for (const l of legs) {
      c.save();
      c.globalAlpha *= 0.25 * Math.exp(-0.145 * l.rise);
      c.fillStyle = '#17233c';
      c.beginPath();
      c.ellipse(l.plantX + side * 9, l.floor + l.pivotY - 0.2, 16 + side * 8, 3.3, 0, 0, tau);
      c.fill();
      c.restore();
    }
    const behind = (joint) =>
      (rear && joint.bones[2][1] > pose.chest[1]) || (!rear && !side && joint.bones[2][1] < pose.chest[1] - 3);
    const farBehind = side || behind(arms[1]);
    const nearBehind = behind(arms[0]) && (!side || (rear && !profile));
    if (farBehind) arm(arms[1]);
    if (nearBehind) arm(arms[0]);
    leg(legs[1]);
    leg(legs[0]);
    if (!rear) bag();
    jacket();
    if (rear) bag();
    if (!farBehind) arm(arms[1]);
    if (!nearBehind) arm(arms[0]);
    drawItem(c, pose, (joint, near) => (near ? arm(joint) : hand(joint)));
    const [head, face] = art.heads[view];
    const tuft = art.crests[view];
    c.save();
    c.translate(neckX, neckY + 2);
    c.rotate(headTilt);
    c.scale(s, s);
    c.translate(-head.px, -head.py);
    c.save();
    c.beginPath();
    c.rect(head.x, tuft.seam, head.w, head.h);
    c.clip();
    sample(head);
    if (face && expression) expression(face);
    c.restore();
    piece(tuft.piece, tuft.piece.px, tuft.piece.py, 1, 1, (view === 'N' ? -1 : 1) * pose.crestTilt);
    c.restore();
    if (pose.wave && arms[0].open > 0.4) hand(arms[0]);
    c.restore();
    return pose;
  }
  root.Consultant = {
    ...root.StarRig,
    get cadence() {
      return root.StarRig.cadence;
    },
    get style() {
      return root.StarRig.style;
    },
    draw,
    drawHand,
    drawItem,
  };
})(window);
