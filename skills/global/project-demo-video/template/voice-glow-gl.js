// WebGL2 architectural chiaroscuro room renderer for the "glow" look:
// Two real live-sampled screen light sources (left computer, right phone) illuminating a quiet room,
// with plaster wall wash, venetian-blind dusk/moonlight, polished hardwood floor Fresnel reflections,
// volumetric light cones, and illuminated dust motes. Loaded before voice-glow.js.
function glowGL(cv, W, H) {
  const gl = cv.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw Error('glow: needs WebGL 2');
  const VS = `#version 300 es
  in vec2 p; out vec2 q; void main(){ q = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0., 1.); }`;
  const FS = `#version 300 es
  precision highp float;
  in vec2 q; out vec4 o;
  uniform vec4 uCam;       // [camX, camY, zoom, time]
  uniform vec4 uPcBox;     // [cx, cy, w, h] in room coords (1280x800 centered at 640,400)
  uniform vec4 uPcCol;     // [r, g, b, on]
  uniform vec4 uPcFx;      // [flicker, ledOn, ledR, shock]
  uniform vec4 uPhBox;     // [cx, cy, w, h] in room coords
  uniform vec4 uPhCol;     // [r, g, b, on]
  uniform vec4 uPhFx;      // [edgeGlow, pulseT, pulseDir, wifi]
  uniform vec4 uEnv;       // [dark(0|1), ambient, horizonY, duskGlow]
  uniform vec4 uPulse;     // [px, py, intensity, hueMix(0=violet,1=amber,2=blue)]

  float hash(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.53);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    return 0.55 * noise(p) + 0.30 * noise(p * 2.07 + 13.1) + 0.15 * noise(p * 4.13 + 7.7);
  }

  // Soft rectangular screen light falloff (inverse-square-ish with wide smooth anamorphic scatter)
  float rectLight(vec2 p, vec2 c, vec2 hs, float spread) {
    vec2 d = max(abs(p - c) - hs, 0.0);
    float dist = length(d * vec2(0.85, 1.05));
    return 1.0 / (1.0 + (dist / spread) * (dist / spread));
  }

  // Floor anisotropic reflection streak below a glowing screen
  float floorRefl(vec2 p, vec2 c, vec2 hs, float floorY, float widthBoost) {
    float dy = max(0.0, p.y - floorY);
    float dx = max(0.0, abs(p.x - c.x) - hs.x * 0.72);
    float spreadX = (hs.x * 0.65 + 48.0 + dy * 0.42) * widthBoost;
    float gx = exp(-(dx * dx) / (spreadX * spreadX));
    float gy = exp(-dy / (190.0 + hs.y * 0.75)) * smoothstep(0.0, 14.0, dy);
    // Plank ripple roughness
    float ripple = 0.84 + 0.16 * sin(p.y * 0.32 + noise(vec2(p.x * 0.015, p.y * 0.08)) * 6.0);
    return gx * gy * ripple;
  }

  void main() {
    // Convert screen UV (0..1) into virtual room coordinates (1280x800 reference space)
    vec2 scr = q * vec2(1280.0, 800.0);
    float zoom = max(0.25, uCam.z);
    vec2 p = (scr - vec2(640.0, 400.0)) / zoom + vec2(640.0 + uCam.x, 400.0 + uCam.y);

    float isDark = uEnv.x;
    float amb = uEnv.y;
    float floorY = uEnv.z;
    float dusk = uEnv.w;
    float t = uCam.w;

    // Wall & floor base palettes (Dark = midnight slate/walnut; Light = twilight blue-grey plaster / pale slate oak)
    vec3 wallTop = mix(vec3(0.73, 0.79, 0.87), vec3(0.024, 0.032, 0.062), isDark);
    vec3 wallBot = mix(vec3(0.65, 0.72, 0.82), vec3(0.036, 0.044, 0.078), isDark);
    vec3 floorNear = mix(vec3(0.55, 0.61, 0.70), vec3(0.032, 0.038, 0.058), isDark);
    vec3 floorFar = mix(vec3(0.47, 0.53, 0.63), vec3(0.018, 0.022, 0.038), isDark);

    // Subtle architectural plaster texture
    float plaster = (fbm(p * 0.014) - 0.5) * mix(0.035, 0.022, isDark);
    float fine = (noise(p * 0.19) - 0.5) * 0.012;

    // Back wall vs floor split at floorY
    float isFloor = smoothstep(floorY - 1.5, floorY + 1.5, p.y);
    float wallGrad = clamp((p.y + 80.0) / (floorY + 80.0), 0.0, 1.0);
    vec3 wallCol = mix(wallTop, wallBot, wallGrad) + plaster + fine;

    // Architectural wainscoting rail & subtle baseboard molding
    float railY = floorY - 138.0;
    float railLine = exp(-pow((p.y - railY) * 0.45, 2.0));
    float baseTrim = smoothstep(floorY - 26.0, floorY - 23.0, p.y) * (1.0 - isFloor);
    wallCol *= 1.0 - 0.04 * baseTrim;
    wallCol += mix(vec3(0.04, 0.045, 0.055), vec3(0.016, 0.022, 0.034), isDark) * railLine;
    // Recessed wall panels below chair rail
    float panelX = abs(fract((p.x + 120.0) / 360.0) - 0.5);
    float panelMask = smoothstep(railY + 16.0, railY + 20.0, p.y) * smoothstep(floorY - 34.0, floorY - 38.0, p.y);
    float panelEdge = smoothstep(0.41, 0.425, panelX) * (1.0 - smoothstep(0.435, 0.45, panelX));
    wallCol -= vec3(0.018) * panelMask * panelEdge * mix(1.0, 0.6, isDark);

    // Distant twilight / moonlit window glow on the upper-center wall (gives depth & quiet night mood)
    vec2 winP = (p - vec2(620.0, 185.0)) / vec2(260.0, 170.0);
    float winMask = smoothstep(1.15, 0.25, length(winP));
    float blinds = 0.65 + 0.35 * sin((p.y - p.x * 0.18) * 0.14);
    vec3 moonCol = mix(vec3(0.84, 0.89, 0.96), vec3(0.09, 0.14, 0.28), isDark);
    wallCol += moonCol * winMask * blinds * mix(0.22, 0.16, isDark) * dusk;

    // Perspective hardwood floorboards below floorY
    float fy = max(1.0, p.y - floorY);
    float perspX = (p.x - 640.0) / (1.0 + fy * 0.0022);
    float plankRow = log(fy * 0.045 + 1.0) * 6.5;
    float seamH = smoothstep(0.04, 0.0, abs(fract(plankRow) - 0.5) - 0.45);
    float plankId = floor(plankRow);
    float plankX = fract((perspX + plankId * 137.0) * 0.0048);
    float seamV = smoothstep(0.018, 0.0, min(plankX, 1.0 - plankX));
    float grain = (noise(vec2(perspX * 0.035, plankRow * 4.5)) - 0.5) * 0.035;
    float plankVar = (hash(vec2(plankId, floor((perspX + plankId * 137.0) * 0.0048))) - 0.5) * 0.028;
    vec3 floorCol = mix(floorFar, floorNear, clamp(fy / 320.0, 0.0, 1.0)) + grain + plankVar;
    floorCol *= 1.0 - 0.14 * max(seamH, seamV * 0.65);

    // Baseboard shadow seam
    float ao = exp(-abs(p.y - floorY) / 14.0);
    vec3 col = mix(wallCol, floorCol, isFloor) * (1.0 - 0.18 * ao) * amb;

    // Live Screen Light 1: Computer monitor (left)
    vec2 pcC = uPcBox.xy, pcHS = uPcBox.zw * 0.5;
    float pcOn = uPcCol.a * (1.0 + 0.045 * uPcFx.x * (sin(t * 5.7) * 0.6 + sin(t * 11.3) * 0.4));
    vec3 pcTint = uPcCol.rgb;
    float pcWall = rectLight(p, pcC, pcHS * 0.9, 250.0) * (1.0 - isFloor * 0.55);
    float pcWide = rectLight(p, pcC + vec2(40.0, 20.0), pcHS, 520.0);
    float pcFloor = floorRefl(p, pcC, pcHS, floorY, 1.15) * isFloor;
    float pcBoost = mix(0.55, 1.08, isDark);
    col += pcTint * (pcWall * 0.52 + pcWide * 0.20 + pcFloor * 0.68) * pcOn * pcBoost;

    // Subtle monitor standby breathing LED glow on the desk/wall when asleep
    float ledGlow = exp(-length(p - (pcC + vec2(0.0, pcHS.y + 12.0))) / 28.0) * uPcFx.y;
    vec3 ledCol = mix(vec3(1.0, 0.66, 0.25), vec3(0.45, 0.72, 1.0), uPcFx.z);
    col += ledCol * ledGlow * mix(0.25, 0.55, isDark);

    // Live Screen Light 2: Phone (right)
    vec2 phC = uPhBox.xy, phHS = uPhBox.zw * 0.5;
    float phOn = uPhCol.a;
    vec3 phTint = uPhCol.rgb;
    float phWall = rectLight(p, phC, phHS * 0.9, 210.0) * (1.0 - isFloor * 0.55);
    float phWide = rectLight(p, phC + vec2(-35.0, 15.0), phHS, 440.0);
    float phFloor = floorRefl(p, phC, phHS, floorY, 1.0) * isFloor;
    float phBoost = mix(0.50, 1.05, isDark);
    col += phTint * (phWall * 0.48 + phWide * 0.18 + phFloor * 0.55) * phOn * phBoost;

    // Thin glowing phone edge rim halo when in profile (opening & closing!)
    if (uPhFx.x > 0.005) {
      vec2 ed = (p - phC) / vec2(1.0, max(20.0, phHS.y));
      float rim = exp(-abs(p.x - phC.x) / 36.0) * exp(-max(0.0, abs(ed.y) - 0.95) * 4.5);
      float rimWide = exp(-length((p - phC) * vec2(0.85, 0.65)) / 180.0);
      vec3 rimCol = mix(vec3(0.56, 0.45, 0.96), vec3(0.76, 0.68, 1.0), isDark);
      col += rimCol * (rim * 0.42 + rimWide * 0.18) * uPhFx.x * mix(0.6, 1.0, isDark);
    }

    // Traveling luminous PIN / launch / sleep pulse lighting the room air & floor as it glides!
    if (uPulse.z > 0.005) {
      float pd = length(p - uPulse.xy);
      float pHalo = exp(-pd / 120.0) * 0.45 + exp(-pd / 26.0) * 0.95;
      float pFloor = exp(-abs(p.x - uPulse.x) / 85.0) * exp(-max(0.0, p.y - floorY) / 140.0) * isFloor * 0.45;
      vec3 pCol = uPulse.w < 0.5 ? vec3(0.68, 0.54, 1.0) : (uPulse.w < 1.5 ? vec3(1.0, 0.76, 0.44) : vec3(0.52, 0.78, 1.0));
      col += pCol * (pHalo + pFloor) * uPulse.z * mix(0.55, 1.0, isDark);
    }

    // Illuminated atmospheric dust motes (visible ONLY inside the live light cones!)
    float lightField = clamp((pcWall + pcWide * 0.7) * pcOn + (phWall + phWide * 0.7) * phOn + uPhFx.x * 0.25, 0.0, 1.5);
    if (lightField > 0.04) {
      float dustAcc = 0.0;
      for (int i = 0; i < 28; i++) {
        float fi = float(i);
        vec2 base = vec2(hash(vec2(fi, 1.3)) * 1760.0 - 220.0, hash(vec2(fi, 7.9)) * 620.0 + 40.0);
        vec2 drift = vec2(sin(t * (0.28 + 0.15 * hash(vec2(fi, 3.1))) + fi * 2.1) * 26.0,
                          cos(t * (0.22 + 0.12 * hash(vec2(fi, 5.7))) + fi * 1.7) * 18.0 - t * (2.5 + 2.0 * hash(vec2(fi, 9.2))));
        vec2 mp = vec2(mod(base.x + drift.x + 240.0, 1800.0) - 240.0, mod(base.y + drift.y, 660.0) + 30.0);
        float r = 1.6 + 2.2 * hash(vec2(fi, 11.4));
        float d = length(p - mp);
        float twinkle = 0.55 + 0.45 * sin(t * 2.1 + fi * 4.3);
        dustAcc += smoothstep(r * 2.2, 0.0, d) * twinkle * 0.24;
      }
      vec3 dustTint = mix(pcTint * pcOn + phTint * phOn + vec3(0.25), vec3(1.0, 0.96, 0.90), 0.5);
      col += dustTint * dustAcc * lightField * mix(0.32, 0.85, isDark);
    }

    // Gentle shock flicker dip on "Last time was a shock."
    col *= (1.0 - 0.22 * uPcFx.w);

    // Subtle cinematic vignette + ultra-fine anti-banding grain
    vec2 vq = (q - 0.5) * vec2(1.15, 1.0);
    float vig = 1.0 - dot(vq, vq) * mix(0.24, 0.52, isDark);
    col *= clamp(vig, 0.45, 1.0);
    col += (hash(scr + fract(t * 17.3)) - 0.5) * 0.008;

    // Smooth filmic tone curve so highlights stay creamy and darks stay rich
    col = max(col, vec3(0.0));
    col = col / (1.0 + col * mix(0.18, 0.28, isDark));
    o = vec4(clamp(col, 0.0, 1.0), 1.0);
  }`;

  const sh = (k, s) => {
    const x = gl.createShader(k);
    gl.shaderSource(x, s);
    gl.compileShader(x);
    if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error('glow shader: ' + gl.getShaderInfoLog(x));
    return x;
  };
  const P = gl.createProgram();
  gl.attachShader(P, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(P);
  if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw Error('glow link: ' + gl.getProgramInfoLog(P));
  gl.useProgram(P);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(P, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const U = {};
  for (const n of ['uCam', 'uPcBox', 'uPcCol', 'uPcFx', 'uPhBox', 'uPhCol', 'uPhFx', 'uEnv', 'uPulse']) {
    U[n] = gl.getUniformLocation(P, n);
  }
  gl.viewport(0, 0, W, H);

  return (s) => {
    gl.uniform4fv(U.uCam, s.cam);
    gl.uniform4fv(U.uPcBox, s.pcBox);
    gl.uniform4fv(U.uPcCol, s.pcCol);
    gl.uniform4fv(U.uPcFx, s.pcFx);
    gl.uniform4fv(U.uPhBox, s.phBox);
    gl.uniform4fv(U.uPhCol, s.phCol);
    gl.uniform4fv(U.uPhFx, s.phFx);
    gl.uniform4fv(U.uEnv, s.env);
    gl.uniform4fv(U.uPulse, s.pulse);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.finish();
  };
}
