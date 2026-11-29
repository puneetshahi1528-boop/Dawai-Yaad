import { Router } from 'express';
import { getDb } from '../db/index.js';

const router = Router();

router.get('/elders/:elderId/interactions', (req, res) => {
  try {
    const db = getDb();
    const elderId = Number(req.params.elderId);
    const privacy = db
      .prepare('SELECT family_can_read_transcripts FROM privacy_setting WHERE elder_id = ?')
      .get(elderId) as { family_can_read_transcripts: number } | undefined;

    if (privacy && privacy.family_can_read_transcripts === 0) {
      return res.json({ allowed: false, interactions: [] });
    }

    const interactions = db
      .prepare('SELECT * FROM interaction WHERE elder_id = ? ORDER BY id DESC LIMIT 50')
      .all(elderId);
    res.json({ allowed: true, interactions });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
