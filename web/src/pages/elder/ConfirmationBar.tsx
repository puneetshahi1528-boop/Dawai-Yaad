import React from 'react';
import { BigButton } from '../../design/components/BigButton';
import { useTranslation } from '../../i18n';

interface ConfirmationBarProps {
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  lang?: string;
}

export const ConfirmationBar: React.FC<ConfirmationBarProps> = ({
  message,
  onConfirm,
  onCancel,
  lang = 'hi',
}) => {
  const { t } = useTranslation(lang);

  return (
    <div
      className="w-full rounded-3xl p-5 bg-white dark:bg-neutral-800 border-4 border-warm-500 shadow-xl space-y-4"
      role="alertdialog"
      aria-label="Confirmation"
    >
      <p className="text-elder font-bold text-warm-950 dark:text-warm-100 text-center leading-snug">
        {message}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <BigButton
          variant="success"
          onClick={onConfirm}
          ariaLabel={t('yes')}
          className="text-2xl py-4"
        >
          {t('yes')}
        </BigButton>
        <BigButton
          variant="danger"
          onClick={onCancel}
          ariaLabel={t('no')}
          className="text-2xl py-4"
        >
          {t('no')}
        </BigButton>
      </div>
    </div>
  );
};
