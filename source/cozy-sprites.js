(function (root) {
  'use strict';

  var INK = '#071323';

  function esc(v) {
    return String(v || '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var ART = {
    companions:
      '<path d="M34 46v-4c0-8 4-13 10-13s14 8 14 15v3l-18 2" fill="#988afe" stroke-width="3"/>' +
      '<circle cx="43" cy="22" r="9" fill="#bdacff" stroke-width="3"/>' +
      '<path d="M6 50v-4c0-9 8-16 18-16s18 7 18 16v4c-9 5-29 5-36 0Z" fill="#27d5e5" stroke-width="3.5"/>' +
      '<circle cx="24" cy="21" r="12" fill="#a1f7fa" stroke-width="3.5"/>' +
      '<path d="M15 40q8-6 16-2" stroke="#e5ffff" fill="none" stroke-width="3"/>',
    // HUD & Mode Icons (NEXUS HUD)
    aiCore:
      '<circle cx="32" cy="32" r="24" fill="#8b5cf6" opacity=".26" stroke="none"/>' +
      '<circle cx="32" cy="32" r="21" fill="#151c38" stroke="#00e5ff" stroke-dasharray="23 4"/>' +
      '<path d="M32 12l14 18-14 22-14-22z" fill="#8b5cf6" stroke="#b0f7ff"/>' +
      '<path d="M32 12l5 18-5 22-5-22z" fill="#00e5ff" stroke="none"/>' +
      '<path d="M18 30h28" stroke="#eef6ff" stroke-width="1.4"/>',

    recenter:
      '<circle cx="32" cy="32" r="16" fill="#12253a" stroke="#00e5ff" stroke-width="3"/>' +
      '<path d="M32 8v12m0 24v12M8 32h12m24 0h12" fill="none" stroke="#b6f5ff" stroke-width="3"/>' +
      '<circle cx="32" cy="32" r="4" fill="#8b5cf6" stroke="none"/>',

    satchel:
      '<ellipse cx="32" cy="54" rx="18" ry="4" fill="#071323" opacity=".16" stroke="none"/>' +
      '<path d="M22 18c0-6 4.5-10 10-10s10 4 10 10" fill="none" stroke-width="3.5"/>' +
      '<rect x="13" y="18" width="38" height="33" rx="11" fill="#42759a"/>' +
      '<path d="M13 28c0-5.5 4.5-10 10-10h18c5.5 0 10 4.5 10 10v4c-8 4-30 4-38 0z" fill="#00e5ff"/>' +
      '<rect x="20" y="20" width="5" height="28" rx="2" fill="#42759a"/>' +
      '<rect x="39" y="20" width="5" height="28" rx="2" fill="#42759a"/>' +
      '<rect x="27" y="28" width="10" height="9" rx="3" fill="#00e5ff"/>' +
      '<circle cx="32" cy="32.5" r="1.6" fill="#071323" stroke="none"/>',

    book:
      '<ellipse cx="32" cy="54" rx="19" ry="4" fill="#071323" opacity=".15" stroke="none"/>' +
      '<path d="M11 17c7-3 15-2 21 2 6-4 14-5 21-2v31c-7-3-15-2-21 2-6-4-14-5-21-2z" fill="#10b981"/>' +
      '<path d="M14 15c6-3 13-2 18 2 5-4 12-5 18-2v29c-6-3-13-2-18 2-5-4-12-5-18-2z" fill="#dcefff"/>' +
      '<path d="M32 17v29" fill="none"/>' +
      '<path d="M19 23h9m-9 6h8m-8 6h6m14-12h9m-9 6h8" fill="none" stroke="#42759a" stroke-width="2.2"/>' +
      '<path d="M39 15v13l3.5-2.5L46 28V15z" fill="#b49aff"/>',

    coin:
      '<circle cx="32" cy="33" r="22" fill="#42759a"/>' +
      '<circle cx="32" cy="31" r="21" fill="#f59e0b"/>' +
      '<circle cx="32" cy="31" r="15.5" fill="#ffdc78"/>' +
      '<path d="M32 19l3.6 7.8 8.4 1-6.2 5.6 1.6 8.3L32 37.5l-7.4 4.2 1.6-8.3-6.2-5.6 8.4-1z" fill="#42759a"/>' +
      '<path d="M21 20c3-4 8-6 13-5" fill="none" stroke="#dcefff" stroke-width="2.6"/>',

    energy:
      '<circle cx="32" cy="32" r="21" fill="#10b981"/>' +
      '<path d="M35 13L20 34h11l-3 17 16-22H33z" fill="#00e5ff"/>',

    mood:
      '<circle cx="32" cy="32" r="21" fill="#b49aff"/>' +
      '<path d="M32 47c-11-7.5-16-13.5-16-20 0-5 4-9 8.8-9 3.1 0 5.6 1.6 7.2 4.1 1.6-2.5 4.1-4.1 7.2-4.1 4.8 0 8.8 4 8.8 9 0 6.5-5 12.5-16 20z" fill="#00e5ff"/>',

    quest:
      '<ellipse cx="32" cy="55" rx="14" ry="3.5" fill="#071323" opacity=".16" stroke="none"/>' +
      '<path d="M32 10c7 8 15 15 15 25a15 15 0 0 1-30 0c0-8 5-14 9-20 1 4 3 6 5 7-1-5 0-9 1-12z" fill="#00e5ff"/>' +
      '<path d="M32 23c4 5 8 9 8 15a8 8 0 0 1-16 0c0-5 3-9 8-15z" fill="#00e5ff"/>' +
      '<circle cx="44" cy="16" r="3" fill="#00e5ff" stroke="none"/>',

    gear:
      '<path d="M28 11h8l1.6 5.2 4.6 2.6 5.1-1.8 4 6.9-3.6 3.8v5l3.6 3.8-4 6.9-5.1-1.8-4.6 2.6L36 50h-8l-1.6-5.2-4.6-2.6-5.1 1.8-4-6.9 3.6-3.8v-5l-3.6-3.8 4-6.9 5.1 1.8 4.6-2.6z" fill="#00e5ff"/>' +
      '<circle cx="32" cy="30.5" r="8.5" fill="#10b981"/>',

    soundOn:
      '<path d="M14 26h9l11-10v32L23 38h-9z" fill="#00e5ff"/>' +
      '<path d="M41 23c4 4 4 14 0 18m6-24c7 7 7 23 0 30" fill="none" stroke-width="3.2"/>',

    soundBgm:
      '<path d="M24 43V18l22-5v25" fill="none" stroke-width="3.4"/>' +
      '<circle cx="19" cy="44" r="6.5" fill="#00e5ff"/>' +
      '<circle cx="41" cy="39" r="6.5" fill="#10b981"/>' +
      '<path d="M24 24l22-5" fill="none" stroke-width="3.2"/>',

    soundOff:
      '<path d="M14 26h9l11-10v32L23 38h-9z" fill="#00e5ff"/>' +
      '<path d="M41 25l11 11m0-11L41 36" fill="none" stroke="#b49aff" stroke-width="3.6"/>',

    sun:
      '<circle cx="32" cy="32" r="12" fill="#00e5ff"/>' +
      '<path d="M32 10v5m0 34v5M10 32h5m34 0h5M16.5 16.5l3.6 3.6m23.8 23.8 3.6 3.6m0-31-3.6 3.6M20.1 43.9l-3.6 3.6" fill="none" stroke-width="3.2"/>',

    sunset:
      '<path d="M10 44h44" fill="none" stroke-width="3.2"/>' +
      '<path d="M17 44a15 15 0 0 1 30 0z" fill="#00e5ff"/>' +
      '<path d="M15 50h34" fill="none" stroke="#b49aff" stroke-width="2.8"/>' +
      '<path d="M32 15v6M16 23l4 4m28-4-4 4" fill="none" stroke-width="3"/>',

    moon:
      '<path d="M38 14a18 18 0 1 0 12 29A15 15 0 0 1 38 14z" fill="#00e5ff"/>' +
      '<circle cx="45" cy="19" r="2.4" fill="#00e5ff" stroke="none"/>' +
      '<circle cx="51" cy="27" r="1.8" fill="#00e5ff" stroke="none"/>',

    mapWork:
      '<path d="M10 17l14-5 16 6 14-5v33l-14 5-16-6-14 5z" fill="#dcefff"/>' +
      '<path d="M24 12v33l16 6V18z" fill="#71f4d8"/>' +
      '<circle cx="44" cy="27" r="6" fill="#b49aff"/>' +
      '<circle cx="44" cy="27" r="2" fill="#dcefff" stroke="none"/>',

    streetShop:
      '<rect x="13" y="26" width="38" height="25" rx="4" fill="#dcefff"/>' +
      '<path d="M10 27l5-13h34l5 13c-3 5-9 5-11 0-3 5-9 5-11 0-3 5-9 5-11 0-3 5-9 5-11 0z" fill="#10b981"/>' +
      '<rect x="26" y="35" width="12" height="16" rx="2" fill="#42759a"/>' +
      '<rect x="17" y="34" width="7" height="8" rx="1.5" fill="#56bcfa"/>',

    cottage:
      '<path d="M15 30h34v22H15z" fill="#dcefff"/>' +
      '<path d="M10 31L32 12l22 19z" fill="#b49aff"/>' +
      '<rect x="27" y="37" width="10" height="15" rx="3" fill="#56bcfa"/>' +
      '<circle cx="32" cy="25" r="4" fill="#00e5ff"/>',

    puppet:
      '<circle cx="32" cy="17" r="7.5" fill="#00e5ff"/>' +
      '<path d="M22 27h20l3 13H19z" fill="#56bcfa"/>' +
      '<path d="M24 40l-3 12m19-12 3 12M16 29l-5 7m37-7 5 7" fill="none" stroke-width="3.2"/>',

    // 6 Buildings of Work District
    intel:
      '<ellipse cx="32" cy="54" rx="17" ry="4" fill="#071323" opacity=".15" stroke="none"/>' +
      '<rect x="15" y="29" width="34" height="22" rx="5" fill="#71f4d8"/>' +
      '<rect x="21" y="36" width="22" height="10" rx="2" fill="#dcefff"/>' +
      '<path d="M24 27c2-11 13-16 22-11l-12 12z" fill="#dcefff"/>' +
      '<circle cx="40" cy="16" r="3" fill="#00e5ff"/>',

    tender:
      '<ellipse cx="32" cy="54" rx="16" ry="4" fill="#071323" opacity=".15" stroke="none"/>' +
      '<rect x="16" y="12" width="30" height="40" rx="5" fill="#dcefff"/>' +
      '<path d="M22 21h18m-18 7h18m-18 7h11" fill="none" stroke="#56bcfa" stroke-width="2.6"/>' +
      '<circle cx="39" cy="41" r="6.5" fill="#b49aff"/>' +
      '<path d="M36 46l-2 7 5-3 5 3-2-7" fill="#42759a"/>',

    solution:
      '<ellipse cx="32" cy="54" rx="17" ry="4" fill="#071323" opacity=".15" stroke="none"/>' +
      '<rect x="12" y="16" width="40" height="33" rx="6" fill="#56bcfa"/>' +
      '<path d="M19 25h11v8H19zm15 9h11v8H34z" fill="#dcefff"/>' +
      '<path d="M30 29h9v5" fill="none" stroke="#00e5ff" stroke-width="2.6"/>' +
      '<circle cx="45" cy="21" r="5" fill="#00e5ff"/>',

    demo:
      '<ellipse cx="32" cy="54" rx="18" ry="4" fill="#071323" opacity=".15" stroke="none"/>' +
      '<rect x="12" y="16" width="40" height="34" rx="6" fill="#8b5cf6"/>' +
      '<rect x="17" y="23" width="30" height="19" rx="3" fill="#dcefff"/>' +
      '<path d="M28 27l11 5.5L28 38z" fill="#b49aff"/>' +
      '<path d="M12 20c5 4 10 4 14 0m12 0c4 4 9 4 14 0" fill="none" stroke="#00e5ff" stroke-width="2.5"/>',

    handoff:
      '<ellipse cx="32" cy="54" rx="17" ry="4" fill="#071323" opacity=".15" stroke="none"/>' +
      '<path d="M14 25l18-10 18 10v21L32 55 14 46z" fill="#00e5ff"/>' +
      '<path d="M14 25l18 9 18-9M32 34v21" fill="none"/>' +
      '<path d="M23 20l18 9v8l-6-3v-8" fill="#b49aff"/>',

    library:
      '<ellipse cx="32" cy="54" rx="18" ry="4" fill="#071323" opacity=".15" stroke="none"/>' +
      '<path d="M12 20c7-3 14-2 20 2 6-4 13-5 20-2v28c-7-3-14-2-20 2-6-4-13-5-20-2z" fill="#10b981"/>' +
      '<path d="M15 18c6-3 12-2 17 2 5-4 11-5 17-2v25c-6-3-12-2-17 2-5-4-11-5-17-2z" fill="#dcefff"/>' +
      '<path d="M32 20v25" fill="none"/>' +
      '<circle cx="44" cy="16" r="5" fill="#00e5ff"/>',

    // Prop Station Icons
    radar:
      '<circle cx="32" cy="32" r="20" fill="#10b981"/>' +
      '<circle cx="32" cy="32" r="12" fill="#dcefff"/>' +
      '<path d="M32 32L45 20" fill="none" stroke="#b49aff" stroke-width="3.2"/>' +
      '<circle cx="32" cy="32" r="3.5" fill="#00e5ff"/>',

    screen:
      '<rect x="12" y="15" width="40" height="28" rx="5" fill="#56bcfa"/>' +
      '<rect x="16" y="19" width="32" height="20" rx="2.5" fill="#dcefff"/>' +
      '<path d="M26 43l-3 7h18l-3-7" fill="#00e5ff"/>' +
      '<path d="M21 34v-6m7 6V24m7 10v-4m7 4v-8" fill="none" stroke="#10b981" stroke-width="3"/>',

    board:
      '<rect x="12" y="15" width="40" height="33" rx="5" fill="#00e5ff"/>' +
      '<rect x="16" y="19" width="32" height="25" rx="2" fill="#dcefff"/>' +
      '<rect x="20" y="23" width="10" height="9" rx="1.5" fill="#00e5ff"/>' +
      '<rect x="34" y="25" width="10" height="9" rx="1.5" fill="#71f4d8"/>' +
      '<circle cx="25" cy="23" r="1.8" fill="#b49aff" stroke="none"/>',

    calendar:
      '<rect x="14" y="16" width="36" height="34" rx="5" fill="#dcefff"/>' +
      '<path d="M14 25h36" fill="none"/>' +
      '<rect x="14" y="16" width="36" height="10" rx="4" fill="#b49aff"/>' +
      '<path d="M23 12v7m18-7v7" fill="none" stroke-width="3.2"/>' +
      '<circle cx="25" cy="35" r="2.5" fill="#10b981" stroke="none"/>' +
      '<circle cx="35" cy="35" r="2.5" fill="#42759a" stroke="none"/>',

    pen:
      '<rect x="15" y="16" width="28" height="35" rx="4" fill="#dcefff"/>' +
      '<path d="M21 25h14m-14 7h11m-11 7h8" fill="none" stroke="#42759a" stroke-width="2.4"/>' +
      '<path d="M35 42l12-22 5 3-12 22-6 3z" fill="#42759a"/>',

    scanner:
      '<rect x="12" y="24" width="40" height="24" rx="5" fill="#00e5ff"/>' +
      '<path d="M14 24l6-11h28l6 11z" fill="#71f4d8"/>' +
      '<rect x="21" y="16" width="22" height="14" rx="2" fill="#dcefff"/>' +
      '<circle cx="44" cy="36" r="3" fill="#00e5ff"/>',

    binder:
      '<rect x="16" y="14" width="32" height="37" rx="4" fill="#56bcfa"/>' +
      '<rect x="21" y="18" width="24" height="29" rx="2" fill="#dcefff"/>' +
      '<path d="M13 21h6m-6 8h6m-6 8h6m-6 8h6" fill="none" stroke-width="3"/>',

    folder:
      '<path d="M12 21h15l4 5h21v23a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4z" fill="#00e5ff"/>' +
      '<rect x="17" y="17" width="27" height="11" rx="2" fill="#dcefff"/>' +
      '<path d="M12 28h40v20a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4z" fill="#00e5ff"/>',

    shelfbook:
      '<rect x="14" y="15" width="11" height="35" rx="2" fill="#b49aff"/>' +
      '<rect x="25" y="13" width="11" height="37" rx="2" fill="#10b981"/>' +
      '<path d="M37 16l10-2 5 34-10 2z" fill="#00e5ff"/>',

    blueprint:
      '<rect x="12" y="17" width="40" height="31" rx="4" fill="#56bcfa"/>' +
      '<path d="M20 26h10v8H20zm14 8h10v8H34z" fill="#dcefff"/>' +
      '<path d="M30 30h9v4" fill="none" stroke="#00e5ff" stroke-width="2.5"/>',

    stage:
      '<rect x="12" y="16" width="40" height="32" rx="5" fill="#8b5cf6"/>' +
      '<path d="M22 48l10-22 10 22z" fill="#00e5ff" stroke="none"/>' +
      '<path d="M28 26l10 5.5L28 37z" fill="#dcefff"/>',

    server:
      '<rect x="16" y="13" width="32" height="38" rx="5" fill="#56bcfa"/>' +
      '<path d="M16 25h32M16 38h32" fill="none"/>' +
      '<circle cx="24" cy="19" r="2.3" fill="#71f4d8" stroke="none"/>' +
      '<circle cx="24" cy="31.5" r="2.3" fill="#00e5ff" stroke="none"/>' +
      '<circle cx="24" cy="44" r="2.3" fill="#71f4d8" stroke="none"/>',

    package:
      '<path d="M14 24l18-9 18 9v21l-18 9-18-9z" fill="#00e5ff"/>' +
      '<path d="M14 24l18 9 18-9M32 33v21M23 19.5l18 9" fill="none"/>',

    // Life Street & Home POIs
    gacha:
      '<ellipse cx="32" cy="55" rx="16" ry="3.5" fill="#071323" opacity=".15" stroke="none"/>' +
      '<rect x="18" y="33" width="28" height="20" rx="5" fill="#42759a"/>' +
      '<circle cx="32" cy="23" r="14" fill="#dcefff"/>' +
      '<circle cx="27" cy="25" r="4" fill="#b49aff" stroke="none"/>' +
      '<circle cx="36" cy="26" r="4" fill="#00e5ff" stroke="none"/>' +
      '<circle cx="32" cy="19" r="3.8" fill="#71f4d8" stroke="none"/>' +
      '<circle cx="32" cy="23" r="14" fill="none"/>' +
      '<circle cx="32" cy="42" r="4" fill="#00e5ff"/>',

    mole:
      '<ellipse cx="32" cy="48" rx="19" ry="7" fill="#42759a"/>' +
      '<path d="M20 46V30a12 12 0 0 1 24 0v16z" fill="#42759a"/>' +
      '<circle cx="28" cy="29" r="2" fill="#071323" stroke="none"/>' +
      '<circle cx="36" cy="29" r="2" fill="#071323" stroke="none"/>' +
      '<ellipse cx="32" cy="34" rx="4" ry="2.8" fill="#b49aff"/>',

    blocks:
      '<rect x="15" y="17" width="15" height="15" rx="3" fill="#00e5ff"/>' +
      '<rect x="30" y="17" width="15" height="15" rx="3" fill="#71f4d8"/>' +
      '<rect x="15" y="32" width="15" height="15" rx="3" fill="#b49aff"/>' +
      '<rect x="30" y="32" width="15" height="15" rx="3" fill="#8b5cf6"/>',

    park:
      '<ellipse cx="32" cy="53" rx="18" ry="4" fill="#071323" opacity=".15" stroke="none"/>' +
      '<path d="M16 34h32l-4 16H20z" fill="#42759a"/>' +
      '<path d="M22 34c0-9 20-9 20 0" fill="none" stroke-width="3.2"/>' +
      '<path d="M14 34h36" fill="none" stroke-width="3.5"/>' +
      '<circle cx="27" cy="29" r="5" fill="#b49aff"/>' +
      '<rect x="34" y="23" width="8" height="11" rx="2" fill="#71f4d8"/>',

    cabinet:
      '<rect x="14" y="13" width="36" height="40" rx="5" fill="#10b981"/>' +
      '<rect x="19" y="18" width="26" height="12" rx="2" fill="#dcefff"/>' +
      '<rect x="19" y="34" width="26" height="12" rx="2" fill="#dcefff"/>' +
      '<circle cx="27" cy="25" r="3.5" fill="#b49aff" stroke="none"/>' +
      '<circle cx="37" cy="40" r="3.5" fill="#00e5ff" stroke="none"/>',

    fridge:
      '<rect x="18" y="11" width="28" height="43" rx="6" fill="#71f4d8"/>' +
      '<path d="M18 28h28" fill="none"/>' +
      '<path d="M23 19v5m0 9v8" fill="none" stroke="#dcefff" stroke-width="3.2"/>',

    album:
      '<rect x="15" y="13" width="34" height="39" rx="5" fill="#00e5ff"/>' +
      '<rect x="21" y="19" width="22" height="18" rx="3" fill="#dcefff"/>' +
      '<path d="M32 22l2.4 5 5.6.7-4 3.8 1 5.5-5-2.7-5 2.7 1-5.5-4-3.8 5.6-.7z" fill="#00e5ff"/>',

    stamp:
      '<circle cx="32" cy="32" r="21" fill="#00e5ff" stroke="#b49aff" stroke-width="3"/>' +
      '<circle cx="32" cy="32" r="16" fill="none" stroke="#b49aff" stroke-dasharray="4 3" stroke-width="2"/>' +
      '<path d="M32 19l3.5 7.5 8.2 1-6 5.6 1.5 8L32 37l-7.2 4.1 1.5-8-6-5.6 8.2-1z" fill="#b49aff" stroke="#b49aff" stroke-width="1.8"/>'
  };

  ART.shop = ART.streetShop;
  ART.home = ART.cottage;
  ART.street = ART.streetShop;

  function svg(name, size, extraClass) {
    var s = Number(size) || 32;
    var body = ART[name] || ART.book;
    var cls = extraClass ? ' class="' + esc(extraClass) + '"' : '';
    return (
      '<svg xmlns="http://www.w3.org/2000/svg"' + cls +
      ' width="' + esc(s) + '" height="' + esc(s) +
      '" viewBox="0 0 64 64" aria-hidden="true" focusable="false">' +
      '<g stroke="' + INK + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      body +
      '</g></svg>'
    );
  }

  root.CozySprites = { svg: svg, art: ART };
})(typeof window !== 'undefined' ? window : globalThis);
