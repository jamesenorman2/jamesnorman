// Sign in to the admin page with Google instead of typing the password.
//
//   POST { token, nonce } -> checks the sign-in token Google gave the page and, only for the admin email, returns the admin password for
//                            the page to use in memory, exactly as if it had been typed
//
// Needs two environment variables on Vercel: ADMIN_EMAIL (the address allowed in) and ADMIN_PASSWORD (the admin password the page already
// uses). In Google Cloud, https://www.jamesnorman.co.uk/admin/ must be on the client's list of redirect addresses; until it is, the page
// keeps the button hidden (GOOGLE_ON in admin/index.html).
import { timingSafeEqual } from 'node:crypto';

export const CLIENT_ID = '600756246926-n3tle3lg4o8fnn8aeb2uiod1ko6edqvl.apps.googleusercontent.com';   // public, the same one the other apps use
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };

// what Google says the token is, checked: made for this site, by Google, still in date, for a confirmed address, and for this very sign-in
export function allowed(claims, admin, nonce, now = Date.now()) {
  return !!claims && claims.aud === CLIENT_ID && /^(https:\/\/)?accounts\.google\.com$/.test(claims.iss || '') && Number(claims.exp) * 1000 > now
    && String(claims.email_verified) === 'true' && !!nonce && same(claims.nonce || '', nonce) && same(String(claims.email || '').toLowerCase(), admin);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false }); }
  const admin = (process.env.ADMIN_EMAIL || '').trim().toLowerCase(), pw = process.env.ADMIN_PASSWORD || '';
  if (!admin || !pw) return res.status(503).json({ ok: false, error: 'Google sign-in is not set up yet (ADMIN_EMAIL and ADMIN_PASSWORD on Vercel).' });
  const { token, nonce } = req.body || {};
  if (typeof token !== 'string' || !token || typeof nonce !== 'string') return res.status(400).json({ ok: false });
  try {
    const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token), { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return res.status(401).json({ ok: false, error: 'That sign-in has expired. Try again.' });
    if (allowed(await r.json(), admin, nonce)) return res.status(200).json({ ok: true, password: pw });
    return res.status(403).json({ ok: false, error: 'That account is not allowed in.' });
  } catch (e) { return res.status(503).json({ ok: false, error: 'Couldn’t reach Google.' }); }
}
