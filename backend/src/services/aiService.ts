import { env } from '../config/env';

export interface AiChatResponse {
  reply: string;
  provider: 'gemini' | 'openai' | 'offline-knowledge-base';
  language: 'en' | 'te' | 'hi';
  disclaimer: string;
}

const DISCLAIMERS: Record<'en' | 'te' | 'hi', string> = {
  en: 'SafeHer AI provides general safety guidance only. It does NOT replace emergency services. In immediate danger, call local emergency services (India: 112, Women Helpline: 181, Police: 100, Ambulance: 108).',
  te: 'సేఫ్‌హర్ AI సాధారణ భద్రతా సూచనలను మాత్రమే ఇస్తుంది. ఇది అత్యవసర సేవలకు ప్రత్యామ్నాయం కాదు. తక్షణ ప్రమాదంలో ఉంటే 112 లేదా మహిళా హెల్ప్‌లైన్ 181 కు కాల్ చేయండి.',
  hi: 'सेफहर AI केवल सामान्य सुरक्षा मार्गदर्शन प्रदान करता है। यह आपातकालीन सेवाओं का विकल्प नहीं है। तत्काल खतरे में 112 या महिला हेल्पलाइन 181 पर कॉल करें।',
};

const SYSTEM_PROMPT = `You are SafeHer Safety Assistant, a calm, practical, concise women's safety guide.
Respond in the requested language (en = English, te = Telugu, hi = Hindi).
Rules:
- Give actionable, grounded personal safety steps.
- Explain SafeHer features accurately (SOS button, Offline SMS composer, Journey check-ins, Fake Call, Nearby Safe Places, Trusted Contacts).
- NEVER claim that police, ambulance, or authorities have been dispatched automatically.
- Remind users to call official emergency numbers (112 / 181 / 100 / 108 in India, or local equivalent) in immediate danger.
- Keep responses clear, bulleted, and reassuring.`;

function fallbackReply(message: string, language: 'en' | 'te' | 'hi'): string {
  const q = message.toLowerCase();

  if (language === 'te') {
    if (q.includes('sos') || q.includes('అత్యవసర')) {
      return 'అత్యవసర SOS ఉపయోగించడానికి:\n• డాష్‌బోర్డ్ లేదా SOS పేజీలోని ఎరుపు SOS బటన్‌ను నొక్కండి.\n• ఇది మీ తాజా లొకేషన్‌ను సేవ్ చేసి, నమ్మదగిన కాంటాక్ట్‌లకు అలర్ట్ పంపడానికి ప్రయత్నిస్తుంది.\n• ఇంటర్నెట్ లేకపోతే ఆఫ్‌లైన్ మోడ్‌లో SMS కంపోజర్ తెరుచుకుంటుంది.\n• తక్షణ ప్రమాదంలో ఉన్నట్లయితే వెంటనే 112 లేదా 181 కు కాల్ చేయండి.';
    }
    if (q.includes('travel') || q.includes('ప్రయాణం') || q.includes('night') || q.includes('రాత్రి')) {
      return 'సురక్షిత ప్రయాణ సూచనలు:\n• జర్నీ మానిటరింగ్‌లో మీ గమ్యస్థానాన్ని మరియు చేరుకునే సమయాన్ని నమోదు చేయండి.\n• బాగా వెలుతురు ఉన్న, జనసంచారం ఉన్న మార్గాలను ఎంచుకోండి.\n• మీ లైవ్ లొకేషన్‌ను నమ్మదగిన కాంటాక్ట్‌తో మాత్రమే షేర్ చేయండి.\n• అవసరమైతే ఫేక్ కాల్ ఫీచర్‌ను షెడ్యూల్ చేసుకోండి.';
    }
    return 'సేఫ్‌హర్ భద్రతా మార్గదర్శి:\n• తక్షణ సహాయం కోసం 112 (జాతీయ అత్యవసర), 181 (మహిళా హెల్ప్‌లైన్), 100 (పోలీస్), లేదా 108 (అంబులెన్స్) కు కాల్ చేయండి.\n• "SOS", "ప్రయాణం", లేదా "ఆఫ్‌లైన్" గురించి అడిగితే వివరణాత్మక సూచనలు ఇస్తాను.';
  }

  if (language === 'hi') {
    if (q.includes('sos') || q.includes('आपात')) {
      return 'आपातकालीन SOS उपयोग करने का तरीका:\n• डैशबोर्ड या SOS पेज पर लाल SOS बटन दबाएं।\n• यह आपकी नवीनतम लोकेशन सुरक्षित करके विश्वसनीय संपर्कों को अलर्ट भेजने का प्रयास करेगा।\n• इंटरनेट न होने पर ऑफ़लाइन मोड में SMS कंपोज़र खुलता है।\n• तत्काल खतरे में सीधे 112 या 181 पर कॉल करें।';
    }
    if (q.includes('travel') || q.includes('यात्रा') || q.includes('night') || q.includes('रात')) {
      return 'सुरक्षित यात्रा सुझाव:\n• जर्नी मॉनिटरिंग में अपना गंतव्य और अपेक्षित समय दर्ज करें।\n• अच्छी रोशनी और भीड़-भाड़ वाले रास्तों को चुनें।\n• लाइव लोकेशन केवल विश्वसनीय संपर्कों के साथ साझा करें।\n• असहज स्थिति में फेक कॉल फीचर का उपयोग करें।';
    }
    return 'सेफहर सुरक्षा गाइड:\n• तत्काल सहायता के लिए 112 (राष्ट्रीय आपातकालीन), 181 (महिला हेल्पलाइन), 100 (पुलिस), या 108 (एम्बुलेंस) पर कॉल करें।\n• आप मुझसे SOS, सुरक्षित यात्रा, ऑफ़लाइन मोड, या विश्वसनीय संपर्कों के बारे में पूछ सकती हैं।';
  }

  if (q.includes('sos') || q.includes('emergency') || q.includes('help') || q.includes('danger')) {
    return [
      'Immediate steps if you feel unsafe:',
      '• Move toward a well-lit, populated place or open shop/public building.',
      '• Call local emergency services directly (e.g., 112 National Emergency, 181 Women Helpline, 100 Police).',
      '• Press the red **SOS button** in SafeHer to log the incident with your latest GPS location and alert your trusted contacts.',
      '• If you are offline, use the **SMS Emergency Fallback** button to open your device SMS app with pre-filled coordinates.',
      '• Keep your screen unlocked and battery-saving mode ready if power is low.',
    ].join('\n');
  }

  if (q.includes('travel') || q.includes('commute') || q.includes('cab') || q.includes('night')) {
    return [
      'Travel & Commute Safety Checklist:',
      '• Start a **Smart Journey** in SafeHer with your destination and check-in interval.',
      '• Share the journey with trusted contacts or a private Safety Group before boarding.',
      '• Verify vehicle plates/driver details and avoid sharing private live links publicly.',
      '• Schedule a **Fake Call** if you want a natural exit from an uncomfortable situation.',
      '• Use **Nearby Safe Places** to locate hospitals, pharmacies, or police stations along your route.',
    ].join('\n');
  }

  if (q.includes('offline') || q.includes('no internet') || q.includes('sms')) {
    return [
      'Using SafeHer Offline:',
      '• When internet drops, SafeHer switches to **Offline Emergency Mode** automatically.',
      '• Emergency contacts and your last known GPS coordinates are cached in IndexedDB on your device.',
      '• Triggering SOS offline queues the incident locally and prepares an SMS via your phone composer (`sms:` link).',
      '• Note: Browsers cannot silently send SMS or guarantee delivery. Always press Send manually in your SMS app and confirm signal.',
      '• Pending SOS events sync automatically once your internet reconnects (without creating duplicates).',
    ].join('\n');
  }

  if (q.includes('contact') || q.includes('group') || q.includes('qr')) {
    return [
      'Setting up your safety network:',
      '• Add at least 2–3 **Trusted Contacts** (mark one as Primary) and verify their phone/email.',
      '• Create a private **Safety Group** and share the invite code only with people you trust.',
      '• Configure your **Emergency QR Card** with limited, revocable info—avoid including your home address or sensitive IDs.',
    ].join('\n');
  }

  return [
    'I can help you with personal safety guidance and SafeHer tools:',
    '• Ask **"How do I use SOS?"** for emergency steps.',
    '• Ask **"Travel safety tips"** for commuting or night travel.',
    '• Ask **"How does offline mode work?"** for SMS fallback and sync.',
    '• Ask **"How to set up trusted contacts?"** to build your circle.',
    '',
    '*(Tip: Connect `GEMINI_API_KEY` or `OPENAI_API_KEY` in the backend `.env` to enable live generative AI responses. Currently using SafeHer built-in safety guidance.)*',
  ].join('\n');
}

export async function generateSafetyReply(
  message: string,
  language: 'en' | 'te' | 'hi'
): Promise<AiChatResponse> {
  const disclaimer = DISCLAIMERS[language] || DISCLAIMERS.en;
  const langName = language === 'te' ? 'Telugu' : language === 'hi' ? 'Hindi' : 'English';

  // 1) Try Gemini API if configured
  if (env.ai.geminiApiKey) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
        env.ai.geminiApiKey
      )}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [
            {
              role: 'user',
              parts: [{ text: `Language: ${langName}\nUser message: ${message}` }],
            },
          ],
          generationConfig: {
            maxOutputTokens: 512,
            temperature: 0.4,
          },
        }),
      });
      if (response.ok) {
        const data = (await response.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) {
          return { reply: text, provider: 'gemini', language, disclaimer };
        }
      }
    } catch (err) {
      console.warn('[AI] Gemini request failed, using offline fallback:', err);
    }
  }

  // 2) Try OpenAI API if configured
  if (env.ai.openaiApiKey) {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.ai.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          max_tokens: 512,
          temperature: 0.4,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: `Language: ${langName}\nUser message: ${message}` },
          ],
        }),
      });
      if (response.ok) {
        const data = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text) {
          return { reply: text, provider: 'openai', language, disclaimer };
        }
      }
    } catch (err) {
      console.warn('[AI] OpenAI request failed, using offline fallback:', err);
    }
  }

  return {
    reply: fallbackReply(message, language),
    provider: 'offline-knowledge-base',
    language,
    disclaimer,
  };
}
