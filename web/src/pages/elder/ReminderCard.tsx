import React from 'react';
import { useTranslation } from '../../i18n';

export interface DoseItem {
  id: number;
  medicine_id: number;
  medicine_name: string;
  strength?: string;
  dose?: string;
  slot: string;
  food_rule?: string;
  pill_look_hi?: string;
  pill_look_en?: string;
  status: 'pending' | 'taken' | 'missed' | 'snoozed';
}

interface ReminderCardProps {
  dose: DoseItem;
  lang?: string;
  highlight?: boolean;
  onSpeak?: () => void;
}

const FOOD_RULE_KEYS: Record<string, string> = {
  after_food: 'food_rule_after',
  before_food: 'food_rule_before',
  with_food: 'food_rule_with',
  any: 'food_rule_any',
};

export const ReminderCard: React.FC<ReminderCardProps> = ({ dose, lang = 'hi', highlight = false, onSpeak }) => {
  const { t } = useTranslation(lang);
  const foodKey = FOOD_RULE_KEYS[dose.food_rule || 'after_food'] || 'food_rule_after';
  const look = lang === 'hi' ? dose.pill_look_hi || dose.pill_look_en : dose.pill_look_en || dose.pill_look_hi;

  return (
    <div
      className={`w-full rounded-3xl p-5 sm:p-6 bg-warm-100 dark:bg-neutral-800 border-2 ${
        highlight
          ? 'border-warm-500 shadow-lg ring-4 ring-warm-300/60 dark:ring-warm-600/40'
          : 'border-warm-300 dark:border-neutral-700 shadow-sm'
      } transition-all`}
      aria-label={`${dose.medicine_name} ${dose.strength || ''}`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-warm-500 text-white text-lg font-bold">
          ⏰ {dose.slot}
        </span>
        {onSpeak && (
          <button
            type="button"
            onClick={onSpeak}
            aria-label={lang === 'hi' ? 'दवाई की जानकारी सुनें' : 'Listen to reminder'}
            className="min-h-[48px] px-4 py-1.5 rounded-full bg-white dark:bg-neutral-700 border-2 border-warm-400 text-warm-950 dark:text-warm-100 text-lg font-bold shadow-sm active:scale-95"
          >
            🔊 {lang === 'hi' ? 'सुनें' : 'Listen'}
          </button>
        )}
      </div>

      <h2 className="text-3xl sm:text-4xl font-extrabold text-warm-950 dark:text-warm-100 leading-tight break-words">
        💊 {dose.medicine_name} {dose.strength}
      </h2>

      <p className="mt-2 text-elder font-bold text-warm-800 dark:text-warm-200">
        {dose.dose || '1'} — {t(foodKey)}
      </p>

      {look && (
        <p className="mt-2 text-xl font-medium text-warm-900/90 dark:text-warm-300 bg-white/70 dark:bg-neutral-700/60 rounded-xl px-3 py-2">
          👁️ {t('pill_look', { look })}
        </p>
      )}
    </div>
  );
};
