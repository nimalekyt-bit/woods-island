// Built-in AI and STT provider presets (extracted from compat/settings.js).
import { H as n } from "../compat/shared.js";

var qe = [
    {
      id: `groq`,
      name: `Groq`,
      baseUrl: `https://api.groq.com/openai/v1`,
      model: `qwen/qwen3.8-27b`,
      keyUrl: `https://console.groq.com/keys`,
      free: !0,
      note: () =>
        n(
          `Бесплатно, без карты: около 1000 запросов в день, понимает картинки (до трёх в сообщении). Тот же ключ подходит для диктовки.`,
          `Free, no card: about 1000 requests a day, reads pictures (up to three per message). The same key works for dictation.`,
        ),
    },
    {
      id: `gemini`,
      name: `Google Gemini`,
      baseUrl: `https://generativelanguage.googleapis.com/v1beta/openai`,
      model: `gemini-3.8-flash`,
      keyUrl: `https://aistudio.google.com/apikey`,
      free: !0,
      note: () =>
        n(
          `Бесплатный тариф Google AI Studio: картинки, длинные документы. Тот же ключ подходит для диктовки.`,
          `The free tier of Google AI Studio: pictures, long documents. The same key works for dictation.`,
        ),
    },
    {
      id: `openrouter`,
      name: `OpenRouter`,
      baseUrl: `https://openrouter.ai/api/v1`,
      model: `openrouter/free`,
      keyUrl: `https://openrouter.ai/keys`,
      free: !0,
      note: () =>
        n(
          `Бесплатные модели без карты: 50 запросов в день, сервис сам выбирает модель, которая понимает картинки.`,
          `Free models, no card: 50 requests a day; the service itself picks a model that reads pictures.`,
        ),
    },
    {
      id: `deepseek`,
      name: `DeepSeek`,
      baseUrl: `https://api.deepseek.com/v1`,
      model: `deepseek-flash`,
      keyUrl: `https://platform.deepseek.com/api_keys`,
      free: !1,
      note: () => n(`Платно и недорого, понимает картинки.`, `Paid and cheap, reads pictures.`),
    },
    {
      id: `polza`,
      name: `Polza.ai`,
      baseUrl: `https://api.polza.ai/api/v1`,
      model: `google/gemini-3.8-flash`,
      keyUrl: `https://polza.ai`,
      free: !1,
      note: () =>
        n(
          `Шлюз с оплатой в рублях: сотни моделей под одним ключом.`,
          `A gateway billed in roubles: hundreds of models under one key.`,
        ),
    },
    {
      id: `omniroute`,
      name: `OmniRoute`,
      baseUrl: `http://localhost:20128/v1`,
      model: `auto`,
      keyUrl: `http://localhost:20128`,
      free: !1,
      note: () =>
        n(
          `Свой шлюз OmniRoute на этом компьютере: сам выбирает модель из тех, что к нему подключены. Ключ берётся в его панели; если он там выключен, впиши любое слово.`,
          `Your own OmniRoute gateway on this computer: it picks a model itself from those connected to it. The key comes from its dashboard; if keys are off there, type any word.`,
        ),
    },
    {
      id: `apinet`,
      name: `APINET`,
      baseUrl: `https://apinet.cloud/v1`,
      model: `gemini-3.8-flash`,
      keyUrl: `https://apinet.cloud`,
      free: !1,
      note: () => n(`Платный шлюз с оплатой в рублях.`, `A paid gateway billed in roubles.`),
    },
  ],
  Je = [
    {
      id: `groq`,
      name: `Groq · Whisper`,
      baseUrl: `https://api.groq.com/openai/v1`,
      model: `whisper-large-v3-turbo`,
      keyUrl: `https://console.groq.com/keys`,
      free: !0,
      note: () =>
        n(
          `Бесплатно, без карты: до 8 часов речи в день, ответ за секунду. Хорошо понимает русский.`,
          `Free, no card: up to 8 hours of speech a day, answers within a second.`,
        ),
    },
    {
      id: `gemini`,
      name: `Google Gemini`,
      baseUrl: `https://generativelanguage.googleapis.com/v1beta/openai`,
      model: `gemini-3.8-flash`,
      keyUrl: `https://aistudio.google.com/apikey`,
      free: !0,
      note: () =>
        n(
          `Бесплатный тариф Google AI Studio: запись слушает сама модель чата.`,
          `The free tier of Google AI Studio: the chat model itself listens to the recording.`,
        ),
    },
    {
      id: `openai`,
      name: `OpenAI`,
      baseUrl: `https://api.openai.com/v1`,
      model: `gpt-4o-mini-transcribe`,
      keyUrl: `https://platform.openai.com/api-keys`,
      free: !1,
      note: () => n(`Платно, по тарифам OpenAI.`, `Paid, at OpenAI's rates.`),
    },
  ],
  Ye = (e, t) => e.trim().replace(/\/+$/, ``).toLowerCase() === t.trim().replace(/\/+$/, ``).toLowerCase();
function Xe(e, t) {
  let n = (e) =>
    e
      .trim()
      .replace(/^[a-z]+:\/\//i, ``)
      .split(`/`)[0]
      .toLowerCase();
  return n(e) !== `` && n(e) === n(t);
}
function Ze(e, t) {
  return e.find((e) => Ye(e.baseUrl, t));
}
function Qe() {
  return n(
    `Groq, Gemini и OpenRouter доступны не во всех странах: если сервис не отвечает, включи VPN или выбери другой из списка.`,
    ``,
  );
}

export { qe as AI_PRESETS, Je as STT_PRESETS, Ye as sameBaseUrl, Xe as sameHost, Ze as findPreset, Qe as regionalHint };
