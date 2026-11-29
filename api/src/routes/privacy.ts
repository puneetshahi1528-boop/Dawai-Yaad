import { Router } from 'express';
import { getDb } from '../db/index.js';
import { sseManager } from '../sse.js';

const router = Router();

router.get('/elders/:elderId/privacy', (req, res) => {
  try {
    const db = getDb();
    const elderId = Number(req.params.elderId);
    let setting = db.prepare('SELECT * FROM privacy_setting WHERE elder_id = ?').get(elderId);
    if (!setting) {
      db.prepare('INSERT INTO privacy_setting (elder_id, family_can_read_transcripts) VALUES (?, 0)').run(elderId);
      setting = db.prepare('SELECT * FROM privacy_setting WHERE elder_id = ?').get(elderId);
    }
    res.json(setting);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.put('/elders/:elderId/privacy', (req, res) => {
  try {
    const db = getDb();
    const elderId = Number(req.params.elderId);
    const val = req.body.family_can_read_transcripts ? 1 : 0;

    const existing = db.prepare('SELECT id FROM privacy_setting WHERE elder_id = ?').get(elderId);
    if (existing) {
      db.prepare('UPDATE privacy_setting SET family_can_read_transcripts = ? WHERE elder_id = ?').run(val, elderId);
    } else {
      db.prepare('INSERT INTO privacy_setting (elder_id, family_can_read_transcripts) VALUES (?, ?)').run(elderId, val);
    }

    const updated = db.prepare('SELECT * FROM privacy_setting WHERE elder_id = ?').get(elderId);
    sseManager.emit(elderId, 'privacy_update', updated);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
