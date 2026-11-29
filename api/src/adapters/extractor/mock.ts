import type { ExtractedMedicine, PrescriptionExtractor } from '../types.js';

export class MockExtractor implements PrescriptionExtractor {
  async extract(_imageBase64: string): Promise<ExtractedMedicine[]> {
    return [
      {
        name: 'Metformin',
        strength: '500mg',
        dose: '1 tablet',
        slots: ['08:00', '20:00'],
        food_rule: 'after_food',
        pill_look_hi: 'गोल सफ़ेद गोली',
        pill_look_en: 'round white tablet',
      },
      {
        name: 'Amlodipine',
        strength: '5mg',
        dose: '1 tablet',
        slots: ['08:00'],
        food_rule: 'before_food',
        pill_look_hi: 'छोटी गोल सफ़ेद गोली',
        pill_look_en: 'small round white tablet',
      },
      {
        name: 'Pantoprazole',
        strength: '40mg',
        dose: '1 tablet',
        slots: ['07:30'],
        food_rule: 'before_food',
        pill_look_hi: 'छोटी भूरी गोली',
        pill_look_en: 'small brown tablet',
      },
    ];
  }
}
