import { useState } from 'react';
import { Bot, Send, ShieldAlert, Globe } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import type { Language } from '../../types';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  provider?: string;
}

const QUICK_PROMPTS: Record<Language, string[]> = {
  en: ['How do I use SOS?', 'Travel safety tips at night', 'How does offline mode work?', 'Set up trusted contacts'],
  te: ['SOS ఎలా ఉపయోగించాలి?', 'రాత్రి ప్రయాణ భద్రతా సూచనలు', 'ఆఫ్‌లైన్ మోడ్ ఎలా పనిచేస్తుంది?'],
  hi: ['SOS का उपयोग कैसे करें?', 'रात में सुरक्षित यात्रा के सुझाव', 'ऑफ़लाइन मोड कैसे काम करता है?'],
};

export function AiAssistantPage() {
  const { language, setLanguage } = useLanguage();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: 'Hello! I am the SafeHer Safety Assistant. Ask me for emergency steps, travel safety advice, offline SMS instructions, or how to use SafeHer features in English, Telugu, or Hindi.',
    },
  ]);
  const [input, setInput] = useState('');
  const [disclaimer, setDisclaimer] = useState(
    'SafeHer AI provides general safety guidance only. It does NOT replace emergency services (dial 112 / 181 / 100 / 108).'
  );
  const [loading, setLoading] = useState(false);

  const sendMessage = async (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (!content || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: content }]);
    setInput('');
    setLoading(true);

    try {
      const res = await api.post('/ai/chat', { message: content, language });
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: res.data.reply, provider: res.data.provider },
      ]);
      if (res.data.disclaimer) setDisclaimer(res.data.disclaimer);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: getApiErrorMessage(err, 'Assistant is temporarily unavailable.') },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold">
            <Bot className="h-6 w-6 text-brand-600" /> AI Safety Assistant
          </h1>
          <p className="text-sm text-slate-500">Multilingual safety guidance in English, Telugu & Hindi</p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 dark:border-slate-700 dark:bg-slate-900">
          <Globe className="h-4 w-4 text-brand-600" />
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as Language)}
            className="bg-transparent text-xs font-semibold focus:outline-none"
          >
            <option value="en">English</option>
            <option value="te">తెలుగు (Telugu)</option>
            <option value="hi">हिंदी (Hindi)</option>
          </select>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{disclaimer}</span>
      </div>

      <div className="card-surface flex h-[500px] flex-col overflow-hidden">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.map((m, idx) => (
            <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-gradient-to-r from-brand-600 to-roseaccent-500 text-white'
                    : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'
                }`}
              >
                {m.text}
                {m.provider && (
                  <p className="mt-2 text-[10px] uppercase tracking-wider opacity-60">
                    Source: {m.provider}
                  </p>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="rounded-2xl bg-slate-100 px-4 py-2.5 text-xs text-slate-500 dark:bg-slate-800">
                Thinking...
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-slate-100 p-3 dark:border-slate-800">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {QUICK_PROMPTS[language].map((prompt) => (
              <button
                key={prompt}
                onClick={() => sendMessage(prompt)}
                className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700 hover:bg-brand-100 dark:border-brand-900 dark:bg-brand-950/50 dark:text-brand-300"
              >
                {prompt}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex gap-2"
          >
            <input
              className="input-field"
              placeholder="Ask for safety advice or emergency instructions..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button type="submit" disabled={loading || !input.trim()} className="btn-primary px-5">
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
