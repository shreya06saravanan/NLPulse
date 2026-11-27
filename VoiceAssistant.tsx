"use client";

import { useEffect, useRef, useState } from "react";
import { AudioLines, Check, CircleStop, Languages, Mic, Send, Volume2, X } from "lucide-react";
import { api } from "@/lib/api";
import { LANGUAGES, type LanguageCode, languageLabel } from "@/lib/languages";

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type VoiceResult = {
  intent: string;
  confidence: number;
  language: string;
  response: string;
  translated_response?: string | null;
  requires_confirmation: boolean;
  safety_notice?: string | null;
};

const examples: Record<LanguageCode, string> = {
  "en-IN": "Try: Find a nearby hospital",
  "kn-IN": "ಉದಾಹರಣೆ: ಹತ್ತಿರದ ಆಸ್ಪತ್ರೆಯನ್ನು ಹುಡುಕಿ",
  "hi-IN": "उदाहरण: पास का अस्पताल खोजें",
  "te-IN": "ఉదాహరణ: దగ్గరలోని ఆసుపత్రిని కనుగొనండి",
  "ta-IN": "எடுத்துக்காட்டு: அருகிலுள்ள மருத்துவமனையைக் கண்டறியவும்",
  "ml-IN": "ഉദാഹരണം: അടുത്തുള്ള ആശുപത്രി കണ്ടെത്തുക",
};

export default function VoiceAssistant({ onIntent, initialLanguage = "en-IN" }: { onIntent?: (intent: string) => void; initialLanguage?: LanguageCode }) {
  const [language, setLanguage] = useState<LanguageCode>(initialLanguage);
  useEffect(() => { setLanguage(initialLanguage); }, [initialLanguage]);
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<VoiceResult | null>(null);
  const [error, setError] = useState("");
  const [speechSupported, setSpeechSupported] = useState(false);
  const [consentGiven, setConsentGiven] = useState(false);
  const [consentBusy, setConsentBusy] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const speechEngineRef = useRef<any>(null);
  const [speechProvider, setSpeechProvider] = useState("browser fallback");

  useEffect(() => {
    setSpeechSupported(Boolean(window.SpeechRecognition || window.webkitSpeechRecognition));
    api<Array<{ consent_type: string; granted: boolean }>>("/consents").then((records) => {
      const voiceConsent = records.find((record) => record.consent_type === "VOICE_TRANSCRIPTION");
      if (voiceConsent) setConsentGiven(voiceConsent.granted);
    }).catch(() => undefined);
    return () => {
      recognitionRef.current?.abort();
      speechEngineRef.current?.close?.();
      window.speechSynthesis?.cancel();
    };
  }, []);

  async function grantVoiceConsent(checked: boolean) {
    setConsentBusy(true);
    try {
      await api("/consents", { method: "POST", body: JSON.stringify({ consent_type: "VOICE_TRANSCRIPTION", granted: checked, policy_version: "1.0" }) });
      setConsentGiven(checked);
      if (!checked) stopListening();
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update voice-processing consent.");
    } finally { setConsentBusy(false); }
  }

  async function startListening() {
    setError("");
    if (!consentGiven) { setError("Please review and accept voice transcription consent before using the microphone."); return; }
    setResult(null);
    setTranscript("");
    setInterim("");
    setListening(true);

    // Prefer managed Azure Speech when configured; fall back to browser speech APIs.
    try {
      const credentials = await api<{ token: string; region: string }>("/voice/speech-token");
      const sdk = await import("microsoft-cognitiveservices-speech-sdk");
      const speechConfig = sdk.SpeechConfig.fromAuthorizationToken(credentials.token, credentials.region);
      speechConfig.speechRecognitionLanguage = language;
      const audioConfig = sdk.AudioConfig.fromDefaultMicrophoneInput();
      const recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);
      speechEngineRef.current = recognizer;
      setSpeechProvider("Azure Speech");
      recognizer.recognizeOnceAsync((result) => {
        if (result.reason === sdk.ResultReason.RecognizedSpeech && result.text) setTranscript(result.text);
        else setError("No clear speech was detected. Please try again or type your request.");
        recognizer.close();
        speechEngineRef.current = null;
        setListening(false);
      }, (reason) => {
        setError("Managed speech recognition failed. You can retry or type your request.");
        recognizer.close();
        speechEngineRef.current = null;
        setListening(false);
      });
      return;
    } catch {
      // Browser speech fallback keeps the voice demo usable without cloud credentials.
    }

    const Constructor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Constructor) {
      setListening(false);
      setSpeechProvider("text fallback");
      setError("Speech recognition is unavailable. Type your request below or try a supported browser over HTTPS.");
      return;
    }
    try {
      const recognition = new Constructor();
      recognition.lang = language;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.onresult = (event) => {
        let finalText = "";
        let interimText = "";
        for (let index = event.resultIndex; index < event.results.length; index += 1) {
          const part = event.results[index][0]?.transcript ?? "";
          if (event.results[index].isFinal) finalText += part;
          else interimText += part;
        }
        if (finalText) setTranscript((previous) => `${previous} ${finalText}`.trim());
        setInterim(interimText);
      };
      recognition.onerror = (event) => {
        setListening(false);
        setError(event.error === "not-allowed" ? "Microphone permission was denied. Enable it in your browser settings." : `Voice capture issue: ${event.error}. You can still type your request.`);
      };
      recognition.onend = () => setListening(false);
      recognitionRef.current = recognition;
      setSpeechProvider("browser speech");
      recognition.start();
    } catch {
      setListening(false);
      setError("Could not start microphone capture. Please try again or type your request.");
    }
  }

  function stopListening() {
    recognitionRef.current?.stop();
    speechEngineRef.current?.close?.();
    speechEngineRef.current = null;
    setListening(false);
  }

  async function speak(text: string) {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    try {
      const credentials = await api<{ token: string; region: string }>("/voice/speech-token");
      const sdk = await import("microsoft-cognitiveservices-speech-sdk");
      const speechConfig = sdk.SpeechConfig.fromAuthorizationToken(credentials.token, credentials.region);
      speechConfig.speechSynthesisLanguage = language;
      const audioConfig = sdk.AudioConfig.fromDefaultSpeakerOutput();
      const synthesizer = new sdk.SpeechSynthesizer(speechConfig, audioConfig);
      speechEngineRef.current = synthesizer;
      setSpeechProvider("Azure Speech");
      await new Promise<void>((resolve, reject) => synthesizer.speakTextAsync(text, () => {
        synthesizer.close(); speechEngineRef.current = null; resolve();
      }, (reason) => {
        synthesizer.close(); speechEngineRef.current = null; reject(new Error(String(reason)));
      }));
      return;
    } catch {
      // Use the local browser voice if managed speech is not configured or available.
    }
    if (!("speechSynthesis" in window)) {
      setError("Text-to-speech is not supported in this browser.");
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language;
    utterance.rate = 0.92;
    utterance.onerror = () => setError("Could not play speech. The text response is still available to read.");
    setSpeechProvider("browser speech");
    window.speechSynthesis.speak(utterance);
  }

  async function submit() {
    if (!transcript.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const data = await api<VoiceResult>("/voice/intent", {
        method: "POST",
        body: JSON.stringify({ text: transcript.trim(), language, target_language: language }),
      });
      setResult(data);
      onIntent?.(data.intent);
      const spoken = data.translated_response || data.response;
      speak(spoken);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The voice service is unavailable. Try again or use text navigation.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="voice-shell relative overflow-hidden rounded-[28px] p-5 text-white shadow-soft sm:p-7" aria-label="NLPulse voice assistant">
      <div className="pointer-events-none absolute -right-14 -top-20 h-56 w-56 rounded-full bg-cyan-300/10 blur-3xl" />
      <div className="relative z-10 flex flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-cyan-100"><span className="h-2 w-2 rounded-full bg-emerald-400" /> VOICE-FIRST CARE</div>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Talk to NLPulse</h2>
            <p className="mt-1 max-w-md text-sm leading-6 text-blue-100/75">Speak naturally. I’ll help you navigate care, appointments and health information.</p>
          </div>
          <label className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm">
            <Languages size={16} className="text-cyan-200" />
            <span className="sr-only">Preferred language</span>
            <select value={language} onChange={(event) => setLanguage(event.target.value as LanguageCode)} className="max-w-[130px] bg-transparent text-white outline-none [&>option]:text-slate-900">
              {LANGUAGES.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
            </select>
          </label>
        </div>

        <div className="flex flex-col items-center rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-5 text-center">
          <button type="button" onClick={listening ? stopListening : startListening} className={`voice-mic flex h-20 w-20 items-center justify-center rounded-full border transition focus:outline-none focus:ring-4 focus:ring-cyan-300/30 ${listening ? "border-rose-200 bg-rose-500 shadow-[0_0_0_12px_rgba(244,63,94,.12)]" : "border-cyan-200/40 bg-cyan-400 text-slate-950 hover:bg-cyan-300"}`} aria-label={listening ? "Stop listening" : "Start listening"}>
            {listening ? <CircleStop size={31} /> : <Mic size={31} />}
          </button>
          <div className="mt-3 flex items-center gap-2 text-sm font-medium text-blue-50">{listening ? <><AudioLines size={16} className="text-cyan-300" /> Listening… speak clearly</> : "Tap the microphone to speak"}</div>
          <p className="mt-1 text-xs text-blue-100/55">{speechProvider} · {speechSupported ? "browser mic available" : speechProvider === "Azure Speech" ? "managed mic available" : "text fallback"} · {consentGiven ? "Consent recorded" : "Voice consent required"}</p>
        </div>

        <label className="flex items-start gap-2 text-[11px] leading-5 text-blue-100/65">
          <input type="checkbox" checked={consentGiven} disabled={consentBusy} onChange={(event) => void grantVoiceConsent(event.target.checked)} className="mt-1 accent-cyan-300" />
          <span>{consentBusy ? "Saving consent…" : "I consent to microphone audio being processed by the configured speech service to transcribe my request. NLPulse does not store raw audio in its database. I can revoke consent at any time."}</span>
        </label>

        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <div className="rounded-2xl border border-white/10 bg-slate-950/30 p-3">
            <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[.16em] text-cyan-100/65"><span>Your words · {languageLabel(language)}</span><button className="text-white/60 hover:text-white" onClick={() => { setTranscript(""); setInterim(""); }} type="button" aria-label="Clear transcript"><X size={14} /></button></div>
            <textarea value={transcript} onChange={(event) => setTranscript(event.target.value)} rows={2} placeholder={examples[language]} className="w-full resize-y bg-transparent text-sm leading-6 text-white outline-none placeholder:text-blue-100/35" />
            {interim && <p className="mt-1 text-xs italic text-cyan-100/60">{interim}</p>}
          </div>
          <button disabled={!transcript.trim() || busy} type="button" onClick={submit} className="inline-flex min-h-12 items-center justify-center gap-2 self-stretch rounded-2xl bg-white px-5 text-sm font-semibold text-slate-900 transition hover:bg-cyan-50 disabled:cursor-not-allowed disabled:opacity-40"><Send size={16} /> {busy ? "Thinking…" : "Send"}</button>
        </div>

        {error && <div role="alert" className="rounded-xl border border-amber-300/25 bg-amber-300/10 px-3 py-2 text-sm text-amber-100">{error}</div>}
        {result && <div className="rounded-2xl border border-cyan-200/20 bg-cyan-100/[0.08] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-semibold uppercase tracking-[.15em] text-cyan-100/70">NLPulse response</span><span className="rounded-full bg-emerald-300/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200">{result.intent.replaceAll("_", " ")}</span></div>
          <p className="mt-2 text-sm leading-6 text-white">{result.translated_response || result.response}</p>
          {result.safety_notice && <p className="mt-3 rounded-lg border border-rose-200/25 bg-rose-300/10 p-3 text-xs leading-5 text-rose-100">{result.safety_notice}</p>}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><span className="text-[11px] text-blue-100/55">Intent confidence: {Math.round(result.confidence * 100)}% · Review medical details before acting.</span><button onClick={() => speak(result.translated_response || result.response)} type="button" className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-100 hover:text-white"><Volume2 size={14} /> Play again</button></div>
        </div>}
        <div className="flex items-start gap-2 text-[11px] leading-5 text-blue-100/50"><Check size={13} className="mt-0.5 shrink-0 text-emerald-300" /> Your transcript is editable before sending. NLPulse provides general guidance, not diagnosis or prescriptions. For urgent symptoms, contact emergency services directly.</div>
      </div>
    </section>
  );
}
