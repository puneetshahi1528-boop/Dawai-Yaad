import { Router } from 'express';
import { sseManager } from '../sse.js';

const router = Router();

router.get('/elders/:elderId/events', (req, res) => {
  const elderId = Number(req.params.elderId);

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ elderId })}\n\n`);
  sseManager.addClient(elderId, res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 30000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseManager.removeClient(elderId, res);
  });
});

export default router;
