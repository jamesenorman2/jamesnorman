/* Public, read-only connection details for the site's small database.
   The publishable key can only read public settings and call the password-checked functions. */
window.JN = {
  api: 'https://ynhyylnsbvmdasyyalcg.supabase.co/rest/v1',
  key: 'sb_publishable_hc4qj9_jLSC388ntEKhaLA_RBlGvA1v',
  soundcloud: 'https://soundcloud.com/jamesnormal',
  linkedin: 'https://www.linkedin.com/in/james-norman-beng-ceng-miet-rses-4b065b1/',
  async get(path) {
    const r = await fetch(`${this.api}/${path}`, { headers: { apikey: this.key }, cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  },
  // Ask the AI crew to start a shift. The server only runs one per hour; resolves true if one ran.
  async kickShift() {
    try { const r = await fetch('/api/night-shift', { cache: 'no-store' }); return (await r.json()).ran === true; }
    catch (e) { return false; }
  },
  // Ask the research desk to file today's report (runs at most once a day; takes a few minutes when it does).
  async kickDesk() {
    try { const r = await fetch('/api/research', { cache: 'no-store' }); return (await r.json()).ran === true; }
    catch (e) { return false; }
  },
  // Privacy-friendly visit counting for Agent Snoopy: the page path, the referring site's domain and phone or
  // desktop. No cookies, no IP addresses, nothing that identifies a person.
  view(path) {
    try {
      let ref = '';
      try { const h = new URL(document.referrer).hostname; if (h && h !== location.hostname) ref = h.replace(/^www\./, ''); } catch (e) { /* no referrer */ }
      fetch(`${this.api}/rpc/jn_view`, { method: 'POST', keepalive: true, headers: { apikey: this.key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_path: (path || location.pathname).slice(0, 100), p_ref: ref.slice(0, 80), p_mobile: matchMedia('(pointer: coarse)').matches }) }).catch(() => {});
    } catch (e) { /* counting is optional */ }
  },
  event(name) { this.view('event:' + String(name).slice(0, 60)); },
  // Wake the day crew; the server runs at most a couple of due agents per visit.
  kickCrew() { try { fetch('/api/crew', { cache: 'no-store', keepalive: true }).catch(() => {}); } catch (e) { /* optional */ } },
  async rpc(fn, body) {
    const r = await fetch(`${this.api}/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: this.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }
};

if (!/^\/admin/.test(location.pathname)) { JN.view(); setTimeout(() => JN.kickCrew(), 5000); }

// music that carries on across the site (see /assets/player.js)
if (!/^\/admin/.test(location.pathname)) { const ps = document.createElement('script'); ps.src = '/assets/player.js?v=5'; ps.defer = true; document.head.appendChild(ps); }

// The switch (as on the front page): while music is playing (this page open over the front page's player) the site is
// James Normal and the menu shows Music, Agents and Bar; otherwise, or opened on its own, it is James Norman and the menu
// shows the Blog. Home and About are always there. A few seconds' grace, so a gap between tracks doesn't flicker it.
(() => {
  if (/^\/admin/.test(location.pathname)) return;
  const MUSIC = ['/music/', '/night-shift/', '/bar/'], WORK = ['/security/', '/blog/'];
  const playing = () => { try { return !!(window.parent !== window && window.parent.JN_BEAT && window.parent.JN_BEAT().playing); } catch (e) { return false; } };
  let on = null, offSince = 0;
  const apply = v => {
    on = v;
    document.querySelectorAll('.nav a[href]').forEach(a => { const h = a.getAttribute('href'), item = a.closest('li') || a; item.style.display = (v ? WORK : MUSIC).includes(h) ? 'none' : ''; });
    document.querySelectorAll('.nav .home').forEach(a => { a.textContent = v ? 'James Normal' : 'James Norman'; });
  };
  const tick = () => {
    if (playing()) { offSince = 0; if (on !== true) apply(true); }
    else if (on !== false) { if (on === null) apply(false); else if (!offSince) offSince = Date.now(); else if (Date.now() - offSince > 4000) apply(false); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tick); else tick();
  setInterval(tick, 500);
})();
