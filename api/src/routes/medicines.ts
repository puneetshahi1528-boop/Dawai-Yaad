import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db/index.js';
import { getAdapters } from '../adapters/index.js';

const router = Router();

const medicineSchema = z.object({
  name: z.string().min(1),
  strength: z.string().optional().default(''),
  dose: z.string().optional().default('1 tablet'),
  slots: z.array(z.string()).min(1),
  food_rule: z.enum(['before_food', 'after_food', 'with_food', 'any']).optional().default('after_food'),
  start_date: z.string().optional(),
  end_date: z.string().optional(),
  notes: z.string().optional(),
  pill_look_hi: z.string().optional().default(''),
  pill_look_en: z.string().optional().default(''),
  status: z.enum(['draft', 'active']).optional().default('draft'),
});

router.get('/elders/:elderId/medicines', (req, res) => {
  try {
    const db = getDb();
    const meds = db
      .prepare('SELECT * FROM medicine WHERE elder_id = ? ORDER BY id ASC')
      .all(Number(req.params.elderId));
    res.json(meds);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post('/elders/:elderId/medicines', (req, res) => {
  try {
    const parsed = medicineSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.flatten() });
    }
    const db = getDb();
    const elderId = Number(req.params.elderId);
    const d = parsed.data;

    const result = db
      .prepare(
        `INSERT INTO medicine (elder_id, name, strength, dose, slots, food_rule, start_date, end_date, notes, pill_look_hi, pill_look_en, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        elderId,
        d.name,
        d.strength,
        d.dose,
        JSON.stringify(d.slots),
        d.food_rule,
        d.start_date || null,
        d.end_date || null,
        d.notes || null,
        d.pill_look_hi,
        d.pill_look_en,
        d.status
      );

    const med = db.prepare('SELECT * FROM medicine WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(med);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.put('/medicines/:id', (req, res) => {
  try {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM medicine WHERE id = ?').get(id) as any;
    if (!existing) return res.status(404).json({ error: 'Medicine not found' });

    const slotsStr = Array.isArray(req.body.slots)
      ? JSON.stringify(req.body.slots)
      : req.body.slots ?? existing.slots;

    db.prepare(
      `UPDATE medicine
       SET name = ?, strength = ?, dose = ?, slots = ?, food_rule = ?, pill_look_hi = ?, pill_look_en = ?, notes = ?, status = ?
       WHERE id = ?`
    ).run(
      req.body.name ?? existing.name,
      req.body.strength ?? existing.strength,
      req.body.dose ?? existing.dose,
      slotsStr,
      req.body.food_rule ?? existing.food_rule,
      req.body.pill_look_hi ?? existing.pill_look_hi,
      req.body.pill_look_en ?? existing.pill_look_en,
      req.body.notes ?? existing.notes,
      req.body.status ?? existing.status,
      id
    );

    const updated = db.prepare('SELECT * FROM medicine WHERE id = ?').get(id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.put('/medicines/:id/activate', (req, res) => {
  try {
    const db = getDb();
    const id = Number(req.params.id);
    const med = db.prepare('SELECT * FROM medicine WHERE id = ?').get(id) as any;
    if (!med) return res.status(404).json({ error: 'Medicine not found' });

    db.prepare("UPDATE medicine SET status = 'active' WHERE id = ?").run(id);

    // Also generate today's pending dose events for this medicine
    const today = new Date().toISOString().split('T')[0];
    let slots: string[] = [];
    try {
      slots = JSON.parse(med.slots);
    } catch {
      slots = [];
    }

    for (const slot of slots) {
      const exists = db
        .prepare('SELECT id FROM dose_event WHERE medicine_id = ? AND date = ? AND slot = ?')
        .get(id, today, slot);
      if (!exists) {
        db.prepare(
          "INSERT INTO dose_event (medicine_id, elder_id, date, slot, status) VALUES (?, ?, ?, ?, 'pending')"
        ).run(id, med.elder_id, today, slot);
      }
    }

    const updated = db.prepare('SELECT * FROM medicine WHERE id = ?').get(id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post('/prescriptions/extract', async (req, res) => {
  try {
    const { imageBase64 = '', mimeType = 'image/jpeg' } = req.body || {};
    const adapters = getAdapters();
    const extracted = await adapters.extractor.extract(imageBase64, mimeType);
    res.json({ medicines: extracted });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
