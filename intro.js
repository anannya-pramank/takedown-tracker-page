/* Scroll intro: hero ribbon -> torn blob -> tower + polar 403 grid -> stop screen -> card cylinder -> target -> sheet -> slider.
   Raw WebGL2, no libraries. Classic script: runs after the page script and reuses its helpers (S, DATA, openFig, tally...). */
(() => {
const $q = s => document.querySelector(s), intro = $q('#intro'), stage = $q('#stage'), cv = $q('#gl');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const seg = (x, a, b) => clamp((x - a) / (b - a)), ease = t => t * t * (3 - 2 * t), out = t => 1 - (1 - t) ** 3, inOut = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;

// ---- timeline, in screens of scroll ---------------------------------------
const TL = { blob: [.35, 1.55], scene: [1.45, 5.3], open: [5.55, 6.9], zoom: [7.7, 8.9], sheet: [9.5, 10.5], panel: [10.6, 11.3], end: 11.9 };
intro.style.setProperty('--len', TL.end + 1);

const gl = !REDUCE && cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
if (!gl) document.documentElement.classList.add('intro-static');

// ---- shaders ---------------------------------------------------------------
const SCENE = `#version 300 es
precision highp float;
uniform vec2 R,S,pole,M,Kc; uniform vec4 K; uniform float T,blob,q,dpr,krot,showScene,type;
uniform sampler2D far,near,win,txt; out vec4 o;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float st(float a,float b,float x){return smoothstep(a,b,x);}
float ln(float a,float b,float x){return clamp((x-a)/(b-a),0.,1.);}
vec4 fgd(vec2 t){vec2 c=vec2(S.x*.5,S.y*.6);
  vec4 f=texture(far,(t+M*5.)/S),n=texture(near,(t+M*16.)/S);return n+f*(1.-n.a);}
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
  if(showScene>.5&&(mask>0.||arm>0.)){
    float k=max(R.x/S.x,R.y/S.y), zoom=1.+.10*st(.0,.9,q); vec2 anc=vec2(S.x*.5,S.y);
    vec2 t=(p-vec2(R.x*.5,R.y))/k/zoom+anc;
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
    // rim of the blob falls away into shadow, as on torn stock
    im*=mix(.42,1.,st(0.,.16,dm+st(.7,1.,blob)));
    col=vec4(im,1.)*mask; col+=vec4(sky,1.)*arm*.55*(1.-mask);
  }
  // ---- black field: tilted card -> full bleed -> disc
  if(K.x>0.){ vec2 z=p-Kc; z.x*=1.+z.y/R.y*krot*.35; float cs=cos(krot),sn=sin(krot); z=mat2(cs,-sn,sn,cs)*z;
    vec2 qd=abs(z)-K.xy+K.z; float sd=length(max(qd,0.))+min(max(qd.x,qd.y),0.)-K.z;
    float m=st(.8,-.8,sd); col=mix(col,vec4(0,0,0,1),m*K.w); }
  o=col; }`;
const FULL = `#version 300 es
void main(){vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0,1);}`;

const PILL_V = `#version 300 es
layout(location=0) in vec4 i; layout(location=1) in vec2 j; uniform vec2 R,sz; out vec2 u; flat out float L; out float sd;
void main(){vec2 v=vec2(gl_VertexID&1,gl_VertexID>>1); u=v; L=j.x; sd=j.y; vec2 p=(v-.5)*(sz+4.); float c=cos(i.z),s=sin(i.z);
 p=mat2(c,s,-s,c)*p*i.w+i.xy; gl_Position=vec4(p.x/R.x*2.-1.,1.-p.y/R.y*2.,0,1);}`;
const PILL_F = `#version 300 es
precision highp float; in vec2 u; flat in float L; in float sd; uniform vec2 sz; uniform sampler2D tex; uniform float fade; out vec4 o;
void main(){vec2 p=(u-.5)*(sz+4.); float r=sz.x*.5; p.y=max(abs(p.y)-(sz.y*.5-r),0.); float d=length(p)-r; float a=smoothstep(.8,-.8,d)*fade;
 vec2 t=(u-.5)*(sz+4.)/sz+.5; vec3 c=texture(tex,vec2((L+clamp(t.x,.01,.99))/12.,clamp(t.y,.0,1.))).rgb;
 c*=1.-.16*smoothstep(-r*.4,0.,d)*sd; o=vec4(c*a,a);}`;

const CARD_V = `#version 300 es
layout(location=0) in vec2 g; layout(location=1) in vec4 i; uniform vec2 R; uniform vec4 C; uniform float spin,e,asp; out vec2 u; flat out vec2 L; out float z;
void main(){ float w=1.0,h=1.4,Rc=2.25; u=g+.5; L=vec2(i.z,i.w);
 float th=i.x+spin+g.x*w/Rc; vec3 cyl=vec3(sin(th)*Rc,i.y+g.y*h,cos(th)*Rc);
 float a=spin*1.6+i.w*.045; vec3 fl=vec3(g.x*w*cos(a),g.y*h,-g.x*w*sin(a))+vec3(sin(a),0.,cos(a))*(i.w-9.)*.012;
 vec3 p=mix(fl,cyl,e); float t=C.w; p.yz=mat2(cos(t),sin(t),-sin(t),cos(t))*p.yz; z=(p.z+Rc)/(2.*Rc);
 float d=6.4-p.z; vec2 s=p.xy/d*6.4*C.z; vec2 c=C.xy+s*vec2(1.,-1.); gl_Position=vec4(c.x/R.x*2.-1.,1.-c.y/R.y*2.,0.,1.);}`;
const CARD_F = `#version 300 es
precision highp float; precision highp sampler2DArray; in vec2 u; flat in vec2 L; in float z; uniform sampler2DArray tex; uniform float vis,e; out vec4 o;
void main(){ bool f=!gl_FrontFacing; vec2 t=vec2(f?u.x:1.-u.x,1.-u.y); vec2 p=abs(u-.5)*vec2(1.,1.4)-vec2(.5,.7)+.055; float d=length(max(p,0.))-.055, w=fwidth(d);
 float a=smoothstep(w,-w,d)*vis; vec3 c=texture(tex,vec3(t,f?L.x:16.+mod(L.y,8.))).rgb; c*=mix(1.,mix(.30,1.,smoothstep(.05,.85,z)),e); o=vec4(c*a,a);}`;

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
const wrap = (x, s, w, max) => {
  const out = []; let l = '';
  for (const k of String(s).split(/\s+/)) { if (x.measureText(l + ' ' + k).width > w && l) { out.push(l); l = k; } else l = l ? l + ' ' + k : k; }
  out.push(l); if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].replace(/[\s.,;:]*$/, '') + '…'; }
  return out;
};
const CW = 400, CH = 560, INKS = ['#0b2bd0', '#ff4b1f', '#111111', '#7a3cff', '#e0007a', '#1f8a3b'];
const pattern = (x, k, w, h) => {                             // card backs; also used small, as the card's mark
  const f = (c, ...r) => { x.fillStyle = c; x.fillRect(...r); }, u = w / 8;
  const dot = (cx, cy, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); };
  if (k === 0) { f('#b9f000', 0, 0, w, h); for (let i = 7; i > 0; i--) dot(w / 2, h / 2, u * i * .95, i % 2 ? '#111' : '#b9f000'); }
  if (k === 1) { f('#0b2bd0', 0, 0, w, h); for (let j = 0; j < 12; j++) for (let i = 0; i < 8; i++) if ((i + j) % 2) f('#f4f4f4', i * u, j * u, u, u); }
  if (k === 2) { f('#ff3b1f', 0, 0, w, h); dot(w / 2, h / 2, w * .4, '#f4f4f4'); f('#ff3b1f', w * .2, h / 2 - u * .7, w * .6, u * 1.4); }
  if (k === 3) { f('#d9a6f2', 0, 0, w, h); for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) { const cx = (i + .5) * w / 4, cy = (j + .5) * h / 6; dot(cx, cy, u * .92, '#2a0f45'); dot(cx + (i % 2 ? u * .3 : -u * .3), cy, u * .4, '#d9a6f2'); } }
  if (k === 4) { f('#f4f4f4', 0, 0, w, h); for (let i = 0; i < 26; i++) f('#111', i * w / 26, 0, w / 26 * (.2 + .7 * ((i * 7) % 5) / 5), h); }
  if (k === 5) { f('#ffd400', 0, 0, w, h); x.fillStyle = '#111'; for (let j = -1; j < 14; j += 2) { x.beginPath(); for (let i = 0; i <= 8; i++) x.lineTo(i * u, (j + (i % 2 ? 1 : 0)) * u); for (let i = 8; i >= 0; i--) x.lineTo(i * u, (j + 1 + (i % 2 ? 1 : 0)) * u); x.fill(); } }
  if (k === 6) { f('#8fc4ff', 0, 0, w, h); x.strokeStyle = '#0b2bd0'; x.lineWidth = u * .16; for (let r = 1; r < 12; r++) { x.beginPath(); x.arc(w / 2, h * .28, r * u * .8, 0, 7); x.stroke(); } for (let a = 0; a < 24; a++) { x.beginPath(); x.moveTo(w / 2, h * .28); x.lineTo(w / 2 + Math.cos(a * Math.PI / 12) * h, h * .28 + Math.sin(a * Math.PI / 12) * h); x.stroke(); } }
  if (k === 7) { f('#111', 0, 0, w, h); const g = ['1010111011', '1010101001', '1110101011', '0010101001', '0010111011']; for (let t = 0; t < 3; t++) g.forEach((r, j) => [...r].forEach((b, i) => b === '1' && dot((i + .9) * w / 10.8, h * .1 + t * h * .3 + j * u * .82, u * .36, '#ff5a2a'))); }
};
const drawCards = () => {
  // services, sites and works only: no card is made from a personal account
  const ok = r => r[0].length < 34 && !/porn|obscene|sexual/i.test(r.join(' ')) && String(r[9] || '').length > 40;
  const spread = (a, n) => Array.from({ length: Math.min(n, a.length) }, (_, i) => a[Math.floor(i * a.length / Math.min(n, a.length))]);
  const recs = [...spread(B.filter(r => /^(App|Website)$/.test(r[2]) && ok(r)), 11).map(r => ({ r, who: blank(r[5]) ? 'Authority not recorded' : r[5], law: r[4] })),
    ...spread(F.filter(r => /Movie|Web series|OTT/.test(r[2]) && ok(r)), 5).map(r => ({ r, who: r[4], law: r[5] }))];
  const layers = recs.slice(0, 16).map(({ r, who, law }, i) => {
    const [c, x] = canvas(CW, CH); x.fillStyle = '#f6f6f4'; x.fillRect(0, 0, CW, CH);
    const [m, mx] = canvas(80, 112); pattern(mx, i % 8, 80, 112); x.drawImage(m, 28, 28, 50, 70);
    x.fillStyle = '#8b8b86'; x.font = '400 17px "Space Mono",monospace'; x.fillText(wrap(x, who, 340, 1)[0], 28, 128);
    x.fillStyle = '#0c0c0c'; x.font = '700 40px Inter,sans-serif'; let y = 172; wrap(x, r[0], 344, 3).forEach(l => { x.fillText(l, 28, y); y += 43; });
    x.fillStyle = '#6b6b66'; x.font = '400 18px Inter,sans-serif'; y += 2; wrap(x, r[9], 344, 5).forEach(l => { x.fillText(l, 28, y); y += 25; });
    x.font = '700 16px "Space Mono",monospace'; let px = 28; [r[2], r[1].slice(0, 4), statusOf(r[7])].forEach((s, j) => { const w = x.measureText(s).width + 24; x.fillStyle = j === 2 && /^Blocked/.test(s) ? '#ff3b1f' : '#e7e7e3'; x.beginPath(); x.roundRect(px, 474, w, 34, 17); x.fill(); x.fillStyle = j === 2 && /^Blocked/.test(s) ? '#fff' : '#111'; x.fillText(s, px + 12, 497); px += w + 8; });
    x.fillStyle = '#9a9a95'; x.font = '400 14px "Space Mono",monospace'; x.fillText(blank(law) ? 'No law cited' : wrap(x, law, 344, 1)[0], 28, 536);
    return c;
  });
  for (let k = 0; k < 8; k++) { const [c, x] = canvas(CW, CH); pattern(x, k, CW, CH); layers.push(c); }
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 9, gl.RGBA8, CW, CH, 24);
  layers.forEach((c, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, CW, CH, 1, gl.RGBA, gl.UNSIGNED_BYTE, c));
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return t;
};

// ---- renderer ------------------------------------------------------------------
let G = null, W = 0, H = 0, D = 1, tall = null;
const NP = 46, NC = 20;
const init = async () => {
  await Promise.all(['700 40px "Space Mono"', '400 17px "Space Mono"', '700 40px Inter', '400 18px Inter', '41px VT323', '100px Anton'].map(f => document.fonts.load(f, 'A403'))).catch(() => {});
  const ribbon = await image('assets/ribbon.webp');
  G = { scene: prog(FULL, SCENE), pill: prog(PILL_V, PILL_F), card: prog(CARD_V, CARD_F), win: tex2(drawWindow()), txt: tex2(drawText()), ribbon: tex2(ribbon), cards: drawCards(), empty: gl.createVertexArray() };
  // pills: x, y, angle, scale | layer, shade
  G.pd = new Float32Array(NP * 6); G.pb = gl.createBuffer(); G.pv = gl.createVertexArray(); gl.bindVertexArray(G.pv); gl.bindBuffer(gl.ARRAY_BUFFER, G.pb); gl.bufferData(gl.ARRAY_BUFFER, G.pd.byteLength, gl.DYNAMIC_DRAW);
  [[0, 4, 0], [1, 2, 16]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 24, o); gl.vertexAttribDivisor(l, 1); });
  // cards: a strip bent to the cylinder
  const N = 14, grid = []; for (let i = 0; i <= N; i++) grid.push(i / N - .5, -.5, i / N - .5, .5);
  G.gn = grid.length / 2; G.cv = gl.createVertexArray(); gl.bindVertexArray(G.cv);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  G.cb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, G.cb); gl.bufferData(gl.ARRAY_BUFFER, NC * 16, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1);
  G.ci = Array.from({ length: NC }, (_, i) => { const row = i % 3, k = Math.floor(i / 3); return [k * Math.PI * 2 / 7 + row * .42 + Math.sin(i * 12.9) * .1, (row - 1) * 1.42 + Math.sin(i * 7.7) * .28, i % 16, i]; });
  await scenery(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  stage.classList.add('ready');
};
const scenery = async () => {
  const p = innerWidth / innerHeight < .95; if (p === tall) return; tall = p;
  const s = p ? '_p' : '', [f, n] = await Promise.all([image(`assets/far${s}.webp`), image(`assets/near${s}.webp`)]);
  if (G.far) { gl.deleteTexture(G.far); gl.deleteTexture(G.near); }
  G.far = tex2(f); G.near = tex2(n); G.S = [f.width, f.height]; G.pole = p ? [450, 420] : [1200, 230];
};
const size = () => {
  D = Math.min(devicePixelRatio || 1, 1.75); W = stage.clientWidth; H = stage.clientHeight;
  cv.width = Math.round(W * D); cv.height = Math.round(H * D); if (G) scenery().catch(console.error);
};
const M = { x: 0, y: 0, tx: 0, ty: 0 };
addEventListener('pointermove', e => { M.tx = e.clientX / innerWidth - .5; M.ty = e.clientY / innerHeight - .5; }, { passive: true });

const discR = () => Math.min(W * .1, H * .165);
const CY = .64;   // height of the target's centre, matches --c in intro.css
const draw = (t, T) => {
  const w = cv.width, h = cv.height, m = Math.min(W, H);
  gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  const blob = seg(t, ...TL.blob), op = seg(t, ...TL.open), zm = inOut(seg(t, ...TL.zoom)), covered = op >= 1;
  // hero ribbon
  if (blob < 1) {
    const pw = clamp(W * .054, 44, 96) * D, ph = pw * 2.75, d = G.pd, sc = t * .55;
    for (let i = 0; i < NP; i++) {
      const s = i / (NP - 1), a = s * 6.2 + T * .32 + sc * 3;
      d.set([lerp(-.03, 1.04, s) * w, (.10 + .60 * s ** 1.1 + .075 * Math.sin(a) - sc * .25) * h, -.42 + .62 * Math.sin(a * 1.07 + .6) + sc, .92 + .14 * Math.sin(a * .9 + 2), (i * 5) % 12, 1], i * 6);
    }
    const { p, u } = G.pill; gl.useProgram(p); gl.bindVertexArray(G.pv); gl.bindBuffer(gl.ARRAY_BUFFER, G.pb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);
    gl.uniform2f(u.R, w, h); gl.uniform2f(u.sz, pw, ph); gl.uniform1f(u.fade, 1); gl.uniform1i(u.tex, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.ribbon);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, NP);
  }
  if (blob > 0 && zm < 1 || op > 0) {
    // black field: small tilted card, full bleed, then the bullseye
    const cx = w / 2, cy = h * lerp(lerp(.5, .6, inOut(seg(op, .5, 1))), CY, zm), cardH = m * .2 * D, full = Math.hypot(w, h) * .62, k = seg(op, .22, 1), g = k ** 2.2;
    let hw = lerp(cardH * .7, full, g) * (k > 0), hh = lerp(cardH, full, g), rad = lerp(8 * D, 0, g), rot = (1 - k) * .55 * Math.sin(k * 5 + .6);
    if (zm > 0) { hw = hh = lerp(full, discR() * D, zm ** .55); rad = hw * seg(zm, 0, .25); rot = 0; }
    const { p, u } = G.scene; gl.useProgram(p); gl.bindVertexArray(G.empty);
    [['far', G.far], ['near', G.near], ['win', G.win], ['txt', G.txt]].forEach(([n, x], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(u[n], i); });
    const q = seg(t, ...TL.scene);
    gl.uniform2f(u.R, w, h); gl.uniform2f(u.S, ...G.S); gl.uniform2f(u.pole, ...G.pole); gl.uniform2f(u.M, M.x, M.y);
    gl.uniform1f(u.T, T % 1000); gl.uniform1f(u.blob, blob); gl.uniform1f(u.q, q); gl.uniform1f(u.dpr, D); gl.uniform1f(u.showScene, covered ? 0 : 1);
    gl.uniform1f(u.type, seg(t, lerp(...TL.scene, .915), TL.open[0]) * 2700); gl.uniform4f(u.K, hw, hh, rad, 1); gl.uniform2f(u.Kc, cx, cy); gl.uniform1f(u.krot, rot);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // cylinder of records
    if (op > 0) {
      const e = inOut(seg(op, .3, 1)), spin = (1 - e) * op * -5 + t * .95 + T * .1, tilt = lerp(0, .16, e) + M.y * .12;
      const sc = lerp(lerp(m * .19 * seg(op, 0, .1), m * .178, e), discR() * .3, zm) * D;
      const nd = G.ci.map(c => [c, e > .02 ? Math.cos(c[0] + spin) : (c[3] - 9) * Math.cos(spin * 1.6)]).sort((a, b) => a[1] - b[1]);
      const { p, u } = G.card; gl.useProgram(p); gl.bindVertexArray(G.cv); gl.bindBuffer(gl.ARRAY_BUFFER, G.cb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(nd.flatMap(c => c[0])));
      gl.uniform2f(u.R, w, h); gl.uniform4f(u.C, cx, cy, sc, tilt); gl.uniform1f(u.spin, spin); gl.uniform1f(u.e, e); gl.uniform1f(u.vis, 1);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, G.cards); gl.uniform1i(u.tex, 0);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, G.gn, NC);
    }
  }
};

// ---- page layers tied to the same timeline ---------------------------------------
const hero = $q('#ih'), card = $q('.icard'), target = $q('#it'), sheet = $q('#is'), panel = $q('#ip'), caps = [...document.querySelectorAll('.icap')];
const show = (n, v) => { n.style.visibility = v > .001 ? 'visible' : 'hidden'; n.style.opacity = v; };
const layers = t => {
  const b = seg(t, ...TL.blob); show(hero, b < .97 ? 1 : 0); card.style.opacity = 1 - seg(t, .3, .6); card.style.visibility = t > .6 ? 'hidden' : '';
  const z = inOut(seg(t, ...TL.zoom)); show(target, t > TL.zoom[0] ? 1 : 0); target.style.setProperty('--z', z.toFixed(4));
  target.style.setProperty('--draw', out(seg(t, TL.zoom[0] + .5, TL.zoom[1] + .35)).toFixed(4)); target.style.setProperty('--r', discR() + 'px');
  const s = seg(t, ...TL.sheet), se = inOut(s); show(sheet, s > 0 ? 1 : 0);
  sheet.style.transform = `translateY(${(1 - se) * 108}%) rotate(${(1 - se) * 9}deg) scale(${lerp(.86, 1, se)})`; sheet.style.borderRadius = `${(1 - se) * 28}px`;
  const p = out(seg(t, ...TL.panel)); panel.style.transform = `translateY(${(1 - p) * 62}%) scale(${lerp(.62, 1, p)})`; panel.style.borderRadius = `${(1 - p) * 30}px`;
  panel.inert = p < .9;
  caps.forEach(c => { const [a, z2] = c.dataset.at.split(',').map(Number); const v = Math.min(seg(t, a, a + .15), 1 - seg(t, z2 - .15, z2)); show(c, v); c.style.transform = `translateY(${(1 - seg(t, a, a + .3)) * 26}px)`; });
};

let cur = 0, last = -1;
const at = () => clamp(-intro.getBoundingClientRect().top / stage.clientHeight, 0, TL.end);
const loop = ms => {
  requestAnimationFrame(loop);
  if (intro.getBoundingClientRect().bottom < 0) return;
  const to = at(); cur = Math.abs(to - cur) > 2.5 ? to : cur + (to - cur) * .14; if (Math.abs(to - cur) < .0004) cur = to;
  M.x += (M.tx - M.x) * .06; M.y += (M.ty - M.y) * .06;
  if (cur !== last) { layers(cur); last = cur; }
  if (G && cur < TL.panel[1]) draw(cur, ms / 1000);
};

// ---- category slider --------------------------------------------------------------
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
track.innerHTML = CATS.map((c, i) => `<button type="button" class="spine" data-i="${i}" style="--c:${c.c}" aria-label="${esc2(c.t)}: ${fmt(c.f.n)} records"><span class="poster">${c.art()}</span></button>`).join('');
const spines = [...track.children]; let pos = 4, goal = 4, vel = 0, drag = null, moved = 0, shown = -1;
const open = i => { goal = clamp(i, 0, N - 1); };
const layout = () => {
  const vw = panel.clientWidth, vh = panel.clientHeight, ph = Math.min(vh * .56, vw * (vw < 700 ? 1.05 : .6)), ow = ph * .625, cw = ow * .35, gap = Math.max(3, ow * .018);
  const o = spines.map((_, i) => ease(clamp(1 - Math.abs(i - pos)))), ws = o.map(v => lerp(cw, ow, v));
  let x = 0; const xs = ws.map(v => { const a = x; x += v + gap; return a; });
  const i0 = Math.floor(clamp(pos, 0, N - 1)), i1 = Math.min(i0 + 1, N - 1), f = clamp(pos, 0, N - 1) - i0, ctr = lerp(xs[i0] + ws[i0] / 2, xs[i1] + ws[i1] / 2, f) + (pos - clamp(pos, 0, N - 1)) * cw;
  track.style.height = ph * 1.1 + 'px'; track.style.setProperty('--ph', ph + 'px'); track.style.setProperty('--pw', ow + 'px');
  spines.forEach((s, i) => { s.style.width = ws[i].toFixed(1) + 'px'; s.style.transform = `translate(${(vw / 2 - ctr + xs[i]).toFixed(1)}px,${((i * 2 + 1) % 3) * ph * .047}px)`; s.style.setProperty('--o', o[i].toFixed(3)); s.classList.toggle('on', o[i] > .6); });
  const n = Math.round(clamp(pos, 0, N - 1)), off = Math.abs(pos - n);
  if (n !== shown) { shown = n; const c = CATS[n]; label.innerHTML = `<span>${esc2(c.t)}</span><span class="num"><i>→</i>${String(n + 1).padStart(3, '0')}</span>`; $q('#iopen').innerHTML = `Open ${fmt(c.f.n)} records`; }
  label.style.opacity = clamp(1 - off * 3.2);
};
const go = i => openFig(CATS[i].f);
let sl = false;
const slide = () => { if (!drag) { vel = (vel + (goal - pos) * .055) * .78; pos += vel; if (Math.abs(goal - pos) < .0005 && Math.abs(vel) < .0005) { pos = goal; vel = 0; } } layout(); if (drag || pos !== goal) requestAnimationFrame(slide); else sl = false; };
const kick = () => { if (!sl) { sl = true; requestAnimationFrame(slide); } };
const unit = () => parseFloat(track.style.getPropertyValue('--pw')) * .75;
track.addEventListener('pointerdown', e => { drag = { x: e.clientX, p: pos, id: e.pointerId }; moved = 0; });
addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x; moved = Math.max(moved, Math.abs(dx)); if (moved > 6) track.classList.add('drag'); const p = drag.p - dx / unit(); vel = (p - pos) * .5; pos = clamp(p, -.35, N - .65); kick(); });
const drop = e => { if (!drag || e.pointerId !== drag.id) return; drag = null; track.classList.remove('drag'); if (moved > 6) open(Math.round(pos + vel * 3)); kick(); };
addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
track.addEventListener('click', e => { const s = e.target.closest('.spine'); if (!s || moved > 6) return; const i = +s.dataset.i; if (i === Math.round(pos) && Math.abs(pos - i) < .2) go(i); else { open(i); kick(); } });
spines.forEach((s, i) => s.addEventListener('focus', () => { if (s.matches(':focus-visible')) { open(i); kick(); } }));
panel.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); open(goal + d); spines[goal].focus({ preventScroll: true }); kick(); });
panel.addEventListener('wheel', e => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); goal = clamp(goal + e.deltaX / 260, 0, N - 1); clearTimeout(panel._w); panel._w = setTimeout(() => { open(Math.round(goal)); kick(); }, 140); kick(); }, { passive: false });
$q('#iprev').onclick = () => { open(goal - 1); kick(); }; $q('#inext').onclick = () => { open(goal + 1); kick(); }; $q('#iopen').onclick = () => go(Math.round(clamp(goal, 0, N - 1)));

// ---- start --------------------------------------------------------------------------
addEventListener('resize', () => { if (gl) size(); layout(); last = -1; });
layout();
if (gl) { size(); cur = at(); layers(cur); requestAnimationFrame(loop); init().catch(e => { console.error('intro:', e); G = null; document.documentElement.classList.add('intro-static'); layout(); }); }
window.INTRO = { TL, jump: t => { scrollTo({ top: intro.offsetTop + t * stage.clientHeight, behavior: 'instant' }); cur = t; } };
})();
