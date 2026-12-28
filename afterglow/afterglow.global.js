/* @ds-bundle: {"format":4,"namespace":"Afterglow","components":[]} */
(function () {
'use strict';
/* Afterglow motion engine. No dependencies.
 * <ag-gradient preset>  <ag-ribbon>  <ag-droplets presets>  <ag-lens-carousel><ag-slide/></ag-lens-carousel>
 * Every element shares ONE WebGL context, sleeps off-screen, and holds still under Reduce Motion. */

const isBrowser = typeof window !== 'undefined';

/* Five colours each: base, second, third, highlight, streak. `beam` is the strength of the diagonal streak. */
const presets = {
  ember: { colors: ['#0c070a', '#7a1026', '#e8492f', '#f0a06a', '#b9a9c4'], mode: 1 },
  copper: { colors: ['#e8542a', '#f46739', '#b8330f', '#f8ac72', '#8f2410'], beam: 0, scale: 0.8, seed: 5.6 },
  opal: { colors: ['#fd63e4', '#f457bc', '#f37cf0', '#9fb2f6', '#ff3f62'], beam: 1, scale: 0.8, seed: 0.4 },
  tide: { colors: ['#4043f6', '#6184f9', '#3a36e8', '#a3c4f8', '#2a1fc4'], beam: 0.25, scale: 1.1, seed: 5.2 },
  iris: { colors: ['#9a5cfb', '#b986fb', '#7a35f0', '#b9aefb', '#22b4ee'], beam: 0.35, scale: 0.9, seed: 8.3 },
  dune: { colors: ['#c3b4a3', '#d1c3b2', '#8f9ba3', '#d9753f', '#f0465a'], beam: 0.95, scale: 0.9, seed: 3.7 },
  sol: { colors: ['#f0b21a', '#e4b942', '#d8910f', '#f6dd8e', '#7fa6b8'], beam: 0.3, scale: 0.8, seed: 6.6 },
  moss: { colors: ['#4f9a4c', '#7dbb68', '#2f7a58', '#b8d99a', '#3aa6a0'], beam: 0.3, scale: 1.2, seed: 1.3 },
  dusk: { colors: ['#21468b', '#6184b7', '#0b2154', '#cbcfd4', '#9cc0da'], beam: 0.2, scale: 1.0, seed: 4.8 },
  ink: { colors: ['#0b1c2c', '#1d3b52', '#050b14', '#8fb4c8', '#dff2fa'], beam: 0.5, scale: 1.0, seed: 7.4 },
};

const VERT = 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
const HEAD = 'precision highp float;varying vec2 v;uniform vec2 size;uniform float time;\n';

const GRADIENT = HEAD + `
uniform vec3 c0,c1,c2,c3,c4;uniform float beam,scale,seed,mode,grain;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 field(vec2 u){
  vec2 p=(u-.5)*vec2(size.x/size.y,1.)*scale*2.4+seed;
  for(int i=1;i<5;i++){float f=float(i);p+=.62/f*sin(p.yx*f*1.15+time*.22+vec2(seed*1.7,seed*2.3)+f);}
  float a=smoothstep(.1,.9,.5+.5*sin(p.x*1.2)),b=smoothstep(.1,.9,.5+.5*sin(p.y*1.3+1.)),c=smoothstep(.45,1.,.5+.5*sin(p.x*.7-p.y*.9+2.));
  vec3 col=mix(mix(c0,c1,a),c2,b*.7);
  col=mix(col,c3,c*.85);
  float d=(u.x-.52)-(u.y-.5)*.34+.045*sin(u.y*4.+time*.3+seed);
  float soft=exp(-pow(max(d,0.)/.13,2.))*step(0.,d)+exp(-pow(min(d,0.)/.035,2.))*step(d,0.);
  col=mix(col,c4,soft*beam*.9);
  float e=d+.055;
  col=mix(col,mix(c3,vec3(.16,.72,.96),.8),exp(-pow(e/.017,2.))*smoothstep(.55,1.,beam)*.9);
  return col;
}
vec3 arc(vec2 u){
  float x=u.x+.012*sin(time*.35),sway=.018*sin(time*.5+u.x*3.);
  float hump=.50-.43*exp(-pow((x-.43)/(x<.43?.27:.36),2.))+sway;
  float d=u.y-hump,heat=smoothstep(.35,.95,u.x+.1*sin(time*.3));
  vec3 col=c0+c1*.75*smoothstep(.55,1.1,u.x)*smoothstep(-.1,.35,u.y);
  /* the lit body under the arc: crimson flank, mauve core */
  float body=smoothstep(.16,.46,u.x+(u.y-.5)*.12)*smoothstep(.03,.34,d);
  float core=smoothstep(.30,.62,u.x)*(1.-.45*smoothstep(.75,1.1,u.x));
  vec3 inner=mix(c1*1.25,mix(c2,c4,.55)*.72,core);
  inner=mix(inner,c4,smoothstep(.5,1.,u.y)*.8);
  col=mix(col,inner,body*.95);
  col=mix(col,mix(c2,c4,.62),smoothstep(.72,1.,u.y)*.9);
  /* the ridge: a thread on the left, a flare on the right */
  float w=mix(.020,.115,pow(clamp(u.x,0.,1.),2.));
  float ridge=exp(-pow(d/(d<0.?w*.8:w*1.25),2.));
  vec3 hot=mix(c1*1.2,mix(c2,c3,smoothstep(.72,1.02,u.x)*smoothstep(.25,.5,u.y)),heat);
  col=mix(col,hot,ridge*mix(.7,.97,heat));
  col+=c2*.5*exp(-pow((u.x-1.08)/.2,2.))*exp(-pow((u.y-.34)/.16,2.));
  return col;
}
void main(){
  vec3 col=mode>.5?arc(v):field(v);
  col+=(hash(floor(v*size)+fract(seed)*91.)-.5)*grain;
  gl_FragColor=vec4(clamp(col,0.,1.),1.);
}`;

/* Translucent silk. Each sheet hangs between two waves that cross, so it twists; where it is
 * narrow it is seen edge-on and darkens. Light is absorbed (multiplied) sheet by sheet. */
const RIBBON = HEAD + `
uniform vec3 deep,mid,pale;
float wv(float x,float a,float f,float s,float o){return a*sin(x*f+time*s+o)+a*.4*sin(x*f*1.9-time*s*.7+o*2.);}
void main(){
  float x=v.x*1.5,y=v.y;vec3 T=vec3(1.);
  float env=smoothstep(.10,.62,v.x);
  for(int i=0;i<3;i++){
    float k=float(i),ghost=step(1.5,k);
    float mid_=.42-.10*sin(time*.23)*(v.x-.4);
    float a=mid_-.10+.06*k+wv(x,.17,1.75+k*.5,.55,k*1.1+.4);
    float b=mid_+.10-.05*k+wv(x,.20,1.45+k*.45,-.42,k*1.9+2.6);
    float w=b-a,h=abs(w),lo=min(a,b),q=clamp((y-lo)/max(h,.001),0.,1.);
    float inside=smoothstep(lo-.005,lo+.005,y)*smoothstep(lo+h+.005,lo+h-.005,y);
    float side=w>0.?q:1.-q,thin=exp(-h*8.);
    /* pale far edge, sky middle, cobalt near edge, navy where the sheet folds shut */
    vec3 c=mix(pale,mid,smoothstep(.05,.62,side));
    float right=smoothstep(.35,1.,v.x);
    c=mix(c,deep,smoothstep(.5,.98,side)*right*.95);
    c=mix(c,deep*.35,smoothstep(.8,1.,side)*right*.7+thin*right*.8);
    /* the pleated spine: fine strands gathered along the near edge */
    float gather=smoothstep(.72,.8,side)*(1.-ghost);
    float strands=.5+.5*sin(side*170.+sin(x*4.+time*.4)*2.);
    c=mix(c,mix(vec3(.72,.70,.84),deep*.5,strands),gather*(.14+.5*thin));
    float op=inside*mix(.62+.38*side,.16,ghost);
    float edge=(exp(-pow((y-lo)/.005,2.))+exp(-pow((y-lo-h)/.005,2.)))*mix(.30,.5,ghost);
    T*=mix(vec3(1.),c,clamp(op,0.,1.)*env);
    T*=mix(vec3(1.),mix(mid,deep,right),edge*env);
  }
  float A=1.-min(T.r,min(T.g,T.b));
  gl_FragColor=vec4(T-(1.-A),A);
}`;

/* The edge lens. In the last "zone" px the image is magnified across the travel axis and
 * smeared along it; red bends a little further than blue, which leaves the coloured fringe. */
const LENS = HEAD + `
uniform sampler2D tex;uniform vec3 ground;uniform float axis,zone,power,pivot;
void main(){
  vec2 p=v*size;float len=axis<.5?size.x:size.y,al=axis<.5?p.x:p.y,cr=axis<.5?p.y:p.x;
  float t=clamp(1.-min(al,len-al)/zone,0.,1.),dir=al<len*.5?-1.:1.;
  float s=t*t*(3.-2.*t);
  float at=t>0.?(dir<0.?zone:len-zone)+dir*zone*(t-.42*t*t):al;
  vec3 col=vec3(0.),wsum=vec3(0.),asum=vec3(0.);
  for(int i=0;i<13;i++){
    float k=float(i)/12.,m=1.+s*(power+(k-.5)*.30);
    vec2 q=vec2(at+dir*(k-.5)*7.*s,pivot+(cr-pivot)/m);
    vec4 c=texture2D(tex,(axis<.5?q:q.yx)/size);
    vec3 w=vec3(exp(-pow((k-.80)/.24,2.)),exp(-pow((k-.5)/.24,2.)),exp(-pow((k-.2)/.24,2.)));
    col+=c.rgb*w;asum+=c.a*w;wsum+=w;
  }
  col/=wsum;asum/=wsum;
  vec3 over=col+ground*(1.-asum);
  float A=max(asum.r,max(asum.g,asum.b));
  gl_FragColor=vec4(clamp(over-ground*(1.-A),0.,A),A);
}`;

/* ---------- shared renderer ---------- */
const SOURCES = { gradient: GRADIENT, ribbon: RIBBON, lens: LENS };
const engine = { gl: null, programs: {}, tried: false };

function context() {
  if (engine.tried) return engine.gl;
  engine.tried = true;
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, alpha: true });
  if (!gl) return null;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); engine.gl = null; });
  canvas.addEventListener('webglcontextrestored', () => { engine.programs = {}; setup(gl); engine.gl = gl; views.forEach((v) => v.wake()); });
  setup(gl);
  return (engine.gl = gl);
}
function setup(gl) {
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  for (const [k, val] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, val);
}
function program(gl, name) {
  if (engine.programs[name]) return engine.programs[name];
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, SOURCES[name]]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Afterglow ${name}: ${gl.getShaderInfoLog(s)}`);
    gl.attachShader(p, s);
  }
  gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
  return (engine.programs[name] = { p, u: {} });
}
/* Draw a shader into a 2D context at its full pixel size. Returns false without WebGL. */
function paint(ctx, name, uniforms, texture) {
  const gl = context();
  if (!gl) return false;
  const { width: w, height: h } = ctx.canvas, c = gl.canvas;
  if (c.width < w) c.width = w;
  if (c.height < h) c.height = h;
  const prog = program(gl, name);
  gl.useProgram(prog.p); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND);
  if (texture) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texture);
  for (const [k, val] of Object.entries(uniforms)) {
    const loc = (prog.u[k] ??= gl.getUniformLocation(prog.p, k));
    if (typeof val === 'number') gl.uniform1f(loc, val);
    else if (val.length === 2) gl.uniform2fv(loc, val);
    else gl.uniform3fv(loc, val);
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(c, 0, c.height - h, w, h, 0, 0, w, h);
  return true;
}

/* ---------- helpers ---------- */
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mod = (n, m) => ((n % m) + m) % m;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

function cubicBezier(x1, y1, x2, y2) {
  const at = (a, b, t) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 22; i++) { if (at(x1, x2, t) < x) lo = t; else hi = t; t = (lo + hi) / 2; }
    return at(y1, y2, t);
  };
}
/* Motion comes from the CSS tokens, so overriding a token retimes the canvas too. */
function motionTokens(el, durName, fallback) {
  const css = getComputedStyle(el);
  const d = css.getPropertyValue(durName).trim();
  const ms = d ? parseFloat(d) * (d.endsWith('ms') ? 1 : 1000) : fallback;
  const n = css.getPropertyValue('--ag-ease-glide').match(/-?[\d.]+/g);
  return { ms: ms || fallback, ease: cubicBezier(...(n?.length === 4 ? n.map(Number) : [0.25, 0.5, 0, 1])) };
}
function rgb(str) {
  const m = str.match(/[\d.]+/g);
  return m && { c: m.slice(0, 3).map((x) => x / 255), a: m[3] === undefined ? 1 : +m[3] };
}
function groundOf(el) {
  for (let n = el; n; n = n.parentElement) {
    const g = rgb(getComputedStyle(n).backgroundColor);
    if (g && g.a > 0.5) return g.c;
  }
  return [1, 1, 1];
}

/* Paint one frame of a preset into any canvas: use it for thumbnails, posters or exports. */
function renderGradient(canvas, preset = 'opal', { time = 0, seed = 0, grain = 0.05 } = {}) {
  const p = typeof preset === 'string' ? presets[preset] : preset;
  if (!p) throw new Error(`Afterglow: unknown preset "${preset}"`);
  const ctx = canvas.getContext('2d'), [c0, c1, c2, c3, c4] = p.colors.map(hex);
  const ok = paint(ctx, 'gradient', { size: [canvas.width, canvas.height], time, c0, c1, c2, c3, c4, beam: p.beam ?? 0, scale: p.scale ?? 1, seed: (p.seed ?? 0) + seed, mode: p.mode ?? 0, grain });
  if (!ok) {
    const g = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    p.colors.slice(0, 4).forEach((c, i) => g.addColorStop(i / 3, c));
    ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  return canvas;
}

/* ---------- one clock for every element ---------- */
const views = new Set();
let raf = 0, paused = false, reduce = null;
const still = () => paused || !!reduce?.matches;
function loop(now) {
  raf = 0;
  let busy = false;
  views.forEach((v) => { if (v.visible && v.tick(now)) busy = true; });
  if (busy) raf = requestAnimationFrame(loop);
}
const kick = () => { raf ||= requestAnimationFrame(loop); };

/** Stop or restart every Afterglow animation, e.g. from a "Pause motion" switch. */
function pause() { paused = true; views.forEach((v) => v.wake()); }
function play() { paused = false; views.forEach((v) => v.wake()); }

const Base = isBrowser ? HTMLElement : class {};

class View extends Base {
  connectedCallback() {
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.canvas.setAttribute('aria-hidden', 'true');
      this.ctx = this.canvas.getContext('2d');
    }
    this.append(this.canvas);
    this.clock ??= 0; this.visible = false;
    this.ro = new ResizeObserver(() => this.resize());
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.wake(); }, { rootMargin: '80px' });
    this.ro.observe(this); this.io.observe(this);
    views.add(this);
    this.setup?.();
  }
  disconnectedCallback() { views.delete(this); this.ro.disconnect(); this.io.disconnect(); this.teardown?.(); }
  resize() {
    const dpr = Math.min(devicePixelRatio || 1, this.maxDpr ?? 2);
    this.w = this.clientWidth; this.h = this.clientHeight; this.dpr = dpr;
    this.canvas.width = Math.max(1, Math.round(this.w * dpr));
    this.canvas.height = Math.max(1, Math.round(this.h * dpr));
    this.wake();
  }
  wake() { this.last = 0; this.dirty = true; kick(); }
  /* Returns true while another frame is needed. */
  tick(now) {
    if (!this.w || !this.h) return false;
    const dt = this.last ? Math.min(now - this.last, 64) : 0;
    this.last = now;
    const moving = this.advance(dt);
    if (moving || this.dirty) { this.dirty = false; this.draw(); }
    return moving;
  }
  advance(dt) { if (still() || this.hasAttribute('still')) return false; this.clock += dt; return true; }
  attributeChangedCallback() { if (this.isConnected) { this.setup?.(); this.wake(); } }
}

/** <ag-gradient preset="ember" speed="1" seed="0" still> */
class AgGradient extends View {
  static observedAttributes = ['preset', 'seed', 'still', 'speed'];
  maxDpr = 1.5;
  setup() { this.setAttribute('aria-hidden', 'true'); }
  draw() {
    renderGradient(this.canvas, this.getAttribute('preset') || 'opal', { time: (this.clock / 1000) * +(this.getAttribute('speed') ?? 1), seed: +(this.getAttribute('seed') || 0) });
  }
}

/** <ag-ribbon colors="#0a14b4,#2fb0fb,#e2e4fc"> deep, mid, pale */
class AgRibbon extends View {
  static observedAttributes = ['colors', 'still'];
  setup() { this.setAttribute('aria-hidden', 'true'); }
  draw() {
    const [deep, mid, pale] = (this.getAttribute('colors') || '#0a14b4,#2fb0fb,#e2e4fc').split(',').map((c) => hex(c.trim()));
    paint(this.ctx, 'ribbon', { size: [this.w, this.h], time: this.clock / 1000 + 3, deep, mid, pale });
  }
}

/* A strip of things that steps past an edge lens. Position is a float: 2.4 = 40% of the way from item 2 to 3. */
class LensView extends View {
  zone = 48; power = 0.5;
  stepper() {
    const m = motionTokens(this, this.durToken, this.durFallback);
    this.ms = m.ms; this.ease = m.ease;
  }
  go(to, ms = this.ms, t = 0) { this.from = this.pos; this.to = to; this.t = t; this.span = ms; this.spare = 0; }
  glide(dt) {
    if (this.to === undefined) return false;
    this.t += dt;
    this.pos = this.from + (this.to - this.from) * this.ease(this.t / this.span);
    if (this.t >= this.span) { this.pos = this.to; this.to = undefined; this.spare = this.t - this.span; }
    return true;
  }
  refract(axis, pivot) {
    if (!paint(this.ctx, 'lens', { size: [this.w, this.h], time: 0, ground: groundOf(this.parentElement ?? this), axis, zone: this.zone, power: this.power, pivot }, this.strip)) {
      this.ctx.setTransform(1, 0, 0, 1, 0, 0); this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); this.ctx.drawImage(this.strip, 0, 0);
    }
  }
  stage() {
    this.strip ??= document.createElement('canvas');
    const { width, height } = this.canvas;
    if (this.strip.width !== width || this.strip.height !== height) { this.strip.width = width; this.strip.height = height; }
    const s = this.strip.getContext('2d');
    s.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); s.clearRect(0, 0, this.w, this.h);
    return s;
  }
}

/** <ag-droplets presets="iris,ink,dusk" size="40"> */
class AgDroplets extends LensView {
  static observedAttributes = ['presets', 'size', 'still'];
  durToken = '--ag-dur-drip'; durFallback = 2750;
  setup() {
    this.setAttribute('aria-hidden', 'true');
    this.stepper(); this.pos ??= 0;
    this.size = +(this.getAttribute('size') || 40);
    const px = Math.round(this.size * 2);
    this.discs = (this.getAttribute('presets') || 'iris,iris,ink,dusk').split(',').map((name) => {
      const c = document.createElement('canvas'); c.width = c.height = px;
      return renderGradient(c, name.trim(), { grain: 0.04 });
    });
  }
  advance(dt) {
    if (still() || this.hasAttribute('still')) return false;
    this.glide(dt);
    if (this.to === undefined) this.go(Math.round(this.pos) + 1, this.ms, this.spare);
    return true;
  }
  draw() {
    const s = this.stage(), d = this.size, pitch = d * 1.6, cx = this.w * 0.62, cy = this.h * 0.52, i0 = Math.floor(this.pos), n = Math.ceil(this.h / pitch) + 1;
    for (let i = i0 - n; i <= i0 + n; i++) {
      const y = (this.pos - i) * pitch, x = cx - (y * y) / (pitch * 7); /* a shallow arc, not a straight drop */
      s.save(); s.beginPath(); s.arc(x, cy + y, d / 2, 0, 7); s.clip();
      s.drawImage(this.discs[mod(i, this.discs.length)], x - d / 2, cy + y - d / 2, d, d);
      s.restore();
    }
    this.refract(1, cx - d * 1.35);
  }
}

/** <ag-lens-carousel label="Exports" card="0.55" ratio="1.78"><ag-slide preset|src heading meta badge></ag-slide>…</ag-lens-carousel>
 *  Fires "ag-change" with { index }. Methods: next(), prev(), show(index). */
class AgLensCarousel extends LensView {
  static observedAttributes = ['still'];
  durToken = '--ag-dur-glide'; durFallback = 1750;
  setup() {
    this.stepper(); this.pos ??= 0;
    this.setAttribute('role', 'group'); this.setAttribute('aria-roledescription', 'carousel');
    this.setAttribute('aria-label', this.getAttribute('label') || 'Gallery');
    if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
    this.mo ??= new MutationObserver(() => { this.read(); this.wake(); });
    this.mo.disconnect(); this.mo.observe(this, { childList: true, subtree: true, attributes: true, attributeFilter: ['preset', 'src', 'heading', 'meta', 'badge'] });
    this.read();
    if (this.bound) return;
    this.bound = true;
    this.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') this.hold = true; });
    this.addEventListener('pointerleave', () => { this.hold = false; this.wake(); });
    this.addEventListener('focus', () => { this.focused = this.matches(':focus-visible'); });
    this.addEventListener('blur', () => { this.focused = false; this.wake(); });
    this.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (d) { e.preventDefault(); this.focused = true; this.by(d); }
    });
    this.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      this.drag = { x: e.clientX, pos: this.pos, v: 0, px: e.clientX, pt: e.timeStamp }; this.to = undefined;
      this.setPointerCapture(e.pointerId);
    });
    this.addEventListener('pointermove', (e) => {
      const g = this.drag; if (!g) return;
      const pitch = this.w * this.share * 0.9;
      g.v = 0.6 * g.v + 0.4 * ((g.px - e.clientX) / Math.max(1, e.timeStamp - g.pt)) / pitch;
      g.px = e.clientX; g.pt = e.timeStamp;
      this.pos = g.pos + (g.x - e.clientX) / pitch; this.wake();
    });
    const end = (e) => {
      const g = this.drag; if (!g) return;
      this.drag = null;
      const moved = Math.abs(e.clientX - g.x), rect = this.getBoundingClientRect(), side = (e.clientX - rect.left) / rect.width - 0.5;
      let target = Math.round(this.pos + clamp(g.v * 180, -1, 1));
      if (e.type === 'pointerup' && moved < 5 && Math.abs(side) > this.share / 2) target = Math.round(g.pos) + Math.sign(side);
      this.settle(target);
    };
    this.addEventListener('pointerup', end); this.addEventListener('pointercancel', end);
  }
  teardown() { this.mo.disconnect(); }
  read() {
    this.slides = [...this.querySelectorAll('ag-slide')].map((el, i, all) => {
      const text = [el.getAttribute('heading'), el.getAttribute('meta'), el.getAttribute('badge')].filter(Boolean).join(', ');
      el.setAttribute('role', 'img'); el.setAttribute('aria-label', `${text || 'Slide'} (${i + 1} of ${all.length})`);
      const art = document.createElement('canvas'); art.width = 720; art.height = Math.round(720 / this.ratio);
      const slide = { art, title: el.getAttribute('heading'), meta: el.getAttribute('meta'), badge: el.getAttribute('badge') };
      const src = el.getAttribute('src');
      if (src) {
        const img = new Image(); img.crossOrigin = 'anonymous'; /* the lens reads pixels, so remote images need CORS */
        img.onload = () => {
          const k = Math.max(art.width / img.width, art.height / img.height), w = img.width * k, h = img.height * k;
          art.getContext('2d').drawImage(img, (art.width - w) / 2, (art.height - h) / 2, w, h); this.wake();
        };
        img.src = src;
      }
      renderGradient(art, el.getAttribute('preset') || 'opal');
      return slide;
    });
  }
  get ratio() { return +(this.getAttribute('ratio') || 16 / 9); }
  get share() { return +(this.getAttribute('card') || 0.55); }
  get index() { return mod(Math.round(this.pos), this.slides.length || 1); }
  settle(target) { if (still()) { this.pos = target; this.to = undefined; this.wake(); } else { this.go(target, Math.min(this.ms, 1200)); this.wake(); } this.announce(target); }
  announce(target) { this.dispatchEvent(new CustomEvent('ag-change', { bubbles: true, detail: { index: mod(target, this.slides.length || 1) } })); }
  by(d) { this.settle(Math.round(this.to ?? this.pos) + d); }
  next() { this.by(1); }
  prev() { this.by(-1); }
  show(i) { const n = this.slides.length; let d = mod(i - this.index, n); if (d > n / 2) d -= n; this.by(d); }
  advance(dt) {
    if (this.drag) return false;
    if (this.to !== undefined) {
      if (still()) { this.pos = this.to; this.to = undefined; this.dirty = true; return false; }
      this.glide(dt);
      if (this.to !== undefined) return true;
      this.dirty = true;
    }
    if (still() || this.hold || this.focused || this.hasAttribute('still') || this.slides.length < 2) return false;
    const target = Math.round(this.pos) + 1;
    this.go(target, this.ms, this.spare); this.announce(target);
    return true;
  }
  draw() {
    const n = this.slides.length; if (!n) return;
    const s = this.stage(), W = Math.min(this.w * this.share, (this.h * 0.64) * this.ratio), H = W / this.ratio, small = 0.67, gap = 15;
    const i = Math.floor(this.pos), f = this.pos - i;
    const a = 1 - (1 - small) * f, b = small + (1 - small) * f;
    /* Neighbours pull apart mid-step and close up as they land. */
    const span = (W * (a + b)) / 2 + gap + W * 0.17 * Math.pow(Math.sin(Math.PI * f), 0.7);
    const place = [[i, -f * span, a], [i + 1, (1 - f) * span, b]];
    const out = W * small + gap;
    let L = place[0][1] - (W * a) / 2 - gap - (W * small) / 2, R = place[1][1] + (W * b) / 2 + gap + (W * small) / 2;
    for (let k = 1; L > -this.w || R < this.w; k++) { place.push([i - k, L, small], [i + 1 + k, R, small]); L -= out; R += out; }
    const css = getComputedStyle(this), font = css.fontFamily, u = W / 215, rad = parseFloat(css.getPropertyValue('--ag-radius-media')) || 14;
    for (const [idx, x, k] of place) {
      const slide = this.slides[mod(idx, n)];
      s.save(); s.translate(this.w / 2 + x, this.h / 2); s.scale(k, k);
      s.beginPath(); s.roundRect(-W / 2, -H / 2, W, H, rad * u); s.clip();
      s.drawImage(slide.art, -W / 2, -H / 2, W, H);
      s.textBaseline = 'alphabetic';
      if (slide.title || slide.meta) {
        const g = s.createLinearGradient(0, H * 0.05, 0, H / 2); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.34)');
        s.fillStyle = g; s.fillRect(-W / 2, 0, W, H / 2);
      }
      s.fillStyle = '#fff';
      if (slide.title) { s.font = `500 ${12 * u}px ${font}`; s.fillText(slide.title, -W / 2 + 13 * u, H / 2 - (slide.meta ? 24 : 13) * u); }
      if (slide.meta) { s.font = `400 ${9.5 * u}px ${font}`; s.fillText(slide.meta, -W / 2 + 13 * u, H / 2 - 11 * u); }
      if (slide.badge) {
        s.font = `600 ${9 * u}px ${font}`;
        const bw = s.measureText(slide.badge).width + 14 * u, bh = 19 * u, bx = W / 2 - bw - 8 * u, by = -H / 2 + 8 * u;
        s.fillStyle = 'rgba(255,255,255,.66)'; s.beginPath(); s.roundRect(bx, by, bw, bh, bh / 2); s.fill();
        s.fillStyle = '#0a0a0b'; s.textBaseline = 'middle'; s.fillText(slide.badge, bx + 7 * u, by + bh / 2 + 0.5 * u);
      }
      s.restore();
    }
    this.refract(0, this.h / 2);
  }
}

if (isBrowser) {
  reduce = matchMedia('(prefers-reduced-motion: reduce)');
  reduce.addEventListener('change', () => views.forEach((v) => v.wake()));
  for (const [tag, cls] of [['ag-gradient', AgGradient], ['ag-ribbon', AgRibbon], ['ag-droplets', AgDroplets], ['ag-lens-carousel', AgLensCarousel]])
    if (!customElements.get(tag)) customElements.define(tag, cls);
}

window.Afterglow = { presets, cubicBezier, renderGradient, pause, play };
})();
