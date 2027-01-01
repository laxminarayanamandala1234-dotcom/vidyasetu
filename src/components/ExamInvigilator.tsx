"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Volume2, VolumeX } from "lucide-react";
import { BCP47_BY_LANG } from "@/lib/useVoiceInput";
import { INVIGILATOR_PORTRAIT_PATH, VIDYASETU_LOGO_PATH } from "@/lib/subject-teachers";
import {
  TEACHER_VOICE_PROFILES,
  resolveTeacherVoiceDetailed,
  unlockSpeechSynthesis,
  useAvailableTeacherVoices,
} from "@/lib/teacher-voices";
import type { LanguageCode } from "@/lib/types";

export type InvigilatorState =
  | "watching"
  | "time_low"
  | "tab_warning"
  | "encouraging"
  | "reassuring"
  | "reviewing"
  | "result_high"
  | "result_pass"
  | "result_retry";

interface ExamInvigilatorProps {
  language: LanguageCode;
  state: InvigilatorState;
  officialExam?: boolean;
  announcement?: { id: number; text: string } | null;
}

export const INVIGILATOR_COPY: Record<LanguageCode, {
  name: string;
  watching: string;
  time_low: string;
  tab_warning: string;
  encouraging: string;
  reassuring: string;
  reviewing: string;
  result_high: string;
  result_pass: string;
  result_retry: string;
  collapse: string;
  expand: string;
  voiceOn: string;
  voiceOff: string;
  voiceMissing: string;
}> = {
  en: {
    name: "Invigilator", watching: "Stay focused — read carefully.", time_low: "Hurry up, review and save!", tab_warning: "Please stay on the exam tab.",
    encouraging: "Excellent work — keep going!", reassuring: "Keep going, next one!", reviewing: "Checking your answer sheet…",
    result_high: "Outstanding effort!", result_pass: "Well done, keep practicing!", result_retry: "Review the topics and try again.",
    collapse: "Collapse", expand: "Show controls", voiceOn: "Voice announcements on", voiceOff: "Voice announcements off", voiceMissing: "No matching Invigilator voice is installed.",
  },
  te: {
    name: "పరీక్ష పర్యవేక్షకుడు", watching: "ఏకాగ్రతతో ప్రశ్నను జాగ్రత్తగా చదవండి.", time_low: "త్వరగా సమాధానాలు తనిఖీ చేసి సేవ్ చేయండి!", tab_warning: "దయచేసి పరీక్ష ట్యాబ్‌లోనే ఉండండి.",
    encouraging: "చక్కగా చేస్తున్నారు — కొనసాగించండి!", reassuring: "పర్వాలేదు, తర్వాతి ప్రశ్నకు వెళ్లండి.", reviewing: "జవాబు పత్రాన్ని తనిఖీ చేస్తున్నాం…",
    result_high: "అద్భుతమైన ప్రయత్నం!", result_pass: "బాగా చేశారు, సాధన కొనసాగించండి!", result_retry: "పాఠాలను మళ్లీ చూసి ప్రయత్నించండి.",
    collapse: "మూసివేయి", expand: "నియంత్రణలు చూపించు", voiceOn: "వాయిస్ ప్రకటనలు ఆన్", voiceOff: "వాయిస్ ప్రకటనలు ఆఫ్", voiceMissing: "పరీక్ష పర్యవేక్షకుడి వాయిస్ అందుబాటులో లేదు.",
  },
  hi: {
    name: "परीक्षा पर्यवेक्षक", watching: "ध्यान रखें — प्रश्न सावधानी से पढ़ें।", time_low: "जल्दी करें, उत्तर जाँचकर सेव करें!", tab_warning: "कृपया परीक्षा टैब पर ही रहें।",
    encouraging: "बहुत अच्छा — जारी रखें!", reassuring: "कोई बात नहीं, अगला प्रश्न करें।", reviewing: "उत्तर-पत्र जाँचा जा रहा है…",
    result_high: "शानदार प्रयास!", result_pass: "बहुत बढ़िया, अभ्यास जारी रखें!", result_retry: "विषयों को दोहराकर फिर कोशिश करें।",
    collapse: "छिपाएँ", expand: "नियंत्रण दिखाएँ", voiceOn: "आवाज़ घोषणाएँ चालू", voiceOff: "आवाज़ घोषणाएँ बंद", voiceMissing: "पर्यवेक्षक की मेल खाती आवाज़ उपलब्ध नहीं है।",
  },
  ta: {
    name: "தேர்வு மேற்பார்வையாளர்", watching: "கவனமாக இருந்து கேள்வியை நன்றாகப் படியுங்கள்.", time_low: "விரைவாகச் சரிபார்த்து சேமியுங்கள்!", tab_warning: "தேர்வு தாவலிலேயே இருக்கவும்.",
    encouraging: "அருமை — தொடர்ந்து முயற்சி செய்யுங்கள்!", reassuring: "பரவாயில்லை, அடுத்த கேள்விக்குச் செல்லுங்கள்.", reviewing: "பதில்கள் சரிபார்க்கப்படுகின்றன…",
    result_high: "மிகச் சிறந்த முயற்சி!", result_pass: "நன்றாகச் செய்தீர்கள், பயிற்சியைத் தொடருங்கள்!", result_retry: "பாடங்களை மீண்டும் படித்து முயற்சிக்கவும்.",
    collapse: "சுருக்கு", expand: "கட்டுப்பாடுகளைக் காட்டு", voiceOn: "குரல் அறிவிப்புகள் இயக்கம்", voiceOff: "குரல் அறிவிப்புகள் நிறுத்தம்", voiceMissing: "மேற்பார்வையாளருக்கான குரல் இல்லை.",
  },
  kn: {
    name: "ಪರೀಕ್ಷಾ ಮೇಲ್ವಿಚಾರಕರು", watching: "ಗಮನವಿಟ್ಟು ಪ್ರಶ್ನೆಯನ್ನು ಜಾಗರೂಕತೆಯಿಂದ ಓದಿ.", time_low: "ಬೇಗ ಪರಿಶೀಲಿಸಿ ಉಳಿಸಿ!", tab_warning: "ದಯವಿಟ್ಟು ಪರೀಕ್ಷೆಯ ಟ್ಯಾಬ್‌ನಲ್ಲೇ ಇರಿ.",
    encouraging: "ಅದ್ಭುತ — ಮುಂದುವರಿಸಿ!", reassuring: "ಪರವಾಗಿಲ್ಲ, ಮುಂದಿನ ಪ್ರಶ್ನೆಗೆ ಹೋಗಿ.", reviewing: "ಉತ್ತರಗಳನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…",
    result_high: "ಅತ್ಯುತ್ತಮ ಪ್ರಯತ್ನ!", result_pass: "ಚೆನ್ನಾಗಿದೆ, ಅಭ್ಯಾಸ ಮುಂದುವರಿಸಿ!", result_retry: "ವಿಷಯಗಳನ್ನು ಮರುಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    collapse: "ಮರೆಮಾಡಿ", expand: "ನಿಯಂತ್ರಣಗಳನ್ನು ತೋರಿಸಿ", voiceOn: "ಧ್ವನಿ ಪ್ರಕಟಣೆಗಳು ಆನ್", voiceOff: "ಧ್ವನಿ ಪ್ರಕಟಣೆಗಳು ಆಫ್", voiceMissing: "ಮೇಲ್ವಿಚಾರಕರ ಧ್ವನಿ ಲಭ್ಯವಿಲ್ಲ.",
  },
  ml: {
    name: "പരീക്ഷാ നിരീക്ഷകൻ", watching: "ശ്രദ്ധയോടെ ചോദ്യം വായിക്കുക.", time_low: "വേഗം പരിശോധിച്ച് സേവ് ചെയ്യൂ!", tab_warning: "പരീക്ഷാ ടാബിൽ തുടരുക.",
    encouraging: "മികച്ചത് — തുടരൂ!", reassuring: "സാരമില്ല, അടുത്ത ചോദ്യത്തിലേക്ക് പോകൂ.", reviewing: "ഉത്തരങ്ങൾ പരിശോധിക്കുന്നു…",
    result_high: "മികച്ച ശ്രമം!", result_pass: "നന്നായി, പരിശീലനം തുടരൂ!", result_retry: "വിഷയങ്ങൾ വീണ്ടും പഠിച്ച് ശ്രമിക്കൂ.",
    collapse: "ചുരുക്കുക", expand: "നിയന്ത്രണങ്ങൾ കാണിക്കുക", voiceOn: "ശബ്ദ അറിയിപ്പുകൾ ഓൺ", voiceOff: "ശബ്ദ അറിയിപ്പുകൾ ഓഫ്", voiceMissing: "നിരീക്ഷകന്റെ ശബ്ദം ലഭ്യമല്ല.",
  },
  mr: {
    name: "परीक्षा निरीक्षक", watching: "लक्ष द्या — प्रश्न नीट वाचा.", time_low: "लवकर तपासा आणि जतन करा!", tab_warning: "कृपया परीक्षा टॅबवरच रहा.",
    encouraging: "उत्तम — पुढे चालू ठेवा!", reassuring: "काही हरकत नाही, पुढचा प्रश्न सोडवा.", reviewing: "उत्तरपत्रिका तपासत आहोत…",
    result_high: "उत्कृष्ट प्रयत्न!", result_pass: "छान, सराव सुरू ठेवा!", result_retry: "विषय पुन्हा पाहून प्रयत्न करा.",
    collapse: "लपवा", expand: "नियंत्रणे दाखवा", voiceOn: "आवाज घोषणा सुरू", voiceOff: "आवाज घोषणा बंद", voiceMissing: "निरीक्षकाचा आवाज उपलब्ध नाही.",
  },
  bn: {
    name: "পরীক্ষা পরিদর্শক", watching: "মনোযোগ দিন — প্রশ্নটি ভালো করে পড়ুন।", time_low: "দ্রুত দেখে উত্তর জমা দিন!", tab_warning: "অনুগ্রহ করে পরীক্ষার ট্যাবেই থাকুন।",
    encouraging: "দারুণ — চালিয়ে যান!", reassuring: "সমস্যা নেই, পরের প্রশ্নে যান।", reviewing: "উত্তরপত্র যাচাই হচ্ছে…",
    result_high: "অসাধারণ প্রচেষ্টা!", result_pass: "ভালো করেছেন, অনুশীলন চালিয়ে যান!", result_retry: "বিষয়গুলি দেখে আবার চেষ্টা করুন।",
    collapse: "সংকুচিত করুন", expand: "নিয়ন্ত্রণ দেখান", voiceOn: "কণ্ঠ ঘোষণা চালু", voiceOff: "কণ্ঠ ঘোষণা বন্ধ", voiceMissing: "পরিদর্শকের উপযুক্ত কণ্ঠ নেই।",
  },
  gu: {
    name: "પરીક્ષા નિરીક્ષક", watching: "ધ્યાનથી પ્રશ્ન વાંચો.", time_low: "ઝડપથી તપાસો અને સાચવો!", tab_warning: "કૃપા કરીને પરીક્ષાની ટૅબમાં રહો.",
    encouraging: "ખૂબ સારું — ચાલુ રાખો!", reassuring: "કોઈ વાંધો નહીં, આગળનો પ્રશ્ન કરો.", reviewing: "જવાબો તપાસી રહ્યા છીએ…",
    result_high: "ઉત્કૃષ્ટ પ્રયાસ!", result_pass: "સરસ, અભ્યાસ ચાલુ રાખો!", result_retry: "વિષયો ફરી વાંચીને પ્રયાસ કરો.",
    collapse: "સંકુચિત કરો", expand: "નિયંત્રણ બતાવો", voiceOn: "વૉઇસ જાહેરાતો ચાલુ", voiceOff: "વૉઇસ જાહેરાતો બંધ", voiceMissing: "નિરીક્ષકનો યોગ્ય અવાજ ઉપલબ્ધ નથી.",
  },
  pa: {
    name: "ਪ੍ਰੀਖਿਆ ਨਿਗਰਾਨ", watching: "ਧਿਆਨ ਨਾਲ ਪ੍ਰਸ਼ਨ ਪੜ੍ਹੋ।", time_low: "ਜਲਦੀ ਜਾਂਚੋ ਅਤੇ ਸੰਭਾਲੋ!", tab_warning: "ਕਿਰਪਾ ਕਰਕੇ ਪ੍ਰੀਖਿਆ ਟੈਬ 'ਤੇ ਰਹੋ।",
    encouraging: "ਬਹੁਤ ਵਧੀਆ — ਜਾਰੀ ਰੱਖੋ!", reassuring: "ਕੋਈ ਗੱਲ ਨਹੀਂ, ਅਗਲਾ ਸਵਾਲ ਕਰੋ।", reviewing: "ਜਵਾਬਾਂ ਦੀ ਜਾਂਚ ਹੋ ਰਹੀ ਹੈ…",
    result_high: "ਸ਼ਾਨਦਾਰ ਕੋਸ਼ਿਸ਼!", result_pass: "ਵਧੀਆ, ਅਭਿਆਸ ਜਾਰੀ ਰੱਖੋ!", result_retry: "ਵਿਸ਼ੇ ਦੁਹਰਾ ਕੇ ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰੋ।",
    collapse: "ਸੰਕੁਚਿਤ ਕਰੋ", expand: "ਕੰਟਰੋਲ ਦਿਖਾਓ", voiceOn: "ਆਵਾਜ਼ ਘੋਸ਼ਣਾਵਾਂ ਚਾਲੂ", voiceOff: "ਆਵਾਜ਼ ਘੋਸ਼ਣਾਵਾਂ ਬੰਦ", voiceMissing: "ਨਿਗਰਾਨ ਦੀ ਢੁਕਵੀਂ ਆਵਾਜ਼ ਨਹੀਂ ਹੈ।",
  },
  ur: {
    name: "امتحانی نگران", watching: "توجہ دیں — سوال غور سے پڑھیں۔", time_low: "جلدی جائزہ لے کر محفوظ کریں!", tab_warning: "براہ کرم امتحان والے ٹیب پر رہیں۔",
    encouraging: "بہت خوب — جاری رکھیں!", reassuring: "کوئی بات نہیں، اگلا سوال کریں۔", reviewing: "جوابات کی جانچ ہو رہی ہے…",
    result_high: "شاندار کوشش!", result_pass: "بہت اچھا، مشق جاری رکھیں!", result_retry: "موضوعات دہرائیں اور دوبارہ کوشش کریں۔",
    collapse: "چھپائیں", expand: "کنٹرول دکھائیں", voiceOn: "آواز کے اعلانات آن", voiceOff: "آواز کے اعلانات آف", voiceMissing: "نگران کی مناسب آواز موجود نہیں۔",
  },
};

export function ExamInvigilator({
  language,
  state,
  officialExam = false,
  announcement = null,
}: ExamInvigilatorProps) {
  const [expanded, setExpanded] = useState(false);
  const [voiceAnnouncements, setVoiceAnnouncements] = useState(false);
  const [voiceUnavailable, setVoiceUnavailable] = useState(false);
  const voices = useAvailableTeacherVoices();
  const profile = TEACHER_VOICE_PROFILES.invigilator;
  const locale = BCP47_BY_LANG[language];
  const resolvedVoice = useMemo(
    () => resolveTeacherVoiceDetailed(profile, locale, voices),
    [profile, locale, voices]
  );
  const voice = resolvedVoice.voice;
  const copy = INVIGILATOR_COPY[language];

  useEffect(() => {
    if (!voiceAnnouncements || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (!voice) {
      setVoiceUnavailable(true);
      return;
    }
    setVoiceUnavailable(false);
    const synthesis = window.speechSynthesis;
    synthesis.cancel();
    const timer = window.setTimeout(() => {
      try {
        synthesis.resume();
        const utterance = new SpeechSynthesisUtterance(announcement?.text || copy[state]);
        utterance.lang = voice.lang || locale;
        utterance.voice = voice;
        utterance.pitch = resolvedVoice.pitch;
        utterance.rate = resolvedVoice.rate;
        utterance.volume = 1;
        synthesis.speak(utterance);
      } catch {
        // Ignore transient mobile speech errors
      }
    }, 100);
    return () => {
      window.clearTimeout(timer);
      synthesis.cancel();
    };
  }, [announcement?.id, announcement?.text, copy, locale, resolvedVoice.pitch, resolvedVoice.rate, state, voice, voiceAnnouncements]);

  useEffect(() => () => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  const imagePath = INVIGILATOR_PORTRAIT_PATH;
  return (
    <section
      aria-label={copy.name}
      data-invigilator-state={state}
      className="min-w-0 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm sm:p-4"
    >
      <div className="flex min-w-0 items-center gap-2.5 sm:flex-col sm:items-center sm:gap-3">
        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:h-40 sm:w-full sm:max-w-56">
          <Image
            src={VIDYASETU_LOGO_PATH}
            alt=""
            aria-hidden="true"
            fill
            unoptimized
            className="pointer-events-none object-contain p-2 opacity-10"
          />
          {imagePath ? (
            <Image
              src={imagePath}
              alt={copy.name}
              width={256}
              height={256}
              unoptimized
              className={`relative z-10 h-full w-full object-contain invigilator-character invigilator-${state}`}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-2xl font-black text-slate-500" aria-hidden="true">V</div>
          )}
          <span className="absolute bottom-0 left-0 right-0 z-20 bg-slate-900/80 px-1 py-0.5 text-center text-[8px] font-bold text-white sm:text-[10px]">
            {copy.name}
          </span>
        </div>
        <div className="min-w-0 flex-1 text-left sm:w-full sm:flex-none sm:text-center">
          <h2 className="truncate text-xs font-extrabold text-slate-900 sm:text-sm">{copy.name}</h2>
          <p aria-live="polite" className={`mt-0.5 text-[10px] font-semibold leading-snug sm:text-xs ${state === "time_low" || state === "tab_warning" ? "text-amber-800" : "text-slate-600"}`}>
            {copy[state]}
          </p>
        </div>
        <button
          type="button"
          aria-label={expanded ? copy.collapse : copy.expand}
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
          className="min-h-10 min-w-10 rounded-lg border border-slate-200 px-2 text-[10px] font-semibold text-slate-600 sm:hidden"
        >
          {expanded ? "−" : "+"}
        </button>
      </div>
      <div className={`${expanded ? "mt-2 flex" : "hidden"} items-center justify-between gap-2 sm:mt-3 sm:flex`}>
        <button
          type="button"
          onClick={() => {
            unlockSpeechSynthesis();
            setVoiceAnnouncements((enabled) => !enabled);
          }}
          aria-pressed={voiceAnnouncements}
          aria-label={voiceAnnouncements ? copy.voiceOn : copy.voiceOff}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-[10px] font-semibold text-slate-700 sm:mx-auto sm:text-xs"
        >
          {voiceAnnouncements ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          {voiceAnnouncements ? copy.voiceOn : copy.voiceOff}
        </button>
        {voiceUnavailable && <span role="status" className="text-[10px] text-amber-800">{copy.voiceMissing}</span>}
        {officialExam && <span className="hidden text-[10px] text-slate-500 sm:inline">Official exam monitoring</span>}
      </div>
    </section>
  );
}
