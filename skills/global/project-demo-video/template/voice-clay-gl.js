// The renderer of the "clay" look: a set of clay pieces on a table, drawn in WebGL2. Loaded before voice-clay.js.
// All pieces lie in one buffer; where they are and what they are made of is one small texture, so a pass is three draws: lamp shadows, sky shadows, picture.
// A picture is the mean of P passes. Every pass has its own point of the lamp, direction of the sky, lens point and pixel offset: soft shadows, shade in the
// corners, depth of field and smooth edges come from one loop. All samples are fixed series, so the same time gives the same picture.
const CLAY_TX = 11;                                      // Texels per piece, see fill() in voice-clay.js.
const CLAY_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform sampler2D uParts; vec4 px(int i, int k){ return texelFetch(uParts,ivec2(k,i),0); }`;
const CLAY_VS = `${CLAY_HEAD}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT;
uniform mat4 uVP; uniform vec2 uJit; out vec3 vP, vN, vO, vM; out float vTone; flat out int vI; invariant gl_Position;
void main(){ int i=int(aT.y+.5); vec4 a=px(i,0),b=px(i,1),c=px(i,2); mat3 R=mat3(a.xyz,vec3(a.w,b.xy),vec3(b.zw,c.x)); vec3 T=c.yzw;
  vP=R*aP+T; vN=mat3(cross(R[1],R[2]),cross(R[2],R[0]),cross(R[0],R[1]))*aN; vO=aP; vM=aN; vTone=aT.x; vI=i; gl_Position=uVP*vec4(vP,1); gl_Position.xy+=uJit*gl_Position.w; }`;
const CLAY_SHADOW = `${CLAY_HEAD}
in vec3 vO; flat in int vI; void main(){ float k=px(vI,4).y; if(k>.5&&k<2.5){ vec4 C=px(vI,6), D=px(vI,7); vec2 e=abs(vO.xy)/C.w-(vec2(.5,.5*D.w/C.w)-D.x); if(length(max(e,0.))+min(max(e.x,e.y),0.)>D.x) discard; } }`;
const CLAY_NOISE = `
float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }`;
const CLAY_FS = `${CLAY_HEAD}
in vec3 vP, vN, vO, vM; in float vTone; flat in int vI; out vec4 o;
uniform vec3 uEye; uniform float uWeight, uSeed, uPx, uGlow;                                // uPx: cm per pixel at 1 cm distance
uniform sampler2DShadow uSh0, uSh1; uniform mat4 uL0, uL1; uniform vec3 uD0, uC0, uD1, uC1, uBounce, uFog; uniform vec4 uFogK; uniform vec3 uSoft;
uniform vec4 uPt[10], uPc[10]; uniform int uPn; uniform sampler2DArray uPics; uniform sampler2D uType;
${CLAY_NOISE}
// Height of the clay at a point: dents of fingers, and prints of a thumb here and there. f: size of a pixel in cm.
float relief(vec3 p, float f){ float h=.9*vn(p*.9)+.42*vn(p*2.3)+.13*vn(p*6.1)*smoothstep(.12,.03,f);
  vec3 q=p*.36, c=floor(q); float r=h31(c+7.7); if(r<.42&&f<.05){ vec3 m=(c+.3+.4*vec3(h31(c+1.),h31(c+2.),h31(c+3.)))/.36, d=p-m; float l=length(d*vec3(1.,.72,1.)); h+=.05*sin(l*52.+3.*vn(p*1.7))*smoothstep(1.05,.5,l)*smoothstep(.05,.018,f)-.22*smoothstep(1.2,.2,l); }
  return h; }
float shade(sampler2DShadow s, mat4 L, vec3 P, vec3 n, vec3 d, float rad, float a){ float k=1.-max(0.,dot(n,d)); vec3 q=(L*vec4(P+n*(.08+uSoft.z*k)+d*.06,1)).xyz*.5+.5; if(any(lessThan(q,vec3(0)))||any(greaterThan(q,vec3(1)))) return 1.; float v=0.;
  for(int i=0;i<6;i++){ float t=a+float(i)*2.39996, r=rad*sqrt((float(i)+.5)/6.); v+=texture(s,vec3(q.xy+vec2(cos(t),sin(t))*r,q.z)); } return v/6.; }
void main(){
  vec4 A=px(vI,3), B=px(vI,4); vec3 V=normalize(uEye-vP); float dist=length(uEye-vP), f=dist*uPx; vec3 n0=normalize(vM), N=normalize(vN); if(dot(N,V)<0.&&B.y>.5) N=-N;
  float kind=B.y, lum=0., spec=A.w, wrap=.22; vec3 base=A.rgb*(1.+.55*vTone), glow=vec3(0);
  if(kind>.5&&kind<2.5){                                                                 // 1: a picture, 2: letters pressed on a plate
    vec4 U=px(vI,5), C=px(vI,6), D=px(vI,7), H=px(vI,8); vec2 uv=vec2(vO.x/C.w+.5,.5-vO.y/D.w), q=abs(uv-.5)*vec2(1.,D.w/C.w), e=q-(vec2(.5,.5*D.w/C.w)-D.x); float sd=length(max(e,0.))+min(max(e.x,e.y),0.)-D.x; if(sd>0.) discard;
    vec2 t=U.xy+uv*U.zw, gx=dFdx(t), gy=dFdy(t);
    if(kind<1.5){ base=textureGrad(uPics,vec3(t,C.x),gx,gy).rgb; if(C.y>=0.&&C.z>0.){ float l=length((uv-D.yz)*vec2(1.,D.w/C.w)); vec3 b2=textureGrad(uPics,vec3(t,C.y),gx,gy).rgb; base=mix(base,b2,smoothstep(.004,-.004,l-C.z)); }
      vec4 K=px(vI,9); if(K.w>0.){ vec2 z=abs(t-H.xy-H.zw*.5)-H.zw*.5; vec2 as=vec2(C.w/U.z,D.w/U.w); z*=as; float d=length(max(z+.12,0.))+min(max(z.x,z.y)+.12,0.)-.12; base=mix(base,base*K.rgb,.42*K.w*step(d,0.)); base=mix(base,K.rgb*.9,K.w*smoothstep(.08+f,.08,abs(d))); }
      lum=B.x; spec=.25; }
    else { float s=.0011, lo=clamp(log2(max(length(gx),length(gy))*2048.),0.,2.); vec4 L=textureLod(uType,t,lo); vec3 K=px(vI,9).rgb; float h=textureLod(uType,t+vec2(s,0),lo).g-textureLod(uType,t-vec2(s,0),lo).g, v=textureLod(uType,t+vec2(0,s),lo).g-textureLod(uType,t-vec2(0,s),lo).g; mat3 R=mat3(px(vI,0).xyz,vec3(px(vI,0).w,px(vI,1).xy),vec3(0)); N=normalize(N-1.5*(normalize(R[0])*h-normalize(R[1])*v)); base=mix(base,K,smoothstep(.35,.65,L.r)); glow=base*B.x; base*=mix(1.,.72,smoothstep(.02,.5,L.g)*(1.-smoothstep(.35,.65,L.r))); } }
  else if(kind>2.5&&kind<3.5) { o=vec4(A.rgb*B.x*uWeight,uWeight); return; }              // 3: light itself
  if(kind<.5||kind>3.5||(kind>1.5&&kind<2.5)){
    vec4 G=px(vI,9), X=px(vI,10); vec3 p=vO*X.xyz+B.w*vec3(3.7,1.9,5.3);
    if(kind>3.5){ float w=abs(vP.z-G.w-1.6*sin(vP.x*.05)-2.*(vn(vP*.16)-.5))-X.w; base=mix(G.rgb,base,smoothstep(-.35,.35,w))*(.93+.14*vn(vP*.11)); base*=1.-.13*smoothstep(.9,.0,abs(w)); p=vP; }
    else if(kind<.5&&G.w>0.) base=mix(base,G.rgb,G.w*smoothstep(.0,.75,n0.y+.5*(vn(p*1.1)-.5)));
    float e=max(.03,f*.8), h0=relief(p,f); vec3 g=vec3(relief(p+vec3(e,0,0),f),relief(p+vec3(0,e,0),f),relief(p+vec3(0,0,e),f))-h0; g/=e; mat3 R=mat3(px(vI,0).xyz,vec3(px(vI,0).w,px(vI,1).xy),vec3(px(vI,1).zw,px(vI,2).x)); g=kind>3.5?g:mat3(normalize(R[0]),normalize(R[1]),normalize(R[2]))*g; N=normalize(N-B.z*(g-dot(g,N)*N));
    base*=.93+.13*(h0-.4); }
  float a=6.2832*fract(hash(gl_FragCoord.xy)+uSeed);
  vec3 Ng=normalize(vN); if(dot(Ng,V)<0.) Ng=-Ng;
  float s0=shade(uSh0,uL0,vP,Ng,uD0,uSoft.x,a), s1=shade(uSh1,uL1,vP,Ng,uD1,uSoft.y,a+2.);
  float nl=dot(N,uD0), d0=max(0.,(nl+wrap)/(1.+wrap)); vec3 red=mix(vec3(1),normalize(base+.02)*1.732,.35*(1.-smoothstep(.0,.55,nl)));   // light that went a little way through the clay
  vec3 c=uC0*d0*mix(.0,1.,s0)*red+uC1*max(0.,dot(N,uD1)*.86+.14)*s1+uBounce*(.5-.5*N.y);
  vec3 hv=normalize(uD0+V); float sp=pow(max(0.,dot(N,hv)),26.)*.42+pow(max(0.,dot(N,hv)),7.)*.10; vec3 sc=uC0*sp*s0*step(0.,nl);
  float fr=pow(1.-max(0.,dot(N,V)),4.); sc+=uC1*fr*.22*s1;
  for(int i=0;i<uPn;i++){ vec3 l=uPt[i].xyz-vP; float r=length(l); l/=r; float k=1./(1.+pow(r/uPt[i].w,2.)); k*=smoothstep(uPt[i].w*7.,uPt[i].w*2.,r); c+=uPc[i].rgb*max(0.,dot(N,l)*.8+.2)*k; sc+=uPc[i].rgb*pow(max(0.,dot(N,normalize(l+V))),20.)*.25*k; }
  vec3 col=kind>.5&&kind<1.5?base*(lum+(1.-lum)*c*.9)+sc*.10:base*c+sc*spec+glow+(kind<.5?A.rgb*B.x:vec3(0));
  float g=1.-exp(-max(0.,dist-uFogK.x)*uFogK.y); col=mix(col,uFog,g*uFogK.z);
  o=vec4(col*uWeight,uWeight); }`;
const CLAY_SKY = `#version 300 es
precision highp float; out vec4 o; uniform vec3 uCx,uCy,uCz,uLo,uHi,uGlowC; uniform vec4 uLens,uGlowP; uniform vec2 uRes; uniform float uWeight;
${CLAY_NOISE}
void main(){ vec2 p=(gl_FragCoord.xy-uRes*.5)/uRes.y*2.*uLens.x; vec3 d=normalize(p.x*uCx+p.y*uCy-uCz); vec2 q=vec2(atan(d.x,-d.z),d.y);
  float y=smoothstep(-.03,.27,q.y+.05*(vn(vec3(q*vec2(5.,16.),1.))-.5)); vec3 c=mix(uLo,uHi,y); float s=vn(vec3(q*vec2(9.,34.)+vec2(0.,2.*vn(vec3(q*6.,3.))),2.)); c*=.965+.07*s; // Smeared on with a thumb.
  float g=length((q-uGlowP.xy)*vec2(1.,1.)); c+=uGlowC*exp(-g*g/uGlowP.z); gl_FragDepth=1.; o=vec4(c*uWeight,uWeight); }`;
const CLAY_OUT = `#version 300 es
precision highp float; uniform sampler2D uSum; uniform vec4 uPost; uniform vec2 uRes; out vec4 o; ${CLAY_NOISE}
vec3 soft(vec2 u, float l){ vec2 s=vec2(1)/vec2(textureSize(uSum,int(l))); vec3 c=vec3(0); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) c+=textureLod(uSum,u+vec2(i,j)*s*.9,l).rgb*(i==0?2.:1.)*(j==0?2.:1.); return c/16.; }
void main(){ vec2 u=gl_FragCoord.xy/uRes; vec3 c=texelFetch(uSum,ivec2(gl_FragCoord.xy),0).rgb; vec3 b=max(vec3(0),soft(u,4.)-.8)*.5+max(vec3(0),soft(u,6.)-.7)*.5; c=(c+b*uPost.y)*uPost.x;
  vec2 v=(u-.5)*vec2(1.1,1.); c*=1.-uPost.z*smoothstep(.12,.55,dot(v,v)); float m=max(c.r,max(c.g,c.b)); if(m>.72){ float t=.72+.28*(1.-exp(-(m-.72)/.28)); c=mix(c*t/m,vec3(t),.25*smoothstep(.72,1.6,m)); }
  c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); o=vec4(c+(hash(gl_FragCoord.xy+.5)-.5)/255.,1); }`;

// mesh: { v: Float32Array (8 numbers a point), i: Uint32Array }, n: number of pieces, pics: canvases or images (all drawn to pw x ph), type: canvas with the letters.
function clayGL(cv, mesh, n, pics, [pw, ph], type, SH = 2048) {
  const g = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!g || !g.getExtension('EXT_color_buffer_float')) throw Error('look "clay" needs WebGL2 with float targets'); g.getExtension('EXT_float_blend'); g.getExtension('OES_texture_float_linear');
  const prog = (vs, fs) => { const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(h)); g.attachShader(p, h); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const m = g.getActiveUniform(p, i).name.replace('[0]', ''); u[m] = g.getUniformLocation(p, m); } return { p, u }; };
  const FULL = '#version 300 es\nvoid main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,1,1); }', W = cv.width, H = cv.height;
  const main = prog(CLAY_VS, CLAY_FS), cast = prog(CLAY_VS, CLAY_SHADOW), sky = prog(FULL, CLAY_SKY), out = prog(FULL, CLAY_OUT), aniso = g.getExtension('EXT_texture_filter_anisotropic');
  const empty = g.createVertexArray(), va = g.createVertexArray(); g.bindVertexArray(va); const vb = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, mesh.v, g.STATIC_DRAW); const ib = g.createBuffer(); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, mesh.i, g.STATIC_DRAW);
  [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([k, s, o]) => { g.enableVertexAttribArray(k); g.vertexAttribPointer(k, s, g.FLOAT, false, 32, o); });
  const tex = (unit, kind, set) => { const t = g.createTexture(); g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(kind, t); set(kind); return t; }, par = (k, o) => { for (const [a, b] of Object.entries(o)) g.texParameteri(k, g['TEXTURE_' + a], g[b] ?? b); }, near = { MIN_FILTER: 'NEAREST', MAG_FILTER: 'NEAREST', WRAP_S: 'CLAMP_TO_EDGE', WRAP_T: 'CLAMP_TO_EDGE' }, lin = { MIN_FILTER: 'LINEAR_MIPMAP_LINEAR', MAG_FILTER: 'LINEAR', WRAP_S: 'CLAMP_TO_EDGE', WRAP_T: 'CLAMP_TO_EDGE' };
  const parts = tex(0, g.TEXTURE_2D, (k) => { g.texStorage2D(k, 1, g.RGBA32F, CLAY_TX, n); par(k, near); });
  const maps = [1, 2].map((u) => { const t = tex(u, g.TEXTURE_2D, (k) => { g.texStorage2D(k, 1, g.DEPTH_COMPONENT24, SH, SH); par(k, { MIN_FILTER: 'LINEAR', MAG_FILTER: 'LINEAR', WRAP_S: 'CLAMP_TO_EDGE', WRAP_T: 'CLAMP_TO_EDGE', COMPARE_MODE: 'COMPARE_REF_TO_TEXTURE', COMPARE_FUNC: 'LEQUAL' }); }), f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, t, 0); g.drawBuffers([g.NONE]); return f; });
  tex(3, g.TEXTURE_2D_ARRAY, (k) => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = pw; c.height = ph; g.texStorage3D(k, 1 + Math.floor(Math.log2(Math.max(pw, ph))), g.SRGB8_ALPHA8, pw, ph, Math.max(1, pics.length)); x.imageSmoothingQuality = 'high'; pics.forEach((im, i) => { x.drawImage(im, 0, 0, pw, ph); g.texSubImage3D(k, 0, 0, 0, i, pw, ph, 1, g.RGBA, g.UNSIGNED_BYTE, c); }); g.generateMipmap(k); par(k, lin); if (aniso) g.texParameteri(k, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 16); });
  tex(4, g.TEXTURE_2D, (k) => { g.texImage2D(k, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, type); g.generateMipmap(k); par(k, lin); if (aniso) g.texParameteri(k, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); });
  const sum = tex(5, g.TEXTURE_2D, (k) => { g.texStorage2D(k, 8, g.RGBA16F, W, H); par(k, lin); }), depth = g.createRenderbuffer(), fb = g.createFramebuffer(); g.bindRenderbuffer(g.RENDERBUFFER, depth); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT24, W, H); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, sum, 0); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, depth);
  const R1 = (i, a, s) => (s + i * a) % 1, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nz = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // Everything within "r" cm of the point c, seen from the direction d. Moves in whole texels, so shadows do not crawl under a moving camera.
  const light = (d, c, r) => { const x = nz(X(Math.abs(d[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0], d)), y = X(d, x), q = (2 * r) / SH, cx = Math.round(dot(c, x) / q) * q, cy = Math.round(dot(c, y) / q) * q, D = 260, k = 1 / r; return [x[0] * k, y[0] * k, -d[0] / D, 0, x[1] * k, y[1] * k, -d[1] / D, 0, x[2] * k, y[2] * k, -d[2] / D, 0, -cx * k, -cy * k, dot(c, d) / D, 1]; };
  return {
    // s: { data, cam(k), env, P }. k is the pass, -0.5 to 0.5, for the shutter.
    render(s) {
      const { env: e, P } = s, N3 = (u, v) => g.uniform3fv(u, v); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, parts); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, CLAY_TX, n, g.RGBA, g.FLOAT, s.data);
      g.bindFramebuffer(g.FRAMEBUFFER, fb); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.depthFunc(g.LEQUAL);
      const kd = nz(e.key.dir), kx = nz(X([0, 1, 0], kd)), ky = X(kd, kx);
      for (let k = 0; k < P; k++) {
        const c = s.cam((k + 0.5) / P - 0.5), a = 6.2832 * R1(k, 0.6180339887, 0.2), r = Math.sqrt((((k * 7) % P) + 0.5) / P) * Math.tan(rad(e.key.size)), D0 = nz(kd.map((v, i) => v + (kx[i] * Math.cos(a) + ky[i] * Math.sin(a)) * r));
        const u1 = R1(k, 0.7548776662, 0.5), u2 = (((k * 5) % P) + 0.5) / P, y1 = 0.06 + 0.94 * u2, r1 = Math.sqrt(1 - y1 * y1), D1 = [Math.cos(6.2832 * u1) * r1, y1, Math.sin(6.2832 * u1) * r1], C1 = e.dome.lo.map((v, i) => 2 * mix(v, e.dome.hi[i], Math.pow(y1, 0.7)));
        const L0 = light(D0, c.at, c.reach), L1 = light(D1, c.at, c.reach);
        g.bindVertexArray(va); g.disable(g.BLEND); g.enable(g.DEPTH_TEST); g.depthMask(true); g.viewport(0, 0, SH, SH); g.useProgram(cast.p); g.uniform1i(cast.u.uParts, 0); g.uniform2f(cast.u.uJit, 0, 0); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1.5, 2); g.colorMask(false, false, false, false);
        for (let j = 0; j < 2; j++) { g.bindFramebuffer(g.FRAMEBUFFER, maps[j]); g.clear(g.DEPTH_BUFFER_BIT); g.uniformMatrix4fv(cast.u.uVP, false, j ? L1 : L0); g.drawElements(g.TRIANGLES, mesh.i.length, g.UNSIGNED_INT, 0); }
        g.disable(g.POLYGON_OFFSET_FILL); g.colorMask(true, true, true, true); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.viewport(0, 0, W, H); g.clear(g.DEPTH_BUFFER_BIT);
        // The lens: a point on a disc that looks at the plane of focus.
        const la = 6.2832 * R1(k, 0.8191725134, 0.13), lr = Math.sqrt((((k * 11) % P) + 0.5) / P) * c.ap, ox = Math.cos(la) * lr, oy = Math.sin(la) * lr, eye = c.eye.map((v, i) => v + c.x[i] * ox + c.y[i] * oy), T = c.tan, as = W / H, zn = 2, zf = 900, F = c.focus, jx = (2 * (R1(k, 0.7548776662, 0.5) - 0.5)) / W, jy = (2 * (R1(k, 0.569840291, 0.5) - 0.5)) / H;
        const row = (v, w) => [v[0] * w, v[1] * w, v[2] * w, -dot(v, eye) * w], rx = row(c.x, 1 / (T * as)), ry = row(c.y, 1 / T), rz = row(c.z, 1), px = ox / (F * T * as), py = oy / (F * T), z1 = -(zf + zn) / (zf - zn), z2 = (-2 * zf * zn) / (zf - zn);
        const VP = []; for (let j = 0; j < 4; j++) VP.push(rx[j] - rz[j] * px, ry[j] - rz[j] * py, rz[j] * z1 + (j === 3 ? z2 : 0), -rz[j]);
        g.useProgram(main.p); const u = main.u; g.uniform1i(u.uParts, 0); g.uniform1i(u.uSh0, 1); g.uniform1i(u.uSh1, 2); g.uniform1i(u.uPics, 3); g.uniform1i(u.uType, 4); g.uniformMatrix4fv(u.uVP, false, VP); g.uniform2f(u.uJit, jx, jy); g.uniform1f(u.uWeight, 1 / P); g.uniform1f(u.uSeed, R1(k, 0.6180339887, 0.4)); g.uniform1f(u.uPx, (2 * T) / H);
        N3(u.uEye, eye); g.uniformMatrix4fv(u.uL0, false, L0); g.uniformMatrix4fv(u.uL1, false, L1); N3(u.uD0, D0); N3(u.uD1, D1); N3(u.uC0, e.key.color); N3(u.uC1, C1); N3(u.uBounce, e.bounce); N3(u.uFog, e.fog.color); g.uniform4f(u.uFogK, e.fog.from, e.fog.k, e.fog.max ?? 1, 0); g.uniform3f(u.uSoft, 0.4 / (2 * c.reach), (e.dome.soft ?? 1.7) / (2 * c.reach), (4 * c.reach) / SH + 0.12);
        const pt = e.lamps.slice(0, 10); g.uniform1i(u.uPn, pt.length); if (pt.length) { g.uniform4fv(u.uPt, pt.flatMap((l) => [...l.pos, l.r])); g.uniform4fv(u.uPc, pt.flatMap((l) => [...l.color, 0])); }
        g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE);
        // Depth first, so that only the nearest piece adds its light.
        g.useProgram(cast.p); g.uniformMatrix4fv(cast.u.uVP, false, VP); g.uniform2f(cast.u.uJit, jx, jy); g.colorMask(false, false, false, false); g.drawElements(g.TRIANGLES, mesh.i.length, g.UNSIGNED_INT, 0); g.colorMask(true, true, true, true); g.useProgram(main.p); g.depthMask(false); g.depthFunc(g.EQUAL); g.drawElements(g.TRIANGLES, mesh.i.length, g.UNSIGNED_INT, 0); g.depthFunc(g.LEQUAL);
        g.useProgram(sky.p); const v = sky.u; g.bindVertexArray(empty); N3(v.uCx, c.x); N3(v.uCy, c.y); N3(v.uCz, c.z); N3(v.uLo, e.sky.lo); N3(v.uHi, e.sky.hi); N3(v.uGlowC, e.sky.glow ?? [0, 0, 0]); g.uniform4f(v.uGlowP, ...(e.sky.at ?? [0, 0.3]), e.sky.width ?? 0.05, 0); g.uniform4f(v.uLens, T, 0, 0, 0); g.uniform2f(v.uRes, W, H); g.uniform1f(v.uWeight, 1 / P); g.drawArrays(g.TRIANGLES, 0, 3); g.depthMask(true);
      }
      g.disable(g.BLEND); g.disable(g.DEPTH_TEST); g.bindFramebuffer(g.FRAMEBUFFER, null); g.activeTexture(g.TEXTURE5); g.generateMipmap(g.TEXTURE_2D); g.bindVertexArray(empty); g.useProgram(out.p); g.uniform1i(out.u.uSum, 5); g.uniform4f(out.u.uPost, e.exposure ?? 1, e.bloom ?? 0.3, e.vignette ?? 0.2, 0); g.uniform2f(out.u.uRes, W, H); g.drawArrays(g.TRIANGLES, 0, 3); g.finish();
    },
  };
}
