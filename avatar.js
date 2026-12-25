/* Hero motion: living avatar (WebGL), orbiting skills, star field and typed role.
   No dependencies. Without WebGL or JavaScript the normal picture stays in place.
   Everything stops when the hero is off screen, the tab is hidden or motion is reduced. */
(() => {
  'use strict';
  const hero = document.getElementById('top');
  const stage = document.getElementById('avatarStage');
  const motion = document.getElementById('avatarMotion');
  const portrait = document.getElementById('avatarPortrait');
  const field = document.getElementById('heroField');
  if (!hero || !stage || !motion || !portrait) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const tags = [...stage.querySelectorAll('[data-orbit]')];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- Living avatar ---------- */
  const PAD = 1.14; // room around the picture so a turning head is never cut off
  const VERT = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;v.y=1.-v.y;gl_Position=vec4(p,0.,1.);}';
  const FRAG = `precision highp float;
varying vec2 v;uniform sampler2D img;uniform float t,intro;uniform vec2 look;
float ell(vec2 p,vec2 c,vec2 r){return length((p-c)/r);}
float noise(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
void main(){
  vec2 uv=(v-.5)*${PAD.toFixed(2)}+.5;
  const float A=628./504.;
  // Head turn: pivots at the neck and fades out into the shoulders.
  float head=1.-smoothstep(.44,.66,uv.y);
  float ang=(look.x*.055+sin(t*.75)*.018)*head;
  vec2 piv=vec2(.47,.60),d=uv-piv;d.y*=A;
  d=mat2(cos(ang),sin(ang),-sin(ang),cos(ang))*d;d.y/=A;
  vec2 q=mix(uv,piv+d,head);
  // Depth: the face comes towards the viewer, so its middle moves more than its edge.
  float dome=max(0.,1.-pow(ell(q,vec2(.37,.31),vec2(.30,.30)),2.));
  q-=vec2(look.x*.034,look.y*.024)*dome*head;
  q.y-=(look.y*.010+sin(t*1.1)*.004)*head;
  // Breathing, and hair moving in a light wind.
  float body=smoothstep(.55,.80,q.y);
  q.y+=sin(t*1.5)*.0055*body;q.x+=(q.x-.5)*sin(t*1.5)*.010*body;
  float hair=(1.-smoothstep(.10,.25,q.y+abs(q.x-.38)*.12));
  q.x+=(sin(t*2.1+q.y*22.)*.0042+sin(t*1.3+q.x*17.)*.003)*hair;
  q.y+=sin(t*1.7+q.x*24.)*.0026*hair;
  // Arrival: slices of light settle into the picture from the bottom up.
  float edge=1.12-intro*1.3,live=1.-step(.999,intro);
  float slice=noise(vec2(floor(uv.y*46.),floor(t*22.)));
  q.x+=(slice-.5)*.10*live*smoothstep(.22,0.,abs(uv.y-edge));
  if(q.x<0.||q.x>1.||q.y<0.||q.y>1.){gl_FragColor=vec4(0.);return;}
  vec4 c=texture2D(img,q);vec3 col=c.rgb;
  float lum=dot(col,vec3(.3,.59,.11));
  // Light running across the sunglasses.
  float lens=(1.-smoothstep(.85,1.05,min(ell(q,vec2(.262,.315),vec2(.088,.062)),ell(q,vec2(.425,.262),vec2(.092,.062)))))*(1.-smoothstep(.16,.34,lum));
  float run=fract(t*.17)*2.2-.6,band=q.x+q.y*.55;
  col+=lens*(vec3(.62,.86,1.)*smoothstep(.055,0.,abs(band-run))*.85+vec3(.62,.45,1.)*smoothstep(.02,0.,abs(band-run-.10))*.6);
  // Crystals twinkle and the violet rim light breathes.
  float blue=smoothstep(.12,.45,col.b-col.r*.72);
  float crystal=blue*smoothstep(.62,.70,q.y);
  col*=1.+crystal*(.42*sin(t*2.2+sin(q.x*31.)*2.6+cos(q.y*37.)*2.6)+.10);
  col+=crystal*vec3(.20,.42,.70)*smoothstep(.07,0.,abs(fract(q.x*.8-q.y*.5-t*.13)-.5))*.9;
  col*=1.+blue*(1.-smoothstep(.58,.68,q.y))*(.22+.22*sin(t*1.25));
  // Arrival glow line.
  float a=c.a*smoothstep(edge-.012,edge+.012,uv.y+(1.-live));
  col+=vec3(.55,1.,.86)*smoothstep(.05,0.,abs(uv.y-edge))*live*1.3;
  gl_FragColor=vec4(clamp(col,0.,1.)*a,a);
}`;

  let gl = null, uni = null, canvas = null, introStart = 0;
  function startAvatar() {
    canvas = document.createElement('canvas');
    canvas.className = 'avatar-live';
    canvas.setAttribute('aria-hidden', 'true');
    gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return;
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.info('Avatar animation unavailable:', gl.getProgramInfoLog(prog)); gl = null; return; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(prog, 0, 'p');
    gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
    try {
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, portrait);
    } catch (_) { gl = null; return; } // the picture could not be read (for example from file://)
    for (const [k, val] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, val);
    uni = Object.fromEntries(['t', 'intro', 'look'].map(n => [n, gl.getUniformLocation(prog, n)]));
    canvas.addEventListener('webglcontextlost', () => { gl = null; canvas.remove(); stage.classList.remove('is-live'); });
    motion.appendChild(canvas);
    stage.classList.add('is-live');
    introStart = performance.now();
  }

  /* ---------- Star field with comets on the orbit ---------- */
  const ctx = field?.getContext('2d');
  let stars = [], W = 0, H = 0, dpr = 1, box = null;
  function measure() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const h = hero.getBoundingClientRect(), s = stage.getBoundingClientRect();
    W = h.width; H = h.height;
    box = { x: s.left - h.left, y: s.top - h.top, w: s.width, h: s.height };
    if (ctx) {
      field.width = Math.round(W * dpr); field.height = Math.round(H * dpr);
      const count = clamp(Math.round(W * H / 17000), 28, 84);
      stars = Array.from({ length: count }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * 13, vy: (Math.random() - .5) * 13, r: .7 + Math.random() * 1.3, mint: Math.random() < .4 }));
    }
    if (gl) {
      const r = canvas.offsetWidth;
      canvas.width = Math.round(r * dpr); canvas.height = Math.round(r * 628 / 504 * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
  }
  const ptr = { x: -9999, y: -9999, active: false };
  function drawField(dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const LINK = 128, REACH = 170;
    for (const s of stars) {
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (ptr.active) { // stars lean towards the cursor
        const dx = ptr.x - s.x, dy = ptr.y - s.y, d = Math.hypot(dx, dy);
        if (d < REACH && d > 30) { s.x += dx / d * 16 * dt; s.y += dy / d * 16 * dt; }
      }
      if (s.x < -10) s.x = W + 10; else if (s.x > W + 10) s.x = -10;
      if (s.y < -10) s.y = H + 10; else if (s.y > H + 10) s.y = -10;
    }
    ctx.lineWidth = 1;
    for (let i = 0; i < stars.length; i++) {
      const a = stars[i];
      for (let j = i + 1; j < stars.length; j++) {
        const b = stars[j], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < LINK) { ctx.strokeStyle = `rgba(160,150,255,${(.17 * (1 - d / LINK)).toFixed(3)})`; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      }
      if (ptr.active) {
        const d = Math.hypot(a.x - ptr.x, a.y - ptr.y);
        if (d < REACH) { ctx.strokeStyle = `rgba(169,245,221,${(.42 * (1 - d / REACH)).toFixed(3)})`; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(ptr.x, ptr.y); ctx.stroke(); }
      }
      ctx.fillStyle = a.mint ? 'rgba(169,245,221,.62)' : 'rgba(196,178,255,.58)';
      ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, 6.283); ctx.fill();
    }
  }

  /* ---------- Skills orbiting in front of and behind the head ---------- */
  let spin = 0;
  function moveTags(dt, look) {
    spin += dt * .34;
    const small = box.w < 520, rx = Math.min(box.w * (small ? .37 : .39), 330), ry = rx * .26;
    tags.forEach((tag, i) => {
      const a = spin + i / tags.length * 6.2832, z = Math.sin(a); // z: 1 is in front, -1 is behind
      const tilt = -.20, ex = Math.cos(a) * rx, ey = z * ry;
      const x = ex * Math.cos(tilt) - ey * Math.sin(tilt) + look.x * 14 * z;
      const y = ex * Math.sin(tilt) + ey * Math.cos(tilt) + look.y * 9 * z + box.h * (small ? .015 : -.005);
      const scale = .84 + z * .20;
      tag.style.transform = `translate(-50%,-50%) translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${scale.toFixed(3)})`;
      tag.style.opacity = (.62 + z * .38).toFixed(2);
      tag.style.zIndex = z > 0 ? 4 : 1;
    });
  }

  /* ---------- Typed role ---------- */
  const role = document.getElementById('rotatingRole');
  const roles = ['AI ENGINEER', 'FULL-STACK BUILDER', 'APPLIED AI DEVELOPER', 'PRODUCT CREATOR'];
  let word = 0, chars = roles[0].length, wait = 2.2, erasing = true;
  function typeRole(dt) {
    if (!role || (wait -= dt) > 0) return;
    chars += erasing ? -1 : 1;
    wait = erasing ? .032 : .07;
    if (chars <= 0) { erasing = false; word = (word + 1) % roles.length; wait = .28; }
    else if (!erasing && chars >= roles[word].length) { erasing = true; wait = 2.2; }
    role.textContent = roles[word].slice(0, Math.max(0, chars)) || '\u00a0';
  }

  /* ---------- One loop for everything ---------- */
  const look = { x: 0, y: 0 }, goal = { x: 0, y: 0 };
  window.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || !box) return;
    const h = hero.getBoundingClientRect();
    ptr.x = e.clientX - h.left; ptr.y = e.clientY - h.top;
    ptr.active = ptr.y >= 0 && ptr.y <= H;
    goal.x = clamp((ptr.x - box.x - box.w * .46) / (W * .5), -1, 1);
    goal.y = clamp((ptr.y - box.y - box.h * .36) / (H * .5), -1, 1);
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { ptr.active = false; goal.x = goal.y = 0; });

  let running = false, onScreen = true, raf = 0, last = 0, clock = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now; clock += dt;
    // Without a cursor the head looks around by itself.
    const gx = ptr.active ? goal.x : Math.sin(clock * .55) * .55, gy = ptr.active ? goal.y : Math.sin(clock * .38 + 1) * .30;
    const ease = 1 - Math.exp(-dt * 5);
    look.x += (gx - look.x) * ease; look.y += (gy - look.y) * ease;
    motion.style.transform = `rotateY(${(look.x * 6).toFixed(2)}deg) rotateX(${(-look.y * 3).toFixed(2)}deg)`;
    if (gl) {
      gl.uniform1f(uni.t, clock);
      const p = clamp((now - introStart - 250) / 1700, 0, 1);
      gl.uniform1f(uni.intro, p < 1 ? p * p * (3 - 2 * p) : 1);
      gl.uniform2f(uni.look, look.x, look.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (ctx) drawField(dt);
    moveTags(dt, look);
    typeRole(dt);
  }
  function sync() {
    const go = onScreen && !document.hidden && !reduced.matches;
    hero.classList.toggle('is-animated', !reduced.matches);
    if (go && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
    else if (!go && running) { running = false; cancelAnimationFrame(raf); }
    if (reduced.matches) { measure(); moveTags(0, { x: 0, y: 0 }); if (gl) { canvas.remove(); gl = null; stage.classList.remove('is-live'); } }
  }
  const ready = portrait.complete ? Promise.resolve() : new Promise(done => { portrait.addEventListener('load', done, { once: true }); portrait.addEventListener('error', done, { once: true }); });
  ready.then(() => {
    if (portrait.naturalWidth && !reduced.matches) startAvatar();
    measure(); sync();
    let resizing = 0;
    new ResizeObserver(() => { cancelAnimationFrame(resizing); resizing = requestAnimationFrame(measure); }).observe(hero);
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); }).observe(hero);
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener?.('change', sync);
  });
})();
