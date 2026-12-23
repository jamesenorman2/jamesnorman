/* The front page's ridge lines, drawn on the graphics card. On by default; /?gl3d=0 for the old 2D drawing, /?solid=1 for hidden lines.

   The page still works out where every line is (its 160 heights, the curl, twist and ripple, exactly as before) and hands
   each line to this file in world space. Here, instead of flat 2D strokes:
   - each line is smoothed (Catmull-Rom) to 2 to 4 times as many points, more on bigger screens, so curves stay curves
     full screen;
   - the 3D projection happens on the graphics card, per point, so width and fade follow each point's own distance
     rather than one value for the whole line;
   - every segment is an anti-aliased capsule drawn at the screen's full resolution, with an exact soft edge, so thin
     lines stay steady instead of shimmering;
   - overlaps blend with "lighter of the two" (no bright dots where segments meet);
   - with &solid=1, each ridge is filled black underneath before its line is drawn, far to near, so ridges hide the
     ones behind them.
   If WebGL2 isn't available, JN_RIDGE.ok stays false and the page draws as before. */
(() => {
  const VS_LINE = `#version 300 es
  precision highp float;
  in vec2 a_corner;            // x: 0 at p0, 1 at p1; y: -1 or 1 across
  in vec3 a_p0; in vec3 a_p1;
  uniform vec3 u_C, u_f, u_r, u_u;
  uniform float u_F, u_dense, u_dpr, u_fogFar, u_kick, u_rowA, u_rowFog, u_wmul;
  uniform vec2 u_c, u_view;    // projection centre and view size, CSS px
  out vec2 v_q; out float v_len, v_hw, v_a;
  vec3 proj(vec3 p) { vec3 d = p - u_C; float z = dot(d, u_f); float s = u_F / max(z, 1e-4); return vec3(u_c.x + dot(d, u_r) * s, u_c.y - dot(d, u_u) * s, z); }
  void main() {
    vec3 s0 = proj(a_p0), s1 = proj(a_p1);
    if (s0.z < 0.04 || s1.z < 0.04) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); v_a = 0.0; return; }
    vec2 A = s0.xy * u_dpr, B = s1.xy * u_dpr, d = B - A; float len = length(d);
    vec2 dir = len > 1e-4 ? d / len : vec2(1.0, 0.0), nrm = vec2(-dir.y, dir.x);
    float z = mix(s0.z, s1.z, a_corner.x);
    float wcss = clamp(0.9 * u_F / z / 260.0 / sqrt(u_dense), 0.5, 2.2) * u_wmul;
    float wd = wcss * u_dpr, hw = max(wd, 1.0) * 0.5;
    float fog = clamp((u_fogFar - z) / (u_fogFar * 0.45) * (1.0 + u_kick * 0.22), 0.0, 1.0);
    v_a = clamp(u_rowA * fog / max(u_rowFog, 0.02), 0.0, 1.0) * min(1.0, wd);      // thinner than a pixel: a pixel wide, fainter
    float m = hw + 1.0;                                                             // room for the soft edge
    vec2 P = mix(A, B, a_corner.x) + dir * (a_corner.x * 2.0 - 1.0) * m + nrm * a_corner.y * m;
    v_q = vec2(dot(P - A, dir), dot(P - A, nrm)); v_len = len; v_hw = hw;
    vec2 clip = vec2(P.x / (u_view.x * u_dpr) * 2.0 - 1.0, 1.0 - P.y / (u_view.y * u_dpr) * 2.0);
    gl_Position = vec4(clip, 0.0, 1.0);
  }`;
  const FS_LINE = `#version 300 es
  precision highp float;
  in vec2 v_q; in float v_len, v_hw, v_a;
  uniform vec3 u_col, u_sheetCol; uniform float u_sheetY, u_dpr, u_viewH;
  out vec4 o;
  void main() {
    float along = max(max(-v_q.x, v_q.x - v_len), 0.0);
    float dist = length(vec2(along, v_q.y));
    float cov = clamp(v_hw + 0.5 - dist, 0.0, 1.0);
    float a = v_a * cov; if (a < 0.003) discard;
    vec3 c = u_col;
    float ycss = (u_viewH * u_dpr - gl_FragCoord.y) / u_dpr;
    if (u_sheetY > -1e8 && abs(ycss - u_sheetY) < 5.0) { c = u_sheetCol; a = cov; }   // the scanning sheet lights the line where it cuts it
    o = vec4(c * a, a);
  }`;
  const VS_FILL = `#version 300 es
  precision highp float;
  in vec3 a_p;
  uniform vec3 u_C, u_f, u_r, u_u; uniform float u_F; uniform vec2 u_c, u_view;
  void main() {
    vec3 d = a_p - u_C; float z = max(dot(d, u_f), 0.04), s = u_F / z;
    vec2 P = vec2(u_c.x + dot(d, u_r) * s, u_c.y - dot(d, u_u) * s);
    gl_Position = vec4(P.x / u_view.x * 2.0 - 1.0, 1.0 - P.y / u_view.y * 2.0, 0.0, 1.0);
  }`;
  const FS_FILL = `#version 300 es
  precision highp float; out vec4 o; void main() { o = vec4(0.0, 0.0, 0.0, 1.0); }`;

  const R = { ok: false, canvas: null, solid: false };
  let gl = null, pLine, pFill, U = {}, UF = {}, vaoL, vaoF, bufPts, bufFill, bufCorner;
  let pts = new Float32Array(3 * 200000), fill = new Float32Array(6 * 200000), rows = [], nPts = 0, nFill = 0, cam = null, w = 0, h = 0;
  const hexCache = new Map();
  const rgb = s => {
    let c = hexCache.get(s); if (c) return c;
    let m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(s);
    if (m) c = [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255];
    else { m = /rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/.exec(s); c = m ? [m[1] / 255, m[2] / 255, m[3] / 255] : [1, 1, 1]; }
    if (hexCache.size > 200) hexCache.clear(); hexCache.set(s, c); return c;
  };
  function prog(vs, fs) {
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p;
  }
  R.init = () => {
    try {
      R.canvas = document.createElement('canvas');
      gl = R.canvas.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
      if (!gl) return false;
      R.canvas.addEventListener('webglcontextlost', () => { R.ok = false; if (R.onLost) R.onLost(); });   // graphics card reset: the page goes back to 2D
      pLine = prog(VS_LINE, FS_LINE); pFill = prog(VS_FILL, FS_FILL);
      for (const n of ['u_C', 'u_f', 'u_r', 'u_u', 'u_F', 'u_dense', 'u_dpr', 'u_fogFar', 'u_kick', 'u_rowA', 'u_rowFog', 'u_wmul', 'u_c', 'u_view', 'u_col', 'u_sheetCol', 'u_sheetY', 'u_viewH']) U[n] = gl.getUniformLocation(pLine, n);
      for (const n of ['u_C', 'u_f', 'u_r', 'u_u', 'u_F', 'u_c', 'u_view']) UF[n] = gl.getUniformLocation(pFill, n);
      // the lines: one 4-corner strip per segment, instanced; p0 and p1 read the same buffer one point apart
      vaoL = gl.createVertexArray(); gl.bindVertexArray(vaoL);
      bufCorner = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bufCorner); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW);
      const aC = gl.getAttribLocation(pLine, 'a_corner'); gl.enableVertexAttribArray(aC); gl.vertexAttribPointer(aC, 2, gl.FLOAT, false, 0, 0);
      bufPts = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bufPts); gl.bufferData(gl.ARRAY_BUFFER, pts.byteLength, gl.DYNAMIC_DRAW);
      R.a0 = gl.getAttribLocation(pLine, 'a_p0'); R.a1 = gl.getAttribLocation(pLine, 'a_p1');
      gl.enableVertexAttribArray(R.a0); gl.enableVertexAttribArray(R.a1); gl.vertexAttribDivisor(R.a0, 1); gl.vertexAttribDivisor(R.a1, 1);
      // the black fill under each ridge (solid mode)
      vaoF = gl.createVertexArray(); gl.bindVertexArray(vaoF);
      bufFill = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bufFill); gl.bufferData(gl.ARRAY_BUFFER, fill.byteLength, gl.DYNAMIC_DRAW);
      const aP = gl.getAttribLocation(pFill, 'a_p'); gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
      R.ok = true; return true;
    } catch (e) { console.warn('GPU ridges unavailable:', e.message); R.ok = false; return false; }
  };

  // a new frame: the camera, as the page worked it out
  R.begin = c => {
    cam = c; rows.length = 0; nPts = 0; nFill = 0;
    const nw = Math.max(2, Math.round(c.W * c.dpr)), nh = Math.max(2, Math.round(c.H * c.dpr));
    if (nw !== w || nh !== h) { w = nw; h = nh; R.canvas.width = w; R.canvas.height = h; }
    // smoothing: enough points that a segment is a few device pixels long on this screen
    R.K = Math.max(2, Math.min(4, Math.round(c.W * c.dpr / 160 / 4)));
  };
  const cr = (p0, p1, p2, p3, t) => { const t2 = t * t, t3 = t2 * t; return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3); };
  // one ridge line: its points in world space (and, for solid mode, the same points with no height), plus how the page wants it drawn
  R.row = (X, Y, Z, n, style, BX, BY, BZ) => {
    const K = R.K, start = nPts, fstart = nFill, need = (n - 1) * K + 1;
    if ((start + need) * 3 > pts.length) return;
    for (let i = 0; i < n - 1; i++) {
      const a = Math.max(0, i - 1), b = i, c = i + 1, d = Math.min(n - 1, i + 2);
      for (let s = 0; s < K; s++) {
        const t = s / K, o = nPts * 3;
        pts[o] = cr(X[a], X[b], X[c], X[d], t); pts[o + 1] = cr(Y[a], Y[b], Y[c], Y[d], t); pts[o + 2] = cr(Z[a], Z[b], Z[c], Z[d], t);
        if (BX && (nFill + 2) * 6 <= fill.length) {                                 // strip: top point, then the base point under it
          const f = nFill * 6; fill[f] = pts[o]; fill[f + 1] = pts[o + 1]; fill[f + 2] = pts[o + 2];
          fill[f + 3] = cr(BX[a], BX[b], BX[c], BX[d], t); fill[f + 4] = cr(BY[a], BY[b], BY[c], BY[d], t); fill[f + 5] = cr(BZ[a], BZ[b], BZ[c], BZ[d], t); nFill++;
        }
        nPts++;
      }
    }
    const o = nPts * 3; pts[o] = X[n - 1]; pts[o + 1] = Y[n - 1]; pts[o + 2] = Z[n - 1]; nPts++;
    if (BX) { const f = nFill * 6; fill[f] = X[n - 1]; fill[f + 1] = Y[n - 1]; fill[f + 2] = Z[n - 1]; fill[f + 3] = BX[n - 1]; fill[f + 4] = BY[n - 1]; fill[f + 5] = BZ[n - 1]; nFill++; }
    rows.push({ start, count: nPts - start, fstart, fcount: BX ? nFill - fstart : 0, col: rgb(style.colour), a: style.alpha, fog: style.fog, wmul: style.wmul });
  };

  const setCam = (u, isFill) => {
    const c = cam;
    gl.uniform3f(u.u_C, c.C[0], c.C[1], c.C[2]); gl.uniform3f(u.u_f, c.f[0], c.f[1], c.f[2]); gl.uniform3f(u.u_r, c.r[0], c.r[1], c.r[2]); gl.uniform3f(u.u_u, c.u[0], c.u[1], c.u[2]);
    gl.uniform1f(u.u_F, c.F); gl.uniform2f(u.u_c, c.cx, c.cy); gl.uniform2f(u.u_view, c.W, c.H);
    if (!isFill) { gl.uniform1f(u.u_dense, c.dense); gl.uniform1f(u.u_dpr, c.dpr); gl.uniform1f(u.u_fogFar, c.fogFar); gl.uniform1f(u.u_kick, c.kick);
      gl.uniform1f(u.u_sheetY, c.sheetY); gl.uniform3f(u.u_sheetCol, 0.2, 1, 0.54); gl.uniform1f(u.u_viewH, c.H); }
  };
  // draw everything handed over this frame, far to near
  R.end = () => {
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    if (!rows.length) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, bufPts); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pts, 0, nPts * 3);
    if (nFill) { gl.bindBuffer(gl.ARRAY_BUFFER, bufFill); gl.bufferSubData(gl.ARRAY_BUFFER, 0, fill, 0, nFill * 6); }
    gl.enable(gl.BLEND);
    gl.useProgram(pFill); setCam(UF, true);
    gl.useProgram(pLine); setCam(U, false);
    let prog = pLine;
    for (const r of rows) {
      if (r.fcount) {                                                                  // solid: black out what's behind this ridge
        if (prog !== pFill) { gl.useProgram(pFill); prog = pFill; }
        gl.bindVertexArray(vaoF); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
        gl.drawArrays(gl.TRIANGLE_STRIP, r.fstart * 2, r.fcount * 2);
      }
      if (prog !== pLine) { gl.useProgram(pLine); prog = pLine; }
      gl.bindVertexArray(vaoL); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufPts);
      gl.vertexAttribPointer(R.a0, 3, gl.FLOAT, false, 12, r.start * 12);
      gl.vertexAttribPointer(R.a1, 3, gl.FLOAT, false, 12, (r.start + 1) * 12);
      gl.uniform3f(U.u_col, r.col[0], r.col[1], r.col[2]); gl.uniform1f(U.u_rowA, r.a); gl.uniform1f(U.u_rowFog, r.fog); gl.uniform1f(U.u_wmul, r.wmul);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, r.count - 1);
    }
    gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD);
  };

  const q = new URLSearchParams(location.search);
  R.wanted = q.get('gl3d') !== '0' && q.get('gl') !== '1';   // ?gl=1 still asks for the older experimental renderer
  R.solid = q.get('solid') === '1';
  window.JN_RIDGE = R;
})();
