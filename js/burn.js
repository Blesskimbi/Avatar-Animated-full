/* Fire chapter: burn reveal (WebGL2, raw). The volcano burns into view from the bottom up.
   A fragment's "fuel" v = height + fbm noise; it is revealed once the scroll-driven front p passes v.
   Just behind the front the paper chars (dark), right at it a hot rim glows (black-body ramp: red → orange → white),
   and embers ride the heat upward from the front: hashed cells, each a point that rises, drifts and fades.
   Tiers: full (DPR ≤ 2) · lite (DPR 1, fewer octaves) · static (no WebGL2: CSS clip fallback in site.js). */
window.Burn = function (canvas, src) {
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;
  const lite = matchMedia('(max-width: 699px)').matches || (navigator.hardwareConcurrency || 8) <= 4;
  const vs = `#version 300 es
  in vec2 a; out vec2 uv; void main(){ uv = a * .5 + .5; gl_Position = vec4(a, 0, 1); }`;
  const fs = `#version 300 es
  precision highp float;
  in vec2 uv; out vec4 o;
  uniform sampler2D img; uniform float p, t, ar, iar; uniform int oct;
  float h(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3.-2.*f);
    return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 q){ float s = 0., a = .5; for (int i = 0; i < 6; i++){ if (i >= oct) break; s += a * n(q); q *= 2.03; a *= .5; } return s; }
  vec3 heat(float k){ return clamp(vec3(1.7*k, .82*k*k, .55*k*k*k*k), 0., 1.); }
  void main(){
    vec2 c = uv - .5; if (ar > iar) c.y *= iar / ar; else c.x *= ar / iar; vec2 iu = vec2(c.x + .5, .5 - c.y);
    vec2 q = vec2(uv.x * ar, uv.y);
    float v = uv.y * .78 + fbm(q * 3.2 + vec2(0., -t * .06)) * .42;
    float f = p * 1.35 - .12;
    float d = f - v;
    vec3 col = texture(img, iu).rgb;
    float shown = smoothstep(0., .02, d);
    float char = smoothstep(.09, 0., d) * shown;
    col *= 1. - char * .72;
    float rim = exp(-abs(d) * 95.) * step(-.03, d);
    float flick = .75 + .25 * n(q * 18. + t * 3.);
    vec3 glow = heat(rim * flick) * 1.9;
    vec3 em = vec3(0);
    for (int L = 0; L < 2; L++){
      float sc = L == 0 ? 26. : 48.;
      vec2 g = q * sc; g.y -= t * (L == 0 ? 2.2 : 3.4); vec2 id = floor(g), fp = fract(g);
      float r = h(id + float(L) * 7.);
      vec2 pp = vec2(.2 + .6 * h(id + 3.), .2 + .6 * fract(r * 13.)) + .12 * vec2(sin(t * 2. + r * 40.), 0.);
      float dd = length(fp - pp);
      float near = smoothstep(.22, 0., abs(d - .06 - r * .18)) * step(.86, r);
      em += heat(.9) * smoothstep(.09, 0., dd) * near * (.6 + .4 * sin(t * 9. + r * 60.));
    }
    vec3 outc = col * shown + glow + em;
    float mx = max(outc.r, max(outc.g, outc.b));
    outc /= max(mx, 1.);
    float A = clamp(max(shown, max(outc.r, max(outc.g, outc.b))), 0., 1.);
    o = vec4(outc, A);
  }`;
  const sh = (type, s) => { const x = gl.createShader(type); gl.shaderSource(x, s); gl.compileShader(x);
    if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(x)); return null; } return x; };
  const pr = gl.createProgram(), v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
  if (!v || !f) return null;
  gl.attachShader(pr, v); gl.attachShader(pr, f); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n), uP = U('p'), uT = U('t'), uAr = U('ar'), uIar = U('iar');
  gl.uniform1i(U('oct'), lite ? 4 : 6); gl.uniform1i(U('img'), 0);
  const tex = gl.createTexture(); let iar = 16/9, ready = false;
  const im = new Image(); im.decoding = 'async';
  im.onload = () => { gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    iar = im.naturalWidth / im.naturalHeight; ready = true; api.draw(api.p, api.t); };
  im.src = src();
  const dpr = () => Math.min(devicePixelRatio || 1, lite ? 1 : 2);
  const api = {
    tier: lite ? 'lite' : 'full', p: 0, t: 0, get ready() { return ready; },
    resize() { const r = canvas.getBoundingClientRect(), d = dpr(); canvas.width = Math.round(r.width * d); canvas.height = Math.round(r.height * d); gl.viewport(0, 0, canvas.width, canvas.height); },
    draw(p, t) { api.p = p; api.t = t; if (!ready) return;
      gl.uniform1f(uP, p); gl.uniform1f(uT, t); gl.uniform1f(uAr, canvas.width / canvas.height); gl.uniform1f(uIar, iar);
      gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); },
  };
  api.resize();
  if (window.ResizeObserver) new ResizeObserver(() => { api.resize(); api.draw(api.p, api.t); }).observe(canvas);
  return api;
};
