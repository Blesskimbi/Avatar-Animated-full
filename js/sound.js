/* Soundtrack — floating control (bottom-right).
   Progress ring in the current element's colour, five bars driven by real frequency bands (Web Audio analyser),
   and a pill label on hover. Browsers need a gesture for sound, so the press starts it;
   the file is fetched only when someone shows intent (hover, focus or first interaction). */
(() => {
  const SRC = document.querySelector('meta[name="soundtrack"]')?.content || '/audio/soundtrack.m4a', VOL = .5, BPM = 100;
  const btn = document.querySelector('.tune'), bars = [...btn.querySelectorAll('.tune-bars i')], prog = btn.querySelector('.prog'), sub = btn.querySelector('.tune-sub');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let audio = null, ctx = null, gain = null, an = null, bins = null, playing = false, raf = 0, fadeT = 0;

  addEventListener('load', () => { btn.classList.add('ready'); setTimeout(() => btn.classList.add('hint'), 1400); setTimeout(() => btn.classList.remove('hint'), 5200); });

  function warm() {
    if (audio) return;
    audio = new Audio(); audio.src = SRC; audio.loop = true; audio.preload = 'auto'; audio.crossOrigin = 'anonymous';
    audio.addEventListener('playing', () => set(true));
    audio.addEventListener('pause', () => set(false));
  }
  function graph() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); gain = ctx.createGain(); gain.gain.value = 0; an = ctx.createAnalyser(); an.fftSize = 256; an.smoothingTimeConstant = .8;
    ctx.createMediaElementSource(audio).connect(gain); gain.connect(an); an.connect(ctx.destination); bins = new Uint8Array(an.frequencyBinCount);
  }
  const fade = (to, ms, then) => { clearTimeout(fadeT);
    if (gain) { const t = ctx.currentTime; gain.gain.cancelScheduledValues(t); gain.gain.setValueAtTime(gain.gain.value, t); gain.gain.linearRampToValueAtTime(to, t + ms / 1000); }
    else audio.volume = to;
    if (then) fadeT = setTimeout(then, ms + 30); };

  const set = on => { playing = on; btn.setAttribute('aria-pressed', on); btn.setAttribute('aria-label', on ? 'Pause the soundtrack' : 'Play the soundtrack');
    sub.textContent = on ? 'Now playing' : 'Play the soundtrack';
    if (on && !raf) raf = requestAnimationFrame(tick); if (!on) bars.forEach(b => b.style.transform = ''); };

  const BANDS = [[1,3],[3,8],[8,20],[20,44],[44,100]];
  function tick(ms) {
    raf = 0; if (!playing) return;
    if (an && !reduced) { an.getByteFrequencyData(bins);
      const lv = BANDS.map(([a,b]) => { let s = 0; for (let i = a; i < b; i++) s += bins[i]; return s / (b - a) / 255; });
      [lv[0],lv[2],lv[1],lv[3],lv[4]].forEach((v, i) => bars[i].style.transform = `scaleY(${Math.min(1, .16 + Math.pow(v, 1.4) * 1.25).toFixed(3)})`);
    } else { const beat = Math.pow(Math.max(0, Math.cos(ms / 1000 * Math.PI * BPM / 60)), 6);
      bars.forEach((b, i) => b.style.transform = `scaleY(${reduced ? .5 : (.3 + .5 * beat * (1 - Math.abs(i - 2) / 3)).toFixed(3)})`); }
    if (audio.duration) prog.style.strokeDashoffset = (1 - audio.currentTime / audio.duration).toFixed(4);
    raf = requestAnimationFrame(tick);
  }

  const intent = () => { ['pointermove','touchstart','scroll','keydown'].forEach(e => removeEventListener(e, intent)); setTimeout(warm, 400); };
  addEventListener('load', () => ['pointermove','touchstart','scroll','keydown'].forEach(e => addEventListener(e, intent, { passive: true })));
  btn.addEventListener('pointerenter', warm); btn.addEventListener('focus', warm);
  btn.addEventListener('click', () => {
    btn.classList.remove('hint'); warm(); graph();
    if (playing) { fade(0, 700, () => audio.pause()); return; }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    const p = audio.play(); fade(VOL, 1800);
    if (p && p.catch) p.catch(() => set(false));
  });
  document.addEventListener('visibilitychange', () => { if (ctx && !document.hidden && playing && ctx.state === 'suspended') ctx.resume(); });
})();
