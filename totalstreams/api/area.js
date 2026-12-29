// Vercel function behind /api/area: roughly where the visitor is, which Vercel estimates from their
// connection. Only the visitor's own browser keeps the answer.
const round = (degrees) => Math.round(Number(degrees) * 10) / 10;

export default function handler(req, res) {
  if (Object.keys(req.query).length > 0) return res.status(400).json({ error: "No parameters expected" });

  const { "x-vercel-ip-city": city, "x-vercel-ip-latitude": lat, "x-vercel-ip-longitude": lon } = req.headers;
  res.setHeader("Cache-Control", "private, max-age=21600");
  if (!city || !lat || !lon) return res.status(200).json({ area: null });
  let name = city;
  try {
    name = decodeURIComponent(city);
  } catch {
    // Not encoded
  }
  return res.status(200).json({ area: { name, lat: round(lat), lon: round(lon) } });
}
