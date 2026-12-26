// The browser's way to the site's database: /api/db/<table>?… reads, POST /api/db/rpc/<function> calls (vercel.json sends both here).
// Only what is listed below gets through. The functions that change anything check the admin password themselves; the ones only the
// server may use (they need the shift token) are deliberately not on the list.
import { dbFetch } from '../lib/db.js';

const TABLES = new Set(['jn_blog', 'jn_catalogue', 'jn_crew', 'jn_desk', 'jn_idea_reviews', 'jn_night_shift', 'jn_scores', 'jn_site_settings']);
const CALLS = new Set(['jn_view', 'jn_vote', 'jn_answer', 'jn_listen', 'jn_contact',
  'jn_admin_login', 'jn_catalogue_remove', 'jn_messages', 'jn_review_idea', 'jn_set_budget', 'jn_set_stickmen', 'jn_set_track', 'jn_set_track_notes', 'jn_usage_report']);
const MAX_ROWS = 1000, BIG = new Set(['jn_night_shift', 'jn_crew']);     // the two tables with long rows give 100 unless asked

export function route(url) {                                    // the address as asked for, or as vercel.json rewrites it (/api/db?path=…)
  const u = new URL(url, 'http://site'), params = u.searchParams;
  const path = (params.get('path') || u.pathname.replace(/^\/api\/db\/?/, '')).replace(/^\/|\/$/g, '');
  params.delete('path');
  const fresh = params.has('fresh'); params.delete('fresh');    // the admin page asks for the latest, not the copy kept for visitors
  // keep only what a query is made of: select, order, limit, offset and filters like “key=eq.now_playing”. Anything else on the address (tracking
  // tags, Vercel's own share marks) would be taken for a column name and refused.
  for (const [k, v] of [...params]) if (!/^(select|order|limit|offset)$/.test(k) && !(/^[a-z][a-z_]*$/.test(k) && /^(not\.)?(eq|neq|gt|gte|lt|lte|in|is|like|ilike)\./.test(v))) params.delete(k);
  return { path, params, fresh };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const { path, params, fresh } = route(req.url);
  const origin = req.headers.origin;
  if (origin) { let host = ''; try { host = new URL(origin).host; } catch (e) { /* not an address */ } if (host !== req.headers.host) return res.status(403).json({ error: 'Not from here' }); }
  try {
    if (req.method === 'GET') {
      if (!TABLES.has(path)) return res.status(404).json({ error: 'No such table' });
      const limit = Number(params.get('limit')) || (BIG.has(path) ? 100 : MAX_ROWS); params.set('limit', String(Math.min(Math.max(1, Math.floor(limit)), MAX_ROWS)));
      const r = await dbFetch(`${path}?${params}`), text = await r.text();
      if (!r.ok) return res.status(r.status >= 500 || r.status === 401 || r.status === 403 ? 503 : 400).json({ error: 'Database ' + r.status });
      if (!fresh) res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=30');      // one answer does for everybody for half a minute
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      return res.status(200).send(text);
    }
    if (req.method === 'POST') {
      const fn = path.startsWith('rpc/') ? path.slice(4) : '';
      if (!CALLS.has(fn)) return res.status(404).json({ error: 'No such call' });
      const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
      const r = await dbFetch(`rpc/${fn}`, body), text = await r.text();
      if (!r.ok) return res.status(r.status >= 500 || r.status === 401 || r.status === 403 ? 503 : 400).json({ error: 'Database ' + r.status });
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      return res.status(200).send(text || 'null');
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'GET or POST' });
  } catch (e) { return res.status(503).json({ error: 'Database unavailable' }); }
}
