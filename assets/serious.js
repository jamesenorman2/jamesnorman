/* The serious side's extras, on the work pages (Tools, Martyn's Law, Blog, About, Glossary, Contact):
   - a small UK threat level badge under the menu, as the agents last read it from MI5 (only when it read clearly)
   - each credential in a list of credentials explained on hover, focus or tap */
(() => {
  if (window.parent !== window && document.documentElement.classList.contains('side-m')) return;

  const css = document.createElement('style');
  css.textContent = `
    .threat{display:inline-flex;align-items:center;gap:.55rem;font-size:.62rem;letter-spacing:.28em;text-transform:uppercase;color:var(--dim,#8a8a8a);
      text-decoration:none;margin:-.6rem 0 0;transition:color .3s}
    .threat:hover,.threat:focus-visible{color:#fff}
    .threat b{font-weight:400;color:#fff;border:1px solid currentColor;padding:.1rem .45rem;letter-spacing:.22em}
    .threat b.lvl-SUBSTANTIAL{color:#ffcf5a}.threat b.lvl-SEVERE,.threat b.lvl-CRITICAL{color:#ff6b5a}.threat b.lvl-LOW,.threat b.lvl-MODERATE{color:#9be29b}
    .cred-x{display:block;max-height:0;overflow:hidden;opacity:0;color:var(--mid,#9a9a9a);font-size:.76rem;line-height:1.65;transition:max-height .35s,opacity .35s,margin .35s}
    li[data-cred]{cursor:help}
    li[data-cred]:hover .cred-x,li[data-cred]:focus .cred-x,li[data-cred].open .cred-x{max-height:12rem;opacity:1;margin-top:.4rem}
    li[data-cred]:focus{outline:none}li[data-cred]:focus-visible{outline:1px solid #fff;outline-offset:3px}
    @media print{.threat,.cred-x{display:none!important}}`;
  document.head.appendChild(css);

  // what each credential means, in plain words
  const CREDS = [
    [/^BEng/i, 'An honours degree in electrical and electronic engineering: the grounding in power, electronics and systems that electronic security (CCTV, access control, intruder detection) is built on.'],
    [/^CEng/i, 'Chartered Engineer, registered with the Engineering Council through the IET. The UK’s top engineering registration: competence assessed by peers, a code of conduct, and ongoing professional development.'],
    [/RSES/i, 'The Register of Security Engineers and Specialists is run by the Institution of Civil Engineers for the National Protective Security Authority (NPSA). Everyone on it has had their security competence independently assessed; it is often asked for on government and critical national infrastructure work. Principal Membership recognises senior, leadership-level experience.'],
    [/^MIET/i, 'Member of the Institution of Engineering and Technology, one of the world’s largest engineering institutions.'],
    [/SABRE/i, 'SABRE is the Building Research Establishment’s security assessment and certification scheme for buildings and infrastructure. Accredited Assessors carry out the assessments that lead to a SABRE rating.'],
    [/HEA 06|SQSS/i, 'BREEAM’s Hea 06 Security credit needs a Suitably Qualified Security Specialist (SQSS) to carry out a security needs assessment early in design, so the building’s security is designed in rather than bolted on.']
  ];
  const explain = () => document.querySelectorAll('.creds li').forEach(li => {
    if (li.dataset.cred) return;
    const txt = li.textContent.trim(), hit = CREDS.find(([re]) => re.test(txt));
    if (!hit) return;
    li.dataset.cred = '1'; li.tabIndex = 0; li.title = 'What this means';
    const x = document.createElement('span'); x.className = 'cred-x'; x.textContent = hit[1]; li.appendChild(x);
    li.addEventListener('click', e => { if (!e.target.closest('a')) li.classList.toggle('open'); });
  });

  const badge = () => {
    if (!window.JN || document.querySelector('.threat')) return;
    JN.get('jn_night_shift?select=intel:log->jobs->intel&order=id.desc&limit=1').then(rows => {
      const i = rows && rows[0] && rows[0].intel;
      if (!i || !i.ok || !/^(LOW|MODERATE|SUBSTANTIAL|SEVERE|CRITICAL)$/i.test(i.level || '')) return;
      const lvl = String(i.level).toUpperCase(), nav = document.querySelector('header .nav');
      if (!nav) return;
      const a = document.createElement('a');
      a.className = 'threat side-work'; a.href = '/glossary/#threat-levels';
      a.title = 'The UK national threat level from terrorism, as published by MI5. What the levels mean';
      a.innerHTML = `UK threat level <b class="lvl-${lvl}">${lvl}</b>`;
      nav.insertAdjacentElement('afterend', a);
    }).catch(() => {});
  };
  const go = () => { explain(); badge(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
