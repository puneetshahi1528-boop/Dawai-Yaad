import { Router } from 'express';
import { getDb } from '../db/index.js';
import { seedData } from '../db/seed.js';
import { sseManager } from '../sse.js';
import { generateDosesForDate } from './doses.js';

const router = Router();

router.post('/demo/fast-forward', (req, res) => {
  try {
    const db = getDb();
    const elderId = Number(req.body?.elderId) || 1;
    const today = new Date().toISOString().split('T')[0];

    generateDosesForDate(elderId, today);

    // Find next pending or snoozed dose for today
    let nextDose = db
      .prepare(
        `SELECT d.*, m.name as medicine_name, m.strength, m.dose, m.food_rule, m.pill_look_hi, m.pill_look_en
         FROM dose_event d
         JOIN medicine m ON d.medicine_id = m.id
         WHERE d.elder_id = ? AND d.date = ? AND d.status IN ('pending', 'snoozed')
         ORDER BY d.slot ASC, d.id ASC
         LIMIT 1`
      )
      .get(elderId, today) as any;

    // If all doses today are taken/missed, reset first dose to pending for demo replay
    if (!nextDose) {
      const firstDose = db
        .prepare('SELECT id FROM dose_event WHERE elder_id = ? AND date = ? ORDER BY slot ASC LIMIT 1')
        .get(elderId, today) as { id: number } | undefined;

      if (firstDose) {
        db.prepare("UPDATE dose_event SET status = 'pending', acted_at = NULL, reason = NULL WHERE id = ?").run(
          firstDose.id
        );
        nextDose = db
          .prepare(
            `SELECT d.*, m.name as medicine_name, m.strength, m.dose, m.food_rule, m.pill_look_hi, m.pill_look_en
             FROM dose_event d
             JOIN medicine m ON d.medicine_id = m.id
             WHERE d.id = ?`
          )
          .get(firstDose.id);
      }
    }

    if (nextDose) {
      sseManager.emit(elderId, 'dose_reminder', nextDose);
    }

    res.json({ ok: true, dose: nextDose });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post('/demo/reset', (_req, res) => {
  try {
    const db = getDb();
    const elders = db.prepare('SELECT id FROM elder').all() as Array<{ id: number }>;

    db.exec(`
      DELETE FROM notification_log;
      DELETE FROM privacy_setting;
      DELETE FROM alert_rule;
      DELETE FROM alert;
      DELETE FROM interaction;
      DELETE FROM dose_event;
      DELETE FROM medicine;
      DELETE FROM family_member;
      DELETE FROM elder;
      DELETE FROM sqlite_sequence;
    `);

    seedData(db);

    for (const e of elders) {
      sseManager.emit(e.id, 'data_reset', { timestamp: new Date().toISOString() });
    }
    sseManager.emit(1, 'data_reset', { timestamp: new Date().toISOString() });

    res.json({ ok: true, message: 'Demo data reset' });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
