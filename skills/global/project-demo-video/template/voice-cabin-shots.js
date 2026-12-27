// The shots of a "cabin" beat that are not the car: real clips over the whole frame, the camera of the old phone from close up, and the label at the end. Loaded after voice-cabin.js.
function cabinShots(b) {
  b.S = b.shots.map((x, i) => {
    const s = { ...x, t: x.at === undefined ? -9 : when(x.at), dims: (x.dim || []).map((d) => ({ ...d, t: when(d.at) })) };
    if (x.film) { const C = CLIPS[x.film.clipKey]; if (!C) throw Error(`cabin: shot ${i + 1} has no clip`); const e = (s.e = document.createElement('canvas')); e.width = C.im[0].width; e.height = C.im[0].height; e.dataset.ck = 'none'; s.im = C; b.root.append(e); }
    else if (x.lens) { const k = Math.min(1.5, window.devicePixelRatio || 1), e = (s.e = document.createElement('canvas')); e.width = 1280 * k; e.height = 800 * k; e.dataset.ck = 'none'; s.open = when(x.open); s.gl = lensGL(e); b.root.append(e); }
    else { const c0 = { x: 0, y: 8, z: 0, dist: 60, yaw: 0, pitch: 4, fov: 24, ap: 0.12, foot: 0 }; s.C = Object.fromEntries(Object.entries(c0).map(([k, v]) => [k, new Pose(x[k] ?? v)])); for (const m of x.to || []) for (const k in s.C) if (m[k] !== undefined) s.C[k].to(when(m.at), m[k], m.w ?? 2.2, 1); }
    return s;
  });
}

// A clip covers the frame: 16:9 on 16:10 loses 71 px at each side. "push" grows it slowly from a point near the mark, so the mark stays in the picture.
function cabinClip(s, t, o, z) {
  const c = s.film, n = s.im.im.length, q = c.still !== undefined ? c.still * s.im.fps : Math.max(0, t - Math.max(0, s.t)) * s.im.fps, i = clamp(Math.floor(q + 1e-6), 0, n - 1), k = c.blend && i < n - 1 ? q - i : 0, g = s.e.getContext('2d'), key = i + k;
  if (s.e.F !== key) { s.e.F = key; g.globalAlpha = 1; g.drawImage(s.im.im[i], 0, 0); if (k > 0.01) { g.globalAlpha = k; g.drawImage(s.im.im[i + 1], 0, 0); } }
  s.zoom = 1 + (s.push ?? 0) * Math.max(0, t - Math.max(0, s.t)); s.e.style.cssText = `position:absolute;left:-71.1px;top:0;width:1422.2px;height:800px;transform-origin:${s.origin || '88% 80%'};transform:scale(${s.zoom});opacity:${o};z-index:${z};visibility:inherit`;
}

// The camera of the old phone. uOpen: how far the lids of light have opened, uT time.
const LENS_FRAG = `#version 300 es
precision highp float; uniform vec2 uRes; uniform float uT,uOpen,uDark,uLook; out vec4 o;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return ns(p)*.5+ns(p*2.1+7.)*.27+ns(p*4.3+3.)*.15+ns(p*9.+1.)*.08; }
float ring(float r,float a,float w,float s){ return smoothstep(w+s,w-s,abs(r-a)); }
void main(){ vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y*2.; float z=1.-.035*uT*.5; p=p*z*1.10+vec2(0.,-.13); float r=length(p),a=atan(p.y,p.x),s=.0045; vec3 key=mix(vec3(1.,.86,.66),vec3(.52,.66,1.),uDark)*mix(1.,.62,uDark); vec3 L=normalize(vec3(-.62,.55,.55));
  float lid=mix(.20,1.,uOpen); vec2 sc=p-vec2(0.); float worn=fbm(p*3.+4.),dust=fbm(p*26.);
  // The scuffed back of the phone.
  vec3 c=vec3(.030,.031,.033)*(.7+.6*dust); float light=smoothstep(1.9,-.9,p.x*.8-p.y*.7)*.8+.15; c+=key*light*.040*(.6+.8*worn); 
  for(int i=0;i<26;i++){ float k=float(i); vec2 q=p-(vec2(hash(vec2(k,1.)),hash(vec2(k,2.)))-.5)*vec2(3.6,2.3); float an=(hash(vec2(k,3.))-.5)*2.8,l=.10+.55*hash(vec2(k,5.))*hash(vec2(k,6.)); vec2 d=vec2(cos(an),sin(an)); float u=clamp(dot(q,d),-l,l); c+=key*smoothstep(.0045,.0008,length(q-d*u))*(1.-abs(u)/l)*.16*light; }
  vec2 fl=p-vec2(1.12,.18); float fr=length(fl); vec3 led=mix(vec3(.16,.13,.05),vec3(.55,.45,.22),smoothstep(.12,.0,length(fl+vec2(.03,-.03))))*(.7+.5*sin(fl.x*160.)*sin(fl.y*160.)); c=mix(c,led*light*key*1.3,smoothstep(.115,.108,fr)); c+=key*ring(fr,.118,.006,.004)*.12;
  // Metal ring, chipped.
  float sh=smoothstep(.98,.78,length(p-vec2(.05,-.06))); c*=1.-.65*sh; float m=smoothstep(.80+s,.80-s,r); vec3 mt=vec3(.10,.10,.105); vec3 n=normalize(vec3(p/max(r,.001)*(r>.74?1.:-.8),.55)); float br=pow(max(0.,dot(n,L)),1.6)*1.5+.05; float br2=pow(max(0.,dot(n,normalize(vec3(.75,-.5,.35)))),4.)*.35; mt=mt*(.4+ns(vec2(a*60.,r*8.))*.35)*(br+br2)*6.*key; mt=mix(mt,vec3(.34,.31,.27)*br*key*1.2,smoothstep(.60,.75,fbm(vec2(a*5.,r*14.)))*.8); c=mix(c,mt,m*smoothstep(.64,.66,r));
  // Glass and barrel.
  if(r<.66){ vec3 g=vec3(.004); for(int i=0;i<5;i++){ float ri=.60-float(i)*.075; g+=key*ring(r,ri,.004,.004)*(.10+.30*pow(max(0.,cos(a-2.4)),6.))*(1.-.12*float(i)); g+=vec3(.012,.012,.014)*smoothstep(ri,ri-.05,r)*.4; }
    float N=7.,ap=mix(.045,.235,uOpen),w=6.2832/N,aa=mod(a+uOpen*.6+.3,w)-w*.5,pol=r*cos(aa)-ap; float bl=smoothstep(-s,s,pol)*smoothstep(.30,.29,r); vec3 blade=vec3(.045,.046,.05)*(.5+.7*smoothstep(-w*.5,w*.5,aa))*key*(.5+uOpen); blade+=key*smoothstep(.006,.0,abs(abs(aa)-w*.5)*r)*.05; g=mix(g,blade,bl); g=mix(g,vec3(.001),smoothstep(s,-s,pol));
    // What it sees: the light of the opening drawer, bent over the glass, then the window.
    vec2 q=(p-vec2(-.12,.13))*mat2(.95,.31,-.31,.95); q*=1.+.55*dot(q,q)*2.; float hx=.30,hy=.085*lid; q.y+=q.x*q.x*.55; float win=smoothstep(hx+.02,hx-.02,abs(q.x))*smoothstep(hy+.016,hy-.016,abs(q.y)); float bar=1.-.35*smoothstep(-.3,.3,q.x); float fall=smoothstep(.62,.30,r); g+=key*win*max(bar,0.)*fall*mix(.35,1.15,uOpen)*(.75+.4*q.y);
    vec2 q2=p-vec2(.16,-.20); g+=mix(vec3(.45,.16,.75),vec3(.2,.7,.55),smoothstep(-.1,.12,q2.x))*smoothstep(.13,.02,length(q2*vec2(1.,1.5)))*.24*lid; g+=vec3(.75,.38,.12)*smoothstep(.075,.01,length(p-vec2(.26,-.31)))*.22*lid; g+=vec3(.12,.30,.55)*pow(smoothstep(.10,.64,r),3.)*.14*max(0.,cos(a+.9));
    g+=key*pow(smoothstep(.45,.655,r),6.)*.28*max(0.,cos(a-2.4)); float sp=step(.9955,hash(floor(p*90.)))*hash(floor(p*90.)+4.); g+=key*sp*smoothstep(.45,.1,length(fract(p*90.)-.5))*.30*(.3+lid); for(int i=0;i<5;i++){ float k=float(i)+60.; vec2 v=p-(vec2(hash(vec2(k,1.)),hash(vec2(k,2.)))-.5)*.8; float an=hash(vec2(k,3.))*3.,l=.07+.2*hash(vec2(k,5.)); vec2 d=vec2(cos(an),sin(an)); float u=clamp(dot(v,d),-l,l); g+=key*smoothstep(.003,.0006,length(v-d*u))*(1.-abs(u)/l)*.35*lid; }
    c=mix(c,g,smoothstep(.655,.645,r)); }
  c*=mix(.66,1.,uOpen); c*=1.-.65*smoothstep(.7,2.1,length(p*vec2(.9,1.1))); c=mix(c,1.-exp(-c*1.3),smoothstep(.4,1.,max(c.r,c.b))); c=pow(clamp(c*1.25,0.,1.),vec3(1./2.2)); c+=(hash(floor(gl_FragCoord.xy/2.)+fract(uT*7.13)*311.)-.5)*.011; o=vec4(c,1.); }`;
function lensGL(cv) {
  const g = cv.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false }), p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, CAB_VS], [g.FRAGMENT_SHADER, LENS_FRAG]]) { const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw Error('lens shader: ' + g.getShaderInfoLog(h)); g.attachShader(p, h); } g.linkProgram(p); g.useProgram(p); g.bindVertexArray(g.createVertexArray());
  const u = (n) => g.getUniformLocation(p, n); g.viewport(0, 0, cv.width, cv.height); g.uniform2f(u('uRes'), cv.width, cv.height); g.uniform1f(u('uDark'), dark ? 1 : 0); return (t, open) => { g.uniform1f(u('uT'), t); g.uniform1f(u('uOpen'), open); g.drawArrays(g.TRIANGLES, 0, 3); g.finish(); };
}
function cabinLens(s, t, o, z) { const blink = 0.55 * Math.exp(-(((t - s.open - 1.0) / 0.09) ** 2)); s.gl(t - s.t, clamp(step(t - s.open, 5.5, 0.8) - blink)); s.e.style.cssText = `position:absolute;left:0;top:0;width:1280px;height:800px;opacity:${o};z-index:${z};visibility:inherit`; }

// label: { at, quad: [[x, y] x 4] in the 1280 x 800 frame of the clip (top left, top right, bottom right, bottom left), w, h, link, size, small, pad, line, dy }: a paper label glued to a flat wall of the last picture.
function cabinLabel(l, root) {
  const e = el('', root), w = l.w ?? 560, h = l.h ?? 150, ink = l.ink || '#2a211a'; e.dataset.ck = 'none'; e.T = when(l.at); e.q = l.quad; e.W = w; e.H = h;
  e.innerHTML = `<div style="position:absolute;inset:0;border-radius:5px;background:linear-gradient(100deg,#e2d5b8,#f0e6cd 30%,#ebdfc3 70%,#dccdab);box-shadow:0 2px 3px #0009,0 8px 16px #0007"></div><div style="position:absolute;inset:${l.line ?? 9}px;border:2px solid #8a3d10;border-radius:3px;opacity:.75"></div>
<div class="signoff" style="position:absolute;left:${l.pad ?? 24}px;top:calc(50% + ${l.dy ?? 0}px);transform:translateY(-50%);color:${ink};white-space:nowrap;font:700 ${l.size ?? 40}px/1.15 G"><img src="${url(F.logo)}" style="width:1.15em;height:1.15em;border-radius:.27em;vertical-align:-.27em;margin-right:.3em">${F.name}<br><span style="font:620 ${l.small ?? 28}px/1.35 G">${l.link}</span></div><div style="position:absolute;inset:0;border-radius:5px;background:linear-gradient(95deg,rgba(20,10,0,.34),rgba(20,10,0,0) 40%,rgba(20,10,0,.10));mix-blend-mode:multiply"></div>`;
  // The projection that takes the flat label to its four corners.
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = l.quad, dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3, D = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / D, k = (dx1 * dy3 - dx3 * dy1) / D;
  e.M = [(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + k * x3) / h, (y3 - y0 + k * y3) / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1]; return e;
}
function cabinLabelAt(e, s, t) {
  const on = s && t >= e.T; if (!on) return hide(e); const k = step(t - e.T, 9, 1), z = s.zoom, [ox, oy] = (s.origin || '88% 80%').split(' ').map((v) => parseFloat(v) / 100), X = -71.1 + 1422.2 * ox, Y = 800 * oy;
  e.style.cssText = `position:absolute;left:0;top:0;width:${e.W}px;height:${e.H}px;transform-origin:0 0;z-index:3;visibility:inherit;opacity:${clamp(k * 1.6)};filter:brightness(${dark ? 0.8 : 0.94}) ${dark ? 'saturate(.55) hue-rotate(-8deg)' : ''};transform:translate(${X * (1 - z)}px,${Y * (1 - z)}px) scale(${z}) matrix3d(${e.M.join()}) translate(0,${-26 * (1 - k)}px) rotate(${-1.6 * (1 - k)}deg)`;
}
