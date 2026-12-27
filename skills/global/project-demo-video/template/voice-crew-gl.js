// The renderer of the "crew" beat: the studio set and its slabs (STUDIO_FRAG) plus round limbs, so people, a bent wire and a wrist can stand next to real devices.
// A limb is a round cone from a (radius ra) to b (radius rb). Limbs come in groups with one bounding ball each: a ray that misses the ball skips the group.
// Also new here: slab kind 6 (round watch screen, two pictures mixed) and kind 7 (phone that shows the set live, seen from its own place). Loaded after voice-studio-gl.js.
const CREW_GROUPS = 40, CREW_LIMBS = 512;
const CREW_FRAG = (() => {
  let s = STUDIO_FRAG;
  const put = (a, b) => { if (!s.includes(a)) throw Error('voice-crew-gl.js: the studio shader has changed at ' + a.slice(0, 60)); s = s.replace(a, () => b); };
  put('out vec4 o;', `uniform highp sampler2D uBones; uniform int uG; uniform vec4 uBall[${CREW_GROUPS}]; uniform ivec2 uSpan[${CREW_GROUPS}]; uniform vec3 uSun, uSky; uniform float uFlash;
out vec4 o;
float limb(vec3 ro, vec3 rd, vec4 A, vec4 B, out vec3 n){
  vec3 ba=B.xyz-A.xyz, oa=ro-A.xyz, ob=ro-B.xyz; float ra=A.w, rb=B.w, rr=ra-rb, m0=dot(ba,ba), m1=dot(ba,oa), m2=dot(ba,rd), m3=dot(rd,oa), m5=dot(oa,oa), m6=dot(ob,rd), m7=dot(ob,ob);
  float d2=m0-rr*rr, k2=d2-m2*m2, k1=d2*m3-m1*m2+m2*rr*ra, k0=d2*m5-m1*m1+m1*rr*ra*2.-m0*ra*ra, h=k1*k1-k0*k2;
  if(h>0.&&k2>1e-7){ float t=(-sqrt(h)-k1)/k2, y=m1-ra*rr+t*m2; if(y>0.&&y<d2){ n=normalize(d2*(oa+t*rd)-ba*y); return t; } }
  float h1=m3*m3-m5+ra*ra, h2=m6*m6-m7+rb*rb, r=-1.; if(h1>0.){ float t=-m3-sqrt(h1); if(t>0.){ r=t; n=(oa+t*rd)/ra; } } if(h2>0.){ float t=-m6-sqrt(h2); if(t>0.&&(r<0.||t<r)){ r=t; n=(ob+t*rd)/rb; } } return r; }
bool ball(int g, vec3 ro, vec3 rd, float T){ vec3 c=uBall[g].xyz-ro; float b=dot(c,rd), d=dot(c,c)-b*b, r=uBall[g].w; return d<r*r&&b+r>0.&&b-r<T; }
float limbs(vec3 ro, vec3 rd, float T, inout int id, inout vec3 n){ vec3 a; for(int g=0;g<uG;g++){ if(!ball(g,ro,rd,T)) continue; for(int i=uSpan[g].x;i<uSpan[g].y;i++){ float t=limb(ro,rd,texelFetch(uBones,ivec2(0,i),0),texelFetch(uBones,ivec2(1,i),0),a); if(t>1e-3&&t<T){ T=t; id=100+i; n=a; } } } return T; }
bool shut(vec3 ro, vec3 rd, float far){ vec3 a; for(int g=0;g<uG;g++){ if(!ball(g,ro,rd,far)) continue; for(int i=uSpan[g].x;i<uSpan[g].y;i++){ float t=limb(ro,rd,texelFetch(uBones,ivec2(0,i),0),texelFetch(uBones,ivec2(1,i),0),a); if(t>1e-3&&t<far) return true; } } return false; }`);
  put('T=t; id=i; n=a; p=b; } } return T; }', 'T=t; id=i; n=a; p=b; } } return limbs(ro,rd,T,id,n); }');
  put('if(t>0.&&t<far) return 0.; } return 1.; }', 'if(t>0.&&t<far) return 0.; } return shut(ro,rd,far)?0.:1.; }');
  // Cloth: matte, with a soft light edge. A limb with w > 0 glows (the wire).
  put('vec3 hemi(', `vec3 cloth(int id, vec3 n, vec3 P, vec3 rd, float key, float ao){
  vec4 b=texelFetch(uBones,ivec2(2,id-100),0); vec3 L=normalize(uLampPos-P); float nl=max(0.,dot(n,L)), e=pow(1.-max(0.,dot(-rd,n)),3.); vec3 bounce=mix(vec3(1),uFloor*1.7,.3*smoothstep(8.,0.,P.y)*(.5-.5*n.y));
  vec3 c=b.rgb*(uLight.y*1.25*mix(.4,1.,ao)*bounce*uSky*(.8+.2*n.y)+uLight.x*.9*nl*key*uSun+uFlash*max(0.,n.z)*.5)+e*(.05+.1*b.rgb)*mix(.4,1.,ao); return mix(c,b.rgb*1.06,b.w); }
vec3 surf(int id, vec3 n, vec3 p, vec3 P, vec3 rd, float t, float key, float ao){ return id<100?shade(id,n,p,P,rd,t,key,ao):cloth(id,n,P,rd,key,ao); }
vec3 hemi(`);
  put('else if(kind<2.5){', `else if(kind>5.5){
    if(n0.z<0.) base=uEdge[id].rgb;
    else if(kind<6.5){ vec2 q=p.xy/(h.x*.93); float l=length(q); uv=vec2(.5+.5*q.x,.5-.5*q.y); float lod=log2(max(1e-4,px/(2.*h.x)*uTexW.y/sqrt(cs)))-.8;
      base=mix(tex(uScreens,uv,uMat[id].x,lod).rgb,tex(uScreens,uv,max(0.,uRev[id].w),lod).rgb,uRev[id].z); float k=length(uv-uTap[id].xy); base=mix(base,vec3(.02,.05,.12),uTap[id].w*(.3*smoothstep(uTap[id].z,uTap[id].z-.006,k)+.55*smoothstep(.009,.003,abs(k-uTap[id].z))));
      float a=smoothstep(1.003,.997,l); base=mix(vec3(.006),base,a); gloss=mix(.6,.18,a); lum=1.; }
    else { float bz=.055; vec2 ih=h.xy-bz, ie=abs(p.xy)-(ih-(r-bz)); float isd=length(max(ie,0.))+min(max(ie.x,ie.y),0.)-(r-bz); uv=vec2(.5+.5*p.x/ih.x,.5-.5*p.y/ih.y); base=textureLod(uClip,vec2(uv.x,1.-uv.y),max(0.,log2(max(1e-4,px/(2.*ih.x)*uTexW.z/sqrt(cs)))-.6)).rgb;
      vec2 q=(uv-uRev[id].xy)*vec2(1,ih.y/ih.x); base*=smoothstep(.006,-.006,length(q)-uRev[id].z); base=mix(base,vec3(1),uTap[id].w*smoothstep(uTap[id].z,uTap[id].z-.01,length((uv-uTap[id].xy)*vec2(1,ih.y/ih.x)))*.5); base=mix(base,vec3(.004),smoothstep(-.004,.004,isd)); lum=1.; } }
  else if(kind<2.5){`);
  put('+uLight.x*.86*nl*key*mix(.5,1.,crowd(P)));', '*uSky+uLight.x*.86*nl*key*uSun+uFlash*max(0.,nw.z)*.5);');
  put('G=ground?sn:uRot[id]*n;', 'G=ground?sn:id<100?uRot[id]*n:n;');
  put('+uLight.x*.78*key*crowd(P));', '*uSky+uLight.x*.78*key*uSun*max(.0,dot(sn,normalize(uLampPos-P)))*1.45+uFlash*.22*exp(-max(0.,-P.z)*.05));');
  put('c=mix(c,shade(ri,', 'c=mix(c,surf(ri,'); put('} else c=shade(id,', '} else c=surf(id,');
  return s;
})();

// scene: { slabs, limbs: [[ax, ay, az, ra, bx, by, bz, rb, r, g, b, glow]], groups: [[x, y, z, r, first, end]], cam, floor, wall, flash }
function crewGL(cv, cards, [cw, ch], screens, [sw, sh]) {
  const g = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!g || !g.getExtension('EXT_color_buffer_float')) throw Error('beat "crew" needs WebGL2 with float targets'); g.getExtension('EXT_float_blend');
  const prog = (fs) => { const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0,1); }'], [g.FRAGMENT_SHADER, fs]]) { const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw Error('crew ' + g.getShaderInfoLog(h)); g.attachShader(p, h); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = g.getUniformLocation(p, n); } return { p, u }; };
  const main = prog(CREW_FRAG), out = prog(STUDIO_OUT), { u } = main, W = cv.width, H = cv.height, an = g.getExtension('EXT_texture_filter_anisotropic'), par = (k, ...v) => ['MIN_FILTER', 'MAG_FILTER', 'WRAP_S', 'WRAP_T'].forEach((n, i) => g.texParameteri(k, g['TEXTURE_' + n], v[i] ?? g.CLAMP_TO_EDGE));
  const unit = (i, k, t) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(k, t); };
  const array = (i, list, w, h) => { const t = g.createTexture(), tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h; const c = tmp.getContext('2d'); unit(i, g.TEXTURE_2D_ARRAY, t); g.texStorage3D(g.TEXTURE_2D_ARRAY, 1 + Math.floor(Math.log2(Math.max(w, h))), g.SRGB8_ALPHA8, w, h, Math.max(1, list.length));
    list.forEach((im, k) => { c.clearRect(0, 0, w, h); c.imageSmoothingQuality = 'high'; c.drawImage(im, 0, 0, w, h); g.texSubImage3D(g.TEXTURE_2D_ARRAY, 0, 0, 0, k, w, h, 1, g.RGBA, g.UNSIGNED_BYTE, tmp); }); g.generateMipmap(g.TEXTURE_2D_ARRAY); par(g.TEXTURE_2D_ARRAY, g.LINEAR_MIPMAP_LINEAR, g.LINEAR); if (an) g.texParameteri(g.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); };
  array(0, cards, cw, ch); array(1, screens, sw, sh);
  const LW = 1024, LH = 480, live = g.createTexture(); unit(2, g.TEXTURE_2D, live); g.texStorage2D(g.TEXTURE_2D, 11, g.SRGB8_ALPHA8, LW, LH); par(g.TEXTURE_2D, g.LINEAR_MIPMAP_LINEAR, g.LINEAR);
  const target = (i, w, h) => { const t = g.createTexture(), f = g.createFramebuffer(); unit(i, g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA32F, w, h); par(g.TEXTURE_2D, g.NEAREST, g.NEAREST); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); return { f, w, h, i }; };
  const big = target(3, W, H), small = target(4, LW, LH), liveF = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, liveF); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, live, 0);
  const bones = g.createTexture(), data = new Float32Array(CREW_LIMBS * 12); unit(5, g.TEXTURE_2D, bones); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA32F, 3, CREW_LIMBS); par(g.TEXTURE_2D, g.NEAREST, g.NEAREST); g.bindVertexArray(g.createVertexArray());
  const R1 = (i, a, s) => (s + i * a) % 1;
  function sum(T, scene, P, set) {
    g.useProgram(main.p); g.bindFramebuffer(g.FRAMEBUFFER, T.f); g.viewport(0, 0, T.w, T.h); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE);
    unit(2, g.TEXTURE_2D, T === small ? null : live); g.uniform1i(u.uCards, 0); g.uniform1i(u.uScreens, 1); g.uniform1i(u.uClip, 2); g.uniform1i(u.uBones, 5); g.uniform2f(u.uRes, T.w, T.h); g.uniform1f(u.uWeight, 1 / P); g.uniform3f(u.uTexW, cw, sw, LW);
    g.uniform3fv(u.uLampPos, set.lamp); g.uniform4fv(u.uLight, set.light); g.uniform4fv(u.uPool, set.pool); g.uniform2fv(u.uSweep, set.sweep); g.uniform3fv(u.uAccent, set.accent); g.uniform3fv(u.uSun, set.sun); g.uniform3fv(u.uSky, set.sky);
    for (let k = 0; k < P; k++) {
      const s = scene((k + 0.5) / P - 0.5), n = s.slabs.length, c = s.cam, f = { p: [], h: [], m: [], v: [], e: [], r: [], t: [], R: [] };
      if (n > GLN || s.limbs.length > CREW_LIMBS || s.groups.length > CREW_GROUPS) throw Error(`crew: ${n} slabs, ${s.limbs.length} limbs, ${s.groups.length} groups are too many`);
      s.slabs.forEach((q) => { f.p.push(...q.pos, q.r); f.h.push(...q.half, q.bevel); f.m.push(q.a, q.b, q.kind, q.gloss); f.v.push(...q.uv); f.e.push(...q.edge, q.dim); f.r.push(...q.rev); f.t.push(...q.tap); f.R.push(...q.rot); });
      g.uniform1i(u.uN, n); if (n) { g.uniform4fv(u.uPos, f.p); g.uniform4fv(u.uHalf, f.h); g.uniform4fv(u.uMat, f.m); g.uniform4fv(u.uUV, f.v); g.uniform4fv(u.uEdge, f.e); g.uniform4fv(u.uRev, f.r); g.uniform4fv(u.uTap, f.t); g.uniformMatrix3fv(u.uRot, false, f.R); }
      s.limbs.forEach((q, i) => data.set(q, i * 12)); unit(5, g.TEXTURE_2D, bones); if (s.limbs.length) g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, 3, s.limbs.length, g.RGBA, g.FLOAT, data);
      g.uniform1i(u.uG, s.groups.length); if (s.groups.length) { g.uniform4fv(u.uBall, s.groups.flatMap((q) => q.slice(0, 4))); g.uniform2iv(u.uSpan, s.groups.flatMap((q) => q.slice(4))); }
      g.uniform3fv(u.uFloor, s.floor); g.uniform3fv(u.uWall, s.wall); g.uniform1f(u.uFlash, s.flash || 0); g.uniform3fv(u.uEye, c.eye); g.uniform3fv(u.uCx, c.x); g.uniform3fv(u.uCy, c.y); g.uniform3fv(u.uCz, c.z); g.uniform3f(u.uLens, c.tan, c.ap, c.focus);
      g.uniform4f(u.uSeed, R1(k, 0.7548776662, 0.5), R1(k, 0.5698402910, 0.5), R1(k, 0.8191725134, 0.13), (k * 7 % P + 0.5) / P); g.uniform4f(u.uSeed2, R1(k, 0.6180339887, 0.21), (k * 11 % P + 0.5) / P, R1(k, 0.7548776662, 0.37), R1(k, 0.5698402910, 0.71));
      g.drawArrays(g.TRIANGLES, 0, 3);
    }
    g.disable(g.BLEND);
  }
  const show = (T, f) => { g.bindFramebuffer(g.FRAMEBUFFER, f); g.viewport(0, 0, T.w, T.h); g.useProgram(out.p); g.uniform1i(out.u.uSum, T.i); g.drawArrays(g.TRIANGLES, 0, 3); };
  return {
    render(scene, P, set) { sum(big, scene, P, set); show(big, null); g.finish(); },
    // What the phone on the set sees now. An sRGB target encodes by itself, and STUDIO_OUT encodes too: keep it linear by copying the sum.
    see(scene, P, set) { sum(small, scene, P, set); g.bindFramebuffer(g.READ_FRAMEBUFFER, small.f); unit(2, g.TEXTURE_2D, live); copy(small); unit(2, g.TEXTURE_2D, live); g.generateMipmap(g.TEXTURE_2D); },
  };
  function copy(T) { copy.p ||= prog('#version 300 es\nprecision highp float; uniform sampler2D uSum; out vec4 o; void main(){ o=vec4(texelFetch(uSum,ivec2(gl_FragCoord.xy),0).rgb,1); }'); unit(2, g.TEXTURE_2D, null); g.bindFramebuffer(g.FRAMEBUFFER, liveF); g.viewport(0, 0, T.w, T.h); g.useProgram(copy.p.p); g.uniform1i(copy.p.u.uSum, T.i); g.drawArrays(g.TRIANGLES, 0, 3); }
}
