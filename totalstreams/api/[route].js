// Vercel function behind /api/*. It keeps the RapidAPI key on the server:
// set RAPIDAPI_KEY in Vercel's environment variables (or .env.local for `npm run dev`).
const HOST = "spotify23.p.rapidapi.com";

const playlist = (id) => () => ["playlist_tracks", { id, offset: "0", limit: "100" }];

const routes = {
  topalbums: playlist("37i9dQZEVXbKCOlAmDpukL"),
  topsongs: playlist("37i9dQZEVXbMDoHDwVN2tF"),
  newmusic: playlist("37i9dQZF1DWXJfnUiYjUKT"),
  artistoverview: ({ id }) => id && ["artist_overview", { id }],
  artistalbum: ({ id }) => id && ["artist_albums", { id, offset: "0", limit: "100" }],
  album: ({ id }) => id && ["album_tracks", { id, offset: "0", limit: "300" }],
  albummeta: ({ id }) => id && ["album_metadata", { id }],
  search: ({ q }) =>
    q && [
      "search",
      {
        q: String(q).toLowerCase(),
        type: "albums, artists",
        offset: "0",
        limit: "20",
        numberOfTopResults: "20",
      },
    ],
};

export default async function handler(req, res) {
  const { route, ...query } = req.query;
  if (!Object.hasOwn(routes, route)) {
    return res.status(404).json({ error: "Not found" });
  }

  const target = routes[route](query);
  if (!target) {
    return res.status(400).json({ error: route === "search" ? "q is required" : "id is required" });
  }

  const key = process.env.RAPIDAPI_KEY;
  if (!key) {
    console.error("RAPIDAPI_KEY is not set");
    return res.status(500).json({ error: "Server is not configured" });
  }

  const [endpoint, params] = target;
  try {
    const upstream = await fetch(`https://${HOST}/${endpoint}/?${new URLSearchParams(params)}`, {
      headers: { "x-rapidapi-key": key, "x-rapidapi-host": HOST },
      signal: AbortSignal.timeout(9000),
    });
    if (!upstream.ok) throw new Error(`RapidAPI answered ${upstream.status}`);
    const data = await upstream.json();

    // Let Vercel reuse each answer for an hour, so visitors share RapidAPI calls.
    res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    return res.status(200).json(data);
  } catch (error) {
    console.error(`${endpoint}: ${error.message}`);
    return res.status(502).json({ error: "Failed to fetch data" });
  }
}
