// The press of the "overprint" look: puts three inks on card. A canvas is a set of plates: red is the key ink, green ink "a", blue ink "b", alpha is where the card is.
// Order: plates under, app pictures (left as they are), plates over. Loaded before voice-overprint.js.
function overprintGL(cv, W, H) {
  const gl = cv.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, alpha: false }); if (!gl) throw Error('overprint: needs WebGL 2');
  const VS = `#version 300 es
  in vec2 p; out vec2 q; void main(){ q = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;
  const FS = `#version 300 es
  precision highp float; in vec2 q; out vec4 o;
  uniform sampler2D U, F, O; uniform vec3 pal[15]; uniform vec4 wipe; uniform vec4 circ; uniform vec2 off[3]; uniform float grain;
  float h(vec2 p){ p = fract(p*vec2(123.34,345.45)); p += dot(p,p+34.345); return fract(p.x*p.y); }
  float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  vec3 press(sampler2D T, vec2 x, vec3 base, int r){
    vec2 sz = vec2(1280.,800.), w = (vec2(n(x*.21+3.),n(x*.21+51.))-.5)*.55;
    vec4 c0 = texture(T,(x+w)/sz); vec3 c = vec3(c0.r, texture(T,(x+w+off[1])/sz).g, texture(T,(x+w+off[2])/sz).b);
    if (c0.a + c.r + c.g + c.b < .002) return base;
    vec3 sp; for (int i=0;i<3;i++){ vec2 y = x+vec2(37.*float(i),91.*float(i)); float v = n(y*1.7)*.55+n(y*3.9)*.45; sp[i] = 1.-grain*(.55*smoothstep(.76,.9,v)+.07*n(y*.045)); }
    c *= sp;
    vec3 col = mix(base, pal[r*5+1]*(.985+.03*n(x*.9)), c0.a);
    return col*mix(vec3(1),pal[r*5+2],c.r)*mix(vec3(1),pal[r*5+3],c.g)*mix(vec3(1),pal[r*5+4],c.b);
  }
  void main(){
    vec2 x = q*vec2(1280.,800.); int r = 0;
    if (wipe.w > .5) { float e = x.x + (x.y-400.)*wipe.z; r = e < wipe.x ? 0 : e < wipe.y ? 1 : 2; }
    if (circ.w > .5 && distance(x, circ.xy) < circ.z) r = 1;
    vec3 g = pal[r*5]; g *= 1.+grain*(.035*(n(x*vec2(.35,1.9))-.5)+.05*(n(x*2.6)-.5));
    vec3 c = press(U, x, g, r); vec4 f = texture(F, q); c = f.rgb + c*(1.-f.a); o = vec4(press(O, x, c, r),1.);
  }`;
  const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error('overprint: ' + gl.getShaderInfoLog(x)); return x; };
  const P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); gl.useProgram(P);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = (n) => gl.getUniformLocation(P, n), T = ['U', 'F', 'O'].map((n, i) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.uniform1i(u(n), i); return { t, i, on: false }; });
  const L = Object.fromEntries(['pal', 'wipe', 'circ', 'off', 'grain'].map((n) => [n, u(n)])); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.viewport(0, 0, W, H);
  // src: [under, photo, over] canvases, or null where a layer is empty.
  return ({ src, pal, wipe, circ, off, grain }) => {
    src.forEach((s, i) => { const x = T[i]; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x.t); if (s) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s); x.on = true; } else if (x.on) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); x.on = false; } });
    gl.uniform3fv(L.pal, pal); gl.uniform4fv(L.wipe, wipe || [0, 0, 0, 0]); gl.uniform4fv(L.circ, circ || [0, 0, 0, 0]); gl.uniform2fv(L.off, off); gl.uniform1f(L.grain, grain); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
  };
}
