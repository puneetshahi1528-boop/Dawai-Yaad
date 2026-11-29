import { Router } from 'express';
import { getDb } from '../db/index.js';

const router = Router();

router.get('/elders/:elderId/notifications', (req, res) => {
  try {
    const db = getDb();
    const notifications = db
      .prepare('SELECT * FROM notification_log WHERE elder_id = ? ORDER BY id DESC LIMIT 50')
      .all(Number(req.params.elderId));
    res.json(notifications);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
