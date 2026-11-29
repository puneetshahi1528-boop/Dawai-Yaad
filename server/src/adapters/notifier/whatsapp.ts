import type { Notifier, NotifyPayload } from '../types.js';

export class WhatsAppNotifier implements Notifier {
  private sid: string | undefined;

  constructor() {
    this.sid = process.env.TWILIO_SID;
  }

  async send(_payload: NotifyPayload): Promise<void> {
    if (!this.sid) {
      throw new Error('WhatsApp notifier not configured. Set TWILIO_SID environment variable.');
    }
    throw new Error('WhatsApp notifier stub: implement Twilio API call when credentials are provided.');
  }
}
