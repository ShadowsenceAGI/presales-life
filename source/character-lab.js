// The art book and the motion studio reference the same transparent paintings.
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const hero = StarRig.ids.map((id) => {
    const { name, url, portrait } = StarRig.profile(id);
    return { id, label: name, url, x: portrait.x, y: portrait.y, crop: portrait.size, width: 2172, height: 724 };
  });
  const cast = hero.concat(
    Object.values(TeamArt.profiles).map((d) => ({
      id: d.id,
      label: d.label,
      url: 'assets/v17/chars/team-' + d.sheet + '.png',
      x: d.portrait.x,
      y: d.portrait.y,
      crop: d.portrait.size,
      width: 1536,
      height: 1024,
      accent: d.accent,
      bottom: d.top > 450,
    }))
  );
  const paper = $('paper'),
    paint = $('art'),
    wear = $('wear'),
    play = $('play'),
    zoom = $('zoom');
  const buttons = new Map();
  let active;
  const isHero = () => StarRig.ids.includes(active.id);
  function selection() {
    const selected = active.id === StarRig.style;
    wear.hidden = !isHero() || selected;
    $('choice').textContent = isHero() ? (selected ? '当前形象' : '仅预览') : '街区伙伴';
  }
  function show(person) {
    active = person;
    for (const [id, b] of buttons) b.setAttribute('aria-pressed', id === active.id);
    const { id, label, url, width, height, accent, bottom } = active;
    const name = isHero() ? '星澈 · ' + label : label;
    $('title').textContent = name;
    $('category').textContent = String(cast.indexOf(active) + 1).padStart(2, '0') + ' / ' + cast.length;
    $('problem').hidden = true;
    paint.parentNode.className = 'sheet' + (isHero() ? '' : ' pair') + (bottom ? ' bottom' : '');
    paint.alt = name + '的五向原画';
    paint.width = width;
    paint.height = height;
    paint.src = url;
    paper.style.setProperty('--tint', accent || '#0796be');
    paper.scrollLeft = 0;
    play.href = isHero() ? 'motion-preview.html?mode=duo' : 'motion-preview.html?actor=' + id;
    play.textContent = isHero() ? '两版同屏 ↗' : '看动作 ↗';
    selection();
  }
  for (const person of cast) {
    const { label, x, y, crop, width, height, url, accent } = person;
    const b = document.createElement('button');
    b.type = 'button';
    const face = document.createElement('span');
    face.style.backgroundImage = 'url("' + url + '")';
    face.style.backgroundSize = (100 * width) / crop + '% ' + (100 * height) / crop + '%';
    face.style.backgroundPosition =
      (100 * (x - crop * 0.5)) / (width - crop) + '% ' + (100 * y) / (height - crop) + '%';
    face.style.backgroundColor = (accent || '#0796be') + '33';
    b.append(face, label);
    b.onclick = () => show(person);
    buttons.set(person.id, b);
    $('cast').append(b);
  }
  wear.onclick = () => {
    if (isHero()) StarRig.choose(active.id);
  };
  zoom.onclick = () => {
    const large = paper.classList.toggle('large');
    zoom.textContent = large ? '适应屏幕' : '放大原画';
    zoom.setAttribute('aria-pressed', large);
    if (large) {
      paper.tabIndex = 0;
      paper.setAttribute('aria-label', '横向滚动查看五个角度');
    } else {
      paper.removeAttribute('tabindex');
      paper.removeAttribute('aria-label');
    }
  };
  window.addEventListener('star:style', selection);
  paint.onload = () => ($('problem').hidden = true);
  paint.onerror = () => ($('problem').hidden = false);
  const query = new URLSearchParams(location.search);
  const requested = query.get('actor') || query.get('character');
  show(cast.find((p) => p.id === requested) || cast.find((p) => p.id === StarRig.style));
})();
