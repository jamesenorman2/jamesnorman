/* The front page's now-playing line, in the quiet line under the waveform: BPM and key (from James's track notes), the drink that goes
   with it (a link into the Bar), how many people are listening right now, and the story behind the track if there is one.
   The listener count: while music plays, this browser says so every 30 seconds under a random id kept for this visit only
   (no cookies, nothing that identifies anyone); the count is everyone who said so in the last 75 seconds. */
(() => {
  const now = () => { try { return window.JN_NOW ? window.JN_NOW() : null; } catch (e) { return null; } };
  const css = document.createElement('style');
  css.textContent = `
    .nowmeta{display:flex;align-items:center;gap:0 1.6rem;white-space:nowrap;font-size:.6rem;letter-spacing:.22em;text-transform:uppercase;color:#8a8a8a;
      opacity:0;transition:opacity .8s;pointer-events:auto}
    .nowmeta.on{opacity:1}
    .nowmeta a{color:#bdbdbd;text-decoration:none;border-bottom:1px solid transparent;transition:color .3s,border-color .3s}
    .nowmeta a:hover,.nowmeta a:focus-visible{color:#fff;border-color:#fff}
    .nowmeta .crowd i{display:inline-block;width:5px;height:5px;border-radius:50%;background:#4ade80;margin-right:.45rem;vertical-align:1px;animation:nmPulse 1.6s ease-in-out infinite}
    @keyframes nmPulse{50%{opacity:.25}}
    body.shell-on .nowmeta{display:none}
    body.ui-hidden .nowmeta,body.tv .nowmeta{display:none}
    @media(max-width:700px){.nowmeta{gap:0 1rem;letter-spacing:.14em}.nowmeta .num,.nowmeta .solo{display:none}}   /* phones: one short line, so only the drink, the story and other people */`;
  document.head.appendChild(css);

  let el = null, key = '', crowd = 0, line = '';
  const mount = () => {
    const t = document.getElementById('now'); if (!t) return false;
    el = document.createElement('div'); el.className = 'nowmeta'; el.id = 'nowMeta'; el.setAttribute('aria-live', 'polite');
    (document.getElementById('clock') || t).insertAdjacentElement('afterend', el); return true;
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  async function describe(url) {
    if (!window.JN_TRACKS) return '';
    const n = await JN_TRACKS.note(url), d = JN_TRACKS.pairing(url, n), bits = [];
    if (n && n.bpm) bits.push(`<span class="num">${esc(n.bpm)} BPM</span>`);
    if (n && n.key) bits.push(`<span class="num">${esc(n.key)}</span>`);
    bits.push(d.id ? `<a href="/bar/#${esc(d.id)}" title="Make it in the Bar">Goes with a ${esc(d.title)}</a>` : `<span>Goes with ${esc(d.title)}</span>`);
    if (n && (n.story || n.made)) bits.push(`<a href="${esc(JN_TRACKS.page(url))}">Behind the track &rarr;</a>`);
    return bits.join('');
  }
  const paint = () => {
    if (!el) return;
    const c = crowd > 1 ? `<span class="crowd" title="People with the music playing on this site right now"><i></i>${crowd} on the dancefloor</span>` : crowd === 1 ? `<span class="crowd solo" title="People with the music playing on this site right now"><i></i>Just you on the dancefloor</span>` : '';
    el.innerHTML = line + c;
  };

  // the listener heartbeat
  let id = ''; try { id = sessionStorage.getItem('jn-listener') || ''; } catch (e) { /* private mode */ }
  if (!/^[a-z0-9]{8,32}$/.test(id)) { id = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join(''); try { sessionStorage.setItem('jn-listener', id); } catch (e) { /* fine */ } }
  let lastBeat = 0, wasOn = false;
  const beat = on => { if (!window.JN || !JN.rpc) return; lastBeat = Date.now(); JN.rpc('jn_listen', { p_id: id, p_on: on }).then(n => { crowd = on ? Math.max(1, +n || 0) : 0; paint(); }).catch(() => {}); };
  addEventListener('pagehide', () => { if (wasOn && window.JN) try { fetch(`${JN.api}/rpc/jn_listen`, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id: id, p_on: false }) }); } catch (e) { /* fine */ } });

  setInterval(async () => {
    if (!el && !mount()) return;
    const n = now(), on = !!(n && n.playing && n.sound);
    if (on !== wasOn) { wasOn = on; beat(on); }
    else if (on && Date.now() - lastBeat > 30000 && !document.hidden) beat(true);
    el.classList.toggle('on', on);
    if (!on) return;
    const url = window.JN_TRACKS ? JN_TRACKS.clean(n.sound.permalink_url) : '';
    if (url && url !== key) { key = url; line = ''; paint(); const l = await describe(url); if (key === url) { line = l; paint(); } }
  }, 1000);
})();
