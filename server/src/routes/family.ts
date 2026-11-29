import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db/index.js';

const router = Router();

const familySchema = z.object({
  name: z.string().min(1),
  phone: z.string().optional().default(''),
  email: z.string().optional().default(''),
  role: z.enum(['caregiver', 'doctor']).optional().default('caregiver'),
});

router.get('/elders/:elderId/family', (req, res) => {
  try {
    const db = getDb();
    const members = db
      .prepare('SELECT * FROM family_member WHERE elder_id = ? ORDER BY id ASC')
      .all(Number(req.params.elderId));
    res.json(members);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post('/elders/:elderId/family', (req, res) => {
  try {
    const parsed = familySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.flatten() });
    }
    const db = getDb();
    const elderId = Number(req.params.elderId);
    const d = parsed.data;
    const result = db
      .prepare('INSERT INTO family_member (elder_id, name, phone, email, role) VALUES (?, ?, ?, ?, ?)')
      .run(elderId, d.name, d.phone, d.email, d.role);

    const created = db.prepare('SELECT * FROM family_member WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
