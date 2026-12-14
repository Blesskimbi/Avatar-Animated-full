/* Bless Kimbi — Four Crafts. Seven scenes, one rAF loop via Kinema.
   Lenis smooth scroll → bridge → springs, Verlet chain, particle fields, WebGL burn.
   GSAP used only for lineReveals and magnetic CTA.
   Reduced motion = finished static page. */
addEventListener('DOMContentLoaded', () => {
  const K = window.Kinema, F = window.Flows, root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const TAU = Math.PI * 2;
  const phone = matchMedia('(max-width: 699px)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reduced = K.motion.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const now = () => performance.now() / 1000;

  gsap.registerPlugin(ScrollTrigger, SplitText);
  if (reduced) root.classList.add('reduce');

  // ── Reveal chapter copy via IntersectionObserver — this is the reliable baseline.
  //    Works regardless of whether Kinema's scroll bridge measures correctly.
  const chapterCopies = $$('.chapter .copy, .balance .copy');
  const revealIO = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('visible'); revealIO.unobserve(e.target); }
    });
  }, { threshold: 0.1 });
  chapterCopies.forEach(el => revealIO.observe(el));

  // ── Add js-ready once the scroll engine is confirmed running
  //    so the CSS hide rule (.js-ready .chapter .copy) activates
  setTimeout(() => root.classList.add('js-ready'), 100);

  // ---------- one clock ----------
  const S = K.smooth({ lerp: .09 });
  if (S.lenis) S.lenis.on('scroll', ScrollTrigger.update);
  const br = K.bridge({ source: S.source });
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const t = a.getAttribute('href'); if (t.length < 2 || !S.lenis) return;
    e.preventDefault(); S.lenis.scrollTo(t === '#top' ? 0 : t, { duration: 1.6 });
  }));

  // pointer
  const ptr = { x: innerWidth / 2, y: innerHeight / 2, vx: 0, vy: 0, seen: -9 };
  addEventListener('pointermove', e => {
    const t = now(), dt = Math.max(t - (ptr.t || t), 1 / 240);
    ptr.vx = lerp(ptr.vx, (e.clientX - ptr.x) / dt, .4); ptr.vy = lerp(ptr.vy, (e.clientY - ptr.y) / dt, .4);
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.t = t; ptr.seen = t; K.loop.wake();
  }, { passive: true });

  // visibility: scenes only simulate while on screen
  const vis = new Map();
  const io = new IntersectionObserver(es => es.forEach(e => { vis.set(e.target, e.isIntersecting); if (e.isIntersecting) K.loop.wake(); }), { rootMargin: '10% 0px' });
  const watch = el => { vis.set(el, false); io.observe(el); return () => vis.get(el); };

  // sticky section scroll range → spring-smoothed progress
  const range = (el, tok = 'settle') => {
    const o = { p: 0, raw: 0 };
    br.bind({ start: () => el.offsetTop, end: () => el.offsetTop + Math.max(el.offsetHeight - innerHeight, 1), tok,
      apply: (x, p) => { o.p = x; o.raw = p; } });
    return o;
  };
  const canvas2d = (cv, maxDpr = 1.5) => {
    const ctx = cv.getContext('2d'); const o = { ctx, w: 0, h: 0, d: 1 };
    o.fit = () => { const r = cv.getBoundingClientRect(); o.d = Math.min(devicePixelRatio || 1, maxDpr); o.w = r.width; o.h = r.height;
      cv.width = Math.round(o.w * o.d); cv.height = Math.round(o.h * o.d); ctx.setTransform(o.d, 0, 0, o.d, 0, 0); o.dirty = true; };
    o.fit();
    if (window.ResizeObserver) new ResizeObserver(() => { const r = cv.getBoundingClientRect(); if (Math.abs(r.width - o.w) > .5 || Math.abs(r.height - o.h) > .5) { o.fit(); K.loop.wake(); } }).observe(cv);
    return o;
  };
  const cover = (w, h, ia) => { if (phone && ia < 1) {
      const cx = .12, cy = 0, cw = .76, ch = .8, top = 52;
      const dh = Math.max(40, Math.min(h - top - 150, w * 1.05 / (ia * cw / ch))), dw = dh * ia * cw / ch, ox = (w - dw) / 2, oy = top;
      return { dw, dh, ox, oy, src: [cx, cy, cw, ch], u: dh / ch, at: (u, v) => [ox + (u - cx) / cw * dw, oy + (v - cy) / ch * dh] }; }
    return cover2(w, h, ia); };
  const cover2 = (w, h, ia) => { const ca = w / h; let dw, dh; if (ca > ia) { dw = w; dh = w / ia; } else { dh = h; dw = h * ia; }
    const ox = (w - dw) / 2, oy = (h - dh) / 2; return { dw, dh, ox, oy, at: (u, v) => [ox + u * dw, oy + v * dh] }; };
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    return lerp(lerp(hash(ix, iy), hash(ix+1, iy), ux), lerp(hash(ix, iy+1), hash(ix+1, iy+1), ux), uy); };

  const boxes = new Map();
  const box = el => { if (!boxes.has(el)) boxes.set(el, measureBox(el)); return boxes.get(el); };
  const measureBox = el => { const r = el.getBoundingClientRect(); return { top: r.top + scrollY, left: r.left, width: r.width, height: r.height }; };
  const remeasure = () => { for (const el of boxes.keys()) boxes.set(el, measureBox(el)); };
  addEventListener('resize', remeasure); addEventListener('load', remeasure);

  const scenes = [];
  scenes.push(chrome(), wake(), wind(), water(), earth(), fire(), balance(), hello());
  K.loop.add((dt, ms) => { let awake = false; const t = ms / 1000; for (const s of scenes) if (s && s(dt, t) !== false) awake = true; return awake; });

  const refresh = () => { br.measure(); ScrollTrigger.refresh(); };
  addEventListener('load', refresh); document.fonts && document.fonts.ready.then(refresh);
  Promise.race([document.fonts ? document.fonts.ready : 0, new Promise(r => setTimeout(r, 900))]).then(() => {
    F.lineReveals('.vow .display, .hello .display', { fades: '.vow .label, .map li, .hello .label' });
    F.magnetic('.magnetic'); refresh();
  });

  // =====================================================================================================
  // 1 · ARRIVAL — 61-frame sequence scrubbed by scroll with cross-fade, aura overlay, air vortex of motes.
  // =====================================================================================================
  function wake() {
    const sec = $('#wake'), cam = $('.cam', sec), seqC = $('.seq', sec), auraC = $('.aura', sec), poster = $('.poster', sec);
    const flashEl = $('.flash', sec), copy = $('.wake-copy', sec), cue = $('.wake-cue', sec), ct = $('.ct', sec);
    const need = innerWidth * Math.min(devicePixelRatio || 1, 2);
    const N = 61, dir = phone ? 'm' : '1920', IA = phone ? 1620 / 2144 : 3856 / 2144;
    const tipY = [[0,.45],[10,.42],[20,.378],[30,.308],[40,.244],[50,.238],[60,.253]];
    const eyeL = [.441,.331], eyeR = [.554,.33], crop = 810/1072*1072/1928;
    const map01 = (u) => phone ? (u - (1 - crop) / 2) / crop : u;
    const track = f => { for (let i = 1; i < tipY.length; i++) if (f <= tipY[i][0]) { const [a,ya] = tipY[i-1],[b,yb] = tipY[i]; return lerp(ya, yb, (f-a)/(b-a)); } return .253; };
    if (reduced) { poster.src = `/seq/${dir}/60.webp`; return null; }
    poster.src = `/seq/${dir}/00.webp`;
    const frames = new Array(N); let loaded = 0;
    const load = i => { const im = new Image(); im.decoding = 'async'; im.onload = () => { frames[i] = im; loaded++; if (i === 0) { dirty = true; K.loop.wake(); } }; im.src = `/seq/${dir}/${String(i).padStart(2,'0')}.webp`; };
    load(0); const rest = () => { let i = 1; const next = () => { const end = Math.min(i+6,N); for (; i < end; i++) load(i); if (i < N) setTimeout(next, 60); }; next(); };
    document.readyState === 'complete' ? rest() : addEventListener('load', rest, { once: true });
    const sq = canvas2d(seqC, 2), au = canvas2d(auraC, 1.5);
    addEventListener('resize', () => { sq.fit(); au.fit(); dirty = true; });
    const pr = range(sec);
    const shake = new K.Spring(0, { zeta: .32, omega: 26 }), flash = new K.Spring(0, { zeta: 1, omega: 5 });
    const px = new K.Spring(0, 'drift'), py = new K.Spring(0, 'drift');
    const shown = watch(sec);
    let dirty = true, lastF = -1, ignited = false, ring = -1, hidden = false;
    const motes = Array.from({ length: phone ? 40 : 120 }, (_, i) => ({ a: Math.random() * TAU, r: 1.05 + Math.random() * .55, y: (Math.random() - .5) * .45, s: .6 + Math.random() * 1.8, w: .6 + Math.random() * .8, el: i < 4 ? i : -1 }));
    const elC = ['#f2b24b','#52b8ff','#78d08f','#ff5a36'];
    let spin = 0;
    const draw = (img, m) => { if (!m.src) return sq.ctx.drawImage(img, m.ox, m.oy, m.dw, m.dh); const [x,y,w,h] = m.src, W = img.naturalWidth, H = img.naturalHeight;
      sq.ctx.drawImage(img, x*W, y*H, w*W, h*H, m.ox, m.oy, m.dw, m.dh); };
    const nearest = i => { for (let d = 0; d < N; d++) { if (frames[i-d]) return frames[i-d]; if (frames[i+d]) return frames[i+d]; } return null; };

    return (dt, t) => {
      if (!shown()) return false;
      const p = pr.p, f = clamp((p - .03) / .66) * (N - 1);
      if (f > 48 && !ignited) { ignited = true; shake.kick(-260); flash.kick(9); ring = 0; }
      if (f < 44) ignited = false;
      shake.tick(dt); flash.tick(dt);
      const fineP = fine && t - ptr.seen < 3;
      px.to(fineP ? (ptr.x / innerWidth - .5) : 0).tick(dt); py.to(fineP ? (ptr.y / innerHeight - .5) : 0).tick(dt);
      const breath = Math.sin(t * TAU / 5) * .006;
      const sc = 1 + p * .07 + breath + Math.max(0, (p - .86) / .14) * .1;
      cam.style.transform = `translate3d(${(-px.x * 14).toFixed(2)}px, ${(shake.x * .05 - py.x * 10).toFixed(2)}px, 0) scale(${sc.toFixed(4)})`;
      flashEl.style.opacity = clamp(flash.x * .11, 0, .85).toFixed(3);
      if (Math.abs(f - lastF) > .001 || dirty || sq.dirty) { sq.dirty = false;
        const i0 = Math.floor(f), fr = f - i0, a = nearest(i0), b = frames[Math.min(i0+1,N-1)];
        if (a) { const m = cover(sq.w, sq.h, IA); sq.ctx.globalAlpha = 1; sq.ctx.fillStyle = '#000'; sq.ctx.fillRect(0,0,sq.w,sq.h); draw(a,m);
          if (b && fr > .01) { sq.ctx.globalAlpha = fr; draw(b,m); sq.ctx.globalAlpha = 1; }
          if (phone) { const c = sq.ctx, fade = (x0,y0,x1,y1,rx,ry,rw,rh) => { const g = c.createLinearGradient(x0,y0,x1,y1); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,'#000'); c.fillStyle=g; c.fillRect(rx,ry,rw,rh); };
            const L=m.ox, T=m.oy, R=m.ox+m.dw, B=m.oy+m.dh, fx=m.dw*.16;
            fade(0,B-m.dh*.24,0,B,L-1,B-m.dh*.24,m.dw+2,m.dh*.24+1); fade(0,T+m.dh*.1,0,T,L-1,T-1,m.dw+2,m.dh*.1+1);
            fade(L+fx,0,L,0,L-1,T-1,fx+1,m.dh+2); fade(R-fx,0,R,0,R-fx,T-1,fx+1,m.dh+2); }
          if (phone && !hidden) poster.classList.add('hide'); hidden = true; }
        lastF = f; dirty = false; ct.textContent = String(Math.round(f)).padStart(2,'0');
      }
      const c = au.ctx, m = cover(au.w, au.h, IA); c.clearRect(0,0,au.w,au.h);
      const lit = ss(6,30,f), eyes = ss(45,52,f), energy = ss(10,60,f), fl = .85+.15*noise(t*3,1.7);
      const [tx,ty] = m.at(map01(.5), track(f)-.03), u = m.u || m.dh;
      if (lit > 0) {
        let g = c.createRadialGradient(tx,ty,0,tx,ty,u*.22); g.addColorStop(0,`rgba(190,240,255,${.55*lit*fl})`); g.addColorStop(1,'rgba(159,232,255,0)');
        c.fillStyle=g; c.fillRect(tx-u*.25,ty-u*.25,u*.5,u*.5);
        g = c.createRadialGradient(tx,ty-u*.1,0,tx,ty-u*.1,u*.38); g.addColorStop(0,`rgba(159,232,255,${.22*lit})`); g.addColorStop(1,'rgba(159,232,255,0)');
        c.fillStyle=g; c.fillRect(tx-u*.4,ty-u*.5,u*.8,u*.8);
      }
      if (eyes > 0) for (const e of [eyeL,eyeR]) { const [ex,ey] = m.at(map01(e[0]),e[1]);
        const fe = .8+.2*noise(t*7+e[0]*9,3.1), r = u*.07;
        const g = c.createRadialGradient(ex,ey,0,ex,ey,r); g.addColorStop(0,`rgba(255,255,255,${.95*eyes*fe})`); g.addColorStop(.25,`rgba(200,245,255,${.5*eyes*fe})`); g.addColorStop(1,'rgba(159,232,255,0)');
        c.fillStyle=g; c.fillRect(ex-r,ey-r,r*2,r*2);
        c.fillStyle=`rgba(200,245,255,${.06*eyes*fe})`; c.fillRect(ex-u*.16,ey-1,u*.32,2); }
      if (ring >= 0) { ring += dt; const [ex,ey] = m.at(map01(.5),.33), k = ring/1.1;
        c.strokeStyle=`rgba(200,245,255,${(1-k)*.6})`; c.lineWidth=2+10*(1-k); c.beginPath(); c.ellipse(ex,ey,u*(.05+k*.9),u*(.05+k*.9)*.42,0,0,TAU); c.stroke();
        if (k >= 1) ring = -1; }
      spin += dt * (.18 + energy * 1.6 + Math.min(Math.abs(br.v) / 2500, 1.4));
      const [hx,hy] = m.at(map01(.5),.3), R = u * .36;
      for (const o of motes) {
        const a = o.a + spin*o.s*(o.el>=0?.55:1), z = Math.sin(a), x = hx+Math.cos(a)*R*o.r, y = hy+o.y*u*.25+z*R*.16*o.r;
        const front = z > 0 ? 1 : .3;
        if (z < 0 && Math.abs(x-hx) < u*.2) continue;
        if (o.el >= 0) { if (eyes <= 0) continue; c.fillStyle=elC[o.el]; c.globalAlpha=eyes*front; c.beginPath(); c.arc(x,y,3.2*front+1,0,TAU); c.fill();
          c.globalAlpha=eyes*front*.22; c.beginPath(); c.arc(x,y,phone?7:12,0,TAU); c.fill(); c.globalAlpha=1; continue; }
        const onFace = z>0&&Math.abs(x-hx)<u*.17?.3:1;
        const al = (.05+energy*.5)*front*o.w*onFace; if (al < .02) continue;
        c.strokeStyle=`rgba(200,240,255,${al})`; c.lineWidth=o.w*(1+front);
        c.beginPath(); c.arc(hx,hy+o.y*u*.25,R*o.r,a-.04-energy*.12,a,false); c.stroke();
      }
      cue.style.opacity = (1-ss(.0,.06,p)).toFixed(3);
      const cp = ss(.7,.84,p); copy.style.opacity = cp.toFixed(3); copy.style.transform = `translate3d(0,${((1-cp)*40).toFixed(1)}px,0)`;
      return true;
    };
  }

  // =====================================================================================================
  // 2 · AIR — UI/UX Design. Wind field: streaks advected through value-noise, cursor adds a vortex.
  // =====================================================================================================
  function wind() {
    const sec = $('#air'), cv = $('.wind', sec); if (reduced) return null;
    const C = canvas2d(cv, 1.25), shown = watch(sec), pr = range(sec), bg = $('.bg', sec);
    addEventListener('resize', () => C.fit());
    const P = Array.from({ length: phone ? 380 : 1100 }, () => spawn({}, true));
    function spawn(o, any) { o.x = any ? Math.random()*C.w : -10; o.y = Math.random()*C.h; o.vx=0; o.vy=0; o.life=2+Math.random()*5; o.age=any?Math.random()*o.life:0; o.warm=Math.random()<.06; return o; }
    return (dt, t) => {
      if (!shown()) return false;
      const c = C.ctx, gust = 1 + pr.p*.8 + Math.min(Math.abs(br.v)/1200,2.5), R = phone?120:200;
      bg.style.transform = `scale(${(1.1-pr.p*.1).toFixed(4)})`;
      const B = box(sec), top = B.top-scrollY, stageTop = top>0?top:Math.min(0,top+B.height-innerHeight);
      const mx = ptr.x, my = ptr.y-stageTop, active = t-ptr.seen < 1.2;
      c.globalCompositeOperation='destination-out'; c.fillStyle=`rgba(0,0,0,${clamp(dt*2.6,.02,.3)})`; c.fillRect(0,0,C.w,C.h);
      c.globalCompositeOperation='lighter'; c.lineCap='round';
      for (const o of P) {
        const n = noise(o.x*.0022, o.y*.0022+t*.07)*TAU*1.4;
        let tx=(38+Math.cos(n)*26)*gust, ty=Math.sin(n)*26*gust-6;
        if (active) { const dx=o.x-mx, dy=o.y-my, d=Math.hypot(dx,dy);
          if (d<R&&d>1) { const k=(1-d/R)*520; tx+=-dy/d*k+ptr.vx*.25*(1-d/R); ty+=dx/d*k+ptr.vy*.25*(1-d/R); } }
        o.vx=lerp(o.vx,tx,clamp(dt*3)); o.vy=lerp(o.vy,ty,clamp(dt*3));
        const x0=o.x,y0=o.y; o.x+=o.vx*dt; o.y+=o.vy*dt; o.age+=dt;
        const life=Math.sin(Math.PI*clamp(o.age/o.life));
        c.strokeStyle=o.warm?`rgba(242,178,75,${.5*life})`:`rgba(225,235,255,${.16*life})`; c.lineWidth=o.warm?1.6:1.1;
        c.beginPath(); c.moveTo(x0,y0); c.lineTo(o.x,o.y); c.stroke();
        if (o.age>o.life||o.x>C.w+20||o.y<-20||o.y>C.h+20||o.x<-40) spawn(o, o.age>o.life);
      }
      c.globalCompositeOperation='source-over';
      return true;
    };
  }

  // =====================================================================================================
  // 3 · WATER — Web Development. Tide rises behind a sine edge; Verlet whip follows the cursor.
  // =====================================================================================================
  function water() {
    const sec = $('#water'), tide = $('.tide', sec), cv = $('.whip', sec); if (reduced) return null;
    const pr = range(sec), shown = watch(sec), C = canvas2d(cv, 1.5);
    addEventListener('resize', () => C.fit());
    const amp = new K.Spring(0, { zeta:.25, omega:3.2 }); let phase = 0;
    const NN = 26, seg = phone?11:16;
    const B = Array.from({ length: NN }, (_,i) => new K.Body(C.w/2, C.h/2+i*seg, 1)); B[0].w=0;
    const L = B.slice(1).map((b,i) => K.link(B[i],b,seg,1));
    const drops = [];
    let hx=C.w/2, hy=C.h/2;
    const step = K.fixed(h => { K.verlet(B,h,0,260,.985); K.constrain(L,10); for (const d of drops) { d.vy+=900*h; d.x+=d.vx*h; d.y+=d.vy*h; d.a-=h*1.1; } });
    return (dt, t) => {
      if (!shown()) return false;
      const lvl=.68-.68*ss(0,.55,pr.p); amp.kick(Math.min(Math.abs(br.v)/900,3)*dt*6); amp.to(0).tick(dt);
      phase+=dt*(1.3+Math.min(Math.abs(br.v)/700,3));
      const A=2+Math.abs(amp.x)*3, pts=[];
      for (let i=0; i<=28; i++) { const x=i/28, y=lvl*(100+A*2)-A+A*Math.sin(x*9+phase)*.6+A*.4*Math.sin(x*17-phase*1.7); pts.push(`${(x*100).toFixed(2)}% ${y.toFixed(2)}%`); }
      tide.style.clipPath=`polygon(0 100%, ${pts.join(',')}, 100% 100%)`;
      const live=fine&&t-ptr.seen<2.5;
      const tx_=live?ptr.x:C.w*(.5+.3*Math.sin(t*.9)), ty_=live?ptr.y:C.h*(.42+.16*Math.sin(t*1.8));
      const ohx=hx,ohy=hy; hx=lerp(hx,tx_,clamp(dt*10)); hy=lerp(hy,ty_,clamp(dt*10));
      B[0].x=B[0].px=hx; B[0].y=B[0].py=hy;
      const sp=Math.hypot(hx-ohx,hy-ohy)/Math.max(dt,1e-3);
      if (sp>900&&drops.length<80) for (let k=0;k<2;k++) { const b=B[NN-1-(Math.random()*6|0)]; drops.push({x:b.x,y:b.y,vx:(b.x-b.px)*90+(Math.random()-.5)*160,vy:(b.y-b.py)*90-120,a:1,r:1+Math.random()*2.2}); }
      step(dt);
      for (let i=drops.length-1;i>=0;i--) if (drops[i].a<=0||drops[i].y>C.h+20) drops.splice(i,1);
      const c=C.ctx; c.clearRect(0,0,C.w,C.h); c.lineCap='round'; c.lineJoin='round';
      const path=n=>{ c.beginPath(); c.moveTo(B[0].x,B[0].y); for (let i=1;i<n-1;i++) c.quadraticCurveTo(B[i].x,B[i].y,(B[i].x+B[i+1].x)/2,(B[i].y+B[i+1].y)/2); c.lineTo(B[n-1].x,B[n-1].y); };
      const layer=(w,rgb,a)=>[[NN,.3],[Math.ceil(NN*.66),.62],[Math.ceil(NN*.33),1]].forEach(([n,k])=>{ path(n); c.lineWidth=w*k; c.strokeStyle=`rgba(${rgb},${a})`; c.stroke(); });
      layer(phone?22:34,'82,184,255',.06); layer(phone?9:13,'120,205,255',.28); layer(phone?2.5:3.5,'235,250,255',.7);
      for (const d of drops) { c.fillStyle=`rgba(200,236,255,${clamp(d.a)*.9})`; c.beginPath(); c.arc(d.x,d.y,d.r,0,TAU); c.fill(); }
      return true;
    };
  }

  // =====================================================================================================
  // 4 · EARTH — App Development. Pillars rise via under-damped springs, dust on impact, code lights up.
  // =====================================================================================================
  function earth() {
    const sec = $('#earth'), stage = $('.stage', sec), pillars = $$('.pillar', sec), bg = $('.bg', sec);
    if (reduced) { pillars.forEach(p => p.classList.add('lit')); return null; }
    const pr = range(sec), shown = watch(sec);
    const cv = document.createElement('canvas'); cv.className='dust'; stage.appendChild(cv); const C = canvas2d(cv,1.5);
    addEventListener('resize', () => C.fit());
    const sp = pillars.map(() => new K.Spring(102, { zeta:.42, omega:13 },.01)), landed = pillars.map(()=>false);
    const shake = new K.Spring(0, { zeta:.22, omega:34 }); const dust = [];
    return (dt, t) => {
      if (!shown()) return false;
      const p=pr.p; let moving=false;
      pillars.forEach((el,i) => {
        const at=.08+i*.11, up=p>at; sp[i].to(up?0:102);
        if (sp[i].tick(dt)) moving=true;
        if (up&&!landed[i]&&sp[i].x<=0) { landed[i]=true; shake.kick(150+i*30);
          const r=el.getBoundingClientRect(), sr=stage.getBoundingClientRect();
          for (let k=0;k<26;k++) dust.push({x:r.left-sr.left+Math.random()*r.width,y:sr.height-4,vx:(Math.random()-.5)*260,vy:-60-Math.random()*180,a:1,r:2+Math.random()*6}); }
        if (!up) landed[i]=false;
        el.style.transform=`translate3d(0,${sp[i].x.toFixed(2)}%,0)`;
        el.classList.toggle('lit', p>at+.16);
      });
      shake.tick(dt);
      const sx=shake.x*.02*Math.sin(t*61), sy=shake.x*.03;
      stage.style.transform=`translate3d(${sx.toFixed(2)}px,${sy.toFixed(2)}px,0)`;
      bg.style.transform=`scale(${(1.08-p*.08).toFixed(4)})`;
      const c=C.ctx; c.clearRect(0,0,C.w,C.h);
      for (let i=dust.length-1;i>=0;i--) { const d=dust[i]; d.vx*=1-dt*1.6; d.vy+=70*dt; d.x+=d.vx*dt; d.y+=d.vy*dt; d.a-=dt*.7; d.r+=dt*9;
        if (d.a<=0) { dust.splice(i,1); continue; }
        c.fillStyle=`rgba(150,140,120,${d.a*.18})`; c.beginPath(); c.arc(d.x,d.y,d.r,0,TAU); c.fill(); }
      return true;
    };
  }

  // =====================================================================================================
  // 5 · FIRE — Motion & Creative. WebGL2 burn reveal. Static fallback: clip-path wipe.
  // =====================================================================================================
  function fire() {
    const sec = $('#fire'), cv = $('.burn', sec), fb = $('.burn-fallback', sec); if (reduced) return null;
    const pr = range(sec), shown = watch(sec);
    const gl = window.Burn && Burn(cv, () => phone ? '/img/fire_v-720.webp' : '/img/fire-2400.webp');
    if (gl) { sec.classList.add('gl'); addEventListener('resize', () => gl.resize()); }
    return (dt, t) => {
      if (!shown()) return false;
      const p = ss(0,.78,pr.p);
      if (gl) gl.draw(p,t); else fb.style.clipPath=`inset(${((1-p)*100).toFixed(2)}% 0 0 0)`;
      return true;
    };
  }

  // =====================================================================================================
  // 6 · BALANCE — four crafts become one. Orbs spiral inward, fuse into white core, lotus opens.
  // =====================================================================================================
  function balance() {
    const sec = $('#balance'), orbs = $$('.orbs span', sec), core = $('.core', sec), lotus = $('.lotus', sec), copy = $('.copy', sec);
    if (reduced) { orbs.forEach(o => o.style.opacity=0); return null; }
    const pr = range(sec), shown = watch(sec);
    return (dt, t) => {
      if (!shown()) return false;
      const p=pr.p, R=Math.min(innerWidth,innerHeight)*(phone?.36:.34), r=R*(1-ss(.04,.58,p));
      orbs.forEach((o,i) => { const a=i*TAU/4+p*TAU*1.6+t*.35, z=Math.sin(a), s=(.75+.25*(z+1)/2)*(1-ss(.5,.64,p)*.6);
        o.style.transform=`translate3d(${(Math.cos(a)*r).toFixed(1)}px,${(z*r*.42-p*40).toFixed(1)}px,0) scale(${s.toFixed(3)})`;
        o.style.opacity=(1-ss(.56,.66,p)).toFixed(3); o.style.zIndex=z>0?2:1; });
      const k=ss(.5,.62,p)*(1-ss(.7,.9,p)*.6); core.style.opacity=k.toFixed(3); core.style.transform=`translateY(${(-p*40).toFixed(1)}px) scale(${(.2+k*1.2).toFixed(3)})`;
      const l=ss(.5,.7,p); lotus.style.opacity=l.toFixed(3); lotus.style.transform=`translate(-50%,-50%) scale(${(.82+l*.18+Math.sin(t*.7)*.004).toFixed(4)})`;
      const cp=ss(.6,.72,p); copy.style.opacity=cp.toFixed(3); copy.style.transform=`translate3d(0,${((1-cp)*30).toFixed(1)}px,0)`;
      return true;
    };
  }

  // =====================================================================================================
  // 7 · CLOSE — lotus tile spins on scroll velocity; footer wordmark lit by cursor-following radial gradient.
  // =====================================================================================================
  function hello() {
    const tile = $('.tile svg'), foot = $('#foot'), lit = $('.word .lit'), word = $('.word');
    if (reduced) return null;
    let rot = 0; const spin = { x: 0 };
    const wr = () => { const b = box(word); return { left:b.left, top:b.top-scrollY, width:b.width, height:b.height }; };
    br.channel({ tok:'drift', imp:'marquee', apply: x => { spin.x=x; } });
    const sx = new K.Spring(.5,'drift'), sy = new K.Spring(.5,'drift'), shownT=watch($('#hello')), shownF=watch(foot);
    return (dt, t) => {
      let awake = false;
      if (shownT()) { rot+=dt*(10+spin.x*.12); tile.style.transform=`rotate(${rot.toFixed(2)}deg)`; awake=true; }
      if (shownF()) { const r=wr(), live=fine&&t-ptr.seen<3;
        sx.to(live?(ptr.x-r.left)/r.width:.5+.35*Math.sin(t*.6)).tick(dt); sy.to(live?(ptr.y-r.top)/r.height:.5+.2*Math.sin(t*1.1)).tick(dt);
        lit.style.setProperty('--mx',(sx.x*100).toFixed(2)+'%'); lit.style.setProperty('--my',(sy.x*100).toFixed(2)+'%'); awake=true; }
      return awake;
    };
  }

  // =====================================================================================================
  // CHROME — comet progress line + element tint of nav & comet head.
  // =====================================================================================================
  function chrome() {
    const nav = $('#nav'), line = $('.comet-line'), head = $('.comet-head'), links = $$('#nav nav a[data-el]');
    const els = ['air','water','earth','fire'].map(id => $('#'+id));
    let cur='', max=1, spans=[], wakeEnd=0;
    const measure = () => {
      const w = $('#wake'); wakeEnd = w.offsetTop+w.offsetHeight-2;
      max = Math.max(document.documentElement.scrollHeight-innerHeight,1);
      spans = els.map(s => [s.id, s.offsetTop, s.offsetTop+s.offsetHeight]);
    };
    addEventListener('load', measure); addEventListener('resize', measure);
    return () => {
      const p = scrollY/max, mid = scrollY+innerHeight/2;
      nav.classList.toggle('away', scrollY > wakeEnd);
      line.style.transform=`scaleX(${p.toFixed(4)})`;
      head.style.transform=`translate3d(${(p*(innerWidth-6)).toFixed(1)}px,0,0) scale(${(1+Math.min(Math.abs(br.v)/1500,1.6)).toFixed(3)})`;
      let el=''; for (const [id,a,b] of spans) if (mid>a&&mid<b) el=id;
      if (el!==cur) { cur=el; root.style.setProperty('--el',el?`var(--${el})`:'var(--glow)'); links.forEach(a=>a.classList.toggle('on',a.dataset.el===el)); }
      return false;
    };
  }
});
