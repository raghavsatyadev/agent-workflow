// The renderer of the "studio" look: a coloured sweep, one big soft lamp and up to 16 rounded slabs (cards, phones, panels, blocks), ray traced in WebGL2.
// A picture is the mean of P passes. Every pass has its own moment, pixel offset, lens, lamp and bounce sample, so edges, motion blur, depth of field,
// soft shadows and contact shadows come from one loop. All samples are fixed series: the same time gives the same picture. Loaded before voice-studio.js.
const GLN = 16;
const STUDIO_FRAG = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
const int N=${GLN};
uniform int uN; uniform vec2 uRes; uniform vec4 uSeed, uSeed2; uniform float uWeight;
uniform vec3 uEye, uCx, uCy, uCz; uniform vec3 uLens;                       // lens: tan(fov/2), aperture, focus distance
uniform vec4 uPos[N], uHalf[N], uMat[N], uUV[N], uEdge[N], uRev[N], uTap[N]; uniform mat3 uRot[N];
uniform vec3 uFloor, uWall, uAccent, uLampPos; uniform vec4 uLight;         // light: key, fill, lamp size, gloss of the floor
uniform vec4 uPool; uniform vec4 uHead[6]; uniform vec2 uSweep;             // pool: x, z, radius, edge level. sweep: wall z, radius of the bend
uniform sampler2DArray uCards, uScreens; uniform sampler2D uClip; uniform vec3 uTexW;
out vec4 o;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float hit(int i, vec3 ro, vec3 rd, out vec3 n, out vec3 p){
  vec3 oc=ro-uPos[i].xyz, h=uHalf[i].xyz; float br=dot(h,h), b0=dot(oc,rd); if(dot(oc,oc)-b0*b0>br) return -1.;
  vec3 q=oc*uRot[i], d=rd*uRot[i], m=1./d, k=abs(m)*h, a=-m*q-k, z=-m*q+k; float t=max(max(a.x,a.y),a.z), f=min(min(z.x,z.y),z.z), r=uPos[i].w;
  if(t>f||t<1e-3) return -1.; p=q+d*t; vec2 e=abs(p.xy)-(h.xy-r);
  if(e.x>0.&&e.y>0.&&dot(e,e)>r*r){
    vec2 c=sign(p.xy)*(h.xy-r), w=q.xy-c; float A=dot(d.xy,d.xy), B=dot(w,d.xy), D=B*B-A*(dot(w,w)-r*r); if(D<0.||A<1e-9) return -1.;
    float s=(-B-sqrt(D))/A; if(s<t||s>f) return -1.; t=s; p=q+d*t; n=vec3((p.xy-c)/r,0.); }
  else n=-sign(d)*step(a.yzx,a.xyz)*step(a.zxy,a.xyz);
  return t; }
float trace(vec3 ro, vec3 rd, int skip, out int id, out vec3 n, out vec3 p){ float T=1e9; id=-1; vec3 a,b; for(int i=0;i<N;i++){ if(i>=uN) break; if(i==skip) continue; float t=hit(i,ro,rd,a,b); if(t>0.&&t<T){ T=t; id=i; n=a; p=b; } } return T; }
float open(vec3 ro, vec3 rd, float far, int skip){ vec3 a,b; for(int i=0;i<N;i++){ if(i>=uN) break; if(i==skip) continue; float t=hit(i,ro,rd,a,b); if(t>0.&&t<far) return 0.; } return 1.; }
// The sweep: floor y=0, a bend, then the wall.
float sweep(vec3 ro, vec3 rd, out vec3 n){
  float R=uSweep.y, zc=uSweep.x+R, t=rd.y<0.?-ro.y/rd.y:1e9; if(t<1e8&&(ro+rd*t).z>zc){ n=vec3(0,1,0); return t; }
  float A=rd.y*rd.y+rd.z*rd.z, oy=ro.y-R, oz=ro.z-zc, B=oy*rd.y+oz*rd.z, D=B*B-A*(oy*oy+oz*oz-R*R);
  if(D>0.){ float s=(-B+sqrt(D))/A; vec3 q=ro+rd*s; if(q.y<R&&q.z<zc){ n=vec3(0,(R-q.y)/R,(zc-q.z)/R); return s; } }
  n=vec3(0,0,1); return rd.z<0.?(uSweep.x-ro.z)/rd.z:1e4; }
float boxy(vec2 p, vec2 h, float s){ vec2 q=smoothstep(h+s,h-s,abs(p)); return q.x*q.y; }
// What a shiny face sees: a dim room, a big overhead lamp, two tall strips.
vec3 room(vec3 d){
  float v=.10+.16*smoothstep(-.4,.9,d.y);
  if(d.y>.05) v+=1.5*boxy(d.xz/d.y-vec2(-.55,.75),vec2(.75,.42),.16);
  if(d.x>.12) v+=1.1*boxy(d.yz/d.x-vec2(.35,.55),vec2(.75,.16),.09);
  if(d.x<-.12) v+=.8*boxy(d.yz/-d.x-vec2(.3,.9),vec2(.8,.12),.09);
  return vec3(v)*mix(vec3(1),uFloor/max(max(uFloor.r,uFloor.g),max(uFloor.b,.05)),smoothstep(.1,-.5,d.y)*.8); }
// People who stand behind the viewer: only their shadows reach the set. x across, s along the unrolled sweep.
float crowd(vec3 p){
  float zc=uSweep.x+uSweep.y, s=p.z>zc?p.y+(zc-p.z)*.62:p.y+(zc-p.z)*.4, v=1.;
  for(int i=0;i<6;i++){ vec4 H=uHead[i]; if(H.w<.002) continue; vec2 q=(vec2(p.x,s)-H.xy)/H.z; q.x+=.03*q.y;
    float head=length(q*vec2(1.14,.94)); float neck=max(abs(q.x)-.42,abs(q.y+1.1)-.5); vec2 b=abs(q-vec2(0,-5.35))-vec2(1.15,3.05); float body=length(max(b,0.))+min(max(b.x,b.y),0.)-1.;
    float d=min(min(head-1.,neck),body); v*=1.-H.w*smoothstep(.24,-.24,d); }
  return v; }
vec4 tex(sampler2DArray s, vec2 uv, float layer, float lod){ return textureLod(s,vec3(uv,layer),lod); }
vec3 shade(int id, vec3 n0, vec3 p, vec3 P, vec3 rd, float t, float key, float ao){
  vec3 h=uHalf[id].xyz; float r=uPos[id].w, bev=uHalf[id].w, kind=uMat[id].z; vec3 n=n0; bool face=abs(n0.z)>.5; vec2 e=abs(p.xy)-(h.xy-r); float sd=length(max(e,0.))+min(max(e.x,e.y),0.)-r;
  vec3 base; float lit=1., gloss=uMat[id].w; float px=t*uLens.x*2./uRes.y;
  if(face){ vec2 g=e.x>0.&&e.y>0.?normalize(e)*sign(p.xy):e.x>e.y?vec2(sign(p.x),0):vec2(0,sign(p.y)); n=normalize(n0+vec3(g*max(0.,1.+sd/bev)*.8,0)); }
  else n=normalize(n0+vec3(0,0,p.z/h.z*.75));
  vec3 nw=uRot[id]*n; float cs=max(.12,dot(-rd,uRot[id]*n0)), lum=0.; vec2 uv=vec2(.5+.5*p.x/h.x*(n0.z<0.?-1.:1.),.5-.5*p.y/h.y);
  if(!face) base=uEdge[id].rgb;
  else if(kind<.5){ float ly=n0.z>0.?uMat[id].x:uMat[id].y, lod=log2(max(1e-4,px/(2.*h.x)*uTexW.x/sqrt(cs)))-.7; base=ly<0.?uEdge[id].rgb:tex(uCards,uv,ly,lod).rgb; }
  else if(kind<1.5){ float bz=.2; vec2 ih=h.xy-bz; vec2 ie=abs(p.xy)-(ih-(r-bz)); float isd=length(max(ie,0.))+min(max(ie.x,ie.y),0.)-(r-bz);
    if(n0.z<0.){ base=uEdge[id].rgb; } else if(isd>0.) { base=vec3(.004); gloss=.5; }
    else { uv=vec2(.5+.5*p.x/ih.x,.5-.5*p.y/ih.y); float lod=log2(max(1e-4,px/(2.*ih.x)*uTexW.y/sqrt(cs)))-.8, asp=ih.y/ih.x; vec2 q=(uv-uRev[id].xy)*vec2(1,asp);
      base=tex(uScreens,uv,uMat[id].x,lod).rgb; if(uRev[id].w>=0.) base=mix(base,tex(uScreens,uv,uRev[id].w,lod).rgb,smoothstep(.004,-.004,length(q)-uRev[id].z));
      vec2 k=(uv-uTap[id].xy)*vec2(1,asp); float l=length(k); base=mix(base,uAccent,uTap[id].w*(.42*smoothstep(uTap[id].z,uTap[id].z-.006,l)+.5*smoothstep(.008,.002,abs(l-uTap[id].z))));
      float hole=length(p.xy-vec2(0,ih.y-.36))-.15; base=mix(vec3(.002),base,smoothstep(-.006,.006,hole)); base*=1.-uEdge[id].w; lum=1.; } }
  else if(kind<2.5){ vec4 c=uUV[id]; vec2 q=c.xy+uv*c.zw; float lod=log2(max(1e-4,px/(2.*h.x)*c.z*uTexW.y/sqrt(cs)))-.8; base=n0.z>0.?tex(uScreens,q,uMat[id].x,lod).rgb:uEdge[id].rgb; lum=1.; }
  else if(kind>4.5){ base=uEdge[id].rgb; lum=1.; }
  else if(kind<3.5){ vec4 c=uUV[id]; base=n0.z>0.?textureLod(uClip,c.xy+uv*c.zw,max(0.,log2(max(1e-4,px/(2.*h.x)*c.z*uTexW.z/sqrt(cs)))-.7)).rgb*(1.-uEdge[id].w):uEdge[id].rgb; lum=1.; }
  else base=uEdge[id].rgb;
  vec3 L=normalize(uLampPos-P); float nl=max(0.,dot(nw,L)); vec3 bounce=mix(vec3(1),uFloor*1.6,.22*smoothstep(8.,0.,P.y));
  vec3 c=lum>.5?base*mix(.52+.48*min(key,1.),1.,.35)*mix(1.,ao,.35):base*(uLight.y*1.25*mix(.45,1.,ao)*bounce+uLight.x*.86*nl*key*mix(.5,1.,crowd(P)));
  vec3 rf=reflect(rd,nw); float F=.04+.96*pow(1.-max(0.,dot(-rd,nw)),5.); return c+room(rf)*F*gloss*(lum>.5?.5:1.); }
vec3 hemi(vec3 n, vec2 u){ float a=6.2832*u.x, z=2.*u.y-1., s=sqrt(max(0.,1.-z*z)); return normalize(n*1.001+vec3(s*cos(a),s*sin(a),z)); }
void main(){
  vec2 fr=gl_FragCoord.xy; float j=hash(fr), j2=hash(fr+71.7), n1=1./64.;
  vec2 pc=(fr+uSeed.xy-.5-uRes*.5)/uRes.y*2.*uLens.x; vec3 d0=pc.x*uCx+pc.y*uCy-uCz, ro=uEye;
  if(uLens.y>0.){ float a=6.2832*fract(uSeed.z+j*.06), rr=sqrt(uSeed.w)*uLens.y; vec3 q=uEye+d0*uLens.z; ro+=(uCx*cos(a)+uCy*sin(a))*rr; d0=(q-ro)/uLens.z; }
  vec3 rd=normalize(d0), n, p, sn, c; int id; float t=trace(ro,rd,-1,id,n,p), ts=sweep(ro,rd,sn); bool ground=ts<t; if(ground) t=ts;
  vec3 P=ro+rd*t, G=ground?sn:uRot[id]*n; int me=ground?-1:id; vec3 O=P+G*2e-3;
  float la=6.2832*fract(uSeed2.x+j*.045), lr=sqrt(fract(uSeed2.y+j2*.045))*uLight.z; vec3 lp=uLampPos+vec3(cos(la)*lr,sin(la)*lr*.5,sin(la)*lr*.8), ld=lp-O; float dl=length(ld); ld/=dl;
  float key=open(O,ld,dl,me); vec3 hd=hemi(G,fract(uSeed2.zw+vec2(j,j2)*.06)); float ao=open(O,hd,9.,me);
  if(ground){
    float k=smoothstep(0.,uSweep.x*.75,-0.+P.y*0.+min(P.z,0.)); vec3 base=mix(uFloor,uWall,clamp((P.y+max(0.,-P.z-6.)*.5)/24.,0.,1.));
    float pool=mix(uPool.w,1.,exp(-dot((vec2(P.x,P.z-P.y*.8)-uPool.xy)/uPool.z,(vec2(P.x,P.z-P.y*.8)-uPool.xy)/uPool.z)));
    c=base*pool*(uLight.y*1.1*mix(.25,1.,ao)+uLight.x*.78*key*crowd(P));
    if(uLight.w>0.&&sn.y>.9){ vec3 rf=normalize(reflect(rd,sn)+(hd-sn)*.05); vec3 rn,rp; int ri; float rt=trace(O,rf,-1,ri,rn,rp); if(rt<60.){ float F=uLight.w*(.35+.65*pow(1.-max(0.,-rd.y),3.))*exp(-rt*.22); c=mix(c,shade(ri,rn,rp,O+rf*rt,rf,rt+t,1.,1.),F); } }
  } else c=shade(id,n,p,P,rd,t,key,ao);
  o=vec4(c*uWeight,uWeight); }`;
const STUDIO_OUT = `#version 300 es
precision highp float; uniform sampler2D uSum; out vec4 o; float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec3 c=max(vec3(0),texelFetch(uSum,ivec2(gl_FragCoord.xy),0).rgb); c=mix(c,1.-exp(-(c-.86)/.14)*.14,step(.86,c)); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); o=vec4(c+(hash(gl_FragCoord.xy+.5)-.5)/255.,1); }`;

// cards: [canvas or image] all drawn to cw x ch; screens: the same with sw x sh.
function studioGL(cv, cards, [cw, ch], screens, [sw, sh]) {
  const g = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!g || !g.getExtension('EXT_color_buffer_float')) throw Error('look "studio" needs WebGL2 with float targets'); g.getExtension('EXT_float_blend');
  const prog = (fs) => { const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0,1); }'], [g.FRAGMENT_SHADER, fs]]) { const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(h)); g.attachShader(p, h); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = g.getUniformLocation(p, n); } return { p, u }; };
  const main = prog(STUDIO_FRAG), out = prog(STUDIO_OUT), W = cv.width, H = cv.height, aniso = g.getExtension('EXT_texture_filter_anisotropic');
  const look = (k) => { g.texParameteri(k, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(k, g.TEXTURE_MAG_FILTER, g.LINEAR); g.texParameteri(k, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(k, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); if (aniso) g.texParameteri(k, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); };
  const array = (unit, list, w, h) => { const t = g.createTexture(), tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h; const c = tmp.getContext('2d'); g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D_ARRAY, t); g.texStorage3D(g.TEXTURE_2D_ARRAY, 1 + Math.floor(Math.log2(Math.max(w, h))), g.SRGB8_ALPHA8, w, h, Math.max(1, list.length)); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    list.forEach((im, i) => { let s = im; if (im.width !== w || im.height !== h) { c.clearRect(0, 0, w, h); c.imageSmoothingQuality = 'high'; c.drawImage(im, 0, 0, w, h); s = tmp; } g.texSubImage3D(g.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, g.RGBA, g.UNSIGNED_BYTE, s); }); g.generateMipmap(g.TEXTURE_2D_ARRAY); look(g.TEXTURE_2D_ARRAY); };
  array(0, cards, cw, ch); array(1, screens, sw, sh);
  g.activeTexture(g.TEXTURE2); const clip = g.createTexture(); g.bindTexture(g.TEXTURE_2D, clip); g.texImage2D(g.TEXTURE_2D, 0, g.SRGB8_ALPHA8, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); look(g.TEXTURE_2D);
  g.activeTexture(g.TEXTURE3); const sum = g.createTexture(); g.bindTexture(g.TEXTURE_2D, sum); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA32F, W, H); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST);
  const fb = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, sum, 0); g.bindVertexArray(g.createVertexArray()); g.viewport(0, 0, W, H);
  const lin = (x) => hex3(x).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)), R1 = (i, a, s) => (s + i * a) % 1;
  let shown = null, clipW = 1;
  return {
    lin,
    // scene(k) gives { slabs, cam, heads, floor, wall } of pass k of P. clip: the picture of the panel, or null.
    render(scene, P, set, clipIm) {
      if (clipIm && clipIm !== shown) { g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, clip); g.texImage2D(g.TEXTURE_2D, 0, g.SRGB8_ALPHA8, g.RGBA, g.UNSIGNED_BYTE, clipIm); g.generateMipmap(g.TEXTURE_2D); shown = clipIm; clipW = clipIm.width; }
      const { u } = main; g.useProgram(main.p); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE);
      g.uniform1i(u.uCards, 0); g.uniform1i(u.uScreens, 1); g.uniform1i(u.uClip, 2); g.uniform2f(u.uRes, W, H); g.uniform1f(u.uWeight, 1 / P); g.uniform3f(u.uTexW, cw, sw, clipW);
      g.uniform3fv(u.uLampPos, set.lamp); g.uniform4fv(u.uLight, set.light); g.uniform4fv(u.uPool, set.pool); g.uniform2fv(u.uSweep, set.sweep); g.uniform3fv(u.uAccent, set.accent);
      for (let k = 0; k < P; k++) {
        const s = scene((k + 0.5) / P - 0.5), n = Math.min(GLN, s.slabs.length), c = s.cam, f = { p: [], h: [], m: [], v: [], e: [], r: [], t: [], R: [] };
        s.slabs.slice(0, n).forEach((q) => { f.p.push(...q.pos, q.r); f.h.push(...q.half, q.bevel); f.m.push(q.a, q.b, q.kind, q.gloss); f.v.push(...q.uv); f.e.push(...q.edge, q.dim); f.r.push(...q.rev); f.t.push(...q.tap); f.R.push(...q.rot); });
        g.uniform1i(u.uN, n); if (n) { g.uniform4fv(u.uPos, f.p); g.uniform4fv(u.uHalf, f.h); g.uniform4fv(u.uMat, f.m); g.uniform4fv(u.uUV, f.v); g.uniform4fv(u.uEdge, f.e); g.uniform4fv(u.uRev, f.r); g.uniform4fv(u.uTap, f.t); g.uniformMatrix3fv(u.uRot, false, f.R); }
        g.uniform4fv(u.uHead, s.heads); g.uniform3fv(u.uFloor, s.floor); g.uniform3fv(u.uWall, s.wall);
        g.uniform3fv(u.uEye, c.eye); g.uniform3fv(u.uCx, c.x); g.uniform3fv(u.uCy, c.y); g.uniform3fv(u.uCz, c.z); g.uniform3f(u.uLens, c.tan, c.ap, c.focus);
        // Additive recurrences: evenly spread in every pair used together.
        g.uniform4f(u.uSeed, R1(k, 0.7548776662, 0.5), R1(k, 0.5698402910, 0.5), R1(k, 0.8191725134, 0.13), (k * 7 % P + 0.5) / P); g.uniform4f(u.uSeed2, R1(k, 0.6180339887, 0.21), (k * 11 % P + 0.5) / P, R1(k, 0.7548776662, 0.37), R1(k, 0.5698402910, 0.71));
        g.drawArrays(g.TRIANGLES, 0, 3);
      }
      g.disable(g.BLEND); g.bindFramebuffer(g.FRAMEBUFFER, null); g.useProgram(out.p); g.uniform1i(out.u.uSum, 3); g.drawArrays(g.TRIANGLES, 0, 3); g.finish();
    },
  };
}
