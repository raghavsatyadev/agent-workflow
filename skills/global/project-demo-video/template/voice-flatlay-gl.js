// The renderer of the "flatlay" look: a table seen from straight above in window light, lamp light or film light, drawn in WebGL2. Loaded before voice-flatlay.js.
// Built like voice-flatpack-gl.js: one buffer of parts, one small texture that says where they are and what they are made of (FP_TX texels a part), and a picture that
// is the mean of P passes, each with its own point of the lights, lens point and moment of the shutter. New here: things made of tile, wood, dough, linen, smoke, glass,
// popcorn and moving film; the shadow of a window on the table; two small lamps; thin things (smoke, glass) as a share of the passes.
// Texels: 0-2 place, 3 colour + rough, 4 lum kind metal gloss, 5 view of a sheet, 6 layer alpha k width, 7 corner q s height, 8 second colour + m.
const FL_NOISE = `
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float noise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return .55*noise(p)+.3*noise(p*2.1+7.)+.15*noise(p*4.3+3.); }`;
// Does this pass show this point of a sheet, a puff of smoke or a pane of glass? The same answer for depth and colour.
const FL_HOLE = `
bool hole(int i, vec3 O, vec2 f, float seed){ vec4 B=px(i,4); float k=B.y; if(k<.5||(k>1.5&&k<8.5)||k>11.5) return false; vec4 C=px(i,6), D=px(i,7); vec2 uv=vec2(O.x/C.w+.5,.5-O.y/D.w); float a=C.y;
  if(k<1.5){ vec2 e=abs(uv-.5)*vec2(C.w,D.w)-(vec2(C.w,D.w)*.5-D.x); if(length(max(e,0.))+min(max(e.x,e.y),0.)>D.x) return true; }
  else if(k<9.5){ vec2 q=(uv-.5)*2.; float r=length(q)+.55*(fbm(vec3(q*2.2,D.y))-.5); a*=smoothstep(1.,.15,r); }
  if(a>=1.) return false; return a<fract(52.9829189*fract(dot(f+float(i)*5.6,vec2(.06711056,.00583715)))+seed)+1e-4; }`;
const FL_CUT = `${FP_HEAD}${FL_NOISE}${FL_HOLE}
in vec3 vP, vO; flat in int vI; uniform float uCast, uSeed;
void main(){ float k=px(vI,4).y; if(uCast>.5&&(k>8.5&&k<9.5||k>10.5&&k<11.5||px(vI,8).w>8.)) discard; if(hole(vI,vO,gl_FragCoord.xy,uSeed)) discard; }`;
const FL_FS = `${FP_HEAD}${FL_NOISE}${FL_HOLE}
in vec3 vP, vN, vO; flat in int vI; out vec4 o;
uniform vec3 uEye; uniform float uWeight, uSeed;
uniform sampler2DShadow uSh0, uSh1; uniform mat4 uL0, uL1; uniform vec3 uD0, uC0, uD1, uC1, uSoft, uBounce;
uniform vec3 uEnvLo, uEnvHi; uniform vec4 uBoxD[3], uBoxC[3], uPt[2], uPc[2], uWin, uPool, uFilm[4]; uniform sampler2DArray uPics;
float shade(sampler2DShadow s, mat4 L, vec3 P, vec3 n, vec3 d, float rad, float a){ float k=1.-max(0.,dot(n,d)); vec3 q=(L*vec4(P+n*(.03+uSoft.z*k)+d*.04,1)).xyz*.5+.5; if(any(lessThan(q,vec3(0)))||any(greaterThan(q,vec3(1)))) return 1.; float v=0.;
  for(int i=0;i<6;i++){ float t=a+float(i)*2.39996, r=rad*sqrt((float(i)+.5)/6.); v+=texture(s,vec3(q.xy+vec2(cos(t),sin(t))*r,q.z)); } return v/6.; }
vec3 room(vec3 R, float rough, float s0, float s1){ vec3 c=mix(uEnvLo,uEnvHi,smoothstep(-.4,.9,R.y))*mix(.35,1.,s1); float f=.04+rough*1.1;
  for(int i=0;i<3;i++){ vec3 d=uBoxD[i].xyz; float z=dot(R,d); if(z<=.05) continue; vec3 x=normalize(cross(vec3(0,0,1),d)), y=cross(d,x); vec2 p=abs(vec2(dot(R,x),dot(R,y))/z), h=vec2(uBoxC[i].w,uBoxD[i].w); vec2 k=smoothstep(h+f,h-f*.6,p); float a=h.x*h.y/((h.x+rough*.8)*(h.y+rough*.8)); c+=uBoxC[i].rgb*k.x*k.y*a*(i==0?mix(.25,1.,s0):mix(.5,1.,s1)); } return c; }
// The window: where a ray to the sun meets the wall, 90 cm above the table. Panes with bars, a plant that moves a little.
float window(vec3 P){ float g=1.; if(uWin.x>0.){ vec2 q=P.xz+uD0.xz*((90.-P.y)/uD0.y); float c=cos(uWin.w), s=sin(uWin.w); q=mat2(c,s,-s,c)*q; q.x=mod(q.x+uWin.z,118.)-59.; q.y=mod(q.y+34.,140.)-70.; vec2 a=abs(q); float e=1.6;
    float pane=smoothstep(47.,47.-e*2.,a.x)*smoothstep(39.,39.-e*2.,a.y); vec2 b=abs(vec2(mod(q.x+47.,31.4)-15.7,mod(q.y+39.,39.)-19.5)); pane*=smoothstep(15.7-1.5,15.7-1.5-e,b.x)*smoothstep(19.5-1.5,19.5-1.5-e,b.y);
    float leaf=0.; for(int i=0;i<7;i++){ float f=float(i); vec2 m=vec2(-50.+f*3.6+sin(uWin.y*.7+f)*1.1,34.-f*9.3+cos(uWin.y*.6+f*1.7)*1.); float t=.5+f*1.3+sin(uWin.y*.8+f)*.08; vec2 z=mat2(cos(t),sin(t),-sin(t),cos(t))*(q-m); z=abs(vec2(z.x-7.,z.y)); leaf=max(leaf,smoothstep(1.12,.8,z.x*z.x/81.+z.y/(3.4*(1.05-z.x/9.5)+.01)*.98)); }
    g=pane*(1.-.8*leaf); g=mix(1.,g,uWin.x); }
  if(uPool.z>0.){ float d=length(P.xz-uPool.xy)/uPool.z; g*=mix(1.,smoothstep(1.25,.1,d),uPool.w); } return g; }
vec2 turn(vec2 p, vec2 c, float r, float a){ vec2 d=p-c; float t=a*exp(-dot(d,d)/(r*r)); float s=sin(t), k=cos(t); return c+mat2(k,-s,s,k)*d; }
void main(){
  if(hole(vI,vO,gl_FragCoord.xy,uSeed)) discard;
  vec4 A=px(vI,3), B=px(vI,4), C=px(vI,6), D=px(vI,7), I=px(vI,8); vec3 V=normalize(uEye-vP), N=normalize(vN); if(dot(N,V)<0.) N=-N; float kind=B.y, a=6.2832*fract(hash(gl_FragCoord.xy)+uSeed); vec3 base=A.rgb, col; float lum=B.x, rough=A.w, metal=B.z, gloss=B.w;
  if(kind>.5&&kind<1.5){ vec2 uv=vec2(vO.x/C.w+.5,.5-vO.y/D.w), t=px(vI,5).xy+uv*px(vI,5).zw; base=textureGrad(uPics,vec3(t,C.x),dFdx(t)*.7,dFdy(t)*.7).rgb*A.rgb; if(I.w<8.) base*=.975+.05*fbm(vec3(vO.xy*3.,D.y)); }
  else if(kind>3.5&&kind<4.5){                                                                                     // Glazed tiles, set by hand: every one leans and is coloured a little differently.
    const float T=11.6; vec2 q=vP.xz/T+vec2(.5,.32), id=floor(q), f=(fract(q)-.5)*T; float r1=hash(id+3.1), r2=hash(id+9.7), r3=hash(id+17.3); vec2 wob=vec2(noise(vec3(vP.xz*.16,1.)),noise(vec3(vP.xz*.16,8.)))-.5, fine=vec2(noise(vec3(vP.xz*.75,2.)),noise(vec3(vP.xz*.75,5.)))-.5;
    vec2 e=abs(f)-(T*.5-.46); float d=length(max(e,0.))+min(max(e.x,e.y),0.)-.26, g=smoothstep(-.02,.05,d), lip=smoothstep(-.42,.02,d);
    base*=.90+.16*r1+.05*wob.x; base=mix(base,base*vec3(.93,1.0,1.05),r2); base=mix(base,I.rgb,g); vec2 b=sign(f)*step(e.yx,e.xy); N=normalize(vec3((r2-.5)*.05+wob.x*.10+fine.x*.035+b.x*lip*(1.-g)*.5,1.,(r3-.5)*.05+wob.y*.10+fine.y*.035+b.y*lip*(1.-g)*.5)); rough=mix(rough,.95,g); gloss=mix(gloss,.05,g); }
  else if(kind>5.5&&kind<6.5){ vec3 p=vO*vec3(.09,1.1,1.1)+D.y; float w=fbm(p*1.2)*5.+vO.z*.7*D.z+vO.x*.03, r=fract(w), l=smoothstep(0.,.5,r)*smoothstep(1.,.72,r); base=mix(I.rgb,base,.35+.65*l); base*=.86+.28*noise(vO*vec3(.8,14.,14.)+D.y); rough+=.1*(1.-l); }
  else if(kind>6.5&&kind<7.5){                                                                                     // Dough: a ribbon of the second colour, turned under again and again. C.y: folds, D.x: radius.
    vec2 p=vO.xz/D.x; float k=C.y; for(int i=7;i>=0;i--){ float f=float(i), u=clamp(k-f,0.,1.); if(u<=0.) continue; float w=f*2.4+D.y; p=turn(p,vec2(cos(w),sin(w))*.42,.52,-u*2.5); p=turn(p,vec2(0.),1.1,-u*.5); }
    float d=abs(p.x*.8-.30+.16*sin(p.y*3.+1.))-.23*C.z, wd=fwidth(d)+.012, m=smoothstep(wd,-wd,d); float h=.5+.5*sin(d*16.); base=mix(base,I.rgb,m*.93); base*=.93+.1*h; vec2 gr=vec2(dFdx(d),dFdy(d)); N=normalize(N+vec3(gr.x,0.,-gr.y)/(length(gr)+1e-4)*cos(d*16.)*.16+vec3(noise(vO*.5)-.5,0.,noise(vO*.5+9.)-.5)*.2); }
  else if(kind>7.5&&kind<8.5){ float s=abs(fract(vO.x/D.y)-.5)*D.y; float st=max(smoothstep(.62,.5,abs(s-1.7)),smoothstep(.2,.1,abs(s-.55))); base=mix(base,I.rgb,st); vec2 w=vO.xz*6.2832*2.6; float wv=sin(w.x)*sin(w.y); base*=.93+.07*wv; N=normalize(N+vec3(cos(w.x)*sin(w.y),0.,sin(w.x)*cos(w.y))*.07); }
  else if(kind>11.5&&kind<12.5){ float s=smoothstep(.80,.84,noise(vO*3.3+D.y))*step(.35,noise(vO*.9+4.)); base=mix(base,I.rgb,s); }
  else if(kind>12.5&&kind<13.5){ float n1=fbm(vO*D.x+D.y), n2=fbm(vO*D.x*2.3); base=mix(base,I.rgb,smoothstep(.5,.78,n1)*D.z); base*=.82+.32*n2; vec3 e=vec3(.05/D.x*3.,0,0); N=normalize(N-I.w*vec3(fbm((vO+e.xyy)*D.x*1.6)-fbm((vO-e.xyy)*D.x*1.6),fbm((vO+e.yxy)*D.x*1.6)-fbm((vO-e.yxy)*D.x*1.6),fbm((vO+e.yyx)*D.x*1.6)-fbm((vO-e.yyx)*D.x*1.6))*4.); }
  if(kind>9.5&&kind<10.5){                                                                                        // Film light: a soft picture out of focus. uFilm: sky, ground, sun (xy) + size, colour of the sun.
    vec2 u=vec2(vO.x/C.w,vO.y/D.w)+.5; vec3 c=mix(uFilm[0].rgb*.62,uFilm[0].rgb*1.15,smoothstep(.95,.35,u.y)); vec2 z=(u-uFilm[2].xy)*vec2(C.w/D.w,1.); c+=uFilm[3].rgb*.30*exp(-pow((u.y-.36)/.21,2.)); c+=uFilm[3].rgb*(smoothstep(uFilm[2].z*1.5,uFilm[2].z*.4,length(z))+.42*exp(-dot(z,z)/(uFilm[2].z*uFilm[2].z*9.)));
    float h1=.40+.09*sin(u.x*5.+uFilm[2].w)+.05*sin(u.x*11.+uFilm[2].w*1.6), h2=.22+.07*sin(u.x*7.-uFilm[2].w*1.7+2.); c=mix(c,mix(uFilm[0].rgb,uFilm[1].rgb,.62),smoothstep(h1+.05,h1-.06,u.y)); c=mix(c,uFilm[1].rgb*.75,smoothstep(h2+.05,h2-.06,u.y));
    float s0=shade(uSh1,uL1,vP,N,uD1,uSoft.y,a+2.); o=vec4((mix(base*(uC0*.55*s0+uC1*.5),c,lum)*uWeight),uWeight); return; }
  if(kind>8.5&&kind<9.5){ vec3 c=base*(uC0*.16+uC1*.42+lum); o=vec4(c*uWeight,uWeight); return; }
  float s0=shade(uSh0,uL0,vP,N,uD0,uSoft.x,a)*window(vP), s1=shade(uSh1,uL1,vP,N,uD1,uSoft.y,a+2.);
  vec3 c=uC0*max(0.,dot(N,uD0))*s0+uC1*max(0.,dot(N,uD1)*.9+.1)*s1+uBounce*(.5-.5*N.y)*mix(.4,1.,s1);
  for(int i=0;i<2;i++){ vec3 d=uPt[i].xyz-vP; float l=length(d); d/=l; c+=uPc[i].rgb*max(0.,dot(N,d)*.8+.2)*mix(.3,1.,s1)/(1.+l*l/(uPt[i].w*uPt[i].w)); }
  float nv=max(0.,dot(N,V)), F=.04+.96*pow(1.-nv,5.)*(1.-rough*.75); vec3 R=reflect(-V,N), e=room(R,rough,s0,s1);
  if(kind>.5&&kind<1.5) col=base*mix(c,vec3(1),lum)+e*F*gloss*.35; else { col=base*c*(1.-metal)+e*mix(vec3(F),base*(.85+.15*F),metal)*gloss+base*lum; if(kind>12.5&&kind<13.5) col+=base*c*.12; }
  o=vec4(col*uWeight,uWeight); }`;
const FL_OUT = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D uSum; uniform vec4 uPost; uniform vec2 uRes; out vec4 o; ${FL_NOISE}
vec3 soft(vec2 u, float l){ vec2 s=vec2(1)/vec2(textureSize(uSum,int(l))); vec3 c=vec3(0); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) c+=textureLod(uSum,u+vec2(i,j)*s*.9,l).rgb*(i==0?2.:1.)*(j==0?2.:1.); return c/16.; }
void main(){ vec2 u=gl_FragCoord.xy/uRes; vec3 c=max(vec3(0),texelFetch(uSum,ivec2(gl_FragCoord.xy),0).rgb); if(uPost.y>0.) c+=(max(vec3(0),soft(u,4.)-uPost.w)+max(vec3(0),soft(u,6.)-uPost.w))*uPost.y;
  vec2 q=(u-.5)*vec2(1.,.9); c*=uPost.x*(1.-uPost.z*smoothstep(.1,.62,dot(q,q)*1.6));
  float m=max(c.r,max(c.g,c.b)); if(m>.8) c*=(.8+.2*(1.-exp(-(m-.8)/.2)))/m;
  c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); o=vec4(c+(hash(gl_FragCoord.xy+.5)-.5)/255.,1); }`;

// mesh: { v (8 numbers a point), i }, n parts, sheets: canvases of one size (px x px).
function flatlayGL(cv, mesh, n, sheets, px, SH = 2048) {
  const g = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!g || !g.getExtension('EXT_color_buffer_float')) throw Error('look "flatlay" needs WebGL2 with float targets'); g.getExtension('EXT_float_blend'); g.getExtension('OES_texture_float_linear');
  const prog = (vs, fs) => { const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(h)); g.attachShader(p, h); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const m = g.getActiveUniform(p, i).name.replace('[0]', ''); u[m] = g.getUniformLocation(p, m); } return { p, u }; };
  const FULL = '#version 300 es\nvoid main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,1,1); }', W = cv.width, H = cv.height;
  const main = prog(FP_VS, FL_FS), cut = prog(FP_VS, FL_CUT), out = prog(FULL, FL_OUT), aniso = g.getExtension('EXT_texture_filter_anisotropic');
  const empty = g.createVertexArray(), va = g.createVertexArray(); g.bindVertexArray(va); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, mesh.v, g.STATIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, mesh.i, g.STATIC_DRAW);
  [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([k, s, o]) => { g.enableVertexAttribArray(k); g.vertexAttribPointer(k, s, g.FLOAT, false, 32, o); });
  const tex = (unit, kind, set) => { const t = g.createTexture(); g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(kind, t); set(kind); return t; }, par = (k, o) => { for (const [a, b] of Object.entries(o)) g.texParameteri(k, g['TEXTURE_' + a], g[b] ?? b); }, edge = { WRAP_S: 'CLAMP_TO_EDGE', WRAP_T: 'CLAMP_TO_EDGE' }, lin = { MIN_FILTER: 'LINEAR_MIPMAP_LINEAR', MAG_FILTER: 'LINEAR', ...edge };
  const parts = tex(0, g.TEXTURE_2D, (k) => { g.texStorage2D(k, 1, g.RGBA32F, FP_TX, n); par(k, { MIN_FILTER: 'NEAREST', MAG_FILTER: 'NEAREST', ...edge }); });
  const maps = [1, 2].map((u) => { const t = tex(u, g.TEXTURE_2D, (k) => { g.texStorage2D(k, 1, g.DEPTH_COMPONENT24, SH, SH); par(k, { MIN_FILTER: 'LINEAR', MAG_FILTER: 'LINEAR', ...edge, COMPARE_MODE: 'COMPARE_REF_TO_TEXTURE', COMPARE_FUNC: 'LEQUAL' }); }), f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, t, 0); g.drawBuffers([g.NONE]); return f; });
  tex(3, g.TEXTURE_2D_ARRAY, (k) => { g.texStorage3D(k, 1 + Math.floor(Math.log2(px)), g.SRGB8_ALPHA8, px, px, Math.max(1, sheets.length)); sheets.forEach((c, i) => g.texSubImage3D(k, 0, 0, 0, i, px, px, 1, g.RGBA, g.UNSIGNED_BYTE, c)); g.generateMipmap(k); par(k, lin); if (aniso) g.texParameteri(k, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); });
  const sum = tex(5, g.TEXTURE_2D, (k) => { g.texStorage2D(k, 8, g.RGBA16F, W, H); par(k, lin); }), depth = g.createRenderbuffer(), fb = g.createFramebuffer(); g.bindRenderbuffer(g.RENDERBUFFER, depth); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT24, W, H); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, sum, 0); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, depth);
  const R1 = (i, a, s) => (s + i * a) % 1, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nz = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const light = (d, c, r) => { const x = nz(X(Math.abs(d[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0], d)), y = X(d, x), q = (2 * r) / SH, cx = Math.round(dot(c, x) / q) * q, cy = Math.round(dot(c, y) / q) * q, D = 260, k = 1 / r; return [x[0] * k, y[0] * k, -d[0] / D, 0, x[1] * k, y[1] * k, -d[1] / D, 0, x[2] * k, y[2] * k, -d[2] / D, 0, -cx * k, -cy * k, dot(c, d) / D, 1]; };
  const all = () => g.drawElements(g.TRIANGLES, mesh.i.length, g.UNSIGNED_INT, 0);
  return {
    // s: { data(k), cam(k), env, P, S } as in flatpackGL.
    render(s) {
      const { env: e, P } = s, N3 = (u, v) => g.uniform3fv(u, v), S = s.S ?? 1; let slot = -1; const kd = nz(e.key.dir), kx = nz(X([0, 1, 0], kd)), ky = X(kd, kx);
      g.bindFramebuffer(g.FRAMEBUFFER, fb); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.depthFunc(g.LEQUAL);
      for (let k = 0; k < P; k++) {
        const sl = Math.min(S - 1, Math.floor((k * S) / P)); if (sl !== slot) { slot = sl; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, parts); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, FP_TX, n, g.RGBA, g.FLOAT, s.data((sl + 0.5) / S - 0.5)); }
        const c = s.cam((k + 0.5) / P - 0.5), j7 = (k * 7) % P, a = 6.2832 * R1(k, 0.6180339887, 0.2), r = Math.sqrt((j7 + 0.5) / P) * Math.tan(rad(e.key.size)), D0 = nz(kd.map((v, i) => v + (kx[i] * Math.cos(a) + ky[i] * Math.sin(a)) * r)), seed = R1(k, 0.6180339887, 0.4);
        const u1 = R1(k, 0.7548776662, 0.5), u2 = (((k * 5) % P) + 0.5) / P, y1 = 0.08 + 0.92 * u2, r1 = Math.sqrt(1 - y1 * y1), D1 = [Math.cos(6.2832 * u1) * r1, y1, Math.sin(6.2832 * u1) * r1], C1 = e.dome.lo.map((v, i) => 2 * mix(v, e.dome.hi[i], Math.pow(y1, 0.7)));
        const L0 = light(D0, c.at, c.reach), L1 = light(D1, c.at, c.reach);
        g.bindVertexArray(va); g.disable(g.BLEND); g.enable(g.DEPTH_TEST); g.depthMask(true); g.viewport(0, 0, SH, SH); g.useProgram(cut.p); const q = cut.u; g.uniform1i(q.uParts, 0); g.uniform2f(q.uJit, 0, 0); g.uniform4f(q.uMir, 0, 0, 0, 0); g.uniform1f(q.uCast, 1); g.uniform1f(q.uSeed, seed); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1.5, 2); g.colorMask(false, false, false, false);
        for (let j = 0; j < 2; j++) { g.bindFramebuffer(g.FRAMEBUFFER, maps[j]); g.clear(g.DEPTH_BUFFER_BIT); g.uniformMatrix4fv(q.uVP, false, j ? L1 : L0); all(); }
        g.disable(g.POLYGON_OFFSET_FILL); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.viewport(0, 0, W, H); g.clear(g.DEPTH_BUFFER_BIT);
        const la = 6.2832 * R1(k, 0.8191725134, 0.13), lr = Math.sqrt((((k * 11) % P) + 0.5) / P) * c.ap, ox = Math.cos(la) * lr, oy = Math.sin(la) * lr, eye = c.eye.map((v, i) => v + c.x[i] * ox + c.y[i] * oy), T = c.tan, as = W / H, zn = 4, zf = 600, F = c.focus, jx = (2 * (R1(k, 0.7548776662, 0.5) - 0.5)) / W, jy = (2 * (R1(k, 0.569840291, 0.5) - 0.5)) / H;
        const row = (v, w) => [v[0] * w, v[1] * w, v[2] * w, -dot(v, eye) * w], rx = row(c.x, 1 / (T * as)), ry = row(c.y, 1 / T), rz = row(c.z, 1), qx = ox / (F * T * as), qy = oy / (F * T), z1 = -(zf + zn) / (zf - zn), z2 = (-2 * zf * zn) / (zf - zn);
        const VP = []; for (let j = 0; j < 4; j++) VP.push(rx[j] - rz[j] * qx, ry[j] - rz[j] * qy, rz[j] * z1 + (j === 3 ? z2 : 0), -rz[j]);
        g.uniform1f(q.uCast, 0); g.uniformMatrix4fv(q.uVP, false, VP); g.uniform2f(q.uJit, jx, jy); all();                // First the depth, so that only the nearest part adds its light.
        g.useProgram(main.p); const u = main.u; g.uniform1i(u.uParts, 0); g.uniform1i(u.uSh0, 1); g.uniform1i(u.uSh1, 2); g.uniform1i(u.uPics, 3); g.uniformMatrix4fv(u.uVP, false, VP); g.uniform2f(u.uJit, jx, jy); g.uniform4f(u.uMir, 0, 0, 0, 0); g.uniform1f(u.uWeight, 1 / P); g.uniform1f(u.uSeed, seed);
        N3(u.uEye, eye); g.uniformMatrix4fv(u.uL0, false, L0); g.uniformMatrix4fv(u.uL1, false, L1); N3(u.uD0, D0); N3(u.uD1, D1); N3(u.uC0, e.key.color); N3(u.uC1, C1); N3(u.uBounce, e.bounce); g.uniform3f(u.uSoft, 0.2 / (2 * c.reach), 1.3 / (2 * c.reach), (4 * c.reach) / SH + 0.05);
        N3(u.uEnvLo, e.room.lo); N3(u.uEnvHi, e.room.hi); g.uniform4fv(u.uBoxD, e.room.boxes.flatMap((b) => [...nz(b.dir), b.h])); g.uniform4fv(u.uBoxC, e.room.boxes.flatMap((b) => [...b.color, b.w]));
        const L = [0, 1].map((i) => e.lamps?.[i] ?? { x: 0, y: 500, z: 0, r: 1, color: [0, 0, 0] }); g.uniform4fv(u.uPt, L.flatMap((l) => [l.x, l.y, l.z, l.r])); g.uniform4fv(u.uPc, L.flatMap((l) => [...l.color, 0]));
        g.uniform4f(u.uWin, ...(e.window ?? [0, 0, 0, 0])); g.uniform4f(u.uPool, ...(e.pool ?? [0, 0, 0, 0])); g.uniform4fv(u.uFilm, e.film ?? new Float32Array(16));
        g.colorMask(true, true, true, true); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.depthMask(false); g.depthFunc(g.EQUAL); all(); g.depthFunc(g.LEQUAL); g.depthMask(true);
      }
      g.disable(g.BLEND); g.disable(g.DEPTH_TEST); g.bindFramebuffer(g.FRAMEBUFFER, null); g.activeTexture(g.TEXTURE5); g.generateMipmap(g.TEXTURE_2D); g.bindVertexArray(empty); g.useProgram(out.p); g.uniform1i(out.u.uSum, 5); g.uniform4f(out.u.uPost, e.exposure ?? 1, e.bloom ?? 0, e.vignette ?? 0, e.bloomFrom ?? 0.9); g.uniform2f(out.u.uRes, W, H); g.drawArrays(g.TRIANGLES, 0, 3); g.finish();
    },
  };
}
