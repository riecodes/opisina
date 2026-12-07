import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { demoSessions } from './server/demo.mjs';

// `npm run dev` serves the made-up demo sessions, so work on the page never shows real ones.
const demoEvents = (): Plugin => ({
  name: 'opisina-demo-events',
  configureServer(server) {
    server.middlewares.use('/events', (req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
      const send = () => res.write(`data: ${JSON.stringify({ demo: true, staff: 8, sessions: demoSessions() })}\n\n`);
      send();
      const timer = setInterval(send, 1000);
      req.on('close', () => clearInterval(timer));
    });
  },
});

export default defineConfig({
  plugins: [react(), demoEvents()],
  build: {
    // dist/ is committed so `npx github:riecodes/opisina` runs with no install and no build.
    // Fixed names keep those commits small.
    rollupOptions: {
      output: {
        entryFileNames: 'assets/app.js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
    chunkSizeWarningLimit: 1500,
  },
});
