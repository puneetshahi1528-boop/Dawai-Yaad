import type { ExtractedMedicine, PrescriptionExtractor } from '../types.js';

export class LLMExtractor implements PrescriptionExtractor {
  private apiKey: string | undefined;

  constructor() {
    this.apiKey = process.env.VISION_API_KEY;
  }

  async extract(_imageBase64: string): Promise<ExtractedMedicine[]> {
    if (!this.apiKey) {
      throw new Error('LLM extractor not configured. Set VISION_API_KEY environment variable.');
    }
    throw new Error('LLM extractor stub: implement vision API call when VISION_API_KEY is provided.');
  }
}
