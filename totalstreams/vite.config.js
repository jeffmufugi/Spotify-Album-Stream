import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import handler from './api/[route].js';

// Saved answers, so reloading pages while testing doesn't use up RapidAPI requests.
const CACHE = new URL('./node_modules/.cache/api/', import.meta.url);
const CACHE_FOR = 7 * 24 * 60 * 60 * 1000;

// Serves /api/* during `npm run dev`, the way Vercel does in production.
const devApi = {
  name: 'dev-api',
  configureServer(server) {
    server.middlewares.use('/api', async (req, res) => {
      const saved = new URL(`${createHash('sha1').update(req.url).digest('hex')}.json`, CACHE);
      try {
        if (Date.now() - (await stat(saved)).mtimeMs < CACHE_FOR) {
          const body = await readFile(saved);
          res.setHeader('Content-Type', 'application/json');
          return res.end(body);
        }
      } catch {
        // Not saved yet
      }

      const url = new URL(req.url, 'http://localhost');
      req.query = { ...Object.fromEntries(url.searchParams), route: url.pathname.slice(1) };
      res.status = (code) => {
        res.statusCode = code;
        return res;
      };
      res.json = (body) => {
        res.setHeader('Content-Type', 'application/json');
        const text = JSON.stringify(body);
        res.end(text);
        if (res.statusCode === 200) {
          mkdir(CACHE, { recursive: true }).then(() => writeFile(saved, text)).catch(console.warn);
        }
      };
      handler(req, res);
    });
  },
};

export default defineConfig(({ mode }) => {
  const { RAPIDAPI_KEY } = loadEnv(mode, process.cwd(), 'RAPIDAPI_');
  if (RAPIDAPI_KEY) process.env.RAPIDAPI_KEY = RAPIDAPI_KEY;
  return { plugins: [react(), devApi] };
});
