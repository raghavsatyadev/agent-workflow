// One fragment shader ray-casts the tilted glass window plane and every layer riding on it.
export const VS = `#version 300 es
in vec2 p; void main(){gl_Position=vec4(p,0,1);}`;

export const FS = `#version 300 es
precision highp float; precision highp int; out vec4 o;
uniform sampler2D uA,uB,uBack,uBokeh,uText,uCur;
uniform mat3 uI0,uIS,uIT,uIC,uIL[2]; uniform vec2 uSS,uWin,uFrom,uRipP,uPar;
uniform float uChrome,uSplitX,uT,uZoom,uDof,uSweep,uSweepA,uTheme,uLightA,uLightB,uBar,uCardA,uCardB,uScroll,uFade,uTextOn,uRip,uSwapR;
uniform vec4 uFocus,uTextBox,uLR[2],uBarRect,uRevRect;
uniform vec3 uCurP,uLP[2],uDarkKey;
float sq(float x){return x*x;}
const vec2 DIR=vec2(.955,.297);
vec2 un(mat3 m,vec2 f){vec3 q=m*vec3(f,1.);return q.xy/q.z;}
float rr(vec2 p,vec4 r,float c){vec2 h=r.zw*.5,q=abs(p-r.xy-h)-h+c;return length(max(q,0.))+min(max(q.x,q.y),0.)-c;}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
bool pane(vec2 p){return uScroll>=0.&&p.x>uSplitX&&p.y>57.;}
float swapMask(vec2 p){
  if(uScroll>=0.)return pane(p)?step(57.+(uWin.y-57.)*(1.-uScroll),p.y):0.;
  if(uTheme>.5)return 1.-smoothstep(-2.,2.,dot(p,DIR)-uSweep);
  return 1.-smoothstep(-34.,0.,length(p-uFrom)-uSwapR);
}
vec3 tap(sampler2D s,vec2 p,float lod,float card,bool bar){
  float a=1.;
  if(bar&&uBarRect.z>0.&&p.y>uBarRect.y&&p.y<uBarRect.y+uBarRect.w&&p.x>uBarRect.x&&p.x<uBarRect.x+uBarRect.z&&p.x>uBar)
    p.x=min(uBarRect.x+uBarRect.z+40.,uWin.x-2.);
  if(card<1.&&uRevRect.z>0.&&p.y>uRevRect.y&&p.x>uRevRect.x&&p.x<uRevRect.x+uRevRect.z){
    a=smoothstep(0.,1.,card); p.y-=(1.-card)*46.; if(p.y<uRevRect.y)a=0.;
  }
  vec3 c=textureLod(s,(p+vec2(0,uChrome))/vec2(uWin.x,uWin.y+uChrome),lod).rgb;
  return mix(uDarkKey,c,a);
}
float coc(vec2 p){vec2 d=max(max(uFocus.xy-p,p-uFocus.xy-uFocus.zw),0.);return uDof*smoothstep(8.,190.,length(d));}
vec3 keyed(vec3 c,vec3 b,float lit){float k=(1.-smoothstep(.003,.020,length(c-lin(uDarkKey))))*(1.-lit);return mix(c,c*.55+b*.42,k*.85);}
vec3 ui(vec2 p,float r,vec3 bk){
  float m=swapMask(p); vec3 c=vec3(0); float base=log2(max(3./(uZoom*uSS.y),1.));
  bool sc=pane(p); int n=r<.35?1:44; float lod=n==1?base:max(base,log2(max(r*3.*.34,1.)));
  float scH=uWin.y-57.;
  for(int i=0;i<n;i++){
    float k=(float(i)+.5)/float(n),a=float(i)*2.39996;
    vec2 q=p+(n==1?vec2(0):sqrt(k)*r*vec2(cos(a),sin(a)));
    q=clamp(q,vec2(1,-uChrome+1.),vec2(uWin.x-1.,uWin.y-1.));
    vec3 t=vec3(0); vec2 qa=q,qb=q;
    if(sc){q.y=max(q.y,58.);qa=q+vec2(0,scH*uScroll);qb=q-vec2(0,scH*(1.-uScroll)); m=step(57.+scH*(1.-uScroll),q.y); qa.y=min(qa.y,uWin.y-1.);}
    if(m<1.)t+=(1.-m)*keyed(lin(tap(uA,qa,lod,uCardA,false)),bk,uLightA);
    if(m>0.)t+=m*keyed(lin(tap(uB,qb,lod,uCardB,uBar<uBarRect.x+uBarRect.z)),bk,uLightB);
    c+=t;
  }
  return c/float(n);
}
vec3 back(vec2 uv,float lod){vec2 q=(uv-.5)*(.80-.06*uZoom)+.5+uPar; return lin(textureLod(uBack,q,lod).rgb)*1.35;}
float sweepX(vec2 p){return dot(p,DIR)-uSweep;}
vec3 sweepCol(float x){return vec3(1.)*exp(-x*x/60.)*1.5+vec3(.45,.68,1.)*exp(-pow(max(x,0.)/70.,1.)-pow(max(-x,0.)/24.,1.))*.5+vec3(1.,.55,.25)*exp(-pow(max(-x,0.)/110.,1.)-pow(max(x,0.)/14.,1.))*.26;}
vec3 glass(vec3 c,vec2 p,vec2 uv,float lit){
  c*=1.-.13*lit;
  float dg=dot(p,vec2(.0007,-.0009)); c+=vec3(.30,.46,.75)*.030*smoothstep(.1,.6,dg)*(1.-lit);
  float st=smoothstep(.0,.02,sin(dot(p,DIR)*.0042+uT*.10)-.86)*.012; return c+st*vec3(.7,.85,1.)*(1.-lit*.6);
}
void main(){
  vec2 f=vec2(gl_FragCoord.x,uSS.x-gl_FragCoord.y)/uSS.y; vec2 uv=f/vec2(1280,720);
  vec3 c=back(uv,1.);
  vec2 bq=(uv-.5)*(.9-.10*uZoom)+.5+uPar*2.6; c+=lin(texture(uBokeh,bq).rgb)*.9;
  vec4 W=vec4(0,-uChrome,uWin.x,uWin.y+uChrome);
  vec2 ps=un(uIS,f); float sh=rr(ps-vec2(18,46),W,30.); c*=1.-.80*exp(-max(sh,0.)*max(sh,0.)/9000.)*step(0.,sh)-(sh<0.?.80:0.);
  vec2 p=un(uI0,f); float sd=rr(p,W,15.),r=coc(p),aa=.7/(uZoom)+r*.8;
  float sx=sweepX(p); c+=sweepCol(sx)*uSweepA*.55*exp(-max(sd,0.)/38.)*step(0.,sd);
  float w=1.-smoothstep(-aa,aa,sd); float m=swapMask(p),lit=mix(uLightA,uLightB,m);
  vec3 bk=back(uv+vec2(0,.01),4.5);
  if(w>0.){
    vec3 u=glass(ui(p,r,bk),p,uv,lit);
    float rd=length(p-uRipP);
    if(uRip>0.&&uRip<1.){float R=130.*pow(uRip,.55);u+=mix(vec3(.35,.5,1.),vec3(-.12,-.1,0.),lit)*(1.-uRip)*(1.-uRip)*(.16*(1.-smoothstep(R*.3,R,rd))+.45*exp(-sq((rd-R)/2.2)));}
    float e=exp(-sq((sd+1.1)/1.0));
    float side=clamp(.5-.5*(p.x-uWin.x*.5)/(uWin.x*.5),0.,1.),top=clamp(.55-.5*(p.y-uWin.y*.48)/(uWin.y*.52),0.,1.);
    vec3 rim=mix(vec3(1.,.72,.48)*.35,vec3(.42,.72,1.),side)*(.18+.75*top*top+.55*side*side);
    u+=rim*e*(1.-.4*lit)+rim*.10*exp(sd/11.)*(1.-lit);
    u+=sweepCol(sx)*uSweepA*(.55+.9*exp(sd/8.));
    c=mix(c,u,w);
  }
  for(int i=0;i<2;i++){
    float h=uLP[i].x; if(h<=0.)continue; vec4 R=uLR[i]; float cr=uLP[i].y;
    float s0=rr(p-vec2(3.,12.)*h,R,cr); c*=1.-.60*h*exp(-sq(max(s0,0.)/16.))*w;
    vec2 q=un(uIL[i],f); float d=rr(q,R,cr),a=(1.-smoothstep(-.6/uZoom,.6/uZoom,d))*smoothstep(0.,.45,h);
    if(a>0.){
      vec3 u=ui(q,0.,bk); u*=1.+.22*h; float g=exp(-sq((d+.9)/.9));
      u+=h*(vec3(.50,.70,1.)*g*.85+vec3(.25,.42,.9)*.05);
      float sw=dot(q-R.xy,vec2(.97,.24))/(R.z+R.w)-uLP[i].z*1.7+.3;
      u+=vec3(.7,.85,1.)*.16*exp(-sw*sw*160.)*h;
      if(uRip>0.&&uRip<1.){float rd=length(q-uRipP),RR=130.*pow(uRip,.55);u+=vec3(.35,.5,1.)*(1.-uRip)*(1.-uRip)*(.16*(1.-smoothstep(RR*.3,RR,rd))+.45*exp(-sq((rd-RR)/2.2)));}
      c=mix(c,u,a);
    }
  }
  if(uTextOn>.5){vec2 q=(un(uIT,f)-uTextBox.xy)/uTextBox.zw; if(all(greaterThan(q,vec2(0)))&&all(lessThan(q,vec2(1)))){vec4 t=texture(uText,q); c=mix(c,lin(t.rgb/max(t.a,.001)),t.a);}}
  if(uCurP.z>0.){
    float S=30./pow(uZoom,.55); vec2 q=(un(uIC,f)-uCurP.xy)/S+vec2(.16,.10);
    vec2 g=q-vec2(.10,.14);
    if(all(greaterThan(g,vec2(0)))&&all(lessThan(g,vec2(1)))) c*=1.-.5*uCurP.z*textureLod(uCur,g,3.).a;
    if(all(greaterThan(q,vec2(0)))&&all(lessThan(q,vec2(1)))){vec4 t=texture(uCur,q);c=mix(c,lin(t.rgb/max(t.a,.001)),t.a*uCurP.z);}
  }
  vec2 v=uv-.5; c*=1.-.55*dot(v,v)*1.2; o=vec4(max(c,0.)*uFade,1);
}`;

export const FIN = `#version 300 es
precision highp float; uniform sampler2D uAcc; uniform float uN,uFrame,uK; out vec4 o;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  ivec2 g=ivec2(gl_FragCoord.xy);vec3 c=vec3(0);int K=int(uK);
  for(int y=0;y<K;y++)for(int x=0;x<K;x++)c+=texelFetch(uAcc,g*K+ivec2(x,y),0).rgb;
  c/=uN*uK*uK; c=c/(1.+max(c-.8,0.)*.35); c=pow(c,vec3(1./2.2));
  vec2 s=gl_FragCoord.xy+uFrame*vec2(17.3,9.7); float n=h(s)+h(s+71.7)-1.; o=vec4(c+n*(1.6/255.),1);
}`;
