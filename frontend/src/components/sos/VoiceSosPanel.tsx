import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, AlertCircle } from 'lucide-react';

interface VoiceSosPanelProps {
  phrase: string;
  onPhraseDetected: () => void;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export function VoiceSosPanel({ phrase, onPhraseDetected }: VoiceSosPanelProps) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    const win = window as Window & {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    setSupported(Boolean(Ctor));

    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const toggleListening = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as Window & {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) return;

    setError(null);
    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      let latest = '';
      for (let i = 0; i < event.results.length; i++) {
        latest += event.results[i][0].transcript + ' ';
      }
      const clean = latest.trim();
      setTranscript(clean);
      if (phrase && clean.toLowerCase().includes(phrase.toLowerCase())) {
        recognition.stop();
        setListening(false);
        onPhraseDetected();
      }
    };

    recognition.onerror = (ev) => {
      setError(
        ev.error === 'not-allowed'
          ? 'Microphone permission denied. Allow microphone access or use manual SOS.'
          : `Speech recognition error: ${ev.error}`
      );
      setListening(false);
    };

    recognition.onend = () => {
      setListening(false);
    };

    try {
      recognition.start();
      recognitionRef.current = recognition;
      setListening(true);
    } catch {
      setError('Could not start voice listener. Use manual SOS instead.');
    }
  };

  return (
    <div className="card-surface p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-base font-bold">Voice-Activated SOS</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Emergency phrase: <span className="font-semibold text-brand-700 dark:text-brand-300">"{phrase}"</span>
          </p>
        </div>
        {supported && (
          <button
            onClick={toggleListening}
            className={listening ? 'btn-danger' : 'btn-secondary'}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            {listening ? 'Stop Listening' : 'Start Listening'}
          </button>
        )}
      </div>

      {!supported ? (
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>Browser Speech Recognition is not supported here. Use the manual SOS button.</span>
        </div>
      ) : (
        <div className="mt-3 space-y-2 text-xs text-slate-500 dark:text-slate-400">
          <p>
            Browser limitation: Voice listening only works while this tab stays open and active. Continuous background listening when the browser is closed is not supported on web platforms.
          </p>
          {transcript && (
            <p className="rounded-lg bg-slate-100 px-3 py-2 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              Heard: "{transcript}"
            </p>
          )}
          {error && <p className="font-medium text-red-600">{error}</p>}
        </div>
      )}
    </div>
  );
}
