import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import spotify from './api/[route].js';
import news from './api/news.js';
import { sampleEvents } from './src/eventsSample.js';
import area from './api/area.js';
import artistVideos from './api/artistvideos.js';
import similar from './api/similar.js';
import trendingVideos from './api/trendingvideos.js';
import usage from './api/usage.js';
import videos from './api/videos.js';

// Saved answers, so reloading pages while testing doesn't use up RapidAPI requests.
const CACHE = new URL('./node_modules/.cache/api/', import.meta.url);
const HOUR = 60 * 60 * 1000;
const KEEP = { '/area': 0, '/usage': 0, '/news': 6 * HOUR, '/daily': 6 * HOUR, '/places': 3 * HOUR, '/events': 3 * HOUR, '/videos': HOUR, '/trendingvideos': HOUR, '/artistvideos': 24 * HOUR }; // The news allows 250 requests a day, 4 at a time

// Stands in for the news until CURRENTS_API_KEY is set. Never part of the live site.
const sampleNews = async () => {
  const { trending } = JSON.parse(await readFile(new URL('./src/charts.json', import.meta.url)));
  const stories = trending.concat(trending).map(({ image }, index) => ({
    id: String(index),
    title: `Sample headline ${index + 1}: ${index % 3 ? 'a music story goes here' : 'a longer music story goes here to see how it wraps'}`,
    description: 'Sample text. Real stories show up here once the Currents key is in .env.local.',
    url: 'https://example.com/',
    source: 'example.com',
    site: 'Example',
    image,
    published: new Date(Date.now() - (index + 0.4) * 2 * HOUR).toISOString(),
  }));
  return JSON.stringify({ stories });
};

// Serves /api/* during `npm run dev`, the way Vercel does in production.
const devApi = {
  name: 'dev-api',
  configureServer(server) {
    server.middlewares.use('/api', async (req, res) => {
      const url = new URL(req.url, 'http://localhost');
      const isNews = url.pathname === '/news';
      const own = { '/area': area, '/news': news, '/videos': videos, '/trendingvideos': trendingVideos, '/artistvideos': artistVideos, '/similar': similar, '/usage': usage }[url.pathname]; // The rest go through [route].js
      if (isNews && !process.env.CURRENTS_API_KEY) {
        res.setHeader('Content-Type', 'application/json');
        return res.end(await sampleNews());
      }
      if (url.pathname === '/events' && !process.env.TICKETMASTER_API_KEY) {
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ events: sampleEvents(url.searchParams.get('near')) }));
      }

      const saved = new URL(`${createHash('sha1').update(req.url).digest('hex')}.json`, CACHE);
      try {
        if (Date.now() - (await stat(saved)).mtimeMs < (KEEP[url.pathname] ?? 7 * 24 * HOUR)) {
          const body = await readFile(saved);
          res.setHeader('Content-Type', 'application/json');
          return res.end(body);
        }
      } catch {
        // Not saved yet
      }

      req.query = Object.fromEntries(url.searchParams);
      if (!own) req.query.route = url.pathname.slice(1);
      res.status = (code) => {
        res.statusCode = code;
        return res;
      };
      res.json = (body) => {
        res.setHeader('Content-Type', 'application/json');
        const text = JSON.stringify(body);
        res.end(text);
        if (res.statusCode === 200 && url.pathname !== '/usage') {
          mkdir(CACHE, { recursive: true }).then(() => writeFile(saved, text)).catch(console.warn);
        }
      };
      (own ?? spotify)(req, res);
    });
  },
};

export default defineConfig(({ mode }) => {
  // A key left blank earlier would otherwise win over the one now in .env.local.
  for (const name of ['RAPIDAPI_KEY', 'CURRENTS_API_KEY', 'TICKETMASTER_API_KEY']) {
    if (!process.env[name]) delete process.env[name];
  }
  Object.assign(process.env, loadEnv(mode, process.cwd(), ['RAPIDAPI_', 'CURRENTS_', 'TICKETMASTER_']));
  return { plugins: [react(), devApi] };
});
