/* The stage acts: short daft routines the agents do on the front page, in the strip just above the seek waveform.
   James picked these by vote (December 2026, two rounds). Each act belongs to one agent. A random act comes on by itself
   now and then: the homepage's stage clock lets one routine of any kind on every 3 to 6 minutes, each act once before any
   repeats; the little stick man in the corner deals them first too.
   What they say lives in stickmen.js (DEFAULTS), so it can be changed on the admin page like the others.

   The homepage hands this file what it needs through window.JN_host (music, the beat, whether another routine is on).
   Try one from the console: JN_acts.play('surf'), or JN_acts.list() for them all. */
(() => {
  const H = 200, G = 180, NS = 'http://www.w3.org/2000/svg';
  const S = Math.sin, C = Math.cos, PI = Math.PI, abs = Math.abs, min = Math.min, max = Math.max;
  const SM = () => window.JN_STICK, host = () => window.JN_host;
  const n1 = v => (Math.round(v * 10) / 10);
  const P = (x, y) => n1(x) + ' ' + n1(y);
  const clamp = (v, a, b) => max(a, min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);                    // how far through [a, b] t is, 0..1
  const circ = (x, y, r) => `M${n1(x + r)} ${n1(y)}a${r} ${r} 0 1 0 ${n1(-2 * r)} 0a${r} ${r} 0 1 0 ${n1(2 * r)} 0`;
  const rot = (cx, cy, a, px, py) => [cx + px * C(a) - py * S(a), cy + px * S(a) + py * C(a)];
  const poly = pts => 'M' + pts.map(p => P(p[0], p[1])).join('L') + 'Z';

  // two-bone limb: the middle joint (knee or elbow) between a and b, bending to one side
  function ik(ax, ay, bx, by, l1, l2, dir) {
    const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1, r = min(d, l1 + l2 - 0.01);
    const a = (l1 * l1 - l2 * l2 + r * r) / (2 * r), h = Math.sqrt(max(0, l1 * l1 - a * a)), ux = dx / d, uy = dy / d;
    return [ax + ux * a - uy * h * dir, ay + uy * a + ux * h * dir];
  }
  // A stick man, posed: x is where he stands, g the floor under him. Hands are given relative to the shoulder (hl, hr) or
  // absolute (HL, HR); feet relative to (x, g) (fl, fr) or absolute (FL, FR). f is which way he faces (1 right, -1 left).
  function man(o) {
    const sc = o.sc || 1, f = o.f || 1, g = (o.g == null ? G : o.g) - (o.hop || 0), x = o.x;
    const hip = o.hip || [x, g - 19 * sc], lean = (o.lean || 0) * f;
    const sh = [hip[0] + S(lean) * 13 * sc, hip[1] - C(lean) * 13 * sc];
    const hr = 4.6 * sc, na = lean + (o.nod || 0) * f;
    const hd = o.head || [sh[0] + S(na) * (hr + 1.2 * sc), sh[1] - C(na) * (hr + 1.2 * sc)];
    const arm = [sh[0], sh[1] + 2 * sc], rel = (r, b) => [b[0] + r[0] * sc, b[1] + r[1] * sc];
    const fl = o.FL || rel(o.fl || [-4.2, 0], [x, g]), fr = o.FR || rel(o.fr || [4.2, 0], [x, g]);
    const hl = o.HL || rel(o.hl || [-3, 12], arm), hR = o.HR || rel(o.hr || [3, 12], arm);
    const L = 10 * sc, A = 7.2 * sc;
    const kl = o.kl || ik(hip[0], hip[1], fl[0], fl[1], L, L, -f), kr = o.kr || ik(hip[0], hip[1], fr[0], fr[1], L, L, -f);
    const el = o.el || ik(arm[0], arm[1], hl[0], hl[1], A, A, o.edl == null ? f : o.edl), er = o.er || ik(arm[0], arm[1], hR[0], hR[1], A, A, o.edr == null ? f : o.edr);
    const nb = [hd[0] - S(na) * hr, hd[1] + C(na) * hr];
    const d = circ(hd[0], hd[1], hr) + `M${P(...nb)}L${P(...sh)}L${P(...hip)}` + `M${P(...hip)}L${P(...kl)}L${P(...fl)}M${P(...hip)}L${P(...kr)}L${P(...fr)}` +
      `M${P(...arm)}L${P(...el)}L${P(...hl)}M${P(...arm)}L${P(...er)}L${P(...hR)}`;
    return { d, head: hd, r: hr, sh, arm, hip, hl, hR, fl, fr, top: hd[1] - hr };
  }
  // walking: feet and hands swinging, for a step phase ph
  const walk = ph => ({ fl: [S(ph) * 6, -max(0, C(ph)) * 2.5], fr: [-S(ph) * 6, -max(0, -C(ph)) * 2.5], hl: [-S(ph) * 5 - 1, 12], hr: [S(ph) * 5 + 1, 12], hop: abs(S(ph)) * 1.2 });
  // bits of kit worn on the head
  const cap = (m, f) => { const [x, y] = m.head, r = m.r; return `M${P(x - r * f - 0.5 * f, y - r * 0.35)}H${n1(x + (r + 4.5) * f)}M${P(x - r, y - r * 0.35)}a${r} ${r} 0 0 1 ${2 * r} 0`; };
  const hardHat = m => { const [x, y] = m.head, r = m.r; return `M${P(x - r - 2, y - 1.2)}H${n1(x + r + 2)}M${P(x - r, y - 1.2)}a${r} ${r * 1.05} 0 0 1 ${2 * r} 0M${P(x, y - r - 1.2)}v2`; };
  // headphones, kept for anyone else: Agent Normal (James) goes without
  const phones = m => { const [x, y] = m.head, r = m.r; return `M${P(x - r - 1, y)}a${r + 1} ${r + 1} 0 0 1 ${2 * r + 2} 0M${P(x - r - 1.8, y - 1.6)}v3.4M${P(x + r + 1.8, y - 1.6)}v3.4`; };
  const shades = m => { const [x, y] = m.head; return `M${P(x - 3.6, y - 0.6)}H${n1(x + 3.6)}`; };
  const tie = m => { const [x, y] = m.sh; return `M${P(x, y + 1.5)}l-1.3 2l1.3 6l1.3 -6z`; };
  const sayAt = (m, txt) => txt ? [txt, m.head[0], m.top - 6] : null;

  // where on the stage things happen: in from the edge, never off the side of a phone
  const spot = (W, k, lo, hi) => clamp(W * k, lo, W - (hi || 120));
  const music = () => { try { return window.JN_WAVE ? window.JN_WAVE() : null; } catch (e) { return null; } };
  // a waveform line across the stage from the real track around the playhead (or a made-up one if there isn't one)
  function wavePts(W, base, amp, t) {
    const m = music(), pk = m && m.peaks, out = [];
    for (let i = 0; i <= 55; i++) {
      const v = pk ? pk[i] : 0.35 + 0.25 * S(i * 0.5 + t * 2) + 0.2 * S(i * 0.17 - t * 1.3) + 0.15 * S(i * 1.3 + t * 3);
      out.push([W * i / 55, base - clamp(v, 0, 1) * amp]);
    }
    return out;
  }
  const smooth = pts => { let d = `M${P(...pts[0])}`; for (let i = 1; i < pts.length - 1; i++) { const m = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2]; d += `Q${P(...pts[i])} ${P(...m)}`; } return d + `L${P(...pts[pts.length - 1])}`; };
  const yAt = (pts, x) => { const W = pts[pts.length - 1][0] || 1, f = clamp(x / W * 55, 0, 54.999), i = Math.floor(f); return lerp(pts[i][1], pts[i + 1][1], f - i); };

  // ── the acts ──────────────────────────────────────────────────────────
  // each: agent, init(k) -> state, frame(t, k, s) -> { L: layers, T: texts, say, done }
  const ACTS = {};

  // LLOYD: the follow-spot. Sweeps the beam along the bottom of the screen on the beat, then shines it in his own eyes.
  ACTS.torch = { agent: 'LLOYD', init: k => ({ x0: spot(k.W, 0.3, 70, 220) }),
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0, b = k.beat; let x = x0, f = 1, o = {}, a = 0.35, beam = false, flash = 0, say = null;
      if (t < 2.4) { x = lerp(-60, x0, t / 2.4); Object.assign(o, walk(t * 9)); }
      const lx = (t < 2.4 ? x : x0) + 20;
      if (t >= 2.4 && t < 9) {                                                                   // the sweep: a new mark every beat
        beam = true; const bi = Math.floor((t - 2.4) / b), fr = ease(((t - 2.4) % b) / b * 2);
        const mk = i => k.W * (0.08 + 0.84 * ((i * 0.618 + 0.13) % 1));
        const tx = lerp(mk(bi), mk(bi + 1), fr); a = Math.atan2(H + 10 - (G - 40), tx - lx);
        o.HR = [lx - 7, G - 38]; o.HL = [lx - 6, G - 33];
      }
      if (t >= 9 && t < 10.2) { const k2 = ease((t - 9) / 1.2), from = Math.atan2(H + 10 - (G - 40), k.W * 0.5 - lx), to = PI + 0.25; a = lerp(from, to, k2); beam = true; o.HR = [lx - 7, G - 38]; o.HL = [lx - 6, G - 33]; }
      if (t >= 10.2 && t < 10.6) { a = PI + 0.25; beam = true; flash = 1; }
      if (t >= 10.2) { a = PI + 0.25; flash = max(flash, 1 - (t - 10.2) / 1.2); say = t < 12.6 ? k.line('say') : null; }
      if (t >= 10.2 && t < 11.4) { o.lean = -0.3; o.hl = [-2, -12]; o.hr = [2, -12]; o.edl = -1; o.edr = 1; }                     // hands over his eyes
      if (t >= 11.4) { const u = t - 11.4; x = x0 - u * 38; f = -1; Object.assign(o, walk(u * 8)); o.lean = 0.25 * S(u * 5); o.hl = [7, 2 + S(u * 7) * 3]; o.hr = [8, 4 - S(u * 7) * 3]; }   // staggering off, groping about
      const m = man({ x, f, ...o });
      // the lamp: a tripod, a post and a turning housing
      const pv = [lx, G - 40], c1 = rot(pv[0], pv[1], a, 16, -5), c2 = rot(pv[0], pv[1], a, 16, 5), b1 = rot(pv[0], pv[1], a, -7, -5), b2 = rot(pv[0], pv[1], a, -7, 5);
      if (beam) {
        const tip = rot(pv[0], pv[1], a, 16, 0), far = t >= 9 ? 1 : 1, tx = tip[0] + C(a) * 600 * far, ty = tip[1] + S(a) * 600 * far;
        const sp = 0.09, e1 = [tip[0] + C(a - sp) * 600, tip[1] + S(a - sp) * 600], e2 = [tip[0] + C(a + sp) * 600, tip[1] + S(a + sp) * 600];
        L.push({ d: poly([c1, c2, e2, e1]), s: 'none', f: 'rgba(255,240,170,.17)' });
        void tx; void ty;
      }
      L.push({ d: `M${P(lx - 10, G)}L${P(lx, G - 22)}L${P(lx + 10, G)}M${P(lx, G - 22)}V${n1(G - 36)}` + poly([b1, c1, c2, b2]) + `M${P(...c1)}L${P(...c2)}`, w: 1.4 });
      L.push({ d: m.d });
      if (flash > 0) L.push({ d: circ(m.head[0], m.head[1], 10 + 50 * (1 - flash)), s: 'none', f: `rgba(255,250,220,${n1(flash * 0.8)})` });
      if (t >= 10.2 && t < 10.9) T.push({ t: 'FZZT', x: m.head[0] + 18, y: m.top - 14, s: 9 });
      return { L, T, names: [['LLOYD', x]], say: say && sayAt(m, say), done: t > 15.5 };
    } };

  // LLOYD: a tiny smoke machine that fills the whole strip. When it clears, only his trainers are left.
  ACTS.smoke = { agent: 'LLOYD', init: k => { const x0 = spot(k.W, 0.4, 90, 200); return { x0, puffs: Array.from({ length: 44 }, (_, i) => ({ t0: 3.6 + i * 0.07, dx: (Math.random() - 0.25) * 230, dy: 10 + Math.random() * 110, r: 13 + Math.random() * 15 })) }; },
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0, bx = x0 + 16, b = k.beat; let x = x0, o = {}, say = null, shown = true;
      if (t < 2.2) { x = lerp(-50, x0, t / 2.2); Object.assign(o, walk(t * 9)); o.hl = [8, 9]; o.hr = [9, 10]; }
      else if (t < 3) { o.lean = 0.5 * S(seg(t, 2.2, 3) * PI); o.hl = [10, 16]; o.hr = [11, 16]; }
      else if (t < 3.6) { o.HR = [bx + 5, G - 9]; }
      const box = t < 3 ? (() => { const m0 = man({ x, ...o }); return [m0.hl[0] + 1, m0.hl[1] + 4]; })() : [bx, G];
      if (t > 7.5) shown = false;                                                                // he's lost in it now
      const m = man({ x, ...o });
      if (shown) L.push({ d: m.d });
      L.push({ d: `M${P(box[0] - 7, box[1])}h14v-9h-14zM${P(box[0] + 7, box[1] - 6)}h3`, w: 1.3 });
      // the smoke: grows, hangs about, then clears
      const clear = seg(t, 9.6, 11.6);
      let sd = '';
      for (const p of s.puffs) { if (t < p.t0) continue; const g = min(1, (t - p.t0) / 1.4), r = p.r * g * (1 - clear * 0.95); if (r < 0.5) continue; sd += circ(bx + 10 + p.dx * g, G - 4 - p.dy * g - (t - p.t0) * 1.5, r); }
      if (sd) { L.push({ d: sd, s: 'rgba(255,255,255,.35)', w: 3, o: 1 - clear * 0.9 }); L.push({ d: sd, s: 'none', f: 'rgb(214,218,228)', o: 1 - clear * 0.9 }); }
      if (t > 3.6 && t < 5.2) T.push({ t: 'PSSSHHHH', x: bx + 30, y: G - 30 - (t - 3.6) * 20, s: 9 });
      // his trainers, tapping on the beat, then walking off on their own
      if (t > 9.6) {
        let sx = x0; const ph = (t / b) % 1, tap = ph < 0.25 ? -2.5 : 0;
        if (t > 12.8) sx = x0 + (t - 12.8) * 70;
        const walking = t > 12.8, w = walking ? walk((t - 12.8) * 9) : null;
        const shoe = (fx, fy) => `M${P(fx - 3, fy)}H${n1(fx + 4)}Q${P(fx + 5.5, fy)} ${P(fx + 3, fy - 3)}H${n1(fx - 3)}Z`;
        const lfy = walking ? G + w.fl[1] : G, rfy = walking ? G + w.fr[1] : G + tap;
        L.push({ d: shoe(sx - 4 + (walking ? w.fl[0] : 0), lfy) + shoe(sx + 5 + (walking ? w.fr[0] : 0), rfy), f: '#fff', w: 1 });
        if (t > 10.6 && t < 12.8) say = [k.line('say'), sx, G - 16];
      }
      return { L, T, names: t < 7.5 || t > 9.6 ? [['LLOYD', t > 12.8 ? x0 + (t - 12.8) * 70 : x]] : [], say: say, done: t > 12.8 && x0 + (t - 12.8) * 70 > k.W + 30 };
    } };

  // OLD SCHOOL: blows the dust off a record, spins it on one finger, throws it. It comes back and takes his cap off.
  ACTS.frisbee = { agent: 'OLD SCHOOL', init: k => ({ x0: spot(k.W, 0.3, 60, 160), dust: Array.from({ length: 18 }, () => [(Math.random() - 0.2) * 40, -Math.random() * 30, Math.random()]) }),
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0, cx = x0 + 18; let x = x0, f = 1, o = {}, say = null, rec = null, capOn = true;
      if (t < 2.2) { x = lerp(-50, x0, t / 2.2); Object.assign(o, walk(t * 9)); }
      else if (t < 3) { o.lean = 0.6 * S(seg(t, 2.2, 3) * PI); o.HR = [cx, G - 12]; }
      else if (t < 3.6) { o.hr = [8, -2]; }
      else if (t < 5) { o.hr = [8, -2]; o.lean = -0.1; }
      else if (t < 7.6) { o.hr = [3, -15]; o.hl = [-6, 3]; o.hop = abs(S(t / k.beat * PI)) * 1.5; }
      else if (t < 8.1) { o.hr = [lerp(-6, 13, seg(t, 7.6, 8.1)), lerp(-10, 2, seg(t, 7.6, 8.1))]; o.lean = 0.2; }
      else if (t < 10.4) { o.hl = [-5, 7]; o.hr = [5, 7]; o.edl = -1; o.edr = 1; }                 // hands on hips, very pleased with himself
      else if (t < 12.6) { o.hl = [-3, 12]; o.hr = [3, 12]; }
      else { f = -1; x = x0 - (t - 12.6) * 55; Object.assign(o, walk((t - 12.6) * 9)); }
      const m = man({ x, f, ...o });
      const hand = m.hR;
      if (t >= 3 && t < 7.6) rec = { x: hand[0] + (t >= 5 ? 0 : 3), y: hand[1] - (t >= 5 ? 3 : 1), flat: t >= 5 };
      if (t >= 8.1 && t < 9.6) { const u = (t - 8.1) / 1.5; rec = { x: lerp(hand[0], k.W + 40, u), y: hand[1] - S(u * PI) * 60, flat: true }; }
      if (t >= 10.4 && t < 11.6) { const u = (t - 10.4) / 1.2; rec = { x: lerp(k.W + 40, -40, u), y: m.head[1] - 3, flat: true }; }
      const hitT = 10.4 + 1.2 * (k.W + 40 - m.head[0]) / (k.W + 80);
      if (t > hitT) capOn = false;
      if (rec) L.push({ d: rec.flat ? `M${P(rec.x - 8, rec.y)}a8 2.6 0 1 0 16 0a8 2.6 0 1 0 -16 0M${P(rec.x - 2, rec.y)}a2 .8 0 1 0 4 0a2 .8 0 1 0 -4 0` + `M${P(rec.x + 5 * C(t * 20), rec.y + 1.6 * S(t * 20))}l.1 0` : circ(rec.x, rec.y - 7, 7) + circ(rec.x, rec.y - 7, 2), w: 1.3 });
      L.push({ d: m.d + (capOn ? cap(m, f) : '') + `M${P(cx - 9, G)}V${n1(G - 12)}H${n1(cx + 9)}V${n1(G)}ZM${P(cx - 6, G - 12)}v-3M${P(cx - 2, G - 12)}v-4M${P(cx + 2, G - 12)}v-3.5M${P(cx + 6, G - 12)}v-3` });
      if (!capOn) {                                                                               // the cap flies off and lands behind him
        const u = t - hitT, cxp = m.head[0] - u * 45, cy = min(G - 2, m.head[1] - 4 - 70 * u + 160 * u * u);
        L.push({ d: `M${P(cxp - 5, cy)}a5 5 0 0 1 10 0zM${P(cxp + 5, cy)}h4`, tf: `rotate(${n1(u < 0.9 ? u * 500 : 0)} ${n1(cxp)} ${n1(cy)})` });
        if (u < 0.6) T.push({ t: 'BONK', x: m.head[0], y: m.top - 12, s: 10 });
      }
      if (t >= 3.6 && t < 5) { const u = seg(t, 3.6, 5); let dd = ''; for (const p of s.dust) dd += `M${P(hand[0] + 4 + p[0] * u, hand[1] - 4 + p[1] * u)}h.1`; L.push({ d: dd, s: '#bfa98a', w: 2.2, o: 1 - u }); T.push({ t: 'FFFFT', x: hand[0] + 16, y: hand[1] - 16, s: 8 }); }
      if (t > 11.2 && t < 13.6) say = sayAt(m, k.line('say'));
      return { L, T, names: [['OLD SCHOOL', x]], say, done: t > 12.6 && x < -40 };
    } };

  // GCHQ: taps a message out in Morse on the beat; the subtitles spell it out underneath.
  const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.' };
  ACTS.morse = { agent: 'GCHQ', init: k => { const msg = (k.line('msg') || 'NICE TUNE').toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 14) || 'NICE TUNE'; return { x0: spot(k.W, 0.35, 60, 170), msg }; },
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0, b = k.beat, per = b, t0 = 3, n = s.msg.length, tEnd = t0 + n * per; let x = x0, o = {}, say = null;
      const kx = x0 + 20, ky = G - 15;
      let press = false, code = '', letter = -1;
      if (t >= t0 && t < tEnd) {                                                                 // which letter, and is the key down?
        letter = Math.floor((t - t0) / per); const ch = s.msg[letter], cd = MORSE[ch] || '', u = ((t - t0) % per) / per; code = cd;
        if (cd) { const tot = cd.split('').reduce((a, c) => a + (c === '-' ? 3 : 1) + 1, 0); let acc = 0; for (const c of cd) { const len = c === '-' ? 3 : 1, a0 = acc / tot * 0.9, a1 = (acc + len) / tot * 0.9; if (u >= a0 && u < a1) press = true; acc += len + 1; } }
      }
      const sitK = t < 2.2 ? 0 : t < 2.8 ? ease((t - 2.2) / 0.6) : t < tEnd + 1.6 ? 1 : 1 - ease((t - tEnd - 1.6) / 0.5);
      if (t < 2.2) { x = lerp(-50, x0, t / 2.2); Object.assign(o, walk(t * 9)); }
      else if (t > tEnd + 2.1) { x = x0 + (t - tEnd - 2.1) * 60; Object.assign(o, walk((t - tEnd - 2.1) * 9)); }
      if (sitK > 0 && t <= tEnd + 2.1) { o.hip = [x - 2 * sitK, G - 19 + 7 * sitK]; o.FL = [x + 6 * sitK - 4 * (1 - sitK), G]; o.FR = [x + 8 * sitK + 4 * (1 - sitK), G]; if (sitK > 0.5) { o.kl = [x + 6, G - 12]; o.kr = [x + 8, G - 11]; } }
      if (t >= 2.8 && t < tEnd + 1.6) { o.HR = [kx + 3, ky - 3 + (press ? 2.5 : 0)]; o.hl = [3, 10]; }
      const m = man({ x, ...o });
      L.push({ d: m.d + `M${P(x0 - 8, G - 12)}h10M${P(x0 - 6, G - 12)}V${G}M${P(x0, G - 12)}V${G}` + `M${P(kx - 6, G)}V${n1(ky)}h16V${G}M${P(kx - 4, ky)}h12` +
        `M${P(kx - 2, ky)}l1 -2M${P(kx - 1, ky - 2)}L${P(kx + 4, ky - 3 + (press ? 2 : 0))}` + circ(kx + 4.5, ky - 3.6 + (press ? 2 : 0), 1.3) });
      if (letter >= 0) {
        T.push({ t: code.replace(/\./g, '·').replace(/-/g, '–').split('').join(' '), x: kx + 2, y: ky - 18, s: 12, c: '#7dd3fc' });
        T.push({ t: s.msg.slice(0, letter + 1).split('').join(' '), x: min(max(x0 + 40, 120), k.W - 120), y: G - 70, s: 11, w: 600 });
        if (press) T.push({ t: code[0] === '-' ? 'dah' : 'dit', x: kx + 14, y: ky - 6, s: 7, o: 0.6 });
      }
      if (t >= tEnd && t < tEnd + 1.6) { T.push({ t: s.msg.split('').join(' '), x: min(max(x0 + 40, 120), k.W - 120), y: G - 70, s: 11, w: 600 }); say = sayAt(m, k.line('over')); }
      return { L, T, names: [['GCHQ', x]], say, done: t > tEnd + 2.1 && x > k.W + 40 };
    } };

  // ENGINEER: builds a wobbly scaffold on the beat, tightens one bolt at the top, jumps off, thumbs up. It folds flat behind him.
  ACTS.scaffold = { agent: 'ENGINEER', init: k => ({ x0: spot(k.W, 0.3, 50, 190) }),
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0, sx = x0 + 18, SW = 34, LV = 5, LH = 22, b = k.beat; let x = x0, f = 1, o = {}, say = null;
      const tB = 2.4, tC = tB + LV * b, tT = tC + 1.6, tJ = tT + 1.4, tL = tJ + 0.8, tF = tL + 0.7, tO = tL + 3.4;
      const lv = t < tB ? 0 : min(LV, Math.floor((t - tB) / b) + 1);
      const top = G - LV * LH;
      if (t < 2.2) { x = lerp(-50, x0, t / 2.2); Object.assign(o, walk(t * 9)); o.hr = [6, -6]; }
      else if (t < tC) { const ph = ((t - tB) / b) % 1; o.hr = ph < 0.3 ? [8, -10] : [10, 2]; o.hl = [-4, 10]; if (t > tB && ph < 0.12) T.push({ t: 'CLANK', x: sx + SW / 2, y: G - lv * LH - 6, s: 8 }); }
      else if (t < tT) { const u = ease((t - tC) / (tT - tC)), hipY = lerp(G - 19, top - 19, u), ph = (t - tC) * 9; x = sx - 3; o.hip = [x, hipY]; o.FL = [sx - 1, hipY + 19 + S(ph) * 3]; o.FR = [sx - 1, hipY + 19 - S(ph) * 3]; o.HL = [sx, hipY - 10 + S(ph) * 4]; o.HR = [sx, hipY - 10 - S(ph) * 4]; }
      else if (t < tJ) { x = sx + SW - 6; o.g = top; const sp = (t - tT) * 10; o.HR = [sx + SW + 1 + C(sp) * 3, top - 9 + S(sp) * 3]; if (Math.floor(t * 3) % 2) T.push({ t: 'squeak', x: sx + SW + 10, y: top - 22, s: 8 }); }
      else if (t < tL) { const u = (t - tJ) / 0.8; x = lerp(sx + SW - 6, sx + SW + 34, u); o.g = lerp(top, G, u * u) - S(u * PI) * 18; o.hl = [-8, -9]; o.hr = [8, -9]; }
      else if (t < tO) { x = sx + SW + 34; o.hr = [6, -11]; o.edr = -1; if (t < tL + 2.6) say = 1; }
      else { x = sx + SW + 34 + (t - tO) * 60; Object.assign(o, walk((t - tO) * 9)); }
      if (t > tF + 1.2 && t < tO) { f = -1; o.hr = [3, 12]; }                                     // turns round. Ah.
      const m = man({ x, f, ...o });
      // the scaffold: standards, ledgers and a brace in each lift, folding over flat when the time comes
      const fold = ease(seg(t, tF, tF + 0.7)) * PI / 2 * 0.97, wob = t < tF ? S(t * 7) * 0.012 * lv : 0;
      const pt = (px, py) => { const h = G - py, a = fold + wob; return [px - h * S(a), G - h * C(a)]; };
      let sd = '';
      if (lv) {
        const hTop = G - lv * LH;
        sd += `M${P(...pt(sx, G))}L${P(...pt(sx, hTop))}M${P(...pt(sx + SW, G))}L${P(...pt(sx + SW, hTop))}`;
        for (let i = 1; i <= lv; i++) { const y = G - i * LH; sd += `M${P(...pt(sx - 3, y))}L${P(...pt(sx + SW + 3, y))}` + (i % 2 ? `M${P(...pt(sx, y + LH))}L${P(...pt(sx + SW, y))}` : `M${P(...pt(sx + SW, y + LH))}L${P(...pt(sx, y))}`); }
        if (lv === LV) sd += circ(...pt(sx + SW, top), 1.6);
      }
      L.push({ d: sd, w: 1.3, o: 0.85 });
      L.push({ d: m.d }); L.push({ d: hardHat(m), s: '#facc15', w: 1.8 });
      if (t > tF && t < tF + 0.9) T.push({ t: 'CRASH', x: sx - 30, y: G - 20, s: 11, w: 600 });
      return { L, T, names: [['ENGINEER', x]], say: say ? sayAt(m, k.line('say')) : null, done: t > tO && x > k.W + 40 };
    } };

  // BORING: asleep on his feet. The drop wakes him up, he falls over, and was definitely reading the guidance.
  ACTS.snooze = { agent: 'BORING', init: k => ({ x0: spot(k.W, 0.45, 60, 140), wake: 0 }),
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0; let x = x0, f = 1, o = {}, say = null, tf = '';
      if (!s.wake && t > 4) { const m = music(); if ((m && m.dropAgo < 0.3) || t > 7) s.wake = t; }
      const w = s.wake || 1e9;
      if (t < 2.2) { x = lerp(-50, x0, t / 2.2); Object.assign(o, walk(t * 9)); }
      else if (t < w) { o.nod = 0.25 + S(t * 1.3) * 0.12; o.hl = [-2, 12.5]; o.hr = [2, 12.5]; }
      else if (t < w + 0.5) { const u = (t - w) / 0.5; o.hop = S(u * PI) * 16; o.hl = [-8, -9]; o.hr = [8, -9]; }
      else if (t < w + 2.2) { const u = ease((t - w - 0.5) / 0.35), back = t < w + 1.6 ? u : 1 - ease((t - w - 1.6) / 0.6); tf = `rotate(${n1(-88 * back)} ${n1(x0)} ${G})`; o.hl = [-7, -6]; o.hr = [7, -6]; }
      else if (t < w + 4.6) { say = 1; o.hl = [-2, 12]; o.HR = [x0 + 3, G - 21 + S(t * 12) * 2]; }
      else { f = -1; x = x0 - (t - w - 4.6) * 55; Object.assign(o, walk((t - w - 4.6) * 9)); }
      const m = man({ x, f, ...o });
      L.push({ d: m.d + tie(m), tf });
      if (t > 2.4 && t < w) for (let i = 0; i < 3; i++) { const ph = ((t - 2.4) / 2.4 + i / 3) % 1; T.push({ t: 'Z', x: m.head[0] + 6 + ph * 16, y: m.top - 4 - ph * 34, s: 7 + ph * 8, o: 1 - ph }); }
      if (t > w && t < w + 0.7) T.push({ t: '!', x: m.head[0], y: m.top - 10, s: 16, w: 700 });
      if (t > w + 0.85 && t < w + 1.4) T.push({ t: 'THUD', x: x0 - 30, y: G - 12, s: 10, w: 600 });
      return { L, T, names: [['BORING', x]], say: say ? sayAt(m, k.line('say')) : null, done: t > w + 4.6 && x < -40 };
    } };

  // HARRY: uses the top of the waveform as a bar counter and slides a cocktail along it. It catches on a peak.
  ACTS.bar = { agent: 'HARRY', init: k => {
      const pts = wavePts(k.W, G - 2, 46, 0), x0 = max(70, k.W * 0.12);
      let i0 = Math.ceil(x0 / k.W * 55) + 3, ci = -1;
      for (let i = i0 + 4; i < 54; i++) if (pts[i][1] < pts[i - 1][1] - 8) { ci = i - 1; break; }
      if (ci < 0) { let best = i0 + 4; for (let i = i0 + 4; i < 55; i++) if (pts[i][1] < pts[best][1]) best = i; ci = best - 1; }
      return { pts, x0, gx0: pts[i0][0], cx: pts[clamp(ci, i0 + 1, 54)][0], drops: [] };
    },
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0 - 26, pts = s.pts; let x = x0, f = 1, o = {}, say = null;
      const fade = min(1, t / 0.6) * (1 - seg(t, 12, 12.8));
      L.push({ d: smooth(pts), s: 'rgba(255,255,255,.55)', w: 1.2, o: fade });
      const tS = 3, dur = clamp((s.cx - s.gx0) / 260, 0.8, 2.4), tC = tS + dur;
      if (t < 2.2) { x = lerp(-50, x0, t / 2.2); Object.assign(o, walk(t * 9)); }
      else if (t < tS) { const q = S(t * 30) * 2; o.hr = [5 + q, -12]; o.hl = [-1 + q, -11]; if (t > 2.3) T.push({ t: 'shake shake', x: x0, y: G - 62, s: 7, o: 0.7 }); }
      else if (t < tC + 0.4) { o.hr = [12, 4]; o.lean = 0.15; }
      else if (t < tC + 3.2) { o.hl = [-2, -14]; o.hr = [3, -14]; o.edl = -1; if (t > tC + 0.6) say = 1; }
      else { f = -1; x = x0 - (t - tC - 3.2) * 55; Object.assign(o, walk((t - tC - 3.2) * 9)); }
      const m = man({ x, f, ...o });
      L.push({ d: m.d });
      // the glass
      let gx, gy, ang = 0;
      if (t < tS) { gx = m.hR[0] + 1; gy = m.hR[1] + 3; }
      else { const u = min(1, (t - tS) / dur); gx = lerp(s.gx0, s.cx, u); gy = yAt(pts, gx); if (t > tC) ang = 75 * ease((t - tC) / 0.25); }
      if (t > tC && !s.drops.length) for (let i = 0; i < 16; i++) s.drops.push({ x: gx + 6, y: gy - 12, vx: 30 + Math.random() * 90, vy: -60 - Math.random() * 90, t0: t });
      L.push({ d: `M${P(gx - 3, gy)}H${n1(gx + 3)}M${P(gx, gy)}V${n1(gy - 6)}L${P(gx - 6, gy - 13)}H${n1(gx + 6)}Z`, tf: ang ? `rotate(${n1(ang)} ${n1(gx + 3)} ${n1(gy)})` : '', w: 1.2 });
      if (!ang) L.push({ d: `M${P(gx - 4.4, gy - 11.5)}H${n1(gx + 4.4)}L${P(gx, gy - 7)}Z` + circ(gx + 2, gy - 11, 1.2), s: 'none', f: '#ff6fa8' });
      if (s.drops.length) { let dd = ''; for (const p of s.drops) { const u = t - p.t0; dd += `M${P(p.x + p.vx * u, min(G + 4, p.y + p.vy * u + 200 * u * u))}h.1`; } L.push({ d: dd, s: '#ff6fa8', w: 2.4, o: 1 - seg(t, tC + 1.5, tC + 2.5) }); }
      if (t > tC && t < tC + 0.8) T.push({ t: 'SPLOSH', x: s.cx + 10, y: yAt(pts, s.cx) - 28, s: 10, w: 600 });
      return { L, T, names: [['HARRY', x]], say: say ? sayAt(m, k.line('say')) : null, done: t > tC + 3.2 && x < -40 };
    } };

  // MR. PARTICULAR: a full inspection of a little stick man, with clipboard and tape measure. Shoelaces: non-compliant.
  ACTS.tape = { agent: 'MR. PARTICULAR', init: k => ({ lx: spot(k.W, 0.5, 120, 120) }),
    frame(t, k, s) {
      const L = [], T = [], lx = s.lx, x0 = lx - 30, b = k.beat; let x = x0, f = 1, o = {}, say = null, lo = { x: lx, sc: 0.72, f: -1 }, lsay = null;
      // the little man: fidgeting, then looks down at his shoes, then off he goes
      if (t < 12.5) { const q = S(t * 5); lo.fl = [-4 + q, 0]; lo.fr = [4 + q, 0]; lo.nod = t > 10.5 ? 0.5 : 0; }
      else { lo.x = lx + (t - 12.5) * 50; lo.f = 1; Object.assign(lo, walk((t - 12.5) * 10)); }
      if (t < 2.4) { x = lerp(-50, x0, t / 2.4); Object.assign(o, walk(t * 9)); o.hl = [7, 7]; }
      else if (t < 5) { o.hl = [7, 7]; const u = ease(seg(t, 2.6, 4.4)); o.HR = [lx - 10, lerp(G - 2, G - 34, u)]; }
      else if (t < 7) { o.lean = 0.85; o.hl = [7, 7]; o.hr = [7, 9]; if (t > 5.4) T.push({ t: 'hmm', x: x0 + 18, y: G - 34, s: 8, o: 0.7 }); }
      else if (t < 10.5) { o.hl = [7, 7]; o.HR = [x0 + 9 + S(t * 25) * 2, G - 26 + C(t * 19)]; }
      else if (t < 12.5) { o.hl = [7, 7]; say = 1; }
      else { x = x0 + (t - 12.5) * 70; Object.assign(o, walk((t - 12.5) * 9)); o.hl = [7, 7]; }
      if (t > 5.6 && t < 7) lsay = '…';
      const m = man({ x, f, ...o }), lm = man(lo);
      const cb = [m.hl[0] + 1, m.hl[1] - 4];
      L.push({ d: m.d + `M${P(cb[0] - 3, cb[1] - 5)}h7v10h-7zM${P(cb[0] - 1, cb[1] - 5)}h3` });
      L.push({ d: lm.d + (t < 12.5 ? `M${P(lm.fl[0] - 1, G)}q-3 -2 -5 1M${P(lm.fr[0] + 1, G)}q3 -2 5 1` : '') });
      if (t > 2.6 && t < 5) { const u = ease(seg(t, 2.6, 4.4)), ty = lerp(G - 2, G - 34, u); let td = `M${P(lx - 10, G)}V${n1(ty)}`; for (let y = G - 4; y > ty; y -= 4) td += `M${P(lx - 10, y)}h2`; L.push({ d: td, s: '#facc15', w: 1.2 }); }
      const notes = [k.line('n1'), k.line('n2'), k.line('say')];
      if (t > 7.2 && t < 12.5) notes.forEach((nt, i) => { if (t > 7.2 + i * 1.1) T.push({ t: '✓ ' + nt, x: x0 - 14, y: G - 92 + i * 11, s: 7, a: 'start', o: 0.85 }); });
      return { L, T, names: [['MR. PARTICULAR', x]], say: say ? sayAt(m, k.line('say')) : lsay ? sayAt(lm, lsay) : null, done: t > 12.5 && x > k.W + 40 && lo.x > k.W + 40 };
    } };

  // MR. PARTICULAR and CODPIECE: two bouncers, arms folded, nodding. The nodding turns into a full routine. They stop dead.
  const folded = { hl: [5, 5], hr: [-5, 4], el: null, edl: -1, edr: 1 };
  ACTS.bouncers = { agent: 'MR. PARTICULAR', init: k => ({ x0: spot(k.W, 0.4, 70, 180) }),
    frame(t, k, s) {
      const L = [], T = [], b = k.beat, x1 = s.x0, x2 = s.x0 + 64; let say = null;
      const pose = (x, who) => {
        const o = { x, sc: 1.12 }, ph = t / b;
        if (t < 2.6) { o.x = lerp(-50 - (who ? 64 : 0), x, t / 2.6); Object.assign(o, walk(t * 8.5)); }
        else if (t < 4.2) { Object.assign(o, folded); o.nod = (ph % 1) < 0.3 ? 0.25 : 0; }
        else if (t < 5.6) { Object.assign(o, folded); o.nod = (ph % 1) < 0.3 ? 0.25 : 0; o.hop = abs(S(ph * PI)) * 2.5; }
        else if (t < 9.6) {                                                                       // the routine, perfectly together
          const mv = Math.floor((t - 5.6) / (2 * b)) % 4, q = (ph % 1) < 0.5 ? 1 : -1; o.hop = abs(S(ph * PI)) * 3;
          if (mv === 0) { o.hl = q > 0 ? [-3, 12] : [-9, -10]; o.hr = q > 0 ? [9, -10] : [3, 12]; }
          else if (mv === 1) { o.hl = [-8, q > 0 ? -2 : 6]; o.hr = [8, q > 0 ? 6 : -2]; o.edl = -1; o.edr = 1; o.x += q * 2; }
          else if (mv === 2) { o.hl = [-6 + q, -13]; o.hr = [6 + q, -13]; o.fl = [-4 - q * 2, 0]; o.fr = [4 - q * 2, -(q > 0 ? 3 : 0)]; }
          else { o.x += S(ph * PI / 2) * 6; o.hl = [-9, 2]; o.hr = [9, 2]; o.fr = [6, -abs(S(ph * PI)) * 7]; }
        }
        else if (t < 12) { Object.assign(o, folded); }
        else { const u = t - 12; o.x = x + u * 65; Object.assign(o, walk(u * 8.5)); }
        return man(o);
      };
      const a = pose(x1, 0), c = pose(x2, 1);
      L.push({ d: a.d + c.d }); L.push({ d: shades(a) + shades(c), w: 2.2 });
      if (t > 9.6 && t < 10.1) { T.push({ t: '!', x: a.head[0], y: a.top - 6, s: 13, w: 700 }); T.push({ t: '!', x: c.head[0], y: c.top - 6, s: 13, w: 700 }); }
      if (t > 10.1 && t < 12) say = sayAt(a, k.line('say'));
      return { L, T, names: [['MR. PARTICULAR', a.hip[0]], ['CODPIECE', c.hip[0]]], say, done: t > 12 && a.hip[0] > k.W + 40 };
    } };

  // SNOOPY: counts every peak with a hand clicker. The music gets faster than he can count and the clicker smokes.
  ACTS.clicker = { agent: 'SNOOPY', init: k => ({ x0: spot(k.W, 0.45, 60, 140), n: 0, last: -1 }),
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0, b = k.beat, t0 = 2.6, tE = t0 + 8 * b; let x = x0, f = 1, o = {}, say = null;
      if (t < 2.2) { x = lerp(-50, x0, t / 2.2); Object.assign(o, walk(t * 9)); o.hr = [7, 6]; }
      else if (t < tE + 3.4) { o.hr = [7, 6]; o.hl = [-3, 12]; }
      else { f = -1; x = x0 - (t - tE - 3.4) * 55; Object.assign(o, walk((t - tE - 3.4) * 9)); o.hl = [-6, 6]; o.hr = [6, 6]; }
      let clickNow = false;
      if (t >= t0 && t < tE) { const bi = (t - t0) / b, rate = [1, 2, 4, 8][min(3, Math.floor(bi / 2))], idx = Math.floor(bi * rate) * 1 + min(3, Math.floor(bi / 2)) * 1000; if (idx !== s.last) { s.last = idx; s.n++; clickNow = true; } o.hr = [7, clickNow ? 7.5 : 6]; o.nod = S(t * rate * 3) * 0.12; }
      const m = man({ x, f, ...o }), cl = [m.hR[0] + 1, m.hR[1] - 2], smoking = t >= tE;
      if (t < tE + 3.4) L.push({ d: `M${P(cl[0] - 3, cl[1] - 3)}h6v6h-6zM${P(cl[0], cl[1] - 3)}v-2`, w: 1.2 });
      else if (t < tE + 4.4) { const u = t - tE - 3.4; L.push({ d: `M${P(x0 + 9, min(G - 3, G - 22 + 200 * u * u))}h6v4h-6z` }); }
      else L.push({ d: `M${P(x0 + 9, G - 3)}h6v3h-6z` });
      L.push({ d: m.d });
      if (t >= t0 && t < tE + 3.4) T.push({ t: smoking ? (Math.floor(t * 6) % 2 ? '8888' : 'ERR') : String(s.n).padStart(4, '0'), x: cl[0], y: cl[1] - 12, s: 10, c: '#7dd3fc', w: 600 });
      if (clickNow && t - t0 < 4 * b) T.push({ t: 'click', x: cl[0] + 14, y: cl[1] + 2, s: 7, o: 0.6 });
      if (smoking && t < tE + 4.4) { let sd = ''; for (let i = 0; i < 3; i++) { const ph = ((t - tE) * 0.8 + i / 3) % 1, sx = cl[0] + S(ph * 9 + i) * 4, sy = cl[1] - 6 - ph * 34; sd += `M${P(sx, sy)}q3 -3 0 -6q-3 -3 0 -6`; } L.push({ d: sd, s: '#9aa3ad', w: 1.4 }); }
      if (t > tE + 0.3 && t < tE + 3.4) say = 1;
      return { L, T, names: [['SNOOPY', x]], say: say ? sayAt(m, k.line('say')) : null, done: t > tE + 3.4 && x < -40 };
    } };

  // MONKEY MONKEY: surfs the waveform of the track that's playing, along the crest, and wipes out on a big one.
  ACTS.surf = { agent: 'MONKEY MONKEY', init: k => ({ wipe: 0, crossT: clamp(k.W / 130, 5.5, 10) }),
    frame(t, k, s) {
      const L = [], T = [], W = k.W, pts = wavePts(W, G + 6, 78, t), fadeIn = min(1, t / 0.8);
      let say = null, x, y, ang = 0, m, tumble = 0;
      const ride = t - 0.6;
      if (!s.wipe) {
        x = -30 + (W + 60) * ride / s.crossT; y = yAt(pts, x);
        const lo = pts.reduce((a, p) => min(a, p[1]), 1e9);
        if ((x > W * 0.42 && y <= lo + 5) || x > W * 0.82) { s.wipe = t; s.wx = x; s.wy = y; }
      }
      const fadeOut = s.wipe ? 1 - seg(t, s.wipe + 3.2, s.wipe + 4) : 1;
      L.push({ d: smooth(pts) + `L${P(W, H)}L${P(0, H)}Z`, s: 'none', f: 'rgba(125,211,252,.10)', o: fadeIn * fadeOut });
      L.push({ d: smooth(pts), s: 'rgba(125,211,252,.8)', w: 1.4, o: fadeIn * fadeOut });
      if (!s.wipe) {
        const dy = yAt(pts, x + 6) - yAt(pts, x - 6); ang = Math.atan2(dy, 12);
        const bL = rot(x, y - 2, ang, -13, 0), bR = rot(x, y - 2, ang, 13, 0);
        L.push({ d: `M${P(...bL)}L${P(...bR)}`, s: '#facc15', w: 2.4 });
        const q = S(t * 4);
        m = man({ x, g: y - 3, hip: [x - 1, y - 16], FL: rot(x, y - 3, ang, -6, 0), FR: rot(x, y - 3, ang, 6, 0), hl: [-11, 1 + q * 3], hr: [11, -2 - q * 3], edl: -1, edr: 1, lean: 0.25 });
        if (ride > 0.8 && ride < 2.8) say = sayAt(m, k.line('ride'));
      } else {
        const u = t - s.wipe; tumble = u * 9;
        x = s.wx + u * 120; y = min(yAt(pts, x) - 6, s.wy - 30 * u * 2 + 160 * u * u);
        const tf = `rotate(${n1(tumble * 57)} ${n1(x)} ${n1(y - 12)})`;
        m = man({ x, g: y, hl: [-10, -6], hr: [10, -8], fl: [-6, -4], fr: [7, -2], edl: -1, edr: 1 });
        L.push({ d: m.d + `M${P(m.hip[0], m.hip[1])}q-8 2 -9 -5q0 -4 3 -3`, tf });
        const bx = s.wx + u * 60, by = s.wy - 60 * u + 120 * u * u;
        if (by < G + 40) L.push({ d: `M${P(bx - 13, by)}L${P(bx + 13, by)}`, s: '#facc15', w: 2.4, tf: `rotate(${n1(u * 500)} ${n1(bx)} ${n1(by)})` });
        if (u < 0.9) T.push({ t: 'WIPEOUT', x: s.wx, y: s.wy - 46, s: 12, w: 700, c: '#7dd3fc' });
        if (u > 0.9 && u < 3.2) say = [k.line('wipe'), clamp(s.wx + 40, 90, W - 90), s.wy - 40];
        return { L, T, names: [['MONKEY MONKEY', x]], say, done: u > 4 };
      }
      L.push({ d: m.d + `M${P(m.hip[0], m.hip[1])}q-8 2 -9 -5q0 -4 3 -3` });                 // and his tail
      return { L, T, names: [['MONKEY MONKEY', x]], say, done: x > W + 40 };
    } };

  // FISH FISH: a loading spinner that will not stop. Shakes it, taps it, blows on it, throws it away.
  ACTS.spinner = { agent: 'FISH FISH', init: k => ({ x0: spot(k.W, 0.45, 60, 150) }),
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0, b = k.beat; let x = x0, f = 1, o = {}, say = null, sp = null;
      if (t < 2.2) { x = lerp(-50, x0, t / 2.2); Object.assign(o, walk(t * 9)); o.hr = [9, 0]; }
      else if (t < 4.2) { const q = S(t * 40) * 4; o.hr = [9 + q, -1 + q * 0.5]; o.hl = [7 - q, 1]; T.push({ t: 'shake', x: x0 + 20, y: G - 60, s: 7, o: 0.7 }); }
      else if (t < 6) { o.hr = [9, 0]; const ph = (t / b) % 1; o.hl = ph < 0.3 ? [10, -3] : [6, 4]; if (ph < 0.3) T.push({ t: 'tap', x: x0 + 26, y: G - 52, s: 7, o: 0.7 }); }
      else if (t < 7.4) { o.hr = [8, 0]; o.lean = 0.3; T.push({ t: 'fff', x: x0 + 16, y: G - 40, s: 8, o: 0.6 }); }
      else if (t < 9.8) { o.hr = [9, 0]; if (t > 7.6) say = 1; }
      else if (t < 10.4) { const u = seg(t, 9.8, 10.4); o.hr = [lerp(-8, 10, u), lerp(-10, -6, u)]; o.lean = 0.15; }
      else { f = -1; x = x0 - (t - 10.4) * 55; Object.assign(o, walk((t - 10.4) * 9)); }
      const m = man({ x, f, ...o });
      if (t < 10.1) sp = [m.hR[0] + 7, m.hR[1] - 7];
      else { const u = t - 10.1; sp = [x0 + 18 + u * 220, G - 40 - u * 120 + 140 * u * u]; }
      L.push({ d: m.d });
      if (sp && sp[0] < k.W + 20 && sp[1] < H + 20) {                                             // the spinner: eight dots, three bright ones chasing round
        const r = 7, head = Math.floor(t * 12) % 8; let bright = '', dim = '';
        for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, p = `M${P(sp[0] + C(a) * r, sp[1] + S(a) * r)}h.1`; if ((head - i + 8) % 8 < 3) bright += p; else dim += p; }
        L.push({ d: dim, w: 2.6, o: 0.3 }); L.push({ d: bright, w: 2.6 });
      }
      return { L, T, names: [['FISH FISH', x]], say: say ? sayAt(m, k.line('say')) : null, done: t > 10.4 && x < -40 };
    } };

  // FISH: casts a line into the waveform and reels in an old boot with 404 painted on it.
  ACTS.fishing = { agent: 'FISH', init: k => ({ x0: spot(k.W, 0.25, 50, 220), fx: 0 }),
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0, b = k.beat, tx = min(k.W - 30, x0 + clamp(k.W * 0.35, 110, 300)); let x = x0, f = 1, o = {}, say = null, rodA = -1.1, bite = false;
      if (t < 2.2) { x = lerp(-50, x0, t / 2.2); Object.assign(o, walk(t * 9)); rodA = -2.2; o.hr = [4, 2]; }
      else if (t < 3.2) { const u = seg(t, 2.2, 3.2); rodA = u < 0.5 ? lerp(-1.1, -2.4, u * 2) : lerp(-2.4, -0.7, (u - 0.5) * 2); o.hr = [7, 4]; }
      else if (t < 7) { rodA = -0.7 + S(t / b * PI * 2) * 0.03; o.hr = [7, 4]; }
      else if (t < 9.6) { rodA = t < 7.4 ? -0.45 : -0.9; bite = t < 7.4; o.hr = [7, 4]; o.HL = null; o.hl = [6 + C(t * 14) * 3, 6 + S(t * 14) * 3]; o.lean = -0.15; }
      else if (t < 11.6) { rodA = -1.4; o.hr = [6, -2]; if (t > 9.8) say = 1; }
      else { f = -1; x = x0 - (t - 11.6) * 50; Object.assign(o, walk((t - 11.6) * 9)); rodA = -1.9; o.hr = [-4, 2]; }
      const m = man({ x, f, ...o }), hd = m.hR, tip = [hd[0] + C(rodA) * 44 * (f === -1 && t > 11.6 ? 1 : 1), hd[1] + S(rodA) * 44];
      L.push({ d: m.d + `M${P(...hd)}L${P(...tip)}`, w: 1.5 });
      let end = null;
      if (t >= 2.7 && t < 3.2) { const u = seg(t, 2.7, 3.2); end = [lerp(tip[0], tx, u), lerp(tip[1], H - 4, u) - S(u * PI) * 40]; }
      else if (t >= 3.2 && t < 7.4) end = [tx, H - 6 + (((t / b) % 1) < 0.2 ? 2 : 0) + (bite ? 6 : 0)];
      else if (t >= 7.4 && t < 9.6) { const u = ease(seg(t, 7.4, 9.4)); end = [lerp(tx, tip[0] + 2, u), lerp(H - 6, tip[1] + 22, u)]; }
      else if (t >= 9.6) end = [tip[0] + S(t * 3) * 2, tip[1] + 22];
      if (end) {
        L.push({ d: `M${P(...tip)}Q${P((tip[0] + end[0]) / 2, max(tip[1], end[1]) + 8)} ${P(...end)}`, w: 0.8, o: 0.8 });
        if (t < 7.4) L.push({ d: circ(end[0], end[1] - 2, 2.2), s: '#f87171', f: '#f87171', w: 1 });
        else { const bx = end[0], by = end[1] + 12; L.push({ d: `M${P(bx - 4, by - 12)}V${n1(by)}H${n1(bx + 8)}Q${P(bx + 10, by)} ${P(bx + 9, by - 3)}L${P(bx + 2, by - 5)}V${n1(by - 12)}Z`, w: 1.3 }); T.push({ t: '404', x: bx + 1, y: by - 6, s: 4.6 }); }
      }
      if (bite) T.push({ t: '!', x: m.head[0], y: m.top - 10, s: 15, w: 700 });
      if (t > 7.6 && t < 9.4 && Math.floor(t * 4) % 2) T.push({ t: 'reel reel', x: x0 - 6, y: G - 48, s: 7, o: 0.6 });
      return { L, T, names: [['FISH', x]], say: say ? sayAt(m, k.line('say')) : null, done: t > 11.6 && x < -60 };
    } };

  // ABNORMAL: proudly holds up a chart going straight up. It's upside down.
  ACTS.chart = { agent: 'ABNORMAL', init: k => ({ x0: spot(k.W, 0.45, 70, 160) }),
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0, b = k.beat; let x = x0, f = 1, o = {}, say = null, sy = -1, slump = 0;
      if (t < 2.2) { x = lerp(-50, x0, t / 2.2); Object.assign(o, walk(t * 9)); }
      else if (t < 5) { o.hop = abs(S(t / b * PI)) * 5; if (t > 2.5) say = 'cheer'; }
      else if (t < 6.4) { }
      else if (t < 7.4) { sy = -C(seg(t, 6.4, 7.4) * PI); }
      else { sy = 1; slump = ease(seg(t, 7.4, 8.4)); if (t > 8.6 && t < 11) say = 'say'; }
      if (t > 11) { f = -1; x = x0 - (t - 11) * 45; Object.assign(o, walk((t - 11) * 7)); }
      const by = G - 66 + slump * 20, bx = x;
      o.HL = [bx - 16, by + 12]; o.HR = [bx + 16, by + 12]; o.nod = slump * 0.45;
      const m = man({ x, f, ...o });
      L.push({ d: m.d });
      const tf = `translate(${n1(bx)} ${n1(by)}) scale(1 ${n1(sy)})`;
      L.push({ d: 'M-24 -16h48v32h-48z', s: '#fff', f: '#0d1014', w: 1.4, tf });
      L.push({ d: 'M-18 -11V11H20', w: 1, tf, o: 0.6 });
      L.push({ d: 'M-16 -8L-8 -3L-1 -6L7 3L17 9M17 9l-4 -.5M17 9l-1 -4', s: '#f87171', w: 1.6, tf });
      T.push({ t: 'PLAYS', x: 0, y: 14.5, s: 4.5, tf, o: 0.8 });
      if (t > 5 && t < 7) { const u = ease(seg(t, 5, 5.5)) * (1 - ease(seg(t, 6.7, 7))); L.push({ d: `M${P(k.W + 4, G - 46)}L${P(k.W - 34 * u, G - 50)}l-6 -1`, w: 1.6 }); if (u > 0.9) T.push({ t: 'ahem', x: k.W - 40, y: G - 60, s: 8 }); }
      return { L, T, names: [['ABNORMAL', x]], say: say ? sayAt({ head: [x, by - 16], top: by - 22 }, k.line(say)) : null, done: t > 11 && x < -40 };
    } };

  // NORMAL: walks on with his decks (they never leave his hands), does a rewind and blasts an air horn three times.
  ACTS.airhorn = { agent: 'NORMAL', init: k => ({ x0: spot(k.W, 0.45, 60, 160) }),
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0, b = k.beat; let x = x0, f = 1, o = {}, say = null, horn = false, plat = t * 6;
      if (t < 2.2) { x = lerp(-60, x0, t / 2.2); Object.assign(o, walk(t * 9)); }
      else if (t > 9.8) { x = x0 + (t - 9.8) * 60; Object.assign(o, walk((t - 9.8) * 9)); }
      const dx = x + 13, dy = G - 23;
      o.HL = [dx - 12, dy + 2];
      if (t >= 2.6 && t < 4.6) { const a = S(t * 14) * 0.9; o.HR = [dx + 7 + C(a) * 3, dy - 3 + S(a) * 1]; plat = -t * 8 + S(t * 14) * 2; }
      else if (t >= 5.8 && t < 8.2) { horn = true; const ph = (t - 5.8) / b; o.HR = [x + 9, G - 54]; o.hop = ph < 3 && (ph % 1) < 0.3 ? 3 : 0; }
      else o.HR = [dx + 12, dy + 2];
      const m = man({ x, f, ...o });
      L.push({ d: m.d });
      const pl = (cx, a) => `M${P(cx - 5, dy - 3)}a5 1.7 0 1 0 10 0a5 1.7 0 1 0 -10 0M${P(cx, dy - 3)}L${P(cx + C(a) * 4, dy - 3 + S(a) * 1.4)}`;
      L.push({ d: `M${P(dx - 15, dy - 3)}h30v6h-30z` + pl(dx - 7, t * 6) + pl(dx + 7, plat), w: 1.3 });
      if (horn) {
        const hx = m.hR[0], hy = m.hR[1];
        L.push({ d: `M${P(hx - 2, hy + 4)}h4v-9h-4zM${P(hx, hy - 5)}l4 -6l3 1.5z`, s: '#f87171', w: 1.3 });
        const ph = (t - 5.8) / b;
        if (ph < 3 && (ph % 1) < 0.55) { T.push({ t: 'BWAAP', x: hx + 26, y: hy - 16, s: 11, w: 700, c: '#facc15' }); L.push({ d: `M${P(hx + 8, hy - 12)}l6 -4M${P(hx + 9, hy - 9)}l8 0M${P(hx + 8, hy - 6)}l6 3`, s: '#facc15', w: 1.4 }); }
      }
      if (t >= 2.6 && t < 4.6) T.push({ t: 'wikka wikka', x: dx + 10, y: dy - 14, s: 7, o: 0.7 });
      if (t >= 4.6 && t < 5.9) say = sayAt(m, k.line('shout'));
      if (t >= 8.2 && t < 9.8) say = sayAt(m, k.line('after'));
      return { L, T, names: [['NORMAL', x]], say, done: t > 9.8 && x > k.W + 40 };
    } };

  // WIFEO: hoovers the whole strip, dust from the records, the smoke, and anything Harry left behind. Still looking for James.
  ACTS.hoover = { agent: 'WIFEO', init: k => {
      const kinds = ['dust', 'dust', 'dust', 'brown', 'puff', 'shard'];
      return { cross: clamp(k.W / 95, 7, 14), bits: Array.from({ length: Math.round(clamp(k.W / 40, 12, 34)) }, () => ({ x: 30 + Math.random() * (k.W - 60), k: kinds[Math.floor(Math.random() * kinds.length)], gone: 0 })) };
    },
    frame(t, k, s) {
      const L = [], T = [], h = host(), W = k.W, fade = min(1, t / 0.5);
      const x = -40 + (W + 110) * t / s.cross, step = t * 9;
      const fig = h.famFig(x, G, 1, step, { walking: true, dress: 1, hair: 1 });
      const shY = G - abs(0) - 32, sw = S(step) * 6, hand = [x + sw * 0.9, shY + 12], hx = x + 24;
      L.push({ d: fig.d });
      L.push({ d: `M${P(hx - 7, G)}h17v-5h-17zM${P(hx, G - 5)}L${P(...hand)}M${P(hand[0] - 2, hand[1])}h4`, w: 1.4 });
      L.push({ d: `M${P(hx - 1, G - 7)}L${P(hand[0] + (hx - hand[0]) * 0.45, hand[1] + (G - hand[1]) * 0.45)}`, w: 4, s: '#c07bff' });
      let dd = '', bd = '', pd = '', sd = '';
      for (const b of s.bits) {
        if (!b.gone && b.x < hx + 8) b.gone = t;
        const u = b.gone ? (t - b.gone) / 0.18 : 0; if (u >= 1) continue;
        const bx = lerp(b.x, hx, u), by = lerp(G - 1, G - 3, u);
        if (b.k === 'dust') dd += `M${P(bx, by)}h.1M${P(bx + 3, by - 1)}h.1`;
        else if (b.k === 'brown') bd += `M${P(bx, by)}h.1M${P(bx + 2.5, by)}h.1`;
        else if (b.k === 'puff') pd += circ(bx, by - 4, 4 * (1 - u));
        else sd += `M${P(bx - 3, by)}l3 -4l3 4z`;
      }
      L.push({ d: dd, s: '#9aa3ad', w: 2, o: fade }); L.push({ d: bd, s: '#8b5a2b', w: 3, o: fade }); L.push({ d: pd, s: 'rgba(214,218,228,.6)', f: 'rgba(214,218,228,.35)', w: 1, o: fade }); L.push({ d: sd, s: '#fff', f: '#111', w: 1, o: fade });
      T.push({ t: 'VRRRMMM', x: hx + 6, y: G - 14, s: 7, o: 0.55 });
      let say = null; const top = fig.top;
      if (t > 1 && t < 3.4) say = [k.line('say'), clamp(x, 80, W - 80), top - 6];
      if (t > s.cross * 0.55 && t < s.cross * 0.55 + 2.2) say = [k.line('look'), clamp(x, 80, W - 80), top - 6];
      return { L, T, names: [['WIFEO', x]], say, done: x > W + 70 };
    } };

  // ══ Round 2 (voted December 2026): sillier, in keeping with the house ══════════════════
  // a cat, side on: body, head and ears, four trotting legs and a tail (tiger stripes for Tiger Baby)
  function catD(x, g, f, step, sc, o = {}) {
    const s = sc, q = S(step), q2 = S(step + PI), bx = x, by = g - 9 * s;
    let d = `M${P(bx - 9 * s * f, by)}Q${P(bx, by - 3 * s)} ${P(bx + 7 * s * f, by)}`;
    d += `M${P(bx - 8 * s * f, by + 1 * s)}Q${P(bx, by + 4 * s)} ${P(bx + 7 * s * f, by + 1.5 * s)}`;
    const hx = bx + 10 * s * f, hy = by - 3.5 * s;
    d += circ(hx, hy, 3.4 * s) + `M${P(hx - 2.6 * s, hy - 2 * s)}l${n1(0.6 * s)} ${n1(-3 * s)}l${n1(1.6 * s)} ${n1(2 * s)}M${P(hx + 2.6 * s, hy - 2 * s)}l${n1(-0.6 * s)} ${n1(-3 * s)}l${n1(-1.6 * s)} ${n1(2 * s)}`;
    for (const [lx, ph] of [[-7, q], [-4.5, q2], [3.5, q2], [6, q]]) d += `M${P(bx + lx * s * f, by + 2 * s)}L${P(bx + (lx + ph * 2.5) * s * f, g)}`;
    d += `M${P(bx - 9 * s * f, by)}q${n1(-6 * s * f)} ${n1(-2 * s)} ${n1(-7 * s * f)} ${n1(-9 * s + S(step * 0.5) * 2 * s)}`;
    if (o.tiger) for (let i = 0; i < 4; i++) d += `M${P(bx + (-5 + i * 3.2) * s * f, by - 1.2 * s)}l${n1(0.6 * s * f)} ${n1(3 * s)}`;
    return d;
  }
  const redShorts = (hx, hy) => `M${P(hx - 4.2, hy - 1)}L${P(hx + 4.2, hy - 1)}L${P(hx + 4.8, hy + 6)}L${P(hx + 0.6, hy + 6)}L${P(hx, hy + 3)}L${P(hx - 0.6, hy + 6)}L${P(hx - 4.8, hy + 6)}Z`;
  const tash = m => { const [x, y] = m.head; return `M${P(x - 3.4, y + 2)}q1.7 -1.6 3.4 0q1.7 -1.6 3.4 0`; };
  const flames = (x0, x1, y, k, t) => { let d = ''; const n = Math.max(3, Math.round((x1 - x0) / 5)); for (let i = 0; i < n; i++) { const fx = x0 + (i + 0.5) * (x1 - x0) / n, hgt = k * (9 + 7 * abs(S(t * 11 + i * 1.7))); d += `M${P(fx - 3, y)}Q${P(fx - 2, y - hgt * 0.6)} ${P(fx + S(t * 9 + i) * 1.5, y - hgt)}Q${P(fx + 2, y - hgt * 0.6)} ${P(fx + 3, y)}Z`; } return d; };
  let mouse = null;
  addEventListener('pointermove', e => { mouse = [e.clientX, e.clientY]; }, { passive: true });

  // NORMAL: his decks catch fire. He keeps mixing, calm as anything. Lloyd foams him.
  ACTS.fire = { agent: 'NORMAL', init: k => ({ x0: spot(k.W, 0.4, 60, 200), foam: Array.from({ length: 26 }, () => [(Math.random() - 0.5) * 30, -Math.random() * 44, 4 + Math.random() * 6]) }),
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0; let x = x0, o = {}, say = null;
      if (t < 2.2) { x = lerp(-60, x0, t / 2.2); Object.assign(o, walk(t * 9)); }
      else if (t > 11) { x = x0 + (t - 11) * 55; Object.assign(o, walk((t - 11) * 6)); }
      const dx = x + 13, dy = G - 23;
      o.HL = [dx - 12, dy + 2]; o.HR = t > 2.4 && t < 9 ? [dx + 7 + C(t * 6) * 2.5, dy - 3 + S(t * 6)] : [dx + 12, dy + 2];
      const m = man({ x, ...o });
      const fk = t < 3.4 ? 0 : t < 5 ? (t - 3.4) / 1.6 : t < 7.8 ? 1 : max(0, 1 - (t - 7.8) / 1.2);
      const foamK = clamp((t - 7.6) / 1.6, 0, 1);
      L.push({ d: m.d });
      L.push({ d: `M${P(dx - 15, dy - 3)}h30v6h-30z` + `M${P(dx - 12, dy - 3)}a5 1.7 0 1 0 10 0a5 1.7 0 1 0 -10 0M${P(dx + 2, dy - 3)}a5 1.7 0 1 0 10 0a5 1.7 0 1 0 -10 0`, w: 1.3 });
      if (fk > 0) L.push({ d: flames(dx - 14, dx + 14, dy - 3, fk, t), s: '#ffd23f', f: '#ff7a1a', w: 1 });
      if (fk > 0.3 && t < 7) T.push({ t: 'WHOOMPH', x: dx, y: dy - 30, s: 9, c: '#ffb347', o: t < 5 ? 1 : 0.5 });
      if (t > 5.2 && t < 7.2) say = sayAt(m, k.line('say'));
      // Lloyd and his extinguisher
      if (t > 6.2) {
        const lx = t < 7.4 ? lerp(k.W + 40, x0 + 64, (t - 6.2) / 1.2) : t < 11 ? x0 + 64 : x0 + 64 + (t - 11) * 70;
        const lo = t < 7.4 || t > 11 ? walk(t * 11) : {}; const lm = man({ x: lx, f: -1, ...lo, HL: [lx - 9, G - 24], HR: [lx - 6, G - 20] });
        L.push({ d: lm.d + `M${P(lx - 12, G - 17)}h6v-11h-6zM${P(lx - 9, G - 28)}v-2M${P(lx - 12, G - 26)}q-6 0 -8 4`, w: 1.3 });
        L.push({ d: `M${P(lx - 12, G - 17)}h6v-11h-6z`, s: 'none', f: '#e11d2e' });
        if (t > 7.4 && t < 9.4) { let sd = ''; for (let i = 0; i < 10; i++) { const u = ((t * 3 + i / 10) % 1); sd += circ(lerp(lx - 20, x + 4, u), lerp(G - 22, G - 22 - S(u * PI) * 10, u), 2 + u * 4); } L.push({ d: sd, s: '#cfd6df', f: '#f4f7fa', w: 0.8 }); T.push({ t: 'FWOOSH', x: (lx + x) / 2, y: G - 50, s: 10, w: 700 }); }
        if (t > 9.4 && t < 11) T.push({ t: k.line('lloyd'), x: lx, y: lm.top - 8, s: 8, o: 0.85 });
        T.push({ t: SM().shown('LLOYD'), x: lx, y: G + 14, s: 7, o: 0.55 });
      }
      if (foamK > 0) { let fd = ''; for (const p of s.foam) fd += circ(x + p[0] * 0.8, G - 4 + p[1] * foamK, p[2] * foamK); L.push({ d: fd, s: '#cfd6df', f: '#f4f7fa', w: 0.8 }); }
      return { L, T, names: [['NORMAL', x]], say, done: t > 11 && x > k.W + 60 };
    } };

  // HARRY: back in a fake moustache with a mop to clean up the evidence. Slips. Slides across the whole screen on his back.
  ACTS.return = { agent: 'HARRY', init: k => ({ x0: spot(k.W, 0.25, 70, 200) }),
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0, pud = x0 + 26; let x = x0, o = {}, say = null, tf = '', mop;
      if (t < 2.2) { x = lerp(-50, x0, t / 2.2); Object.assign(o, walk(t * 9)); }
      const sl = t - 5.4;                                                                          // slipping, then sliding off on his back
      if (t >= 2.2 && t < 5.4) { const q = S(t * 5); o.HR = [x0 + 10 + q * 5, G - 22]; o.HL = [x0 + 6 + q * 5, G - 15]; if (t > 2.6 && t < 5) say = 1; }
      let lie = 0;
      if (sl >= 0) { x = x0 + 22 + (sl > 0.4 ? (sl - 0.4) * 230 : sl * 30); lie = ease(sl / 0.4); o.hl = [-9, -6]; o.hr = [9, -6]; o.edl = -1; o.edr = 1; tf = `rotate(${n1(-90 * lie)} ${n1(x)} ${n1(G - 3)})`; }
      const m = man({ x, ...o });
      L.push({ d: `M${P(pud - 9, G)}a10 2 0 1 0 20 0a10 2 0 1 0 -20 0`, s: 'none', f: '#6b4422', o: sl > 0 ? 0.6 : max(0.25, 1 - (t - 2.2) / 6) });
      L.push({ d: m.d + tash(m), tf });
      if (t < 5.4) { const h = t < 2.2 ? [m.hR[0], m.hR[1]] : o.HR; mop = `M${P(h[0] - 3, h[1] - 8)}L${P(h[0] + 8, G - 2)}M${P(h[0] + 4, G)}l2 -3l2 3l2 -3l2 3`; }
      else { const u = sl; mop = `M${P(x0 + 14, G - 30 - 60 * u + 120 * u * u)}l14 6`; if (G - 30 - 60 * u + 120 * u * u > G) mop = `M${P(x0 + 10, G)}l18 0`; }
      L.push({ d: mop, w: 1.3 });
      if (sl > 0.2 && sl < 2.4) T.push({ t: 'WHOOOAAA', x: x - 30, y: G - 20, s: 9, w: 600 });
      return { L, T, names: [['HARRY', x]], say: say ? sayAt(m, k.line('say')) : null, done: sl > 0 && x > k.W + 60 };
    } };

  // WIFEO: spots Agent Normal and runs at him in slow motion. He hops out of the way. She hugs the little stick man instead.
  ACTS.baywatch = { agent: 'WIFEO', init: k => { const xN = clamp(k.W * 0.62, 180, k.W - 90); return { xN, xL: xN + 40 }; },
    frame(t, k, s) {
      const L = [], T = [], h = host(), xN = s.xN, xL = s.xL; let say = null;
      const arrive = 8.6, wx = t < arrive ? lerp(-40, xL - 16, ease(t / arrive * 0.9 + 0.1 * (t / arrive))) : xL - 16;
      const running = t < arrive, step = t * 3.2, hop = running ? abs(S(t * 1.6)) * 7 : 0;
      const fw = h.famFig(wx, G, 1, step, { walking: running, dress: 1, hair: 1, hop, arms: running ? 'up' : 'kiss', t });
      L.push({ d: fw.d });
      if (running && t > 1) for (let i = 0; i < 4; i++) { const ph = (t * 0.7 + i / 4) % 1; T.push({ t: '♥', x: wx - 12 - ph * 40, y: fw.top + 6 - ph * 18, s: 10, o: 1 - ph, c: '#ff6fa8' }); }
      if (running) T.push({ t: 'slow motion', x: k.W / 2, y: 26, s: 7, o: 0.45 });
      // Agent Normal: waits, sees her coming, hops clean over her head
      const dodge = t > 6.9 && t < 8.1 ? S((t - 6.9) / 1.2 * PI) : 0;
      const shrug = t > 9.4 && t < 12;
      const nx = t > 12 ? xN - (t - 12) * 60 : xN;
      const nm = man({ x: nx, f: -1, hop: dodge * 40, ...(dodge ? { fl: [-3, -5], fr: [3, -5], hl: [-8, -8], hr: [8, -8] } : shrug ? { hl: [-8, 4], hr: [8, 4], edl: -1, edr: 1 } : t > 12 ? walk((t - 12) * 9) : {}) });
      L.push({ d: nm.d });
      // the little man, who is very surprised to be hugged
      const lm = man({ x: xL, sc: 0.6, f: -1, ...(t > arrive && t < 12 ? { hl: [-6, -2], hr: [6, -2] } : {}) });
      L.push({ d: lm.d });
      if (t > arrive && t < arrive + 3) for (let i = 0; i < 5; i++) { const ph = ((t - arrive) * 0.6 + i / 5) % 1; T.push({ t: '♥', x: xL - 8 + S(i * 2.1) * 14, y: fw.top - ph * 26, s: 9 + i, o: 1 - ph, c: '#ff6fa8' }); }
      if (t > arrive + 0.9 && t < arrive + 3.2) say = [k.line('say'), wx, fw.top - 6];
      return { L, T, names: [['WIFEO', wx], ['NORMAL', nx]], say, done: t > 14.5 };
    } };

  // OATIE MAN: crawls on, climbs onto Daddy's decks and drops the bass. BOOM. His nappy falls off.
  ACTS.babydrop = { agent: 'OATIE MAN', init: k => ({ xd: spot(k.W, 0.45, 90, 140) }),
    frame(t, k, s) {
      const L = [], T = [], h = host(), xd = s.xd, top = G - 18, b = k.beat; let say = null, bx, by = G, d = '';
      L.push({ d: `M${P(xd - 18, top)}h36M${P(xd - 15, top)}V${G}M${P(xd + 15, top)}V${G}` + `M${P(xd - 15, top - 1)}h30v-4h-30z` + `M${P(xd - 12, top - 5)}a4.5 1.5 0 1 0 9 0a4.5 1.5 0 1 0 -9 0M${P(xd + 3, top - 5)}a4.5 1.5 0 1 0 9 0a4.5 1.5 0 1 0 -9 0`, w: 1.3 });
      const nappy = (x, y) => `M${P(x - 3.4, y - 1)}h6.8l-3.4 5z`;
      let nappyAt = null;
      if (t < 3) {                                                                               // crawling on
        bx = lerp(-30, xd - 20, t / 3); const ph = t * 10;
        const hip = [bx - 5, G - 7], sh = [bx + 4, G - 8], hd = [bx + 9, G - 11];
        d = circ(hd[0], hd[1], 3.8) + `M${P(...hip)}L${P(...sh)}` + `M${P(...sh)}L${P(sh[0] + 2 + S(ph) * 2, G)}M${P(...sh)}L${P(sh[0] - 1 - S(ph) * 2, G)}` + `M${P(...hip)}L${P(hip[0] + S(ph) * 2, G - 1)}L${P(hip[0] - 5, G - 1)}M${P(...hip)}L${P(hip[0] - S(ph) * 2, G - 1)}L${P(hip[0] - 6, G - 2)}`;
        nappyAt = [hip[0], hip[1] - 1];
      } else {
        const up = ease(seg(t, 3, 3.8)); bx = lerp(xd - 20, xd, up); by = lerp(G, top - 5, up) - S(up * PI) * 10;
        const bob = t > 5 ? abs(S((t - 5) / b * PI)) * 3 : 0, slam = t > 4.4 && t < 5.1;
        const f = h.famFig(bx, by, 0.52, 0, { baby: 1, idle: t > 5, t, hop: bob, arms: t > 4 && t < 4.4 ? 'up' : 'swing' });
        d = f.d; if (slam) d += `M${P(bx, by - 15)}L${P(bx + 7, by - 8)}`;
        nappyAt = [bx, by - 9];
        if (t > 4.5 && t < 6.6) say = [k.line('say'), bx, f.top - 6];
      }
      L.push({ d });
      // the drop: a shockwave out of the decks, and the nappy goes
      if (t > 5 && t < 7) { const u = (t - 5) / 2; for (let i = 0; i < 3; i++) { const r = (u + i * 0.15) * 160; L.push({ d: circ(xd, top - 4, r), s: '#33e6ff', w: 1.4, o: max(0, 1 - u - i * 0.2) }); } T.push({ t: 'BOOM', x: xd, y: top - 50, s: 18 * (1 + (1 - min(1, (t - 5) * 3)) * 0.5), w: 800, c: '#33e6ff', o: 1 - u }); }
      if (t < 6.2) L.push({ d: nappy(...nappyAt), s: '#fff', f: '#f4f7fa', w: 1 });
      else { const u = t - 6.2, ny = min(G - 4, nappyAt[1] + 90 * u * u - 20 * u); L.push({ d: nappy(nappyAt[0] - 14 * u, ny), s: '#fff', f: '#f4f7fa', w: 1 }); if (u < 1) T.push({ t: 'oops', x: nappyAt[0] - 16, y: nappyAt[1] - 8, s: 7, o: 0.6 }); }
      return { L, T, names: [['OATIE MAN', bx]], say, done: t > 10 };
    } };

  // GCHQ: a cardboard box creeps across. It freezes when the music "stops", with a red "!" over it.
  ACTS.box = { agent: 'GCHQ', init: () => ({}),
    frame(t, k) {
      const L = [], T = [], b = k.beat, W = k.W;
      const mv = [[0, 3.5], [5.5, 8], [10, 12.5]], total = 8.5; let m = 0, moving = false;
      for (const [a, z] of mv) { if (t > a) m += min(t, z) - a; if (t >= a && t < z) moving = true; }
      const steps = m / b, me = (Math.floor(steps) + ease((steps % 1) * 1.6)) * b, bx = -40 + (W + 80) * me / total, lift = moving ? 2 : 0;
      const gy = G - lift;
      L.push({ d: `M${P(bx - 14, gy)}V${n1(gy - 20)}H${n1(bx + 14)}V${n1(gy)}Z`, s: '#fff', f: '#000', w: 1.3 });
      L.push({ d: `M${P(bx - 14, gy - 20)}l-4 -5M${P(bx + 14, gy - 20)}l4 -5M${P(bx - 6, gy - 12)}h12M${P(bx - 4, gy - 9)}h8`, s: '#fff', w: 1.2 });
      if (moving) { const q = S(steps * PI * 2) * 3; L.push({ d: `M${P(bx - 5, gy)}L${P(bx - 5 + q, G)}M${P(bx + 5, gy)}L${P(bx + 5 - q, G)}` }); }
      const fr = t > 3.5 && t < 5.5 ? t - 3.5 : t > 8 && t < 10 ? t - 8 : -1;
      if (fr >= 0 && fr < 0.8) T.push({ t: '!', x: bx, y: gy - 30 - min(fr * 30, 6), s: 22, w: 800 });
      if (t > 8.6 && t < 10) L.push({ d: `M${P(bx - 4, gy - 1.5)}h.1M${P(bx + 2, gy - 1.5)}h.1`, w: 2.2 });            // eyes peeking out from under the edge
      if (t > 8.8 && t < 10) T.push({ t: '…', x: bx, y: gy - 30, s: 10, o: 0.7 });
      return { L, T, names: fr >= 0 ? [['GCHQ', bx]] : [], say: null, done: t > 12.6 };
    } };

  // CODPIECE: suit and shades, drops into a windmill, gets stuck spinning on his head. Mr. Particular checks his ID upside down.
  ACTS.windmill = { agent: 'CODPIECE', init: k => ({ x0: spot(k.W, 0.4, 80, 170) }),
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0; let x = x0, o = { sc: 1.1 }, tf = '', say = null;
      if (t < 2.2) { x = lerp(-50, x0, t / 2.2); Object.assign(o, walk(t * 9)); }
      else if (t < 2.8) { o.hip = [x0, lerp(G - 21, G - 8, ease((t - 2.2) / 0.6))]; o.fl = [-8, 0]; o.fr = [8, 0]; }
      else if (t < 6) { o.hip = [x0, G - 8]; o.fl = [-14, -10]; o.fr = [14, -10]; o.hl = [-10, 4]; o.hr = [10, 4]; o.edl = -1; o.edr = 1; tf = `rotate(${n1((t - 2.8) * 420)} ${n1(x0)} ${n1(G - 12)})`; }
      else if (t < 10.6) { const sp = C((t - 6) * 14); o.FL = [x0 - 9, G - 44]; o.FR = [x0 + 9, G - 44]; o.hl = [-8, 8]; o.hr = [8, 8]; tf = `translate(${n1(x0)} 0) scale(${n1(sp)} 1) translate(${n1(-x0)} 0) rotate(180 ${n1(x0)} ${n1(G - 24)})`; if (t > 7) T.push({ t: 'stuck', x: x0 + 26, y: G - 6, s: 7, o: 0.6 }); }
      else { const u = t - 10.6; x = x0 + max(0, u - 0.6) * 65; o.hop = u < 0.6 ? S(u / 0.6 * PI) * 14 : 0; if (u > 0.6) Object.assign(o, walk(u * 9)); }
      const m = man({ x, ...o });
      L.push({ d: m.d + tie(m), tf }); L.push({ d: shades(m), w: 2.2, tf });
      let px = null;
      if (t > 6.6) {
        px = t < 8 ? lerp(k.W + 40, x0 + 46, (t - 6.6) / 1.4) : t < 10.6 ? x0 + 46 : x0 + 46 + (t - 10.6) * 65;
        const pm = man({ x: px, f: -1, sc: 1.1, ...(t < 8 || t > 10.6 ? walk(t * 9) : { lean: 0.8, HL: [px - 22, G - 26], hr: [3, 12] }) });
        L.push({ d: pm.d + `M${P(pm.hl[0] - 3, pm.hl[1] - 2)}h6v4h-6z`, w: 1.4 }); L.push({ d: shades(pm), w: 2.2 });
        if (t > 8.4 && t < 10.4) say = [k.line('say'), px, pm.top - 6];
      }
      return { L, T, names: [['CODPIECE', x], ['MR. PARTICULAR', px]].filter(n => n[1] != null), say, done: t > 11.4 && x > k.W + 40 };
    } };

  // LLOYD: the laser show. Sets a small projector on the floor; a fan of beams sweeps on the beat, locks into a turning
  // cone that flashes on every kick, collapses to one beam and goes out. He packs up and walks off.
  ACTS.haircut = { agent: 'LLOYD', init: k => ({ x0: spot(k.W, 0.36, 60, 200) }),
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0, b = k.beat, ex = x0 + 18, ey = G - 7; let x = x0, f = 1, o = {}, say = null;
      const tOn = 2.8, tLock = 6.4, tOut = 10.6, tPack = 11.4;
      if (t < 2.2) { x = lerp(-50, x0, t / 2.2); Object.assign(o, walk(t * 9)); o.hr = [9, 7]; }
      else if (t < tOn) { o.lean = 0.75 * S(seg(t, 2.2, tOn) * PI); o.HR = [ex - 2, ey - 2]; }
      else if (t < tOut) { o.hl = [-5, 5]; o.hr = [5, 4]; o.edl = -1; o.edr = 1; o.nod = ((t / b) % 1) < 0.3 ? 0.2 : 0; }   // arms folded, nodding to it
      else if (t < tPack) { o.lean = 0.75 * S(seg(t, tOut, tPack) * PI); o.HR = [ex - 2, ey - 2]; }
      else { x = x0 + (t - tPack) * 60; Object.assign(o, walk((t - tPack) * 9)); o.hr = [9, 7]; }
      const m = man({ x, f, ...o });
      L.push({ d: m.d });
      // the projector: on the floor until he picks it up again
      const px = t < 2.6 ? m.hR[0] + 2 : t < tPack + 0.2 ? ex : m.hR[0] + 2, py = t < 2.6 || t >= tPack + 0.2 ? m.hR[1] + 4 : ey + 5;
      L.push({ d: `M${P(px - 6, py)}h12v-6h-12zM${P(px + 6, py - 3)}h2`, w: 1.3 });
      // the beams
      if (t > tOn && t < tOut + 0.3) {
        const on = ease(seg(t, tOn, tOn + 0.4)), off = 1 - ease(seg(t, tOut - 0.6, tOut + 0.2)), ph = t / b, kick = Math.exp(-((ph % 1) * 6));
        const lock = ease(seg(t, tLock, tLock + 1)), N = 9, beams = [];
        for (let i = 0; i < N; i++) {
          const u = i / (N - 1) - 0.5;
          const fan = -PI / 2 + u * 1.9 * on + S(ph * PI * 0.5) * 0.55;                     // the fan sweeps left and right with the bars
          const cone = -PI / 2 + S(i / N * PI * 2 + t * 1.6) * 0.42;                          // the cone: beams round a turning circle
          const collapse = ease(seg(t, tOut - 1.2, tOut - 0.6));
          beams.push(lerp(lerp(fan, cone, lock), -PI / 2, collapse));
        }
        const len = 420, bright = (0.55 + 0.45 * kick * lock) * off * on;
        let d1 = '', d2 = '', d3 = '';
        for (const a of beams) {
          const p1 = [ex + C(a) * len * 0.2, ey + S(a) * len * 0.2], p2 = [ex + C(a) * len * 0.5, ey + S(a) * len * 0.5], p3 = [ex + C(a) * len, ey + S(a) * len];
          d1 += `M${P(ex, ey - 2)}L${P(...p1)}`; d2 += `M${P(...p1)}L${P(...p2)}`; d3 += `M${P(...p2)}L${P(...p3)}`;
        }
        L.push({ d: d1 + d2, s: '#33e6ff', w: 4, o: 0.12 * bright });                         // a soft glow round the lower beams
        L.push({ d: d1, s: '#7df0ff', w: 1.1, o: bright });
        L.push({ d: d2, s: '#7df0ff', w: 1, o: 0.6 * bright });
        L.push({ d: d3, s: '#7df0ff', w: 0.9, o: 0.25 * bright });                             // fading out as they rise
        L.push({ d: circ(ex, ey - 2, 2.2 + kick * 1.5 * lock), s: 'none', f: '#e8fdff', o: bright });
      }
      if (t > tOn + 0.2 && t < tOn + 2) say = sayAt(m, k.line('say'));
      return { L, T, names: [['LLOYD', x]], say, done: t > tPack && x > k.W + 40 };
    } };

  // BORING: files one form. The pile grows every beat until it topples on him. A hand pokes out and stamps APPROVED.
  ACTS.forms = { agent: 'BORING', init: k => ({ x0: spot(k.W, 0.4, 60, 170), mound: Array.from({ length: 34 }, () => [(Math.random() - 0.5) * 50, -Math.random() * 22, (Math.random() - 0.5) * 1.6]) }),
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0, b = k.beat, dx = x0 + 24, top = G - 16; let x = x0, o = {}, say = null, show = true;
      const tG = 2.4, n = t < tG ? 0 : min(16, Math.floor((t - tG) / b) * 3 + 1), tFall = tG + 7 * b + 0.3, fall = ease(seg(t, tFall, tFall + 0.5));
      if (t < 2.2) { x = lerp(-50, x0, t / 2.2); Object.assign(o, walk(t * 9)); }
      else if (t < tFall) { const ph = ((t - tG) / b) % 1; o.HR = [dx - 2, ph < 0.3 ? G - 34 : top - 4]; }
      if (t > tFall + 0.35) show = false;
      const m = man({ x, ...o });
      if (show) L.push({ d: m.d + tie(m) });
      L.push({ d: `M${P(dx - 12, top)}h26M${P(dx - 10, top)}V${G}M${P(dx + 12, top)}V${G}`, w: 1.3 });
      if (t < tFall + 0.6 && n) {                                                                   // the stack, swaying more as it grows, then falling over onto him
        let sd = ''; const sway = S(t * 3) * 0.01 * n, ang = -fall * 95;
        for (let i = 0; i < n; i++) { const y = top - 2 - i * 2.4, xo = S(i * 1.7) * 1.2 + i * i * sway * 0.05; sd += `M${P(dx - 8 + xo, y)}h16`; }
        L.push({ d: sd, s: '#eef1f4', w: 1.2, tf: `rotate(${n1(ang)} ${n1(dx - 8)} ${n1(top)})` });
      }
      if (t > tFall + 0.35) {
        let md = ''; for (const p of s.mound) { const cx = x0 + 4 + p[0], cy = G - 4 + p[1], a = p[2], c = (px, py) => rot(cx, cy, a, px, py); md += poly([c(-7, -2.5), c(7, -2.5), c(7, 2.5), c(-7, 2.5)]); }
        L.push({ d: md, s: '#9aa3ad', f: '#eef1f4', w: 0.7 });
        T.push({ t: 'WHUMPF', x: x0, y: G - 48, s: 11, w: 700, o: clamp(1 - (t - tFall - 0.35), 0, 1) });
        const u = t - tFall - 1.4;
        if (u > 0) { const st = (u % 1) < 0.4; L.push({ d: `M${P(x0 + 6, G - 24)}L${P(x0 + 8, G - 34 - (st ? 0 : 6))}M${P(x0 + 5, G - 36 - (st ? 0 : 6))}h6v-3h-6z`, w: 1.4 }); if (u > 0.4) T.push({ t: 'APPROVED', x: x0 + 30, y: G - 36, s: 8, w: 700, c: '#4ade80', tf: `rotate(-12 ${n1(x0 + 30)} ${G - 36})` }); }
        if (u > 1.2 && u < 3.4) say = [k.line('say'), x0 + 8, G - 52];
      }
      return { L, T, names: [['BORING', x]], say, done: t > tFall + 5 };
    } };

  // ENGINEER: builds a robot Agent Normal on the beat. It dances worse than the real one. Its head pops off and keeps dancing.
  ACTS.robot = { agent: 'ENGINEER', init: k => ({ x0: spot(k.W, 0.35, 60, 180), headT: 0 }),
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0, xr = x0 + 44, b = k.beat; let x = x0, o = {}, say = null;
      const tB = 2.4, parts = t < tB ? 0 : min(5, Math.floor((t - tB) / b) + 1), tD = tB + 5 * b, tPop = tD + 2.6;
      if (t < 2.2) { x = lerp(-50, x0, t / 2.2); Object.assign(o, walk(t * 9)); }
      else if (t < tD) { const ph = ((t - tB) / b) % 1; o.hr = ph < 0.3 ? [8, -10] : [12, 2]; if (ph < 0.15 && parts) T.push({ t: 'clonk', x: xr, y: G - 50, s: 7, o: 0.7 }); }
      else if (t > tPop + 0.4 && t < tPop + 3) { o.HR = [x0 + 2, G - 38]; }                       // facepalm
      else if (t > tPop + 3) { x = x0 - (t - tPop - 3) * 55; o.f = -1; Object.assign(o, walk((t - tPop - 3) * 9)); }
      if (t > tD + 0.3 && t < tD + 2.4) say = 1;
      const m = man({ x, ...o });
      L.push({ d: m.d }); L.push({ d: hardHat(m), s: '#facc15', w: 1.8 });
      // the robot: legs, body, arms, head, antenna; dancing stiffly and slightly off the beat once built
      const dancing = t > tD, jt = (t - tD) / b + 0.37, sq = dancing ? (Math.floor(jt * 2) % 2 ? 1 : -1) : 0, bob = dancing ? (Math.floor(jt) % 2) * 2 : 0;
      let rd = '';
      if (parts >= 1) rd += `M${P(xr - 4, G)}V${G - 14}M${P(xr + 4, G)}V${G - 14 + (dancing && sq > 0 ? 3 : 0)}`;
      if (parts >= 2) rd += `M${P(xr - 7, G - 14 - bob)}h14v-15h-14z`;
      if (parts >= 3) rd += sq ? `M${P(xr - 7, G - 26 - bob)}h-6v${sq * 7}M${P(xr + 7, G - 26 - bob)}h6v${-sq * 7}` : `M${P(xr - 7, G - 26)}l-5 8M${P(xr + 7, G - 26)}l5 8`;
      L.push({ d: rd, s: '#cfd6df', w: 1.5 });
      const neck = [xr, G - 29 - bob];
      if (parts >= 4) {
        let hx = neck[0], hy = neck[1] - 6, ang = 0, spring = '';
        if (t > tPop) { const u = t - tPop, fl = u < 1 ? u : 1; hx = xr + 30 * fl; hy = min(G - 5, neck[1] - 6 - 80 * u + 120 * u * u); if (u > 1) hy = G - 5 - abs(S(u * PI / b)) * 3; ang = u < 1 ? u * 540 : S(u * 6) * 12; spring = `M${P(...neck)}l-2 -2l4 -2l-4 -2l2 -2`; }
        L.push({ d: `M${P(hx - 5, hy + 5)}h10v-10h-10zM${P(hx - 2.5, hy - 1)}h.1M${P(hx + 2.5, hy - 1)}h.1` + (parts >= 5 ? `M${P(hx, hy - 5)}v-4` + circ(hx, hy - 10, 1.2) : ''), s: '#cfd6df', w: 1.5, tf: ang ? `rotate(${n1(ang)} ${n1(hx)} ${n1(hy)})` : '' });
        if (spring) L.push({ d: spring, s: '#cfd6df', w: 1 });
        if (t > tPop && t < tPop + 0.7) T.push({ t: 'POP', x: xr, y: neck[1] - 24, s: 11, w: 800 });
      }
      return { L, T, names: [['ENGINEER', x], [parts >= 4 ? 'ROBOT JAMES' : '', xr]], say: say ? sayAt(m, k.line('say')) : null, done: t > tPop + 3 && x < -40 };
    } };

  // SNOOPY: a periscope rises out of the waveform and watches the mouse pointer.
  ACTS.periscope = { agent: 'SNOOPY', init: k => ({ x0: spot(k.W, 0.55, 80, 120), look: 0 }),
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0, el = document.getElementById('acts'), rect = el ? el.getBoundingClientRect() : { top: 0 };
      const rise = ease(seg(t, 0, 1.4)) * (1 - ease(seg(t, 9, 10.2))), ty = lerp(H + 10, G - 46, rise);
      let target = S(t * 0.9);
      if (mouse) target = clamp((mouse[0] - x0) / 120, -1, 1);
      s.look += (target - s.look) * 0.08;
      const lk = s.look, dir = lk >= 0 ? 1 : -1, len = 4 + abs(lk) * 8;
      L.push({ d: `M${P(x0 - 3, H + 4)}V${n1(ty)}M${P(x0 + 3, H + 4)}V${n1(ty + 6)}M${P(x0 - 3, ty)}h${n1(3 + len * dir)}M${P(x0 + 3, ty + 6)}h${n1(-3 + len * dir)}` + `M${P(x0 - 3 * dir + len * dir, ty)}V${n1(ty + 6)}`, w: 1.6 });
      const blink = (t % 3.1) < 0.15;
      L.push({ d: `M${P(x0 + len * dir, ty + 0.5)}a${n1(1.2 + (1 - abs(lk)) * 2)} 2.6 0 1 0 0 5a${n1(1.2 + (1 - abs(lk)) * 2)} 2.6 0 1 0 0 -5`, s: '#33e6ff', f: blink ? '#33e6ff' : 'rgba(51,230,255,.25)', w: 1.2 });
      if (!blink) L.push({ d: `M${P(x0 + len * dir + dir, ty + 2)}h.1`, w: 1.6 });
      if (rise > 0.9 && mouse && mouse[1] > rect.top - 200) T.push({ t: '◉', x: x0 + len * dir, y: ty - 6, s: 6, o: 0.4, c: '#33e6ff' });
      return { L, T, names: rise > 0.5 ? [['SNOOPY', x0]] : [], say: t > 2.6 && t < 5 ? [k.line('say'), x0, ty - 10] : null, done: t > 10.4 };
    } };

  // MONKEY MONKEY: drops a banana peel and hides. The next agent along slips on it.
  ACTS.banana = { agent: 'MONKEY MONKEY', init: k => ({ xb: spot(k.W, 0.5, 120, 140), who: ['HANDBOOK', 'QUIZZY RASCAL', 'BLOG-HEAD', 'ENGINEER', 'MASTERPIECE'][Math.floor(Math.random() * 5)] }),
    frame(t, k, s) {
      const L = [], T = [], xb = s.xb; let say = null;
      const tail = m => `M${P(m.hip[0], m.hip[1])}q-8 2 -9 -5q0 -4 3 -3`;
      // the monkey: in, drop the peel, back off to the edge, peek
      let mx, mo = {}, mf = 1;
      if (t < 2.4) { mx = lerp(-40, xb - 10, t / 2.4); Object.assign(mo, walk(t * 9)); mo.hr = [8, 6]; }
      else if (t < 3) { mx = xb - 10; mo.lean = 0.7; mo.hr = [10, 14]; }
      else if (t < 4.6) { mx = lerp(xb - 10, 44, (t - 3) / 1.6); mf = -1; Object.assign(mo, walk(t * 11)); }
      else { mx = 44; mo.lean = 0.35; mo.hl = [8, -2]; mo.hr = [9, 4]; }
      const m = man({ x: mx, f: mf, ...mo });
      L.push({ d: m.d + tail(m) });
      // the peel
      const slip = 4.6 + (k.W + 30 - xb) / 130, su = t - slip;
      const px = su > 0 ? xb - su * 120 * max(0, 1 - su * 0.6) : xb;
      if (t > 2.8) L.push({ d: `M${P(px - 1, G - 2)}q-5 0 -7 2M${P(px + 1, G - 2)}q5 0 7 2M${P(px, G - 2)}q0 -3 1 -6M${P(px - 2, G - 1)}h4`, s: '#facc15', f: 'rgba(250,204,21,.3)', w: 1.6 });
      // the victim, walking in from the right
      let vx = null;
      if (t > 4.6) {
        const u = t - 4.6; vx = su > 0 ? xb : k.W + 30 - u * 130;
        let tf = '', vo = { f: -1, ...walk(u * 9) };
        if (su > 0) { const fallK = ease(su / 0.35); vo = { f: -1, hl: [-8, -8], hr: [8, -8], edl: -1, edr: 1, fl: [-6, -3], fr: [-9, -6] }; tf = `rotate(${n1(90 * fallK)} ${n1(xb)} ${n1(G - 3)})`; }
        const v = man({ x: vx, ...vo });
        L.push({ d: v.d, tf });
        if (su > 0.3 && su < 1.2) T.push({ t: 'THUD', x: xb + 22, y: G - 14, s: 10, w: 700 });
        if (su > 0.4 && su < 3) for (let i = 0; i < 3; i++) { const a = t * 4 + i * 2.1; T.push({ t: '✦', x: xb + 20 + C(a) * 9, y: G - 26 + S(a) * 3, s: 7, c: '#facc15' }); }
        if (su > 1.4 && su < 3.6) say = sayAt(m, k.line('say'));
      }
      return { L, T, names: [['MONKEY MONKEY', mx], [s.who, vx]].filter(n => n[1] != null), say, done: su > 4 };
    } };

  // FISH FISH: a goldfish bowl on his head like a space helmet. The fish dances better than he does.
  ACTS.bowl = { agent: 'FISH FISH', init: k => ({ x0: spot(k.W, 0.45, 60, 140) }),
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0, b = k.beat; let x = x0, o = {}, say = null;
      if (t < 2.2) { x = lerp(-50, x0, t / 2.2); Object.assign(o, walk(t * 9)); }
      else if (t < 8.4) { const ph = t / b; o.hl = [-8 + S(ph * 1.3) * 4, -6 + C(ph * 0.7) * 8]; o.hr = [6 + C(ph * 1.1) * 5, 4 - S(ph * 0.9) * 10]; o.hop = abs(S(ph * PI * 0.5)) * 2; o.fl = [-5, 0]; o.fr = [4, -abs(S(ph * 1.7)) * 4]; }
      else { x = x0 + (t - 8.4) * 55; Object.assign(o, walk((t - 8.4) * 9)); }
      const m = man({ x, ...o }), [hx, hy] = m.head, R = 9.5;
      L.push({ d: m.d });
      L.push({ d: circ(hx, hy - 1, R), s: 'rgba(125,211,252,.9)', f: 'rgba(125,211,252,.13)', w: 1.2 });
      L.push({ d: `M${P(hx - R + 1.5, hy - 4)}q${n1(R - 1.5)} -1.5 ${n1(2 * R - 3)} 0`, s: 'rgba(125,211,252,.6)', w: 0.8 });
      const sw = t > 6.6 && t < 7.4, fx = hx + S(t * 1.6) * 4.5, fy = hy + 1 + (((t / b) % 1) < 0.5 ? -1.2 : 1.2), fd = C(t * 1.6) >= 0 ? 1 : -1;
      L.push({ d: `M${P(fx - 2.6, fy)}a2.6 1.6 0 1 0 5.2 0a2.6 1.6 0 1 0 -5.2 0M${P(fx - 2.6 * fd, fy)}l${n1(-2.2 * fd)} -1.6v3.2z`, s: '#ff8a1f', f: '#ff8a1f', w: 0.8, tf: sw ? `rotate(${n1((t - 6.6) * 450)} ${n1(fx)} ${n1(fy)})` : '' });
      if (sw) T.push({ t: 'twirl', x: hx + 16, y: hy - 12, s: 7, o: 0.7, c: '#ff8a1f' });
      if (t > 4.4 && t < 6.4) say = sayAt({ head: [hx, hy], top: hy - R - 2 }, k.line('say'));
      return { L, T, names: [['FISH FISH', x]], say, done: t > 8.4 && x > k.W + 40 };
    } };

  // FISH: hooks something huge, gets dragged across the strip, and reels in Sanassi in his red shorts.
  ACTS.whale = { agent: 'FISH', init: k => { const x0 = spot(k.W, 0.18, 50, 300); return { x0, drag: min(k.W * 0.3, 240) }; },
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0; let x = x0, o = {}, rodA = -1.1, say = null;
      const tx = min(k.W - 30, x0 + s.drag + 120);
      if (t < 2.2) { x = lerp(-50, x0, t / 2.2); Object.assign(o, walk(t * 9)); rodA = -2.2; o.hr = [4, 2]; }
      else if (t < 3.2) { const u = seg(t, 2.2, 3.2); rodA = u < 0.5 ? lerp(-1.1, -2.4, u * 2) : lerp(-2.4, -0.7, (u - 0.5) * 2); o.hr = [7, 4]; }
      else if (t < 4.6) { rodA = -0.7; o.hr = [7, 4]; }
      else if (t < 7.6) { const u = ease((t - 4.6) / 3); x = x0 + s.drag * u; rodA = -0.15; o.lean = -0.45; o.hr = [8, 2]; o.hl = [6, 4]; o.fl = [-8, 0]; o.fr = [-2, 0]; }
      else { x = x0 + s.drag; rodA = t < 9.6 ? -0.9 : -1.4; o.hr = [7, 2]; o.hl = [6 + C(t * 14) * 3, 6 + S(t * 14) * 3]; o.lean = -0.1; }
      const m = man({ x, ...o }), hd = m.hR, tip = [hd[0] + C(rodA) * 44, hd[1] + S(rodA) * 44];
      L.push({ d: m.d + `M${P(...hd)}Q${P(hd[0] + C(rodA) * 30, hd[1] + S(rodA) * 30 + (t > 4.6 && t < 7.6 ? 10 : 0))} ${P(...tip)}`, w: 1.5 });
      if (t > 4.6 && t < 7.6) { T.push({ t: 'WHOA', x: x - 12, y: m.top - 10, s: 10, w: 700 }); let dd = ''; for (let i = 0; i < 4; i++) dd += circ(x - 10 - i * 8, G - 3 - i, 2 + i); L.push({ d: dd, s: '#9aa3ad', w: 1, o: 0.6 }); }
      if (t > 4.4 && t < 5) T.push({ t: '!!', x: m.head[0], y: m.top - 14, s: 15, w: 800 });
      let end = null, sx = null;
      if (t >= 2.7 && t < 3.2) { const u = seg(t, 2.7, 3.2); end = [lerp(tip[0], tx, u), lerp(tip[1], H - 4, u) - S(u * PI) * 40]; }
      else if (t >= 3.2 && t < 7.6) end = [tx, H - 4 + (t > 4.6 ? S(t * 20) * 2 : 0)];
      else if (t >= 7.6) { const u = ease(seg(t, 7.6, 9.4)); end = [lerp(tx, tip[0] + 4, u), lerp(H + 30, tip[1] + 4, u)]; }
      if (end) L.push({ d: `M${P(...tip)}L${P(...end)}`, w: 0.8, o: 0.8 });
      if (t >= 7.6) {                                                                              // Sanassi, upside down on the hook, red shorts first
        sx = end[0]; const sy = end[1], sw = S(t * 3) * 6;
        const sm2 = man({ x: sx, g: sy + 40, hl: [-6, 10], hr: [6, 10], fl: [-6, -2], fr: [6, -2] });
        const tf = `rotate(${n1(180 + sw)} ${n1(sx)} ${n1(sy + 20)})`;
        L.push({ d: sm2.d, tf }); L.push({ d: redShorts(sm2.hip[0], sm2.hip[1]), s: '#ff4d5e', f: '#e11d2e', tf });
        if (t > 9.6 && t < 11.4) say = sayAt(m, k.line('say'));
        if (t > 11.4 && t < 13.2) say = [k.line('shout'), sx, sy + 46];
      }
      return { L, T, names: [['FISH', x - 10], ['SANASSI', sx == null ? null : sx + 24]].filter(n => n[1] != null), say, done: t > 13.6 };
    } };

  // ARAGON (Wifeo's cat): strolls along the top of the waveform knocking things off it, one at a time, looking at you each time.
  ACTS.aragon = { agent: 'WIFEO', init: k => {
      const pts = wavePts(k.W, G - 34, 26, 0), xs = [0.3, 0.52, 0.74].map(f => k.W * f), sched = []; let tt = 0.4, px = -30;
      xs.forEach(x => { tt += (x - 18 - px) / 120; sched.push({ x, arrive: tt }); tt += 1.4; px = x - 18; });
      return { pts, items: xs.map((x, i) => ({ x, kind: ['mug', 'glass', 'man'][i], y: yAt(pts, x) })), sched, end: tt };
    },
    frame(t, k, s) {
      const L = [], T = [], pts = s.pts, fade = min(1, t / 0.5); let say = null;
      L.push({ d: smooth(pts), s: 'rgba(255,255,255,.55)', w: 1.2, o: fade });
      // where the cat is: walking between items, stopping 2 s at each
      let cx = -30, stop = -1, local = 0;
      for (let i = 0; i < s.sched.length; i++) { const sc = s.sched[i], prevX = i ? s.sched[i - 1].x - 18 : -30, startT = sc.arrive - (sc.x - 18 - prevX) / 120; if (t >= startT && t < sc.arrive) { cx = lerp(prevX, sc.x - 18, (t - startT) / (sc.arrive - startT)); break; } if (t >= sc.arrive && t < sc.arrive + 1.4) { cx = sc.x - 18; stop = i; local = t - sc.arrive; break; } cx = sc.x - 18; }
      if (t > s.end) cx = s.sched[s.sched.length - 1].x - 18 + (t - s.end - 2) * 120 * (t > s.end + 2 ? 1 : 0);
      const cy = yAt(pts, cx), moving = stop < 0 && !(t > s.end && t < s.end + 2);
      L.push({ d: catD(cx, cy, 1, moving ? t * 14 : 0, 1.4), w: 1.6 });
      if (stop >= 0 && local > 0.1 && local < 0.7) { L.push({ d: `M${P(cx + 13, cy - 18)}h.1M${P(cx + 16.5, cy - 18)}h.1`, w: 2 }); }  // looks right at you
      if (stop >= 0 && local > 0.6 && local < 0.95) L.push({ d: `M${P(cx + 8, cy - 9)}l7 -4`, w: 1.5 });                        // the paw
      // the things on the ledge: fall when the paw gets them
      s.items.forEach((it, i) => {
        const knock = s.sched[i].arrive + 0.8, u = t - knock; let ix = it.x, iy = it.y, ang = 0;
        if (u > 0) { ix = it.x + u * 30; iy = min(G - 1, it.y + 160 * u * u - 20 * u); ang = min(u, 0.6) * 300; }
        let dd;
        if (it.kind === 'mug') dd = `M${P(ix - 3, iy)}v-7h6v7zM${P(ix + 3, iy - 5)}q3 0 3 2.5q0 2.5 -3 2.5`;
        else if (it.kind === 'record') dd = circ(ix, iy - 5, 5) + circ(ix, iy - 5, 1.4);
        else if (it.kind === 'glass') dd = `M${P(ix - 2.5, iy)}h5M${P(ix, iy)}v-5l-5 -6h10l-5 6`;
        else { const lm = man({ x: ix, g: iy, sc: 0.45, ...(u > 0 ? { hl: [-6, -9], hr: [6, -9] } : {}) }); dd = lm.d; if (u > 0 && u < 1.2) T.push({ t: 'aaaa!', x: ix + 10, y: iy - 24, s: 7 }); }
        L.push({ d: dd, w: 1.2, tf: ang ? `rotate(${n1(ang)} ${n1(ix)} ${n1(iy - 4)})` : '' });
        if (u > 0 && iy >= G - 1 && u < 1.2 && it.kind !== 'man') T.push({ t: it.kind === 'record' ? 'crack' : 'clink', x: ix, y: G - 12, s: 7, o: 0.7 });
      });
      if (t > s.end && t < s.end + 2) say = ['♥', cx + 10, cy - 26];
      return { L, T, names: [['ARAGON', cx]], say, done: t > s.end + 2 && cx > k.W + 40 };
    } };

  // BORING: a fire drill. Everyone runs every which way. He counts. One missing: Harry is on the loo.
  ACTS.drill = { agent: 'BORING', init: k => ({ x0: clamp(k.W * 0.5, 100, k.W - 100), run: Array.from({ length: 10 }, (_, i) => ({ t0: 0.6 + i * 0.5, dir: i % 2 ? -1 : 1, sp: 110 + Math.random() * 90, turn: Math.random() < 0.35 ? 1.2 + Math.random() : 0, n: ['LLOYD', 'FISH', 'SNOOPY', 'GCHQ', 'FRANKIE', 'JACK MAN', 'ENGINEER', 'HANDBOOK', 'ABNORMAL', 'FISH FISH'][i] })) }),
    frame(t, k, s) {
      const L = [], T = [], x0 = s.x0; let say = null;
      if (t < 7.2 && (t * 3) % 1 < 0.6) T.push({ t: 'BRRRRRING', x: k.W / 2, y: 30, s: 14, w: 800, c: '#f87171' });
      if (t < 7.2) L.push({ d: circ(k.W / 2 - 66, 26, 5) + `M${P(k.W / 2 - 66, 21)}v-2`, s: '#f87171', w: 1.4, tf: `rotate(${n1(S(t * 40) * 15)} ${n1(k.W / 2 - 66)} 26)` });
      let d = '';
      for (const r of s.run) {
        const u = t - r.t0; if (u < 0) continue;
        let dir = r.dir, x = r.dir > 0 ? -30 + u * r.sp : k.W + 30 - u * r.sp;
        if (r.turn && u > r.turn) { const xt = r.dir > 0 ? -30 + r.turn * r.sp : k.W + 30 - r.turn * r.sp; dir = -r.dir; x = xt - r.dir * (u - r.turn) * r.sp; }
        if (x < -40 || x > k.W + 40) continue;
        const m = man({ x, f: dir, ...walk(u * 14), hl: [-6, -12], hr: [6, -12], edl: -1, edr: 1, lean: 0.2 });
        d += m.d;
      }
      L.push({ d });
      const bm = man({ x: x0, hl: [6, 6], hr: [7, 9] });
      L.push({ d: bm.d + tie(bm) + `M${P(x0 + 4, G - 30)}h7v9h-7z` });
      const cnt = Math.min(41, Math.floor(t * 5) + 30);
      if (t > 1 && t < 7.4) T.push({ t: String(cnt), x: x0 + 16, y: G - 40, s: 9, c: '#7dd3fc', w: 600 });
      if (t > 7.4 && t < 10) say = sayAt(bm, k.line('say'));
      if (t > 10 && t < 12.2) { T.push({ t: 'flush', x: k.W - 40, y: G - 30, s: 8, o: 0.7 }); say = [k.line('harry'), k.W - 70, G - 44]; }
      return { L, T, names: [['BORING', x0]], say, done: t > 12.4 };
    } };


  // BORING: the crossover. A risk assessment of the dancefloor, hard hat and clipboard, while two dancers carry on regardless.
  // Each finding goes up on the beat; the verdict is stamped, and he joins in, badly.
  ACTS.riskassess = { agent: 'BORING', init: k => ({ x0: spot(k.W, 0.36, 70, 200), dx: [spot(k.W, 0.36, 70, 200) + 70, spot(k.W, 0.36, 70, 200) + 104] }),
    frame(t, k, s) {
      const L = [], T = [], b = k.beat, x0 = s.x0, walkIn = 1.6; let say = null;
      // the dancers, on the beat the whole time
      let dd = '';
      s.dx.forEach((x, i) => { const ph = (t / b) * PI + i * 1.3, up = abs(S(ph)); dd += man({ x, hop: up * 3, hl: [-6, -10 + S(ph) * 4], hr: [6, -12 - C(ph) * 4], edl: -1, edr: 1, fl: [-5 - up * 2, 0], fr: [5 + up * 2, 0], nod: S(ph) * 0.25 }).d; });
      L.push({ d: dd, o: 0.85 });
      // Boring walks in, stops, writes
      const bx = t < walkIn ? lerp(-30, x0, ease(t / walkIn)) : x0, writing = t > walkIn && t < walkIn + 6 * b + 0.6;
      const danceNow = t > walkIn + 6 * b + 1.5;
      const ph = (t / b) * PI;
      const bm = danceNow ? man({ x: bx, hop: abs(S(ph)) * 1.5, hl: [-7, -4 + S(ph) * 6], hr: [7, -4 - S(ph) * 6], edl: -1, edr: 1 }) :
        t < walkIn ? man({ x: bx, ...walk(t * 12) }) : man({ x: bx, hl: [5, 5], hr: [6 + (writing ? S(t * 30) * 1.2 : 0), 7] });
      L.push({ d: bm.d + hardHat(bm) + tie(bm) });
      if (!danceNow) L.push({ d: `M${P(bx + 4, G - 31)}h8v10h-8z` + (writing ? `M${P(bx + 6, G - 28)}h4M${P(bx + 6, G - 25)}h3` : '') });   // the clipboard
      // the findings, one a beat and a half
      const lines = ['CROWD DENSITY: HIGH', 'LIKELIHOOD OF DANCING: CERTAIN', 'SEVERITY: MOVES', 'CONTROL: MORE BASS'];
      lines.forEach((ln, i) => { const at = walkIn + 0.3 + i * 1.5 * b; if (t > at) T.push({ t: ln, x: bx + 24, y: 34 + i * 13, s: 8, a: 'start', o: min(1, (t - at) / 0.25) * (danceNow ? 0.45 : 1), c: i === 3 ? '#4ade80' : '#fff' }); });
      // the stamp
      const st = walkIn + 6 * b + 0.6;
      if (t > st) { const k2 = min(1, (t - st) / 0.18); T.push({ t: 'RISK: ACCEPTABLE', x: bx + 24, y: 34 + 4 * 13 + 11, s: 11, a: 'start', c: '#f87171', w: 700, o: k2, tf: `rotate(-6 ${n1(bx + 60)} ${n1(34 + 4 * 13)})` }); }
      if (danceNow) say = sayAt(bm, k.line('say'));
      return { L, T, names: [['BORING', bx]], say, done: t > st + 3.4 };
    } };

  // Where each act has made its point (in the act's own seconds): it ends a moment later, fading out, instead of walking
  // all the way off. Acts not listed end by themselves. Then anything still long plays a little faster (see play()).
  const CUT = {
    torch: () => 12.8, smoke: () => 13, frisbee: () => 13.4, morse: (k, s) => 3 + s.msg.length * k.beat + 1.8,
    scaffold: k => 2.4 + 5 * k.beat + 1.6 + 1.4 + 0.8 + 2.4, snooze: (k, s) => (s.wake || 7) + 4.4, tape: () => 12.6, bouncers: () => 12,
    clicker: k => 2.6 + 8 * k.beat + 2.6, spinner: () => 10.4, fishing: () => 11.6, chart: () => 11, airhorn: () => 9.8,
    fire: () => 11, baywatch: () => 12, windmill: () => 11.2, haircut: () => 11.6, forms: k => 2.4 + 7 * k.beat + 0.3 + 3.4,
    robot: k => 2.4 + 5 * k.beat + 2.6 + 2.4, banana: (k, s) => 4.6 + (k.W + 30 - s.xb) / 130 + 3, bowl: () => 8.6, whale: () => 13.2,
    aragon: (k, s) => s.end + 1.4
  };
  // ── playing them ─────────────────────────────────────────────────────
  // How long an act runs depends on what it is (James, December 2026): each keeps its own length between about 6 and 11 seconds.
  // Anything naturally longer plays a little faster to fit (never more than half as fast again); short ones aren't stretched.
  const MINLEN = 6, MAXLEN = 11;
  let lastAct = -1e9, current = null;
  function play(id, force) {
    const h = host(), sm = SM(), A = ACTS[id], el = document.getElementById('acts');
    if (!h || !sm || !A || !el || h.busy() || current) return false;
    if (!force && (!h.musicOn() || h.calm() || !h.ready() || !sm.here(id))) return false;
    if (force && !sm.on(id)) return false;
    h.setBusy(true); lastAct = performance.now();
    const F = h.fig || 1, W = innerWidth / F, lines = {}, beat0 = clamp(h.beat() || 0.48, 0.3, 0.9), natural = measure(id, beat0, W), sp = clamp(natural / clamp(natural, MINLEN, MAXLEN), 1, 1.5);   // long acts play a little faster, so none outstays its welcome
    const k = { W, beat: beat0 * sp, line: key => (key in lines ? lines[key] : (lines[key] = sm.say(id, key) || '')) };
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMinYMax meet" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><g class="lp"></g><g class="lt"></g></svg><div class="fb"></div>`;
    const gp = el.querySelector('.lp'), gt = el.querySelector('.lt'), bub = el.querySelector('.fb'), paths = [], texts = [];
    const st = A.init(k) || {}, T0 = performance.now();
    el.classList.add('on'); current = id;
    const finish = () => { el.classList.remove('on'); bub.classList.remove('on'); current = null; setTimeout(() => { if (!current) el.innerHTML = ''; h.setBusy(false); }, 350); };
    const tick = () => {
      if (current !== id) return;
      const t = (performance.now() - T0) / 1000 * sp;
      let fr;
      try { fr = A.frame(t, k, st); } catch (e) { finish(); return; }
      if (fr.done || t > 40 || (CUT[id] && t > CUT[id](k, st))) { finish(); return; }
      const Ls = fr.L || [];
      Ls.forEach((l, i) => {
        const p = paths[i] || (paths[i] = gp.appendChild(document.createElementNS(NS, 'path')));
        p.setAttribute('d', l.d || ''); p.setAttribute('stroke', l.s || '#fff'); p.setAttribute('fill', l.f || 'none'); p.setAttribute('stroke-width', l.w || 1.5);
        p.setAttribute('opacity', l.o == null ? 1 : clamp(l.o, 0, 1)); if (l.tf) p.setAttribute('transform', l.tf); else p.removeAttribute('transform');
      });
      for (let i = Ls.length; i < paths.length; i++) paths[i].setAttribute('d', '');
      const Ts = (fr.T || []).concat((fr.names || []).filter(n => n[0]).map(n => ({ t: sm.shown(n[0]), x: n[1], y: G + 14, s: 7, o: 0.55 })));
      Ts.forEach((x, i) => {
        const e = texts[i] || (texts[i] = gt.appendChild(document.createElementNS(NS, 'text')));
        if (e.textContent !== x.t) e.textContent = x.t;
        e.setAttribute('x', n1(x.x)); e.setAttribute('y', n1(x.y)); e.setAttribute('font-size', (x.s || 8) * (0.9 / F)); e.setAttribute('fill', x.c || '#fff'); e.setAttribute('stroke', 'none');
        e.setAttribute('font-family', 'IBM Plex Mono, monospace'); e.style.whiteSpace = 'pre'; e.setAttribute('text-anchor', x.a || 'middle'); e.setAttribute('opacity', x.o == null ? 1 : x.o); e.setAttribute('font-weight', x.w || 400);
        if (x.tf) e.setAttribute('transform', x.tf); else e.removeAttribute('transform');
      });
      for (let i = Ts.length; i < texts.length; i++) texts[i].textContent = '';
      const sy = fr.say;
      if (sy && sy[0]) { if (bub.textContent !== sy[0]) bub.textContent = sy[0]; const hw = bub.offsetWidth / 2 + 8; bub.style.left = clamp(sy[1] * F, hw, innerWidth - hw) + 'px'; bub.style.top = max(14, H * (1 - F) + sy[2] * F) + 'px'; bub.classList.add('on'); }
      else bub.classList.remove('on');
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    return true;
  }
  function measure(id, beat = 0.48, W = innerWidth / ((host() && host().fig) || 1)) {
    const A = ACTS[id], sm = SM(); if (!A || !sm) return 0;
    const k = { W, beat, line: key => sm.say(id, key) || '' }, st = A.init(k) || {};
    for (let t = 0; t < 40; t += 0.05) { if (CUT[id] && t > CUT[id](k, st)) return t; try { if (A.frame(t, k, st).done) return t; } catch (e) { return t; } }
    return 40;
  }
  const list = () => Object.keys(ACTS).filter(id => { const sm = SM(); return sm && sm.on(id); });
  // a random act comes on by itself only when the homepage's stage clock says it's time (one routine of any kind every 3 to 6
  // minutes, none in the first couple of minutes after play), and then only sometimes, so the other routines get their turn too.
  // Whoever is due on the main page gets a slightly better chance.
  let nextAuto = performance.now() + 8000 + Math.random() * 4000, played = [];
  setInterval(() => {
    const h = host(), sm = SM(); if (!h || !sm || current) return;
    const now = performance.now();
    if (now < nextAuto || (h.stageFree && !h.stageFree()) || h.busy() || h.calm() || !h.ready() || h.peekAgo() < 4000 || document.hidden || !document.body.classList.contains('music-on')) return;   // the stick men only come out once play has been pressed
    if (Math.random() > 0.1) return;                                              // about one check in ten: the other routines get a look in
    const all = Object.keys(ACTS).filter(id => sm.on(id)); if (!all.length) return;
    let fresh = all.filter(id => !played.includes(id)); if (!fresh.length) { played = []; fresh = all; }   // every act comes round before any repeats
    const due = fresh.filter(id => sm.here(id)), pool = due.length && Math.random() < 0.35 ? due : fresh;
    const id = pool[Math.floor(Math.random() * pool.length)];
    if (play(id, true)) { played.push(id); nextAuto = now + 60000; }
  }, 3000);
  window.JN_acts = { play: (id, force = true) => play(id, force), list, measure, ids: Object.keys(ACTS), busy: () => !!current };
})();
