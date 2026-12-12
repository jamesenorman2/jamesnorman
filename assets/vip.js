/* The VIP room: type the Konami code on the front page (↑ ↑ ↓ ↓ ← → ← → B A).
   A velvet rope unhooks, the bouncer waves you in, the lights go gold for half a minute, and if James has picked a VIP track
   on the admin page (Music > Track notes) it starts playing. */
(() => {
  const css = document.createElement('style');
  css.textContent = `
    .vip{position:fixed;inset:0;z-index:60;pointer-events:none;background:radial-gradient(ellipse at center,rgba(0,0,0,.92) 30%,rgba(0,0,0,.6) 75%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.2rem}
    .vip svg{width:min(560px,86vw);overflow:visible}
    .vip .rope{stroke:#b3123b;stroke-width:5;fill:none;stroke-linecap:round;transition:transform 1.1s cubic-bezier(.5,0,.3,1.4);transform-origin:70px 60px}
    .vip.open .rope{transform:rotate(78deg)}
    .vip .post{stroke:#d4af37;stroke-width:3;fill:none}
    .vip .word{font-family:'Syne',sans-serif;font-weight:600;font-size:clamp(2.4rem,9vw,6rem);letter-spacing:.3em;color:#d4af37;opacity:0;transform:scale(.9);
      transition:opacity .8s .5s,transform 1.4s .5s;text-shadow:0 0 30px rgba(212,175,55,.45);margin-right:-.3em}
    .vip .sub{font:300 .75rem 'IBM Plex Mono',monospace;letter-spacing:.35em;text-transform:uppercase;color:#e8d9a8;opacity:0;transition:opacity .8s 1.2s}
    .vip.open .word{opacity:1;transform:none}.vip.open .sub{opacity:1}
    .vip.out{opacity:0;transition:opacity 1.2s}
    .vipglow{position:fixed;inset:0;z-index:5;pointer-events:none;box-shadow:inset 0 0 120px 10px rgba(212,175,55,.28);opacity:0;transition:opacity 2s}
    .vipglow.on{opacity:1}
    @media (prefers-reduced-motion: reduce){.vip .rope{transition:none}}`;
  document.head.appendChild(css);
  let busy = false;
  const LINES = ['Name’s on the list. In you go.', 'Mind the rope. Enjoy the room.', 'Strictly members. And you.', 'Shoes are fine. In you go.'];
  addEventListener('konami', async () => {
    if (busy) return; busy = true;
    if (window.JN) JN.event('vip-room');
    const v = document.createElement('div'); v.className = 'vip'; v.setAttribute('role', 'status');
    v.innerHTML = `<svg viewBox="0 0 280 120" aria-hidden="true"><path class="post" d="M60 110V50M220 110V50M48 110h24M208 110h24"/><circle class="post" cx="60" cy="46" r="5"/><circle class="post" cx="220" cy="46" r="5"/><path class="rope" d="M66 60q74 46 148 0"/></svg>
      <div class="word">VIP</div><div class="sub">${LINES[Math.floor(Math.random() * LINES.length)]}</div>`;
    document.body.appendChild(v);
    const glow = document.createElement('div'); glow.className = 'vipglow'; document.body.appendChild(glow);
    requestAnimationFrame(() => requestAnimationFrame(() => { v.classList.add('open'); glow.classList.add('on'); }));
    try { if (window.JN_look) window.JN_look('colour-wash', '#d4af37'); } catch (e) { /* the lights are optional */ }
    try {
      const notes = window.JN_TRACKS ? await JN_TRACKS.notes() : null;
      if (notes && notes.vip && window.JN_PLAY) { const n = notes.tracks[notes.vip] || {}; JN_PLAY(notes.vip, n.title || JN_TRACKS.nameFromUrl(notes.vip), 'the VIP room'); }
    } catch (e) { /* carry on with whatever is playing */ }
    setTimeout(() => v.classList.add('out'), 3800);
    setTimeout(() => v.remove(), 5200);
    setTimeout(() => { glow.classList.remove('on'); setTimeout(() => { glow.remove(); busy = false; }, 2100); }, 30000);
  });
})();
