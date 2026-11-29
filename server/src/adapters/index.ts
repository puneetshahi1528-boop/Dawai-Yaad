import { getDb } from '../db/index.js';
import type { IntentEngine, Notifier, PrescriptionExtractor } from './types.js';
import { RuleBasedEngine } from './intent/rule-based.js';
import { GeminiEngine } from './intent/gemini.js';
import { MockNotifier } from './notifier/mock.js';
import { WhatsAppNotifier } from './notifier/whatsapp.js';
import { MockExtractor } from './extractor/mock.js';
import { LLMExtractor } from './extractor/llm.js';

export interface ActiveAdapters {
  intent: IntentEngine;
  notifier: Notifier;
  extractor: PrescriptionExtractor;
}

export function getAdapters(): ActiveAdapters {
  const db = getDb();
  return {
    intent: process.env.GEMINI_API_KEY ? new GeminiEngine() : new RuleBasedEngine(),
    notifier: process.env.TWILIO_SID ? new WhatsAppNotifier() : new MockNotifier(db),
    extractor:
      process.env.VISION_API_KEY || process.env.GEMINI_API_KEY
        ? new LLMExtractor()
        : new MockExtractor(),
  };
}

export function getAdapterInfo() {
  return {
    intent: process.env.GEMINI_API_KEY ? 'gemini' : 'rule-based',
    notifier: process.env.TWILIO_SID ? 'whatsapp' : 'mock',
    extractor: process.env.VISION_API_KEY || process.env.GEMINI_API_KEY ? 'llm-vision' : 'mock',
    repo: 'sqlite',
  };
}
