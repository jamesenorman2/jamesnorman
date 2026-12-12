/* Track notes, shared by the homepage, the Music page, the Bar and the behind-the-track pages.
   James writes them on the admin page (Music > Track notes); they live in jn_site_settings under "track_notes":
     { tracks: { "<soundcloud url>": { bpm, key, story, made, drink } }, vip: "<soundcloud url>" }
   Every track also gets a drink to go with it: the one James chose, or one picked from its title (always the same one). */
(() => {
  const API = 'https://ynhyylnsbvmdasyyalcg.supabase.co/rest/v1', KEY = 'sb_publishable_hc4qj9_jLSC388ntEKhaLA_RBlGvA1v';
  const DRINKS = [["negroni","Negroni"],["old-fashioned","Old Fashioned"],["espresso-martini","Espresso Martini"],["margarita","Margarita"],["daiquiri","Daiquiri"],["mojito","Mojito"],["dark-n-stormy","Dark ’n’ Stormy"],["moscow-mule","Moscow Mule"],["paloma","Paloma"],["aperol-spritz","Aperol Spritz"],["pornstar-martini","Pornstar Martini"],["cosmopolitan","Cosmopolitan"],["french-75","French 75"],["manhattan","Manhattan"],["boulevardier","Boulevardier"],["last-word","Last Word"],["paper-plane","Paper Plane"],["penicillin","Penicillin"],["bramble","Bramble"],["gin-basil-smash","Gin Basil Smash"],["mai-tai","Mai Tai"],["zombie","Zombie"],["jungle-bird","Jungle Bird"],["tommys-margarita","Tommy’s Margarita"],["sazerac","Sazerac"],["vesper","Vesper"],["corpse-reviver-no-2","Corpse Reviver No. 2"],["clover-club","Clover Club"],["gimlet","Gimlet"],["tom-collins","Tom Collins"],["cuba-libre","Cuba Libre"],["pina-colada","Piña Colada"],["hugo-spritz","Hugo Spritz"],["americano","Americano"],["white-russian","White Russian"],["irish-coffee","Irish Coffee"],["hot-toddy","Hot Toddy"],["bees-knees","Bee’s Knees"],["southside","Southside"],["aviation-cocktail","Aviation"],["naked-and-famous","Naked and Famous"],["gold-rush","Gold Rush"],["el-diablo","El Diablo"],["vieux-carre","Vieux Carré"],["virgin-pornstar-martini","Virgin Pornstar Martini"],["arnold-palmer","Arnold Palmer"]];
  const clean = u => String(u || '').split('?')[0].replace(/\/$/, '');
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  let cache = null;
  const notes = () => cache || (cache = fetch(`${API}/jn_site_settings?key=eq.track_notes&select=value`, { headers: { apikey: KEY } })
    .then(r => r.ok ? r.json() : []).then(rows => { const v = (rows[0] && rows[0].value) || {}; const tracks = {}; for (const [u, n] of Object.entries(v.tracks || {})) tracks[clean(u)] = n || {}; return { tracks, vip: v.vip ? clean(v.vip) : '' }; })
    .catch(() => ({ tracks: {}, vip: '' })));
  const titleCase = s => s.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  window.JN_TRACKS = {
    DRINKS, clean, notes,
    async note(url) { return (await notes()).tracks[clean(url)] || null; },
    // the drink that goes with a track: James's pick if he made one, otherwise one chosen from its address, always the same
    pairing(url, note) {
      const want = note && note.drink && DRINKS.find(d => d[0] === note.drink || d[1].toLowerCase() === String(note.drink).toLowerCase());
      if (want) return { id: want[0], title: want[1] };
      if (note && note.drink) return { id: '', title: String(note.drink).slice(0, 60) };
      const d = DRINKS[hash(clean(url)) % DRINKS.length]; return { id: d[0], title: d[1] };
    },
    // /music/track/?t=<the track's part of the SoundCloud address>
    page: url => '/music/track/?t=' + encodeURIComponent(clean(url).split('/').pop()),
    nameFromUrl: url => titleCase(clean(url).split('/').pop() || '')
  };
})();
