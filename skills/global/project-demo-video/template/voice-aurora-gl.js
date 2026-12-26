// The renderer of the "aurora" look: slow flowing colour, one line of light, flat things with depth (phones, pieces of a screen) and small earphones, in WebGL2.
// Everything is a function of the numbers it gets, so any frame can be drawn alone. Lengths are px of the 1280 x 800 frame. Loaded before voice-aurora.js.
const AUL = 4, AUN = 1361, AUX = -40;                  // Lines, samples of a line (one per px) and the x of the first one.
const AU_HEAD = `#version 300 es
precision highp float; precision highp int;
uniform float uT, uDark, uK; uniform sampler2D uLine; uniform vec4 uLane[${AUL}]; uniform vec4 uWarm;   // lane: opacity, width, dash, hue
out vec4 o;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s/.9375; }
// y, slope, loudness and heat of a line at x.
vec4 at(float x,int l){ float u=clamp(x-float(${AUX}),0.,${AUN - 2}.); int i=int(u); return mix(texelFetch(uLine,ivec2(i,l),0),texelFetch(uLine,ivec2(i+1,l),0),u-float(i)); }
float far(vec2 p,int l){ vec4 s=at(p.x,l); float v=abs(p.y-s.x), d=v/sqrt(1.+s.y*s.y); if(v<6.) return d; float m=v; for(int k=1;k<=7;k++){ float e=float(k)/7.; e*=e*min(v,260.); m=min(m,min(length(vec2(e,p.y-at(p.x+e,l).x)),length(vec2(e,p.y-at(p.x-e,l).x)))); } return m; }
vec3 lin(vec3 c){ return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); }
vec3 enc(vec3 c){ c=clamp(c,0.,1.); return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
// The colour of the line runs along it: copper, vermilion, gold and, to the treble, a little sea green.
vec3 lineCol(float x,float heat){ float a=vn(vec2(x*.0035-uT*.16,uT*.05)), b=vn(vec2(x*.0021+uT*.09,4.+uT*.04));
  vec3 c=uDark>.5?mix(vec3(1.,.17,.045),vec3(1.,.46,.13),smoothstep(.25,.8,a)):mix(vec3(.66,.045,.012),vec3(.87,.16,.02),smoothstep(.25,.8,a));
  c=mix(c,uDark>.5?vec3(.95,.62,.34):vec3(.8,.1,.09),smoothstep(.55,.9,b)*.6);
  c=mix(c,uDark>.5?vec3(.34,.78,.62):vec3(.03,.30,.33),smoothstep(760.,1300.,x)*(uDark>.5?.5:.45)*smoothstep(.2,.7,b));
  return mix(c,uDark>.5?vec3(1.,.36,.05):vec3(.9,.2,.0),clamp(heat,0.,1.)*.8); }
`;
const AU_BACK = AU_HEAD + `
uniform vec4 uNode, uCeil, uSky;                       // node: x, y, radius, opacity. ceil: y, strength, x. sky: travel in px, level
void main(){
  vec2 p=gl_FragCoord.xy/uK; p.y=800.-p.y; vec2 q=vec2(p.x+uSky.x,p.y)/800.; float t=uT;
  vec2 w=vec2(fbm(q*1.15+vec2(t*.035,1.7)),fbm(q*1.15+vec2(5.2,-t*.03)));
  float a=fbm(q*1.25+w*1.7+vec2(-t*.03,t*.012)), b=fbm(q*.95+w.yx*1.5+vec2(3.1+t*.022,-t*.018)), g=fbm(q*1.7-w*1.2+vec2(9.,t*.02));
  vec4 s=at(p.x,0); float h=s.x-p.y, e=s.z, sm=s.x; vec3 c;
  // Curtain: rays that rise from the line and drift; louder is higher.
  float sway=(fbm(vec2(p.x*.0042+uSky.x*.003,t*.09+p.y*.0011))-.5)*190., rx=p.x+sway*smoothstep(0.,420.,abs(h));
  float ray=fbm(vec2(rx*.0105+uSky.x*.0105,t*.075))*.62+vn(vec2(rx*.041+uSky.x*.041,t*.16))*.38; ray=smoothstep(.26,.92,ray);
  float H=(uDark>.5?105.:120.)+(uDark>.5?210.:150.)*e, up=h>0.?exp(-h/H)*smoothstep(0.,16.,h):0., dn=h<0.?exp(h/64.)*.42:0., L=uLane[0].x;
  vec3 lc=lineCol(p.x,s.w), hi=uDark>.5?vec3(.03,.30,.29):vec3(.36,.72,.80);
  if(uDark>.5){
    c=mix(vec3(.0035,.0105,.0135),vec3(.0075,.043,.052),smoothstep(.28,.74,a));
    c=mix(c,vec3(.012,.034,.088),smoothstep(.5,.82,b)*.75);
    c=mix(c,vec3(.085,.022,.009),smoothstep(.52,.86,g)*.7);
    c+=vec3(.018,.060,.040)*smoothstep(.62,.9,a*b*1.9)*.8;
    c*=mix(1.,.55,smoothstep(.35,1.05,length((p-vec2(640,400))/vec2(900,640))))*uSky.y;
    vec3 k=mix(lc,hi,smoothstep(20.,H*1.7,h)); c+=k*ray*up*(.10+.34*e)*L + lc*dn*(.05+.12*e)*L*(.5+.5*ray);
  } else {
    c=mix(vec3(.93,.885,.80),vec3(.66,.845,.90),smoothstep(.30,.70,a));
    c=mix(c,vec3(1.,.77,.56),smoothstep(.50,.84,g)*.78);
    c=mix(c,vec3(.76,.88,.76),smoothstep(.52,.86,b)*.65);
    c=mix(c,vec3(.98,.96,.92),smoothstep(420.,-60.,p.y)*.35);
    vec3 k=mix(mix(vec3(1.,.55,.34),lc,.12),vec3(.50,.80,.86),smoothstep(10.,H*1.9,h)); c=mix(c,k,clamp(ray*up*(.40+.62*e),0.,.86)*L); c=mix(c,c*vec3(.97,.86,.78),dn*(.55+.5*e)*L);
  }
  if(uCeil.y>.001){ float r=exp(-pow((p.x-uCeil.z)/300.,2.)), z=uCeil.x-p.y; float m=(z>0.?exp(-z/46.):exp(z/3.))*r*uCeil.y; c=uDark>.5?c+vec3(1.,.16,.05)*m*.34:mix(c,vec3(.95,.30,.18),m*.62); }
  // Lines, the main one last.
  for(int j=0;j<${AUL};j++){ int l=(j+1)%${AUL}; vec4 n=uLane[l]; if(n.x<.003) continue; vec4 z=at(p.x,l); float d=far(p,l), wd=n.y*(1.+.55*z.z), sd=(p.y-z.x)/sqrt(1.+z.y*z.y);
    vec3 k=lineCol(p.x+n.w*260.,z.w); if(l==3) k=uDark>.5?vec3(.42,.66,1.):vec3(.035,.13,.50);
    float dash=n.z>0.?smoothstep(.0,1.2,(abs(fract(p.x/n.z)-.5)-.21)*-n.z+.6):1., on=n.x*dash;
    if(uDark>.5){ float core=1.-smoothstep(wd*.5-.55,wd*.5+.75,d); c+=k*on*(exp(-d/(5.+3.*z.z))*.55+exp(-d/(20.+16.*z.z))*(.17+.22*z.z)+exp(-d/95.)*(.030+.05*z.z)); c=mix(c,mix(k*1.25,vec3(1.,.93,.80),l==3?.25:.62+.2*z.z),core*on); }
    else { float sh=far(p-vec2(0,15.+wd),l); c*=1.-.24*on*exp(-sh*sh/(2.*110.)); c=mix(c,mix(c,k,.42),on*exp(-d/13.)*.62); float core=1.-smoothstep(wd*.62-.55,wd*.62+.65,d), r=clamp(sd/(wd*.62),-1.,1.); vec3 cord=k*(1.06-.34*r)+vec3(1.,.62,.40)*pow(max(0.,1.-abs(r+.42)*1.7),2.)*(l==3?.15:.62); c=mix(c,cord,core*on); } }
  if(uNode.w>.003){ float d=length(p-uNode.xy), r=uNode.z, ha=smoothstep(1.,-1.,d-r*2.05); vec3 k=uDark>.5?vec3(1.,.36,.20):vec3(.42,.052,.018), in_=uDark>.5?vec3(.012,.02,.022):vec3(1.,.985,.96);
    c=mix(c,mix(c,k,.34),ha*uNode.w); c=mix(c,k,smoothstep(.8,-.8,d-r)*uNode.w); c=mix(c,in_,smoothstep(.8,-.8,d-r*.72)*uNode.w); c=mix(c,k,smoothstep(.8,-.8,d-r*.36)*uNode.w); }
  o=vec4(enc(c)+(hash(gl_FragCoord.xy+fract(uT*7.)*61.)+hash(gl_FragCoord.yx+fract(uT*7.)*83.+9.)-1.)*(1.35/255.),1); }`;
// A flat thing: vP px from its middle, kind 0 the picture, 1 a side of the body, 2 the shadow.
const AU_PLATE_V = `#version 300 es
precision highp float; layout(location=0) in vec4 aPos; layout(location=1) in vec2 aP; out vec2 vP; void main(){ vP=aP; gl_Position=aPos; }`;
const AU_PLATE = AU_HEAD.replace('out vec4 o;', 'out vec4 o; in vec2 vP;') + `
uniform sampler2D uA, uB; uniform vec4 uBox, uCropA, uCropB, uRev, uTap, uMark; uniform float uKind, uOp, uBez, uDim, uScale;   // box: half w, half h, radius, lift. mark: a box that stays bright
float rr(vec2 p,vec2 h,float r){ vec2 q=abs(p)-h+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
void main(){
  vec2 h=uBox.xy; float r=uBox.z;
  if(uKind>1.5){ float s=8.+uBox.w, d=rr(vP,h,r); float a=(1.-smoothstep(-s,s*1.5,d)); o=vec4(enc(uDark>.5?vec3(0.):vec3(.10,.055,.035)),a*a*(uDark>.5?.62:.34)*uOp); return; }
  float d=rr(vP,h,r), aa=fwidth(d)*.75, al=1.-smoothstep(-aa,aa,d); if(al<.002) discard;
  vec2 p=gl_FragCoord.xy/uK; p.y=800.-p.y; vec4 s=at(p.x,0); float ld=far(p,0); vec3 lc=lineCol(p.x,s.w); float L=uLane[0].x, near=L*(exp(-ld/42.)*.9+exp(-ld/170.)*.42)*(.65+.7*s.z);
  vec3 c;
  if(uKind>.5){ c=uDark>.5?vec3(.035,.038,.042):vec3(.05,.045,.042); c+=lc*near*.7; o=vec4(enc(c),al*uOp); return; }
  vec2 hs=h-uBez; float ds=rr(vP,hs,max(2.,r-uBez)); vec2 u=vP/hs*.5+.5;
  vec3 a=texture(uA,uCropA.xy+u*uCropA.zw).rgb;
  if(uRev.z>0.){ float q=length((u-uRev.xy)*vec2(1.,hs.y/hs.x)), m=uRev.w>.5?uRev.z:smoothstep(uRev.z+.015,uRev.z-.015,q); a=mix(a,texture(uB,uCropB.xy+u*uCropB.zw).rgb,m); }
  c=a; if(uDim>0.){ float k=uMark.z>0.?1.-smoothstep(-.004,.006,max(abs(u.x-uMark.x)-uMark.z,abs(u.y-uMark.y)-uMark.w)):0.; c*=1.-uDim*(1.-k); }
  if(uTap.w>.003){ float q=length((u-uTap.xy)*vec2(1.,hs.y/hs.x)); vec3 k=uDark>.5?vec3(1.,.62,.45):vec3(.40,.05,.02); c=mix(c,k,smoothstep(uTap.z+.006,uTap.z-.006,q)*.30*uTap.w); c=mix(c,k,smoothstep(.012,.004,abs(q-uTap.z))*.9*uTap.w); }
  // Glass takes a little of the light near its edge; the body takes much more.
  c=mix(c,uDark>.5?c+lc*.30:mix(c,lc,.35),clamp(near*exp(ds/14.)*.75,0.,1.));
  if(uBez>.5){ float m=smoothstep(-aa,aa,ds); vec3 b=vec3(.006,.0065,.0075); float ed=smoothstep(-2.6,-.4,d); b+=vec3(.10,.105,.11)*ed; b+=lc*near*(.35+1.5*ed); c=mix(c,b,m); }
  else { float ed=smoothstep(-1.7,-.3,d); c=mix(c,uDark>.5?vec3(.16,.17,.17)+lc*near*1.6:mix(vec3(.80,.77,.73),lc,clamp(near*1.3,0.,.9)),ed*.8); }
  o=vec4(enc(c),al*uOp); }`;
// One earphone: a round body with a silicone tip for a nose and a stem for a leg, traced in its own small square. It stands on its foot.
const AU_BUD = AU_HEAD.replace('out vec4 o;', 'out vec4 o; in vec2 vP;') + `
uniform mat3 uR; uniform vec3 uRing; uniform vec4 uBud; uniform float uOp;   // bud: squash, px per unit, line light, blink of the ring
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
float cone(vec3 p,vec3 a,vec3 b,float r1,float r2){ vec3 d=b-a; float t=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*t)-mix(r1,r2,t); }
float cyl(vec3 p,float h,float r,float e){ vec2 d=vec2(length(p.yz)-r,abs(p.x)-h)+e; return min(max(d.x,d.y),0.)+length(max(d,0.))-e; }
vec2 map(vec3 p){ float s=uBud.x; p.y/=s; p.xz*=sqrt(s);
  vec3 q=p-vec3(0,1.62,0); float b=length(q*vec3(1.08,1.,1.))-.56, st=cone(p,vec3(-.10,1.34,0),vec3(-.10,.13,0),.205,.125);
  float body=smin(b,st,.20); float nz=cone(q,vec3(.3,.03,0),vec3(.72,.09,0),.27,.19); body=smin(body,nz,.13);
  vec3 z=q-vec3(.80,.10,0); z.xy=mat2(.99,-.12,.12,.99)*z.xy; float fl=.34-.10*smoothstep(-.14,.24,z.x), tip=max(length(vec3(max(z.x-.02,0.)*1.15,z.yz)*1.)-fl+.02,-z.x-.15); tip=max(tip,-(length(z.yz)-.105)*step(.12,z.x)); tip*=.8;
  float pl=cyl(q+vec3(.50,0,0),.075,.36,.045), ri=cyl(p.yxz-vec3(.60,-.10,0),.052,.176,.02), ft=cone(p,vec3(-.10,.12,0),vec3(-.10,.02,0),.10,.075);
  vec2 m=vec2(body,1.); if(tip<m.x) m=vec2(tip,2.); if(pl<m.x) m=vec2(pl,3.); if(ri<m.x) m=vec2(ri,4.); if(ft<m.x) m=vec2(ft,5.); return m; }
void main(){
  vec4 sum=vec4(0); vec2 px=vec2(1.)/(uK*uBud.y);
  for(int k=0;k<4;k++){
    vec2 e=(vec2(k&1,k>>1)-.5)*.5*px, v=vP+e; vec3 ro=uR*vec3(v.x,v.y,3.), rd=uR*vec3(0,0,-1); float t=0.; vec2 m=vec2(0); bool hit=false;
    for(int i=0;i<56;i++){ m=map(ro+rd*t); if(m.x<.0016){ hit=true; break; } t+=m.x*.82; if(t>6.) break; }
    if(!hit) continue;
    vec3 p=ro+rd*t; vec2 z=vec2(.0018,0); vec3 n=normalize(vec3(map(p+z.xyy).x-map(p-z.xyy).x,map(p+z.yxy).x-map(p-z.yxy).x,map(p+z.yyx).x-map(p-z.yyx).x)), N=n*uR;   // N: on the screen, y up, z to the viewer
    float ao=clamp(map(p+n*.22).x/.22,.25,1.), fr=pow(1.-max(N.z,0.),4.); vec3 Rf=reflect(vec3(0,0,-1),N);
    vec2 fp=gl_FragCoord.xy/uK; fp.y=800.-fp.y; vec4 s=at(fp.x,0); vec3 lc=lineCol(fp.x,s.w); float ld=abs(s.x-fp.y);
    vec3 alb=uDark>.5?vec3(.60,.585,.555):vec3(.105,.125,.135); float gl=.55;
    if(m.y>1.5&&m.y<2.5){ alb=uDark>.5?vec3(.20,.215,.22):vec3(.60,.60,.585); gl=.16; }
    if(m.y>2.5&&m.y<3.5){ alb=uDark>.5?vec3(.40,.39,.37):vec3(.17,.19,.20); gl=.8; vec3 q=p-vec3(0,1.62,0); float rd2=length(q.yz); if(rd2>.22&&rd2<.285) alb=uRing*1.1; }
    if(m.y>3.5&&m.y<4.5){ alb=uRing*(1.+uBud.w*2.); gl=.5; }
    if(m.y>4.5){ alb=vec3(.45,.40,.34); gl=.9; }
    vec3 key=normalize(vec3(-.45,.75,.62)); float df=max(dot(N,key),0.), wrap=.5+.5*N.y;
    vec3 sky=uDark>.5?vec3(.045,.12,.14):vec3(.80,.92,.98), gnd=uDark>.5?vec3(.02,.03,.03):vec3(.85,.66,.50);
    vec3 c=alb*(mix(gnd,sky,wrap)*(uDark>.5?.75:.85)+(uDark>.5?vec3(.62,.70,.72):vec3(1.15,1.08,.98))*df)*ao;
    float bl=exp(-ld/85.)*uBud.z*(.6+.9*s.z), un=clamp(.45-.75*N.y,0.,1.); c+=(alb+.10)*lc*un*bl*(uDark>.5?2.3:1.1);
    float box=smoothstep(.55,.72,dot(Rf,normalize(vec3(-.5,.72,.5))))*smoothstep(-.25,.1,Rf.x+.75), strip=smoothstep(.80,.90,dot(Rf,normalize(vec3(.75,.35,.45))));
    c+=(vec3(1.)*box*.55+vec3(.9,.95,1.)*strip*.25)*gl*(uDark>.5?.8:.95); c+=mix(gnd,sky,.5+.5*Rf.y)*fr*(.25+.5*gl); c+=lc*fr*bl*1.4;
    sum+=vec4(enc(c),1.);
  }
  if(sum.a<.5) discard; o=vec4(sum.rgb/sum.a,sum.a*.25*uOp); }`;

function auroraGL(cv, pics) {
  const g = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!g || !g.getExtension('EXT_color_buffer_float')) throw Error('look "aurora" needs WebGL2 with float textures');
  cv.addEventListener('webglcontextlost', () => { throw Error('aurora: the graphics context was lost'); });
  const FULL = '#version 300 es\nvoid main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0,1); }';
  const prog = (vs, fs) => { const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw Error('aurora shader: ' + g.getShaderInfoLog(h)); g.attachShader(p, h); }
    g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error('aurora: ' + g.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = g.getUniformLocation(p, n); } return { p, u }; };
  const P = { back: prog(FULL, AU_BACK), plate: prog(AU_PLATE_V, AU_PLATE), bud: prog(AU_PLATE_V, AU_BUD) }, W = cv.width, H = cv.height, K = W / 1280, an = g.getExtension('EXT_texture_filter_anisotropic');
  g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA32F, AUN, AUL); for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.NEAREST);
  const T = {}; g.activeTexture(g.TEXTURE1);
  for (const [n, im] of Object.entries(pics)) { const t = (T[n] = g.createTexture()); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.SRGB8_ALPHA8, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE); if (an) g.texParameterf(g.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
  const none = g.createVertexArray(), quad = g.createVertexArray(), buf = g.createBuffer(); g.bindVertexArray(quad); g.bindBuffer(g.ARRAY_BUFFER, buf); for (const [i, n, o] of [[0, 4, 0], [1, 2, 16]]) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 24, o); }
  const all = (q, f) => { g.useProgram(q.p); g.uniform1f(q.u.uT, f.t); g.uniform1f(q.u.uDark, f.dark); g.uniform1f(q.u.uK, K); g.uniform1i(q.u.uLine, 0); g.uniform4fv(q.u.uLane, f.lanes); };
  const four = (v) => { g.bufferData(g.ARRAY_BUFFER, new Float32Array(v.flat()), g.DYNAMIC_DRAW); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); };
  return {
    // f: { t, dark, lines (Float32Array), lanes, node, ceil, sky, things: [{ bud } or { kind, quad, ... }] }, drawn in the order of things.
    render(f) {
      g.viewport(0, 0, W, H); g.activeTexture(g.TEXTURE0); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, AUN, AUL, g.RGBA, g.FLOAT, f.lines);
      g.disable(g.BLEND); g.bindVertexArray(none); all(P.back, f); g.uniform4fv(P.back.u.uNode, f.node); g.uniform4fv(P.back.u.uCeil, f.ceil); g.uniform4fv(P.back.u.uSky, f.sky); g.drawArrays(g.TRIANGLES, 0, 3);
      g.enable(g.BLEND); g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ONE, g.ONE); g.bindVertexArray(quad);
      for (const x of f.things) {
        const q = x.bud ? P.bud : P.plate, u = q.u; all(q, f); g.uniform1f(u.uOp, x.op);
        if (x.bud) { g.uniformMatrix3fv(u.uR, false, x.rot); g.uniform3fv(u.uRing, x.ring); g.uniform4fv(u.uBud, x.bud); four(x.quad); continue; }
        g.uniform1i(u.uA, 1); g.uniform1i(u.uB, 2); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, T[x.a]); g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, T[x.b ?? x.a]);
        for (const [n, v] of [['uBox', x.box], ['uCropA', x.cropA], ['uCropB', x.cropB ?? x.cropA], ['uRev', x.rev], ['uTap', x.tap], ['uMark', x.mark]]) g.uniform4fv(u[n], v); g.uniform1f(u.uBez, x.bez); g.uniform1f(u.uDim, x.dim); 
        for (const [k, v] of x.quads) { g.uniform1f(u.uKind, k); four(v); }
      }
      g.finish();
    },
  };
}
