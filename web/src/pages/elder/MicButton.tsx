import React from 'react';
import { useTranslation } from '../../i18n';

interface MicButtonProps {
  isListening: boolean;
  isProcessing: boolean;
  isSupported: boolean;
  interimTranscript: string;
  onStart: () => void;
  onStop: () => void;
  lang?: string;
}

export const MicButton: React.FC<MicButtonProps> = ({
  isListening,
  isProcessing,
  isSupported,
  interimTranscript,
  onStart,
  onStop,
  lang = 'hi',
}) => {
  const { t } = useTranslation(lang);

  const handleClick = () => {
    if (isProcessing) return;
    if (isListening) {
      onStop();
    } else {
      onStart();
    }
  };

  return (
    <div className="flex flex-col items-center justify-center w-full my-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={isProcessing || !isSupported}
        aria-label={isListening ? 'Stop listening' : 'Speak to Dawai Yaad'}
        className={`w-full min-h-mic rounded-3xl flex flex-col items-center justify-center gap-3 p-6 transition-all shadow-lg focus:outline-none focus:ring-4 focus:ring-warm-400 active:scale-[0.98] ${
          isListening
            ? 'bg-red-600 text-white animate-pulse ring-8 ring-red-300 dark:ring-red-800'
            : isProcessing
            ? 'bg-warm-400 text-white cursor-wait'
            : !isSupported
            ? 'bg-warm-200 dark:bg-neutral-800 text-warm-800 dark:text-warm-300 cursor-not-allowed'
            : 'bg-warm-500 hover:bg-warm-600 text-white'
        }`}
      >
        <span className="text-6xl sm:text-7xl" aria-hidden="true">
          {isProcessing ? '⏳' : isListening ? '🔴' : '🎤'}
        </span>
        <span className="text-elder sm:text-elder-lg font-extrabold text-center leading-snug">
          {isProcessing
            ? lang === 'hi'
              ? 'समझ रहा हूँ...'
              : 'Processing...'
            : isListening
            ? t('listening')
            : !isSupported
            ? lang === 'hi'
              ? 'नीचे के बटन दबाएँ'
              : 'Use buttons below'
            : lang === 'hi'
            ? 'बोलने के लिए दबाएँ'
            : 'Tap to Speak'}
        </span>
        {interimTranscript && (
          <p className="text-xl bg-black/20 px-4 py-1.5 rounded-xl max-w-full break-words">
            “{interimTranscript}”
          </p>
        )}
      </button>
    </div>
  );
};
