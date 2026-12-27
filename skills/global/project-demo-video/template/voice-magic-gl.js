// The renderer of the "magic" look: a stage with a follow spot, gloves, silk, cards and phones, and a polished floor that mirrors them. WebGL2, loaded before voice-magic.js.
// Things with a fixed form lie in one buffer, gloves, silk and curtains in a second one that is filled anew for every step of time. Where a piece is and what it is made of
// is one small texture (MAGIC_TX texels a piece). A picture is the mean of P passes; each has its own point of the lamp, sky direction, lens point, pixel offset and tilt of
// the floor, and every few passes the scene moves on a little: soft shadows, depth of field, a soft mirror and motion blur come from one loop. All samples are fixed series.
const MAGIC_TX = 10;
const MAGIC_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform sampler2D uParts; vec4 px(int i, int k){ return texelFetch(uParts,ivec2(k,i),0); }`;
const MAGIC_VS = `${MAGIC_HEAD}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT;
uniform mat4 uVP; uniform vec2 uJit; out vec3 vP, vN, vO, vM; out float vTone; flat out int vI; invariant gl_Position;
void main(){ int i=int(aT.y+.5); vec4 a=px(i,0),b=px(i,1),c=px(i,2); mat3 R=mat3(a.xyz,vec3(a.w,b.xy),vec3(b.zw,c.x)); vec3 T=c.yzw;
  vP=R*aP+T; vN=mat3(cross(R[1],R[2]),cross(R[2],R[0]),cross(R[0],R[1]))*aN; vO=aP; vM=aN; vTone=aT.x; vI=i; gl_Position=uVP*vec4(vP,1); gl_Position.xy+=uJit*gl_Position.w; }`;
// Round corners of flat plates, and nothing below the floor in the mirror.
const MAGIC_CUT = `uniform float uCut; bool gone(int i, vec3 o, float y){ if(y<uCut) return true; float k=px(i,4).y; if(k<.5||k>1.5) return false; float W=px(i,6).w; vec4 D=px(i,7); vec2 e=abs(o.xy)-(vec2(W,D.w)*.5-D.x*W); return length(max(e,0.))+min(max(e.x,e.y),0.)>D.x*W; }`;
const MAGIC_SHADOW = `${MAGIC_HEAD}
in vec3 vO, vP; flat in int vI; ${MAGIC_CUT} void main(){ if(gone(vI,vO,vP.y)) discard; }`;
const MAGIC_FS = `${MAGIC_HEAD}
in vec3 vP, vN, vO, vM; in float vTone; flat in int vI; out vec4 o; ${MAGIC_CUT}
uniform vec3 uEye; uniform float uWeight, uSeed; uniform sampler2DShadow uSh0, uSh1; uniform mat4 uL0, uL1; uniform vec3 uD0, uC0, uD1, uC1, uRimD, uRimC, uAxis, uSpotT; uniform vec4 uSpot; uniform vec3 uSoft;
uniform vec4 uPt[6], uPc[6]; uniform int uPn; uniform sampler2DArray uPics; uniform vec4 uMir; uniform vec2 uRes;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float shade(sampler2DShadow s, mat4 L, vec3 P, vec3 n, vec3 d, float rad, float a){ float k=1.-max(0.,dot(n,d)); vec3 q=(L*vec4(P+n*(.05+uSoft.z*k)+d*.05,1)).xyz*.5+.5; if(any(lessThan(q,vec3(0)))||any(greaterThan(q,vec3(1)))) return 1.; float v=0.;
  for(int i=0;i<6;i++){ float t=a+float(i)*2.39996, r=rad*sqrt((float(i)+.5)/6.); v+=texture(s,vec3(q.xy+vec2(cos(t),sin(t))*r,q.z)); } return v/6.; }
void main(){
  if(gone(vI,vO,vP.y)) discard;
  vec4 A=px(vI,3), B=px(vI,4); float kind=B.y, power=B.w, lum=0.; vec3 V=normalize(uEye-vP), N=normalize(vN), base=A.rgb*(1.+vTone); bool plate=kind>.5&&kind<1.5; if(plate&&dot(N,V)<0.) discard; if(dot(N,V)<0.) N=-N;
  vec3 Ng=N, X=px(vI,8).rgb; float x8=px(vI,8).w, tap=0.;
  if(plate){                                                                             // 1: a picture; "lum" is how much of it is a lit screen and not paper.
    vec4 U=px(vI,5), C=px(vI,6), D=px(vI,7), K=px(vI,9); vec2 uv=vec2(vO.x/C.w+.5,.5-vO.y/D.w), t=U.xy+uv*U.zw, gx=dFdx(t), gy=dFdy(t);
    base=textureGrad(uPics,vec3(t,C.x),gx,gy).rgb; if(C.y>=0.&&C.z>0.){ float l=length((uv-D.yz)*vec2(1.,D.w/C.w)); base=mix(base,textureGrad(uPics,vec3(t,C.y),gx,gy).rgb,smoothstep(.006,-.006,l-C.z)); }
    base*=K.w; float l=length((uv-K.xy)*vec2(C.w,D.w)); base=mix(base,X,.55*K.z*smoothstep(.62,.5,l)); lum=B.x; }
  else if(kind>2.5&&kind<3.5){ o=vec4(A.rgb*B.x*uWeight*uMir.x,uWeight); return; }        // 3: light itself.
  if(kind>7.5&&kind<8.5){                                                                // 8: cotton of a glove, with three rows of stitches on the back of the hand.
    float e=.05; vec3 p=vO*5.; vec3 g=vec3(vn(p+vec3(.2,0,0)),vn(p+vec3(0,.2,0)),vn(p+vec3(0,0,.2)))-vn(p); N=normalize(N+B.z*(g-dot(g,N)*N));
    if(vM.z<-.35&&x8>.5) for(int i=-1;i<2;i++){ float c=float(i)*1.72+.1, d=abs(vO.x-c-(vO.y-5.)*float(i)*.085); if(vO.y>2.9&&vO.y<7.6) base=mix(base,X,.85*smoothstep(.16,.09,d)*smoothstep(2.9,3.2,vO.y)*smoothstep(7.6,7.3,vO.y)); } }
  if(kind>6.5&&kind<7.5){ float w=vn(vec3(vP.x*.05,3.,vP.z*1.1))+.4*vn(vec3(vP.x*.3,1.,vP.z*6.)); base*=.88+.17*w; }   // 7: the floor.
  float a=6.2832*fract(hash(gl_FragCoord.xy)+uSeed), s0=shade(uSh0,uL0,vP,Ng,uD0,uSoft.x,a), s1=shade(uSh1,uL1,vP,Ng,uD1,uSoft.y,a+2.);
  vec3 q=vP-uSpotT; float r=length(q-uAxis*dot(q,uAxis))/uSpot.x, spot=mix(uSpot.z,1.,smoothstep(1.+uSpot.y,1.-uSpot.y,r)); s0*=spot;
  float nl=dot(N,uD0), nv=max(0.,dot(N,V)), wrap=kind>7.5?.24:.04, d0=max(0.,(nl+wrap)/(1.+wrap)), fr=pow(1.-nv,4.); vec3 hv=normalize(uD0+V); float nh=max(0.,dot(N,hv));
  vec3 dif=uC0*d0*s0+uC1*max(0.,dot(N,uD1)*.8+.2)*s1*(kind>6.5&&kind<7.5?.4:1.), sc=vec3(0); float rim=max(0.,dot(N,uRimD));
  if(kind>3.5&&kind<4.5){                                                                // 4: silk. Bright where it bends to the lamp, paler at the edge, and screens shine through.
    sc=uC0*s0*step(0.,nl)*(pow(nh,9.)*.34*X+pow(nh,46.)*.5*mix(X,vec3(1),.5))+uC1*s1*fr*X*.9+uRimC*pow(rim,2.)*X*.8; }
  else if(kind>4.5&&kind<5.5){ dif*=.42; sc=(uC0*s0*.75+uC1*s1*1.2)*pow(1.-nv,2.2)*X; }  // 5: velvet.
  else sc=uC0*s0*step(0.,nl)*(pow(nh,power)*A.w)+uC1*s1*fr*A.w*.35+uRimC*(pow(rim,1.5)*(kind>7.5?.55*base:vec3(.10+.5*A.w)*fr*2.+.25*base));
  for(int i=0;i<uPn;i++){ vec3 l=uPt[i].xyz-vP; float R=length(l); l/=R; float k=1./(1.+pow(R/uPt[i].w,2.)), n1=dot(N,l); if(kind>3.5&&kind<4.5) n1=abs(n1)*.7+.3; dif+=uPc[i].rgb*max(0.,n1*.85+.15)*k; sc+=uPc[i].rgb*pow(max(0.,dot(N,normalize(l+V))),24.)*.3*A.w*k; }
  vec3 col=plate?base*(lum+(1.-lum)*dif*.95)+sc*mix(1.,.4,lum):base*dif+sc+base*B.x;
  if(kind>6.5&&kind<7.5) col*=mix(1.,uMir.w,smoothstep(uMir.y,uMir.z,1.-gl_FragCoord.y/uRes.y)*.5);
  float m=1.; if(uMir.x<.999){ m=uMir.x*exp(-max(0.,vP.y)*.055)*mix(1.,uMir.w,smoothstep(uMir.y,uMir.z,1.-gl_FragCoord.y/uRes.y)); }
  o=vec4(col*uWeight*m,uWeight); }`;
const MAGIC_OUT = `#version 300 es
precision highp float; uniform sampler2D uSum; uniform vec4 uPost, uSpot, uLens, uDust[24]; uniform vec3 uCx,uCy,uCz,uEye,uAxis,uSpotT,uBeam,uDustC,uLidC; uniform vec2 uRes; uniform float uLid; uniform int uDn; out vec4 o;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 soft(vec2 u, float l){ vec2 s=vec2(1)/vec2(textureSize(uSum,int(l))); vec3 c=vec3(0); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) c+=textureLod(uSum,u+vec2(i,j)*s*.9,l).rgb*(i==0?2.:1.)*(j==0?2.:1.); return c/16.; }
void main(){ vec2 u=gl_FragCoord.xy/uRes, p=(gl_FragCoord.xy-uRes*.5)/uRes.y*2.; vec3 c=texelFetch(uSum,ivec2(gl_FragCoord.xy),0).rgb, b=max(vec3(0),soft(u,4.)-.85)*.5+max(vec3(0),soft(u,6.)-.75)*.5; c+=b*uPost.y;
  vec3 d=normalize(p.x*uLens.x*uCx+p.y*uLens.x*uCy-uCz), n=cross(d,uAxis), w=uEye-uSpotT; float l=length(n), q=abs(dot(w,n))/l, e=dot(d,uAxis), s=(dot(uAxis,w)-e*dot(d,w))/(1.-e*e), r=uSpot.x*clamp(1.-s/uLens.y,.05,1.); c+=uBeam*exp(-pow(q/r,2.)*1.6)*smoothstep(-2.,14.,s)*(uSpot.x/(r+uSpot.x))*1.5;
  for(int i=0;i<uDn;i++){ vec4 k=uDust[i]; float m=length(gl_FragCoord.xy/uRes.y-k.xy); c+=uDustC*k.w*(exp(-m*m/(k.z*k.z))+.25*exp(-m*m/(k.z*k.z*14.))); }
  c*=uPost.x; vec2 v=(u-.5)*vec2(1.1,1.); c*=1.-uPost.z*smoothstep(.12,.55,dot(v,v)); float m=max(c.r,max(c.g,c.b)); if(m>.74){ float t=.74+.26*(1.-exp(-(m-.74)/.26)); c=mix(c*t/m,vec3(t),.25*smoothstep(.74,1.6,m)); }
  if(uLid>0.){ float y=abs(u.y-.5)*2., k=1.-uLid, z=k*1.12*(1.-.22*pow(abs(u.x-.5)*2.,2.))-y+.02; c=mix(uLidC,c,smoothstep(0.,.10,z)); c*=1.-.85*step(.01,uLidC.r)*exp(-pow((z-.02)/.022,2.)); }
  c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); o=vec4(c+(hash(gl_FragCoord.xy+.5)-.5)/255.,1); }`;

// mesh: { v (8 numbers a point), i, nf }: the first nf indices are the floor. n: number of pieces. pics: canvases or images, all drawn to pw x ph. cap: points and indices the moving buffer may hold.
function magicGL(cv, mesh, n, pics, [pw, ph], cap, SH = 2048) {
  const g = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!g || !g.getExtension('EXT_color_buffer_float')) throw Error('look "magic" needs WebGL2 with float targets'); g.getExtension('EXT_float_blend'); g.getExtension('OES_texture_float_linear');
  const prog = (vs, fs) => { const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(h)); g.attachShader(p, h); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const m = g.getActiveUniform(p, i).name.replace('[0]', ''); u[m] = g.getUniformLocation(p, m); } return { p, u }; };
  const FULL = '#version 300 es\nvoid main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,1,1); }', W = cv.width, H = cv.height, main = prog(MAGIC_VS, MAGIC_FS), cast = prog(MAGIC_VS, MAGIC_SHADOW), out = prog(FULL, MAGIC_OUT), aniso = g.getExtension('EXT_texture_filter_anisotropic');
  const empty = g.createVertexArray(), vao = (v, i, use) => { const a = g.createVertexArray(); g.bindVertexArray(a); const vb = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, v, use); const ib = g.createBuffer(); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, i, use); [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([k, s, o]) => { g.enableVertexAttribArray(k); g.vertexAttribPointer(k, s, g.FLOAT, false, 32, o); }); return { a, vb, ib }; };
  const still = vao(mesh.v, mesh.i, g.STATIC_DRAW), moving = vao(cap[0] * 32, cap[1] * 4, g.DYNAMIC_DRAW), ns = mesh.i.length; let nd = 0;
  const tex = (unit, kind, set) => { const t = g.createTexture(); g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(kind, t); set(kind); return t; }, par = (k, o) => { for (const [a, b] of Object.entries(o)) g.texParameteri(k, g['TEXTURE_' + a], g[b]); }, edge = { WRAP_S: 'CLAMP_TO_EDGE', WRAP_T: 'CLAMP_TO_EDGE' }, lin = { MIN_FILTER: 'LINEAR_MIPMAP_LINEAR', MAG_FILTER: 'LINEAR', ...edge };
  const parts = tex(0, g.TEXTURE_2D, (k) => { g.texStorage2D(k, 1, g.RGBA32F, MAGIC_TX, n); par(k, { MIN_FILTER: 'NEAREST', MAG_FILTER: 'NEAREST', ...edge }); });
  const maps = [1, 2].map((u) => { const t = tex(u, g.TEXTURE_2D, (k) => { g.texStorage2D(k, 1, g.DEPTH_COMPONENT24, SH, SH); par(k, { MIN_FILTER: 'LINEAR', MAG_FILTER: 'LINEAR', ...edge, COMPARE_MODE: 'COMPARE_REF_TO_TEXTURE', COMPARE_FUNC: 'LEQUAL' }); }), f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, t, 0); g.drawBuffers([g.NONE]); return f; });
  tex(3, g.TEXTURE_2D_ARRAY, (k) => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = pw; c.height = ph; g.texStorage3D(k, 1 + Math.floor(Math.log2(Math.max(pw, ph))), g.SRGB8_ALPHA8, pw, ph, Math.max(1, pics.length)); x.imageSmoothingQuality = 'high'; pics.forEach((im, i) => { x.drawImage(im, 0, 0, pw, ph); g.texSubImage3D(k, 0, 0, 0, i, pw, ph, 1, g.RGBA, g.UNSIGNED_BYTE, c); }); g.generateMipmap(k); par(k, lin); if (aniso) g.texParameteri(k, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 16); });
  const sum = tex(5, g.TEXTURE_2D, (k) => { g.texStorage2D(k, 8, g.RGBA16F, W, H); par(k, lin); }), depth = g.createRenderbuffer(), fb = g.createFramebuffer(); g.bindRenderbuffer(g.RENDERBUFFER, depth); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH24_STENCIL8, W, H); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, sum, 0); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_STENCIL_ATTACHMENT, g.RENDERBUFFER, depth);
  const R1 = (i, a, s) => (s + i * a) % 1, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nz = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const light = (d, c, r) => { const x = nz(X(Math.abs(d[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0], d)), y = X(d, x), q = (2 * r) / SH, cx = Math.round(dot(c, x) / q) * q, cy = Math.round(dot(c, y) / q) * q, D = 160, k = 1 / r; return [x[0] * k, y[0] * k, -d[0] / D, 0, x[1] * k, y[1] * k, -d[1] / D, 0, x[2] * k, y[2] * k, -d[2] / D, 0, -cx * k, -cy * k, dot(c, d) / D, 1]; };
  const mul = (A, B) => { const R = []; for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) R.push(A[r] * B[c * 4] + A[r + 4] * B[c * 4 + 1] + A[r + 8] * B[c * 4 + 2] + A[r + 12] * B[c * 4 + 3]); return R; };
  const draw = (floor) => { if (floor) { g.bindVertexArray(still.a); g.drawElements(g.TRIANGLES, mesh.nf, g.UNSIGNED_INT, 0); return; } g.bindVertexArray(still.a); g.drawElements(g.TRIANGLES, ns - mesh.nf, g.UNSIGNED_INT, mesh.nf * 4); if (nd) { g.bindVertexArray(moving.a); g.drawElements(g.TRIANGLES, nd, g.UNSIGNED_INT, 0); } };
  const off = () => g.colorMask(false, false, false, false), on = () => g.colorMask(true, true, true, true);
  return {
    // s: { P, S (steps of time), step(k) -> { data, v, nv, i, ni }: the scene at step k, cam(k): camera for -0.5 to 0.5 of the shutter, env }.
    render(s) {
      const { P } = s, S = Math.min(s.S || 4, P); let e; g.bindFramebuffer(g.FRAMEBUFFER, fb); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.depthFunc(g.LEQUAL);
      for (let k = 0; k < P; k++) {
        const st = Math.floor((k * S) / P); if (k === 0 || st !== Math.floor(((k - 1) * S) / P)) { const f = s.step((st + 0.5) / S - 0.5); e = s.env(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, parts); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, MAGIC_TX, n, g.RGBA, g.FLOAT, f.data); g.bindVertexArray(moving.a); g.bindBuffer(g.ARRAY_BUFFER, moving.vb); g.bufferSubData(g.ARRAY_BUFFER, 0, f.v, 0, f.nv * 8); g.bufferSubData(g.ELEMENT_ARRAY_BUFFER, 0, f.i, 0, f.ni); nd = f.ni; }
        const c = s.cam((k + 0.5) / P - 0.5), kd = nz(e.key.dir), kx = nz(X([0, 1, 0], kd)), ky = X(kd, kx), a = 6.2832 * R1(k, 0.6180339887, 0.2), r = Math.sqrt((((k * 7) % P) + 0.5) / P) * Math.tan(rad(e.key.size)), D0 = nz(kd.map((v, i) => v + (kx[i] * Math.cos(a) + ky[i] * Math.sin(a)) * r));
        const u1 = R1(k, 0.7548776662, 0.5), u2 = (((k * 5) % P) + 0.5) / P, y1 = 0.06 + 0.94 * u2, r1 = Math.sqrt(1 - y1 * y1), D1 = [Math.cos(6.2832 * u1) * r1, y1, Math.sin(6.2832 * u1) * r1], C1 = e.dome.lo.map((v, i) => 2 * mix(v, e.dome.hi[i], Math.pow(y1, 0.7))), L0 = light(D0, c.at, c.reach), L1 = light(D1, c.at, c.reach);
        g.disable(g.BLEND); g.disable(g.STENCIL_TEST); g.enable(g.DEPTH_TEST); g.depthMask(true); g.viewport(0, 0, SH, SH); g.useProgram(cast.p); g.uniform1i(cast.u.uParts, 0); g.uniform2f(cast.u.uJit, 0, 0); g.uniform1f(cast.u.uCut, -1e3); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1.5, 2); off();
        for (let j = 0; j < 2; j++) { g.bindFramebuffer(g.FRAMEBUFFER, maps[j]); g.clear(g.DEPTH_BUFFER_BIT); g.uniformMatrix4fv(cast.u.uVP, false, j ? L1 : L0); draw(true); draw(); }
        g.disable(g.POLYGON_OFFSET_FILL); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.viewport(0, 0, W, H); g.clearStencil(0); g.stencilMask(255); g.clear(g.DEPTH_BUFFER_BIT | g.STENCIL_BUFFER_BIT);
        const la = 6.2832 * R1(k, 0.8191725134, 0.13), lr = Math.sqrt((((k * 11) % P) + 0.5) / P) * c.ap, ox = Math.cos(la) * lr, oy = Math.sin(la) * lr, eye = c.eye.map((v, i) => v + c.x[i] * ox + c.y[i] * oy), T = c.tan, as = W / H, zn = 4, zf = 420, F = c.focus, jx = (2 * (R1(k, 0.7548776662, 0.5) - 0.5)) / W, jy = (2 * (R1(k, 0.569840291, 0.5) - 0.5)) / H;
        const row = (v, w) => [v[0] * w, v[1] * w, v[2] * w, -dot(v, eye) * w], rx = row(c.x, 1 / (T * as)), ry = row(c.y, 1 / T), rz = row(c.z, 1), px = ox / (F * T * as), py = oy / (F * T), z1 = -(zf + zn) / (zf - zn), z2 = (-2 * zf * zn) / (zf - zn), VP = []; for (let j = 0; j < 4; j++) VP.push(rx[j] - rz[j] * px, ry[j] - rz[j] * py, rz[j] * z1 + (j === 3 ? z2 : 0), -rz[j]);
        g.useProgram(main.p); const u = main.u, N3 = (q, v) => g.uniform3fv(q, v); g.uniform1i(u.uParts, 0); g.uniform1i(u.uSh0, 1); g.uniform1i(u.uSh1, 2); g.uniform1i(u.uPics, 3); g.uniform2f(u.uJit, jx, jy); g.uniform1f(u.uWeight, 1 / P); g.uniform1f(u.uSeed, R1(k, 0.6180339887, 0.4)); g.uniform2f(u.uRes, W, H);
        g.uniformMatrix4fv(u.uL0, false, L0); g.uniformMatrix4fv(u.uL1, false, L1); N3(u.uD0, D0); N3(u.uD1, D1); N3(u.uC0, e.key.color); N3(u.uC1, C1); N3(u.uRimD, nz(e.rim.dir)); N3(u.uRimC, e.rim.color); N3(u.uAxis, kd); N3(u.uSpotT, e.spot.at); g.uniform4f(u.uSpot, e.spot.r, e.spot.soft, e.spot.rest, 0); g.uniform3f(u.uSoft, 0.12 / (2 * c.reach), 1.3 / (2 * c.reach), (4 * c.reach) / SH + 0.06);
        const pt = e.lamps.slice(0, 6), mir = e.mirror; g.uniform1i(u.uPn, pt.length); if (pt.length) { g.uniform4fv(u.uPt, pt.flatMap((l) => [...l.pos, l.r])); g.uniform4fv(u.uPc, pt.flatMap((l) => [...l.color, 0])); }
        // Depth first, so that only the nearest piece adds its light. Twice: the stage, then what its floor mirrors.
        for (let j = 0; j < 2; j++) {
          let M = VP, E = eye; if (j) { const q = nz([mir.rough * (R1(k, 0.7548776662, 0.1) - 0.5), 1, mir.rough * (R1(k, 0.569840291, 0.3) - 0.5)]), m = []; for (let c1 = 0; c1 < 3; c1++) { for (let r2 = 0; r2 < 3; r2++) m.push((c1 === r2 ? 1 : 0) - 2 * q[c1] * q[r2]); m.push(0); } m.push(0, 0, 0, 1); M = mul(VP, m); const h = dot(eye, q); E = eye.map((v, i) => v - 2 * h * q[i]); g.clear(g.DEPTH_BUFFER_BIT); g.enable(g.STENCIL_TEST); g.stencilFunc(g.EQUAL, 1, 255); g.stencilOp(g.KEEP, g.KEEP, g.KEEP); }
          g.useProgram(cast.p); g.uniformMatrix4fv(cast.u.uVP, false, M); g.uniform2f(cast.u.uJit, jx, jy); g.uniform1f(cast.u.uCut, j ? 0.02 : -1e3); g.disable(g.BLEND); g.depthMask(true); g.depthFunc(g.LEQUAL); off(); if (!j) draw(true); draw(); on();
          g.useProgram(main.p); g.uniformMatrix4fv(u.uVP, false, M); N3(u.uEye, E); g.uniform1f(u.uCut, j ? 0.02 : -1e3); g.uniform4f(u.uMir, j ? mir.k : 1, mir.from / 800, mir.to / 800, mir.foot); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.depthMask(false); g.depthFunc(g.EQUAL);
          if (!j) { g.enable(g.STENCIL_TEST); g.stencilFunc(g.ALWAYS, 1, 255); g.stencilOp(g.KEEP, g.KEEP, g.REPLACE); draw(true); g.disable(g.STENCIL_TEST); } draw(); g.depthFunc(g.LEQUAL); g.depthMask(true); g.disable(g.STENCIL_TEST);
        }
      }
      const c = s.cam(0), D = (e.dust || []).slice(0, 24); g.disable(g.BLEND); g.disable(g.DEPTH_TEST); g.bindFramebuffer(g.FRAMEBUFFER, null); g.activeTexture(g.TEXTURE5); g.generateMipmap(g.TEXTURE_2D); g.bindVertexArray(empty); g.useProgram(out.p); const u = out.u, N3 = (q, v) => g.uniform3fv(q, v); g.uniform1i(u.uSum, 5); g.uniform4f(u.uPost, e.exposure ?? 1, e.bloom ?? 0.3, e.vignette ?? 0.2, 0); g.uniform2f(u.uRes, W, H);
      N3(u.uCx, c.x); N3(u.uCy, c.y); N3(u.uCz, c.z); N3(u.uEye, c.eye); N3(u.uAxis, nz(e.key.dir)); N3(u.uSpotT, e.spot.at); N3(u.uBeam, e.beam); g.uniform4f(u.uSpot, e.spot.r, 0, 0, 0); g.uniform4f(u.uLens, c.tan, 95, 0, 0); g.uniform1f(u.uLid, e.lid || 0); N3(u.uLidC, e.lidColor || [0, 0, 0]); g.uniform1i(u.uDn, D.length); N3(u.uDustC, e.dustColor || [1, 1, 1]); if (D.length) g.uniform4fv(u.uDust, D.flat());
      g.drawArrays(g.TRIANGLES, 0, 3); g.finish();
    },
  };
}
