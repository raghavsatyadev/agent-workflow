// The renderer of the "cabin" beat: the front of a car seen from inside. Loaded before voice-cabin.js.
// Pass 1 draws the world outside (out of focus: sky, hills, road, trees, lamps, brake lights, a visitor) into a small picture.
// Pass 2 is the mean of P samples: rounded slabs (phones, mount, prints) on the dashboard, lit from behind by the sun or the lamps of the road.
// All samples are fixed series, so the same time gives the same picture.
const CBN = 24;
const CAB_VS = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0,1); }`;
const CAB_WORLD = `#version 300 es
precision highp float; out vec4 o;
uniform vec2 uRes; uniform float uDark,uS,uB,uSunK,uPark; uniform vec4 uBrake,uCat; uniform vec2 uHead;  // uBrake: distance, on, x. uCat: x, y, on, eyes
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float n1(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }
float disc(vec2 p, vec2 c, float r, float s){ return smoothstep(r+s,r-s,length(p-c)); }
float seg(vec2 p, vec2 a, vec2 b){ vec2 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)); }
// The car stands on a driveway: a garage, a door with a lamp, a window, hedges. w: metres on the front wall, s: blur in metres.
float box(vec2 w, vec2 c, vec2 h, float s){ vec2 q=abs(w-c)-h; return smoothstep(s,-s,q.x)*smoothstep(s,-s,q.y); }
vec3 home(vec2 p, vec3 sky, float b){
  float H=15.,s=b*H; vec2 w=vec2(p.x*H,p.y*H+1.25); vec3 c=sky, day=vec3(1.); float yy=max(-p.y,.02), Z=min(1.25/yy,H), X=p.x*Z;
  for(int i=0;i<9;i++){ float k=float(i); vec2 q=vec2(-9.+2.4*k+h1(k+3.),2.2+1.7*h1(k+8.)+(k<3.||k>6.?1.0:0.)); c=mix(c,mix(vec3(.17,.15,.06),vec3(.25,.19,.08),h1(k)),disc(w,q,1.7+.8*h1(k+5.),s+.25)); }
  vec3 wall=vec3(.60,.46,.33)*(.94+.06*sin(w.y*22.)*smoothstep(.25,.05,s)); float roof=smoothstep(-s,s,w.y-2.95)*smoothstep(s,-s,w.y-2.95-2.1*(1.-abs(w.x-.9)/5.2)); c=mix(c,vec3(.23,.115,.075),roof);
  c=mix(c,wall,box(w,vec2(.9,1.45),vec2(4.6,1.55),s)); c=mix(c,vec3(.80,.74,.64),box(w,vec2(.9,2.93),vec2(5.0,.10),s));
  c=mix(c,vec3(.86,.80,.70),box(w,vec2(-.55,1.2),vec2(1.85,1.28),s)); vec3 gate=vec3(.70,.62,.51)*(1.-.42*smoothstep(.09+s*.5,.0,abs(fract(w.y/.56)-.5)*.56)); c=mix(c,gate,box(w,vec2(-.55,1.1),vec2(1.68,1.12),s));
  c=mix(c,vec3(.80,.74,.64),box(w,vec2(2.55,1.12),vec2(.62,1.16),s)); c=mix(c,vec3(.30,.095,.045),box(w,vec2(2.55,1.05),vec2(.50,1.06),s)); c=mix(c,vec3(.80,.74,.64),box(w,vec2(4.35,1.45),vec2(.80,.70),s));
  c=mix(c,vec3(.13,.15,.055)*(.8+.5*n1(w.x*5.)),smoothstep(s,-s,w.y-(1.25+.30*n1(w.x*1.7)))*(smoothstep(-3.0+s,-3.0-s,w.x)+smoothstep(5.1-s,5.1+s,w.x)));
  vec3 lawn=mix(vec3(.15,.17,.045),vec3(.24,.23,.065),n1(X*2.3+n1(Z*1.4)*4.)); float edge=.05+b*Z*.8; vec3 dr=vec3(.44,.385,.315)*(.93+.10*n1(X*3.+Z*2.)); dr*=1.-.30*smoothstep(.10+b*Z*Z*.4,.0,abs(fract(Z/3.2)-.5)*3.2);
  vec3 gd=mix(lawn,dr,smoothstep(2.15+edge,2.15-edge,abs(X+.45))); gd*=mix(.62,1.,smoothstep(H,H-3.,Z)); c=mix(c,gd,smoothstep(s,-s,w.y));
  c*=mix(vec3(.92,.80,.66),vec3(.050,.066,.125),uDark); vec2 l=vec2(1.62,2.18); float ld=length((w-l)*vec2(1.,.85)); vec3 al=c/mix(vec3(.92,.80,.66),vec3(.050,.066,.125),uDark);
  c=mix(sky,c,clamp(box(w,vec2(0.,-3.),vec2(99.,5.95),s)+roof+.75,0.,1.)); c+=al*vec3(1.25,.70,.28)*uDark*(exp(-ld*.62)*1.5+.05)*step(w.y,3.4); c+=al*vec3(.9,.52,.22)*uDark*smoothstep(1.,-1.,w.y)*exp(-abs(X-1.)*.5)*exp(-(H-Z)*.22)*.5;
  float win=box(w,vec2(4.35,1.45),vec2(.68,.58),s)*(1.-.6*smoothstep(.10+s*.5,.0,abs(w.x-4.35))); c=mix(c,mix(vec3(1.05,.72,.36),vec3(1.9,1.10,.42),uDark),win); c+=mix(vec3(.5,.33,.15),vec3(2.4,1.6,.70),uDark)*smoothstep(.17+s*.6,.10,ld)+vec3(.9,.5,.18)*uDark*exp(-ld*2.6)*.6; return c; }
void main(){
  vec2 p=(gl_FragCoord.xy/uRes-.5)*vec2(2.4,1.5); float day=1.-uDark; vec3 c; float b=uB;
  // Sky, sun, hills.
  float y=max(p.y,0.); vec3 sd=mix(vec3(1.02,.66,.33),vec3(.24,.36,.48),smoothstep(0.,.42,y)), sn=mix(vec3(.040,.062,.120),vec3(.006,.011,.030),smoothstep(0.,.6,y));
  vec2 sun=mix(vec2(.17,.105),vec2(.46,.26),uPark); float sl=length((p-sun)*vec2(1.,1.15));
  sd+=vec3(2.2,1.7,.9)*smoothstep(.052,.040,sl)*uSunK+vec3(.9,.50,.18)*exp(-sl*sl*40.)*uSunK+vec3(.5,.24,.07)*exp(-sl*3.4)*uSunK; c=mix(sd,sn,uDark);
  float hill=.045+.030*n1(p.x*3.1+4.)+.018*n1(p.x*7.+9.); c=mix(c,mix(vec3(.42,.40,.34),vec3(.012,.018,.034),uDark),smoothstep(hill+b,hill-b,p.y)*.8);
  if(uPark>.5) c=home(p,mix(sd,sn,uDark),b); else {
  // Ground, road.
  float g=smoothstep(b*.7,-b*.7,p.y); float yy=max(-p.y,.012), Z=1.25/yy, X=p.x*Z, bz=b*Z*Z/1.25*.75+.05, bx=b*Z*.9+.02;
  vec3 f=mix(vec3(.30,.27,.075),vec3(.20,.21,.05),n1(X*.35+n1((Z+uS)*.16)*3.)); f*=.72+.5*n1((Z+uS)*.5+X*.2)/(1.+bz*.3);
  float road=smoothstep(3.7+bx,3.7-bx,abs(X)); vec3 rd=vec3(.135,.120,.105)*(.92+.16*n1((Z+uS)*.8)/(1.+bz*.4)); vec3 gr=mix(f,rd,road);
  float dz=fract((Z+uS)/9.); float dash=smoothstep(.0,.0+min(.5,bz/9.),dz)*smoothstep(.36+min(.5,bz/9.),.36,dz); gr+=vec3(.62,.44,.10)*dash*smoothstep(.10+bx,.10-bx,abs(X))*min(1.,.2/(bx+.08)+.15);
  gr+=vec3(.52,.50,.44)*smoothstep(.10+bx,.10-bx,abs(abs(X)-3.35))*min(1.,.2/(bx+.08)+.1);
  // Night: only the beam shows the ground.
  float beam=exp(-pow(X/(2.6+Z*.16),2.))*smoothstep(1.6,6.,Z)*exp(-Z/34.)*1.9; vec3 gn=gr*vec3(.030,.045,.09)+gr*beam*vec3(1.05,.92,.70); c=mix(c,mix(gr*vec3(.92,.70,.50)+vec3(.34,.20,.08)*exp(-pow((p.x-.17)*5.,2.))*smoothstep(-.42,.0,p.y)*road,gn,uDark),g);
  // Trees beside the road: they pass. Far ones first.
  for(int i=0;i<18;i++){ float k=float(i), z=4.5+mod(h1(k)*150.+k*8.4-uS,150.); float side=h1(k+7.)>.5?1.:-1.; float x=side*(6.2+9.*h1(k+3.)), hh=3.2+3.2*h1(k+5.); vec2 q=vec2(x,hh*.62-1.25)/z; float r=hh*.40/z, s=b+r*.18+.4/z/z;
    float m=max(disc(p,q,r,s),max(disc(p,q+vec2(r*.8,-r*.25),r*.72,s),disc(p,q+vec2(-r*.75,-r*.35),r*.7,s))); float tk=smoothstep(r*.16+s,0.,abs(p.x-q.x))*smoothstep(q.y+s,q.y-s,p.y)*smoothstep(-1.25/z-s,-1.25/z+s,p.y);
    float a=clamp(max(m,tk*.8),0.,1.)*smoothstep(4.5,8.,z)*smoothstep(150.,110.,z); vec3 lit=mix(mix(vec3(.055,.055,.020),vec3(.30,.20,.10),clamp(z/130.,0.,1.)),vec3(.006,.010,.016)+vec3(.10,.10,.05)*exp(-z/22.)*exp(-abs(x)*.12),uDark);
    if(day>.5) lit+=vec3(.35,.24,.08)*smoothstep(r,-r,length(p-q-vec2(r*.5,r*.5))-r*.3)*.5; c=mix(c,lit,a); }
  // Lamps of the road at night, light that falls through the leaves by day. Out of focus each one is a disc.
  for(int i=0;i<10;i++){ float k=float(i)+31., z=5.+mod(k*21.-uS,210.); float side=mod(k,2.)>.5?1.:-1.; vec2 q=vec2(side*5.4,3.9)/z; float r=.017+.10/z; float a=disc(p,q,r,.004)*(.72+.28*smoothstep(r*.6,r,length(p-q)));
    float on=smoothstep(5.,9.,z)*smoothstep(210.,120.,z); c+=uDark*on*a*vec3(1.5,.92,.42)*(.30+2.2/z+.25)+uDark*on*vec3(.5,.3,.12)*exp(-length(p-q)*(9.+z*.2))*.35; }
  if(day<.5) for(int i=0;i<9;i++){ float k=float(i)+70.; vec2 q=vec2(h1(k)*2.2-1.1,.035+.05*h1(k+2.)); c+=mix(vec3(1.,.8,.5),vec3(.6,.75,1.),h1(k+4.))*disc(p,q,.011+.008*h1(k+6.),.003)*.22; }
  }
  // The car in front: only its lights.
  if(uBrake.y>.001){ float z=uBrake.x; vec2 a=vec2(uBrake.z-.72,-.45)/z, e=vec2(uBrake.z+.72,-.45)/z; float r=.016+.17/z; vec2 w=p*z-vec2(uBrake.z,0.); float sf=min(b*z*.7,.35); vec2 q=abs(w-vec2(0,-.62))-vec2(.78,.24); float lo=length(max(q,0.))+min(max(q.x,q.y),0.)-.16; q=abs(w-vec2(0,-.10))-vec2(.58-.42*(w.y+.10),.22); float hi=length(max(q,0.))+min(max(q.x,q.y),0.)-.12; q=abs(w-vec2(0,-.10))-vec2(.46-.38*(w.y+.10),.13); float gl=length(max(q,0.))+min(max(q.x,q.y),0.)-.06;
    float on=min(1.,uBrake.w)*smoothstep(sf,-sf,min(lo,hi)), un=smoothstep(.5+sf,-.1,length((w-vec2(0,-1.02))*vec2(.55,3.)))*.75; c*=1.-un*min(1.,uBrake.w); c=mix(c,mix(vec3(.050,.038,.032),vec3(.007,.007,.011),uDark),on); c=mix(c,mix(vec3(.42,.30,.19),vec3(.030,.034,.055),uDark),on*smoothstep(sf*.6,-sf*.6,gl)*.8);
    float l=max(disc(p,a,r,.005),disc(p,e,r,.005)); c=mix(c,vec3(2.2,.10,.05),l*uBrake.y); c+=vec3(1.,.05,.02)*uBrake.y*(exp(-length(p-a)*16.)+exp(-length(p-e)*16.))*.26; }
  // The visitor on the bonnet: a dark shape with two eyes, close to the glass and out of focus.
  if(uCat.z>.001){ vec2 q=(p-uCat.xy)/.205; float s=.03, w=uHead.y; vec2 hd=vec2(uHead.x*.04,.315);
    float d=(length((q-vec2(.015,-.10))/vec2(.225,.36))-1.)*.24, k; for(int i=0;i<2;i++){ float e=i==0?-1.:1.; d=min(d,(length((q-vec2(e*.10,-.34))/vec2(.145,.115))-1.)*.12); }
    float hdd=(length((q-hd)/vec2(.170,.140))-1.)*.15; k=clamp(.5+.5*(hdd-d)/.17,0.,1.); d=mix(hdd,d,k)-.17*k*(1.-k);
    for(int i=0;i<2;i++){ float e=i==0?-1.:1.; vec2 r=q-hd-vec2(e*.105,.150); r.x*=e; float t=max(-r.y-.09,max(r.x*.92+r.y*.46-.042,-r.x*.92+r.y*.46-.062)); d=min(d,t); }
    float tw=.05*sin(w*1.7); vec2 tq=q-vec2(.20,-.40); vec2 c0=vec2(0.,-.02); for(int i=1;i<9;i++){ float u=float(i)/8.; vec2 c1=vec2(.31*sin(u*2.2),-.02+.34*u*u+tw*u); d=min(d,seg(tq,c0,c1)-.038+.006*u); c0=c1; }
    float m=smoothstep(s,-s,d)*uCat.z; vec3 fur=mix(vec3(.030,.020,.013),vec3(.004,.005,.009),uDark); float rim=smoothstep(.035,.0,abs(d+.012))*m*smoothstep(-.5,.3,q.y); c=mix(c,fur,m); c+=rim*mix(vec3(.62,.36,.14),vec3(.08,.12,.22),uDark)*.45;
    for(int i=0;i<2;i++){ float e=i==0?-1.:1.; float v=length(q-hd-vec2(e*.068+uHead.x*.025,.0)); c+=smoothstep(.034,.012,v)*uCat.w*uCat.z*mix(vec3(.95,.72,.18),vec3(.55,1.1,.30),uDark); } }
  o=vec4(pow(clamp(c*.5,0.,1.),vec3(1./2.2)),1.); }`;
const CAB_FRAG = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray; const int N=${CBN};
uniform int uN; uniform vec2 uRes; uniform vec4 uSeed; uniform float uW,uDark,uS,uV,uT,uGlow,uLensOn;
uniform vec3 uEye,uCx,uCy,uCz,uLens; uniform vec2 uDive; uniform vec3 uSunC,uLamp; uniform float uThread; uniform vec4 uTh0,uTh1;
uniform vec4 uPos[N],uHalf[N],uMat[N],uScr[N],uCol[N],uFx[N]; uniform mat3 uRot[N];   // uMat: kind, layer, layer 2, mix. uScr: half w, half h, y, dim. uFx: old, gloss, blur, light
uniform sampler2DArray uTex,uPic; uniform sampler2D uWorld; out vec4 o;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return ns(p)*.5+ns(p*2.03+7.)*.27+ns(p*4.1+3.)*.23; }
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
vec3 world(vec3 d, float lod){ vec2 p=d.xy/max(.05,-d.z)+uDive; return lin(textureLod(uWorld,clamp(p/vec2(2.4,1.5)+.5,.002,.998),lod).rgb)*2.; }
float hit(int i, vec3 ro, vec3 rd, out vec3 n, out vec3 p){
  vec3 oc=ro-uPos[i].xyz,h=uHalf[i].xyz; float br=dot(h,h),b0=dot(oc,rd); if(dot(oc,oc)-b0*b0>br) return -1.;
  vec3 q=oc*uRot[i],d=rd*uRot[i],m=1./d,k=abs(m)*h,a=-m*q-k,z=-m*q+k; float t=max(max(a.x,a.y),a.z),f=min(min(z.x,z.y),z.z),r=uPos[i].w;
  if(t>f||t<1e-3) return -1.; p=q+d*t; vec2 e=abs(p.xy)-(h.xy-r);
  if(e.x>0.&&e.y>0.&&dot(e,e)>r*r){ vec2 c=sign(p.xy)*(h.xy-r),w=q.xy-c; float A=dot(d.xy,d.xy),B=dot(w,d.xy),D=B*B-A*(dot(w,w)-r*r); if(D<0.||A<1e-9) return -1.; float s=(-B-sqrt(D))/A; if(s<t||s>f) return -1.; t=s; p=q+d*t; n=vec3((p.xy-c)/r,0.); }
  else n=-sign(d)*step(a.yzx,a.xyz)*step(a.zxy,a.xyz); return t; }
float trace(vec3 ro, vec3 rd, int skip, out int id, out vec3 n, out vec3 p){ float T=1e9; id=-1; vec3 a,b; for(int i=0;i<N;i++){ if(i>=uN) break; if(i==skip) continue; float t=hit(i,ro,rd,a,b); if(t>0.&&t<T){ T=t; id=i; n=a; p=b; } } return T; }
float shut(vec3 ro, vec3 rd, float far, int skip){ vec3 a,b; float v=1.; for(int i=0;i<N;i++){ if(i>=uN) break; if(i==skip) continue; float t=hit(i,ro,rd,a,b); if(t>0.&&t<far) return 0.; } return v; }
// Light that comes over the shoulder of the viewer: a dim cabin and the brighter road light that wanders over every shiny thing.
vec3 cabin(vec3 d){ float u=d.x*1.5+d.y*.85, w=fract(u*.55-uS*.021+.2), band=smoothstep(.0,.10,w)*smoothstep(.34,.16,w)+.5*smoothstep(.42,.45,w)*smoothstep(.53,.49,w);
  vec3 c=mix(vec3(.055,.052,.050),vec3(.006,.007,.010),uDark); c+=uSunC*band*mix(.16,.0,uDark)+uLamp*band*.42; c+=mix(vec3(.10,.085,.06),vec3(.01,.014,.024),uDark)*smoothstep(.15,.8,abs(d.x)); return c; }
// Fine scratches of a long life in a pocket with keys: thin lines at fixed places.
float scratch(vec2 p, float sd){ float v=0.; for(int i=0;i<16;i++){ float k=float(i)+sd; vec2 c=vec2(hash(vec2(k,1.))-.5,hash(vec2(k,2.))-.5)*vec2(6.8,14.); float a=(hash(vec2(k,3.))-.5)*2.4+(hash(vec2(k,4.))>.6?1.2:0.),l=.35+1.7*pow(hash(vec2(k,5.)),2.); vec2 d=vec2(cos(a),sin(a)),q=p-c; float s=clamp(dot(q,d),-l,l); q-=d*s; q+=vec2(-d.y,d.x)*.03*sin(s*3.+k); v+=smoothstep(.028,.006,length(q))*(1.-abs(s)/l)*(.35+.65*hash(vec2(k,6.))); } return min(v,1.); }
vec3 shade(int id, vec3 n0, vec3 p, vec3 P, vec3 rd, vec3 L, float sh, float ao){
  vec3 h=uHalf[id].xyz; float bev=uHalf[id].w,r=uPos[id].w,kind=uMat[id].x,old=uFx[id].x; vec2 e=abs(p.xy)-(h.xy-r); float sd=length(max(e,0.))+min(max(e.x,e.y),0.)-r; bool face=abs(n0.z)>.5; vec3 n;
  if(face){ vec2 g=e.x>0.&&e.y>0.?normalize(e)*sign(p.xy):e.x>e.y?vec2(sign(p.x),0):vec2(0,sign(p.y)); n=normalize(n0+vec3(g*max(0.,1.+sd/bev)*.9,0)); } else n=normalize(n0+vec3(0,0,p.z/h.z*.8));
  vec3 nw=uRot[id]*n,base=uCol[id].rgb,em=vec3(0); float gloss=uFx[id].y,rough=0.; vec3 amb=mix(vec3(.40,.37,.33),vec3(.030,.036,.055),uDark)+mix(vec3(0),vec3(.05,.024,.008),uDark)*smoothstep(12.,0.,P.y);
  if(kind>.5&&kind<1.5){                                                 // A phone.
    if(face&&n0.z>0.){ vec2 q=p.xy-vec2(0,uScr[id].z),s=q/uScr[id].xy; base=vec3(.006); rough=0.;
      vec2 ed=abs(q)-uScr[id].xy; float in_=smoothstep(.012,-.012,length(max(ed+uCol[id].a,0.))+min(max(ed.x,ed.y)+uCol[id].a,0.)-uCol[id].a);
      vec2 uv=vec2(.5+.5*s.x,.5-.5*s.y); vec3 a=lin(texture(uTex,vec3(uv,uMat[id].y)).rgb),b=lin(texture(uTex,vec3(uv,uMat[id].z)).rgb); em=mix(a,b,uMat[id].w)*in_*uScr[id].w*mix(.92,.95,uDark); if(old>.5) em+=mix(vec3(.009,.0088,.0095),vec3(.0065,.0075,.011),uDark)*in_*(1.-.45*length(s*vec2(.8,.7)));
      if(old>.5){ float hb=length(p.xy-vec2(0,-h.y+.98)); base+=vec3(.05)*smoothstep(.03,.0,abs(hb-.55)); base+=vec3(.02)*smoothstep(.52,.45,hb); vec2 sp=abs(p.xy-vec2(0,h.y-.80))-vec2(.62,.0); base=mix(base,vec3(.0015),smoothstep(.09,.05,length(max(sp,0.)))); base+=vec3(.03,.034,.05)*smoothstep(.12,.06,length(p.xy-vec2(-1.35,h.y-.80)));
        float w=fbm(p.xy*vec2(1.3,.9)+3.); rough=.35*w; em*=1.-.10*smoothstep(.45,.8,w); }
      else { base=mix(base,uCol[id].rgb,smoothstep(-.13,-.08,sd)); float hole=length(p.xy-vec2(0,uScr[id].y-.38)); em*=smoothstep(.15,.17,hole); } }
    else { if(old>.5){ float w=fbm(p.xy*3.+p.z*5.); base=mix(base,vec3(.42,.40,.37),smoothstep(.58,.74,w)*.55*smoothstep(-.5,.1,sd+.2)); gloss*=.6; } } }
  else if(kind>1.5&&kind<2.5){ if(face&&n0.z>0.){ vec2 b=h.xy-uScr[id].z,s=p.xy/b; base=vec3(.80,.77,.70); if(max(abs(s.x),abs(s.y))<1.){ vec2 uv=vec2(.5+.5*s.x,.5-.5*s.y); float l=uFx[id].z; vec3 im=lin(texture(uPic,vec3(uv,uMat[id].y)).rgb); if(uScr[id].x>0.){ vec2 z=(uv-uCol[id].xy)*vec2(1.,.5625); float m=smoothstep(uCol[id].z+.01,uCol[id].z-.01,length(z))*uScr[id].x; if(uCol[id].w>0.) im=mix(im,vec3(.117,.117,.127),smoothstep(1.02,.98,length((uv-uCol[id].xy)/uCol[id].zw))*uScr[id].x); else { vec3 bl=vec3(0); for(int k=0;k<12;k++){ float a=float(k)*2.4,rr=.075*sqrt((float(k)+.5)/12.); bl+=lin(textureLod(uPic,vec3(uv+rr*vec2(cos(a),sin(a)*1.78),uMat[id].y),5.2).rgb); } im=mix(im,bl/12.,m); } } base=im*mix(1.12,2.1,uDark); amb=mix(vec3(.80,.77,.72),vec3(.42,.43,.47),uDark); } }
    else base=vec3(.62,.60,.55); if(uScr[id].y>0.&&face){ float k=smoothstep(uScr[id].z*.95,uScr[id].z*.70,min(h.x-abs(p.x),h.y-abs(p.y))); base=mix(base,vec3(1.,.36,.05),k*uScr[id].y); em+=vec3(.55,.17,.02)*k*uScr[id].y; } gloss=.10; }
  else if(kind>2.5&&kind<3.5){ if(face&&n0.z>0.){ vec4 c=uCol[id]; vec2 uv=c.xy+vec2(.5+.5*p.x/h.x,.5-.5*p.y/h.y)*c.zw; em=lin(texture(uTex,vec3(uv,uMat[id].y)).rgb)*mix(.95,.98,uDark); base=vec3(0); } else base=vec3(.3); gloss=.10; }
  else { rough=.6; base*=.8+.4*fbm(P.xy*4.+P.z); }
  float nl=max(0.,dot(nw,L)); vec3 c=base*(amb*mix(.45,1.,ao)+uSunC*nl*sh*1.0+uLamp*(.35+.65*max(0.,nw.y))*.5);
  vec3 rf=reflect(rd,nw); float F=.04+.96*pow(1.-max(0.,dot(-rd,nw)),5.); vec3 env=rf.z<-.02?world(rf,4.)*.55*step(0.,rf.y+.25):cabin(rf);
  c+=em+env*mix(F,.5*F+.05,rough)*gloss*mix(.6,1.,ao);
  if(kind>.5&&kind<1.5&&face&&n0.z>0.){ c+=cabin(rf)*(old>.5?.18+.62*smoothstep(-.7,.7,sin(p.x*.30+p.y*.17-uS*.045+1.)):.06+.60*smoothstep(.35,.95,sin(p.x*.42+p.y*.24-uS*.045+1.)))*mix(.35,.22,step(.001,dot(em,vec3(1))))*(old>.5?.40:.46)*mix(1.,.75,uDark); if(old<.5){ float w=p.x*.55+p.y*.35+rf.x*9.-1.2, g=smoothstep(-1.6,-1.2,w)*smoothstep(1.2,.9,w)+.6*smoothstep(1.7,1.9,w)*smoothstep(2.6,2.4,w); c+=g*(uSunC*.10+uLamp*.10+mix(vec3(.08),vec3(.040,.056,.096),uDark))*mix(1.,.13,step(.001,dot(em,vec3(1)))); } if(old>.5){ float s=scratch(p.xy,3.); c+=s*(cabin(rf)*1.6+mix(vec3(.05),vec3(.012),uDark)); } }
  if(kind>.5&&kind<1.5&&old>.5&&face&&n0.z>0.){ vec2 q=p.xy/h.xy; float e=smoothstep(-.30,-.03,sd), s=.30+.70*smoothstep(-.6,1.,q.x*.6+q.y*.6); c+=e*s*mix(vec3(.30,.21,.125),vec3(.060,.080,.135),uDark); }     // Light along the worn edge.
  return c; }
vec3 hemi(vec3 n, vec2 u){ float a=6.2832*u.x,z=2.*u.y-1.,s=sqrt(max(0.,1.-z*z)); return normalize(n*1.001+vec3(s*cos(a),s*sin(a),z)); }
void main(){
  vec2 fr=gl_FragCoord.xy; float j=hash(fr),j2=hash(fr+71.7); vec2 pc=(fr+uSeed.xy-.5-uRes*.5)/uRes.y*2.*uLens.x; vec3 d0=pc.x*uCx+pc.y*uCy-uCz,ro=uEye; vec3 far=normalize(d0);
  if(uLens.y>0.){ float a=6.2832*fract(uSeed.z+j*.06),rr=sqrt(uSeed.w)*uLens.y; vec3 q=uEye+d0*uLens.z; ro+=(uCx*cos(a)+uCy*sin(a))*rr; d0=(q-ro)/uLens.z; }
  vec3 rd=normalize(d0),n,p,c; int id; float t=trace(ro,rd,-1,id,n,p); vec2 ju=vec2(fract(uSeed.x*7.+j),fract(uSeed.y*5.+j2));
  vec3 L=normalize(mix(vec3(.36,.34,-.80),vec3(-.35,.80,-.50),uDark)+(vec3(ju,fract(j+j2+uSeed.z))-.5)*.16);
  float tf=rd.y<0.?-ro.y/rd.y:1e9; vec3 G=ro+rd*tf; bool dash=tf<t&&G.z>-23.-G.x*G.x*.004&&abs(G.x)<70.;
  if(dash){ vec3 P=G; float leather=fbm(P.xz*9.)*.5+ns(P.xz*26.)*.5; vec3 base=vec3(.034,.031,.029)*(.65+.7*leather)*mix(1.,.8,uDark); vec3 nn=normalize(vec3((ns(P.xz*13.)-.5)*.10,1.,(ns(P.xz*13.+40.)-.5)*.10));
    float slot=smoothstep(.10,.04,abs(P.z+19.+P.x*P.x*.003))+smoothstep(.10,.04,abs(P.z+17.9+P.x*P.x*.003))+smoothstep(.10,.04,abs(P.z+16.8+P.x*P.x*.003)); slot*=smoothstep(24.,23.,abs(P.x)); base*=1.-.8*min(1.,slot);
    float sh=shut(P+vec3(0,.02,0),L,60.,-1),ao=shut(P+vec3(0,.02,0),hemi(vec3(0,1,0),ju),9.,-1); vec3 amb=mix(vec3(.62,.54,.44),vec3(.030,.040,.070),uDark);
    c=base*(amb*ao*1.6+uSunC*max(0.,L.y)*sh*1.5+uLamp*ao*1.2); vec3 rf=reflect(rd,nn); float F=.03+.6*pow(1.-max(0.,-rd.y),4.); int i2; vec3 a2,b2; float t2=trace(P+vec3(0,.02,0),rf,-1,i2,a2,b2);
    vec3 rc=i2>=0?(uMat[i2].x>.5&&uMat[i2].x<1.5&&a2.z>.5?vec3(.35,.26,.18)*uScr[i2].w*mix(.5,.35,uDark):uCol[i2].rgb*.2):world(rf,5.); c+=rc*F*.55*(.6+.5*leather); c+=mix(vec3(0),vec3(.030,.012,.003),uDark)*smoothstep(-6.,14.,P.z)*.6; t=tf; }
  else if(id>=0){ vec3 P=ro+rd*t,ng=uRot[id]*n; float sh=dot(ng,L)>0.?shut(P+ng*.02,L,60.,id):0.,ao=shut(P+ng*.02,hemi(ng,ju),7.,id); if(P.y>.02&&hemi(ng,ju).y<-.3&&P.y<3.) ao*=.7; c=shade(id,n,p,P,rd,L,sh,ao); }
  else { vec3 d=rd; c=world(d,0.); vec3 Q=ro+rd*((-34.-ro.z)/rd.z);                                     // The windscreen: dust, a wiper mark and the black edge of the frame.
    float dirt=fbm(Q.xy*.33+2.),sp=step(.9965,hash(floor(Q.xy*3.2)))*hash(floor(Q.xy*3.2)+9.); vec2 fq=fract(Q.xy*3.2)-.5; float dot_=sp*smoothstep(.32,.05,length(fq));
    float arc=length(Q.xy-vec2(-6.,-26.))-49.; float wipe=smoothstep(-.4,.4,arc); vec3 hz=world(vec3(.45,.16,-1.),6.); c=mix(c,hz*1.05,(.025+.06*wipe)*(.5+dirt)*mix(1.,.5,uDark)); c+=dot_*(uSunC*.35+uLamp*.5)*mix(.8,.35,uDark);
    float hood=smoothstep(.35,-.35,Q.y-(2.3-Q.x*Q.x*.0022)); vec3 hc=mix(vec3(.050,.034,.024),vec3(.006,.008,.013),uDark)+world(vec3(rd.x*.8,.10+.05*(2.3-Q.y),-1.),4.)*(.20+.10*smoothstep(3.2,0.,2.3-Q.y))*mix(1.,.6,uDark); c=mix(c,hc,hood);
    float ax=abs(Q.x+1.)-(38.-.42*(Q.y-2.)), top=Q.y-(26.5-.005*Q.x*Q.x); float fm=smoothstep(-.7,.6,max(ax,top)); vec3 trim=mix(vec3(.030,.025,.022),vec3(.0035,.004,.006),uDark)*(1.+.5*smoothstep(3.,0.,max(ax,top)));
    vec2 mq=vec2(Q.x-9.,Q.y-24.6); mq.y+=mq.x*.05; float mr=length(max(abs(mq)-vec2(6.6,1.7),0.))-1.2, st=max(abs(mq.x)-.7,-mq.y); fm=max(fm,max(smoothstep(.35,-.35,mr),smoothstep(.4,-.4,st))); c=mix(c,trim,fm); c=mix(c,world(vec3(-rd.x*.6+.35,.30,-1.),6.)*mix(.30,.35,uDark),smoothstep(.2,-.5,mr+.55)); }
  if(uThread>.001){ vec3 a=uTh0.xyz,b=uTh1.xyz; float best=9.,bs=0.; for(int k=0;k<16;k++){ float s=(float(k)+.5)/16.; vec3 q=mix(a,b,s); q.y-=uTh0.w*4.*s*(1.-s); vec3 w=q-ro; float tt=dot(w,rd); vec3 v=w-rd*tt; float s2=1./32.; vec3 dr=(b-a)*s2; dr.y-=uTh0.w*4.*(1.-2.*s)*s2; vec3 dp=dr-rd*dot(dr,rd); float u=clamp(-dot(v,dp)/dot(dp,dp),-1.,1.); float l=length(v+dp*u); if(l<best&&tt<t+.4){ best=l; bs=s+u*s2; } }
    float on=smoothstep(uThread,uThread-.03,bs); float pulse=.55+.45*sin(bs*70.-uT*9.); float tight=uTh1.w; c+=on*vec3(1.,.52,.18)*(smoothstep(.075,.02,best)*mix(.45,.45+.75*pulse,1.-tight)*1.5+exp(-best*3.4)*.10)*mix(1.,.8,uDark); }
  o=vec4(max(c,0.)*uW,1.); }`;
const CAB_OUT = `#version 300 es
precision highp float; uniform sampler2D uSum; uniform float uT,uDark; uniform vec2 uRes; out vec4 o; float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 f=gl_FragCoord.xy; vec3 c=texelFetch(uSum,ivec2(f),0).rgb; vec2 v=(f/uRes-.5)*vec2(1.,.8); c*=mix(1.13,1.06,uDark)*(1.-.68*smoothstep(.30,.80,length(v))); c=mix(c,1.-exp(-c*1.25),smoothstep(.45,1.1,max(c.r,max(c.g,c.b)))); c=pow(clamp(c,0.,1.),vec3(1./2.2)); c+=(hash(floor(f/2.)+fract(uT*7.13)*311.)-.5)*mix(.011,.013,uDark); o=vec4(c,1); }`;

function cabinGL(cv, screens, pics, size = [1280, 2856]) {
  const g = cv.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!g || !g.getExtension('EXT_color_buffer_float')) throw Error('cabin: this browser has no WebGL2 with float targets');
  g.getExtension('EXT_float_blend'); g.getExtension('OES_texture_float_linear'); const AF = g.getExtension('EXT_texture_filter_anisotropic');
  const prog_ = (fs) => { const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, CAB_VS], [g.FRAGMENT_SHADER, fs]]) { const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw Error('cabin shader: ' + g.getShaderInfoLog(h)); g.attachShader(p, h); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error('cabin: ' + g.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = g.getUniformLocation(p, n); } return { p, u }; };
  const A = prog_(CAB_WORLD), M = prog_(CAB_FRAG), O = prog_(CAB_OUT), W2 = [1536, 960];
  const array = (unit, list, w, h) => { const t = g.createTexture(); g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D_ARRAY, t); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), lv = Math.floor(Math.log2(Math.max(w, h))) + 1; x.imageSmoothingQuality = 'high'; g.texStorage3D(g.TEXTURE_2D_ARRAY, lv, g.RGBA8, w, h, Math.max(1, list.length)); list.forEach((im, i) => { x.clearRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h); g.texSubImage3D(g.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, g.RGBA, g.UNSIGNED_BYTE, c); }); g.generateMipmap(g.TEXTURE_2D_ARRAY); g.texParameteri(g.TEXTURE_2D_ARRAY, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D_ARRAY, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D_ARRAY, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); if (AF) g.texParameterf(g.TEXTURE_2D_ARRAY, AF.TEXTURE_MAX_ANISOTROPY_EXT, 8); };
  array(0, screens, ...size); array(1, pics, 1280, 720);
  const target = (unit, w, h, f, mips) => { const t = g.createTexture(), b = g.createFramebuffer(); g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, mips, f, w, h); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, mips > 1 ? g.LINEAR_MIPMAP_LINEAR : g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, mips > 1 ? g.LINEAR : g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); g.bindFramebuffer(g.FRAMEBUFFER, b); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); return b; };
  const fw = target(2, ...W2, g.RGBA8, 11), fs = target(3, cv.width, cv.height, g.RGBA16F, 1); g.bindVertexArray(g.createVertexArray());
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  const buf = Object.fromEntries(['pos', 'half', 'mat', 'scr', 'col', 'fx'].map((k) => [k, new Float32Array(CBN * 4)])), rot = new Float32Array(CBN * 9), NAMES = { pos: 'uPos', half: 'uHalf', mat: 'uMat', scr: 'uScr', col: 'uCol', fx: 'uFx' };
  return { render(at, P, w) {
    g.bindFramebuffer(g.FRAMEBUFFER, fw); g.viewport(0, 0, ...W2); g.disable(g.BLEND); g.useProgram(A.p); g.uniform2f(A.u.uRes, ...W2); for (const [k, v] of Object.entries({ uDark: w.dark, uS: w.s, uB: w.blur, uSunK: w.sunK, uPark: w.park })) g.uniform1f(A.u[k], v); g.uniform4f(A.u.uBrake, ...w.brake); g.uniform4f(A.u.uCat, ...w.cat); g.uniform2f(A.u.uHead, ...w.head); g.drawArrays(g.TRIANGLES, 0, 3); g.activeTexture(g.TEXTURE2); g.generateMipmap(g.TEXTURE_2D);
    g.bindFramebuffer(g.FRAMEBUFFER, fs); g.viewport(0, 0, cv.width, cv.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.useProgram(M.p); const u = M.u;
    g.uniform1i(u.uTex, 0); g.uniform1i(u.uPic, 1); g.uniform1i(u.uWorld, 2); g.uniform2f(u.uRes, cv.width, cv.height); g.uniform1f(u.uDark, w.dark); g.uniform1f(u.uT, w.t); g.uniform3f(u.uSunC, ...w.sun); g.uniform3f(u.uLamp, ...w.lamp);
    for (let k = 0; k < P; k++) { const f = at((k + 0.5) / P), c = f.cam, n = Math.min(CBN, f.slabs.length); f.slabs.slice(0, CBN).forEach((s, i) => { for (const q in buf) buf[q].set(s[q], i * 4); rot.set(s.rot, i * 9); }); g.uniform1i(u.uN, n); for (const q in buf) g.uniform4fv(u[NAMES[q]], buf[q]); g.uniformMatrix3fv(u.uRot, false, rot);
      g.uniform4f(u.uSeed, halton(k + 1, 2), halton(k + 1, 3), halton(k + 1, 5), (k + 0.5) / P); g.uniform1f(u.uW, 1 / P); g.uniform1f(u.uS, f.s); g.uniform2f(u.uDive, ...f.dive); g.uniform3f(u.uEye, ...c.eye); g.uniform3f(u.uCx, ...c.x); g.uniform3f(u.uCy, ...c.y); g.uniform3f(u.uCz, ...c.z); g.uniform3f(u.uLens, c.tan, c.ap, c.focus); g.uniform1f(u.uThread, w.thread[0]); g.uniform4f(u.uTh0, ...f.th0); g.uniform4f(u.uTh1, ...f.th1); g.drawArrays(g.TRIANGLES, 0, 3); g.flush(); }
    g.disable(g.BLEND); g.bindFramebuffer(g.FRAMEBUFFER, null); g.useProgram(O.p); g.uniform1i(O.u.uSum, 3); g.uniform1f(O.u.uT, w.t); g.uniform1f(O.u.uDark, w.dark); g.uniform2f(O.u.uRes, cv.width, cv.height); g.drawArrays(g.TRIANGLES, 0, 3); g.finish(); } };
}
