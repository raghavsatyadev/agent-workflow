// The renderer of the "tide" beat: a real clip of the sea, a sea bed and a room by the sea, drawn in WebGL2 in one light. Loaded before voice-tide.js.
// Every set is the mean of P passes with their own point of the lamp, of the sky and of the lens: soft shadows, depth of field and smooth edges come from one loop.
// Two sets can share the frame: one above, one below a moving water line. All samples are fixed series, so the same time gives the same picture.
const TIDE_TX = 12;                                      // Texels per piece, see fill() in voice-tide.js.
const TIDE_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform sampler2D uParts; vec4 px(int i, int k){ return texelFetch(uParts,ivec2(k,i),0); }`;
const TIDE_NOISE = `
float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return vn(p)*.52+vn(p*2.03+7.1)*.26+vn(p*4.1+3.7)*.14+vn(p*8.3+1.3)*.08; }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float caus(vec2 p, float t){ p=mod(p*6.2832,6.2832)-250.; vec2 i=p; float c=1.; for(int n=0;n<4;n++){ float k=t*(1.-3.5/float(n+1)); i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x)); c+=1./length(vec2(p.x/(sin(i.x+k)/.005),p.y/(cos(i.y+k)/.005))); } c=1.17-pow(c/4.,1.4); return pow(abs(c),8.); }
float sea(vec2 p, float t){ return .55*sin(p.x*.16+t*1.7)+.45*sin(p.y*.21-t*1.3+p.x*.07)+.25*sin(p.x*.41-p.y*.33+t*2.6); }`;
const TIDE_VS = `${TIDE_HEAD}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT;
uniform mat4 uVP; uniform vec2 uJit; out vec3 vP, vN, vO; out float vTone; flat out int vI; invariant gl_Position;
void main(){ int i=int(aT.y+.5); vec4 a=px(i,0),b=px(i,1),c=px(i,2),K=px(i,8); mat3 R=mat3(a.xyz,vec3(a.w,b.xy),vec3(b.zw,c.x)); vec3 T=c.yzw, p=aP;
  if(K.w>.5){ if(K.w<1.5) p.x+=K.x*sin(K.y*p.z+K.z)*(.35+smoothstep(.2,-1.,p.z*K.y*.3)); else if(K.w<2.5) p.x+=K.x*sin(K.y*p.y+K.z)*p.y*p.y*.01; else p.z+=K.x*sin(K.y*(p.x+p.y*.6)+K.z)*clamp(-p.y*.06,0.,1.); }
  vP=R*p+T; vN=mat3(cross(R[1],R[2]),cross(R[2],R[0]),cross(R[0],R[1]))*aN; vO=p; vTone=aT.x; vI=i; gl_Position=uVP*vec4(vP,1); gl_Position.xy+=uJit*gl_Position.w; }`;
const TIDE_CUT = `
uniform vec4 uSea;                                       // Water at y = 0 of the open sea: on, time.
bool gone(){ vec4 D=px(vI,6); float k=px(vI,4).y; if((k>.5&&k<1.5)||(k>5.5&&k<6.5)){ float r=px(vI,5).w*D.x; vec2 e=abs(vO.xy)-(D.xy*.5-r); if(length(max(e,0.))+min(max(e.x,e.y),0.)>r) return true; } return uSea.x>.5&&vP.y<sea(vP.xz,uSea.y); }`;
const TIDE_SHADOW = `${TIDE_HEAD}${TIDE_NOISE}
in vec3 vP, vO; flat in int vI; ${TIDE_CUT} void main(){ float k=px(vI,4).y; if((k>4.5&&k<5.5)||(k>2.5&&k<3.5)||gone()) discard; }`;
const TIDE_DEPTH = `${TIDE_HEAD}${TIDE_NOISE}
in vec3 vP, vO; flat in int vI; ${TIDE_CUT} void main(){ float k=px(vI,4).y; if((k>4.5&&k<5.5)||gone()) discard; }`;
const TIDE_FS = `${TIDE_HEAD}${TIDE_NOISE}
in vec3 vP, vN, vO; in float vTone; flat in int vI; out vec4 o;
uniform vec3 uEye; uniform float uWeight, uSeed, uPx, uT, uClear;
uniform sampler2DShadow uSh0, uSh1; uniform mat4 uL0, uL1; uniform vec3 uD0, uC0, uD1, uC1, uBounce, uFog, uEnvLo, uEnvHi, uGlowD, uGlowC, uSoft; uniform vec4 uFogK, uWet;
uniform vec4 uPt[8], uPc[8]; uniform int uPn; uniform sampler2DArray uWide, uTall; ${TIDE_CUT}
float shade(sampler2DShadow s, mat4 L, vec3 P, vec3 n, vec3 d, float rad, float a){ float k=1.-max(0.,dot(n,d)); vec3 q=(L*vec4(P+n*(.05+uSoft.z*k)+d*.05,1)).xyz*.5+.5; if(any(lessThan(q,vec3(0)))||any(greaterThan(q,vec3(1)))) return 1.; float v=0.;
  for(int i=0;i<5;i++){ float t=a+float(i)*2.39996, r=rad*sqrt((float(i)+.5)/5.); v+=texture(s,vec3(q.xy+vec2(cos(t),sin(t))*r,q.z)); } return v/5.; }
vec3 env(vec3 d){ vec3 c=mix(uEnvLo,uEnvHi,smoothstep(-.35,.6,d.y)); float g=max(0.,dot(d,uGlowD)); return c+uGlowC*(pow(g,90.)*3.+pow(g,9.)*.45); }
vec3 tex(float a, vec2 uv, vec2 gx, vec2 gy){ return a>99.5?textureGrad(uTall,vec3(uv,a-100.),gx,gy).rgb:textureGrad(uWide,vec3(uv,a),gx,gy).rgb; }
float relief(vec3 p, float kind){ if(kind>1.5&&kind<2.5){ float w=fbm(p*.07)*9.; return .32*sin(p.z*.95+w+.35*sin(p.x*.23))+.55*fbm(p*.33)+.16*vn(p*3.1)+.10*vn(p*8.); } if(kind>7.5&&kind<8.5) return 1.5*fbm(p*.35)+.5*vn(p*1.7); if(kind>6.5&&kind<7.5) return .9*fbm(p*vec3(.24,.09,.24))+.05*sin(p.x*9.)*sin(p.y*9.); return fbm(p*1.3); }
void main(){
  if(gone()) discard; vec4 A=px(vI,3), B=px(vI,4); float kind=B.y, dist=length(uEye-vP), f=dist*uPx; vec3 V=(uEye-vP)/dist, Ng=normalize(vN), N; bool back=dot(Ng,V)<0.; if(back) Ng=-Ng; N=Ng;
  vec4 G=px(vI,9), M=px(vI,7); vec3 base=A.rgb*(1.+vTone), emit=vec3(0); float gloss=A.w, sharp=mix(8.,240.,clamp(G.x,0.,1.)), thin=G.y, mir=G.z;
  if(kind>4.5&&kind<5.5){ float r=1.-abs(dot(N,V)), e=pow(r,2.6); vec3 rf=reflect(-V,N); vec3 c=env(rf)*(.10+.95*e)+uC0*pow(max(0.,dot(N,normalize(uD0+V))),160.)*2.5+uC0*.16*pow(max(0.,dot(-N,uD0)),10.); o=vec4(c*A.rgb*B.x*uWeight,0.); return; }
  if(kind>2.5&&kind<3.5){ o=vec4(A.rgb*B.x*uWeight,0.); return; }
  vec3 q=vO+B.w*vec3(3.7,1.9,5.3);
  if(kind>.5&&kind<1.5||kind>5.5&&kind<6.5){ vec4 C=px(vI,5), D=px(vI,6), U=px(vI,10); vec2 uv=vec2(vO.x/D.x+.5,.5-vO.y/D.y), t=U.xy+uv*U.zw, gx=dFdx(t), gy=dFdy(t); if(back) t.x=U.x+U.z-(t.x-U.x);
    vec3 im=tex(C.x,t,gx,gy); if(C.y>=0.&&C.z>0.){ float l=length((uv-D.zw)*vec2(1.,D.y/D.x)); im=mix(im,tex(C.y,t,gx,gy),smoothstep(.004,-.004,l-C.z)); }
    if(kind<2.){ base=vec3(.004); emit=im*B.x; gloss=.55*(.3+.7*uClear); sharp=260.; if(M.w>0.){ vec2 h=(uv-M.xy)*vec2(1.,D.y/D.x); float l=length(h); emit+=vec3(.55)*M.w*smoothstep(M.z+.004,M.z,l)*(.35+.65*smoothstep(M.z-.012,M.z,l)); } }
    else { vec2 b=min(uv,1.-uv)*D.xy; float rim=min(b.x,b.y); im=mix(vec3(.90,.88,.83),im,M.x>0.?smoothstep(M.x-.02,M.x+.02,rim):1.); base=back&&M.y<.5?vec3(.86,.84,.79):im*.93; emit=base*B.x; } }
  else {
    if(M.w>0.) base=mix(base,M.rgb,M.w*smoothstep(-.1,.75,(kind>7.5&&kind<8.5?Ng.y:normalize(vO+1e-4).y)+.5*(vn(q*1.4)-.5)));
    if(kind>3.5&&kind<4.5){ vec3 g=q*vec3(.10,1.,1.)*G.w; float w=fbm(g*vec3(1.,1.4,1.4)+3.*vn(g*.35)); float r=.5+.5*sin(w*34.+q.z*G.w*2.); base*=.72+.42*w+.16*r; base*=1.-.22*smoothstep(.70,.95,vn(q*vec3(.35,9.,9.)*G.w)); }
    else if(kind>1.5&&kind<2.5) base*=.80+.42*fbm(vP*.22)+.20*step(.93,h31(floor(vP*5.)))-.12*step(.95,h31(floor(vP*4.+9.)));
    else if(kind>7.5&&kind<8.5) base*=.55+.9*fbm(q*.5);
    else if(kind>6.5&&kind<7.5) base*=.90+.2*vn(q*vec3(4.,4.,4.));
    else base*=.93+.14*fbm(q*2.);
    if(B.z>0.){ float e=max(.04,f*1.2), k=kind; vec3 p=k>1.5&&k<2.5?vP:q; float h0=relief(p,k); vec3 g=vec3(relief(p+vec3(e,0,0),k),relief(p+vec3(0,e,0),k),relief(p+vec3(0,0,e),k))-h0; g/=e; if(!(k>1.5&&k<2.5)){ mat3 R=mat3(px(vI,0).xyz,vec3(px(vI,0).w,px(vI,1).xy),vec3(px(vI,1).zw,px(vI,2).x)); g=mat3(normalize(R[0]),normalize(R[1]),normalize(R[2]))*g; } N=normalize(N-B.z*(g-dot(g,N)*N)); }
    emit+=A.rgb*B.x; }
  float a=6.2832*fract(hash(gl_FragCoord.xy)+uSeed), s0=shade(uSh0,uL0,vP,Ng,uD0,uSoft.x,a), s1=shade(uSh1,uL1,vP,Ng,uD1,uSoft.y,a+2.);
  vec3 K=uC0; if(uWet.x>.5){ vec2 u=(vP.xz+uD0.xz/max(.2,uD0.y)*(60.-vP.y))*.0115; K*=.50+1.55*min(2.2,caus(u,uT*.55)); }
  float nl=dot(N,uD0), wrap=kind>9.5?.35:.08; vec3 d0=vec3(max(0.,(nl+wrap)/(1.+wrap))); if(kind>9.5) d0+=vec3(.30,.07,.03)*smoothstep(-.4,.2,nl)*smoothstep(.5,.0,nl);
  vec3 c=K*(d0*s0+thin*max(0.,-nl)*mix(.35,1.,s0))+uC1*max(0.,dot(N,uD1)*.88+.12)*s1+uBounce*(.5-.5*N.y);
  vec3 hv=normalize(uD0+V); float sp=pow(max(0.,dot(N,hv)),sharp)*(sharp*.05+.4); vec3 sc=K*sp*s0*step(0.,nl)*.5;
  float fr=.04+.96*pow(1.-max(0.,dot(N,V)),5.); fr=mix(fr,1.,mir); vec3 rf=reflect(-V,N); sc+=env(rf)*fr*(.35+.65*s1); 
  sc+=K*pow(1.-max(0.,dot(N,V)),3.)*max(0.,dot(-V,uD0))*1.1*mix(.5,1.,s0);                                  // Light that comes from behind and runs along every edge.
  for(int i=0;i<uPn;i++){ vec3 l=uPt[i].xyz-vP; float r=length(l); l/=r; float k=1./(1.+pow(r/uPt[i].w,2.)); c+=uPc[i].rgb*max(0.,dot(N,l)*.85+.15)*k*mix(.45,1.,s1); sc+=uPc[i].rgb*pow(max(0.,dot(N,normalize(l+V))),sharp)*.6*k; }
  vec3 col=base*c+sc*gloss+emit;
  if(uSea.x>.5){ float h=vP.y-sea(vP.xz,uSea.y); col=mix(col,uC1*.8+uC0*.25,.75*smoothstep(1.0,.0,h)); col*=mix(.62,1.,smoothstep(0.,4.5,h)); }
  float g=1.-exp(-max(0.,dist-uFogK.x)*uFogK.y); col=mix(col,uFog,g*uFogK.z);
  o=vec4(col*uWeight,0.); }`;
const TIDE_BACK = `#version 300 es
precision highp float; out vec4 o; ${TIDE_NOISE}
uniform vec3 uCx,uCy,uCz,uEye,uLo,uHi,uSun,uSunC,uDeep; uniform vec4 uLens,uJ,uMode,uClip; uniform vec2 uRes; uniform float uWeight,uT,uDark; uniform sampler2D uA,uB; uniform vec4 uRing[4];
// uLens: tan, F, lens x, y. uMode: 0 clip, 1 under water, 2 a day over the sea; time of the water. uClip: mix of the two frames, y shift, zoom, blur.
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
vec3 moon(vec3 c){ float l=dot(c,vec3(.36,.52,.12)); float s=smoothstep(.55,.95,l); vec3 m=mix(vec3(.010,.030,.075),vec3(.30,.47,.74),pow(clamp(l*1.25,0.,1.),1.05)); return mix(m,vec3(1.5,1.6,1.65),s*s); }
void main(){ gl_FragDepth=1.; vec2 p=(gl_FragCoord.xy+uJ.xy-uRes*.5)/uRes.y*2.*uLens.x; vec3 q=(p.x*uCx+p.y*uCy-uCz)*uLens.y-(uCx*uLens.z+uCy*uLens.w), d=normalize(q), c;
  if(uMode.x<.5){ vec2 s=(gl_FragCoord.xy+uJ.xy)/uRes-.5; vec2 dl=vec2(dot(d,uCx),dot(d,uCy))/-dot(d,uCz)/uLens.x*.5; dl.x*=uRes.y/uRes.x; vec2 u=dl*vec2(.9,1.)/uClip.z+.5; u.y=1.-u.y+uClip.y;
    float w=0.; vec2 g=vec2(0); if(d.y<-.01){ vec3 P=uEye+d*(-uEye.y/d.y); for(int i=0;i<4;i++){ if(uRing[i].w<=0.) continue; vec2 v=P.xz-uRing[i].xy; float l=length(v), r=uRing[i].z*34., e=(l-r)/(5.+uRing[i].z*5.); float k=exp(-e*e)*uRing[i].w*sin((l-r)*.55); g+=v/max(l,.1)*k; w+=k; } g*=smoothstep(900.,60.,length(P-uEye)); }
    u+=g*vec2(.006,.022); c=mix(lin(textureLod(uA,u,uClip.w).rgb),lin(textureLod(uB,u,uClip.w).rgb),uClip.x); c*=1.+.5*g.y; if(uDark>.5) c=moon(c); else c=c*1.10+vec3(.012,.008,.006); }
  else if(uMode.x<1.5){ float y=d.y; vec3 deep=uLo, up=uHi; c=mix(deep,up,smoothstep(-.35,.85,y+.10*d.x)); vec2 a=vec2(atan(d.x,-d.z),y); float sw=0.; for(int i=0;i<3;i++){ float k=float(i); float an=(a.x-.18+.10*k)*(3.2+k*2.2)-(y)*(.9+.2*k); sw+=pow(.5+.5*sin(an*3.1+uT*(.10+.05*k)+2.*vn(vec3(an*1.3,uT*.13,k))),5.)*(.5-.12*k); } c+=uSunC*sw*smoothstep(-.35,.7,y)*.34;
    if(y>.02){ vec2 P=d.xz/y; float s=caus(P*.10+vec2(uT*.01,0.),uT*.5); c+=uSunC*min(s,2.)*.30*smoothstep(.10,.75,y); }
    c+=uSunC*.8*pow(max(0.,dot(d,uSun)),14.); }
  else { float y=d.y; vec3 sky=mix(uLo,uHi,smoothstep(0.,.55,y)); float g=max(0.,dot(d,uSun)); vec2 a=vec2(d.x/-d.z,y/-d.z); float cl=smoothstep(.50,.80,fbm(vec3(a.x*2.2+uMode.z*.05,a.y*9.,uMode.z*.02))); sky=mix(sky,sky*.75+uSunC*.12,cl*.5); sky+=uSunC*(smoothstep(.99955,.9997,g)*6.+pow(g,220.)*.7+pow(g,14.)*.26);
    if(uDark>.5||uMode.w>.01){ vec2 st=a*120.; float s=step(.985,hash(floor(st)))*smoothstep(.4,.05,length(fract(st)-.5)); sky+=s*uMode.w*vec3(.7,.8,1.)*smoothstep(.02,.2,y); }
    float w=.004*fbm(vec3(a.x*60.,0.,uT)); if(y<0.){ vec2 P=d.xz/-y; float n=vn(vec3(P.x*2.2,P.y*7.,uT*1.4))+.5*vn(vec3(P.x*7.,P.y*19.,uT*2.)); vec3 r=vec3(d.x+(n-.75)*.05,abs(y)+.04+(n-.75)*.12,d.z); r=normalize(r); vec3 rf=mix(uLo,uHi,smoothstep(0.,.55,r.y)); c=mix(uDeep,rf,.35+.45*exp(y*9.)); vec2 sd=uSun.xz/max(.05,-uSun.z); float gl=exp(-pow((a.x-sd.x)*(5.-3.*smoothstep(0.,-.4,y)),2.))*smoothstep(.85,1.25,n+.12*exp(y*6.)); c+=uSunC*gl*1.6*step(-.12,uSun.y); c=mix(c,uLo,exp(y*70.)*.6); } else c=sky; }
  o=vec4(c*uWeight,0.); }`;
const TIDE_OUT = `#version 300 es
precision highp float; uniform sampler2D uSa,uSb; uniform vec4 uPost,uLine,uLine2; uniform vec3 uTint,uFlash; uniform vec2 uRes; uniform float uT; out vec4 o; ${TIDE_NOISE}
// uLine: y in the 1280x800 frame, slope, height of the waves, on. uLine2: phase, thickness of the lens of water, uPost: exposure, bloom, vignette, grain.
vec3 soft(sampler2D s, vec2 u, float l){ vec2 z=vec2(1)/vec2(textureSize(s,int(l))); vec3 c=vec3(0); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) c+=textureLod(s,u+vec2(i,j)*z*.9,l).rgb*(i==0?2.:1.)*(j==0?2.:1.); return c/16.; }
vec3 look(sampler2D s, vec2 u){ vec3 c=textureLod(s,u,0.).rgb; vec3 b=max(vec3(0),soft(s,u,4.)-.75)*.5+max(vec3(0),soft(s,u,6.)-.6)*.5; return c+b*uPost.y; }
void main(){ vec2 u=gl_FragCoord.xy/uRes, p=vec2(u.x*1280.,(1.-u.y)*800.); vec3 c;
  if(uLine.w<.5) c=look(uSa,u); else { float x=p.x/1280., y=uLine.x+uLine.y*(x-.5)*800.+uLine.z*(sin(x*7.+uLine2.x)+.55*sin(x*13.-uLine2.x*1.6+1.)+.22*sin(x*31.+uLine2.x*2.3)), e=p.y-y, t=uLine2.y;
    vec2 v=u; float k=exp(-abs(e)/t); v.y+=k*sign(e)*-.035; v.x+=k*.012*sin(x*40.+uLine2.x); c=e<0.?look(uSa,v):look(uSb,v)*mix(1.,.86,k);
    float s=smoothstep(3.2,.4,abs(e+1.)), m=smoothstep(t,0.,abs(e-t*.35)); c=mix(c,c*.72+uTint*.12,m*.55); c+=uTint*(s*(.55+.45*sin(x*23.+uLine2.x*1.3))*.9+.10*m); if(e>0.) c+=uTint*.35*exp(-e/46.)*(.6+.4*vn(vec3(x*26.+uLine2.x,e*.05,uLine2.x))); }
  c*=uPost.x; c+=uFlash; vec2 v=(u-.5)*vec2(1.1,1.); c*=1.-uPost.z*smoothstep(.12,.55,dot(v,v)); float m=max(c.r,max(c.g,c.b)); if(m>.70){ float t=.70+.30*(1.-exp(-(m-.70)/.30)); c=mix(c*t/m,vec3(t),.22*smoothstep(.70,1.8,m)); }
  c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); vec2 g=floor(gl_FragCoord.xy*1280./uRes.x*.75); float n=hash(g+fract(uT*7.13)*311.)-.5; o=vec4(c+n*uPost.w*(1.-.5*c.g)+(hash(gl_FragCoord.xy+.5)-.5)/255.,1); }`;

// mesh: { v, i }, n: number of pieces, wide, tall: pictures; clip: size of the clip's frames.
function tideGL(cv, mesh, n, wide, tall, clip, SH) {
  const g = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!g || !g.getExtension('EXT_color_buffer_float')) throw Error('"tide" needs WebGL2 with float targets'); g.getExtension('EXT_float_blend'); g.getExtension('OES_texture_float_linear'); const AF = g.getExtension('EXT_texture_filter_anisotropic');
  const prog = (vs, fs) => { const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(h)); g.attachShader(p, h); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const m = g.getActiveUniform(p, i).name.replace('[0]', ''); u[m] = g.getUniformLocation(p, m); } return { p, u }; };
  const FULL = '#version 300 es\nvoid main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,1,1); }', W = cv.width, H = cv.height;
  const main = prog(TIDE_VS, TIDE_FS), cast = prog(TIDE_VS, TIDE_SHADOW), deep = prog(TIDE_VS, TIDE_DEPTH), back = prog(FULL, TIDE_BACK), out = prog(FULL, TIDE_OUT);
  const empty = g.createVertexArray(), va = g.createVertexArray(); g.bindVertexArray(va); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, mesh.v, g.STATIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, mesh.i, g.STATIC_DRAW);
  [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([k, s, o]) => { g.enableVertexAttribArray(k); g.vertexAttribPointer(k, s, g.FLOAT, false, 32, o); });
  const par = (k, min, mag) => { g.texParameteri(k, g.TEXTURE_MIN_FILTER, min); g.texParameteri(k, g.TEXTURE_MAG_FILTER, mag); g.texParameteri(k, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(k, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); }, tex = (unit, kind) => { const t = g.createTexture(); g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(kind, t); return t; };
  const parts = tex(0, g.TEXTURE_2D); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA32F, TIDE_TX, n); par(g.TEXTURE_2D, g.NEAREST, g.NEAREST);
  const maps = [1, 2].map((u) => { const t = tex(u, g.TEXTURE_2D), f = g.createFramebuffer(); g.texStorage2D(g.TEXTURE_2D, 1, g.DEPTH_COMPONENT24, SH, SH); par(g.TEXTURE_2D, g.LINEAR, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_COMPARE_FUNC, g.LEQUAL); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, t, 0); g.drawBuffers([g.NONE]); return f; });
  [[3, wide, 1372, 936], [4, tall, 960, 2142]].forEach(([u, list, w, h]) => { const K = g.TEXTURE_2D_ARRAY; tex(u, K); const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = h; x.imageSmoothingQuality = 'high'; g.texStorage3D(K, 11, g.SRGB8_ALPHA8, w, h, Math.max(1, list.length)); list.forEach((im, i) => { x.drawImage(im, 0, 0, w, h); g.texSubImage3D(K, 0, 0, 0, i, w, h, 1, g.RGBA, g.UNSIGNED_BYTE, c); }); g.generateMipmap(K); par(K, g.LINEAR_MIPMAP_LINEAR, g.LINEAR); if (AF) g.texParameteri(K, AF.TEXTURE_MAX_ANISOTROPY_EXT, 16); });
  const film = [5, 6].map((u) => { const t = tex(u, g.TEXTURE_2D); g.texStorage2D(g.TEXTURE_2D, 8, g.RGBA8, ...clip); par(g.TEXTURE_2D, g.LINEAR_MIPMAP_LINEAR, g.LINEAR); return { t, u, key: -1 }; });
  const depth = g.createRenderbuffer(); g.bindRenderbuffer(g.RENDERBUFFER, depth); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT24, W, H);
  const sums = [7, 8].map((u) => { const t = tex(u, g.TEXTURE_2D), f = g.createFramebuffer(); g.texStorage2D(g.TEXTURE_2D, 8, g.RGBA16F, W, H); par(g.TEXTURE_2D, g.LINEAR_MIPMAP_LINEAR, g.LINEAR); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, depth); return { t, f, u }; });
  const R1 = (i, a, s) => (s + i * a) % 1, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nz = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const light = (d, c, r) => { const x = nz(X(Math.abs(d[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0], d)), y = X(d, x), q = (2 * r) / SH, cx = Math.round(dot(c, x) / q) * q, cy = Math.round(dot(c, y) / q) * q, D = Math.max(260, r * 2.4), k = 1 / r; return [x[0] * k, y[0] * k, -d[0] / D, 0, x[1] * k, y[1] * k, -d[1] / D, 0, x[2] * k, y[2] * k, -d[2] / D, 0, -cx * k, -cy * k, dot(c, d) / D, 1]; };
  return {
    // One set. s: { data: [Float32Array per slice of the shutter], cam(k), env, P, first, count, glass: [first, count], clear: [y0, y1] } into sum "k".
    set(k0, s, frames) {
      const { env: e, P } = s, sum = sums[k0], N3 = (l, v) => l && g.uniform3fv(l, v), slice = s.data.length; if (frames) frames.forEach((im, i) => { const F = film[i]; if (F.key === im) return; F.key = im; g.activeTexture(g.TEXTURE0 + F.u); g.bindTexture(g.TEXTURE_2D, F.t); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, clip[0], clip[1], g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); });
      const draw = ([a, c]) => c && g.drawElements(g.TRIANGLES, c, g.UNSIGNED_INT, a * 4), box = () => { const y0 = Math.max(0, Math.floor((1 - s.clear[1] / 800) * H)), y1 = Math.min(H, Math.ceil((1 - s.clear[0] / 800) * H)); g.enable(g.SCISSOR_TEST); g.scissor(0, y0, W, Math.max(1, y1 - y0)); };
      g.bindFramebuffer(g.FRAMEBUFFER, sum.f); g.disable(g.SCISSOR_TEST); g.clearColor(0, 0, 0, 1); g.depthMask(true); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.depthFunc(g.LEQUAL); const kd = nz(e.key.dir), kx = nz(X(Math.abs(kd[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0], kd)), ky = X(kd, kx); let was = -1;
      for (let k = 0; k < P; k++) {
        const sl = Math.floor((k * slice) / P); if (sl !== was) { was = sl; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, parts); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, TIDE_TX, n, g.RGBA, g.FLOAT, s.data[sl]); }
        const c = s.cam((sl + 0.5) / slice - 0.5), a = 6.2832 * R1(k, 0.6180339887, 0.2), r = Math.sqrt((((k * 7) % P) + 0.5) / P) * Math.tan(rad(e.key.size)), D0 = nz(kd.map((v, i) => v + (kx[i] * Math.cos(a) + ky[i] * Math.sin(a)) * r)), u1 = R1(k, 0.7548776662, 0.5), u2 = (((k * 5) % P) + 0.5) / P, y1 = 0.08 + 0.92 * u2, r1 = Math.sqrt(1 - y1 * y1), D1 = [Math.cos(6.2832 * u1) * r1, y1, Math.sin(6.2832 * u1) * r1], C1 = e.dome.lo.map((v, i) => 2 * mix(v, e.dome.hi[i], Math.pow(y1, 0.7)));
        const reach = e.reach ?? c.reach, mid = e.center ?? c.at, L0 = light(D0, mid, reach), L1 = light(D1, mid, reach), sea = e.sea === undefined ? [0, 0, 0, 0] : [1, e.sea, 0, 0];
        g.bindVertexArray(va); g.disable(g.BLEND); g.enable(g.DEPTH_TEST); g.depthMask(true); g.disable(g.SCISSOR_TEST); g.viewport(0, 0, SH, SH); g.useProgram(cast.p); g.uniform1i(cast.u.uParts, 0); g.uniform2f(cast.u.uJit, 0, 0); g.uniform4f(cast.u.uSea, ...sea); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1.5, 2); g.colorMask(false, false, false, false);
        for (let j = 0; j < 2; j++) { g.bindFramebuffer(g.FRAMEBUFFER, maps[j]); g.clear(g.DEPTH_BUFFER_BIT); g.uniformMatrix4fv(cast.u.uVP, false, j ? L1 : L0); draw(s.solid); }
        g.disable(g.POLYGON_OFFSET_FILL); g.bindFramebuffer(g.FRAMEBUFFER, sum.f); g.viewport(0, 0, W, H); g.clear(g.DEPTH_BUFFER_BIT); box();
        const la = 6.2832 * R1(k, 0.8191725134, 0.13), lr = Math.sqrt((((k * 11) % P) + 0.5) / P) * c.ap, ox = Math.cos(la) * lr, oy = Math.sin(la) * lr, eye = c.eye.map((v, i) => v + c.x[i] * ox + c.y[i] * oy), T = c.tan, as = W / H, zn = 2, zf = e.far ?? 900, F = c.focus, j0 = R1(k, 0.7548776662, 0.5) - 0.5, j1 = R1(k, 0.569840291, 0.5) - 0.5, jx = (2 * j0) / W, jy = (2 * j1) / H;
        const row = (v, w) => [v[0] * w, v[1] * w, v[2] * w, -dot(v, eye) * w], rx = row(c.x, 1 / (T * as)), ry = row(c.y, 1 / T), rz = row(c.z, 1), px = ox / (F * T * as), py = oy / (F * T), z1 = -(zf + zn) / (zf - zn), z2 = (-2 * zf * zn) / (zf - zn), VP = []; for (let j = 0; j < 4; j++) VP.push(rx[j] - rz[j] * px, ry[j] - rz[j] * py, rz[j] * z1 + (j === 3 ? z2 : 0), -rz[j]);
        g.useProgram(deep.p); g.uniform1i(deep.u.uParts, 0); g.uniform4f(deep.u.uSea, ...sea); g.uniformMatrix4fv(deep.u.uVP, false, VP); g.uniform2f(deep.u.uJit, jx, jy); draw(s.solid); g.colorMask(true, true, true, true);
        g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.depthMask(false); g.useProgram(main.p); const u = main.u; g.uniform1i(u.uParts, 0); g.uniform1i(u.uSh0, 1); g.uniform1i(u.uSh1, 2); g.uniform1i(u.uWide, 3); g.uniform1i(u.uTall, 4); g.uniformMatrix4fv(u.uVP, false, VP); g.uniform2f(u.uJit, jx, jy); g.uniform1f(u.uWeight, 1 / P); g.uniform1f(u.uSeed, R1(k, 0.6180339887, 0.4)); g.uniform1f(u.uPx, (2 * T) / H); g.uniform1f(u.uT, s.t); g.uniform1f(u.uClear, e.glass ?? 1); g.uniform4f(u.uSea, ...sea); g.uniform4f(u.uWet, e.wet ? 1 : 0, 0, 0, 0);
        N3(u.uEye, eye); g.uniformMatrix4fv(u.uL0, false, L0); g.uniformMatrix4fv(u.uL1, false, L1); N3(u.uD0, D0); N3(u.uD1, D1); N3(u.uC0, e.key.color); N3(u.uC1, C1); N3(u.uBounce, e.bounce); N3(u.uFog, e.fog.color); g.uniform4f(u.uFogK, e.fog.from, e.fog.k, e.fog.max ?? 1, 0); N3(u.uEnvLo, e.env.lo); N3(u.uEnvHi, e.env.hi); N3(u.uGlowD, nz(e.env.dir || kd)); N3(u.uGlowC, e.env.glow); g.uniform3f(u.uSoft, 0.35 / (2 * reach), (e.dome.soft ?? 1.5) / (2 * reach), (4 * reach) / SH + 0.06);
        const pt = (e.lamps || []).slice(0, 8); g.uniform1i(u.uPn, pt.length); if (pt.length) { g.uniform4fv(u.uPt, pt.flatMap((l) => [...l.pos, l.r])); g.uniform4fv(u.uPc, pt.flatMap((l) => [...l.color, 0])); }
        g.depthFunc(g.EQUAL); draw(s.solid); g.depthFunc(g.LEQUAL);
        const b = back.u, v = e.back; g.useProgram(back.p); g.bindVertexArray(empty); N3(b.uCx, c.x); N3(b.uCy, c.y); N3(b.uCz, c.z); N3(b.uEye, c.eye); N3(b.uLo, v.lo); N3(b.uHi, v.hi); N3(b.uSun, nz(v.sun)); N3(b.uSunC, v.sunC); N3(b.uDeep, v.deep || [0, 0, 0]); g.uniform4f(b.uLens, T, F, ox, oy); g.uniform4f(b.uJ, j0, j1, 0, 0); g.uniform4f(b.uMode, v.mode, 0, v.clouds ?? 0, v.stars ?? 0); g.uniform4f(b.uClip, ...(v.clip || [0, 0, 1, 0])); g.uniform2f(b.uRes, W, H); g.uniform1f(b.uWeight, 1 / P); g.uniform1f(b.uT, s.t); g.uniform1f(b.uDark, dark ? 1 : 0); g.uniform1i(b.uA, 5); g.uniform1i(b.uB, 6); const rg = [...(v.rings || []), [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]].slice(0, 4); g.uniform4fv(b.uRing, rg.flat()); g.drawArrays(g.TRIANGLES, 0, 3);
        g.useProgram(main.p); g.bindVertexArray(va); draw(s.glass); g.depthMask(true);
      }
      g.disable(g.BLEND); g.disable(g.DEPTH_TEST); g.disable(g.SCISSOR_TEST); g.activeTexture(g.TEXTURE0 + sum.u); g.bindTexture(g.TEXTURE_2D, sum.t); g.generateMipmap(g.TEXTURE_2D);
    },
    // Both sets on the frame. line: { y, slope, amp, phase, lens } or null.
    show({ line, exposure = 1, bloom = 0.35, vignette = 0.25, grain = 0.03, tint = [1, 1, 1], flash = 0, t, only = 0 }) { const u = out.u; g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, W, H); g.bindVertexArray(empty); g.useProgram(out.p); g.uniform1i(u.uSa, line ? 7 : 7 + only); g.uniform1i(u.uSb, 8); g.uniform4f(u.uPost, exposure, bloom, vignette, grain); g.uniform4f(u.uLine, line?.y ?? 0, line?.slope ?? 0, line?.amp ?? 0, line ? 1 : 0); g.uniform4f(u.uLine2, line?.phase ?? 0, line?.lens ?? 16, 0, 0); g.uniform3fv(u.uTint, tint); g.uniform3f(u.uFlash, flash, flash, flash); g.uniform2f(u.uRes, W, H); g.uniform1f(u.uT, t); g.drawArrays(g.TRIANGLES, 0, 3); g.finish(); },
  };
}
