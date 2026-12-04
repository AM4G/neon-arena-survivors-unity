# Turning on the global leaderboard (2 minutes)

The game ships with a working **offline** leaderboard: 20 rival "ghosts" with
fixed scores per stage plus your own best run. Nothing breaks without a backend.

To make it **global**, deploy any tiny REST endpoint with these two routes:

```
POST {CLOUD_URL}/scores          body: {"name":"YOU","score":15230,"stage":3}
GET  {CLOUD_URL}/scores?stage=3&limit=20   ->  [{"name":"Nyx","score":21004}, ...]
```

Then set one constant in `src/ui.js` and rebuild:

```js
const CLOUD_URL = 'https://your-endpoint.example.com';
```

---

## Option A — Cloudflare Worker (free tier)

```js
// worker.js  — KV namespace binding: SCORES
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'content-type',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS'
    };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });

    if (req.method === 'POST') {
      const { name, score, stage } = await req.json();
      const key = `s${stage}`;
      const list = JSON.parse(await env.SCORES.get(key) || '[]');
      list.push({ name: String(name).slice(0, 14), score: Number(score) | 0 });
      list.sort((a, b) => b.score - a.score);
      await env.SCORES.put(key, JSON.stringify(list.slice(0, 100)));
      return new Response('ok', { headers: cors });
    }

    const stage = url.searchParams.get('stage') || '1';
    const list = JSON.parse(await env.SCORES.get(`s${stage}`) || '[]');
    return new Response(JSON.stringify(list.slice(0, 20)), {
      headers: { ...cors, 'content-type': 'application/json' }
    });
  }
};
```

Deploy: `npx wrangler kv:namespace create SCORES` → `npx wrangler deploy`.

## Option B — Supabase (free tier)

```sql
create table scores (
  id bigserial primary key,
  name text not null,
  score int not null,
  stage int not null,
  created_at timestamptz default now()
);
alter table scores enable row level security;
create policy "read" on scores for select using (true);
create policy "insert" on scores for insert with check (true);
```

Supabase's auto-generated REST API is *not* shaped like the two routes above, so
either (a) wrap it in a small Edge Function, or (b) adapt `Cloud.submit/top`
in `src/ui.js` to call `/rest/v1/scores` directly with your anon key. Both are
~10 lines.

---

## Anticheat note

Client-submitted scores are always spoofable. For a public board add:
- a server-side plausibility check (`score < kills * 50 + time * 100`),
- rate limiting per device id,
- or sign runs with a per-run nonce issued by the server.

The current implementation is honest about being casual/friendly.
