// Artist landmarks on paired original turnarounds, in source pixels.
// A garment's hem is independent of its wearer's hip and knee pivots.
(function (root) {
  'use strict';
  const profiles = {};
  const order = ['S', 'SE', 'E', 'NE', 'N'];
  const tau = 2 * Math.PI;
  // heights: hair, chin, shoulder, pelvis, hem, knee, ankle, sole
  // arm: outside shoulder, elbow, cuff, fingertips, three half widths
  // leg: hip, knee, ankle centres, thigh and shin half widths
  function define(id, sheet, label, accent, centres, heights, body, arm, leg, boots, eyes, details = {}) {
    const [top, chin, shoulder, hip, hem, knee, ankle, sole] = heights;
    const [span, waist, seat] = body;
    profiles[id] = {
      id,
      sheet,
      label,
      accent,
      centres,
      top,
      chin,
      shoulder,
      hip,
      hem,
      knee,
      ankle,
      sole,
      span,
      waist,
      seat,
      arm,
      leg,
      boots,
      eyes,
      scale: 301 / (sole - top),
      ...details,
    };
    // Keep the neighbouring profile out of the square avatar for long hair.
    profiles[id].portrait = {
      x: details.neck?.[1] ?? centres[1],
      y: top,
      size: Math.min(244, (chin - top) * 1.43),
    };
  }
  // Each record is calibrated in pixels on a paired 1536 × 1024 sheet.
  // Eye anchors are vertical centre, front, three-quarter and side.
  define(
    'xiaolan',
    'leads',
    '小岚',
    '#37acb4',
    [204, 504, 790, 1066, 1344],
    [15, 179, 205, 293, 307, 365, 446, 497],
    [49, 41, 46],
    [158, 204, 143, 248, 134, 295, 132, 342, 17, 21, 15],
    [181, 172, 158, 26, 26],
    [156, 530, 758, 1080, 1306],
    [129, 205, 523, 830],
    { eyeGap: 54, eye3: 48, glasses: true, sleeve: '#cfdcea', neck: [204, 499, 784, 1064, 1343] }
  );
  define(
    'guyan',
    'leads',
    '顾言',
    '#9873ce',
    [202, 502, 787, 1064, 1345],
    [514, 679, 706, 807, 847, 881, 967, 1011],
    [55, 43, 56],
    [157, 710, 141, 754, 127, 811, 128, 856, 19, 21, 18],
    [178, 170, 160, 26, 25],
    [156, 530, 757, 1084, 1304],
    [627, 204, 522, 816],
    { eyeGap: 55, eye3: 46, glasses: true, tail: 1, sleeve: '#46364d', neck: [204, 494, 781, 1060, 1344] }
  );
  define(
    'linche',
    'patrol',
    '林澈',
    '#738adc',
    [203, 520, 811, 1098, 1366],
    [6, 198, 224, 316, 334, 383, 449, 503],
    [52, 44, 50],
    [162, 222, 140, 267, 124, 319, 123, 365, 18, 19, 15],
    [176, 166, 157, 26, 24],
    [155, 542, 781, 1111, 1322],
    [153, 204, 538, 847],
    { eyeGap: 52, eye3: 43, gloves: true, pony: true, neck: [201, 520, 806, 1096, 1366], sleeve: '#3a354f' }
  );
  define(
    'xuan',
    'patrol',
    '许安',
    '#4ba69e',
    [194, 510, 790, 1050, 1352],
    [514, 677, 704, 806, 868, 888, 974, 1013],
    [54, 46, 62],
    [150, 708, 136, 755, 123, 803, 120, 856, 18, 21, 15],
    [173, 163, 156, 24, 23],
    [155, 531, 760, 1069, 1315],
    [630, 194, 530, 827],
    { tail: 1, eyeGap: 54, eye3: 42, sleeve: '#cbc7dd', neck: [194, 501, 780, 1050, 1352] }
  );
  define(
    'xiaomai',
    'field',
    '小麦',
    '#e89735',
    [192, 495, 773, 1060, 1351],
    [5, 194, 222, 318, 333, 385, 454, 504],
    [56, 45, 51],
    [147, 229, 126, 273, 114, 323, 114, 369, 20, 22, 15],
    [166, 157, 150, 28, 29],
    [144, 514, 760, 1085, 1311],
    [146, 192, 517, 809],
    { eyeGap: 57, eye3: 48, sleeve: '#d58438', neck: [190, 493, 774, 1056, 1351] }
  );
  define(
    'ahe',
    'field',
    '阿禾',
    '#59946d',
    [187, 498, 783, 1063, 1354],
    [520, 684, 712, 810, 824, 881, 955, 1018],
    [51, 40, 50],
    [149, 715, 127, 765, 114, 813, 113, 862, 17, 21, 14],
    [164, 156, 150, 24, 23],
    [149, 506, 751, 1081, 1318],
    [634, 190, 517, 804],
    { eyeGap: 57, eye3: 46, braid: true, sleeve: '#e2d9c8', neck: [188, 496, 780, 1061, 1354] }
  );
  define(
    'mom',
    'family',
    '妈妈',
    '#ca736d',
    [197, 504, 780, 1049, 1350],
    [8, 186, 211, 290, 354, 376, 455, 498],
    [52, 42, 53],
    [159, 213, 145, 258, 133, 307, 129, 356, 18, 24, 12],
    [177, 169, 165, 23, 22],
    [164, 519, 758, 1067, 1316],
    [142, 196, 533, 825],
    { tail: 1, eyeGap: 51, eye3: 41, trouser: '#563449', sleeve: '#dc8d86', neck: [196, 498, 773, 1041, 1349] }
  );
  define(
    'luo',
    'family',
    '罗叔',
    '#617861',
    [202, 502, 775, 1053, 1352],
    [514, 684, 713, 816, 891, 895, 979, 1017],
    [63, 50, 68],
    [151, 717, 134, 769, 124, 817, 122, 875, 21, 23, 17],
    [176, 165, 159, 27, 27],
    [152, 523, 752, 1060, 1313],
    [623, 202, 534, 822],
    { tail: 1, eyeGap: 54, eye3: 40, trouser: '#46333b', sleeve: '#e7d9cf', neck: [202, 497, 772, 1051, 1350] }
  );
  define(
    'granny',
    'garden',
    '叶婆婆',
    '#729570',
    [196, 497, 777, 1052, 1343],
    [6, 176, 199, 286, 326, 365, 443, 493],
    [53, 45, 56],
    [158, 207, 139, 248, 127, 303, 122, 346, 18, 21, 14],
    [169, 164, 154, 28, 36],
    [151, 508, 751, 1062, 1305],
    [128, 197, 520, 817],
    {
      tail: 1,
      eyeGap: 50,
      eye3: 40,
      glasses: true,
      trouser: '#364440',
      sleeve: '#dbd3b3',
      neck: [196, 494, 775, 1047, 1341],
    }
  );
  define(
    'atuo',
    'garden',
    '阿拓',
    '#da7139',
    [191, 492, 770, 1041, 1340],
    [515, 675, 703, 807, 828, 880, 956, 1013],
    [56, 47, 52],
    [148, 710, 130, 751, 118, 797, 118, 843, 19, 22, 16],
    [165, 156, 146, 28, 26],
    [144, 515, 746, 1069, 1305],
    [627, 195, 516, 803],
    { eyeGap: 52, eye3: 40, trouser: '#332e41', sleeve: '#454365', neck: [193, 489, 773, 1040, 1340] }
  );
  define(
    'suke',
    'cafe',
    '苏珂',
    '#a170c6',
    [200, 505, 787, 1051, 1343],
    [8, 170, 202, 301, 317, 376, 451, 500],
    [55, 43, 50],
    [151, 210, 133, 266, 121, 315, 119, 356, 19, 23, 16],
    [172, 161, 155, 28, 34],
    [155, 521, 751, 1067, 1305],
    [121, 201, 525, 823],
    { eyeGap: 55, eye3: 43, trouser: '#383348', sleeve: '#685186', neck: [198, 497, 783, 1048, 1343] }
  );
  define(
    'tang',
    'cafe',
    '老唐',
    '#d69f59',
    [200, 505, 787, 1057, 1347],
    [517, 680, 705, 799, 814, 886, 982, 1017],
    [43, 32, 47],
    [160, 712, 140, 756, 136, 804, 132, 848, 16, 23, 14],
    [175, 165, 158, 26, 34],
    [158, 512, 757, 1060, 1302],
    [631, 200, 523, 821],
    { eyeGap: 55, eye3: 42, sleeve: '#e8cec2', bow: true, neck: [199, 493, 777, 1055, 1346] }
  );
  // Left edge, ankle and toe on the near shoe of every oblique plate.
  // In side view both shoes overlap in the source, so the front outline
  // must be cut free of the second toe at the ankle.
  const boots = {
    xiaolan: [426, 460, 504, 725, 755, 834, 1049, 1080, 1145],
    guyan: [426, 458, 506, 727, 755, 834, 1043, 1075, 1141],
    linche: [441, 473, 508, 752, 779, 845, 1083, 1110, 1172],
    xuan: [432, 461, 508, 730, 755, 830, 1041, 1070, 1138],
    xiaomai: [415, 449, 487, 725, 752, 828, 1048, 1078, 1142],
    ahe: [418, 448, 487, 726, 749, 822, 1049, 1078, 1135],
    mom: [444, 472, 507, 736, 762, 817, 1041, 1067, 1117],
    luo: [432, 460, 507, 718, 746, 818, 1033, 1063, 1127],
    granny: [432, 455, 494, 729, 752, 807, 1041, 1066, 1117],
    atuo: [418, 450, 498, 716, 744, 816, 1032, 1061, 1125],
    suke: [427, 462, 513, 721, 750, 833, 1037, 1068, 1136],
    tang: [425, 454, 509, 720, 751, 834, 1045, 1074, 1143],
  };
  function polygon(c, points) {
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.closePath();
  }
  // Every piece uses an authored pivot. Clip inside the silhouette instead
  // of sampling adjacent views, especially when the elbow leaves the body.
  function paint(c, image, profile, view, pose, motion, expression) {
    const { u, weight, run, t } = motion;
    const {
      rear,
      profile: sideOn,
      rock,
      hip,
      spine,
      shoulder,
      headTilt,
      neckX,
      arms,
      legs,
      breath,
      propX,
      propY,
      hold,
      gesture,
      carrying,
    } = pose;
    const d = profile,
      idx = order.indexOf(view),
      mid = d.centres[idx],
      a = d.scale;
    const side = sideOn ? 1 : view.length === 2 ? Math.SQRT1_2 : 0;
    const time = t + mid / 70;
    const bob = weight * Math.cos(u * tau - 0.6);
    const cut = (x, y, w, h) => c.drawImage(image, x, y, w, h, x, y, w, h);
    function rect(u, v, w, h, fill, stroke, r = 3) {
      c.beginPath();
      c.roundRect(u, v, w, h, r);
      c.fillStyle = fill;
      c.fill();
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = 1.4;
        c.stroke();
      }
    }
    function piece(src, dest, flip = 1, along = 0.15) {
      const [x, y, ex, ey, w, h] = src,
        [vx, vy, wx, wy] = dest;
      const length = Math.hypot(ex - x, ey - y),
        height = Math.hypot(wx - vx, wy - vy);
      const angle = Math.atan2(x - ex, ey - y);
      const r = length * along;
      c.save();
      c.translate(vx, vy);
      c.rotate(Math.atan2(vx - wx, wy - vy));
      c.scale(flip * a, height / length);
      c.beginPath();
      c.moveTo(-w, 0);
      c.quadraticCurveTo(-w, -r * 1.7, 0, -r);
      c.quadraticCurveTo(w, -r * 1.5, w, 0);
      c.lineTo(h, length);
      c.quadraticCurveTo(0, length + r, -h, length);
      c.closePath();
      c.clip();
      c.rotate(-angle);
      c.translate(-x, -y);
      const edge = Math.max(w, h) + r + 1;
      cut(
        Math.min(x, ex) - edge,
        Math.min(y, ey) - r - 5,
        Math.abs(x - ex) + 2 * edge,
        Math.abs(y - ey) + r * 2 + 10
      );
      c.restore();
    }
    function under(x, y, tx, ty, width, fill) {
      c.strokeStyle = fill;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(tx, ty);
      c.stroke();
    }
    function leg(l) {
      const { hx, hip, kx, ky, ax, ay, lateral, pitch } = l;
      const [tx, mx, bx, tw, sw] = d.leg;
      const tone = d.trouser || '#25243a';
      under(hx, hip, kx, ky, tw * a * 1.58, tone);
      under(kx, ky, ax + (kx - ax) * 0.19, ay + (ky - ay) * 0.19, Math.min(sw, 25) * a * 1.48, tone);
      piece(
        [mx, Math.max(d.tail ? d.hem + 6 : d.knee, d.knee), bx, d.ankle, Math.min(sw, tw) + 1, sw],
        [kx, ky, ax, ay],
        -lateral
      );
      // No coat tails on the rotating thigh. The overlap comes from the
      // trouser fabric below the coat, filled to the moving hip socket.
      if (d.tail) {
        const y = Math.max(d.hip, d.hem + 2, d.knee - 34);
        piece([mx, y, mx, Math.min(d.ankle - 21, y + 39), tw - 3, tw - 3], [hx, hip, kx, ky], -lateral, 0.015);
      } else {
        piece(
          [tx, d.hip + (d.braid ? 9 : 0), mx, d.knee, tw, Math.min(tw + 1, sw + 1)],
          [hx, hip, kx, ky],
          -lateral
        );
      }
      const flat = view === 'N' || view === 'S';
      const shoe = boots[d.id];
      const i = (idx - 1) * 3;
      const center = flat ? d.boots[idx] : shoe[i + 1];
      const left = flat ? center - 37 : shoe[i],
        right = flat ? center + 34 : shoe[i + 2];
      const h = d.sole - d.ankle,
        ankle = d.ankle;
      c.save();
      c.translate(ax, ay);
      c.rotate(pitch);
      c.scale((flat ? -lateral : 1) * a, pose.body.heel / h);
      c.translate(-center, -ankle);
      const inner = flat ? right : Math.min(right - 1, center + (sideOn ? 19 : 25));
      const heel = flat ? left : Math.max(left, center - 23);
      polygon(c, [
        heel,
        ankle - 8,
        inner,
        ankle - 8,
        inner + 2,
        ankle + h * 0.12,
        right - (flat ? 0 : 12),
        ankle + h * (flat ? 0.4 : 0.38),
        right,
        ankle + h * 0.57,
        right,
        d.sole + 2,
        left,
        d.sole + 2,
        left,
        ankle + h * 0.39,
      ]);
      c.clip();
      cut(left, ankle - 8, right - left, h + 10);
      c.restore();
    }
    function hand(b) {
      const [, , , , wx, wy, fx, fy] = d.arm;
      root.Consultant.drawHand(c, b, pose, run, weight, d.gloves, () => {
        piece([wx, wy, fx, fy, d.arm[10] + 1, d.arm[10] + 2], [0, -1, 0, 24], -b.out, 0.09);
      });
    }
    function arm(b) {
      let [sx, sy, ex, ey, wx, wy, , , w1, w2, w3] = d.arm;
      if (d.braid) {
        sx = 233;
        sy = 719;
        ex = 246;
        ey = 763;
        wx = 260;
        wy = 813;
      }
      const shoulderRoot = pose.chestX;
      if (!sideOn)
        under(b.sx, b.sy, shoulderRoot + (b.sx - shoulderRoot) * 0.62, shoulder + 1, 11, d.sleeve || '#424157');
      const tone = d.sleeve || '#3f4155';
      under(b.sx, b.sy, b.ex, b.ey, w1 * a * 1.8, '#211d36');
      under(b.sx, b.sy, b.ex, b.ey, w1 * a * 1.57, tone);
      under(b.ex, b.ey, b.tx, b.ty, w3 * a * 1.45, tone);
      const flip = d.braid ? b.out : -b.out;
      const width = d.pony ? 0.81 : 1;
      piece([sx, sy, ex, ey, w1 * width, w2 * width], [b.sx, b.sy, b.ex, b.ey], flip, 0.23);
      piece([ex, ey, wx, wy, w2 * width + 1, w3 + 1], [b.ex, b.ey, b.tx, b.ty], flip, 0.14);
      hand(b);
    }
    function torso() {
      c.save();
      c.translate(rock, hip);
      c.rotate(spine);
      const scaleY = (hip - shoulder) / Math.cos(spine) / (d.hip - d.shoulder);
      const span = d.span * (sideOn ? 0.69 : side ? 0.92 : 1);
      const waist = d.waist * (sideOn ? 0.76 : 0.98);
      const seat = d.seat * (sideOn ? 0.72 : side ? 0.88 : 0.98);
      const belt = d.hip - (d.hip - d.shoulder) * 0.32;
      const collar = d.chin - 2;
      const taper = d.tail ? 0.96 : 0.91;
      const halfHem = d.tail ? seat : seat * 0.91;
      // Small alternating follow-through on a loose coat, keeping the
      // belt on the pelvis. It always drops over the upper trouser edge.
      const flared = d.tail
        ? Math.max(-9, Math.min(9, weight * (5 + pose.jog * 3) * Math.sin(u * tau - 0.5))) - 4 * side * weight
        : 0;
      under(0, -(hip - shoulder), 0, -14, 27, d.sleeve || '#444260');
      c.scale(a, scaleY);
      c.translate(-mid, -d.hip);
      c.beginPath();
      c.moveTo(mid - 24, collar);
      c.lineTo(mid + 24, collar);
      c.quadraticCurveTo(mid + span + 3, d.shoulder - 8, mid + span, d.shoulder + 13);
      c.lineTo(mid + waist, belt);
      c.lineTo(mid + seat * taper, d.hip);
      c.quadraticCurveTo(mid + halfHem + flared, d.hem, mid + halfHem + flared - 5, d.hem);
      c.lineTo(mid - halfHem + flared + 5, d.hem);
      c.quadraticCurveTo(mid - halfHem + flared, d.hem, mid - seat * taper, d.hip);
      c.lineTo(mid - waist, belt);
      c.lineTo(mid - span, d.shoulder + 12);
      c.quadraticCurveTo(mid - span - 3, d.shoulder - 8, mid - 24, collar);
      c.closePath();
      c.clip();
      cut(mid - 70, collar - 1, 140, d.hem - collar + 2);
      if (d.braid && view === 'S') {
        c.drawImage(image, 211, 703, 23, 63, 145, 704, 25, 66);
      }
      if (sideOn || view === 'NE' || view === 'SE') {
        // Paint the torso beneath the turned sleeve with the cloth from
        // the back of its own jacket, keeping the zipper and badge clear.
        const x = d.centres[4],
          w = d.id === 'linche' ? 35 : 41;
        const lower = d.hem - 1;
        const start = d.shoulder + 9;
        const left = view === 'NE' ? mid + 11 : sideOn ? mid - 43 : mid - 56;
        const target = sideOn ? 54 : view === 'NE' ? 52 : 33;
        c.drawImage(image, x - w * 0.7, start, w * 0.95, lower - start, left, start, target, lower - start);
      }
      c.restore();
    }
    function head() {
      const x = d.neck?.[idx] ?? mid,
        y = d.chin;
      c.save();
      c.translate(neckX - side, pose.neckY + 1.5);
      c.rotate(headTilt);
      c.scale(a, a);
      c.translate(-x, -y);
      const h = y - d.top;
      const extra = d.bow ? 19 : d.id === 'mom' ? 15 : d.braid ? 16 : 4;
      const edge = d.pony ? 111 : 132;
      const jaw = d.id === 'suke' ? 0 : 3;
      polygon(c, [
        x - edge,
        d.top - 2,
        x + 122,
        d.top - 2,
        x + 122,
        y + extra - 4,
        x + 67,
        y + extra - 2,
        x + 42,
        y + jaw,
        x - 33,
        y + 2,
        x - 53,
        y + extra - 3,
        x - edge,
        y + (d.pony ? -49 : extra),
      ]);
      c.clip();
      cut(x - edge, d.top - 2, edge + 124, h + extra + 9);
      if (!rear && expression) {
        const [ey, front, three, p] = d.eyes,
          eyes = [];
        const gap = (side ? d.eye3 : d.eyeGap) / 2;
        const adjust = d.braid && side ? 4 : d.id === 'suke' ? -2 : 0;
        const eye = (cx, r) => eyes.push({ x: cx - r, y: ey - 16 + adjust, w: 2 * r, h: 31 });
        if (sideOn) eye(p, 13);
        else if (side) {
          eye(three - gap, 18);
          eye(three + gap, 12);
        } else {
          eye(front - gap, 18);
          eye(front + gap, 18);
        }
        const mouth =
          sideOn || ['atuo', 'granny', 'luo', 'suke'].includes(d.id)
            ? null
            : { x: side ? three - 4 : front - 12, y: ey + 18, w: side ? 21 : 24, h: 9 };
        expression({ painted: true, eyes, mouth, skinColor: '#ffddc8', lidLight: '#ffead8', lashColor: '#341d35' });
      }
      c.restore();
    }
    // The tie follows the skull, but the end of a high ponytail lags the
    // step. It is drawn behind the shoulder unless the back faces camera.
    function tail() {
      const wind = weight * (0.068 + 0.035 * pose.jog);
      if (d.pony) {
        // The ponytail is always tied to the same blue band, including
        // at the five view cuts. Isolate just the locks below the tie.
        const anchor = [157, 431, 723, 1010, 1352][idx];
        const px = (anchor - d.neck[idx]) * a;
        c.save();
        c.translate(neckX - side, pose.neckY + 1.5);
        c.rotate(headTilt);
        c.translate(px, (45 - d.chin) * a);
        c.rotate(0.033 * Math.sin(3.4 * time) + 0.085 * bob + wind);
        c.scale(a, a);
        c.translate(-anchor, -45);
        const contour = [
          [46, 6, 147, 6, 154, 57, 123, 115, 124, 167, 155, 192, 145, 217, 113, 235, 127, 289, 44, 289],
          [340, 4, 437, 5, 434, 62, 431, 99, 448, 162, 453, 182, 458, 222, 443, 257, 453, 286, 337, 286],
          [639, 4, 733, 4, 732, 76, 755, 154, 755, 213, 761, 285, 638, 285],
          [926, 4, 1016, 4, 1014, 66, 1038, 159, 1040, 225, 1039, 285, 924, 285],
          [1260, 5, 1381, 5, 1387, 54, 1386, 136, 1364, 205, 1316, 271, 1267, 279],
        ][idx];
        polygon(c, contour);
        c.clip();
        cut(anchor - 111, 2, 157, 287);
        c.restore();
      }
      if (d.braid && !rear) {
        const base = [144, 470, 788][idx];
        const off = (base - d.neck[idx]) * a;
        c.save();
        c.translate(neckX + off, pose.neckY - 4);
        c.rotate(headTilt + 0.09 * bob + 0.04 * Math.sin(3 * time));
        c.scale(a, a);
        c.translate(-base, -677);
        polygon(c, [base - 20, 670, base + 15, 671, base + 27, 722, base + 29, 748, base + 10, 759, base - 6, 736]);
        c.clip();
        cut(base - 24, 664, 64, 100);
        c.restore();
      }
    }
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const l of legs) {
      c.save();
      c.globalAlpha *= 0.24 * Math.exp(-l.rise / 8);
      c.fillStyle = '#11223e';
      c.beginPath();
      c.ellipse(l.plantX + side * 6, l.floor + l.pivotY, 17, 3, 0, 0, tau);
      c.fill();
      c.restore();
    }
    const farBehind = side || rear;
    const nearBehind = view === 'N' && arms[0].bones[2][1] > pose.chest[1];
    if (farBehind) arm(arms[1]);
    if (nearBehind) arm(arms[0]);
    if (!rear && d.pony) tail();
    leg(legs[1]);
    leg(legs[0]);
    rect(rock - 15, hip - 17, 30, 23, d.trouser || '#292b43', null, 7);
    torso();
    if (!farBehind) arm(arms[1]);
    if (!nearBehind) arm(arms[0]);
    pose.gloves = d.gloves;
    root.Consultant.drawItem(c, pose, (joint, near) => (near ? arm(joint) : hand(joint)));
    head();
    if (rear || d.braid) tail();
    if (pose.wave && arms[0].open > 0.4 && !rear) hand(arms[0]);
    c.restore();
  }
  root.TeamArt = { profiles, paint };
})(window);
