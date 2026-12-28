import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import handler from './api/[route].js';

// Serves /api/* during `npm run dev`, the way Vercel does in production.
const devApi = {
  name: 'dev-api',
  configureServer(server) {
    server.middlewares.use('/api', (req, res) => {
      const url = new URL(req.url, 'http://localhost');
      req.query = { ...Object.fromEntries(url.searchParams), route: url.pathname.slice(1) };
      res.status = (code) => {
        res.statusCode = code;
        return res;
      };
      res.json = (body) => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(body));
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
