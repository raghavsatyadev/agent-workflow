// The renderer of the "flatpack" look: a seamless product studio with matt and satin parts, drawn in WebGL2. Loaded before voice-flatpack.js.
// All parts lie in one buffer; where they are and what they are made of is one small texture (FP_TX texels a part). A picture is the mean of P passes; every pass
// has its own point of the key light, direction of the dome, lens point, pixel offset and moment of the shutter: soft shadows, contact shade, depth of field,
// smooth edges and motion blur come from one loop. Part 0 is the floor: it has the colour of the backdrop, takes shadows and mirrors a little.
const FP_TX = 9;
const FP_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform sampler2D uParts; vec4 px(int i, int k){ return texelFetch(uParts,ivec2(k,i),0); }`;
const FP_VS = `${FP_HEAD}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT;
uniform mat4 uVP; uniform vec2 uJit; uniform vec4 uMir; out vec3 vP, vN, vO; flat out int vI; invariant gl_Position;
void main(){ int i=int(aT.y+.5); vec4 a=px(i,0),b=px(i,1),c=px(i,2); mat3 R=mat3(a.xyz,vec3(a.w,b.xy),vec3(b.zw,c.x)); vec3 T=c.yzw;
  vP=R*aP+T; vN=mat3(cross(R[1],R[2]),cross(R[2],R[0]),cross(R[0],R[1]))*aN; vO=aP; vI=i; vec3 q=vP; if(uMir.x>0.){ q.y=-q.y; q.xz+=uMir.yz*max(0.,vP.y); }
  gl_Position=uVP*vec4(q,1); gl_Position.xy+=uJit*gl_Position.w; }`;
// Depth only. uCast: 1 for shadows (letters and light cast none), 2 for the mirror picture.
const FP_CUT = `${FP_HEAD}
in vec3 vP, vO; flat in int vI; uniform sampler2D uType; uniform float uCast;
void main(){ vec4 B=px(vI,4); float k=B.y; if(uCast>.5&&(k>4.5||(k>2.5&&k<3.5))) discard; if(uCast>1.5&&vP.y<.05) discard;
  if(k>.5&&k<2.5||k>4.5){ vec4 U=px(vI,5), C=px(vI,6), D=px(vI,7); vec2 uv=vec2(vO.x/C.w+.5,.5-vO.y/D.w);
    if(k>4.5){ if(texture(uType,U.xy+uv*U.zw).r<.5) discard; }
    else { vec2 e=abs(uv-.5)*vec2(1.,D.w/C.w)-(vec2(.5,.5*D.w/C.w)-D.x); if(length(max(e,0.))+min(max(e.x,e.y),0.)>D.x) discard; } } }`;
const FP_BACK = `
uniform vec3 uLo, uHi, uGlow; uniform vec4 uGlowP; uniform vec2 uRes;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 back(vec2 f){ vec2 u=f/uRes; vec2 d=(u-uGlowP.xy)*vec2(uRes.x/uRes.y,1.); return mix(uLo,uHi,smoothstep(0.,1.,u.y))+uGlow*exp(-dot(d,d)/uGlowP.z); }`;
const FP_FS = `${FP_HEAD}
in vec3 vP, vN, vO; flat in int vI; out vec4 o;
uniform vec3 uEye; uniform float uWeight, uSeed; uniform vec4 uMir;
uniform sampler2DShadow uSh0, uSh1; uniform mat4 uL0, uL1; uniform vec3 uD0, uC0, uD1, uC1, uSoft, uShade, uBounce, uRim, uRimD;
uniform vec3 uEnvLo, uEnvHi; uniform vec4 uBoxD[3], uBoxC[3]; uniform sampler2DArray uPics; uniform sampler2D uType;
${FP_BACK}
float shade(sampler2DShadow s, mat4 L, vec3 P, vec3 n, vec3 d, float rad, float a){ float k=1.-max(0.,dot(n,d)); vec3 q=(L*vec4(P+n*(.03+uSoft.z*k)+d*.04,1)).xyz*.5+.5; if(any(lessThan(q,vec3(0)))||any(greaterThan(q,vec3(1)))) return 1.; float v=0.;
  for(int i=0;i<6;i++){ float t=a+float(i)*2.39996, r=rad*sqrt((float(i)+.5)/6.); v+=texture(s,vec3(q.xy+vec2(cos(t),sin(t))*r,q.z)); } return v/6.; }
// What a surface mirrors: a grey room with three rectangular soft boxes (w of uBoxD: half height, w of uBoxC: half width, both as tangents).
vec3 room(vec3 R, float rough, float s0, float s1){ vec3 c=mix(uEnvLo,uEnvHi,smoothstep(-.4,.9,R.y))*mix(.35,1.,s1); float f=.05+rough*1.3;
  for(int i=0;i<3;i++){ vec3 d=uBoxD[i].xyz; float z=dot(R,d); if(z<=.05) continue; vec3 x=normalize(cross(vec3(0,1,0),d)), y=cross(d,x); vec2 p=abs(vec2(dot(R,x),dot(R,y))/z), h=vec2(uBoxC[i].w,uBoxD[i].w); vec2 k=smoothstep(h+f,h-f*.6,p); float a=h.x*h.y/((h.x+rough*.8)*(h.y+rough*.8)); c+=uBoxC[i].rgb*k.x*k.y*a*(i==0?s0:mix(.5,1.,s1)); } return c; }
void main(){
  vec4 A=px(vI,3), B=px(vI,4); vec3 V=normalize(uEye-vP), N=normalize(vN); if(dot(N,V)<0.) N=-N; float kind=B.y, a=6.2832*fract(hash(gl_FragCoord.xy)+uSeed); vec3 base=A.rgb, col; float lum=B.x, rough=A.w, metal=B.z, gloss=B.w;
  if(kind>2.5&&kind<3.5) col=base*lum;
  else {
    float s0=shade(uSh0,uL0,vP,N,uD0,uSoft.x,a), s1=shade(uSh1,uL1,vP,N,uD1,uSoft.y,a+2.);
    if(kind>3.5){ float g0=uD0.y*dot(uC0,vec3(.333)), g1=uD1.y*dot(uC1,vec3(.333)), k=(g0*s0+g1*s1)/(g0+g1); if(kind<4.5) col=back(gl_FragCoord.xy)*mix(uShade,vec3(1),k); else col=base*mix(.55,1.,k)+base*lum; }
    else {
      if(kind>.5){ vec4 U=px(vI,5), C=px(vI,6), D=px(vI,7), I=px(vI,8); vec2 uv=vec2(vO.x/C.w+.5,.5-vO.y/D.w), t=U.xy+uv*U.zw, gx=dFdx(t), gy=dFdy(t);
        if(kind<1.5){ base=textureGrad(uPics,vec3(t,C.x),gx*.7,gy*.7).rgb; if(C.y>=0.&&C.z>0.){ float l=length((uv-D.yz)*vec2(1.,D.w/C.w)); base=mix(base,textureGrad(uPics,vec3(t,C.y),gx*.7,gy*.7).rgb,smoothstep(C.z,C.z-I.w,l)); } }
        else base=mix(base,I.rgb,smoothstep(.42,.58,texture(uType,t).r)); }
      float nl=dot(N,uD0); vec3 c=uC0*max(0.,nl)*s0+uC1*max(0.,dot(N,uD1)*.9+.1)*s1+uBounce*(.5-.5*N.y)*mix(.4,1.,s1);
      float nv=max(0.,dot(N,V)), F=.04+.96*pow(1.-nv,5.)*(1.-rough*.75); vec3 R=reflect(-V,N), e=room(R,rough,s0,s1);
      col=base*c*(1.-metal)+e*mix(vec3(F),base*(.85+.15*F),metal)*gloss+uRim*pow(1.-nv,2.5)*max(0.,dot(N,uRimD)*.7+.3)*gloss;
      if(kind>.5&&kind<1.5) col=base*mix(c,vec3(1),lum)+e*F*gloss*.35; else col+=base*lum; } }
  if(uMir.x>0.){ float k=uMir.x*exp(-max(0.,vP.y)*uMir.w); o=vec4((col-back(gl_FragCoord.xy))*k*uWeight,0); return; }
  o=vec4(col*uWeight,uWeight); }`;
const FP_SKY = `#version 300 es
precision highp float; precision highp sampler2D; out vec4 o; uniform float uWeight; ${FP_BACK}
void main(){ gl_FragDepth=1.; o=vec4(back(gl_FragCoord.xy)*uWeight,uWeight); }`;
const FP_OUT = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D uSum; uniform vec4 uPost; out vec4 o; ${FP_BACK}
vec3 soft(vec2 u, float l){ vec2 s=vec2(1)/vec2(textureSize(uSum,int(l))); vec3 c=vec3(0); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) c+=textureLod(uSum,u+vec2(i,j)*s*.9,l).rgb*(i==0?2.:1.)*(j==0?2.:1.); return c/16.; }
void main(){ vec2 u=gl_FragCoord.xy/uRes; vec3 c=max(vec3(0),texelFetch(uSum,ivec2(gl_FragCoord.xy),0).rgb); if(uPost.y>0.) c+=(max(vec3(0),soft(u,4.)-uPost.w)+max(vec3(0),soft(u,6.)-uPost.w))*uPost.y; c*=uPost.x;
  float m=max(c.r,max(c.g,c.b)); if(m>.88) c*=(.88+.12*(1.-exp(-(m-.88)/.12)))/m;
  c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); o=vec4(c+(hash(gl_FragCoord.xy+.5)-.5)/255.,1); }`;

// mesh: { v (8 numbers a point), i, floor: number of indices of the floor, which come first }, n parts, pics drawn to pw x ph, type: canvas with the letters.
function flatpackGL(cv, mesh, n, pics, [pw, ph], type, SH = 2048) {
  const g = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!g || !g.getExtension('EXT_color_buffer_float')) throw Error('look "flatpack" needs WebGL2 with float targets'); g.getExtension('EXT_float_blend'); g.getExtension('OES_texture_float_linear');
  const prog = (vs, fs) => { const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(h)); g.attachShader(p, h); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const m = g.getActiveUniform(p, i).name.replace('[0]', ''); u[m] = g.getUniformLocation(p, m); } return { p, u }; };
  const FULL = '#version 300 es\nvoid main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,1,1); }', W = cv.width, H = cv.height;
  const main = prog(FP_VS, FP_FS), cut = prog(FP_VS, FP_CUT), sky = prog(FULL, FP_SKY), out = prog(FULL, FP_OUT), aniso = g.getExtension('EXT_texture_filter_anisotropic');
  const empty = g.createVertexArray(), va = g.createVertexArray(); g.bindVertexArray(va); const vb = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, mesh.v, g.STATIC_DRAW); const ib = g.createBuffer(); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, mesh.i, g.STATIC_DRAW);
  [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([k, s, o]) => { g.enableVertexAttribArray(k); g.vertexAttribPointer(k, s, g.FLOAT, false, 32, o); });
  const tex = (unit, kind, set) => { const t = g.createTexture(); g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(kind, t); set(kind); return t; }, par = (k, o) => { for (const [a, b] of Object.entries(o)) g.texParameteri(k, g['TEXTURE_' + a], g[b] ?? b); }, edge = { WRAP_S: 'CLAMP_TO_EDGE', WRAP_T: 'CLAMP_TO_EDGE' }, near = { MIN_FILTER: 'NEAREST', MAG_FILTER: 'NEAREST', ...edge }, lin = { MIN_FILTER: 'LINEAR_MIPMAP_LINEAR', MAG_FILTER: 'LINEAR', ...edge };
  const parts = tex(0, g.TEXTURE_2D, (k) => { g.texStorage2D(k, 1, g.RGBA32F, FP_TX, n); par(k, near); });
  const maps = [1, 2].map((u) => { const t = tex(u, g.TEXTURE_2D, (k) => { g.texStorage2D(k, 1, g.DEPTH_COMPONENT24, SH, SH); par(k, { MIN_FILTER: 'LINEAR', MAG_FILTER: 'LINEAR', ...edge, COMPARE_MODE: 'COMPARE_REF_TO_TEXTURE', COMPARE_FUNC: 'LEQUAL' }); }), f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, t, 0); g.drawBuffers([g.NONE]); return f; });
  tex(3, g.TEXTURE_2D_ARRAY, (k) => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = pw; c.height = ph; g.texStorage3D(k, 1 + Math.floor(Math.log2(Math.max(pw, ph))), g.SRGB8_ALPHA8, pw, ph, Math.max(1, pics.length)); x.imageSmoothingQuality = 'high'; pics.forEach((im, i) => { x.fillStyle = '#fff'; x.fillRect(0, 0, pw, ph); x.drawImage(im, 0, 0, pw, ph); g.texSubImage3D(k, 0, 0, 0, i, pw, ph, 1, g.RGBA, g.UNSIGNED_BYTE, c); }); g.generateMipmap(k); par(k, lin); if (aniso) g.texParameteri(k, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 16); });
  tex(4, g.TEXTURE_2D, (k) => { g.texImage2D(k, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, type); g.generateMipmap(k); par(k, lin); if (aniso) g.texParameteri(k, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 16); });
  const sum = tex(5, g.TEXTURE_2D, (k) => { g.texStorage2D(k, 8, g.RGBA16F, W, H); par(k, lin); }), depth = g.createRenderbuffer(), fb = g.createFramebuffer(); g.bindRenderbuffer(g.RENDERBUFFER, depth); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH24_STENCIL8, W, H); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, sum, 0); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_STENCIL_ATTACHMENT, g.RENDERBUFFER, depth);
  const R1 = (i, a, s) => (s + i * a) % 1, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nz = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // Everything within "r" cm of the point c, seen from the direction d. Moves in whole texels, so shadows do not crawl under a moving camera.
  const light = (d, c, r) => { const x = nz(X(Math.abs(d[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0], d)), y = X(d, x), q = (2 * r) / SH, cx = Math.round(dot(c, x) / q) * q, cy = Math.round(dot(c, y) / q) * q, D = 260, k = 1 / r; return [x[0] * k, y[0] * k, -d[0] / D, 0, x[1] * k, y[1] * k, -d[1] / D, 0, x[2] * k, y[2] * k, -d[2] / D, 0, -cx * k, -cy * k, dot(c, d) / D, 1]; };
  const nf = mesh.floor, nr = mesh.i.length - nf, floor = () => g.drawElements(g.TRIANGLES, nf, g.UNSIGNED_INT, 0), rest = () => g.drawElements(g.TRIANGLES, nr, g.UNSIGNED_INT, nf * 4);
  return {
    // s: { data(k), cam(k), env, P, S }: k is the moment of the shutter, -0.5 to 0.5; the parts are placed S times a picture.
    render(s) {
      const { env: e, P } = s, N3 = (u, v) => g.uniform3fv(u, v), S = s.S ?? 1; let slot = -1;
      const back = (v) => { N3(v.uLo, e.back.lo); N3(v.uHi, e.back.hi); N3(v.uGlow, e.back.glow ?? [0, 0, 0]); g.uniform4f(v.uGlowP, ...(e.back.at ?? [0.5, 0.5]), e.back.width ?? 0.3, 0); g.uniform2f(v.uRes, W, H); };
      g.bindFramebuffer(g.FRAMEBUFFER, fb); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.depthFunc(g.LEQUAL); g.clearStencil(0);
      const kd = nz(e.key.dir), kx = nz(X([0, 1, 0], kd)), ky = X(kd, kx), order = Array.from({ length: P }, (_, k) => k);
      for (const k of order) {
        const sl = Math.min(S - 1, Math.floor((k * S) / P)); if (sl !== slot) { slot = sl; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, parts); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, FP_TX, n, g.RGBA, g.FLOAT, s.data((sl + 0.5) / S - 0.5)); }
        const c = s.cam((k + 0.5) / P - 0.5), j7 = (k * 7) % P, a = 6.2832 * R1(k, 0.6180339887, 0.2), r = Math.sqrt((j7 + 0.5) / P) * Math.tan(rad(e.key.size)), D0 = nz(kd.map((v, i) => v + (kx[i] * Math.cos(a) + ky[i] * Math.sin(a)) * r));
        const u1 = R1(k, 0.7548776662, 0.5), u2 = (((k * 5) % P) + 0.5) / P, y1 = 0.06 + 0.94 * u2, r1 = Math.sqrt(1 - y1 * y1), D1 = [Math.cos(6.2832 * u1) * r1, y1, Math.sin(6.2832 * u1) * r1], C1 = e.dome.lo.map((v, i) => 2 * mix(v, e.dome.hi[i], Math.pow(y1, 0.7)));
        const L0 = light(D0, c.at, c.reach), L1 = light(D1, c.at, c.reach);
        g.bindVertexArray(va); g.disable(g.BLEND); g.enable(g.DEPTH_TEST); g.disable(g.STENCIL_TEST); g.depthMask(true); g.viewport(0, 0, SH, SH); g.useProgram(cut.p); const q = cut.u; g.uniform1i(q.uParts, 0); g.uniform1i(q.uType, 4); g.uniform2f(q.uJit, 0, 0); g.uniform4f(q.uMir, 0, 0, 0, 0); g.uniform1f(q.uCast, 1); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1.5, 2); g.colorMask(false, false, false, false);
        for (let j = 0; j < 2; j++) { g.bindFramebuffer(g.FRAMEBUFFER, maps[j]); g.clear(g.DEPTH_BUFFER_BIT); g.uniformMatrix4fv(q.uVP, false, j ? L1 : L0); rest(); }
        g.disable(g.POLYGON_OFFSET_FILL); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.viewport(0, 0, W, H); g.clear(g.DEPTH_BUFFER_BIT | g.STENCIL_BUFFER_BIT);
        // The lens: a point on a disc that looks at the plane of focus; "shift" moves the picture on the film without turning the camera.
        const la = 6.2832 * R1(k, 0.8191725134, 0.13), lr = Math.sqrt((((k * 11) % P) + 0.5) / P) * c.ap, ox = Math.cos(la) * lr, oy = Math.sin(la) * lr, eye = c.eye.map((v, i) => v + c.x[i] * ox + c.y[i] * oy), T = c.tan, as = W / H, zn = 2, zf = 1500, F = c.focus, jx = (2 * (R1(k, 0.7548776662, 0.5) - 0.5)) / W, jy = (2 * (R1(k, 0.569840291, 0.5) - 0.5)) / H;
        const row = (v, w) => [v[0] * w, v[1] * w, v[2] * w, -dot(v, eye) * w], rx = row(c.x, 1 / (T * as)), ry = row(c.y, 1 / T), rz = row(c.z, 1), px = ox / (F * T * as) + c.shift[0], py = oy / (F * T) + c.shift[1], z1 = -(zf + zn) / (zf - zn), z2 = (-2 * zf * zn) / (zf - zn);
        const VP = []; for (let j = 0; j < 4; j++) VP.push(rx[j] - rz[j] * px, ry[j] - rz[j] * py, rz[j] * z1 + (j === 3 ? z2 : 0), -rz[j]);
        g.useProgram(main.p); const u = main.u; g.uniform1i(u.uParts, 0); g.uniform1i(u.uSh0, 1); g.uniform1i(u.uSh1, 2); g.uniform1i(u.uPics, 3); g.uniform1i(u.uType, 4); g.uniformMatrix4fv(u.uVP, false, VP); g.uniform2f(u.uJit, jx, jy); g.uniform1f(u.uWeight, 1 / P); g.uniform1f(u.uSeed, R1(k, 0.6180339887, 0.4)); back(u);
        N3(u.uEye, eye); g.uniformMatrix4fv(u.uL0, false, L0); g.uniformMatrix4fv(u.uL1, false, L1); N3(u.uD0, D0); N3(u.uD1, D1); N3(u.uC0, e.key.color); N3(u.uC1, C1); N3(u.uBounce, e.bounce); N3(u.uShade, e.shade); N3(u.uRim, e.rim?.color ?? [0, 0, 0]); N3(u.uRimD, nz(e.rim?.dir ?? [0, 1, -1])); g.uniform3f(u.uSoft, 0.25 / (2 * c.reach), 1.4 / (2 * c.reach), (4 * c.reach) / SH + 0.05);
        N3(u.uEnvLo, e.room.lo); N3(u.uEnvHi, e.room.hi); g.uniform4fv(u.uBoxD, e.room.boxes.flatMap((b) => [...nz(b.dir), b.h])); g.uniform4fv(u.uBoxC, e.room.boxes.flatMap((b) => [...b.color, b.w]));
        const M = e.mirror, sh = [(R1(k, 0.7548776662, 0.1) - 0.5) * M.blur, (R1(k, 0.569840291, 0.3) - 0.5) * M.blur];
        // First the depth, so that only the nearest part adds its light; then the light; the last round draws the parts again upside down, where the floor is seen.
        for (const m of M.k > 0 ? [0, 1] : [0]) {
          const mir = [m * M.k, sh[0], sh[1], M.fade];
          if (m) { g.depthMask(true); g.clear(g.DEPTH_BUFFER_BIT); g.enable(g.STENCIL_TEST); g.stencilFunc(g.EQUAL, 1, 255); g.stencilOp(g.KEEP, g.KEEP, g.KEEP); }
          g.useProgram(cut.p); g.uniform1f(q.uCast, m * 2); g.uniform4f(q.uMir, ...mir); g.uniformMatrix4fv(q.uVP, false, VP); g.uniform2f(q.uJit, jx, jy); g.colorMask(false, false, false, false); g.disable(g.BLEND); g.depthMask(true); g.bindVertexArray(va); rest();
          if (!m) { g.enable(g.STENCIL_TEST); g.stencilFunc(g.ALWAYS, 1, 255); g.stencilOp(g.KEEP, g.KEEP, g.REPLACE); floor(); g.disable(g.STENCIL_TEST); }
          g.colorMask(true, true, true, true); g.useProgram(main.p); g.uniform4f(u.uMir, ...mir); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.depthMask(false); g.depthFunc(g.EQUAL); rest(); if (!m) floor(); g.depthFunc(g.LEQUAL);
          if (!m) { g.useProgram(sky.p); g.bindVertexArray(empty); back(sky.u); g.uniform1f(sky.u.uWeight, 1 / P); g.drawArrays(g.TRIANGLES, 0, 3); }
        }
        g.disable(g.STENCIL_TEST); g.depthMask(true);
      }
      g.disable(g.BLEND); g.disable(g.DEPTH_TEST); g.bindFramebuffer(g.FRAMEBUFFER, null); g.activeTexture(g.TEXTURE5); g.generateMipmap(g.TEXTURE_2D); g.bindVertexArray(empty); g.useProgram(out.p); g.uniform1i(out.u.uSum, 5); g.uniform4f(out.u.uPost, e.exposure ?? 1, e.bloom ?? 0, 0, e.bloomFrom ?? 0.9); g.uniform2f(out.u.uRes, W, H); g.drawArrays(g.TRIANGLES, 0, 3); g.finish();
    },
  };
}
