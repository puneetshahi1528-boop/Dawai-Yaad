import React from 'react';
import { useTranslation } from '../../i18n';

interface DisclaimerProps {
  lang?: string;
}

export const Disclaimer: React.FC<DisclaimerProps> = ({ lang = 'hi' }) => {
  const { t } = useTranslation(lang);
  return (
    <div className="w-full py-2.5 px-4 text-center bg-warm-100/90 dark:bg-neutral-800/90 border-t border-warm-200 dark:border-neutral-700 text-warm-900 dark:text-warm-200 text-base font-medium">
      {t('disclaimer')}
    </div>
  );
};
