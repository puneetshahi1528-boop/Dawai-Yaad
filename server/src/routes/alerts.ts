import { Router } from 'express';
import { getDb } from '../db/index.js';
import { sseManager } from '../sse.js';

const router = Router();

router.get('/elders/:elderId/alerts', (req, res) => {
  try {
    const db = getDb();
    const alerts = db
      .prepare('SELECT * FROM alert WHERE elder_id = ? ORDER BY id DESC')
      .all(Number(req.params.elderId));
    res.json(alerts);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get('/elders/:elderId/alert-rules', (req, res) => {
  try {
    const db = getDb();
    const rules = db
      .prepare('SELECT * FROM alert_rule WHERE elder_id = ? ORDER BY id ASC')
      .all(Number(req.params.elderId));
    res.json(rules);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.put('/elders/:elderId/alert-rules', (req, res) => {
  try {
    const db = getDb();
    const elderId = Number(req.params.elderId);
    const { rules } = req.body as { rules: Array<{ id: number; threshold: number; enabled: boolean | number }> };

    for (const r of rules) {
      db.prepare('UPDATE alert_rule SET threshold = ?, enabled = ? WHERE id = ? AND elder_id = ?').run(
        r.threshold,
        r.enabled ? 1 : 0,
        r.id,
        elderId
      );
    }

    const updated = db.prepare('SELECT * FROM alert_rule WHERE elder_id = ? ORDER BY id ASC').all(elderId);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.put('/alerts/:id/ack', (req, res) => {
  try {
    const db = getDb();
    const id = Number(req.params.id);
    db.prepare('UPDATE alert SET acknowledged = 1 WHERE id = ?').run(id);
    const alert = db.prepare('SELECT * FROM alert WHERE id = ?').get(id) as any;
    if (alert) {
      sseManager.emit(alert.elder_id, 'alert', alert);
    }
    res.json(alert);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
