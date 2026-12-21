(function (root) {
  'use strict';
  var outline = '#433224';
  function esc(value) { return String(value || '').replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function art(id) {
    var cute = {
      starbot: '<path d="M24 29h16v15H24z" fill="#ffd369"/><path d="M27 22h10v8H27z" fill="#8de5e1"/><circle cx="29" cy="35" r="2"/><circle cx="35" cy="35" r="2"/><path d="M32 12l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#ff94bb"/>',
      mooncat: '<path d="M18 28l5-12 6 7h7l6-7 4 13v13H18z" fill="#c7b7ff"/><circle cx="27" cy="34" r="2"/><circle cx="39" cy="34" r="2"/><path d="M29 42q3 3 6 0" fill="none"/><path d="M48 26q9 5 2 13" fill="none"/>',
      capsuleduck: '<ellipse cx="32" cy="38" rx="16" ry="12" fill="#ffe28c"/><circle cx="27" cy="28" r="11" fill="#ffe28c"/><path d="M17 30l-7 3 7 3" fill="#ffae7b"/><circle cx="29" cy="26" r="1.5"/><path d="M23 47q8 3 16 0" fill="none"/>',
      bookfox: '<path d="M16 28l6-14 8 8h5l8-8 5 15v18H16z" fill="#ffae7b"/><path d="M20 39h24v10H20z" fill="#f8f3dc"/><circle cx="27" cy="31" r="2"/><circle cx="39" cy="31" r="2"/>',
      cloudtrain: '<path d="M13 35q0-11 11-11h20q8 0 8 11v9H13z" fill="#93d9ff"/><rect x="20" y="29" width="9" height="8" rx="2" fill="#f8f3dc"/><rect x="34" y="29" width="9" height="8" rx="2" fill="#f8f3dc"/><circle cx="23" cy="47" r="4"/><circle cx="43" cy="47" r="4"/><path d="M17 22q4-8 10-2q5-9 12-1q8-3 10 5" fill="#eef7ff"/>',
      streetlamp: '<path d="M32 48V22M23 22h18M26 22q0-10 6-10t6 10" fill="none"/><path d="M23 23h18v12H23z" fill="#ffc97c"/><path d="M27 35v13m10-13v13M18 50h28" fill="none"/>',
      hologram: '<path d="M20 46h24l-5-10H25z" fill="#82f0df"/><path d="M32 12l12 10-12 10-12-10z" fill="#b9a4ff"/><path d="M20 22h24v16H20z" fill="#82f0df" opacity=".55"/>',
      miniStreet: '<path d="M14 47V28l9-8 9 8V16l9-6 9 6v31z" fill="#ff93c0"/><path d="M20 33h6v7h-6zm16-7h6v7h-6zm0 14h6v7h-6z" fill="#f8f3dc"/><path d="M11 48h42" fill="none"/>',
      moleBadge: '<circle cx="32" cy="32" r="19" fill="#95e6a5"/><path d="M23 37q9-18 18 0v5H23z" fill="#a87d66"/><circle cx="28" cy="35" r="2"/><circle cx="36" cy="35" r="2"/>',
      blockBadge: '<circle cx="32" cy="32" r="19" fill="#9fc6ff"/><path d="M22 24h9v9h-9zm11 0h9v9h-9zM22 35h9v9h-9zm11 0h9v9h-9z" fill="#ffdc76"/>'
    };
    if (cute[id]) return cute[id];
    var food = {
      riceball: '<path d="M16 45q16-30 32 0z" fill="#fff7e6"/><path d="M25 37h14v8H25z" fill="#1d705f"/><path d="M28 27q4-4 8 0" fill="none" stroke="#ff9f98"/>',
      soda: '<path d="M23 16h18l2 31H21z" fill="#8de5e1"/><path d="M25 16h14v4H25z" fill="#d7fbf5"/><path d="M30 13h5v3h-5z" fill="#ffd369"/><circle cx="32" cy="31" r="4" fill="#fff" opacity=".7"/><circle cx="37" cy="39" r="2" fill="#fff"/>',
      milk: '<path d="M21 20l8-7h10l4 7v28H21z" fill="#f8f3dc"/><path d="M21 20h22l-5 7H26z" fill="#b9d9ff"/><path d="M27 31h10v11H27z" fill="#ffd6df"/><path d="M30 34h4" fill="none"/>',
      coffee: '<path d="M19 25h24v20H19z" fill="#bd8a70"/><path d="M43 30h5q5 0 5 6t-5 6h-5" fill="#ffcfb3"/><path d="M22 24q3-7 6 0m3 0q3-8 6 0m-13 0h16" fill="none"/>',
      bento: '<rect x="15" y="22" width="34" height="24" rx="4" fill="#ffc98e"/><path d="M15 29h34M31 22v24" fill="none"/><path d="M20 25h7m7 0h10" fill="none" stroke="#fff7e6"/><path d="M37 34l7 4-7 4z" fill="#ff9f98"/>',
      ramen: '<path d="M17 32h30q-2 16-15 16T17 32z" fill="#ffd477"/><path d="M18 32h28" fill="none"/><path d="M23 28q3-5 6 0q3-5 6 0q3-5 6 0" fill="none" stroke="#fff3cc"/><path d="M39 15l-8 15m13-13l-8 15" fill="none"/>',
      sandwich: '<path d="M17 43l15-25 15 25z" fill="#f7d38d"/><path d="M21 39h22" stroke="#8bd49d"/><path d="M25 32h14" stroke="#ff9f98"/><path d="M29 25h6" stroke="#fff7e6"/>',
      pudding: '<path d="M22 29h20l-3 17H25z" fill="#ffe18e"/><path d="M20 29q1-11 12-11t12 11z" fill="#c98a55"/><path d="M26 34v8m6-8v8m6-8v8" fill="none" stroke="#fff3cc"/>',
      croissant: '<path d="M17 38q5-17 15-8q10-9 15 8q-7 11-15 5q-8 6-15-5z" fill="#f4c56c"/><path d="M22 29q3 10 8 13m2-14q0 10 4 14m2-13q-1 8-4 13" fill="none" stroke="#fff0be"/>',
      juice: '<path d="M25 17h14l-2 7 4 23H23l4-23z" fill="#ff9f98"/><path d="M27 14h10v3H27z" fill="#ffd369"/><path d="M29 29h6v12h-6z" fill="#fff1ec"/><path d="M36 13l8-6" fill="none" stroke="#82c98c"/>',
      water: '<path d="M25 17h14l-2 7 3 23H24l3-23z" fill="#94cfff" opacity=".75"/><path d="M27 13h10v4H27z" fill="#5d9ce5"/><path d="M27 33q5-5 10 0v8q-5 4-10 0z" fill="#eaf8ff" opacity=".8"/>',
      icecream: '<path d="M27 38h10l-5 14z" fill="#e8b66b"/><path d="M26 38q-6-5 0-11q0-9 7-9t7 9q6 6 0 11z" fill="#b9a4ff"/><path d="M32 18v-5m0 5l-4-3m4 3l4-3" fill="none"/><path d="M29 43h6m-7 4h8" fill="none" stroke="#fff0be"/>'
    };
    return food[id] || '<circle cx="32" cy="32" r="15" fill="#d9e8ff"/>';
  }
  function svg(id, size) { size = Number(size) || 64; return '<svg xmlns="http://www.w3.org/2000/svg" width="' + esc(size) + '" height="' + esc(size) + '" viewBox="0 0 64 64" role="img" aria-label="' + esc(id) + '"><ellipse cx="32" cy="52" rx="16" ry="4" fill="#433224" opacity=".15"/><g stroke="' + outline + '" stroke-width="2.9" stroke-linejoin="round" stroke-linecap="round">' + art(id) + '</g></svg>'; }
  // Both the canvas shelves and the DOM inventory use the same painted objects.
  // Bounds are in source pixels, including padding for filtering at fractional zoom.
  const sheets = {
    cafe: [
      ['riceball', 35, 35, 315, 307], ['soda', 440, 20, 208, 330],
      ['milk', 798, 23, 216, 326], ['coffee', 1114, 53, 312, 284],
      ['bento', 12, 383, 346, 321], ['ramen', 371, 375, 345, 319],
      ['sandwich', 729, 385, 344, 306], ['pudding', 1091, 370, 345, 326],
      ['croissant', 35, 775, 325, 282], ['juice', 427, 723, 224, 347],
      ['water', 804, 721, 188, 354], ['icecream', 1146, 727, 221, 349],
    ],
    treasures: [
      ['starbot', 44, 1, 308, 340], ['mooncat', 387, 14, 325, 329],
      ['capsuleduck', 771, 12, 276, 325], ['bookfox', 1114, 16, 298, 321],
      ['cloudtrain', 5, 421, 354, 244], ['streetlamp', 440, 349, 215, 351],
      ['hologram', 756, 368, 279, 320], ['miniStreet', 1082, 337, 360, 360],
      ['moleBadge', 21, 723, 321, 333], ['blockBadge', 384, 723, 315, 330],
      ['soup', 723, 720, 335, 325], ['trophy', 1095, 709, 343, 356],
    ],
  };
  const objects = new Map();
  async function load(read) {
    await Promise.all(Object.entries(sheets).map(async ([sheet, cells]) => {
      const src = 'assets/v17/life/' + sheet + '-v110.png';
      let image;
      try { image = await read(src); }
      catch { return; } // The inline SVG set also works offline without the large atlases.
      for (const [id, x, y, w, h] of cells) objects.set(id, {image, src, x, y, w, h});
    }));
  }
  function sticker(id, size = 64) {
    if (!objects.has(id)) return svg(id, size);
    const {src, x, y, w, h} = objects.get(id);
    return `<svg aria-hidden="true" width="${Number(size)}" height="${Number(size)}" viewBox="${x} ${y} ${w} ${h}" overflow="hidden"><svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}" overflow="hidden"><image href="${src}" width="1448" height="1086"/></svg></svg>`;
  }
  function draw(c, id, x, baseY, maxW, maxH) {
    if(!objects.has(id)) return false;
    const {image, x:sx, y:sy, w, h} = objects.get(id);
    const scale = Math.min(maxW / w, maxH / h);
    c.drawImage(image, sx, sy, w, h, x - w*scale/2, baseY - h*scale, w*scale, h*scale);
    return true;
  }
  root.LifeIcons = { svg, load, draw, sticker, has: id => objects.has(id) };
})(typeof window !== 'undefined' ? window : globalThis);
