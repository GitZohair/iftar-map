/* Live food campaigns from the LaunchGood API (https://developers.launchgood.com).
   Runs on the server so the client secret never reaches the browser.
   Needs LG_CLIENT_ID and LG_CLIENT_SECRET, from a LaunchGood app with the campaigns:read scope. */
const API = 'https://api2.launchgood.com';
const SHOW = 3;
let token = null, tokenEnds = 0;

async function getToken() {
  if (token && Date.now() < tokenEnds) return token;
  const basic = Buffer.from(`${process.env.LG_CLIENT_ID}:${process.env.LG_CLIENT_SECRET}`).toString('base64');
  const r = await fetch(`${API}/oauth/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${basic}` },
    body: new URLSearchParams({ grant_type: 'client_credentials', scope: 'campaigns:read' }),
    signal: AbortSignal.timeout(8000)
  });
  if (!r.ok) throw new Error(`token ${r.status}`);
  const t = await r.json();
  token = t.access_token; tokenEnds = Date.now() + Math.max(30, (t.expires_in || 900) - 60) * 1000;
  return token;
}

async function search(params, retry = true) {
  const r = await fetch(`${API}/campaigns?${new URLSearchParams({ categories: 'food-water', limit: '25', ...params })}`, {
    headers: { Authorization: `Bearer ${await getToken()}` },
    signal: AbortSignal.timeout(8000)
  });
  if (r.status === 401 && retry) { token = null; return search(params, false); }
  if (!r.ok) throw new Error(`campaigns ${r.status}`);
  return (await r.json()).data || [];
}

const running = c => c.status === 'active' && (c.daysLeft === null || c.daysLeft > 0);
const brief = c => ({
  name: c.name, url: c.url, image: c.imageUrl, by: (c.organization && c.organization.name) || c.creatorName || '',
  raised: c.raised, goal: c.goal, percent: c.fundedPercentage, donations: c.donationCount, zakatVerified: c.zakatVerified === true, country: c.country
});

module.exports = async (req, res) => {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'method_not_allowed' }); }
  if (!process.env.LG_CLIENT_ID || !process.env.LG_CLIENT_SECRET) return res.status(503).json({ error: 'not_configured' });
  const country = /^[A-Z]{2}$/.test(req.query.country || '') ? req.query.country : '';
  // iftar campaigns in this country first, then meals and food there, then iftar campaigns anywhere
  const tries = country ? [{ q: 'iftar', countries: country }, { q: 'meals', countries: country }, { q: 'food', countries: country }, { q: 'iftar' }] : [{ q: 'iftar' }, { q: 'meals' }];
  try {
    const found = new Map();
    for (const t of tries) {
      for (const c of await search(t)) if (running(c) && !found.has(c.id)) found.set(c.id, brief(c));
      if (found.size >= SHOW) break;
    }
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=900, stale-while-revalidate=3600');
    return res.status(200).json({ campaigns: [...found.values()].slice(0, SHOW) });
  } catch (e) {
    console.error('LaunchGood:', e.message);
    return res.status(502).json({ error: 'unavailable' });
  }
};
