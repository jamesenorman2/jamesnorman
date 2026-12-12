/* Party mode (/visualiser, or /?tv=1): the front page's visuals full screen on a TV or projector.
   On top of the page's own TV mode this keeps the screen awake while music plays, shows the track's name for a few seconds
   each time a new one starts, and puts a short "press to start" note up until the music is going (browsers won't play
   sound until someone presses something). */
(() => {
  if (!new URLSearchParams(location.search).has('tv')) return;
  const now = () => { try { return window.JN_NOW ? window.JN_NOW() : null; } catch (e) { return null; } };
  const css = document.createElement('style');
  css.textContent = `
    .tvcap{position:fixed;left:3rem;bottom:2.6rem;z-index:40;pointer-events:none;opacity:0;transform:translateY(8px);transition:opacity 1.2s,transform 1.2s;max-width:70vw}
    .tvcap.on{opacity:1;transform:none}
    .tvcap .who{font-size:.7rem;letter-spacing:.4em;text-transform:uppercase;color:#9a9a9a;font-family:'IBM Plex Mono',monospace}
    .tvcap .t{font-family:'Syne',sans-serif;font-weight:500;font-size:clamp(1.2rem,3vw,2.4rem);letter-spacing:.04em;color:#fff;margin-top:.3rem}
    .tvcap .m{font-size:.68rem;letter-spacing:.3em;text-transform:uppercase;color:#bdbdbd;margin-top:.5rem;font-family:'IBM Plex Mono',monospace}
    .tvgo{position:fixed;left:50%;bottom:12vh;transform:translateX(-50%);z-index:40;font:300 .75rem 'IBM Plex Mono',monospace;letter-spacing:.35em;text-transform:uppercase;color:#bdbdbd;pointer-events:none;transition:opacity .8s;text-align:center}
    .tvgo.off{opacity:0}
    @media(max-width:700px){.tvcap{left:1.2rem;bottom:1.4rem}}`;
  document.head.appendChild(css);
  const cap = document.createElement('div'); cap.className = 'tvcap'; cap.setAttribute('aria-live', 'polite');
  const go = document.createElement('div'); go.className = 'tvgo'; go.textContent = 'Press anywhere to start the party';
  const mount = () => { document.body.append(cap, go); };
  if (document.body) mount(); else addEventListener('DOMContentLoaded', mount);

  let lock = null;
  const wake = async on => {
    try {
      if (on && !lock && navigator.wakeLock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
      if (!on && lock) { await lock.release(); lock = null; }
    } catch (e) { lock = null; }
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let last = '', hideAt = 0;
  setInterval(async () => {
    const n = now(), on = !!(n && n.playing);
    go.classList.toggle('off', on);
    wake(on);
    const s = n && n.sound, url = s ? String(s.permalink_url || '').split('?')[0] : '';
    if (on && url && url !== last) {
      last = url;
      let meta = '';
      if (window.JN_TRACKS) { const note = await JN_TRACKS.note(url); meta = [note && note.bpm ? note.bpm + ' BPM' : '', note && note.key, 'Goes with a ' + JN_TRACKS.pairing(url, note).title].filter(Boolean).map(esc).join(' · '); }
      cap.innerHTML = `<div class="who">James Normal</div><div class="t">${esc(s.title || '')}</div>${meta ? `<div class="m">${meta}</div>` : ''}`;
      cap.classList.add('on'); hideAt = Date.now() + 9000;
    }
    if (hideAt && Date.now() > hideAt) { cap.classList.remove('on'); hideAt = 0; }
  }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') lock = null; });
})();
