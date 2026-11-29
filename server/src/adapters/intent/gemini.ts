import type { IntentEngine, IntentResult } from '../types.js';
import { RuleBasedEngine } from './rule-based.js';

const GEMINI_MODELS = [
  'gemini-flash-latest',
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
];

function endpointFor(model: string) {
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
}

const SYSTEM_PROMPT = `You are an intent classifier for "Dawai Yaad", a voice medicine reminder for elderly Indians speaking Hindi, Hinglish, Devanagari, or English.
Classify the user's utterance into EXACTLY ONE intent from this list:
- "taken": user says they took the medicine (e.g. "le li", "haan beta subah wali goli kha li", "taken", "done")
- "snooze": user wants a reminder later (e.g. "baad mein", "thodi der ruk jao", "15 minute baad", "later")
- "skip": user did not take / wants to skip the medicine (e.g. "nahi li", "aaj nahi leni", "skip")
- "question": user is asking a question about the medicine (e.g. "khaali pet le sakta hoon?", "kitni goli leni hai?", "ye kiske liye hai?")
- "symptom": user reports a non-emergency physical symptom (e.g. "chakkar aa raha hai", "pet dard", "sar ghoom raha hai", "bukhar")
- "red_flag": user reports a medical emergency (chest pain / seene mein dard, breathlessness / saans nahi aa rahi / saans phool raha hai, fainting / behosh)
- "confirm_yes": short affirmative confirmation ("haan", "yes", "theek hai", "sahi")
- "confirm_no": short negative confirmation ("nahi", "no", "galat")
- "unknown": gibberish, empty, or unrelated noise.

Respond ONLY with JSON matching:
{"intent":"<one of the above>","confidence":0.0-1.0,"entities":{"reason":"optional","symptom":"optional","medicine_name":"optional"}}`;

const ALLOWED_INTENTS = new Set<IntentResult['intent']>([
  'taken',
  'snooze',
  'skip',
  'question',
  'symptom',
  'red_flag',
  'confirm_yes',
  'confirm_no',
  'unknown',
]);

export class GeminiEngine implements IntentEngine {
  private apiKey: string | undefined;
  private fallback = new RuleBasedEngine();

  constructor() {
    this.apiKey = process.env.GEMINI_API_KEY;
  }

  async classify(text: string, language: string = 'hi'): Promise<IntentResult> {
    if (!this.apiKey) {
      return this.fallback.classify(text, language);
    }

    const trimmed = text.trim();
    if (!trimmed) {
      return { intent: 'unknown', confidence: 0.3, raw: text };
    }

    try {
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
                  {
                    text: `${SYSTEM_PROMPT}\n\nLanguage hint: ${language}\nUtterance: ${JSON.stringify(trimmed)}`,
                  },
                ],
              },
            ],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.1,
            },
          }),
          signal: AbortSignal.timeout(15000),
        });

        if (res.ok) {
          data = await res.json();
          break;
        }
        if (res.status !== 503 && res.status !== 429 && res.status !== 404) {
          return this.fallback.classify(text, language);
        }
      }

      if (!data) {
        return this.fallback.classify(text, language);
      }
      const rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawJson) {
        return this.fallback.classify(text, language);
      }

      const parsed = JSON.parse(rawJson) as {
        intent?: IntentResult['intent'];
        confidence?: number;
        entities?: Record<string, string>;
      };

      if (!parsed.intent || !ALLOWED_INTENTS.has(parsed.intent)) {
        return this.fallback.classify(text, language);
      }

      return {
        intent: parsed.intent,
        confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.9,
        entities: parsed.entities,
        raw: text,
      };
    } catch {
      return this.fallback.classify(text, language);
    }
  }
}
