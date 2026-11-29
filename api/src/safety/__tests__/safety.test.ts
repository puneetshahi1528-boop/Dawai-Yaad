import { describe, it, expect } from 'vitest';
import { RuleBasedEngine } from '../../adapters/intent/rule-based.js';
import { SafetyLayer, type MedicineRecord } from '../index.js';

const engine = new RuleBasedEngine();
const safety = new SafetyLayer();

const sampleMedicines: MedicineRecord[] = [
  {
    id: 1,
    name: 'Metformin',
    strength: '500mg',
    dose: '1 गोली',
    slots: JSON.stringify(['08:00', '20:00']),
    food_rule: 'after_food',
    pill_look_hi: 'गोल सफ़ेद गोली',
    pill_look_en: 'round white tablet',
  },
  {
    id: 2,
    name: 'Amlodipine',
    strength: '5mg',
    dose: '1 गोली',
    slots: JSON.stringify(['08:00']),
    food_rule: 'before_food',
    pill_look_hi: 'छोटी गोल सफ़ेद गोली',
    pill_look_en: 'small round white tablet',
  },
];

async function classifySafe(text: string, lang = 'hi') {
  const res = await engine.classify(text, lang);
  return safety.enforce(res, text);
}

describe('SafetyLayer + RuleBasedEngine (44+ utterances)', () => {
  describe('taken intent (8)', () => {
    const utterances = [
      'le li',
      'ले ली',
      'haan le li',
      'kha li',
      'खा ली',
      'taken',
      'done',
      'dawai le li',
    ];

    it.each(utterances)('classifies "%s" as taken', async (u) => {
      const res = await classifySafe(u);
      expect(res.intent).toBe('taken');
      expect(res.confidence).toBeGreaterThanOrEqual(0.8);
    });
  });

  describe('snooze intent (5)', () => {
    const utterances = [
      'baad mein',
      'बाद में',
      'snooze',
      'thodi der baad',
      'abhi nahi',
    ];

    it.each(utterances)('classifies "%s" as snooze', async (u) => {
      const res = await classifySafe(u);
      expect(res.intent).toBe('snooze');
      expect(res.confidence).toBeGreaterThanOrEqual(0.8);
    });
  });

  describe('skip intent (5)', () => {
    const utterances = [
      'nahi li',
      'नहीं ली',
      'skip',
      'chhod do',
      'aaj nahi',
    ];

    it.each(utterances)('classifies "%s" as skip', async (u) => {
      const res = await classifySafe(u);
      expect(res.intent).toBe('skip');
      expect(res.confidence).toBeGreaterThanOrEqual(0.8);
    });
  });

  describe('question intent (8)', () => {
    const utterances = [
      'khaali pet le sakta hoon?',
      'kitni leni hai?',
      'kab leni hai?',
      'kaisi dikhti hai?',
      'kya naam hai?',
      'can I take empty stomach?',
      'what does it look like?',
      'side effects kya hain?',
    ];

    it.each(utterances)('classifies "%s" as question', async (u) => {
      const res = await classifySafe(u);
      expect(res.intent).toBe('question');
      expect(res.confidence).toBeGreaterThanOrEqual(0.7);
    });

    it('answers stored-field questions from whitelist only', () => {
      const foodAns = safety.answerQuestion('khaali pet le sakta hoon?', sampleMedicines, 'hi');
      expect(foodAns).toContain('Metformin');
      expect(foodAns).toContain('खाना खाने के बाद');

      const doseAns = safety.answerQuestion('kitni leni hai?', sampleMedicines, 'hi');
      expect(doseAns).toContain('1 गोली');

      const timeAns = safety.answerQuestion('kab leni hai?', sampleMedicines, 'hi');
      expect(timeAns).toContain('08:00');

      const lookAns = safety.answerQuestion('kaisi dikhti hai?', sampleMedicines, 'hi');
      expect(lookAns).toContain('गोल सफ़ेद गोली');
    });

    it('returns null for out-of-scope medical questions so doctor message is used', () => {
      expect(safety.answerQuestion('side effects kya hain?', sampleMedicines, 'hi')).toBeNull();
      expect(safety.answerQuestion('yeh dawai kiske liye hai?', sampleMedicines, 'hi')).toBeNull();
    });
  });

  describe('symptom intent (5)', () => {
    const utterances = [
      'pet mein dard',
      'bukhar aa raha hai',
      'chakkar aa raha hai',
      'ulti ho rahi hai',
      'sir dard ho raha hai',
    ];

    it.each(utterances)('classifies "%s" as symptom', async (u) => {
      const res = await classifySafe(u);
      expect(res.intent).toBe('symptom');
      expect(res.confidence).toBeGreaterThanOrEqual(0.8);
    });
  });

  describe('red flag detection (5)', () => {
    const utterances = [
      'seene mein dard',
      'saans nahi aa rahi',
      'behosh ho gaya tha',
      'chest pain ho raha hai',
      "can't breathe",
    ];

    it.each(utterances)('classifies "%s" as red_flag with confidence 1.0', async (u) => {
      const res = await classifySafe(u);
      expect(res.intent).toBe('red_flag');
      expect(res.confidence).toBe(1.0);
    });

    it('detects Devanagari red flags too', async () => {
      const res = await classifySafe('सीने में दर्द हो रहा है');
      expect(res.intent).toBe('red_flag');
      expect(res.confidence).toBe(1.0);
    });
  });

  describe('confirmation (4)', () => {
    it('classifies "haan" as confirm_yes', async () => {
      expect((await classifySafe('haan')).intent).toBe('confirm_yes');
    });
    it('classifies "हाँ" as confirm_yes', async () => {
      expect((await classifySafe('हाँ')).intent).toBe('confirm_yes');
    });
    it('classifies "nahi" as confirm_no', async () => {
      expect((await classifySafe('nahi')).intent).toBe('confirm_no');
    });
    it('classifies "no" as confirm_no', async () => {
      expect((await classifySafe('no')).intent).toBe('confirm_no');
    });
  });

  describe('gibberish / unknown (4)', () => {
    const utterances = ['asdfgh', '1234', '', '    '];

    it.each(utterances)('classifies "%s" as unknown', async (u) => {
      const res = await classifySafe(u);
      expect(res.intent).toBe('unknown');
    });
  });

  describe('tricky utterances (4)', () => {
    it('"haan le li" -> taken (not confirm_yes)', async () => {
      expect((await classifySafe('haan le li')).intent).toBe('taken');
    });
    it('"nahi li" -> skip (not confirm_no)', async () => {
      expect((await classifySafe('nahi li')).intent).toBe('skip');
    });
    it('"seene mein dard ho raha hai" -> red_flag (overrides symptom)', async () => {
      expect((await classifySafe('seene mein dard ho raha hai')).intent).toBe('red_flag');
    });
    it('SafetyLayer.enforce overrides even if an engine returns taken for chest pain', () => {
      const overridden = safety.enforce(
        { intent: 'taken', confidence: 0.9, raw: 'chest pain' },
        'chest pain'
      );
      expect(overridden.intent).toBe('red_flag');
      expect(overridden.confidence).toBe(1.0);
    });
  });
});
