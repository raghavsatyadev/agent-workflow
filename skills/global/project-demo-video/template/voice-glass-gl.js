// The renderer of the "glass" look: a real room (a clip or a picture) with panes of frosted glass that bend, lean and blur what is behind them, in WebGL2.
// Everything is a function of the numbers it gets, so any frame can be drawn alone. Lengths are px of the 1280 x 800 frame. Loaded before voice-glass.js.
const GL_D = 1500, GL_N = 28;                          // Viewing distance and the rows of a pane's mesh.
const GL_LIN = 'vec3 lin(vec3 c){ return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); } vec3 enc(vec3 c){ c=clamp(c,0.,1.); return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); } float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }';
// The room. View: q = (p - centre) / zoom + c, in px of the picture; uFa/uFb: scale and shift of the two clip frames beside the moment.
const GL_ROOM = `#version 300 es
precision highp float; uniform sampler2D uA,uB; uniform float uK,uMix,uBlur,uClip; uniform vec2 uSize; uniform vec4 uCam; uniform vec3 uFa,uFb,uFt,uAmb,uSun,uSky; uniform vec4 uPatch; uniform vec4 uLamp; out vec4 o;
${GL_LIN}
vec3 pic(sampler2D s,vec2 q,float l){ return textureLod(s,q/uSize,l).rgb; }
vec3 both(vec2 w,float l){ vec3 a=pic(uA,w*uFa.x+uFa.yz,l); return uMix<.004?a:mix(a,pic(uB,w*uFb.x+uFb.yz,l),uMix); }
float bar(float x,float c,float w,float s){ return smoothstep(w+s,w-s,abs(x-c)); }
void main(){
  vec2 p=gl_FragCoord.xy/uK; p.y=800.-p.y; vec2 q=(p-vec2(640,400))/uCam.z+uCam.xy, w=(q-uFt.yz)/uFt.x; vec3 c;   // w: px of the first frame
  if(uBlur<.05) c=both(w,0.); else { c=vec3(0); float n=0.; for(int i=0;i<20;i++){ float f=float(i)+.5,r=sqrt(f/20.)*uBlur,a=f*2.39996; c+=both(w+vec2(cos(a),sin(a))*r,log2(max(1.,uBlur*.34))); n+=1.; } c/=n; }
  float lum=dot(c,vec3(.25,.6,.15)), sky=uClip*smoothstep(150.,128.,w.x)*smoothstep(575.,545.,w.y)*smoothstep(.30,.72,lum);
  // The window throws a slanted, crossed patch of light on whatever stands there. patch: x, y, slant, softness.
  float sl=uPatch.z, u=(w.x-uPatch.x-sl*(w.y-uPatch.y))/330., v=(w.y-uPatch.y)/500., s=uPatch.w, wall=mix(1.,smoothstep(330.,470.,w.x),uClip);
  float m=smoothstep(-s,s,u)*smoothstep(1.+s,1.-s,u)*smoothstep(-s,s,v)*smoothstep(1.+s,1.-s,v); m*=1.-.92*bar(u,.5,.035,s*.6); m*=1.-.92*bar(v,.36,.022,s*.45); m*=1.-.92*bar(v,.70,.022,s*.45);
  vec2 lp=(p-uLamp.xy)/uLamp.z; c*=(uAmb+uSun*m*wall)*(1.+uLamp.w*exp(-dot(lp,lp)));
  c=mix(c,uSky*(.55+.6*lum),sky);
  float vg=length((p-vec2(640,380))/vec2(980,700)); c*=1.-.20*smoothstep(.55,1.15,vg); c=c*(1.+c*.30)/(1.+c*.52);
  o=vec4(c,1); }`;
// A piece of glass. l: units of the pane from the middle of its lower edge, y up. Angles in radians. It curls (bend) and the upper part can turn more (head).
const GL_PANE_V = `#version 300 es
precision highp float; layout(location=0) in vec2 aG; uniform vec4 uAt,uTurn,uRect; uniform vec3 uMore; uniform float uPad; out vec2 vP; out vec3 vN; out vec2 vL;   // at: x, y, scale, lift. turn: yaw, pitch, roll, bend. rect: x, y, half w, half h. more: head, height, out
void main(){ vP=(aG*2.-1.)*(uRect.zw+uPad); vec2 l=uRect.xy+vP; vL=l; float H=uMore.y,t=l.y/H,p=uTurn.y,k=uTurn.w,a=p+k*t; vec2 yz;
  if(abs(k)<.002) yz=vec2(l.y*cos(p),l.y*sin(p)); else yz=H/k*vec2(sin(a)-sin(p),cos(p)-cos(a));
  vec3 q=vec3(l.x,yz)+uMore.z*vec3(0,-sin(a),cos(a)), n=vec3(0,-sin(a),cos(a)); float y=uTurn.x+uMore.x*smoothstep(.15,1.,t),c=cos(y),s=sin(y);
  q=vec3(q.x*c+q.z*s,q.y,-q.x*s+q.z*c); n=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c); c=cos(uTurn.z); s=sin(uTurn.z); q.xy=vec2(q.x*c+q.y*s,-q.x*s+q.y*c); n.xy=vec2(n.x*c+n.y*s,-n.x*s+n.y*c);
  vN=n; q*=uAt.z; float W=(${GL_D}.-q.z-uAt.w)/${GL_D}.; gl_Position=vec4(((uAt.x-640.)*W+q.x)/640.,-((uAt.y-400.)*W-q.y)/400.,0,W); }`;
const GL_PANE = `#version 300 es
precision highp float; in vec2 vP,vL; in vec3 vN; out vec4 o; uniform sampler2D uS,uA,uB; uniform vec4 uRect,uTap,uGlint; uniform vec3 uCropA,uCropB,uGlass,uRim,uSun; uniform float uK,uR,uKind,uOp,uMix,uFrost,uTint,uSoft,uDark,uFade,uUnit;
${GL_LIN}
float rr(vec2 p,vec2 h,float r){ vec2 q=abs(p)-h+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
void main(){
  vec2 h=uRect.zw; float r=min(uR,min(h.x,h.y)),d=rr(vP,h,r);
  if(uKind>1.5){ float a=1.-smoothstep(-uSoft,uSoft*1.4,d); o=vec4(uGlass,a*a*uOp); return; }
  float aa=fwidth(d)*.75, al=1.-smoothstep(-aa,aa,d); if(al<.003) discard; vec3 n=normalize(vN);
  if(uKind>.5){ float e=smoothstep(-3.4,-.4,d); o=vec4(uRim*(.45+.55*e),al*uOp*(.25+.6*e)); return; }
  // What stands behind, seen through a rough surface; at the rim the glass bends it.
  vec2 uv=gl_FragCoord.xy/vec2(1280.,800.)/uK, g=vec2(dFdx(d),-dFdy(d)); g=length(g)>0.?normalize(g):vec2(0); float rim=exp(d/7.);
  vec2 off=vec2(-g.x,g.y)*rim*26.+n.xy*vec2(-14.,14.); vec3 b=vec3(0); float f=uFrost,j=hash(gl_FragCoord.xy)*1.2; for(int i=0;i<14;i++){ float k=float(i)+.5,q=sqrt(k/14.)*f,a=k*2.39996+j; b+=textureLod(uS,uv+(off+vec2(cos(a),sin(a))*q)/vec2(1280.,800.),max(0.,log2(f*uK*.42))).rgb; } b/=14.;
  float grain=hash(floor(vP*uUnit*1.5))-.5; vec3 c=mix(b,uGlass,uTint)*(1.+grain*.035);
  // The print. crop: top, height, on.
  vec2 u=vP/h*.5+.5; u.y=1.-u.y; if(uCropA.z>.5){ vec4 a=texture(uA,vec2(u.x,uCropA.x+u.y*uCropA.y)); if(uMix>.003) a=mix(a,texture(uB,vec2(u.x,uCropB.x+u.y*uCropB.y)),uMix); if(uFade>0.) a*=smoothstep(0.,uFade,h.y-abs(vP.y)); c=c*(1.-a.a)+a.rgb; }
  if(uTap.w>.003){ float q=length(vP-uTap.xy); vec3 k=uDark>.5?vec3(.75,.85,1.):vec3(.02,.12,.55); c=mix(c,k,smoothstep(uTap.z+1.,uTap.z-1.,q)*.28*uTap.w); c=mix(c,k,smoothstep(3.,1.2,abs(q-uTap.z))*uTap.w); }
  // Light on the surface: a soft window reflection that travels when the pane turns, a glint, a bright rim.
  float z=vL.x*.62+vL.y*.38+n.x*900.-n.y*500.; float sh=smoothstep(70.,0.,abs(mod(z+140.,1500.)-140.))*.5+smoothstep(16.,0.,abs(mod(z+20.,1500.)-20.))*.35; c+=uSun*sh*(uDark>.5?.055:.10);
  if(uGlint.w>.003){ float q=vL.x*.55+vL.y-uGlint.x; c+=uGlint.w*(exp(-q*q/(uGlint.y*uGlint.y))*uSun*.55+exp(-q*q/90.)*uSun*.5); }
  float up=.5+.5*dot(normalize(vec2(-.55,.83)),vec2(g.x,g.y)*vec2(1.,1.)), e1=smoothstep(-2.6,-.5,d); c=mix(c,uRim*(.55+.9*up),e1*(.50+.45*up)); c+=uRim*rim*(.05+.13*up)*(uDark>.5?.8:.5);
  o=vec4(c,al*uOp); }`;
const GL_OUT = `#version 300 es
precision highp float; uniform sampler2D uS; uniform float uK,uT; uniform vec4 uMark; out vec4 o;
${GL_LIN}
void main(){ vec3 c=enc(texelFetch(uS,ivec2(gl_FragCoord.xy),0).rgb); vec2 p=gl_FragCoord.xy/uK; p.y=800.-p.y; if(uMark.w>.01){ vec2 q=abs(p-uMark.xy)/uMark.z; float d=pow(q.x,.62)+pow(q.y,.62)-1.; c=mix(c,mix(vec3(.72,.70,.68),vec3(.46,.44,.42),smoothstep(.52,.70,dot(c,vec3(.3,.6,.1)))),uMark.w*.66*(1.-smoothstep(-.035,.035,d))); }
  o=vec4(c+(hash(gl_FragCoord.xy+fract(uT*7.)*61.)+hash(gl_FragCoord.yx+fract(uT*7.)*83.)-1.)*(1.2/255.),1); }`;

function glassGL(cv, pics) {
  const g = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!g || !g.getExtension('EXT_color_buffer_float') || !g.getExtension('EXT_float_blend')) throw Error('look "glass" needs WebGL2 with float textures');
  cv.addEventListener('webglcontextlost', () => { throw Error('glass: the graphics context was lost'); });
  const FULL = '#version 300 es\nvoid main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0,1); }';
  const prog = (vs, fs) => { const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw Error('glass shader: ' + g.getShaderInfoLog(h)); g.attachShader(p, h); }
    g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error('glass: ' + g.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); } return { p, u }; };
  const P = { room: prog(FULL, GL_ROOM), pane: prog(GL_PANE_V, GL_PANE), out: prog(FULL, GL_OUT) }, W = cv.width, H = cv.height, K = W / 1280, an = g.getExtension('EXT_texture_filter_anisotropic');
  const par = (min, mag = g.LINEAR) => { g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, min); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, mag); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE); };
  const bind = (i, t) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); }, tex = (levels) => { const t = g.createTexture(); bind(0, t); g.texStorage2D(g.TEXTURE_2D, levels, g.RGBA16F, W, H); par(levels > 1 ? g.LINEAR_MIPMAP_LINEAR : g.NEAREST, levels > 1 ? g.LINEAR : g.NEAREST); return t; };
  const scene = tex(1), back = tex(9), fb = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, scene, 0);
  const T = {}; for (const [n, im] of Object.entries(pics)) { T[n] = g.createTexture(); bind(1, T[n]); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !/\.jpg$/.test(n)); g.texImage2D(g.TEXTURE_2D, 0, g.SRGB8_ALPHA8, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); par(g.LINEAR_MIPMAP_LINEAR); if (an) g.texParameterf(g.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
  g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  // Clip frames: only the few last used ones stay on the card.
  const F = new Map(), frame = (im) => { let t = F.get(im); if (!t) { if (F.size > 3) { const [k, v] = F.entries().next().value; F.delete(k); t = v; } else t = g.createTexture(); bind(1, t); g.texImage2D(g.TEXTURE_2D, 0, g.SRGB8_ALPHA8, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); par(g.LINEAR_MIPMAP_LINEAR); } else F.delete(im); F.set(im, t); return t; };
  const none = g.createVertexArray(), mesh = g.createVertexArray(), v = [], ix = []; for (let j = 0; j <= GL_N; j++) for (let i = 0; i <= 8; i++) v.push(i / 8, j / GL_N); for (let j = 0; j < GL_N; j++) for (let i = 0; i < 8; i++) { const a = j * 9 + i; ix.push(a, a + 1, a + 9, a + 1, a + 10, a + 9); }
  g.bindVertexArray(mesh); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(v), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), g.STATIC_DRAW);
  const set = (q, o) => { for (const [n, x] of Object.entries(o)) { const l = q.u[n]; if (!l) continue; if (typeof x === 'number') g.uniform1f(l, x); else g['uniform' + x.length + 'fv'](l, x); } };
  const copy = () => { bind(0, back); g.copyTexSubImage2D(g.TEXTURE_2D, 0, 0, 0, 0, 0, W, H); g.generateMipmap(g.TEXTURE_2D); };
  return {
    // f: { t, room: { a, b (images or names), ...uniforms }, list: [{ copy, a, b, u: uniforms }], mark }
    render(f) {
      g.viewport(0, 0, W, H); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.disable(g.BLEND); g.bindVertexArray(none); let q = P.room; g.useProgram(q.p); const of = (x) => (typeof x === 'string' ? T[x] : frame(x)), a = of(f.room.a), b = of(f.room.b); bind(1, a); bind(2, b); g.uniform1i(q.u.uA, 1); g.uniform1i(q.u.uB, 2); set(q, { ...f.room.u, uK: K }); g.drawArrays(g.TRIANGLES, 0, 3); copy();
      q = P.pane; g.useProgram(q.p); g.enable(g.BLEND); g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ZERO, g.ONE); g.bindVertexArray(mesh); g.uniform1i(q.u.uS, 0); g.uniform1i(q.u.uA, 1); g.uniform1i(q.u.uB, 2);
      for (const x of f.list) { if (x.copy) copy(); bind(1, T[x.a] ?? a); bind(2, T[x.b ?? x.a] ?? a); set(q, { ...x.u, uK: K }); for (const y of x.runs) { set(q, y); g.drawElements(g.TRIANGLES, ix.length, g.UNSIGNED_SHORT, 0); } }
      g.bindFramebuffer(g.FRAMEBUFFER, null); g.disable(g.BLEND); g.bindVertexArray(none); q = P.out; g.useProgram(q.p); bind(0, scene); g.uniform1i(q.u.uS, 0); set(q, { uK: K, uT: f.t, uMark: f.mark }); g.drawArrays(g.TRIANGLES, 0, 3); g.finish();
    },
  };
}
