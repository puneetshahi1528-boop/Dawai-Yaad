import type { IntentResult } from '../adapters/types.js';

export interface MedicineRecord {
  id: number;
  name: string;
  strength?: string | null;
  dose?: string | null;
  slots: string; // JSON array string
  food_rule?: string | null;
  pill_look_hi?: string | null;
  pill_look_en?: string | null;
  notes?: string | null;
  status?: string;
}

const RED_FLAG_PATTERNS: string[] = [
  // Hindi (Romanized)
  'seene mein dard', 'sine mein dard', 'chhati mein dard', 'chest mein dard',
  'saans nahi', 'sans nahi', 'saans lene mein', 'sans lene mein', 'dum ghut',
  'behosh', 'hosh nahi', 'gir gaya', 'gir gayi', 'chakkar aakar gir',
  // Devanagari
  'सीने में दर्द', 'छाती में दर्द',
  'साँस नहीं', 'सांस नहीं', 'साँस लेने में', 'सांस लेने में', 'दम घुट',
  'बेहोश', 'होश नहीं', 'गिर गया', 'गिर गयी', 'गिर गई',
  // English
  'chest pain', 'breathlessness', 'cant breathe', 'can t breathe', "can't breathe", 'cannot breathe',
  'shortness of breath', 'difficulty breathing', 'fainting', 'fainted',
  'unconscious', 'collapse', 'heart attack', 'stroke',
];

function normalizeForSafety(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[?!.,।'"\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const FOOD_RULE_HI: Record<string, string> = {
  before_food: 'खाना खाने से पहले',
  after_food: 'खाना खाने के बाद',
  with_food: 'खाने के साथ',
  any: 'कभी भी (खाने से पहले या बाद में)',
};

const FOOD_RULE_EN: Record<string, string> = {
  before_food: 'before food',
  after_food: 'after food',
  with_food: 'with food',
  any: 'anytime (with or without food)',
};

export class SafetyLayer {
  checkRedFlags(text: string): boolean {
    const normalized = normalizeForSafety(text);
    if (!normalized) return false;
    return RED_FLAG_PATTERNS.some((pattern) => normalized.includes(pattern.toLowerCase()));
  }

  /**
   * Whitelist-only answer generator.
   * Answers ONLY from stored medicine fields (food_rule, dose, slots, pill_look, name/strength).
   * Returns null for anything else (side effects, what disease it treats, changing dose, etc.)
   * so the caller responds with "Yeh doctor se poochna behtar hoga".
   */
  answerQuestion(question: string, medicines: MedicineRecord[], lang: string = 'hi'): string | null {
    const q = normalizeForSafety(question);
    if (!q || medicines.length === 0) return null;

    // Pick matching medicine if mentioned by name, otherwise use the first active medicine
    const med =
      medicines.find((m) => q.includes(m.name.toLowerCase())) || medicines[0];

    const isHi = lang !== 'en';

    // 1. Food rule / empty stomach questions
    if (
      q.includes('khaali pet') ||
      q.includes('khali pet') ||
      q.includes('खाली पेट') ||
      q.includes('empty stomach') ||
      q.includes('before food') ||
      q.includes('after food') ||
      q.includes('khane') ||
      q.includes('खाने')
    ) {
      if (!med.food_rule) return null;
      if (isHi) {
        const ruleText = FOOD_RULE_HI[med.food_rule] || med.food_rule;
        const canEmpty = med.food_rule === 'before_food' || med.food_rule === 'any';
        if (q.includes('khaali pet') || q.includes('khali pet') || q.includes('खाली पेट') || q.includes('empty stomach')) {
          return canEmpty
            ? `${med.name} ${ruleText} लेनी है, इसलिए खाली पेट ले सकते हैं।`
            : `नहीं, ${med.name} ${ruleText} लेनी है।`;
        }
        return `${med.name} ${ruleText} लेनी है।`;
      } else {
        const ruleText = FOOD_RULE_EN[med.food_rule] || med.food_rule;
        const canEmpty = med.food_rule === 'before_food' || med.food_rule === 'any';
        if (q.includes('empty stomach')) {
          return canEmpty
            ? `Yes, ${med.name} is to be taken ${ruleText}.`
            : `No, ${med.name} should be taken ${ruleText}.`;
        }
        return `${med.name} should be taken ${ruleText}.`;
      }
    }

    // 2. Dose / how many questions
    if (
      q.includes('kitni') ||
      q.includes('कितनी') ||
      q.includes('kitna') ||
      q.includes('कितना') ||
      q.includes('how many') ||
      q.includes('how much') ||
      q.includes('dose')
    ) {
      if (!med.dose) return null;
      return isHi
        ? `${med.name} की ${med.dose} लेनी है।`
        : `You need to take ${med.dose} of ${med.name}.`;
    }

    // 3. Timing / slots questions
    if (
      q.includes('kab') ||
      q.includes('कब') ||
      q.includes('time') ||
      q.includes('when') ||
      q.includes('baje') ||
      q.includes('बजे')
    ) {
      let slots: string[] = [];
      try {
        slots = JSON.parse(med.slots);
      } catch {
        slots = [];
      }
      if (slots.length === 0) return null;
      const slotStr = slots.join(', ');
      return isHi
        ? `${med.name} का समय ${slotStr} है।`
        : `${med.name} is scheduled at ${slotStr}.`;
    }

    // 4. Pill appearance / colour / shape questions
    if (
      q.includes('kaisi dikhti') ||
      q.includes('कैसी दिखती') ||
      q.includes('look like') ||
      q.includes('rang') ||
      q.includes('रंग') ||
      q.includes('colour') ||
      q.includes('color') ||
      q.includes('shape')
    ) {
      const look = isHi ? (med.pill_look_hi || med.pill_look_en) : (med.pill_look_en || med.pill_look_hi);
      if (!look) return null;
      return isHi
        ? `${med.name} ऐसी दिखती है: ${look}।`
        : `${med.name} looks like: ${look}.`;
    }

    // 5. Medicine name / strength question
    if (
      q.includes('kya naam') ||
      q.includes('क्या नाम') ||
      q.includes('kaun si dawai') ||
      q.includes('कौन सी दवाई') ||
      q.includes('what name') ||
      q.includes('which medicine')
    ) {
      return isHi
        ? `इस दवाई का नाम ${med.name}${med.strength ? ' ' + med.strength : ''} है।`
        : `This medicine is ${med.name}${med.strength ? ' ' + med.strength : ''}.`;
    }

    // Anything else (e.g., "kiske liye hai?", "side effects kya hain?", "can I double the dose?")
    return null;
  }

  /**
   * Post-processes ANY IntentEngine output.
   * Guarantees red flags are always caught and disallowed intents never pass through.
   */
  enforce(result: IntentResult, text: string): IntentResult {
    if (this.checkRedFlags(text)) {
      return {
        ...result,
        intent: 'red_flag',
        confidence: 1.0,
        raw: text,
      };
    }

    const allowedIntents = new Set([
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

    if (!allowedIntents.has(result.intent)) {
      return {
        ...result,
        intent: 'unknown',
        confidence: 0.3,
        raw: text,
      };
    }

    return result;
  }
}
