/* Scroll intro: tower and polar 403 grid -> stop screen -> pink tear -> the name, shot down letter by letter -> sheet -> slider.
   Raw WebGL2, no libraries. Classic script: runs after the page script and reuses its helpers (S, DATA, openFig, tally...). */
(() => {
const $q = s => document.querySelector(s), intro = $q('#intro'), stage = $q('#stage'), cv = $q('#gl'), root = document.documentElement;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const seg = (x, a, b) => clamp((x - a) / (b - a)), ease = t => t * t * (3 - 2 * t), out = t => 1 - (1 - t) ** 3, inOut = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;

// ---- timeline, in screens of scroll ---------------------------------------
const TL = { scene: [.3, 4.1], blob: [4.4, 5.55], shots: [5.75, 7.75], sheet: [8.2, 9.2], panel: [9.3, 10], end: 10.7 };
intro.style.setProperty('--len', TL.end + 1);

const gl = !REDUCE && cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
if (!gl) root.classList.add('intro-static');

// ---- shader ----------------------------------------------------------------
const SCENE = `#version 300 es
precision highp float;
uniform vec2 R,S,pole,M; uniform float T,blob,q,dpr,type;
uniform float edge; uniform sampler2D far,near,win,txt; out vec4 o;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float st(float a,float b,float x){return smoothstep(a,b,x);}
float ln(float a,float b,float x){return clamp((x-a)/(b-a),0.,1.);}
float hv; vec4 fgd(vec2 t){vec2 nt=t+M*14.; nt.x+=(t.x<S.x*.5?-1.:1.)*(S.x*.5-hv)*edge; nt.x=t.x<S.x*.5?max(nt.x,2.):min(nt.x,S.x-2.);
  vec4 f=texture(far,(t+M*5.)/S),n=texture(near,nt/S);return n+f*(1.-n.a);}
const float TAU=6.2831853;
void main(){
  vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y); vec4 col=vec4(0);
  // ---- torn blob mask: radius pushed about by noise, frayed at the rim
  vec2 c=p-R*vec2(.5,.52); float dg=length(R)*.5, r0=length(c)/dg, an=atan(c.y,c.x);
  float big=fbm(vec2(cos(an),sin(an))*1.4+blob*1.6)-.5, fray=fbm(c/dg*9.+3.)-.5, fine=fbm(c/dg*34.)-.5;
  float rr=blob*1.75, dm=rr-r0*(1.+big*.75)-(fray*.26+fine*.07)*smoothstep(0.,.35,rr);
  float mask=st(-.004,.012,dm)*step(.001,blob);
  // pinwheel arms that lead the blob in
  float arm=st(.55,1.,sin(an*3.-log(r0+.02)*3.2+T*.4+blob*9.))*st(.0,.08,blob)*(1.-st(.18,.42,blob))*st(rr*2.6+.05,rr*.9,r0);
  if(mask<1.){
    float k=max(R.x/S.x,R.y/S.y), zoom=1.+.10*st(.0,.9,q); vec2 anc=vec2(S.x*.5,S.y);
    vec2 t=(p-vec2(R.x*.5,R.y))/k/zoom+anc; hv=R.x/k/zoom*.5;
    vec2 pl=pole; vec2 d=(t-pl)/1150.; float r=length(d), px=1./(1150.*k*zoom);
    vec3 sky=mix(vec3(.427,.588,.824),vec3(.665,.82,.968),clamp(t.y/S.y,0.,1.));
    vec3 bg=sky;
    float wipe=1.-pow(1.-ln(0.,.2,q),2.6), sh=ln(.76,.87,q);
    float Rd=mix(2.2,.092,wipe)*(1.-sh*sh);
    // ---- polar grid
    if(q>0.){
      float a=atan(d.x,d.y), dl=TAU/120., lr=log(max(r,1e-4)/.092);
      vec3 g=vec3(1);
      float wr=px/max(r,1e-4)/dl;                             // one pixel, in cells
      vec2 cel=vec2(a,lr)/dl, fc=abs(fract(cel-.5)-.5);
      float keep=1.-st(.18,.55,wr);
      float lx=(1.-st(wr*.5,wr*1.5,fc.x))*keep, ly=1.-st(wr*.5,wr*1.5,fc.y);
      g-=vec3(.27,.24,.20)*max(lx,ly*.95);
      // ---- 403 windows in the cells
      vec2 wc=vec2(a/dl/5.,lr/dl/4.), id=floor(wc), f=fract(wc); float rings=13.;
      float rf=clamp(id.y/rings,0.,1.), h=h1(id+7.3), h2=h1(id+31.7);
      float on=step(.17+(1.-rf)*.24+h*.07,q)*step(q,.70+(1.-rf)*.10+h2*.055)*step(2.5,id.y);
      float pop=clamp((q-(.17+(1.-rf)*.24+h*.07))*60.,0.,1.);
      vec2 u=(f-.5)/(.88*mix(.7,1.,pop))+.5;
      if(on>.5&&u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){
        float cp=TAU*r/24./px; float lod=log2(512./max(cp*.88,1.))-.6;
        vec3 w=textureLod(win,u,max(lod,0.)).rgb;
        vec2 b=(u-vec2(.1,.70))/vec2(.8,.11);                  // progress blocks
        if(b.x>0.&&b.x<1.&&b.y>0.&&b.y<1.){float n=16.,pr=clamp((q-.3)*3.2+h*.35,0.,1.);
          if(b.x<floor(pr*n)/n&&fract(b.x*n)<.8)w=vec3(.10,.52,.84);}
        float e=step(min(min(u.x,1.-u.x),min(u.y,1.-u.y)),.02);
        vec3 fr=h2<.33?vec3(.86,.42,.86):h2<.55?vec3(.85,.95,.25):vec3(.62);
        g=mix(w,fr,e*st(.36,.44,q));
      }
      // colour pulses travel in along the rings
      float a1=ln(.40,.53,q),a2=ln(.47,.61,q),a3=ln(.55,.70,q);
      #define PULSE(A,C,W) if(A>0.&&A<1.){float y=mix(1.35,.05,pow(A,.8));float b=st(1.,0.,abs(r-y)/(y*W+.012));g=mix(g,g*C,b);}
      PULSE(a1,vec3(.74,1.,.10),.15) PULSE(a2,vec3(1.,.30,.86),.11) PULSE(a3,vec3(.66,.52,1.),.2)
      float halo=ln(.5,.6,q)*(1.-ln(.68,.78,q)); g=mix(g,g*vec3(.98,.86,.98),halo*st(.24,.08,r));
      bg=mix(g,bg,st(px,-px,r-Rd));
      bg*=1.-.28*st(.02*Rd+.012,0.,abs(r-Rd+.006))*step(r,Rd);
      if(r<Rd){ float l=st(.52,.64,q); bg=mix(bg,vec3(.70,.69,.96),l);
        vec2 cc=floor(d/.0105); float hc=h1(cc+floor(T*3.)*.0+5.); vec2 fp=fract(d/.0105);
        if(hc>1.-.17*l&&max(abs(fp.x-.5),abs(fp.y-.5))<.36) bg=h1(cc+9.)>.45?vec3(.86,.97,.93):vec3(.93,.97,.12); }
    }
    // ---- tower and hedge, with channel split and block noise along the edges
    float flash=step(.872,q)*step(q,.892), stretch=step(.892,q)*step(q,.915), bsod=step(.915,q);
    float g=st(.02,.25,q)*(1.-bsod); vec2 tt=t;
    if(stretch>.5){vec2 b=vec2(9.,26.);tt=(floor(t/b)+.5)*b;}
    vec2 bl=floor(t/vec2(7.,6.)); float n=h1(bl+floor(T*7.)*1.7)-.5, n2=h1(bl.yx+floor(T*7.)*2.3)-.5;
    vec2 e=vec2(1.6+n*8.*step(.22,abs(n)),n2*5.*step(.3,abs(n2)))*g;
    vec4 a0=fgd(tt),ar=fgd(tt+e),ab=fgd(tt-e);
    vec3 im=vec3(bg.r*(1.-ar.a)+ar.r,bg.g*(1.-a0.a)+a0.g,bg.b*(1.-ab.a)+ab.b);
    if(g>0.){float ed=abs(ar.a-ab.a);im+=vec3(.30,-.02,.18)*ed*g*step(.0,n)*.8;}
    float lum=dot(a0.rgb/max(a0.a,.01),vec3(.3,.6,.1));
    if(flash>.5) im=vec3(a0.a*(1.-lum*1.1));
    if(stretch>.5) im=sky*(1.-a0.a)+a0.rgb;
    if(bsod>.5){
      im=vec3(.0,.16,.80);
      float tw=ln(.935,.95,q), dz=h1(floor(p/(1.6*dpr))+floor(T*5.));
      float w=step(.35,a0.a)*step(lum*1.7+.18,dz+.35*(1.-lum))*tw; im=mix(im,vec3(.93,.96,1.),w);
      vec2 cell=vec2(max(R.x/88.,9.*dpr),0.);cell.y=cell.x*2.; vec2 tp=(p-cell.x*1.2)/cell;
      if(tp.x>0.&&tp.x<80.&&tp.y>0.&&tp.y<34.){float idx=floor(tp.y)*80.+floor(tp.x);
        float s=texture(txt,tp/vec2(80.,34.)).r*step(idx,type); im=mix(im,vec3(1),st(.35,.6,s));
        if(abs(idx-floor(type)-1.)<.5&&fract(tp.y)>.78)im=vec3(1);}
    }
    im*=1.-.45*st(-.16,0.,dm)*st(0.,.05,blob);            // the scene chars slightly just outside the tear
    vec3 pk=vec3(.945,.775,.955); im=mix(im,pk,arm*.8);
    col=vec4(im,1.)*(1.-mask);
  }
  // ---- inside the tear: a pink field that clears to show the page beneath
  if(mask>0.){ float cl=fbm(c/dg*2.2+T*.03); vec3 pk=mix(vec3(.78,.55,.90),vec3(.957,.785,.965),st(.0,.34,dm+cl*.12))+(cl-.5)*.10;
    float ta=clamp(max(1.-st(.30,.95,blob)*st(.0,.55,dm),1.-st(.0,.42,dm))*(1.-st(.72,1.,blob)),0.,1.);
    col+=vec4(pk*ta,ta)*mask; }
  o=col; }`;
const FULL = `#version 300 es
void main(){vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0,1);}`;

const prog = (v, f) => {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
    const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o));
    gl.attachShader(p, o);
  }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
  return { p, u };
};
const tex2 = (src, mip = true) => {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  return t;
};
const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('missing ' + src)); i.src = src; });
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

// ---- drawn textures ----------------------------------------------------------
const drawWindow = () => {                                   // Windows 98 style dialog
  const [c, x] = canvas(512, 410);
  x.fillStyle = '#d6d3ce'; x.fillRect(0, 0, 512, 410);
  x.fillStyle = '#fff'; x.fillRect(12, 62, 488, 336);
  const g = x.createLinearGradient(10, 0, 500, 0); g.addColorStop(0, '#0a246a'); g.addColorStop(1, '#4d8fd8'); x.fillStyle = g; x.fillRect(10, 10, 492, 46);
  x.fillStyle = '#fff'; x.font = '700 28px "Space Mono",monospace'; x.fillText('403 Forbidden', 24, 43);
  x.fillStyle = '#d6d3ce'; x.fillRect(456, 17, 36, 32); x.strokeStyle = '#111'; x.lineWidth = 4; x.beginPath(); x.moveTo(466, 25); x.lineTo(482, 41); x.moveTo(482, 25); x.lineTo(466, 41); x.stroke();
  x.fillStyle = '#111'; x.textAlign = 'center'; x.font = '700 82px "Space Mono",monospace'; x.fillText('403', 256, 158);
  x.font = '700 25px "Space Mono",monospace'; x.fillText('This URL is blocked by', 256, 208); x.fillText('order. Sec. 69A, IT Act', 256, 240);
  x.strokeStyle = '#999'; x.lineWidth = 3; x.strokeRect(48, 281, 416, 58);
  return c;
};
const BSOD = ['A problem has been detected and access has been shut down',
  'to comply with an order.', '', 'ACCESS_FORBIDDEN', '',
  'If this is the first time you\'ve seen this stop screen, reload',
  'the page. If this screen appears again, follow these steps:', '',
  'Check whether the URL was named in a blocking direction. If this',
  'is a new restriction, ask your provider for the order. The order',
  'may be confidential.', '', 'Technical information:', '',
  '*** STOP: 0x00000403 (0x0000069A, 0x00000079, 0x00000003, 0x0000000B)', '*** SAFE_HARBOUR_CORRUPT'];
const drawText = () => {
  const [c, x] = canvas(80 * 18, 34 * 36); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.font = '41px VT323,monospace'; x.textBaseline = 'middle';
  [...BSOD, '', ...BSOD].forEach((l, r) => [...l].forEach((ch, i) => x.fillText(ch, i * 18 + 1, r * 36 + 20)));
  return c;
};

// ---- renderer ------------------------------------------------------------------
let G = null, W = 0, H = 0, D = 1, tall = null;
const init = async () => {
  await Promise.all(['700 40px "Space Mono"', '41px VT323'].map(f => document.fonts.load(f, 'A403'))).catch(() => {});
  G = { scene: prog(FULL, SCENE), win: tex2(drawWindow()), txt: tex2(drawText()), empty: gl.createVertexArray() };
  await scenery(); stage.classList.add('ready');
};
const scenery = async () => {
  const p = innerWidth / innerHeight < .95; if (p === tall) return; tall = p;
  const s = p ? '_p' : '', [f, n] = await Promise.all([image(`assets/far${s}.webp`), image(`assets/near${s}.webp`)]);
  if (G.far) { gl.deleteTexture(G.far); gl.deleteTexture(G.near); }
  G.far = tex2(f); G.near = tex2(n); G.S = [f.width, f.height]; G.pole = p ? [450, 420] : [1200, 230]; G.edge = p ? 0 : 1; drawn = '';
};
const M = { x: 0, y: 0, tx: 0, ty: 0 };
addEventListener('pointermove', e => { M.tx = e.clientX / innerWidth - .5; M.ty = e.clientY / innerHeight - .5; }, { passive: true });
let drawn = '';
const draw = (t, T) => {
  const blob = seg(t, ...TL.blob), w = cv.width, h = cv.height;
  if (blob >= 1) { if (drawn !== 'off') { gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); drawn = 'off'; } return; }
  drawn = 'on'; gl.viewport(0, 0, w, h);
  const { p, u } = G.scene; gl.useProgram(p); gl.bindVertexArray(G.empty);
  [['far', G.far], ['near', G.near], ['win', G.win], ['txt', G.txt]].forEach(([n, x], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(u[n], i); });
  gl.uniform2f(u.R, w, h); gl.uniform2f(u.S, ...G.S); gl.uniform2f(u.pole, ...G.pole); gl.uniform2f(u.M, M.x, M.y); gl.uniform1f(u.edge, G.edge);
  gl.uniform1f(u.T, T % 1000); gl.uniform1f(u.blob, blob); gl.uniform1f(u.q, seg(t, ...TL.scene)); gl.uniform1f(u.dpr, D);
  gl.uniform1f(u.type, seg(t, lerp(...TL.scene, .915), TL.blob[0] + .1) * 2700);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
};

// ---- the name, shot down -----------------------------------------------------------
const logo = $q('#il'), name = $q('#name'), aim = $q('#aim'), rings = $q('#aimrings'), FX = $q('#fx');
let L = [], floor = 0;
const WORDS = () => innerWidth / innerHeight < .8 ? ['TAKE', 'DOWN', 'TRACKER'] : ['TAKEDOWN', 'TRACKER'];
const rand = i => { const x = Math.sin(i * 91.7 + 4.1) * 43758.5453; return x - Math.floor(x); };
const setName = () => {
  const old = L.map(l => ({ man: l.man, s: l.s })), words = WORDS();
  name.innerHTML = words.map(w => `<span class="ln">${[...w].map(c => `<span class="lt"><i>${c}</i></span>`).join('')}</span>`).join('');
  const box = name.clientWidth, sh = stage.clientHeight, rows = [...name.children], cap = Math.min(sh * .52 / rows.length, 260);
  name.style.fontSize = '100px';
  // every line runs the full width; a wide screen stretches the letters, as extended type does
  rows.forEach(r => { const nw = [...r.children].reduce((a, c) => a + c.offsetWidth, 0), fs = Math.min(box / nw * 100, cap / .70); r.style.fontSize = fs + 'px'; r.style.setProperty('--sx', box / (nw * fs / 100)); });
  const sr = stage.getBoundingClientRect(); floor = sh;
  L = [...name.querySelectorAll('.lt')].map((n, i) => {
    const b = n.getBoundingClientRect();
    return { n, g: n.firstChild, i, x: b.left - sr.left + b.width / 2, y: b.top - sr.top + b.height / 2, w: b.width, h: b.height, s: old[i]?.s || 0, man: old[i]?.man || false, was: false,
      rot: (rand(i) - .5) * 210, v0: 320 + rand(i + 9) * 420, lift: rand(i + 77) * b.height * .22 };
  });
  // fallen letters spread along the floor instead of piling up under their own column
  [...L].sort((a, b) => a.x - b.x).forEach((l, r) => { const m = L[0].w * .45; l.dx = lerp(m, stage.clientWidth - m, r / (L.length - 1)) - l.x; });
  // firing order looks picked, not left to right
  const ord = L.map(l => l.i).sort((a, b) => rand(a + 13) - rand(b + 13)); ord.forEach((k, j) => L[k].at = lerp(...TL.shots, j / (L.length - 1))); L.ord = ord;
};
const GRAV = 2900;
const pose = l => {
  const fd = Math.max(20, floor - l.y - l.h * .36 - l.lift), T = (l.v0 + Math.sqrt(l.v0 ** 2 + 2 * GRAV * fd)) / GRAV, t = l.s;
  let y, k; if (t < T) { y = -l.v0 * t + .5 * GRAV * t * t; k = t / T; } else { const b = t - T, v = 380; y = fd - Math.max(0, v * b - .5 * GRAV * b * b); k = 1; }
  l.g.style.transform = t <= 0 ? '' : `translate(${(l.dx * Math.min(1, k)).toFixed(1)}px,${y.toFixed(1)}px) rotate(${(l.rot * k).toFixed(1)}deg)`;
};
const A = { x: 0, y: 0, tx: 0, ty: 0, kick: 0, set: false };
const fire = l => {
  A.x = A.tx = l.x; A.y = A.ty = l.y; A.kick = 1;
  const ping = document.createElement('b'); ping.className = 'ping'; ping.style.cssText = `left:${l.x}px;top:${l.y}px`; FX.append(ping);
  ping.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(2.6)', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.1,.7,.2,1)' }).onfinish = () => ping.remove();
  for (let k = 0; k < 11; k++) {
    const s = document.createElement('b'), a = Math.random() * 6.28, d = 60 + Math.random() * 190, z = 4 + Math.random() * 13; s.className = 'shard';
    s.style.cssText = `left:${l.x}px;top:${l.y}px;width:${z}px;height:${z * (.4 + Math.random())}px;background:${k % 4 ? '#211e1f' : 'var(--fire)'}`; FX.append(s);
    s.animate([{ transform: 'translate(-50%,-50%)' }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) rotate(${a * 200}deg)`, offset: .45 }, { transform: `translate(${Math.cos(a) * d * 1.25}px,${Math.sin(a) * d + 420}px) rotate(${a * 420}deg)`, opacity: 0 }], { duration: 760, easing: 'cubic-bezier(.15,.6,.4,1)' }).onfinish = () => s.remove();
  }
  name.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-5px,4px)' }, { transform: 'translate(3px,-2px)' }, { transform: 'translate(0,0)' }], { duration: 130 });
};
const shoot = (t, dt) => {
  const on = t > TL.blob[0] && t < TL.sheet[1]; logo.style.visibility = on ? 'visible' : 'hidden'; if (!on) return;
  if (t < TL.shots[0] - .15) L.forEach(l => l.man = false);
  let next = null;
  for (const k of L.ord) { const l = L[k], hit = l.man || t >= l.at; if (!hit && !next) next = l;
    if (hit && !l.was) { l.was = true; if (t < TL.sheet[1]) fire(l); } if (!hit) l.was = false;
    l.n.classList.toggle('hit', hit); const s = clamp(l.s + dt * (hit ? 1 : -2.4), 0, 1.6); if (s !== l.s) { l.s = s; pose(l); } }
  if (A.kick < .35) { A.tx = next ? next.x : W / 2; A.ty = next ? next.y : H * .5; if (t < TL.shots[0] - .2) { A.tx = W / 2; A.ty = H * .5; } }
  if (!A.set) { A.x = A.tx; A.y = A.ty; A.set = true; }
  const f = 1 - Math.exp(-dt * 11); A.x += (A.tx - A.x) * f; A.y += (A.ty - A.y) * f; A.kick *= Math.exp(-dt * 9);
  aim.style.setProperty('--x', A.x.toFixed(1) + 'px'); aim.style.setProperty('--y', A.y.toFixed(1) + 'px'); rings.style.transform = `translate(-50%,-50%) scale(${(1 + A.kick * .16).toFixed(3)})`;
};
logo.addEventListener('pointerdown', e => {
  const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  const l = L.find(l => !l.was && Math.abs(x - l.x) < l.w / 2 && Math.abs(y - l.y) < l.h / 2); if (l) l.man = true;
});

// ---- page layers tied to the same timeline ---------------------------------------
const sheet = $q('#is'), panel = $q('#ip'), caps = [...document.querySelectorAll('.icap')], skip = $q('#skip');
const layers = t => {
  const se = inOut(seg(t, ...TL.sheet)); sheet.style.visibility = se > 0 ? 'visible' : 'hidden';
  sheet.style.transform = `translateY(${(1 - se) * 108}%) rotate(${(1 - se) * 9}deg) scale(${lerp(.86, 1, se)})`; sheet.style.borderRadius = `${(1 - se) * 28}px`;
  const p = out(seg(t, ...TL.panel)); panel.style.transform = `translateY(${(1 - p) * 62}%) scale(${lerp(.62, 1, p)})`; panel.style.borderRadius = `${(1 - p) * 30}px`;
  panel.inert = p < .9; stage.dataset.dark = t > 3.75 && t < 4.95 || p > .9 ? 'yes' : 'no'; skip.hidden = t > TL.sheet[1];
  caps.forEach(c => { const [a, z] = c.dataset.at.split(',').map(Number), v = Math.min(a < 0 ? 1 : seg(t, a, a + .15), 1 - seg(t, z - .15, z)); c.style.visibility = v > .01 ? 'visible' : 'hidden'; c.style.opacity = v; c.style.transform = `translateY(${(1 - (a < 0 ? 1 : seg(t, a, a + .3))) * 26}px)`; });
};
let cur = 0, last = -1, then = 0;
const at = () => clamp(-intro.getBoundingClientRect().top / stage.clientHeight, 0, TL.end);
const loop = ms => {
  requestAnimationFrame(loop); const dt = Math.min(.05, (ms - then) / 1000); then = ms;
  if (intro.getBoundingClientRect().bottom < 0) return;
  const to = at(); cur = Math.abs(to - cur) > 2.5 ? to : cur + (to - cur) * (1 - Math.exp(-dt * 9)); if (Math.abs(to - cur) < .0004) cur = to;
  M.x += (M.tx - M.x) * .06; M.y += (M.ty - M.y) * .06;
  if (cur !== last) { layers(cur); last = cur; }
  shoot(cur, dt); if (G && G.far) draw(cur, ms / 1000);
};

// ---- category slider: the strip under the cursor opens ------------------------------
const uniq = a => [...new Set(a)], esc2 = s => esc(s);
const names = (rows, n) => uniq(rows.filter(r => r[0].length < 17 && !/porn|sex|obscene/i.test(r.join(' '))).map(r => r[0])).slice(0, n);
const typeIs = l => r => tags(r[2]).some(x => (TYPE_LABEL[x] || x) === l);
const rep = (s, n) => Array(n).fill(s).join('');
const CATS = [
  { t: 'Apps', c: '#dce6c4', f: blockSpec('What was blocked: Apps', typeIs('Apps')), art: () => { const l = names(B.filter(typeIs('Apps')), 16).map((n, i) => `<li><i>${String(i + 1).padStart(2, '0')}</i>${esc2(n)}</li>`).join(''); return `<ul class="p-list">${l}${l}</ul>`; } },
  { t: 'Websites', c: '#ff2413', f: blockSpec('What was blocked: Websites', typeIs('Websites')), art: () => `<svg viewBox="0 0 300 480" class="p-eye"><g fill="none" stroke="#111" stroke-width="3"><path d="M40 190Q150 90 260 190Q150 290 40 190Z"/><circle cx="150" cy="190" r="47"/><circle cx="150" cy="190" r="33"/><circle cx="150" cy="190" r="19"/></g><circle cx="150" cy="190" r="8"/>${Array.from({ length: 27 }, (_, i) => { const x = 46 + i * 8, k = 1 - ((x - 150) / 110) ** 2; return `<rect class="drip" style="--d:${(i * 37 % 11) / 11}s" x="${x}" y="${196 + k * 48}" width="3.4" height="${40 + (i * 53 % 97) + k * 50}"/>`; }).join('')}</svg>` },
  { t: 'Instagram posts', c: '#96e600', f: blockSpec('What was blocked: Instagram posts', typeIs('Instagram posts')), art: () => { const w = S.reasons.filter(([k]) => k !== 'Not stated').slice(0, 6).map(([k]) => k); return `<div class="p-tick">${w.map((k, i) => `<span style="--d:${i}"><b>${rep(esc2(k) + ' ✳ ', 5)}</b></span>`).join('')}</div>`; } },
  { t: 'X posts', c: '#ece21c', f: blockSpec('What was blocked: X posts', typeIs('X posts')), art: () => `<svg viewBox="0 0 300 480" class="p-curve"><defs><path id="pc1" d="M-60 330Q230 300 200 -60"/><path id="pc2" d="M-60 400Q300 370 262 -60"/><path id="pc3" d="M-60 470Q372 440 326 -60"/></defs>${[1, 2, 3].map(i => `<text font-size="44"><textPath href="#pc${i}">${rep('WITHHELD ■ IN INDIA ● ', 5)}<animate attributeName="startOffset" from="${i % 2 ? '0' : '-120%'}" to="${i % 2 ? '-120%' : '0'}" dur="${26 + i * 5}s" repeatCount="indefinite"/></textPath></text>`).join('')}</svg>` },
  { t: 'Courts', c: '#d873cf', f: blockSpec('Order issued by: Courts', r => authBucket(r[5]) === 'Courts'), art: () => `<svg viewBox="0 0 300 480" class="p-str">${[...'INJUNCTION'].map((ch, i) => { const y = 60 + i * 21, y2 = 440 - (9 - i) * 13; return `<g style="--i:${i}"><text x="${22 + i * 27}" y="${y}" font-size="24">${ch}</text><rect x="${29 + i * 27}" y="${y + 8}" width="2" height="${y2 - y - 34}"/><text x="${22 + i * 27}" y="${y2}" font-size="24">${ch}</text></g>`; }).join('')}</svg>` },
  { t: 'MeitY orders', c: '#7faaff', f: blockSpec('Order issued by: MeitY', r => authBucket(r[5]) === 'MeitY'), art: () => `<div class="p-state"><p>Directions to block ■ public access → any computer resource ● sovereignty, integrity, defence ✳ security of the State ■ friendly relations → public order ●</p></div>` },
  { t: 'State police', c: '#e00010', f: blockSpec('Order issued by: State police', r => authBucket(r[5]) === 'State police'), art: () => { const g = { 7: ['11111', '00001', '00011', '00110', '01100', '01100', '01100'], 9: ['01110', '11011', '11011', '01111', '00011', '00110', '11100'] }; const d = (n, ox, oy) => g[n].flatMap((r, j) => [...r].map((b, i) => b === '1' ? `<circle style="--d:${(i + j) / 12}s" cx="${ox + i * 23}" cy="${oy + j * 23}" r="10.6"/>` : '')).join(''); return `<svg viewBox="0 0 300 480" class="p-dots">${d(7, 36, 50)}${d(9, 172, 50)}<g font-size="19"><text x="28" y="246">SECTION 79(3)(B)</text><text x="28" y="270">NOTICE TO INTERMEDIARY</text></g><g transform="rotate(180 150 361)">${d(7, 36, 294)}${d(9, 172, 294)}</g></svg>`; } },
  { t: 'Platform action', c: '#a274ff', f: { table: 'plat', label: 'All platform restrictions', fn: all }, art: () => `<div class="p-swell">${['*SUSPENDED*', '↗SHADOWBANNED', '[THROTTLED]', '01→WITHHELD', '■AUTOMATED■', '(+LABELLED)', 'RESTORED?'].map((x, i) => `<span style="--i:${i}">${x}</span>`).join('')}</div>` },
  { t: 'Film & OTT', c: '#4fe67c', f: { table: 'films', label: 'All film & OTT bans', fn: all }, art: () => `<div class="p-reel"><b>LIGHTS</b><b>CAMERA</b><b>BANNED</b><small>${esc2(names(F, 5).join(' / '))}</small></div>` },
];
const N = CATS.length, track = $q('#track'), label = $q('#ilabel');
CATS.forEach(c => c.f.n = DATA[c.f.table].filter(c.f.fn).length);
track.innerHTML = CATS.map((c, i) => `<button type="button" class="spine" data-i="${i}" style="--c:${c.c}" aria-label="${esc2(c.t)}: open ${fmt(c.f.n)} records"><span class="poster">${c.art()}</span></button>`).join('');
const spines = [...track.children], O = CATS.map((_, i) => +(i === 4)); let goal = 4, shown = -1, box = {};
const measure = () => {
  const vw = panel.clientWidth, vh = panel.clientHeight, pad = vw < 700 ? 16 : 32, gap = vw < 700 ? 3 : 5, w = vw - pad * 2 - gap * (N - 1);
  const ph = Math.min(vh * .62, vw < 700 ? vw * .92 : w * .5), ow = Math.min(ph * .64, w * .5), cw = Math.min((w - ow) / (N - 1), ow * .62), tot = cw * (N - 1) + ow + gap * (N - 1);
  box = { left: (vw - tot) / 2, gap, cw, ow, ph }; track.style.height = ph * 1.1 + 'px'; track.style.setProperty('--ph', ph + 'px'); track.style.setProperty('--pw', ow + 'px');
};
const layout = () => {
  const sum = O.reduce((a, b) => a + b, 0) || 1; let x = box.left, mid = 0, wt = 0;
  spines.forEach((s, i) => { const o = O[i] / Math.max(1, sum), w = lerp(box.cw, box.ow, o); s.style.width = w.toFixed(1) + 'px'; s.style.transform = `translate(${x.toFixed(1)}px,${((i * 2 + 1) % 3) * box.ph * .047}px)`; s.style.setProperty('--o', ease(clamp(o)).toFixed(3)); s.classList.toggle('on', o > .55); if (i === goal) { mid = x + w / 2; wt = O[i]; } x += w + box.gap; });
  if (goal !== shown) { shown = goal; const c = CATS[goal]; label.innerHTML = `<span>${esc2(c.t)}</span><span class="num"><i>→</i>${String(goal + 1).padStart(3, '0')}</span><b>Open ${fmt(c.f.n)} records</b>`; }
  label.style.opacity = seg(wt, .45, .9); label.style.transform = `translateX(${clamp(mid, 100, panel.clientWidth - 100).toFixed(1)}px) translateX(-50%)`;
};
let running = false;
const slide = () => { let go = false; O.forEach((v, i) => { const t = +(i === goal), d = t - v; if (Math.abs(d) > .002) { O[i] = v + d * .15; go = true; } else O[i] = t; }); layout(); if (go) requestAnimationFrame(slide); else running = false; };
const pick = i => { i = clamp(i, 0, N - 1); if (i === goal) return; goal = i; if (!running) { running = true; requestAnimationFrame(slide); } };
// the row's total width never changes, so a strip always opens around the cursor, never out from under it
const under = e => { const i = spines.findIndex(s => e.clientX < s.getBoundingClientRect().right + box.gap / 2); pick(i < 0 ? N - 1 : i); };
track.addEventListener('pointermove', under); track.addEventListener('pointerdown', under);
track.addEventListener('click', e => { const s = e.target.closest('.spine'); if (!s) return; if (e.detail === 0 || e.pointerType !== 'touch') { if (e.detail === 0) pick(+s.dataset.i); openFig(CATS[goal].f); } else if (O[goal] > .8 && +s.dataset.i === goal) openFig(CATS[goal].f); });
label.addEventListener('click', () => openFig(CATS[goal].f));
spines.forEach((s, i) => s.addEventListener('focus', () => { if (s.matches(':focus-visible')) pick(i); }));
panel.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); spines[clamp(goal + d, 0, N - 1)].focus({ preventScroll: true }); pick(goal + d); });

// ---- start --------------------------------------------------------------------------
const size = () => {
  D = Math.min(devicePixelRatio || 1, 1.75); W = stage.clientWidth; H = stage.clientHeight; cv.width = Math.round(W * D); cv.height = Math.round(H * D); drawn = '';
  if (G) scenery().catch(console.error);
};
const relayout = () => { measure(); layout(); setName(); L.forEach(pose); A.set = false; };
addEventListener('resize', () => { if (gl) size(); relayout(); last = -1; });
document.fonts.load('900 100px Archivo', 'TAKEDOWN').catch(() => {}).then(() => { relayout(); last = -1; });
if (gl) { size(); relayout(); cur = at(); layers(cur); requestAnimationFrame(loop); init().catch(e => { console.error('intro:', e); G = null; root.classList.add('intro-static'); relayout(); }); } else relayout();
window.INTRO = { TL, done: () => root.classList.contains('intro-static') ? scrollY > innerHeight * .5 : at() >= TL.end - .05, jump: t => { scrollTo({ top: intro.offsetTop + t * stage.clientHeight, behavior: 'instant' }); cur = t; } };
})();
