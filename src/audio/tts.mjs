/* Gemini TTS, Egyptian Arabic.
   The voice is not a constant of the universe: models move. The default here is
   the current champion on our own scorecard (voice/leaderboard.json), not a
   claim that it will stay the best. Re-run `haraka voice-test` against the
   champion whenever a new model appears. */

export const MODEL = 'gemini-2.5-flash-preview-tts';
/* The endpoint is overridable so the synthesiser can be exercised against a
   local stub (test/audio-stub.mjs). In production the default stands. */
export const API_BASE = 'https://generativelanguage.googleapis.com';
export const VOICES = {
  Sadaltager: { label: 'عم/مدرس', note: 'أثقل وأبطأ، بيدي وزن للكلام', default: true },
  Zubenelgenubi: { label: 'صاحبك بيشرحلك', note: 'أسرع وأقرب' },
  Charon: { label: 'إكسبلينر', note: 'أوضح وأهدى' }
};

const STYLE = (voice) =>
  `اقرأ النص ده بصوت ${VOICES[voice]?.label || 'مصري'}، بلهجة مصرية عامية طبيعية زي حد بيتكلم مع صاحبه، ` +
  `مش فصحى ومش قراءة أخبار. خلي الإيقاع طبيعي والوقفات في مكانها. النص: `;

export async function synthLine(text, { voice = 'Sadaltager', model = MODEL, apiKey = process.env.GEMINI_API_KEY, style = '', apiBase = process.env.GEMINI_API_BASE || API_BASE } = {}) {
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set; `haraka voice` needs it (the render and the gates do not)');
  const url = `${apiBase.replace(/\/+$/, '')}/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const body = {
    contents: [{ parts: [{ text: (style || STYLE(voice)) + text }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } }
    }
  };
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`Gemini TTS ${res.status}: ${(await res.text()).slice(0, 400)}`);
  const json = await res.json();
  const part = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  if (!part) throw new Error('Gemini TTS returned no audio part');
  return Buffer.from(part.inlineData.data, 'base64'); // PCM s16le, 24 kHz, mono
}
