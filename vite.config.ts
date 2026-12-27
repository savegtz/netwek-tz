import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, Plugin } from 'vite';
import dotenv from 'dotenv';
import dns from 'node:dns';
import { handleAiChatRequest, MAX_REQUEST_BODY_BYTES } from './server/aiHandler';

// Ensure IPv4 is resolved first to prevent IPv6 blackhole timeouts in container environments
try {
  dns.setDefaultResultOrder('ipv4first');
} catch {
  // Ignore on runtimes that disallow changing DNS result order
}

dotenv.config();

function aiApiPlugin(): Plugin {
  return {
    name: 'ai-api-plugin',
    configureServer(server) {
      server.middlewares.use('/api/ai/chat', (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('X-Content-Type-Options', 'nosniff');

        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        let body = '';
        let byteLength = 0;
        let aborted = false;

        req.on('data', (chunk: Buffer | string) => {
          if (aborted) return;
          byteLength += typeof chunk === 'string' ? Buffer.byteLength(chunk) : chunk.length;
          if (byteLength > MAX_REQUEST_BODY_BYTES) {
            aborted = true;
            res.statusCode = 413;
            res.end(JSON.stringify({ error: 'Payload too large' }));
            req.destroy();
            return;
          }
          body += chunk;
        });

        req.on('end', async () => {
          if (aborted) return;
          try {
            const parsed = JSON.parse(body || '{}');
            const result = await handleAiChatRequest(parsed);
            res.statusCode = result.status;
            res.end(JSON.stringify(result.payload));
          } catch {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Invalid JSON payload' }));
          }
        });
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), aiApiPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
