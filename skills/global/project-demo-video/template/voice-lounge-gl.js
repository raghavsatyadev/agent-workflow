// The renderer of the "lounge" beat: a living room at night whose light is the picture on the TV. Loaded before voice-lounge.js.
// The TV picture is a texture that is drawn anew for every frame. Its small mip levels are the lamps of the room, so the room always has the colour of the picture.
// Soft things (sofa, people, bowl, lamp) are distance fields inside boxes, flat things (walls, TV, phone) are exact. The picture is the mean of P samples with fixed series.
const LOUNGE_VS = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0,1); }`;
const LOUNGE_FRAG = `#version 300 es
precision highp float; precision highp int; out vec4 o;
uniform vec2 uRes; uniform vec4 uSeed; uniform float uW,uDay,uP,uTvLit,uTvOn,uPhMix,uPhOn;
uniform vec3 uEye,uCx,uCy,uCz,uLens; uniform vec2 uShift; uniform vec4 uLamp;                         // uLens: tan, aperture, focus. uLamp: rgb and strength, a second light behind the viewer
uniform vec3 uC[2],uH[2],uArm[12],uPh,uPhH,uPhC,uMean; uniform mat3 uTR[2],uHR[2],uPhR; uniform vec4 uKern[5]; uniform float uSink[2];
uniform sampler2D uTv,uSa,uSb;
const vec3 TV=vec3(0,148,6); const vec2 TH=vec2(100,56.25); const float PI=3.14159;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return ns(p)*.5+ns(p*2.03+7.)*.27+ns(p*4.1+3.)*.23; }
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
vec3 tv(vec2 uv, float lod){ return lin(textureLod(uTv,uv,lod).rgb)*uTvOn; }
float box(vec3 p, vec3 b, float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float ell(vec3 p, vec3 r){ float k=length(p/r),m=length(p/(r*r)); return k*(k-1.)/max(m,1e-4); }
float cap(vec3 p, vec3 a, vec3 b, float r, float s){ vec3 q=p-a,d=b-a; float h=clamp(dot(q,d)/dot(d,d),0.,1.); return length(q-d*h)-mix(r,s,h); }
float cone(vec3 p, float h, float a, float b){ vec2 q=vec2(length(p.xz),p.y),k1=vec2(b,h),k2=vec2(b-a,2.*h),ca=vec2(q.x-min(q.x,q.y<0.?a:b),abs(q.y)-h),cb=q-k1+k2*clamp(dot(k1-q,k2)/dot(k2,k2),0.,1.); float s=cb.x<0.&&ca.y<0.?-1.:1.; return s*sqrt(min(dot(ca,ca),dot(cb,cb))); }
float smin(float a, float b, float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
vec2 un(vec2 a, vec2 b){ return a.x<b.x?a:b; }
// One person, seen mostly from behind. Joints come from the script; 0 wears a hood and short hair, 1 a bun.
vec2 person(vec3 p, int i){
  vec3 q=(p-uC[i])*uTR[i],h=(p-uH[i])*uHR[i]; float far=min(length(q)-46.,length(h)-24.); vec2 r=vec2(1e3,0.); float cl=2.+float(i);
  float t=ell(q-vec3(0,-14,0),vec3(18.5,29.,12.5)); t=smin(t,cap(q,vec3(-14.5,3.5,0),vec3(14.5,3.5,0),7.2,7.2),9.); vec3 nk=uC[i]+(uTR[i]*vec3(0,8,-1)); 
  int k=i*6; for(int s=0;s<2;s++){ t=smin(t,cap(p,uArm[k+s*3],uArm[k+s*3+1],6.4,5.),4.5); t=smin(t,cap(p,uArm[k+s*3+1],uArm[k+s*3+2],4.9,3.5),2.); }
  if(i==0){ t=smin(t,ell(q-vec3(0,8.5,6.),vec3(12.5,6.2,7.5)),4.); }
  else t=smin(t,cap(p,nk,mix(nk,uH[i],.35),7.0,6.3),3.);                                             // a rolled collar
  r=vec2(t,cl); float sk=cap(p,nk,uH[i]-uHR[i]*vec3(0,5.,-1.),5.6,5.3);
  sk=smin(sk,ell(h,vec3(7.5,10.4,9.2)),2.5); sk=smin(sk,ell(h-vec3(0,-5.,-4.),vec3(5.6,5.8,5.6)),3.); sk=smin(sk,cap(h,vec3(0,-.5,-9.),vec3(0,-3.,-10.6),1.,1.5),1.6);
  sk=min(sk,ell(vec3(abs(h.x)-7.9,h.y+1.2,h.z-.6),vec3(1.5,3.2,2.2))); for(int s=0;s<2;s++) sk=min(sk,ell(p-uArm[k+s*3+2],vec3(4.1,3.9,4.1))); r=un(r,vec2(sk,4.));
  float tex=(sin(h.x*2.3+h.y*.6+sin(h.y*.9)*1.4)*.16+sin(h.x*5.1-h.y*.8)*.07); float hr;
  if(i==0){ hr=ell(h-vec3(0,2.2,1.3),vec3(8.6,10.1,9.7)); hr=max(hr,-(h.y+5.8-h.z*.10)); hr=max(hr,-h.z-6.2+h.y*.45); hr-=abs(tex)*1.4; }
  else { hr=ell(h-vec3(0,1.5,1.5),vec3(8.9,10.6,10.)); hr=max(hr,-h.z-6.0+h.y*.42); hr=smin(hr,ell(h-vec3(0,-5.5,5.),vec3(6.6,5.6,4.8)),3.); hr=smin(hr,ell(h-vec3(.4,12.8,3.6),vec3(5.7,5.,5.6)),1.6); hr-=abs(tex)*1.2; }
  return un(r,vec2(hr*.9,5.+float(i))); }
vec2 mapA(vec3 p){
  float b=box(p-vec3(0,47,283),vec3(114,33,12),7.); vec3 q=p; q.x=abs(q.x); float pr=0.; for(int i=0;i<2;i++){ vec3 d=p-vec3(uC[i].x,70.,258.); pr+=5.*exp(-dot(d.xy,d.xy)/420.); }
  float c=box(q-vec3(55.,65,263.+pr*.0),vec3(54.,25.,11.),10.)+pr*.12; b=min(b,box(q-vec3(121,37,232),vec3(12,30,62),10.)); b=min(b,box(p-vec3(0,29,226),vec3(110,15,56),7.)); 
  b=min(b,cap(q,vec3(104,16,288),vec3(106,0,290),2.6,1.9)); vec2 r=vec2(b,1.); r=un(r,vec2(c,1.5));
  if(p.y>40.){ for(int i=0;i<2;i++) r=un(r,person(p,i));
    vec3 w=p-vec3(1.,87.,247.); float o1=ell(w,vec3(15.5,11.5,15.5)); float bowl=max(max(o1,-ell(w-vec3(0,1.6,0),vec3(14.4,11.,14.4))),w.y-2.4); r=un(r,vec2(bowl,7.));
    vec3 g=w-vec3(0,1.,0); vec3 id=floor(g/3.4+.5); vec3 f=g-id*3.4+(vec3(hash(id.xz+id.y*7.),hash(id.zy+4.),hash(id.xy+9.))-.5)*1.3; float pc=max(length(f)-1.95,ell(g,vec3(13.6,6.8,13.6))); r=un(r,vec2(pc*.6,8.));
    for(int i=0;i<5;i++) r=un(r,vec2(length(p-uKern[i].xyz)-uKern[i].w,8.)); }
  return r; }
vec2 mapB(vec3 p){ vec3 q=p-vec3(156,0,48); float a=cap(q,vec3(0,2,0),vec3(0,166,0),.9,.9); a=min(a,cone(q-vec3(0,1.2,0),1.2,15.,14.)); vec3 s=q-vec3(0,166,0); float sh=max(cone(s,18.,24.,15.),-cone(s,18.4,23.2,14.2)); return un(vec2(a,9.),vec2(sh,10.)); }
vec2 mapC(vec3 p){ vec3 q=p; q.x=abs(q.x); float t=box(p-vec3(0,38.5,140),vec3(62,2.,29),1.6); t=min(t,cap(q-vec3(0,0,140),vec3(50,37,sign(p.z-140.)*20.),vec3(56,0,sign(p.z-140.)*25.),2.,1.4)); vec2 r=vec2(t,11.);
  r=un(r,vec2(box(p-vec3(uPh.x+1.4,42.4,uPh.z-11.6),vec3(12.,1.8,9.),.5),12.)); r=un(r,vec2(box(p-vec3(uPh.x-.8,45.9,uPh.z-12.),vec3(11.,1.6,8.4),.5),13.)); 
  vec3 m=p-vec3(uPh.x-.5,52.6,uPh.z-10.6); float mg=max(cone(m,5.1,3.7,4.3)-.2,-cone(m-vec3(0,1.2,0),5.2,3.3,3.9)); mg=min(mg,max(length(vec2(length(m.xy-vec2(5.2,0))-2.6,m.z))-.55,-m.x+3.6)); return un(r,vec2(mg,14.)); }
vec2 mapD(vec3 p){ float b=box(p-vec3(0,46,24),vec3(118,16,20),1.4); float g=min(abs(abs(p.x)-39.)-.35,1e3); b=max(b,-max(g,43.2-p.z)); b=min(b,cap(vec3(abs(p.x),p.yz),vec3(100,30,30),vec3(104,0,34),2.2,1.5)); return vec2(b,11.5); }
vec2 mp(int g, vec3 p){ return g==0?mapA(p):g==1?mapB(p):g==2?mapC(p):mapD(p); }
bool slab(vec3 ro, vec3 rd, vec3 c, vec3 h, out vec2 t){ vec3 m=1./rd,a=(c-ro)*m,k=abs(m)*h,n=a-k,f=a+k; t=vec2(max(max(n.x,n.y),n.z),min(min(f.x,f.y),f.z)); return t.y>max(t.x,0.); }
void bb(int g, out vec3 c, out vec3 h){ if(g==0){ c=vec3(0,70,233); h=vec3(135,71,68); } else if(g==1){ c=vec3(156,93,48); h=vec3(25,93,25); } else if(g==2){ c=vec3(0,31,140); h=vec3(66,32,33); } else { c=vec3(0,31,24); h=vec3(120,33,22); } }
float trace(vec3 ro, vec3 rd, float far, out float id, out int grp){ float T=far; id=-1.; grp=0; for(int g=0;g<4;g++){ vec3 c,h; vec2 s; bb(g,c,h); if(!slab(ro,rd,c,h,s)) continue; float t=max(s.x,.02),e=min(s.y,T); for(int i=0;i<72;i++){ if(t>e) break; vec2 d=mp(g,ro+rd*t); if(d.x<.0009*t+.01){ if(t<T){ T=t; id=d.y; grp=g; } break; } t+=d.x*.92; } } return T; }
float shut(vec3 ro, vec3 rd, float far){ float v=1.; for(int g=0;g<4;g++){ vec3 c,h; vec2 s; bb(g,c,h); if(!slab(ro,rd,c,h,s)) continue; float t=max(s.x,.6),e=min(s.y,far); for(int i=0;i<30;i++){ if(t>e) break; float d=mp(g,ro+rd*t).x; if(d<.05) return 0.; v=min(v,5.*d/t*8.); t+=max(d,.5); } } return clamp(v,0.,1.); }
vec3 nor(int g, vec3 p, float e){ vec2 k=vec2(1,-1); return normalize(k.xyy*mp(g,p+k.xyy*e).x+k.yyx*mp(g,p+k.yyx*e).x+k.yxy*mp(g,p+k.yxy*e).x+k.xxx*mp(g,p+k.xxx*e).x); }
// Light that arrives: the TV in 4 x 2 patches with the colour of the picture there, the window by day, the phone, and what the walls give back.
vec3 light(vec3 P, vec3 N, float ao, vec2 ju, float wrap, out vec3 dir){
  dir=vec3(0); vec3 S=vec3(TV.xy+(ju*2.-1.)*TH,TV.z)-P; float ds=length(S); vec3 sd=S/ds; float sh=P.z>TV.z+.5&&dot(N,sd)>-wrap?shut(P+N*.35,sd,ds-1.):0.;
  if(P.z>TV.z) for(int j=0;j<2;j++) for(int i=0;i<4;i++){ vec2 uv=(vec2(i,j)+.5)/vec2(4,2); vec3 q=vec3(TV.x+(uv.x*2.-1.)*TH.x,TV.y+(1.-uv.y*2.)*TH.y,TV.z)-P; float d2=dot(q,q); vec3 l=q/sqrt(d2); float c=max(0.,(dot(N,l)+wrap)/(1.+wrap))*max(0.,-l.z); dir+=tv(uv,8.3)*c*(TH.x*TH.y*.5)/(PI*d2+2000.); }
  dir*=uTvLit*sh; vec3 c=dir;
  vec3 am=uMean*uTvLit*(.030+.022*max(0.,N.y)+.030*max(0.,N.z)+.030*max(0.,-N.z)); c+=am*(.25+.75*ao);
  vec3 q=uPh+uPhR*vec3(0,1.,1.)-P; float d2=dot(q,q); vec3 l=q/sqrt(d2); c+=uPhC*uPhOn*max(0.,(dot(N,l)+.15)/1.15)*max(0.,dot(-l,uPhR*vec3(0,0,1)))*110./(PI*d2+60.);
  if(uDay>.001){ vec3 w=vec3(-168.+(ju.x-.5)*70.,152.+(ju.y-.5)*110.,8.)-P; float e2=dot(w,w); vec3 m=w/sqrt(e2); float s2=dot(N,m)>-.1?shut(P+N*.35,m,sqrt(e2)-2.):0.; c+=uDay*(vec3(.50,.62,1.)*s2*max(0.,(dot(N,m)+.1)/1.1)*max(0.,-m.z)*26000./(PI*e2+4000.)+vec3(.27,.30,.42)*(.55+.45*ao)*(.75+.25*N.y+.12*N.z)); }
  else c+=vec3(.010,.013,.024)*(.4+.6*ao);
  c+=uLamp.rgb*uLamp.w*max(0.,(dot(N,normalize(vec3(.5,.7,1.)))+.4)/1.4)*(.4+.6*ao); return c; }
vec3 tvRefl(vec3 P, vec3 R, float lod){ if(R.z>-.02||P.z<TV.z+1.) return vec3(0); float t=(TV.z-P.z)/R.z; vec2 u=(P+R*t).xy-TV.xy; vec2 e=abs(u)-TH; float s=exp2(lod)*.10, m=smoothstep(s,-s,e.x)*smoothstep(s,-s,e.y); vec2 uv=clamp(vec2(.5+.5*u.x/TH.x,.5-.5*u.y/TH.y),.02,.98); return m>0.?tv(uv,lod)*m*uTvLit*.22:vec3(0); }
vec3 outside(vec2 p, float day){ float y=(p.y-90.)/125.; vec3 d=mix(mix(vec3(1.02,.66,.52),vec3(.66,.68,.95),smoothstep(.0,.42,y)),vec3(.30,.44,.86),smoothstep(.3,1.,y)),n=mix(vec3(.026,.036,.078),vec3(.008,.013,.036),smoothstep(0.,.9,y)); vec3 c=mix(n,d,day);
  for(int i=0;i<3;i++){ float k=float(i),w=13.-k*2.,x=p.x+k*31.; float id=floor(x/w),h=104.+k*-7.+hash(vec2(id,k+2.))*(34.-k*8.); float m=smoothstep(.9,-.9,p.y-h); c=mix(c,mix(mix(vec3(.014,.018,.036),vec3(.005,.007,.015),k*.5),mix(vec3(.40,.42,.62),vec3(.18,.20,.36),k*.5),day),m); vec2 g=vec2(x,p.y)/vec2(2.6,4.2),gi=floor(g); vec2 gf=fract(g)-.5; float on=step(.80,hash(gi+k*17.))*m; c+=on*smoothstep(.34,.12,max(abs(gf.x),abs(gf.y)*.9))*vec3(1.,.66,.30)*mix(.30,.55,day); }
  return c; }
vec3 shade(vec3 P, vec3 N, float id, int g, vec3 rd, vec2 ju){
  vec3 b=vec3(.2); float gl=.0,sheen=.0,wrap=.12; vec3 R=reflect(rd,N);
  if(id<1.8){ float w=fbm(P.xy*vec2(3.1,3.3)+P.z*2.),v=ns(vec2(P.x*4.6,P.y*4.6+P.z*4.6)); b=mix(vec3(.105,.125,.215),vec3(.20,.25,.42),uDay)*(.80+.28*w+.16*v); float sm=smoothstep(.55,.15,abs(abs(P.x)-(id<1.2?.0:.4)))*step(P.y,79.); b*=1.-.45*sm; b*=1.-.35*smoothstep(1.,.2,abs(P.y-73.))*step(288.,P.z); sheen=.55; }
  else if(id<2.5){ b=vec3(.62,.32,.055)*(.86+.24*ns(vec2(P.x*3.4,P.y*3.4+P.z))); sheen=.5; }
  else if(id<3.5){ b=vec3(.045,.30,.29)*(.80+.36*smoothstep(.2,.8,abs(fract(P.y*.42+.05*sin(P.x))-.5)*2.)); sheen=.55; }
  else if(id<4.5){ b=vec3(.52,.29,.19); wrap=.3; gl=.10; sheen=.15; }
  else if(id<5.5){ b=vec3(.040,.026,.019)*(.7+.6*ns(vec2(P.x*4.,P.y*.8))); gl=.25; sheen=.35; }
  else if(id<6.5){ b=vec3(.125,.050,.022)*(.7+.6*ns(vec2(P.x*4.,P.y*.8))); gl=.30; sheen=.40; }
  else if(id<7.5){ b=vec3(.60,.10,.075); b=mix(b,vec3(.80,.76,.68),step(.5,fract(atan(P.x-1.,P.z-247.)*14./6.2832))); gl=.4; }
  else if(id<8.5){ b=mix(vec3(.86,.74,.44),vec3(.95,.90,.76),ns(P.xy*1.7+P.z)); wrap=.35; }
  else if(id<9.5){ b=vec3(.10,.085,.06); gl=1.; }
  else if(id<10.5){ b=mix(vec3(.46,.40,.32),vec3(.62,.56,.47),uDay)*(.92+.1*ns(vec2(atan(P.x-156.,P.z-48.)*60.,P.y*3.))); wrap=.25; }
  else if(id<11.8){ float gx=P.y*2.2+ns(vec2(P.x*.10,P.y*.7+P.z*.5))*5.; b=mix(vec3(.16,.088,.044),vec3(.24,.135,.07),fbm(vec2(P.x*.10,gx+P.z*.7))); b*=mix(1.,1.35,uDay); gl=.55; }
  else if(id<12.5){ b=vec3(.42,.075,.06); if(abs(N.y)<.5) b=vec3(.62,.58,.50); gl=.12; }
  else if(id<13.5){ b=vec3(.06,.16,.23); if(abs(N.y)<.5) b=vec3(.62,.58,.50); gl=.12; }
  else { b=vec3(.60,.55,.46); gl=.6; }
  float ao=1.; { float a=0.,s=1.; for(int i=1;i<4;i++){ float d=float(i)*float(i)*1.3; a+=s*(d-mp(g,P+N*d).x); s*=.5; } ao=clamp(1.-a*.16,0.,1.); }
  vec3 dir,E=light(P,N,ao,ju,wrap,dir); float nv=max(0.,dot(-rd,N)); vec3 c=b*E; float F=.04+.96*pow(1.-nv,5.);
  float beh=max(0.,-dot(vec3(0,0,1),rd)*-1.); c+=(b*.7+.045)*sheen*pow(1.-nv,2.6)*(uMean*uTvLit*.27*smoothstep(-.5,.35,N.y+.45*(1.-nv))+uDay*vec3(.12,.15,.24))*(.35+.65*ao);
  c+=tvRefl(P,R,id>8.9&&id<9.5?3.:6.)*(F+.02)*gl*ao*2.2; return c; }
vec3 loungeShade(vec3 P, vec3 N, int w, vec3 rd, vec2 ju){                                                 // w: 0 floor, 1 back wall, 2 side, 3 ceiling, 4 behind the viewer
  vec3 b; float gl=0.; if(w==0){ vec2 u=P.xz/vec2(14.,96.); u.y+=hash(vec2(floor(u.x),3.)); float k=hash(floor(u)); b=mix(vec3(.17,.105,.062),vec3(.25,.155,.09),k)*(.75+.5*fbm(vec2(P.x*.9,P.z*.07+k*30.))); vec2 f=abs(fract(u)-.5); b*=1.-.55*smoothstep(.485,.5,f.x); gl=.5;
      vec2 r=abs(P.xz-vec2(0,175))-vec2(150,100); if(max(r.x,r.y)<0.){ float e=max(r.x,r.y); b=mix(vec3(.34,.29,.235),vec3(.52,.475,.40),uDay)*(.78+.34*ns(P.xz*1.9)+.1*ns(P.xz*.2)); b*=1.-.5*smoothstep(1.2,.4,abs(e+9.)); gl=0.; } b*=mix(1.,1.4,uDay); }
  else { b=mix(vec3(.31,.29,.31),vec3(.66,.655,.70),uDay); b*=.96+.07*fbm(P.xy*.25+P.z*.2); }
  float ao=1.; if(w==0){ float a=0.; a+=smoothstep(26.,0.,mapA(vec3(P.x,max(P.y,.1)+4.,P.z)).x)*.55; a+=smoothstep(20.,0.,box(P-vec3(0,30,24),vec3(118,28,20),1.))*.5; ao=1.-min(a,.8); } else if(w==1){ ao=1.-.55*smoothstep(12.,0.,box(P-vec3(0,46,24),vec3(118,16,20),1.)); ao*=1.-.35*smoothstep(26.,0.,265.-P.y)-.35*smoothstep(26.,0.,P.y); }
  vec3 dir,c=b*light(P,N,ao,ju,.0,dir);
  if(w==1){ vec2 q=abs(P.xy-TV.xy)-TH; float d=length(max(q,0.)); vec2 uv=clamp(vec2(.5+.5*(P.x-TV.x)/TH.x,.5-.5*(P.y-TV.y)/TH.y),.06,.94); c+=b*uTvLit*(tv(mix(uv,vec2(.5),.35),8.4)*.13*exp(-d*.055)+tv(mix(uv,vec2(.5),.6),9.)*.09*exp(-d*.016))*mix(1.,.6,uDay)*ao; c*=1.-.35*smoothstep(5.,0.,d)*uDay; }
  if(w==0){ vec3 R=reflect(rd,normalize(vec3((ns(P.xz*.8)-.5)*.02,1,(ns(P.xz*.8+9.)-.5)*.02))); c+=tvRefl(P,R,5.)*(.04+.6*pow(1.-max(0.,-rd.y),4.))*gl*shut(P+vec3(0,.6,0),R,200.); }
  return c; }
vec4 phone(vec3 ro, vec3 rd, float far){                                                                 // The phone: a thin slab with round corners. Returns colour and distance.
  vec3 q=(ro-uPh)*uPhR,d=rd*uPhR,m=1./d,k=abs(m)*uPhH,a=-m*q-k,z=-m*q+k; float t=max(max(a.x,a.y),a.z),f=min(min(z.x,z.y),z.z); if(t>f||t<.01||t>far) return vec4(0,0,0,-1); vec3 p=q+d*t; float r=1.05; vec2 e=abs(p.xy)-(uPhH.xy-r);
  float sd=length(max(e,0.))+min(max(e.x,e.y),0.)-r; if(sd>0.){ if(a.z<max(a.x,a.y)) return vec4(0,0,0,-1); vec2 c=sign(p.xy)*(uPhH.xy-r),w=q.xy-c; float A=dot(d.xy,d.xy),B=dot(w,d.xy),D=B*B-A*(dot(w,w)-r*r); if(D<0.) return vec4(0,0,0,-1); float s=(-B-sqrt(D))/A; if(s<t||s>f) return vec4(0,0,0,-1); t=s; p=q+d*t; sd=0.; }
  vec3 c=vec3(.012,.012,.014); if(p.z>uPhH.z-.01){ vec2 h=uPhH.xy-.17,s=p.xy/h; vec2 ed=abs(p.xy)-h; float cr=.88,in_=smoothstep(.012,-.012,length(max(ed+cr,0.))+min(max(ed.x+cr,ed.y+cr),0.)-cr); vec2 uv=vec2(.5+.5*s.x,.5-.5*s.y); float px=t*uLens.x*2./uRes.y; float lod=log2(max(1.,px/(2.*h.x/1280.)))-.6; vec3 A=lin(textureLod(uSa,uv,lod).rgb),B=lin(textureLod(uSb,uv,lod).rgb); c+=mix(A,B,uPhMix)*in_*uPhOn; float hole=length(p.xy-vec2(0,h.y-.36)); c*=smoothstep(.135,.15,hole); c+=mix(vec3(.10,.10,.12),vec3(.34,.35,.40),uDay)*smoothstep(-.10,-.03,sd)*.6; }
  else c+=uMean*uTvLit*.10+uDay*vec3(.2,.22,.3); return vec4(c,t); }
void main(){
  vec2 fr=gl_FragCoord.xy; float j=hash(fr),j2=hash(fr+71.7),j3=hash(fr+13.1); vec2 pc=(fr+uSeed.xy-.5-uRes*.5)/uRes.y*2.+uShift; pc*=uLens.x; vec3 d0=pc.x*uCx+pc.y*uCy-uCz,ro=uEye;
  if(uLens.y>0.){ float a=6.2832*fract(uSeed.z+j),rr=sqrt(fract(uSeed.w+j2))*uLens.y; vec3 q=uEye+d0*uLens.z; ro+=(uCx*cos(a)+uCy*sin(a))*rr; d0=(q-ro)/uLens.z; }
  vec3 rd=normalize(d0),c; vec2 ju=vec2(fract(uSeed.x*7.+j),fract(uSeed.y*5.+j3)); float id; int g; float T=1e5; int w=-1; vec3 N;
  if(rd.y<0.){ T=-ro.y/rd.y; w=0; N=vec3(0,1,0); } else { T=(268.-ro.y)/rd.y; w=3; N=vec3(0,-1,0); }
  if(rd.z<0.){ float t=-ro.z/rd.z; if(t<T){ T=t; w=1; N=vec3(0,0,1); } } { float t=((rd.x>0.?285.:-255.)-ro.x)/rd.x; if(t<T){ T=t; w=2; N=vec3(rd.x>0.?-1:1,0,0); } }
  float tt=trace(ro,rd,T,id,g); vec4 ph=uPhH.x>0.?phone(ro,rd,tt):vec4(0,0,0,-1);
  float ts=(TV.z-ro.z)/rd.z; vec2 u=(ro+rd*ts).xy-TV.xy; vec2 eb=abs(u)-TH; bool scr=rd.z<0.&&ts>0.&&ts<tt&&max(eb.x,eb.y)<1.5;
  if(ph.w>0.&&!(scr&&ts<ph.w)) c=ph.rgb;
  else if(scr){ if(max(eb.x,eb.y)<0.){ float px=ts*uLens.x*2./uRes.y,lod=log2(max(1.,px*1920./200.))-.5; if(uLens.y>0.){ float coc=uLens.y*abs(ts/uLens.z-1.)*2.*1920./200.; lod=max(lod,log2(max(1.,coc/sqrt(uP)*1.2))); } c=tv(vec2(.5+.5*u.x/TH.x,.5-.5*u.y/TH.y),lod)*mix(1.,.97,uDay); c+=vec3(.0025)+uDay*vec3(.010,.012,.018); } else c=vec3(.010)+uDay*.03+uMean*.02*uTvLit; }
  else if(id>=0.){ vec3 P=ro+rd*tt; N=nor(g,P,.06+.0006*tt); c=shade(P,N,id,g,rd,ju); }
  else { vec3 P=ro+rd*T; vec2 q=P.xy-vec2(-168,152); vec2 wq=abs(q)-vec2(42,62);
    if(w==1&&max(wq.x,wq.y)<4.){ if(max(wq.x,wq.y)<0.&&min(abs(q.x),abs(q.y-14.))>1.3) { c=outside(P.xy+rd.xy*-60.,uDay)*mix(1.,.95,uDay); vec3 rr=reflect(rd,vec3(0,0,1)); c+=uMean*.012*uTvLit; } else c=mix(vec3(.30,.29,.30),vec3(.82,.81,.84),uDay)*(uMean*uTvLit*.07+uDay*vec3(.40,.44,.60)+vec3(.006,.008,.014)); }
    else c=loungeShade(P,N,w,rd,ju);
    if(w==1&&P.x<-150.+0.){ float fx=P.x+218.; float cl=smoothstep(26.,24.,abs(fx-2.))*step(P.y,226.)*step(14.,P.y); vec3 cu=mix(vec3(.26,.20,.24),vec3(.60,.54,.62),uDay)*(.55+.45*sin(fx*.95+sin(P.y*.02)*1.2)); c=mix(c,cu*(uMean*uTvLit*.10+uDay*vec3(.45,.48,.66)+vec3(.008,.010,.018)),cl); } }
  o=vec4(max(c,0.)*uW,1.); }`;
const LOUNGE_OUT = `#version 300 es
precision highp float; uniform sampler2D uSum; uniform float uT,uDay,uExp; uniform vec2 uRes; out vec4 o; float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 f=gl_FragCoord.xy,u=f/uRes; vec3 c=texelFetch(uSum,ivec2(f),0).rgb; vec3 bl=textureLod(uSum,u,3.).rgb*.3+textureLod(uSum,u,4.6).rgb*.35+textureLod(uSum,u,6.).rgb*.35; c+=bl*mix(.10,.05,uDay); c*=uExp; vec2 v=(u-.5)*vec2(1.,.8); c*=1.-mix(.42,.20,uDay)*smoothstep(.32,.80,length(v)); vec3 x=max(c-.62,0.); c=min(c,.62)+.38*(1.-exp(-x/.38)); c=pow(clamp(c,0.,1.),vec3(1./2.2)); c+=(hash(floor(f/1.5)+fract(uT*7.13)*311.)+hash(f+fract(uT*3.7)*97.)-1.)*.011; o=vec4(c,1); }`;

function loungeGL(cv) {
  const g = cv.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!g || !g.getExtension('EXT_color_buffer_float')) throw Error('lounge: this browser has no WebGL2 with float targets');
  g.getExtension('EXT_float_blend'); g.getExtension('OES_texture_float_linear'); const AF = g.getExtension('EXT_texture_filter_anisotropic');
  const prog_ = (fs) => { const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, LOUNGE_VS], [g.FRAGMENT_SHADER, fs]]) { const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw Error('lounge shader: ' + g.getShaderInfoLog(h)); g.attachShader(p, h); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error('lounge: ' + g.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = g.getUniformLocation(p, n); } return { p, u }; };
  const M = prog_(LOUNGE_FRAG), O = prog_(LOUNGE_OUT); g.bindVertexArray(g.createVertexArray());
  const tex = (w, h, f = g.RGBA8) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, f, w, h); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); return t; };
  g.activeTexture(g.TEXTURE0); const tvT = tex(1920, 1080); g.activeTexture(g.TEXTURE3); let sumT = null, fs = null, size = [0, 0];
  const target = () => { if (size[0] === cv.width && size[1] === cv.height) return; if (sumT) { g.deleteTexture(sumT); g.deleteFramebuffer(fs); } size = [cv.width, cv.height]; g.activeTexture(g.TEXTURE3); sumT = tex(...size, g.RGBA16F); fs = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, fs); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, sumT, 0); };
  const pool = new Map(); const pic = (n, unit) => { g.activeTexture(g.TEXTURE0 + unit); let e = pool.get(n); if (!e) { const im = IMG[n]; e = tex(im.width, im.height); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); if (AF) g.texParameterf(g.TEXTURE_2D, AF.TEXTURE_MAX_ANISOTROPY_EXT, 4); } else { pool.delete(n); g.bindTexture(g.TEXTURE_2D, e); } pool.set(n, e); if (pool.size > 4) { const [k, v] = pool.entries().next().value; g.deleteTexture(v); pool.delete(k); } };   // Only the last few phone pictures stay in memory.
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  return { tv(c) { g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tvT); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, g.RGBA, g.UNSIGNED_BYTE, c); g.generateMipmap(g.TEXTURE_2D); },
    render(at, P, w) {
      target(); pic(w.shots[0], 1); pic(w.shots[1], 2); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, pool.get(w.shots[0])); g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, pool.get(w.shots[1]));
      g.bindFramebuffer(g.FRAMEBUFFER, fs); g.viewport(0, 0, ...size); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.useProgram(M.p); const u = M.u, f1 = (k, v) => g.uniform1f(u[k], v), f3 = (k, v) => g.uniform3fv(u[k], v);
      g.uniform1i(u.uTv, 0); g.uniform1i(u.uSa, 1); g.uniform1i(u.uSb, 2); g.uniform2f(u.uRes, ...size); f1('uDay', w.day); f1('uP', P); f1('uTvLit', w.lit); f1('uTvOn', w.on); f1('uPhMix', w.mix); f1('uPhOn', w.phOn); f3('uPhC', w.phC); f3('uMean', w.mean); g.uniform4fv(u.uLamp, w.lamp); f3('uPhH', w.phone ? [3.6, 7.96, 0.39] : [0, 0, 0]); f1('uW', 1 / P);
      for (let k = 0; k < P; k++) { const s = at((k + 0.5) / P), c = s.cam; f3('uC', s.C); f3('uH', s.H); f3('uArm', s.arm); g.uniformMatrix3fv(u.uTR, false, s.TR); g.uniformMatrix3fv(u.uHR, false, s.HR); g.uniform4fv(u.uKern, s.kern); f3('uPh', s.ph.p); g.uniformMatrix3fv(u.uPhR, false, s.ph.R);
        g.uniform4f(u.uSeed, halton(k + 1, 2), halton(k + 1, 3), halton(k + 1, 5), (k + 0.5) / P); f3('uEye', c.eye); f3('uCx', c.x); f3('uCy', c.y); f3('uCz', c.z); g.uniform3f(u.uLens, c.tan, c.ap, c.focus); g.uniform2f(u.uShift, ...c.shift); g.drawArrays(g.TRIANGLES, 0, 3); g.flush(); }
      g.disable(g.BLEND); g.activeTexture(g.TEXTURE3); g.bindTexture(g.TEXTURE_2D, sumT); g.generateMipmap(g.TEXTURE_2D); g.bindFramebuffer(g.FRAMEBUFFER, null); g.useProgram(O.p); g.uniform1i(O.u.uSum, 3); g.uniform1f(O.u.uT, w.t); g.uniform1f(O.u.uDay, w.day); g.uniform1f(O.u.uExp, w.exp); g.uniform2f(O.u.uRes, ...size); g.drawArrays(g.TRIANGLES, 0, 3); g.finish(); } };
}
