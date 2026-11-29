import type { ExtractedMedicine, PrescriptionExtractor } from '../types.js';
import { MockExtractor } from './mock.js';

const GEMINI_MODELS = [
  'gemini-flash-latest',
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
];

function endpointFor(model: string) {
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
}

const EXTRACT_PROMPT = `Extract all medicines from this Indian prescription image.
Return ONLY a JSON array of objects with these exact keys:
- "name": string (medicine name)
- "strength": string (e.g. "500mg")
- "dose": string (e.g. "1 tablet")
- "slots": string[] (24h times like ["08:00", "20:00"])
- "food_rule": "before_food" | "after_food" | "with_food" | "any"
- "pill_look_hi": string (short Hindi description if inferable, else "")
- "pill_look_en": string (short English description if inferable, else "")`;

export class LLMExtractor implements PrescriptionExtractor {
  private apiKey: string | undefined;
  private fallback = new MockExtractor();

  constructor() {
    this.apiKey = process.env.VISION_API_KEY || process.env.GEMINI_API_KEY;
  }

  async extract(imageBase64: string, mimeType: string = 'image/jpeg'): Promise<ExtractedMedicine[]> {
    if (!this.apiKey || !imageBase64 || imageBase64 === 'mock-uploaded-image') {
      return this.fallback.extract(imageBase64);
    }

    try {
      const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      let data: any = null;
      for (const model of GEMINI_MODELS) {
        const res = await fetch(endpointFor(model), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-goog-api-key': this.apiKey,
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: EXTRACT_PROMPT },
                  { inline_data: { mime_type: mimeType, data: cleanBase64 } },
                ],
              },
            ],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.1,
            },
          }),
          signal: AbortSignal.timeout(20000),
        });

        if (res.ok) {
          data = await res.json();
          break;
        }
        if (res.status !== 503 && res.status !== 429 && res.status !== 404) {
          return this.fallback.extract(imageBase64);
        }
      }

      if (!data) {
        return this.fallback.extract(imageBase64);
      }
      const rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawJson) {
        return this.fallback.extract(imageBase64);
      }

      const parsed = JSON.parse(rawJson);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
      return this.fallback.extract(imageBase64);
    } catch {
      return this.fallback.extract(imageBase64);
    }
  }
}
