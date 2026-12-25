/* Motion for everything below the hero. No dependencies.
   The page is complete without this file, and nothing here runs when motion is reduced. */
(() => {
  'use strict';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches || !('IntersectionObserver' in window)) return;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const fine = window.matchMedia('(hover:hover) and (pointer:fine)').matches;
  document.documentElement.classList.add('has-motion');
  reduced.addEventListener?.('change', () => location.reload());

  // Wrap every word (or letter) of an element, keeping its inner tags.
  function split(el, letters = false) {
    const parts = [];
    (function walk(node) {
      [...node.childNodes].forEach(child => {
        if (child.nodeType === 3) {
          const box = document.createDocumentFragment();
          (letters ? [...child.textContent] : child.textContent.split(/(\s+)/)).forEach(text => {
            if (!text.trim()) { box.append(text); return; }
            const outer = document.createElement('span'), inner = document.createElement('span');
            outer.className = letters ? 'ltr' : 'wrd'; inner.textContent = text; outer.append(inner); box.append(outer); parts.push(outer);
          });
          child.replaceWith(box);
        } else if (child.nodeType === 1 && child.tagName !== 'BR' && child.tagName !== 'svg') walk(child);
      });
    })(el);
    return parts;
  }

  /* Headings: words rise out of a mask. */
  $$('.section-heading').forEach(h => split(h).forEach((w, i) => w.style.setProperty('--i', i)));

  /* About: the text lights up word by word as it is read. */
  const readable = $$('.about-copy .lead, .about-copy .about-paragraph').map(el => { el.classList.add('reads'); return { el, words: split(el), lit: -1 }; });

  /* About: a band of colour scans the black-and-white portrait. */
  const photo = $('.photo-frame img');
  if (photo) { const colour = photo.cloneNode(); colour.alt = ''; colour.className = 'photo-colour'; colour.setAttribute('aria-hidden', 'true'); photo.after(colour); }

  /* Icons draw themselves. */
  $$('.expertise-icon svg, .step-icon svg, .certificate-icon svg').forEach(svg => {
    svg.classList.add('draws');
    $$('path,circle', svg).forEach((p, i) => { p.setAttribute('pathLength', '1'); p.style.setProperty('--i', i); });
  });

  $$('.expertise-card').forEach(card => card.addEventListener('pointerenter', () => {
    if (card.classList.contains('is-visible')) $$('.draws path, .draws circle', card).forEach((p, i) => p.animate?.([{ strokeDashoffset: 1.06 }, { strokeDashoffset: 0 }], { duration: 1000, delay: i * 90, easing: 'cubic-bezier(.6,0,.2,1)' }));
  }));

  /* Numbers: a light runs along the infinity sign. */
  const inf = $('.infinity-text');
  if (inf) inf.innerHTML = '<svg viewBox="0 0 120 60" role="img" aria-label="Infinity"><path pathLength="1" d="M60 30C48 12 38 8 28 8a22 22 0 0 0 0 44c10 0 20-4 32-22s22-22 32-22a22 22 0 0 1 0 44c-10 0-20-4-32-22Z"/><path class="run" pathLength="1" d="M60 30C48 12 38 8 28 8a22 22 0 0 0 0 44c10 0 20-4 32-22s22-22 32-22a22 22 0 0 1 0 44c-10 0-20-4-32-22Z"/></svg>';

  /* Contact: every letter of the title moves on its own. */
  const title = $('#contactTitle');
  let letters = [];
  if (title) {
    title.setAttribute('aria-label', title.innerText.replace(/\s+/g, ' ').trim());
    letters = split(title, true).map(el => ({ el, y: 0, goal: 0, cx: 0, cy: 0 }));
    letters.forEach(l => l.el.setAttribute('aria-hidden', 'true'));
    // A gradient cannot follow moving letters, so each one gets its own colour from it.
    const last = letters.filter(l => l.el.closest('.contact-title > span:last-child'));
    last.forEach((l, i) => { const k = i / Math.max(1, last.length - 1), mix = (a, b) => Math.round(a + (b - a) * k); l.el.style.webkitTextFillColor = `rgb(${mix(173, 182)},${mix(146, 244)},${mix(251, 225)})`; });
  }

  /* Contact: stars fly towards the visitor. */
  const contact = $('#contact');
  const sky = document.createElement('canvas'); sky.className = 'contact-sky'; sky.setAttribute('aria-hidden', 'true'); contact?.prepend(sky);
  const ctx = sky.getContext('2d');
  let stars = [], sw = 0, sh = 0, dpr = 1;
  const born = s => Object.assign(s, { x: (Math.random() - .5) * 2, y: (Math.random() - .5) * 2, z: 1, c: Math.random() < .45 ? '169,245,221' : '190,170,255' });

  function measure() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (contact) {
      sw = contact.clientWidth; sh = contact.clientHeight;
      sky.width = Math.round(sw * dpr); sky.height = Math.round(sh * dpr);
      stars = Array.from({ length: sw < 700 ? 90 : 190 }, () => { const s = born({}); s.z = Math.random() * .95 + .05; return s; });
    }
    const top = contact?.getBoundingClientRect();
    letters.forEach(l => { const r = l.el.getBoundingClientRect(); l.cx = r.left - top.left + r.width / 2; l.cy = r.top - top.top + r.height / 2 - l.y; });
  }
  function drawSky(dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, sw, sh); ctx.lineCap = 'round';
    const cx = sw / 2 + mouse.nx * 40, cy = sh * .46 + mouse.ny * 30, k = Math.max(sw, sh) * .42;
    for (const s of stars) {
      const z0 = s.z; s.z -= dt * (.11 + Math.min(.5, Math.abs(speed) * .00012));
      const x = cx + s.x * k / s.z, y = cy + s.y * k / s.z;
      if (s.z < .05 || x < -50 || x > sw + 50 || y < -50 || y > sh + 50) { born(s); continue; }
      const near = 1 - s.z;
      ctx.strokeStyle = `rgba(${s.c},${(near * .75).toFixed(2)})`; ctx.lineWidth = .4 + near * 1.8;
      const tail = z0 + .012; ctx.beginPath(); ctx.moveTo(cx + s.x * k / tail, cy + s.y * k / tail); ctx.lineTo(x, y); ctx.stroke();
    }
  }

  const mouse = { x: -9999, y: -9999, nx: 0, ny: 0 };
  contact?.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const r = contact.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.nx = mouse.x / r.width * 2 - 1; mouse.ny = mouse.y / r.height * 2 - 1; }, { passive: true });
  contact?.addEventListener('pointerleave', () => { mouse.x = mouse.y = -9999; mouse.nx = mouse.ny = 0; });
  function moveLetters(dt, now) {
    const pass = (now / 1000 * .36) % 1.9 - .3; // without a cursor, a wave crosses the title
    letters.forEach(l => {
      const d = Math.hypot(l.cx - mouse.x, l.cy - mouse.y), reach = Math.max(120, sw * .15);
      l.goal = mouse.x > -999 ? -34 * Math.exp(-(d * d) / (reach * reach)) : -16 * Math.exp(-Math.pow((l.cx / sw - pass) / .07, 2));
      l.y += (l.goal - l.y) * (1 - Math.exp(-dt * 11));
      l.el.style.transform = `translateY(${l.y.toFixed(1)}px) rotate(${(l.y * -.12).toFixed(2)}deg)`;
    });
  }

  /* The strip of words speeds up and follows the direction of scrolling. */
  const track = $('.marquee-track');
  let slide = 0, speed = 0, lastY = window.scrollY, dir = 1;
  if (track) track.style.animation = 'none';
  function moveStrip(dt) {
    const half = stripHalf || 1;
    if (Math.abs(speed) > 40) dir = speed > 0 ? 1 : -1;
    slide = (slide + dt * (46 * dir + speed * .22)) % half; if (slide < 0) slide += half;
    track.style.transform = `translate3d(${-slide.toFixed(1)}px,0,0) skewX(${clamp(speed * -.004, -9, 9).toFixed(2)}deg)`;
  }
  let stripHalf = 0;

  /* Work that follows the scroll position. */
  const arts = $$('.project-art img').map(img => ({ img, box: img.parentElement }));
  const steps = $$('.process-step'), stepBox = $('.process-steps');
  function onScroll() {
    const vh = window.innerHeight;
    readable.forEach(r => {
      const b = r.el.getBoundingClientRect(); if (b.bottom < -50 || b.top > vh + 50) { if (b.bottom < 0) light(r, r.words.length); return; }
      light(r, Math.round(clamp((vh * .90 - b.top) / (vh * .08 + b.height)) * r.words.length));
    });
    arts.forEach(a => { const b = a.box.getBoundingClientRect(); if (b.bottom > -80 && b.top < vh + 80) a.img.style.translate = `0 ${(((b.top + b.height / 2) / vh - .5) * -22).toFixed(1)}px`; });
    if (stepBox) {
      const b = stepBox.getBoundingClientRect(), p = clamp((vh * .82 - b.top) / (vh * .32 + b.height * .5)) * steps.length;
      steps.forEach((s, i) => { const f = clamp(p - i); s.style.setProperty('--fill', f.toFixed(3)); s.classList.toggle('is-filling', f > 0 && f < 1); s.classList.toggle('is-done', f > .5); });
    }
  }
  function light(r, n) { if (n === r.lit) return; r.lit = n; r.words.forEach((w, i) => w.classList.toggle('lit', i < n)); }

  /* Buttons lean towards the cursor. */
  if (fine) $$('.magnetic, .contact-email, .header-cta').forEach(b => {
    b.classList.add('is-magnetic');
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.translate = `${((e.clientX - r.left - r.width / 2) * .16).toFixed(1)}px ${((e.clientY - r.top - r.height / 2) * .28).toFixed(1)}px`; });
    b.addEventListener('pointerleave', () => { b.style.translate = ''; });
  });

  /* One loop; each part runs only while its section is on screen. */
  const seen = new Set();
  const watch = new IntersectionObserver(list => list.forEach(e => { e.target.classList.toggle('in-view', e.isIntersecting); if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); }), { rootMargin: '60px' });
  const strip = $('.marquee-bar');
  [strip, ...$$('main > section:not(.hero)')].filter(Boolean).forEach(s => watch.observe(s));
  let last = performance.now(), wasY = -1;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!dt || document.hidden) return;
    const y = window.scrollY; speed += ((y - lastY) / dt - speed) * (1 - Math.exp(-dt * 8)); lastY = y;
    if (y !== wasY) { wasY = y; onScroll(); }
    if (track && seen.has(strip)) moveStrip(dt);
    if (contact && seen.has(contact)) { drawSky(dt); moveLetters(dt, now); }
  }
  const sizeAll = () => { if (track) { track.style.transform = 'none'; stripHalf = track.scrollWidth / 2; } measure(); wasY = -1; };
  let sizing = 0;
  new ResizeObserver(() => { cancelAnimationFrame(sizing); sizing = requestAnimationFrame(sizeAll); }).observe(document.body);
  document.fonts?.ready.then(sizeAll);
  sizeAll();
  requestAnimationFrame(frame);
})();
