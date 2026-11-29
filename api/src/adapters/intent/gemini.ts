import type { IntentEngine, IntentResult } from '../types.js';

export class GeminiEngine implements IntentEngine {
  private apiKey: string | undefined;

  constructor() {
    this.apiKey = process.env.GEMINI_API_KEY;
  }

  async classify(_text: string, _language: string): Promise<IntentResult> {
    if (!this.apiKey) {
      throw new Error('Gemini engine not configured. Set GEMINI_API_KEY environment variable.');
    }
    // Optional Gemini API integration stub — output still passes through SafetyLayer
    throw new Error('Gemini engine stub: implement Gemini API call when GEMINI_API_KEY is provided.');
  }
}
