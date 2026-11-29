import React from 'react';
import { BigButton } from '../../design/components/BigButton';
import { useTranslation } from '../../i18n';

interface SafetyMessageProps {
  type: 'red_flag' | 'symptom' | 'doctor_question';
  message: string;
  lang?: string;
  onAlertFamily?: () => void;
  onDismiss?: () => void;
  familyAlerted?: boolean;
}

export const SafetyMessage: React.FC<SafetyMessageProps> = ({
  type,
  message,
  lang = 'hi',
  onAlertFamily,
  onDismiss,
  familyAlerted = false,
}) => {
  const { t } = useTranslation(lang);

  const styles =
    type === 'red_flag'
      ? 'bg-red-600 text-white border-red-800 animate-pulse'
      : type === 'symptom'
      ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-950 dark:text-amber-100 border-amber-500'
      : 'bg-blue-100 dark:bg-blue-900/50 text-blue-950 dark:text-blue-100 border-blue-500';

  return (
    <div
      className={`w-full rounded-3xl p-5 border-4 shadow-xl space-y-4 ${styles}`}
      role="alert"
    >
      <p className="text-elder font-extrabold leading-snug">{message}</p>

      {type === 'red_flag' && (
        <a
          href="tel:112"
          className="block w-full text-center py-4 px-6 bg-white text-red-700 font-black text-3xl rounded-2xl shadow-md hover:bg-red-50"
        >
          📞 112
        </a>
      )}

      {type === 'doctor_question' && onAlertFamily && !familyAlerted && (
        <BigButton variant="primary" fullWidth onClick={onAlertFamily} ariaLabel={t('alert_family')}>
          📞 {t('alert_family')}
        </BigButton>
      )}

      {familyAlerted && (
        <p className="text-xl font-bold">✅ {lang === 'hi' ? 'परिवार को बता दिया गया है' : 'Family alerted'}</p>
      )}

      {type !== 'red_flag' && onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="w-full py-2 text-lg font-semibold underline opacity-80"
        >
          {lang === 'hi' ? 'बंद करें' : 'Dismiss'}
        </button>
      )}
    </div>
  );
};
