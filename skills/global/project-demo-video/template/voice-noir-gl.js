// The renderer of the "noir" look: a grey room, hard lamps, light you can see in the air, and app pictures as the only thing with a colour. Loaded before voice-noir.js.
// Parts and their texture are those of voice-flatpack-gl.js (FP_VS, FP_CUT, FP_TX). A picture is the mean of P passes; every pass has its own point of every lamp, of the
// lit window, direction of the sky, lens point, pixel offset and moment of the shutter. Lamps 0 and 1 are spots with a shadow map (1 may throw a blind on the wall and both show in the air),
// lamp 2 is the lit window: a point of its rectangle in every pass. Part kinds as in flatpack, but 4 is the floor (tiles, mirrors a little) and 4.4 a wall.
const NR_N = 3;
const NR_LIGHT = `
uniform sampler2DShadow uS0, uS1, uS2; uniform mat4 uL[${NR_N}]; uniform vec3 uLp[${NR_N}], uLd[${NR_N}], uLc[${NR_N}]; uniform vec4 uLa[${NR_N}], uGobo[${NR_N}];
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
// How much of lamp i gets to the point P: shadow, cone and blind. uLa: cosine of the outer and inner edge, distance at which it has its full strength, 1 for a flat lamp (the window).
float tap(int i, vec3 q){ return i==0?texture(uS0,q):i==1?texture(uS1,q):texture(uS2,q); }
float reach(int i, vec3 P, float a, float rad){
  vec4 h=uL[i]*vec4(P,1); if(h.w<=.5) return 0.; vec3 q=h.xyz/h.w; if(max(abs(q.x),abs(q.y))>1.) return 0.;
  vec3 l=P-uLp[i]; float d=length(l), c=dot(l/d,uLd[i]), k=uLa[i].w>.5?max(0.,c):smoothstep(uLa[i].x,uLa[i].y,c); if(k<=0.) return 0.;
  if(uGobo[i].x>0.){ float v=(q.y*cos(uGobo[i].z)+q.x*sin(uGobo[i].z))*uGobo[i].x, f=abs(fract(v)-.5)*2., w=.10; k*=mix(1.,smoothstep(uGobo[i].y-w,uGobo[i].y+w,f),uGobo[i].w)*mix(1.,smoothstep(.012,.03,abs(q.x))*smoothstep(.96,.93,max(abs(q.x),abs(q.y))),uGobo[i].w); }
  float s=0.; q=q*.5+.5; if(rad<=0.) s=tap(i,q); else { for(int j=0;j<4;j++){ float t=a+float(j)*2.39996, r=rad*sqrt((float(j)+.5)/4.); s+=tap(i,vec3(q.xy+vec2(cos(t),sin(t))*r,q.z)); } s*=.25; }
  float g=uLa[i].z/d; return s*k*min(g*g,6.); }`;
const NR_FS = `${FP_HEAD}
in vec3 vP, vN, vO; flat in int vI; out vec4 o; ${NR_LIGHT}
uniform vec3 uEye, uDd, uDc, uRim, uRimD, uAir; uniform float uWeight, uSeed; uniform vec4 uMir; uniform sampler2DShadow uSd; uniform mat4 uLs; uniform sampler2DArray uPics; uniform sampler2D uType; uniform vec4 uTile;
float grain(vec3 p){ return hash(floor(p.xy*7.)+floor(p.z*7.)*17.); }
void main(){
  vec4 A=px(vI,3), B=px(vI,4); vec3 V=normalize(uEye-vP), N=normalize(vN); if(dot(N,V)<0.) N=-N; float kind=B.y, a=6.2832*fract(hash(gl_FragCoord.xy)+uSeed), lum=B.x, rough=A.w, gloss=B.w, metal=B.z; vec3 base=A.rgb, col;
  if(kind>2.5&&kind<3.5) col=base*lum;
  else {
    float pic=0.;
    if(kind>.5&&kind<2.5){ vec4 U=px(vI,5), C=px(vI,6), D=px(vI,7), I=px(vI,8); vec2 uv=vec2(vO.x/C.w+.5,.5-vO.y/D.w), t=U.xy+uv*U.zw, gx=dFdx(t), gy=dFdy(t);
      if(kind<1.5){ pic=1.; base=textureGrad(uPics,vec3(t,C.x),gx*.7,gy*.7).rgb; if(C.y>=0.&&C.z>0.){ float l=length((uv-D.yz)*vec2(1.,D.w/C.w)); base=mix(base,textureGrad(uPics,vec3(t,C.y),gx*.7,gy*.7).rgb,smoothstep(C.z,C.z-I.w,l)); } }
      else base=mix(base,I.rgb,smoothstep(.42,.58,texture(uType,t).r)); }
    else if(kind>3.5&&kind<4.2){ vec2 q=vP.xz/uTile.x; vec2 f=fract(q), i=floor(q); float w=fwidth(q.x)+fwidth(q.y), line=1.-smoothstep(uTile.z,uTile.z+w,min(min(f.x,1.-f.x),min(f.y,1.-f.y))); float c=mod(i.x+i.y,2.); base*=mix(uTile.y,1.,mix(c,.5,smoothstep(.25,1.2,w)))*(1.-.45*line*(1.-smoothstep(.1,.6,w)))*(.94+.12*hash(i)); }
    else if(kind>4.2&&kind<4.5){ base*=.95+.05*sin(vP.x*.9+2.*sin(vP.y*.21))*sin(vP.y*.8); }
    vec3 P=vP+N*.07, c=vec3(0), e=vec3(0); float nv=max(0.,dot(N,V)), pw=mix(90.,6.,clamp(rough,0.,1.));
    for(int i=0;i<${NR_N};i++){ if(uLc[i].x+uLc[i].y+uLc[i].z<=0.) continue; vec3 l=normalize(uLp[i]-vP); float nl=dot(N,l); if(nl<=0.) continue; float s=reach(i,P+l*.05,a+float(i),i==2?.004:.0012); if(s<=0.) continue;
      c+=uLc[i]*nl*s; e+=uLc[i]*s*pow(max(0.,dot(N,normalize(l+V))),pw)*(pw+8.)*.035*smoothstep(0.,.1,nl); }
    vec3 q=(uLs*vec4(P+uDd*.05,1)).xyz*.5+.5; float sd=0.; for(int i=0;i<4;i++){ float t=a+float(i)*2.39996, r=.004*sqrt((float(i)+.5)/4.); sd+=texture(uSd,vec3(q.xy+vec2(cos(t),sin(t))*r,q.z)); } c+=uDc*max(0.,dot(N,uDd)*.85+.15)*sd*.25;
    float F=.04+.96*pow(1.-nv,5.)*(1.-rough*.8); float rm=pow(1.-nv,3.)*max(0.,dot(N,uRimD)*.75+.25);
    if(pic>.5) col=base*mix(c,vec3(1),lum)+e*F*gloss*.4;
    else col=base*c*(1.-metal)+e*mix(vec3(F*1.6),base,metal)*gloss+uRim*rm*gloss+base*lum; }
  if(uMir.x>0.){ float k=uMir.x*exp(-max(0.,vP.y)*uMir.w); o=vec4(col*k*uWeight,0); return; }
  float fog=1.-exp(-distance(uEye,vP)*uAir.z); o=vec4(mix(col,vec3(uAir.x),fog*uAir.y)*uWeight,uWeight); }`;
// Light in the air: a few points between the eye and the thing seen, other ones in every pass.
const NR_AIR = `${FP_HEAD}
out vec4 o; ${NR_LIGHT}
uniform sampler2D uDepth; uniform mat4 uInv; uniform vec3 uEye; uniform vec4 uHaze; uniform float uWeight, uSeed; uniform vec2 uRes;
void main(){ vec2 u=gl_FragCoord.xy/uRes; float z=texture(uDepth,u).r; vec4 h=uInv*vec4(vec3(u,z)*2.-1.,1); vec3 P=h.xyz/h.w, d=P-uEye; float L=length(d), l=min(L,uHaze.w); d/=L; float s0=max(0.,L-l), r=fract(hash(gl_FragCoord.xy)+uSeed); vec3 c=vec3(0); const int S=5;
  for(int j=0;j<S;j++){ float t=s0+(float(j)+r)/float(S)*l; vec3 p=uEye+d*t; float n=.8+.35*sin(p.x*.17+uHaze.z)*sin(p.y*.23-uHaze.z*.7+p.z*.11); for(int i=0;i<2;i++){ if(uLc[i].x<=0.) continue; c+=uLc[i]*reach(i,p,0.,0.)*n*(i==0?uHaze.x:uHaze.y); } }
  o=vec4(c*l/float(S)*uWeight,0); }`;
const NR_OUT = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D uSum; uniform vec4 uPost, uFoot, uFilm; uniform vec2 uRes; out vec4 o;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 soft(vec2 u, float l){ vec2 s=vec2(1)/vec2(textureSize(uSum,int(l))); vec3 c=vec3(0); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) c+=textureLod(uSum,u+vec2(i,j)*s*.9,l).rgb*(i==0?2.:1.)*(j==0?2.:1.); return c/16.; }
void main(){ vec2 u=gl_FragCoord.xy/uRes; vec3 c=max(vec3(0),texelFetch(uSum,ivec2(gl_FragCoord.xy),0).rgb); c+=(max(vec3(0),soft(u,4.)-uPost.w)+max(vec3(0),soft(u,6.)-uPost.w)+.7*max(vec3(0),soft(u,7.)-uPost.w))*uPost.y; c*=uPost.x;
  vec2 v=(u-.5)*vec2(1.,.8); c*=1.-uFilm.x*smoothstep(.12,.62,dot(v,v)*2.); float m=max(c.r,max(c.g,c.b)); if(m>.86) c*=(.86+.14*(1.-exp(-(m-.86)/.14)))/m;
  c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); float g=dot(c,vec3(.3,.6,.1)); float sat=smoothstep(.02,.09,max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b))); vec3 k=mix(c,c*c*(3.-2.*c),uPost.z*(1.-sat)); c=k;
  float y=(1.-u.y)*800.; c=mix(c,uFoot.rgb,smoothstep(uFoot.w,uFoot.w+uFilm.z,y));
  o=vec4(c+(hash(floor(gl_FragCoord.xy*.5)+uFilm.w*37.)-.5)*uFilm.y*(1.-sat)+(hash(gl_FragCoord.xy+.5)-.5)/255.,1); }`;

// mesh: { v (8 numbers a point), i, floor: number of indices of the floor, which come first }, n parts, pics drawn to pw x ph, type: canvas with the letters.
function noirGL(cv, mesh, n, pics, [pw, ph], type, SH = 1536) {
  const g = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!g || !g.getExtension('EXT_color_buffer_float')) throw Error('look "noir" needs WebGL2 with float targets'); g.getExtension('EXT_float_blend'); g.getExtension('OES_texture_float_linear');
  const prog = (vs, fs) => { const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(h)); g.attachShader(p, h); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const m = g.getActiveUniform(p, i).name.replace('[0]', ''); u[m] = g.getUniformLocation(p, m); } return { p, u }; };
  const FULL = '#version 300 es\nvoid main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,1,1); }', W = cv.width, H = cv.height;
  const main = prog(FP_VS, NR_FS), cut = prog(FP_VS, FP_CUT), air = prog(FULL, NR_AIR), out = prog(FULL, NR_OUT), aniso = g.getExtension('EXT_texture_filter_anisotropic');
  const empty = g.createVertexArray(), va = g.createVertexArray(); g.bindVertexArray(va); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, mesh.v, g.STATIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, mesh.i, g.STATIC_DRAW);
  [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([k, s, o]) => { g.enableVertexAttribArray(k); g.vertexAttribPointer(k, s, g.FLOAT, false, 32, o); });
  const tex = (unit, kind, set) => { const t = g.createTexture(); g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(kind, t); set(kind); return t; }, par = (k, o) => { for (const [a, b] of Object.entries(o)) g.texParameteri(k, g['TEXTURE_' + a], g[b] ?? b); }, edge = { WRAP_S: 'CLAMP_TO_EDGE', WRAP_T: 'CLAMP_TO_EDGE' }, near = { MIN_FILTER: 'NEAREST', MAG_FILTER: 'NEAREST', ...edge }, lin = { MIN_FILTER: 'LINEAR_MIPMAP_LINEAR', MAG_FILTER: 'LINEAR', ...edge };
  const parts = tex(0, g.TEXTURE_2D, (k) => { g.texStorage2D(k, 1, g.RGBA32F, FP_TX, n); par(k, near); });
  const maps = [1, 2, 3, 6].map((u) => { const t = tex(u, g.TEXTURE_2D, (k) => { g.texStorage2D(k, 1, g.DEPTH_COMPONENT24, SH, SH); par(k, { MIN_FILTER: 'LINEAR', MAG_FILTER: 'LINEAR', ...edge, COMPARE_MODE: 'COMPARE_REF_TO_TEXTURE', COMPARE_FUNC: 'LEQUAL' }); }), f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, t, 0); g.drawBuffers([g.NONE]); return f; });
  tex(4, g.TEXTURE_2D_ARRAY, (k) => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = pw; c.height = ph; g.texStorage3D(k, 1 + Math.floor(Math.log2(Math.max(pw, ph))), g.SRGB8_ALPHA8, pw, ph, Math.max(1, pics.length)); x.imageSmoothingQuality = 'high'; pics.forEach((im, i) => { x.fillStyle = '#fff'; x.fillRect(0, 0, pw, ph); x.drawImage(im, 0, 0, pw, ph); g.texSubImage3D(k, 0, 0, 0, i, pw, ph, 1, g.RGBA, g.UNSIGNED_BYTE, c); }); g.generateMipmap(k); par(k, lin); if (aniso) g.texParameteri(k, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 16); });
  tex(5, g.TEXTURE_2D, (k) => { g.texImage2D(k, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, type); g.generateMipmap(k); par(k, lin); if (aniso) g.texParameteri(k, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 16); });
  const sum = tex(7, g.TEXTURE_2D, (k) => { g.texStorage2D(k, 9, g.RGBA16F, W, H); par(k, lin); }), depth = tex(8, g.TEXTURE_2D, (k) => { g.texStorage2D(k, 1, g.DEPTH24_STENCIL8, W, H); par(k, near); });
  const fb = g.createFramebuffer(), fa = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, sum, 0); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_STENCIL_ATTACHMENT, g.TEXTURE_2D, depth, 0); g.bindFramebuffer(g.FRAMEBUFFER, fa); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, sum, 0);
  const R1 = (i, a, s) => (s + i * a) % 1, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nz = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const axes = (d) => { const x = nz(X(Math.abs(d[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0], d)); return [x, X(d, x)]; };
  // Everything within "r" cm of c from the direction d (the sky), and what a spot at p sees along f with half its angle's tangent T.
  const sky = (d, c, r) => { const [x, y] = axes(d), q = (2 * r) / SH, cx = Math.round(dot(c, x) / q) * q, cy = Math.round(dot(c, y) / q) * q, D = 260, k = 1 / r; return [x[0] * k, y[0] * k, -d[0] / D, 0, x[1] * k, y[1] * k, -d[1] / D, 0, x[2] * k, y[2] * k, -d[2] / D, 0, -cx * k, -cy * k, dot(c, d) / D, 1]; };
  const spot = (p, f, T) => { const z = f.map((v) => -v), [x, y] = axes(z), zn = 2, zf = 500, A = -(zf + zn) / (zf - zn), Bz = (-2 * zf * zn) / (zf - zn), M = []; for (let j = 0; j < 3; j++) M.push(x[j] / T, y[j] / T, z[j] * A, -z[j]); M.push(-dot(p, x) / T, -dot(p, y) / T, -dot(p, z) * A + Bz, dot(p, z)); return M; };
  const inv = (m) => { const r = new Float64Array(16), [a, b, c, d, e, f, G, h, i, j, k, l, M, N, O, P] = m, A = a * f - b * e, B = a * G - c * e, C = a * h - d * e, D = b * G - c * f, E = b * h - d * f, F = c * h - d * G, q = i * N - j * M, s = i * O - k * M, t = i * P - l * M, u = j * O - k * N, v = j * P - l * N, w = k * P - l * O, D0 = 1 / (A * w - B * v + C * u + D * t - E * s + F * q); r.set([(f * w - G * v + h * u) * D0, (c * v - b * w - d * u) * D0, (N * F - O * E + P * D) * D0, (k * E - j * F - l * D) * D0, (G * t - e * w - h * s) * D0, (a * w - c * t + d * s) * D0, (O * C - M * F - P * B) * D0, (i * F - k * C + l * B) * D0, (e * v - f * t + h * q) * D0, (b * t - a * v - d * q) * D0, (M * E - N * C + P * A) * D0, (j * C - i * E - l * A) * D0, (f * s - e * u - G * q) * D0, (a * u - b * s + c * q) * D0, (N * B - M * D - O * A) * D0, (i * D - j * B + k * A) * D0]); return r; };
  const nf = mesh.floor, nr = mesh.i.length - nf, floor = () => g.drawElements(g.TRIANGLES, nf, g.UNSIGNED_INT, 0), rest = () => g.drawElements(g.TRIANGLES, nr, g.UNSIGNED_INT, nf * 4);
  return {
    // s: { data(k), cam(k), env(k), P, S, t }: k is the moment of the shutter, -0.5 to 0.5; the parts are placed S times a picture.
    render(s) {
      const { P } = s, S = s.S ?? 1; let slot = -1, e;
      g.bindFramebuffer(g.FRAMEBUFFER, fb); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.depthFunc(g.LEQUAL); g.clearStencil(0);
      for (let k = 0; k < P; k++) {
        const sl = Math.min(S - 1, Math.floor((k * S) / P)), m = (sl + 0.5) / S - 0.5; if (sl !== slot) { slot = sl; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, parts); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, FP_TX, n, g.RGBA, g.FLOAT, s.data(m)); e = s.env(m); }
        const c = s.cam((k + 0.5) / P - 0.5), a = 6.2832 * R1(k, 0.6180339887, 0.2), rr = Math.sqrt((((k * 7) % P) + 0.5) / P), u1 = R1(k, 0.7548776662, 0.5), u2 = (((k * 5) % P) + 0.5) / P;
        // The lamps of this pass: a point on the bulb, a point on the lit window.
        const L = e.lamps.slice(0, 2).map((l) => { const f = nz(l.to.map((v, i) => v - l.at[i])), [x, y] = axes(f), z = (l.size ?? 1) * rr, p = l.at.map((v, i) => v + (x[i] * Math.cos(a) + y[i] * Math.sin(a)) * z), T = Math.tan(rad(l.angle ?? 30)); return { p, f, col: l.color, M: spot(p, f, T * (l.gobo ? 1 : 1.02)), a: l.gobo ? [-1, -0.99, l.ref ?? 60, 0] : [Math.cos(rad(l.angle ?? 30)), Math.cos(rad((l.angle ?? 30) * (1 - (l.edge ?? 0.12)))), l.ref ?? 60, 0], gobo: l.gobo ?? [0, 0, 0, 0] }; });
        const w = e.window, wp = [w.at[0] + (u1 - 0.5) * w.w, w.at[1] + (u2 - 0.5) * w.h, w.at[2]], wf = nz(w.dir ?? [0, -0.25, 1]); L.push({ p: wp, f: wf, col: w.color, M: spot(wp, wf, 3.4), a: [0, 0, w.ref ?? 40, 1], gobo: [0, 0, 0, 0] });
        const y1 = 0.08 + 0.92 * u1, r1 = Math.sqrt(1 - y1 * y1), D1 = [Math.cos(6.2832 * u2) * r1, y1, Math.abs(Math.sin(6.2832 * u2)) * r1], C1 = e.dome.lo.map((v, i) => 1.6 * mix(v, e.dome.hi[i], y1)), LS = sky(D1, c.at, c.reach);
        g.bindVertexArray(va); g.disable(g.BLEND); g.enable(g.DEPTH_TEST); g.disable(g.STENCIL_TEST); g.depthMask(true); g.viewport(0, 0, SH, SH); g.useProgram(cut.p); const q = cut.u; g.uniform1i(q.uParts, 0); g.uniform1i(q.uType, 5); g.uniform2f(q.uJit, 0, 0); g.uniform4f(q.uMir, 0, 0, 0, 0); g.uniform1f(q.uCast, 1); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1.5, 2); g.colorMask(false, false, false, false);
        for (let j = 0; j < 4; j++) { if (j < 3 && !L[j].col.some((v) => v > 0)) continue; g.bindFramebuffer(g.FRAMEBUFFER, maps[j]); g.clear(g.DEPTH_BUFFER_BIT); g.uniformMatrix4fv(q.uVP, false, j < 3 ? L[j].M : LS); rest(); }
        g.disable(g.POLYGON_OFFSET_FILL); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.viewport(0, 0, W, H); g.clear(g.DEPTH_BUFFER_BIT | g.STENCIL_BUFFER_BIT);
        const la = 6.2832 * R1(k, 0.8191725134, 0.13), lr = Math.sqrt((((k * 11) % P) + 0.5) / P) * c.ap, ox = Math.cos(la) * lr, oy = Math.sin(la) * lr, eye = c.eye.map((v, i) => v + c.x[i] * ox + c.y[i] * oy), T = c.tan, as = W / H, zn = 2, zf = 900, F = c.focus, jx = (2 * (R1(k, 0.7548776662, 0.5) - 0.5)) / W, jy = (2 * (R1(k, 0.569840291, 0.5) - 0.5)) / H;
        const row = (v, z) => [v[0] * z, v[1] * z, v[2] * z, -dot(v, eye) * z], rx = row(c.x, 1 / (T * as)), ry = row(c.y, 1 / T), rz = row(c.z, 1), px = ox / (F * T * as) + c.shift[0], py = oy / (F * T) + c.shift[1], z1 = -(zf + zn) / (zf - zn), z2 = (-2 * zf * zn) / (zf - zn), VP = []; for (let j = 0; j < 4; j++) VP.push(rx[j] - rz[j] * px, ry[j] - rz[j] * py, rz[j] * z1 + (j === 3 ? z2 : 0), -rz[j]);
        const lamps = (u) => { g.uniform1i(u.uS0, 1); g.uniform1i(u.uS1, 2); g.uniform1i(u.uS2, 3); g.uniformMatrix4fv(u.uL, false, L.flatMap((l) => l.M)); g.uniform3fv(u.uLp, L.flatMap((l) => l.p)); g.uniform3fv(u.uLd, L.flatMap((l) => l.f)); g.uniform3fv(u.uLc, L.flatMap((l) => l.col)); g.uniform4fv(u.uLa, L.flatMap((l) => l.a)); g.uniform4fv(u.uGobo, L.flatMap((l) => l.gobo)); g.uniform1f(u.uWeight, 1 / P); g.uniform1f(u.uSeed, R1(k, 0.6180339887, 0.4)); g.uniform3fv(u.uEye, eye); g.uniform1i(u.uParts, 0); };
        g.useProgram(main.p); const u = main.u; lamps(u); g.uniform1i(u.uPics, 4); g.uniform1i(u.uType, 5); g.uniform1i(u.uSd, 6); g.uniformMatrix4fv(u.uVP, false, VP); g.uniform2f(u.uJit, jx, jy); g.uniformMatrix4fv(u.uLs, false, LS); g.uniform3fv(u.uDd, D1); g.uniform3fv(u.uDc, C1); g.uniform3fv(u.uRim, e.rim?.color ?? [0, 0, 0]); g.uniform3fv(u.uRimD, nz(e.rim?.dir ?? [0, 1, -1])); g.uniform3fv(u.uAir, e.fog ?? [0, 0, 0]); g.uniform4f(u.uTile, ...(e.tile ?? [12, 0.3, 0.008]), 0);
        const M = e.mirror, sh = [(R1(k, 0.7548776662, 0.1) - 0.5) * M.blur, (R1(k, 0.569840291, 0.3) - 0.5) * M.blur];
        // First the depth, then the light of the nearest part, then the parts upside down where the floor is seen.
        for (const m2 of M.k > 0 ? [0, 1] : [0]) {
          const mir = [m2 * M.k, sh[0], sh[1], M.fade];
          if (m2) { g.enable(g.STENCIL_TEST); g.stencilFunc(g.EQUAL, 1, 255); g.stencilOp(g.KEEP, g.KEEP, g.KEEP); g.depthMask(true); g.clear(g.DEPTH_BUFFER_BIT); }
          g.useProgram(cut.p); g.uniform1f(q.uCast, m2 * 2); g.uniform4f(q.uMir, ...mir); g.uniformMatrix4fv(q.uVP, false, VP); g.uniform2f(q.uJit, jx, jy); g.colorMask(false, false, false, false); g.disable(g.BLEND); g.depthMask(true); g.bindVertexArray(va); rest();
          if (!m2) { g.enable(g.STENCIL_TEST); g.stencilFunc(g.ALWAYS, 1, 255); g.stencilOp(g.KEEP, g.KEEP, g.REPLACE); floor(); g.disable(g.STENCIL_TEST); }
          g.colorMask(true, true, true, true); g.useProgram(main.p); g.uniform4f(u.uMir, ...mir); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.depthMask(false); g.depthFunc(g.EQUAL); rest(); if (!m2) floor(); g.depthFunc(g.LEQUAL);
          if (!m2 && (e.haze[0] > 0 || e.haze[1] > 0)) { g.bindFramebuffer(g.FRAMEBUFFER, fa); g.disable(g.DEPTH_TEST); g.useProgram(air.p); g.bindVertexArray(empty); const w2 = air.u; lamps(w2); g.uniform1i(w2.uDepth, 8); g.uniformMatrix4fv(w2.uInv, false, inv(VP)); g.uniform4f(w2.uHaze, e.haze[0], e.haze[1], s.t, e.haze[2] ?? 160); g.uniform2f(w2.uRes, W, H); g.drawArrays(g.TRIANGLES, 0, 3); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.enable(g.DEPTH_TEST); }
        }
        g.disable(g.STENCIL_TEST); g.depthMask(true);
      }
      g.disable(g.BLEND); g.disable(g.DEPTH_TEST); g.bindFramebuffer(g.FRAMEBUFFER, null); g.activeTexture(g.TEXTURE7); g.generateMipmap(g.TEXTURE_2D); g.bindVertexArray(empty); g.useProgram(out.p); g.uniform1i(out.u.uSum, 7); g.uniform4f(out.u.uPost, e.exposure ?? 1, e.bloom ?? 0, e.contrast ?? 0, e.bloomFrom ?? 0.9); g.uniform4f(out.u.uFoot, ...e.foot.color, e.foot.y ?? 610); g.uniform4f(out.u.uFilm, e.vignette ?? 0.3, e.grain ?? 0.012, e.foot.h ?? 60, Math.floor(s.t * 24 + 1e-3) % 64); g.uniform2f(out.u.uRes, W, H); g.drawArrays(g.TRIANGLES, 0, 3); g.finish();
    },
  };
}
