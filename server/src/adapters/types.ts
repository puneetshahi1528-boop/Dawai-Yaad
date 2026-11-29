export interface IntentResult {
  intent:
    | 'taken'
    | 'snooze'
    | 'skip'
    | 'question'
    | 'symptom'
    | 'red_flag'
    | 'confirm_yes'
    | 'confirm_no'
    | 'unknown';
  confidence: number;
  entities?: Record<string, string>;
  raw: string;
}

export interface IntentEngine {
  classify(text: string, language: string): Promise<IntentResult>;
}

export interface NotifyPayload {
  elderId: number;
  channel: string;
  recipient?: string;
  message: string;
}

export interface Notifier {
  send(payload: NotifyPayload): Promise<void>;
}

export interface ExtractedMedicine {
  name: string;
  strength?: string;
  dose?: string;
  slots?: string[];
  food_rule?: string;
  notes?: string;
  pill_look_hi?: string;
  pill_look_en?: string;
}

export interface PrescriptionExtractor {
  extract(imageBase64: string, mimeType?: string): Promise<ExtractedMedicine[]>;
}
