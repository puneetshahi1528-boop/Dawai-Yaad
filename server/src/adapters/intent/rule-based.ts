import type { IntentEngine, IntentResult } from '../types.js';

function normalize(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[?!.,।'"\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const CONFIRM_YES_KEYWORDS = [
  'haan', 'हाँ', 'ha', 'हा', 'yes', 'ji', 'जी', 'sahi', 'सही',
  'theek', 'ठीक', 'bilkul', 'बिल्कुल', 'ok', 'okay', 'जी हाँ', 'ji haan',
];

const CONFIRM_NO_KEYWORDS = [
  'nahi', 'नहीं', 'na', 'ना', 'no', 'nah', 'galat', 'ग़लत', 'गलत', 'mat', 'मत',
];

const TAKEN_KEYWORDS = [
  'haan le li', 'हाँ ले ली', 'dawai le li', 'दवाई ले ली', 'medicine le li',
  'dawai kha li', 'दवाई खा ली', 'le li', 'ले ली', 'kha li', 'खा ली',
  'le liya', 'ले लिया', 'kha liya', 'खा लिया', 'ho gaya', 'हो गया',
  'ho gayi', 'हो गयी', 'हो गई', 'taken', 'done', 'i took it', 'took it',
  'swallowed', 'li hai', 'ली है', 'kha chuka', 'le chuka',
];

const SKIP_KEYWORDS = [
  'nahi li', 'नहीं ली', 'nahi leni', 'नहीं लेनी', 'nahi khai', 'नहीं खाई',
  'nahi lunga', 'नहीं लूंगा', 'nahi lungi', 'नहीं लूंगी', 'aaj nahi', 'आज नहीं',
  'band kar di', 'बंद कर दी', 'chhod do', 'छोड़ दो', 'chhod', 'छोड़',
  'skip', 'skipped', 'dont want', "don't want", 'not taking', 'missed',
];

const SNOOZE_KEYWORDS = [
  'baad mein', 'बाद में', 'thodi der baad', 'थोड़ी देर बाद', 'thodi der', 'थोड़ी देर',
  'abhi nahi', 'अभी नहीं', '10 minute', '15 minute', '5 minute', 'das minute',
  'pandrah minute', 'ruk', 'रुक', 'ruko', 'रुको', 'snooze', 'later', 'wait',
  'remind later', 'baad me',
];

const QUESTION_KEYWORDS = [
  'khaali pet', 'खाली पेट', 'khali pet', 'empty stomach',
  'le sakta', 'ले सकता', 'le sakti', 'ले सकती',
  'kaisi dikhti', 'कैसी दिखती', 'what does it look like',
  'side effect', 'side effects', 'before food', 'after food',
  'khane ke baad', 'खाने के बाद', 'khane se pehle', 'खाने से पहले',
  'kiske liye', 'किसके लिए', 'kya naam', 'क्या नाम',
  'kya', 'क्या', 'kaise', 'कैसे', 'kab', 'कब', 'kitni', 'कितनी',
  'kaisi', 'कैसी', 'can i', 'how', 'when', 'what', 'which', 'colour', 'color', 'shape',
];

const SYMPTOM_KEYWORDS = [
  'pet mein dard', 'पेट में दर्द', 'sir dard', 'सर दर्द', 'sar dard',
  'chakkar aa raha', 'चक्कर आ रहा', 'chakkar', 'चक्कर',
  'bukhar', 'बुखार', 'ulti', 'उल्टी', 'kamzori', 'कमज़ोरी', 'कमजोरी',
  'neend nahi', 'नींद नहीं', 'dard', 'दर्द', 'dast', 'दस्त',
  'loose motion', 'weakness', 'nausea', 'dizziness', 'dizzy',
  'headache', 'fever', 'pain', 'vomiting', 'stomach ache', 'ache',
];

function matchKeywords(
  normalized: string,
  keywords: string[]
): { matched: boolean; exact: boolean; multiWord: boolean; keyword?: string } {
  if (!normalized) return { matched: false, exact: false, multiWord: false };

  for (const kw of keywords) {
    const nkw = normalize(kw);
    if (!nkw) continue;

    if (normalized === nkw) {
      return { matched: true, exact: true, multiWord: nkw.includes(' '), keyword: kw };
    }
  }

  for (const kw of keywords) {
    const nkw = normalize(kw);
    if (!nkw) continue;

    // Word-boundary or substring match for Devanagari/multi-word phrases
    const escaped = nkw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const isAscii = /^[\x00-\x7F]+$/.test(nkw);
    const regex = isAscii
      ? new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`, 'i')
      : new RegExp(escaped, 'i');

    if (regex.test(normalized)) {
      return { matched: true, exact: false, multiWord: nkw.includes(' '), keyword: kw };
    }
  }

  return { matched: false, exact: false, multiWord: false };
}

export class RuleBasedEngine implements IntentEngine {
  async classify(text: string, _language: string = 'hi'): Promise<IntentResult> {
    const raw = text;
    const normalized = normalize(text);

    if (!normalized) {
      return { intent: 'unknown', confidence: 0.3, raw };
    }

    // 1. Check multi-word / specific intents BEFORE single-word confirm_yes/confirm_no
    //    so "haan le li" -> taken, "nahi li" -> skip, "abhi nahi" -> snooze
    const takenMatch = matchKeywords(normalized, TAKEN_KEYWORDS);
    if (takenMatch.matched) {
      return {
        intent: 'taken',
        confidence: takenMatch.exact || takenMatch.multiWord ? 0.95 : 0.85,
        raw,
      };
    }

    const skipMatch = matchKeywords(normalized, SKIP_KEYWORDS);
    if (skipMatch.matched) {
      return {
        intent: 'skip',
        confidence: skipMatch.exact || skipMatch.multiWord ? 0.95 : 0.85,
        raw,
      };
    }

    const snoozeMatch = matchKeywords(normalized, SNOOZE_KEYWORDS);
    if (snoozeMatch.matched) {
      return {
        intent: 'snooze',
        confidence: snoozeMatch.exact || snoozeMatch.multiWord ? 0.95 : 0.85,
        raw,
      };
    }

    // 2. Check exact / standalone confirm_yes & confirm_no
    const yesMatch = matchKeywords(normalized, CONFIRM_YES_KEYWORDS);
    if (yesMatch.matched && normalized.split(' ').length <= 2) {
      return {
        intent: 'confirm_yes',
        confidence: yesMatch.exact ? 0.95 : 0.85,
        raw,
      };
    }

    const noMatch = matchKeywords(normalized, CONFIRM_NO_KEYWORDS);
    if (noMatch.matched && normalized.split(' ').length <= 2) {
      return {
        intent: 'confirm_no',
        confidence: noMatch.exact ? 0.95 : 0.85,
        raw,
      };
    }

    // 3. Questions
    const questionMatch = matchKeywords(normalized, QUESTION_KEYWORDS);
    if (questionMatch.matched) {
      return {
        intent: 'question',
        confidence: questionMatch.multiWord ? 0.9 : 0.8,
        raw,
      };
    }

    // 4. Symptoms (red_flag is handled/overridden in SafetyLayer.enforce)
    const symptomMatch = matchKeywords(normalized, SYMPTOM_KEYWORDS);
    if (symptomMatch.matched) {
      return {
        intent: 'symptom',
        confidence: symptomMatch.multiWord ? 0.9 : 0.85,
        entities: { symptom: symptomMatch.keyword || normalized },
        raw,
      };
    }

    // 5. Fallback confirm_yes / confirm_no if embedded in a longer sentence
    if (yesMatch.matched) {
      return { intent: 'confirm_yes', confidence: 0.7, raw };
    }
    if (noMatch.matched) {
      return { intent: 'confirm_no', confidence: 0.7, raw };
    }

    return { intent: 'unknown', confidence: 0.3, raw };
  }
}
