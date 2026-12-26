// The site's database (Postgres on Neon, set up by db/2026-12-26-neon-setup.sql), used by every server function.
//
// There is no password anywhere: Vercel gives each running function a short-lived token that says which project it belongs to, and the
// database only answers tokens from this project. Pages in the browser go through /api/db (api/db.js), which passes on a short list of
// reads and calls.
import { getVercelOidcToken } from '@vercel/oidc';

export const DB_API = process.env.SITE_DB_URL || 'https://ep-shy-dream-bjqg3pgl.apirest.c-3.eu-west-2.aws.neon.tech/neondb/rest/v1';

export async function dbFetch(path, body, ms = 10000) {
  const token = await getVercelOidcToken();
  return fetch(`${DB_API}/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(ms)
  });
}

// db('jn_blog?select=id,title') reads rows; db('rpc/jn_post_shift', { … }) calls a function
export async function db(path, body, ms) {
  const r = await dbFetch(path, body, ms);
  if (!r.ok) throw new Error(`Database ${r.status}`);
  const text = await r.text();
  return text ? JSON.parse(text) : null;
}
