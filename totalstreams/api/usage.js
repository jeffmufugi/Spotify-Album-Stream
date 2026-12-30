import { getCache } from "@vercel/functions";

// How many Spotify lookups are left this month, for the admin page only. The database says whether whoever
// is asking is an admin. Both values are public by design (see .env.production).
const ADDRESS = process.env.VITE_SUPABASE_URL ?? "https://muuwdqzzzpakmtsrgtjr.supabase.co";
const KEY = process.env.VITE_SUPABASE_KEY ?? "sb_publishable_ikFUO5p0cKTdb3IgWSVQJw_I4CPkWOl";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const { authorization } = req.headers;
  if (Object.keys(req.query ?? {}).length > 0) return res.status(400).json({ error: "Unexpected parameter" });
  if (!/^Bearer [\w.-]{20,4000}$/.test(authorization ?? "")) return res.status(401).json({ error: "Sign in first" });
  try {
    const answer = await fetch(`${ADDRESS}/rest/v1/rpc/is_admin`, {
      method: "POST",
      headers: { apikey: KEY, authorization, "Content-Type": "application/json" },
      body: "{}",
      signal: AbortSignal.timeout(6000),
    });
    if (!answer.ok || (await answer.json()) !== true) return res.status(403).json({ error: "Admins only" });
    return res.status(200).json({ lookups: (await getCache().get("lookups").catch(() => null)) ?? null });
  } catch (error) {
    console.error(`usage: ${error.message}`);
    return res.status(502).json({ error: "Couldn't check" });
  }
}
