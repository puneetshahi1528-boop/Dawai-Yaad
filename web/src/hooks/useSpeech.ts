import { useState, useCallback, useRef, useEffect } from 'react';

interface SpeechHook {
  speak: (text: string) => Promise<void>;
  startListening: () => Promise<string>;
  stopListening: () => void;
  isSupported: boolean;
  isSpeechSupported: boolean;
  isListening: boolean;
  isSpeaking: boolean;
  interimTranscript: string;
}

// Extend Window for webkit prefix
declare global {
  interface Window {
    webkitSpeechRecognition: any;
    SpeechRecognition: any;
  }
}

export function useSpeech(lang: string = 'hi'): SpeechHook {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const recognitionRef = useRef<any>(null);

  const SpeechRecognitionAPI =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  const isSupported = !!SpeechRecognitionAPI;
  const isSpeechSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  const speak = useCallback(
    (text: string): Promise<void> => {
      return new Promise((resolve, reject) => {
        if (!isSpeechSupported) {
          resolve();
          return;
        }

        // Cancel any ongoing speech
        window.speechSynthesis.cancel();

        const utterance = new SpeechSynthesisUtterance(text);
        const voiceLang = lang === 'hi' ? 'hi-IN' : 'en-IN';

        // Find best matching voice
        const voices = window.speechSynthesis.getVoices();
        const matchingVoice = voices.find((v) => v.lang === voiceLang) ||
          voices.find((v) => v.lang.startsWith(lang)) ||
          voices.find((v) => v.lang.startsWith('hi'));

        if (matchingVoice) {
          utterance.voice = matchingVoice;
        }

        utterance.lang = voiceLang;
        utterance.rate = 0.9; // Slower for elderly clarity
        utterance.pitch = 1.0;
        utterance.volume = 1.0;

        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => {
          setIsSpeaking(false);
          resolve();
        };
        utterance.onerror = (e) => {
          setIsSpeaking(false);
          // Don't reject on 'interrupted' – that's normal when we cancel
          if (e.error === 'interrupted') {
            resolve();
          } else {
            reject(new Error(`Speech error: ${e.error}`));
          }
        };

        window.speechSynthesis.speak(utterance);
      });
    },
    [lang, isSpeechSupported]
  );

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.abort();
      recognitionRef.current = null;
    }
    setIsListening(false);
    setInterimTranscript('');
  }, []);

  const startListening = useCallback((): Promise<string> => {
    return new Promise((resolve, reject) => {
      if (!SpeechRecognitionAPI) {
        reject(new Error('Speech recognition not supported'));
        return;
      }

      // Stop any existing recognition
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }

      const recognition = new SpeechRecognitionAPI();
      recognitionRef.current = recognition;

      const voiceLang = lang === 'hi' ? 'hi-IN' : 'en-IN';
      recognition.lang = voiceLang;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      let finalTranscript = '';
      let silenceTimer: ReturnType<typeof setTimeout>;

      // Timeout after 10 seconds of silence
      const resetSilenceTimer = () => {
        if (silenceTimer) clearTimeout(silenceTimer);
        silenceTimer = setTimeout(() => {
          recognition.stop();
        }, 10000);
      };

      recognition.onstart = () => {
        setIsListening(true);
        setInterimTranscript('');
        resetSilenceTimer();
      };

      recognition.onresult = (event: any) => {
        resetSilenceTimer();
        let interim = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          if (result.isFinal) {
            finalTranscript += result[0].transcript;
          } else {
            interim += result[0].transcript;
          }
        }

        setInterimTranscript(finalTranscript + interim);
      };

      recognition.onend = () => {
        if (silenceTimer) clearTimeout(silenceTimer);
        setIsListening(false);
        recognitionRef.current = null;
        resolve(finalTranscript || interimTranscript);
      };

      recognition.onerror = (event: any) => {
        if (silenceTimer) clearTimeout(silenceTimer);
        setIsListening(false);
        recognitionRef.current = null;

        if (event.error === 'no-speech') {
          resolve('');
        } else if (event.error === 'aborted') {
          resolve(finalTranscript);
        } else {
          reject(new Error(`Recognition error: ${event.error}`));
        }
      };

      recognition.start();
    });
  }, [lang, SpeechRecognitionAPI, interimTranscript]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
      if (isSpeechSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isSpeechSupported]);

  return {
    speak,
    startListening,
    stopListening,
    isSupported,
    isSpeechSupported,
    isListening,
    isSpeaking,
    interimTranscript
  };
}
