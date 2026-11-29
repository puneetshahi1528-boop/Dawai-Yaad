import { Router } from 'express';
import { getDb } from '../db/index.js';
import { sseManager } from '../sse.js';

const router = Router();

export function generateDosesForDate(elderId: number, dateStr: string): number {
  const db = getDb();
  const activeMeds = db
    .prepare("SELECT * FROM medicine WHERE elder_id = ? AND status = 'active'")
    .all(elderId) as any[];

  let created = 0;
  for (const med of activeMeds) {
    let slots: string[] = [];
    try {
      slots = JSON.parse(med.slots);
    } catch {
      slots = [];
    }

    for (const slot of slots) {
      const existing = db
        .prepare('SELECT id FROM dose_event WHERE medicine_id = ? AND date = ? AND slot = ?')
        .get(med.id, dateStr, slot);
      if (!existing) {
        db.prepare(
          "INSERT INTO dose_event (medicine_id, elder_id, date, slot, status) VALUES (?, ?, ?, ?, 'pending')"
        ).run(med.id, elderId, dateStr, slot);
        created++;
      }
    }
  }
  return created;
}

router.get('/elders/:elderId/doses', (req, res) => {
  try {
    const db = getDb();
    const elderId = Number(req.params.elderId);
    const date = (req.query.date as string) || new Date().toISOString().split('T')[0];

    const doses = db
      .prepare(
        `SELECT d.*, m.name as medicine_name, m.strength, m.dose, m.food_rule, m.pill_look_hi, m.pill_look_en
         FROM dose_event d
         JOIN medicine m ON d.medicine_id = m.id
         WHERE d.elder_id = ? AND d.date = ?
         ORDER BY d.slot ASC, d.id ASC`
      )
      .all(elderId, date);

    res.json(doses);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get('/elders/:elderId/doses/week', (req, res) => {
  try {
    const db = getDb();
    const elderId = Number(req.params.elderId);

    const days: Array<{
      date: string;
      total: number;
      taken: number;
      missed: number;
      pending: number;
      snoozed: number;
    }> = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];

      const rows = db
        .prepare('SELECT status, COUNT(*) as cnt FROM dose_event WHERE elder_id = ? AND date = ? GROUP BY status')
        .all(elderId, dateStr) as Array<{ status: string; cnt: number }>;

      const counts = { total: 0, taken: 0, missed: 0, pending: 0, snoozed: 0 };
      for (const r of rows) {
        counts.total += r.cnt;
        if (r.status === 'taken') counts.taken = r.cnt;
        if (r.status === 'missed') counts.missed = r.cnt;
        if (r.status === 'pending') counts.pending = r.cnt;
        if (r.status === 'snoozed') counts.snoozed = r.cnt;
      }
      days.push({ date: dateStr, ...counts });
    }

    res.json(days);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.put('/doses/:id', (req, res) => {
  try {
    const db = getDb();
    const id = Number(req.params.id);
    const { status, reason } = req.body;

    const existing = db.prepare('SELECT * FROM dose_event WHERE id = ?').get(id) as any;
    if (!existing) return res.status(404).json({ error: 'Dose event not found' });

    db.prepare('UPDATE dose_event SET status = ?, reason = ?, acted_at = ? WHERE id = ?').run(
      status,
      reason || null,
      new Date().toISOString(),
      id
    );

    const updated = db
      .prepare(
        `SELECT d.*, m.name as medicine_name, m.strength, m.dose, m.food_rule, m.pill_look_hi, m.pill_look_en
         FROM dose_event d
         JOIN medicine m ON d.medicine_id = m.id
         WHERE d.id = ?`
      )
      .get(id);

    sseManager.emit(existing.elder_id, 'dose_update', updated);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post('/elders/:elderId/doses/generate', (req, res) => {
  try {
    const elderId = Number(req.params.elderId);
    const date = (req.body?.date as string) || new Date().toISOString().split('T')[0];
    const created = generateDosesForDate(elderId, date);
    res.json({ created, date });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
