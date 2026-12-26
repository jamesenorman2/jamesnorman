// One-off: copies the site's data from the old database (Supabase) to the new one (Neon). To be deleted once the move is done.
// It only does anything while the new database's "moving" switch is on (jn_private.moving, set by hand), it only ever adds rows that aren't
// there yet, and it answers with counts, never contents.
import { db } from '../lib/db.js';

const OLD = 'https://ynhyylnsbvmdasyyalcg.supabase.co/rest/v1/rpc/jn_export', KEY = 'sb_publishable_hc4qj9_jLSC388ntEKhaLA_RBlGvA1v';
const TABLES = ['public.jn_site_settings', 'public.jn_blog', 'public.jn_catalogue', 'public.jn_desk', 'public.jn_idea_reviews', 'public.jn_scores', 'public.jn_night_shift', 'public.jn_crew',
  'jn_private.admin', 'jn_private.shift_token', 'jn_private.ai_budget', 'jn_private.ai_usage', 'jn_private.crew_clock', 'jn_private.desk_clock', 'jn_private.shift_clock',
  'jn_private.messages', 'jn_private.quiz', 'jn_private.quiz_answers', 'jn_private.views', 'jn_private.votes'];

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const out = {};
  try {
    const open = await db('rpc/jn_import', { p_table: 'public.jn_blog', p_rows: [] });
    if (!open || !open.ok) return res.status(200).json({ ok: false, moving: false });
    for (const t of TABLES) {
      const r = await fetch(OLD, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_token: process.env.SHIFT_TOKEN, p_table: t }), signal: AbortSignal.timeout(20000) });
      const rows = r.ok ? await r.json() : null;
      if (!Array.isArray(rows)) { out[t] = `not read (${r.status})`; continue; }
      let added = 0;
      for (let i = 0; i < rows.length; i += 100) {
        const d = await db('rpc/jn_import', { p_table: t, p_rows: rows.slice(i, i + 100) }, 30000);
        if (!d || !d.ok) { added = `refused after ${added}`; break; }
        added += d.new;
      }
      out[t] = { old: rows.length, added };
    }
    return res.status(200).json({ ok: true, tables: out });
  } catch (e) { return res.status(503).json({ ok: false, error: String(e && e.message || 'error').slice(0, 120), tables: out }); }
}
