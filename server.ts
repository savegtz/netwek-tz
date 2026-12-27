import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import dns from 'node:dns';
import { handleAiChatRequest } from './server/aiHandler.ts';

// Ensure IPv4 is resolved first to prevent IPv6 blackhole timeouts in container environments
try {
  dns.setDefaultResultOrder('ipv4first');
} catch {
  // Ignore on runtimes that disallow changing DNS result order
}

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use(express.json({ limit: '100kb' }));

// Server-side AI endpoint
app.post('/api/ai/chat', async (req, res) => {
  const result = await handleAiChatRequest(req.body);
  res.status(result.status).json(result.payload);
});

// Serve frontend in production
app.use(express.static(path.join(__dirname, 'dist')));
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Zenia server running on port ${PORT}`);
});
