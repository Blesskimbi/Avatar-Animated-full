/* Cinematic Scroll Flows: the motion vocabulary Michael approved on the Christian Lee Ent. v2 site (2026-10-03).
   Each flow is one function. Pick 4–6 per site; don't use them all.
   Reduced motion and JS off never hide content: every flow's reduced branch leaves its end state visible, base.css lays out the finished hero (fix 2026-10-05).
   Needs vendor/gsap.min.js, ScrollTrigger.min.js, SplitText.min.js and lenis.min.js loaded first (defer).
   Usage:  const F = Flows.init();  F.heroWindow({...}); F.wordLight('#statement'); ...  then F.refreshOnLoad();
   Reference build: ~/code/christian-lee-ent/public/main.js (branch redesign-v2). */
window.Flows = (() => {
  const $ = (s, r = document) => typeof s === 'string' ? r.querySelector(s) : s;
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const desk = () => matchMedia('(min-width: 900px)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let lenis;

  /* Lenis smooth scroll driven by GSAP's ticker. Anchor links use lenis.scrollTo. Off when reduced motion is on. */
  function init({ lerp = .1 } = {}) {
    gsap.registerPlugin(ScrollTrigger, SplitText);
    document.documentElement.classList.add('flows');
    if (reduce) { document.documentElement.classList.add('reduce'); return api; }
    lenis = new Lenis({ lerp });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
      const t = a.getAttribute('href'); if (t.length < 2) return;
      e.preventDefault(); lenis.scrollTo(t === '#top' ? 0 : t, { duration: 1.6 });
    }));
    return api;
  }

  /* Loader with real progress (fonts + LCP image): 0.5 s floor, 1.6 s cap, then a clip-path curtain lifts. Calls done(). */
  function loader({ el = '#loader', count = '#loaderCount', lcpImg, done = () => {} } = {}) {
    const L = $(el), C = $(count), t0 = performance.now(), p = { v: 0 }, set = () => C && (C.textContent = String(Math.round(p.v)).padStart(3, '0'));
    if (lenis) lenis.stop();
    if (reduce || !L) { L && L.remove(); lenis && lenis.start(); done(); return; }
    const img = $(lcpImg);
    gsap.to(p, { v: 86, duration: .8, ease: 'power2.out', onUpdate: set });
    Promise.race([Promise.all([document.fonts?.ready, img?.decode?.().catch(() => {})]), new Promise(r => setTimeout(r, 1600))]).then(() =>
      setTimeout(() => gsap.timeline()
        .to(p, { v: 100, duration: .35, onUpdate: set })
        .to(L, { clipPath: 'inset(0 0 100% 0)', duration: .9, ease: 'expo.inOut', onComplete: () => L.remove() })
        .add(done, '-=.45'), Math.max(0, 500 - (performance.now() - t0))));
  }

  /* FLOW 1: hero film window. A giant wordmark with an empty slot between the words; the media layer is clipped to the slot,
     opens on intro, then scroll expands it to full screen while the words part and the real headline rises.
     Markup: section(pinned) > .stage > .media(img+video) + h1 > span.l + span#slot + span.r, plus #over (headline, CTAs). */
  function heroWindow({ section, stage, media, slot, left, right, fadeOut = [], over, shadeVar = '--shade' }) {
    const S = $(stage), M = $(media), SL = $(slot);
    const clip = () => { const s = S.getBoundingClientRect(), r = SL.getBoundingClientRect();
      return `inset(${r.top - s.top}px ${s.right - r.right}px ${s.bottom - r.bottom}px ${r.left - s.left}px round 14px)`; };
    const mid = () => { const s = S.getBoundingClientRect(), r = SL.getBoundingClientRect(), cy = (r.top + r.bottom) / 2 - s.top;
      return `inset(${cy}px ${s.right - r.right}px ${s.height - cy}px ${r.left - s.left}px round 14px)`; };
    // Reduced motion: the finished hero. Nothing is hidden: base.css lays the kicker, wordmark, tagline, headline and facts out as one static column.
    if (reduce) { gsap.set(over, { autoAlpha: 1 }); return { intro: (then = () => {}) => then() }; }
    gsap.set(M, { clipPath: mid() }); gsap.set([left, right], { yPercent: 105, autoAlpha: 0 }); gsap.set(fadeOut, { autoAlpha: 0, y: 14 }); gsap.set(over, { autoAlpha: 0 });
    const scroll = () => {
      lenis && lenis.start();
      gsap.timeline({ scrollTrigger: { trigger: section, start: 'top top', end: () => '+=' + innerHeight * 1.3, pin: true, scrub: .8, anticipatePin: 1, invalidateOnRefresh: true } })
        .fromTo(M, { clipPath: clip }, { clipPath: 'inset(0px 0px 0px 0px round 0px)', ease: 'power2.inOut', duration: 1 }, 0)
        .to(left, { xPercent: -60, autoAlpha: 0, ease: 'power2.in', duration: .7 }, 0)
        .to(right, { xPercent: 60, autoAlpha: 0, ease: 'power2.in', duration: .7 }, 0)
        .to(fadeOut, { autoAlpha: 0, duration: .3 }, 0)
        .to(M, { [shadeVar]: 1, duration: .6 }, .4)
        .fromTo(over, { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: .5, ease: 'power3.out' }, .75)
        .to({}, { duration: .35 });
      ScrollTrigger.refresh();
    };
    const intro = (then = () => {}) => gsap.timeline({ defaults: { ease: 'expo.out' }, onComplete: () => { scroll(); then(); } })
      .to(M, { clipPath: clip(), duration: 1.4, ease: 'expo.inOut' })
      .to([left, right], { yPercent: 0, autoAlpha: 1, duration: 1.3, stagger: .08 }, '-=.75')
      .to(fadeOut, { autoAlpha: 1, y: 0, duration: 1, stagger: .08 }, '-=.9');
    return { intro };
  }

  /* FLOW 2: words light up as you read (opacity .16 → 1, scrubbed). CSS: .w{opacity:.16} */
  function wordLight(el, { start = 'top 78%', end = 'bottom 45%' } = {}) {
    const st = SplitText.create(el, { type: 'words', wordsClass: 'w', aria: 'none' });
    if (reduce) return gsap.set(st.words, { opacity: 1 });
    gsap.to(st.words, { opacity: 1, stagger: .1, ease: 'none', scrollTrigger: { trigger: el, start, end, scrub: true } });
  }

  /* FLOW 3: pinned image sequence on a canvas (the object turns as you scroll). Frames are WebP; the subject sits on pure black.
     subject: where the subject is in the frame (cx, cy, width as a fraction of frame width); place: where it goes on screen. */
  function imageSequence({ section, stage, canvas, frames, url, mobileFrames, mobileUrl, subject = { cx: .5, cy: .44, w: .33 },
    placeDesk = { x: .29, y: .5, size: c => Math.min(c.width * .4, c.height * .62) }, placeMob = { x: .5, y: .25, size: c => Math.min(c.width * .58, c.height * .3) },
    length = 2.2, onProgress = () => {}, timeline = () => {} }) {
    const cv = $(canvas), ctx = cv.getContext('2d'), d = desk();
    const N = d ? frames : (mobileFrames || frames), U = d ? url : (mobileUrl || url), img = new Array(N); let cur = 0, started = false;
    const draw = i => { cur = i; let f = img[i]; for (let k = 1; !f && k < N; k++) f = img[i - k] || img[i + k]; if (!f) return;
      const P = d ? placeDesk : placeMob, w = P.size(cv) / subject.w, h = w * f.height / f.width;
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(f, cv.width * P.x - w * subject.cx, cv.height * P.y - h * subject.cy, w, h); };
    const size = () => { const r = Math.min(devicePixelRatio || 1, d ? 1.5 : 2); cv.width = cv.clientWidth * r; cv.height = cv.clientHeight * r; draw(cur); };
    const load = () => { if (started) return; started = true;
      [0, N - 1, ...Array.from({ length: N - 2 }, (_, i) => i + 1)].forEach((i, k) => setTimeout(() => {
        const im = new Image(); im.decoding = 'async'; im.src = U(i); im.onload = () => { img[i] = im; if (i === cur || !img[cur]) draw(cur); };
      }, k < 2 ? 0 : 12 * k)); };
    new IntersectionObserver(([e]) => e.isIntersecting && load(), { rootMargin: '150% 0px' }).observe($(section));
    addEventListener('resize', size); size();
    if (reduce) { load(); cur = N - 1; return; }
    const o = { f: 0 };
    const tl = gsap.timeline({ scrollTrigger: { trigger: section, start: 'top top', end: () => '+=' + innerHeight * length, pin: stage, scrub: .6, anticipatePin: 1, onUpdate: s => onProgress(s.progress) } });
    tl.to(o, { f: N - 1, ease: 'none', duration: 1, onUpdate: () => draw(Math.round(o.f)) }, 0);
    timeline(tl); tl.to({}, { duration: .15 });
    return tl;
  }

  /* FLOW 4: pinned horizontal track (desktop) with inner image parallax; phones get stacked cards that rise in. */
  function hTrack({ section, pin, track, cards, media = 'img, video', bar }) {
    const mm = gsap.matchMedia();
    mm.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
      const T = $(track), dist = () => T.scrollWidth - innerWidth;
      const h = gsap.to(T, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: section, pin, start: 'top top', end: () => '+=' + dist(), scrub: 1,
        invalidateOnRefresh: true, anticipatePin: 1, onUpdate: s => bar && gsap.set(bar, { scaleX: s.progress }) } });
      $$(cards).forEach(c => {
        gsap.fromTo(c.querySelectorAll(media), { xPercent: -5 }, { xPercent: 5, ease: 'none', scrollTrigger: { trigger: c, containerAnimation: h, start: 'left right', end: 'right left', scrub: true } });
      });
    });
    mm.add('(max-width: 899px) and (prefers-reduced-motion: no-preference)', () => $$(cards).forEach(c => gsap.from(c, { autoAlpha: 0, y: 50, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: c, start: 'top 88%' } })));
  }

  /* FLOW 5: marquee whose speed (and direction) follows scroll velocity. */
  function velocityMarquee(el, { duration = 38 } = {}) {
    const E = $(el); E.style.animation = 'none'; if (reduce) return;
    const mq = gsap.to(E, { xPercent: -50, repeat: -1, duration, ease: 'none' });
    ScrollTrigger.create({ onUpdate: s => { const v = Math.min(Math.abs(s.getVelocity()) / 300, 6), dir = s.direction < 0 ? -1 : 1;
      gsap.to(mq, { timeScale: dir * (1 + v), duration: .25, overwrite: true }); gsap.to(mq, { timeScale: dir, duration: 1.2, delay: .25 }); } });
  }

  /* FLOW 6: sticky stacked cards. CSS does the stacking (position:sticky; top: calc(96px + var(--i)*22px));
     this settles each card back (scale .94, brightness .72) as the next arrives. */
  function stackCards(cards) {
    if (reduce) return;
    const C = $$(cards);
    C.forEach((c, i) => { if (i === C.length - 1) return;
      gsap.to(c, { scale: .94, filter: 'brightness(.72)', ease: 'none', scrollTrigger: { trigger: C[i + 1], start: 'top 75%',
        end: () => 'top ' + (parseFloat(getComputedStyle(C[i + 1]).top) || 96) + 'px', scrub: true } }); });
  }

  /* FLOW 7: clip-wipe reveal (portrait or any media): bottom-up inset wipe with a scale settle inside. */
  function clipWipe(el, { radius = 18 } = {}) {
    if (reduce) return;
    gsap.fromTo(el, { clipPath: `inset(100% 0% 0% 0% round ${radius}px)` }, { clipPath: `inset(0% 0% 0% 0% round ${radius}px)`, duration: 1.5, ease: 'expo.inOut', scrollTrigger: { trigger: el, start: 'top 80%' } });
    gsap.fromTo($(el).querySelector('img,video'), { scale: 1.25 }, { scale: 1, duration: 1.8, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 80%' } });
  }

  /* FLOW 8: masked line reveals for every display heading (re-splits after fonts load), plus soft fade-ups. */
  function lineReveals(sel = '.display', { fades = '.eyebrow, .lede', skip } = {}) {
    if (reduce) return;
    $$(sel).forEach(h => { if (skip && h.closest(skip)) return;
      SplitText.create(h, { type: 'lines', mask: 'lines', autoSplit: true, aria: /^H\d/.test(h.tagName) ? 'auto' : 'none',
        onSplit: s => gsap.from(s.lines, { yPercent: 110, duration: 1.2, ease: 'expo.out', stagger: .09, scrollTrigger: { trigger: h, start: 'top 86%' } }) }); });
    $$(fades).forEach(el => gsap.from(el, { autoAlpha: 0, y: 18, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%' } }));
  }

  /* FLOW 9: giant footer wordmark rising letter by letter. Size it to fit: font-size ≈ 13.5vw for ~18 characters. */
  function footerChars(el) {
    if (reduce) return;
    const s = SplitText.create(el, { type: 'chars', mask: 'chars' });
    gsap.from(s.chars, { yPercent: 100, stagger: .025, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 95%' } });
  }

  /* Small helpers: magnetic CTAs (fine pointers only), frame scale-up, slow parallax, lazy video loops. */
  function magnetic(sel = '.magnetic') { if (!fine || reduce) return; $$(sel).forEach(b => {
    const x = gsap.quickTo(b, 'x', { duration: .5, ease: 'power3' }), y = gsap.quickTo(b, 'y', { duration: .5, ease: 'power3' });
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * .3); y((e.clientY - r.top - r.height / 2) * .4); });
    b.addEventListener('pointerleave', () => { x(0); y(0); }); }); }
  function frameOpen(el) { if (reduce) return; gsap.fromTo(el, { scale: .86, borderRadius: 34 }, { scale: 1, borderRadius: 18, ease: 'none', scrollTrigger: { trigger: el, start: 'top 95%', end: 'top 25%', scrub: true } }); }
  function parallax(el, trigger, amt = 7) { if (reduce) return; gsap.fromTo(el, { yPercent: -amt, scale: 1.12 }, { yPercent: amt, scale: 1.12, ease: 'none', scrollTrigger: { trigger, start: 'top bottom', end: 'bottom top', scrub: true } }); }
  function lazyLoops(sel = 'video[data-src]') {
    if (reduce) return; // reduced motion: loops stay on their poster image (spec U3 row 8)
    const io = new IntersectionObserver(es => es.forEach(e => { const v = e.target;
      if (e.isIntersecting) { if (!v.src) { v.src = v.dataset.src; v.addEventListener('playing', () => v.classList.add('on'), { once: true }); } v.play().catch(() => {}); }
      else if (!v.paused) v.pause(); }), { rootMargin: '25% 25%' });
    $$(sel).forEach(v => io.observe(v));
  }
  function refreshOnLoad() { addEventListener('load', () => ScrollTrigger.refresh()); document.fonts?.ready.then(() => ScrollTrigger.refresh()); }

  const api = { init, loader, heroWindow, wordLight, imageSequence, hTrack, velocityMarquee, stackCards, clipWipe, lineReveals, footerChars,
    magnetic, frameOpen, parallax, lazyLoops, refreshOnLoad, reduce, get lenis() { return lenis; } };
  return api;
})();
