import { Router } from 'express';
import { getAdapterInfo } from '../adapters/index.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    adapters: getAdapterInfo(),
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

export default router;
