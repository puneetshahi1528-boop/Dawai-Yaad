import type { DbWrapper } from './index.js';

export function seedData(db: DbWrapper): void {
  const count = db.prepare('SELECT COUNT(*) as cnt FROM elder').get() as { cnt: number };
  if (count.cnt > 0) {
    return; // Data already exists
  }

  const today = new Date().toISOString().split('T')[0];

  // Insert elder
  const insertElder = db.prepare(
    `INSERT INTO elder (token, name, language, address_term) VALUES (?, ?, ?, ?)`
  );
  const elderResult = insertElder.run('sharma-ji-demo', 'Sharma Ji', 'hi', 'शर्मा जी');
  const elderId = elderResult.lastInsertRowid as number;

  // Insert family member
  db.prepare(
    `INSERT INTO family_member (elder_id, name, phone, role) VALUES (?, ?, ?, ?)`
  ).run(elderId, 'Priya Sharma', '+91-98765-43210', 'caregiver');

  // Insert medicines (all active)
  const insertMedicine = db.prepare(
    `INSERT INTO medicine (elder_id, name, strength, dose, slots, food_rule, pill_look_hi, pill_look_en, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')`
  );

  const med1 = insertMedicine.run(
    elderId, 'Metformin', '500mg', '1 गोली',
    JSON.stringify(['08:00', '20:00']),
    'after_food',
    'गोल सफ़ेद गोली', 'round white tablet'
  );

  const med2 = insertMedicine.run(
    elderId, 'Amlodipine', '5mg', '1 गोली',
    JSON.stringify(['08:00']),
    'before_food',
    'छोटी गोल सफ़ेद गोली', 'small round white tablet'
  );

  const med3 = insertMedicine.run(
    elderId, 'Ecosprin', '75mg', '1 गोली',
    JSON.stringify(['14:00']),
    'after_food',
    'छोटी पीली गोली', 'small yellow tablet'
  );

  // Generate today's pending dose_events for all medicines
  const medicines = [
    { id: med1.lastInsertRowid as number, slots: ['08:00', '20:00'] },
    { id: med2.lastInsertRowid as number, slots: ['08:00'] },
    { id: med3.lastInsertRowid as number, slots: ['14:00'] },
  ];

  const insertDose = db.prepare(
    `INSERT INTO dose_event (medicine_id, elder_id, date, slot, status) VALUES (?, ?, ?, ?, 'pending')`
  );

  for (const med of medicines) {
    for (const slot of med.slots) {
      insertDose.run(med.id, elderId, today, slot);
    }
  }

  // Alert rules
  db.prepare(
    `INSERT INTO alert_rule (elder_id, type, threshold, enabled) VALUES (?, ?, ?, ?)`
  ).run(elderId, 'consecutive_missed', 2, 1);

  db.prepare(
    `INSERT INTO alert_rule (elder_id, type, threshold, enabled) VALUES (?, ?, ?, ?)`
  ).run(elderId, 'any_symptom', 1, 1);

  // Privacy setting
  db.prepare(
    `INSERT INTO privacy_setting (elder_id, family_can_read_transcripts) VALUES (?, ?)`
  ).run(elderId, 1);

  // Sample notification_log entries
  const insertNotification = db.prepare(
    `INSERT INTO notification_log (elder_id, channel, recipient, message) VALUES (?, ?, ?, ?)`
  );
  insertNotification.run(elderId, 'mock', 'Priya Sharma', 'शर्मा जी ने सुबह 08:00 की दवाई ले ली।');
  insertNotification.run(elderId, 'mock', 'Priya Sharma', 'शर्मा जी को दोपहर 14:00 की दवाई की याद दिलाई गई।');
  insertNotification.run(elderId, 'mock', 'system', 'आज की दवाइयों का शेड्यूल तैयार किया गया।');
}
