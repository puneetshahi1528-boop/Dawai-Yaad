import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/index.js';

const router = Router();

const createElderSchema = z.object({
  name: z.string().min(1),
  language: z.enum(['hi', 'en']).default('hi'),
  address_term: z.string().min(1).default('Dadaji'),
});

router.get('/elders', (_req, res) => {
  try {
    const db = getDb();
    const elders = db.prepare('SELECT * FROM elder ORDER BY id ASC').all();
    res.json(elders);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get('/elders/by-token/:token', (req, res) => {
  try {
    const db = getDb();
    const elder = db.prepare('SELECT * FROM elder WHERE token = ?').get(req.params.token) as any;
    if (!elder) {
      return res.status(404).json({ error: 'Elder not found' });
    }

    const medicines = db
      .prepare("SELECT * FROM medicine WHERE elder_id = ? AND status = 'active' ORDER BY id ASC")
      .all(elder.id);

    const today = new Date().toISOString().split('T')[0];
    const doses = db
      .prepare(
        `SELECT d.*, m.name as medicine_name, m.strength, m.dose, m.food_rule, m.pill_look_hi, m.pill_look_en
         FROM dose_event d
         JOIN medicine m ON d.medicine_id = m.id
         WHERE d.elder_id = ? AND d.date = ?
         ORDER BY d.slot ASC, d.id ASC`
      )
      .all(elder.id, today);

    const privacy = db
      .prepare('SELECT * FROM privacy_setting WHERE elder_id = ?')
      .get(elder.id);

    res.json({ elder, medicines, doses, privacy });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post('/elders', (req, res) => {
  try {
    const parsed = createElderSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.flatten() });
    }
    const db = getDb();
    const token = `${parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${uuidv4().slice(0, 6)}`;

    const result = db
      .prepare('INSERT INTO elder (token, name, language, address_term) VALUES (?, ?, ?, ?)')
      .run(token, parsed.data.name, parsed.data.language, parsed.data.address_term);

    const elderId = result.lastInsertRowid as number;

    // Default alert rules & privacy setting
    db.prepare('INSERT INTO alert_rule (elder_id, type, threshold, enabled) VALUES (?, ?, ?, ?)').run(
      elderId, 'consecutive_missed', 2, 1
    );
    db.prepare('INSERT INTO alert_rule (elder_id, type, threshold, enabled) VALUES (?, ?, ?, ?)').run(
      elderId, 'any_symptom', 1, 1
    );
    db.prepare('INSERT INTO privacy_setting (elder_id, family_can_read_transcripts) VALUES (?, ?)').run(
      elderId, 1
    );

    const elder = db.prepare('SELECT * FROM elder WHERE id = ?').get(elderId);
    res.status(201).json(elder);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
