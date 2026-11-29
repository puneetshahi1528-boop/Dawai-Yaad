import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { apiGet, apiPost } from '../../hooks/useApi';
import { useSSE } from '../../hooks/useSSE';
import { useSpeech } from '../../hooks/useSpeech';
import { useTranslation } from '../../i18n';
import { BigButton } from '../../design/components/BigButton';
import { LoadingSpinner } from '../../design/components/LoadingSpinner';
import { Disclaimer } from '../../design/components/Disclaimer';
import { ReminderCard, type DoseItem } from './ReminderCard';
import { MicButton } from './MicButton';
import { ConfirmationBar } from './ConfirmationBar';
import { SafetyMessage } from './SafetyMessage';

interface ElderData {
  elder: {
    id: number;
    token: string;
    name: string;
    language: string;
    address_term: string;
  };
  doses: DoseItem[];
}

interface PendingConfirmation {
  intent: string;
  message: string;
  doseEventId: number | null;
}

interface SafetyBanner {
  type: 'red_flag' | 'symptom' | 'doctor_question';
  message: string;
}

export const ElderScreen: React.FC = () => {
  const { token = 'sharma-ji-demo' } = useParams<{ token: string }>();

  const [data, setData] = useState<ElderData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(false);

  const [activeDose, setActiveDose] = useState<DoseItem | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<PendingConfirmation | null>(null);
  const [safetyBanner, setSafetyBanner] = useState<SafetyBanner | null>(null);
  const [familyAlerted, setFamilyAlerted] = useState(false);
  const [awaitingSkipReason, setAwaitingSkipReason] = useState<number | null>(null);
  const [textInput, setTextInput] = useState('');
  const [langOverride, setLangOverride] = useState<'hi' | 'en' | null>(null);

  const lang = langOverride || data?.elder.language || 'hi';
  const { t } = useTranslation(lang);
  const { speak, startListening, stopListening, isSupported, isListening, interimTranscript } =
    useSpeech(lang);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const fetchElder = useCallback(async () => {
    try {
      setError(null);
      const res = await apiGet<ElderData>(`/api/elders/by-token/${token}`);
      setData(res);
      const pending = res.doses.find((d) => d.status === 'pending' || d.status === 'snoozed') || null;
      setActiveDose((prev) => {
        if (prev && res.doses.some((d) => d.id === prev.id && d.status === 'pending')) {
          return prev;
        }
        return pending;
      });
    } catch {
      setError(lang === 'hi' ? 'डेटा लोड नहीं हो सका। दोबारा कोशिश करें।' : 'Could not load data. Please retry.');
    } finally {
      setLoading(false);
    }
  }, [token, lang]);

  useEffect(() => {
    fetchElder();
  }, [fetchElder]);

  const speakReminder = useCallback(
    (dose: DoseItem, elderTerm: string) => {
      const foodKey =
        dose.food_rule === 'before_food'
          ? 'food_rule_before'
          : dose.food_rule === 'with_food'
          ? 'food_rule_with'
          : dose.food_rule === 'any'
          ? 'food_rule_any'
          : 'food_rule_after';
      const msg = `${t('reminder', { name: elderTerm })}. ${dose.medicine_name} ${dose.strength || ''}, ${
        dose.dose || '1'
      }, ${t(foodKey)}.`;
      speak(msg).catch(() => {});
    },
    [speak, t]
  );

  useSSE(data?.elder.id, (event, payload) => {
    if (event === 'dose_reminder' && payload) {
      setActiveDose(payload);
      setStatusMessage(null);
      setConfirmation(null);
      if (data?.elder) {
        speakReminder(payload, data.elder.address_term || data.elder.name);
      }
      fetchElder();
    } else if (event === 'dose_update' || event === 'data_reset') {
      fetchElder();
    }
  });

  const submitTranscript = async (transcript: string) => {
    if (!data?.elder || !transcript.trim()) return;

    // If we asked why they skipped, save that reason directly
    if (awaitingSkipReason !== null) {
      setIsProcessing(true);
      try {
        const res = await apiPost<{ message: string }>(`/api/elders/${data.elder.id}/voice/confirm`, {
          doseEventId: awaitingSkipReason,
          intent: 'skip',
          confirmed: true,
          reason: transcript.trim(),
        });
        setAwaitingSkipReason(null);
        setStatusMessage(res.message);
        speak(res.message).catch(() => {});
        await fetchElder();
      } finally {
        setIsProcessing(false);
      }
      return;
    }

    setIsProcessing(true);
    setSafetyBanner(null);
    setFamilyAlerted(false);
    setStatusMessage(null);

    try {
      const res = await apiPost<{
        intent: string;
        confidence: number;
        response: string;
        action: string | null;
        requiresConfirmation: boolean;
        doseEventId: number | null;
      }>(`/api/elders/${data.elder.id}/voice`, {
        transcript: transcript.trim(),
        doseEventId: activeDose?.id,
        language: lang,
      });

      if (res.intent === 'confirm_yes' && confirmation) {
        await handleConfirm(true);
        return;
      }
      if (res.intent === 'confirm_no' && confirmation) {
        await handleConfirm(false);
        return;
      }

      speak(res.response).catch(() => {});

      if (res.intent === 'red_flag') {
        setSafetyBanner({ type: 'red_flag', message: res.response });
        setConfirmation(null);
      } else if (res.intent === 'symptom') {
        setSafetyBanner({ type: 'symptom', message: res.response });
        setConfirmation(null);
      } else if (res.action === 'doctor_question') {
        setSafetyBanner({ type: 'doctor_question', message: res.response });
        setConfirmation(null);
      } else if (res.requiresConfirmation) {
        setConfirmation({
          intent: res.intent,
          message: res.response,
          doseEventId: res.doseEventId ?? activeDose?.id ?? null,
        });
      } else {
        setStatusMessage(res.response);
      }
    } catch {
      setStatusMessage(lang === 'hi' ? 'माफ़ कीजिए, फिर से कोशिश करें।' : 'Sorry, please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleMicStart = async () => {
    try {
      const transcript = await startListening();
      if (transcript && transcript.trim()) {
        await submitTranscript(transcript);
      } else {
        setStatusMessage(t('not_understood'));
      }
    } catch {
      setStatusMessage(lang === 'hi' ? 'माइक काम नहीं कर रहा, नीचे के बटन दबाएँ।' : 'Mic unavailable, use buttons below.');
    }
  };

  const handleConfirm = async (confirmed: boolean) => {
    if (!data?.elder || !confirmation) return;

    // If user confirmed skip, ask why before saving
    if (confirmed && confirmation.intent === 'skip' && confirmation.doseEventId) {
      setConfirmation(null);
      setAwaitingSkipReason(confirmation.doseEventId);
      const askMsg = t('skip_reason');
      setStatusMessage(askMsg);
      speak(askMsg).catch(() => {});
      return;
    }

    setIsProcessing(true);
    try {
      const res = await apiPost<{ confirmed: boolean; message: string }>(
        `/api/elders/${data.elder.id}/voice/confirm`,
        {
          doseEventId: confirmation.doseEventId,
          intent: confirmation.intent,
          confirmed,
        }
      );
      setConfirmation(null);
      setStatusMessage(res.message);
      speak(res.message).catch(() => {});
      await fetchElder();
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDemoTrigger = async () => {
    if (!data?.elder) return;
    const res = await apiPost<{ ok: boolean; dose: DoseItem }>('/api/demo/fast-forward', {
      elderId: data.elder.id,
    });
    if (res.dose) {
      setActiveDose(res.dose);
      setStatusMessage(null);
      setConfirmation(null);
      setSafetyBanner(null);
      speakReminder(res.dose, data.elder.address_term || data.elder.name);
      await fetchElder();
    }
  };

  const handleDemoReset = async () => {
    await apiPost('/api/demo/reset', {});
    setConfirmation(null);
    setSafetyBanner(null);
    setStatusMessage(null);
    setAwaitingSkipReason(null);
    await fetchElder();
  };

  const handleAlertFamily = async () => {
    if (!data?.elder) return;
    await apiPost(`/api/elders/${data.elder.id}/alert-family`, {});
    setFamilyAlerted(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-warm-50 dark:bg-neutral-900">
        <LoadingSpinner message="लोड़ हो रहा है..." />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-warm-50 dark:bg-neutral-900 gap-4">
        <p className="text-elder font-bold text-red-700">{error || 'Elder not found'}</p>
        <BigButton onClick={fetchElder} ariaLabel="Retry">
          🔄 दोबारा कोशिश करें
        </BigButton>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-warm-50 dark:bg-neutral-900 text-warm-950 dark:text-warm-100">
      <main className="flex-1 w-full max-w-lg mx-auto px-4 py-4 flex flex-col gap-4">
        {/* Header: Greeting + Lang & Dark Mode toggle */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-elder sm:text-elder-lg font-extrabold leading-tight">
              {t('greeting', { name: data.elder.address_term || data.elder.name })}
            </h1>
            {data.doses.length > 0 && (
              <p className="text-base font-semibold text-warm-800/80 dark:text-warm-300/80">
                {lang === 'hi'
                  ? `आज की बाकी दवाइयाँ: ${data.doses.filter((d) => d.status === 'pending' || d.status === 'snoozed').length}/${data.doses.length}`
                  : `Remaining today: ${data.doses.filter((d) => d.status === 'pending' || d.status === 'snoozed').length}/${data.doses.length}`}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLangOverride(lang === 'hi' ? 'en' : 'hi')}
              aria-label="Switch language"
              className="min-w-touch min-h-touch px-3 rounded-2xl bg-warm-100 dark:bg-neutral-800 border border-warm-300 dark:border-neutral-700 text-lg font-bold flex items-center justify-center"
            >
              {lang === 'hi' ? 'EN' : 'हि'}
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="min-w-touch min-h-touch rounded-2xl bg-warm-100 dark:bg-neutral-800 border border-warm-300 dark:border-neutral-700 text-2xl flex items-center justify-center"
            >
              {darkMode ? '☀️' : '🌙'}
            </button>
          </div>
        </div>

        {/* Safety Alert Banner */}
        {safetyBanner && (
          <SafetyMessage
            type={safetyBanner.type}
            message={safetyBanner.message}
            lang={lang}
            onAlertFamily={handleAlertFamily}
            familyAlerted={familyAlerted}
            onDismiss={() => setSafetyBanner(null)}
          />
        )}

        {/* Current Reminder Card */}
        {activeDose ? (
          <ReminderCard
            dose={activeDose}
            lang={lang}
            highlight
            onSpeak={() => speakReminder(activeDose, data.elder.address_term || data.elder.name)}
          />
        ) : (
          <div className="w-full rounded-3xl p-6 bg-green-50 dark:bg-green-900/20 border-2 border-green-300 dark:border-green-800 text-center">
            <p className="text-elder font-bold text-green-900 dark:text-green-200">{t('no_pending')}</p>
          </div>
        )}

        {/* Status / Answer Message */}
        {statusMessage && !confirmation && (
          <div className="w-full rounded-2xl p-4 bg-white dark:bg-neutral-800 border-2 border-warm-400 text-elder font-bold text-center shadow">
            {statusMessage}
          </div>
        )}

        {/* Skip Reason Quick Chips */}
        {awaitingSkipReason !== null && (
          <div className="grid grid-cols-2 gap-3">
            <BigButton
              variant="warning"
              onClick={() => submitTranscript('तबीयत ठीक नहीं है')}
              ariaLabel="Not feeling well"
              className="text-xl"
            >
              🤒 तबीयत ठीक नहीं
            </BigButton>
            <BigButton
              variant="warning"
              onClick={() => submitTranscript('दवाई ख़त्म हो गई')}
              ariaLabel="Medicine finished"
              className="text-xl"
            >
              💊 दवाई ख़त्म है
            </BigButton>
          </div>
        )}

        {/* Confirmation Bar (Yes/No before saving) */}
        {confirmation && (
          <ConfirmationBar
            message={confirmation.message}
            onConfirm={() => handleConfirm(true)}
            onCancel={() => handleConfirm(false)}
            lang={lang}
          />
        )}

        {/* Huge Mic Button (40vh) */}
        <MicButton
          isListening={isListening}
          isProcessing={isProcessing}
          isSupported={isSupported}
          interimTranscript={interimTranscript}
          onStart={handleMicStart}
          onStop={stopListening}
          lang={lang}
        />

        {/* Large Fallback Action Buttons (always visible, 64px+ touch target) */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <BigButton
            variant="success"
            onClick={() => submitTranscript('le li')}
            disabled={isProcessing}
            ariaLabel="Medicine taken"
            className="text-xl sm:text-2xl px-2"
          >
            {t('taken_btn')}
          </BigButton>
          <BigButton
            variant="warning"
            onClick={() => submitTranscript('baad mein')}
            disabled={isProcessing}
            ariaLabel="Remind later"
            className="text-xl sm:text-2xl px-2"
          >
            {t('snooze_btn')}
          </BigButton>
          <BigButton
            variant="danger"
            onClick={() => submitTranscript('nahi li')}
            disabled={isProcessing}
            ariaLabel="Skip medicine"
            className="text-xl sm:text-2xl px-2"
          >
            {t('skip_btn')}
          </BigButton>
        </div>

        {/* Accessible text fallback for typing questions/symptoms when mic isn't used */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (textInput.trim()) {
              submitTranscript(textInput);
              setTextInput('');
            }
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder={lang === 'hi' ? 'या यहाँ लिखें (जैसे: ले ली, चक्कर आ रहा है)...' : 'Or type here...'}
            aria-label="Type a voice command or question"
            className="flex-1 min-h-touch px-4 rounded-2xl border-2 border-warm-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xl focus:outline-none focus:border-warm-500"
          />
          <BigButton type="submit" variant="primary" ariaLabel="Send" className="text-xl px-4">
            भेजें
          </BigButton>
        </form>

        {/* Demo Controls */}
        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-warm-200 dark:border-neutral-800">
          <BigButton
            variant="warning"
            onClick={handleDemoTrigger}
            ariaLabel="Trigger next demo reminder"
            className="text-lg sm:text-xl"
          >
            {t('demo_trigger')}
          </BigButton>
          <BigButton
            variant="ghost"
            onClick={handleDemoReset}
            ariaLabel="Reset demo data"
            className="text-lg sm:text-xl border border-warm-300 dark:border-neutral-700"
          >
            {t('demo_reset')}
          </BigButton>
        </div>
      </main>

      <Disclaimer lang={lang} />
    </div>
  );
};
