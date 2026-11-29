import cron from 'node-cron';
import { getDb } from '../db/index.js';
import { sseManager } from '../sse.js';
import { generateDosesForDate } from '../routes/doses.js';
import { getAdapters } from '../adapters/index.js';

export function startScheduler() {
  // Run every minute
  cron.schedule('* * * * *', async () => {
    try {
      const db = getDb();
      const now = new Date();
      const today = now.toISOString().split('T')[0];
      const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      const elders = db.prepare('SELECT * FROM elder').all() as Array<{ id: number; name: string }>;

      for (const elder of elders) {
        generateDosesForDate(elder.id, today);

        // Emit due reminders for current minute
        const dueDoses = db
          .prepare(
            `SELECT d.*, m.name as medicine_name, m.strength, m.dose, m.food_rule, m.pill_look_hi, m.pill_look_en
             FROM dose_event d
             JOIN medicine m ON d.medicine_id = m.id
             WHERE d.elder_id = ? AND d.date = ? AND d.slot = ? AND d.status = 'pending'`
          )
          .all(elder.id, today, currentHHMM) as any[];

        for (const dose of dueDoses) {
          sseManager.emit(elder.id, 'dose_reminder', dose);
          const adapters = getAdapters();
          await adapters.notifier.send({
            elderId: elder.id,
            channel: 'in_app',
            recipient: elder.name,
            message: `Reminder: ${dose.medicine_name} (${dose.slot})`,
          });
        }

        // Check overdue doses (>30 min past slot)
        const pendingDoses = db
          .prepare("SELECT * FROM dose_event WHERE elder_id = ? AND date = ? AND status = 'pending'")
          .all(elder.id, today) as Array<{ id: number; slot: string }>;

        for (const pd of pendingDoses) {
          const [h, m] = pd.slot.split(':').map(Number);
          if (isNaN(h) || isNaN(m)) continue;
          const slotMinutes = h * 60 + m;
          const nowMinutes = now.getHours() * 60 + now.getMinutes();

          if (nowMinutes - slotMinutes > 30) {
            db.prepare("UPDATE dose_event SET status = 'missed', acted_at = ? WHERE id = ?").run(
              now.toISOString(),
              pd.id
            );
            sseManager.emit(elder.id, 'dose_update', { id: pd.id, status: 'missed' });
          }
        }
      }
    } catch (err) {
      console.error('Scheduler error:', err);
    }
  });
}
