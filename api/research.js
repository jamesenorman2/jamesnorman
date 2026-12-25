// The research desk (see lib/research.js). Runs at most once a day: kicked off by blog visitors (GET),
// by the daily Vercel Cron (CRON_SECRET), or forced from the admin page (POST + password).
// Needs ANTHROPIC_API_KEY and SHIFT_TOKEN, like the Night Shift.

import { switchedOff } from '../lib/switches.js';
import { runDesk, postDue } from '../lib/research.js';
import { num } from '../lib/models.js';

const DB = 'https://ynhyylnsbvmdasyyalcg.supabase.co/rest/v1';
const DB_KEY = 'sb_publishable_hc4qj9_jLSC388ntEKhaLA_RBlGvA1v';
const EVERY_HOURS = num('DESK_EVERY_HOURS', 24);

async function db(path, body) {
  const r = await fetch(`${DB}/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { apikey: DB_KEY, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  if (!r.ok) throw new Error(`Database ${r.status}`);
  return r.json();
}

async function authorised(req) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization === `Bearer ${secret}`) return 'cron';
  if (req.method === 'POST') {
    const password = req.body && typeof req.body.password === 'string' ? req.body.password : '';
    if (password) {
      const res = await db('rpc/jn_admin_login', { p_password: password });
      if (res && res.ok) return 'admin';
    }
  }
  return null;
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ ok: false }); }
  res.setHeader('Cache-Control', 'no-store');
  if (!process.env.SHIFT_TOKEN) return res.status(500).json({ ok: false, error: 'SHIFT_TOKEN is not set' });

  let who;
  try { who = await authorised(req); } catch (e) { return res.status(503).json({ ok: false, error: 'Database unavailable' }); }
  if (who !== 'admin' && await switchedOff('desk')) return res.status(200).json({ ok: true, ran: false, off: true });      // switched off on the admin page
  if (!who) {
    if (req.method !== 'GET') return res.status(401).json({ ok: false, error: 'Not authorised' });
    try {
      if (await db('rpc/jn_claim_desk', { p_token: process.env.SHIFT_TOKEN, p_hours: EVERY_HOURS }) !== true)
        return res.status(200).json({ ok: true, ran: false });
    } catch (e) { return res.status(503).json({ ok: false, error: 'Database unavailable' }); }
    who = 'visitor';
  }

  let recent = '', withPost = true;
  try {
    const posts = await db('jn_blog?select=id,title,created_at&order=id.desc&limit=8');
    recent = posts.map(p => p.title).join(' | ');
    withPost = who === 'admin' || postDue(posts[0]);
  } catch (e) { /* first run */ }
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' });

  // GCHQ's terrorism incident round-up is weekly (Mondays, UK time, or whenever there isn't one yet);
  // the rest of the desk runs every day, with a post every 3 to 7 days. On other days the last round-up carries forward.
  let previousIncidents = [];
  try { const [last] = await db('jn_desk?select=incidents&order=id.desc&limit=1'); previousIncidents = (last && Array.isArray(last.incidents)) ? last.incidents : []; } catch (e) { /* none yet */ }
  const monday = new Date().toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'Europe/London' }) === 'Monday';
  const weekly = monday || !previousIncidents.length;

  let desk;
  try { desk = await runDesk({ today, recent, weekly, withPost, previousIncidents }); }
  catch (e) { return res.status(502).json({ ok: false, error: 'The research desk failed: ' + (e && e.status ? `API ${e.status}` : 'error') }); }
  if (!desk.ok) return res.status(200).json({ ok: false, ran: true, error: desk.error });

  try {
    const saved = await db('rpc/jn_post_desk', { p_token: process.env.SHIFT_TOKEN, p_post: desk.post, p_incidents: desk.incidents, p_briefs: desk.briefs });
    if (!saved.ok) return res.status(500).json({ ok: false, error: saved.error });
    const g = desk.grumble;
    if (withPost) await db('rpc/jn_post_crew', { p_token: process.env.SHIFT_TOKEN, p_agent: 'grumble', p_report: {
      summary: g.ok ? (g.verdict === 'hold' ? `Held today’s post: “${(desk.held || {}).title || ''}”` : `Passed today’s post with ${g.changes.length} change${g.changes.length === 1 ? '' : 's'}`) : 'Couldn’t review today',
      note: g.note, changes: g.changes, verdict: g.verdict, title: (desk.post || desk.held || {}).title || null } }).catch(() => null);
    return res.status(200).json({ ok: true, ran: true, trigger: who, post: saved.id, title: desk.post ? desk.post.title : null, held_by_grumble: !!desk.held,
      incidents: desk.incidents.length, briefs: desk.briefs.length, sources_searched: desk.searched, grumble: g.note });
  } catch (e) { return res.status(503).json({ ok: false, error: 'Could not save' }); }
}
