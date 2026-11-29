import type { DbWrapper } from '../../db/index.js';
import type { Notifier, NotifyPayload } from '../types.js';
import { sseManager } from '../../sse.js';

export class MockNotifier implements Notifier {
  constructor(private db: DbWrapper) {}

  async send(payload: NotifyPayload): Promise<void> {
    const channel = payload.channel || 'mock_whatsapp';
    const recipient = payload.recipient || 'Family';

    const stmt = this.db.prepare(
      `INSERT INTO notification_log (elder_id, channel, recipient, message) VALUES (?, ?, ?, ?)`
    );
    const result = stmt.run(payload.elderId, channel, recipient, payload.message);

    sseManager.emit(payload.elderId, 'notification', {
      id: result.lastInsertRowid,
      elder_id: payload.elderId,
      channel,
      recipient,
      message: payload.message,
      sent_at: new Date().toISOString(),
    });
  }
}
