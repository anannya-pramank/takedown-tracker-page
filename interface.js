/* Everything after the intro: capsule ribbons, word sphere, rotating panels, wave heading, before/after, menu, crosshair. */
(() => {
const $q = s => document.querySelector(s), all$ = s => [...document.querySelectorAll(s)], clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
const mouse = { x: -99, y: -99 };
const live = [];                                              // [element, tick(ms, rect)]: only runs while on screen
const seen = new Set(), io = new IntersectionObserver(es => es.forEach(e => seen[e.isIntersecting ? 'add' : 'delete'](e.target)), { rootMargin: '80px' });
const onScreen = (n, f) => { live.push([n, f]); io.observe(n); };

// ---- capsule ribbon (WebGL2, instanced) -------------------------------------------
const VS = `#version 300 es
layout(location=0) in vec4 i; layout(location=1) in float j; uniform vec2 R,sz; out vec2 u; flat out float L;
void main(){vec2 v=vec2(gl_VertexID&1,gl_VertexID>>1); u=v; L=j; vec2 p=(v-.5)*(sz+4.); float c=cos(i.z),s=sin(i.z);
 p=mat2(c,s,-s,c)*p*i.w+i.xy; gl_Position=vec4(p.x/R.x*2.-1.,1.-p.y/R.y*2.,0,1);}`;
const FS = `#version 300 es
precision highp float; in vec2 u; flat in float L; uniform vec2 sz; uniform sampler2D tex; out vec4 o;
void main(){vec2 p=(u-.5)*(sz+4.); float r=sz.x*.5; p.y=max(abs(p.y)-(sz.y*.5-r),0.); float d=length(p)-r, a=smoothstep(.8,-.8,d);
 vec2 t=(u-.5)*(sz+4.)/sz+.5; vec3 c=texture(tex,vec2((L+clamp(t.x,.02,.98))/12.,clamp(t.y,0.,1.))).rgb; c*=1.-.16*smoothstep(-r*.4,0.,d); o=vec4(c*a,a);}`;
const PATH = {
  hero: { n: 46, w: W => clamp(W * .054, 44, 96), k: 2.75, at: (s, T, sc) => { const a = s * 6.2 + T * .32 + sc * 2; return [-.03 + 1.07 * s, .10 + .60 * s ** 1.1 + .075 * Math.sin(a), -.42 + .62 * Math.sin(a * 1.07 + .6), .92 + .14 * Math.sin(a * .9 + 2)]; } },
  foot: { n: 30, w: W => clamp(W * .05, 46, 86), k: 1.75, at: (s, T, sc, W) => { const a = s * 7 + T * .45 + sc * 4; const n = W < 700; return [(n ? .84 : .5) + (n ? .09 : .20) * Math.sin(a) + .05 * Math.sin(a * 2.1), -.08 + 1.16 * s, .9 * Math.cos(a), .95 + .12 * Math.cos(a)]; } },
};
const ribbon = (cv, img) => {
  const gl = !REDUCE && cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true }); if (!gl) { cv.classList.add('flat'); return; }
  const P = PATH[cv.dataset.path], p = gl.createProgram();
  [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); });
  gl.linkProgram(p); gl.useProgram(p);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const d = new Float32Array(P.n * 5); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d.byteLength, gl.DYNAMIC_DRAW);
  [[0, 4, 0], [1, 1, 16]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 20, o); gl.vertexAttribDivisor(l, 1); });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const uR = gl.getUniformLocation(p, 'R'), uS = gl.getUniformLocation(p, 'sz');
  onScreen(cv, (ms, r) => {
    const D = Math.min(devicePixelRatio || 1, 1.75), w = Math.round(r.width * D), h = Math.round(r.height * D); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const pw = P.w(r.width) * D, sc = -r.top / innerHeight;
    for (let i = 0; i < P.n; i++) { const [x, y, a, s] = P.at(i / (P.n - 1), ms / 1000, sc, r.width); d.set([x * w, y * h, a, s, (i * 5) % 12], i * 5); }
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); gl.uniform2f(uR, w, h); gl.uniform2f(uS, pw, pw * P.k); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, P.n);
  });
};
const im = new Image(); im.onload = () => all$('.ribbon').forEach(c => ribbon(c, im)); im.src = 'assets/ribbon.webp';

// ---- word sphere ---------------------------------------------------------------------
const cloud = $q('#cloud'), words = [...cloud.children];
const pts = words.map((n, i) => { const y = 1 - (i + .5) / words.length * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
let turn = 0, hold = false; cloud.addEventListener('pointerenter', () => hold = true); cloud.addEventListener('pointerleave', () => hold = false);
const spinCloud = r => {
  const c = Math.cos(turn), s = Math.sin(turn), R = Math.min(r.width * .34, 200), RY = Math.min(r.height * .42, 190);
  words.forEach((n, i) => { const [x, y, z] = pts[i], X = x * c + z * s, Z = z * c - x * s, k = (Z + 1) / 2; n.style.transform = `translate(-50%,-50%) translate(${(X * R).toFixed(1)}px,${(y * RY).toFixed(1)}px) scale(${(.55 + k * .6).toFixed(3)})`; n.style.opacity = (.22 + k * .78).toFixed(2); n.style.zIndex = Math.round(k * 50); n.style.pointerEvents = k > .45 ? '' : 'none'; });
};
spinCloud(cloud.getBoundingClientRect()); if (!REDUCE) onScreen(cloud, (ms, r) => { if (!hold) turn += .0042; spinCloud(r); });

// ---- rotating panels, law bars, wave ---------------------------------------------------
if (!REDUCE) {
  const cl = $q('.cluster'); onScreen($q('.process'), (ms, r) => { cl.style.transform = `rotateX(-9deg) rotateY(${(-r.top / innerHeight * 95 + ms * .009).toFixed(2)}deg)`; });
  const bars = all$('.bar'); onScreen($q('#legal'), (ms, r) => { const p = clamp((innerHeight - r.top) / (innerHeight + r.height)); bars.forEach(b => b.style.setProperty('--m', ((.5 - p) * 26).toFixed(2))); });
}
const wave = $q('.wave'); wave.innerHTML = [...wave.textContent].map((c, i) => `<span aria-hidden="true" style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</span>`).join('');

// ---- before / after: the edge follows the cursor --------------------------------------
const cmp = $q('#compare'); cmp.style.setProperty('--at', '50%');
cmp.addEventListener('pointermove', e => { const r = cmp.getBoundingClientRect(); cmp.style.setProperty('--at', clamp((e.clientX - r.left) / r.width, .02, .98) * 100 + '%'); });

// ---- menu: only lettering, and only when asked for --------------------------------------
const nav = $q('#nav'); let lastY = scrollY, touchShow = false;
const menu = () => { const ok = !window.INTRO || INTRO.done(); nav.classList.toggle('show', ok && (FINE ? mouse.y >= 0 && mouse.y < 96 : touchShow) || nav.contains(document.activeElement)); };
addEventListener('scroll', () => { const y = scrollY; if (Math.abs(y - lastY) > 6) { touchShow = y < lastY; lastY = y; } menu(); }, { passive: true });
nav.addEventListener('focusin', menu); nav.addEventListener('focusout', () => setTimeout(menu));

// ---- crosshair -----------------------------------------------------------------------------
const cur = $q('#cursor'), tip = cur.lastElementChild;
const read = t => {
  if (!t || !t.closest) return;
  const act = t.closest('a,button,[data-fig],#ilabel,tbody tr,th button'), dark = t.closest('[data-dark]'), inStage = t.closest('#stage');
  cur.classList.toggle('act', !!act); cur.classList.toggle('dark', !!dark || !!inStage && $q('#stage').dataset.dark === 'yes'); cur.classList.toggle('hide', !!t.closest('input,select'));
  const f = t.closest('[data-fig]'), sp = f && FIG[+f.dataset.fig], s = t.closest('.spine.on'); tip.textContent = sp ? `${fmt(sp.n)} ${sp.n === 1 ? 'entry' : 'entries'}. Open` : s ? 'Open' : '';
};
if (FINE) {
  document.documentElement.classList.add('aimed');
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mouse.x = e.clientX; mouse.y = e.clientY; cur.style.transform = `translate(${mouse.x}px,${mouse.y}px)`; cur.classList.add('in'); cur.classList.toggle('flip', mouse.x > innerWidth - 230); read(e.target); menu(); }, { passive: true });
  addEventListener('scroll', () => { if (mouse.x >= 0) read(document.elementFromPoint(mouse.x, mouse.y)); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { cur.classList.remove('in'); mouse.y = -99; menu(); });
  addEventListener('pointerdown', () => cur.firstElementChild.animate([{ transform: 'scale(1)' }, { transform: 'scale(.6)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }));
}

const tick = ms => { requestAnimationFrame(tick); for (const [n, f] of live) if (seen.has(n)) f(ms, n.getBoundingClientRect()); };
requestAnimationFrame(tick);
})();
