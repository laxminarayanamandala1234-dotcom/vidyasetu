import type { LanguageCode } from "./types";

export interface WhiteboardCopy {
  title: string;
  language: string;
  boardTab: string;
  videoTab: string;
  noVideos: string;
  preparing: string;
  boardReady: string;
  diagramLabel: string;
  teacher: string;
  switchTeacher: string;
  doubtPrompt: string;
  yes: string;
  no: string;
  closing: string;
  replayLesson: string;
  doneClose: string;
  doubtLabel: string;
  doubtPlaceholder: string;
  ask: string;
  thinking: string;
  startMic: string;
  stopMic: string;
  listening: string;
  previous: string;
  play: string;
  pause: string;
  resume: string;
  replay: string;
  next: string;
  speed: string;
  mute: string;
  unmute: string;
  captionsOn: string;
  captionsOff: string;
  progress: string;
  complete: string;
  unsupportedVoice: string;
  voiceInputError: string;
  installVoice: string;
  state: {
    idle: string;
    writing: string;
    explaining: string;
    asking: string;
    listening: string;
    thinking: string;
    happy: string;
  };
  traceStep: string;
  traceVariables: string;
  traceOutput: string;
}

export const WHITEBOARD_COPY: Record<LanguageCode, WhiteboardCopy> = {
  en: {
    title: "Live AI Teacher Whiteboard", language: "Lesson language", boardTab: "Live Whiteboard", videoTab: "Optional YouTube videos", noVideos: "No embeddable videos were found; the live whiteboard is still available.",
    preparing: "Preparing your live lesson…", boardReady: "The board is ready.", diagramLabel: "Lesson concept diagram", teacher: "VidyaSetu AI Teacher",
    switchTeacher: "Switch Teacher", doubtPrompt: "Do you have any doubt?", yes: "Yes", no: "No", closing: "Awesome! Keep practicing!",
    replayLesson: "Replay Lesson", doneClose: "Done / Close", doubtLabel: "What would you like me to explain?", doubtPlaceholder: "Ask your doubt…",
    ask: "Ask", thinking: "Thinking", startMic: "Speak your doubt", stopMic: "Stop voice input", listening: "Listening…",
    previous: "Previous slide", play: "Play", pause: "Pause", resume: "Resume", replay: "Replay", next: "Next slide", speed: "Speed",
    mute: "Mute teacher voice", unmute: "Unmute teacher voice", captionsOn: "Captions: On", captionsOff: "Captions: Off",
    progress: "Progress", complete: "complete", unsupportedVoice: "Voice narration is unavailable; the animated board and captions will continue.", voiceInputError: "Microphone input is unavailable. Type your question instead.",
    installVoice: "Install the $language voice in device settings for native audio.",
    state: { idle: "Ready to teach", writing: "Writing on the board", explaining: "Explaining", asking: "Asking a question", listening: "Listening", thinking: "Preparing your explanation", happy: "Great work" },
    traceStep: "Step", traceVariables: "Variables", traceOutput: "Output",
  },
  te: {
    title: "లైవ్ AI టీచర్ వైట్‌బోర్డ్", language: "పాఠం భాష", boardTab: "లైవ్ బోర్డు", videoTab: "ఐచ్ఛిక YouTube వీడియోలు", noVideos: "వీడియోలు దొరకలేదు; లైవ్ బోర్డును ఉపయోగించవచ్చు.",
    preparing: "మీ పాఠాన్ని సిద్ధం చేస్తున్నాం…", boardReady: "బోర్డు సిద్ధంగా ఉంది.", diagramLabel: "పాఠ్య భావన చిత్రం", teacher: "విద్యాసేతు AI ఉపాధ్యాయుడు",
    switchTeacher: "ఉపాధ్యాయుడిని మార్చండి", doubtPrompt: "మీకు ఏదైనా సందేహం ఉందా?", yes: "అవును", no: "లేదు", closing: "చాలా బాగుంది! సాధన కొనసాగించండి!",
    replayLesson: "పాఠాన్ని మళ్లీ చూడండి", doneClose: "పూర్తి / మూసివేయి", doubtLabel: "ఏమి వివరించాలి?", doubtPlaceholder: "మీ సందేహాన్ని అడగండి…",
    ask: "అడగండి", thinking: "ఆలోచిస్తోంది", startMic: "సందేహాన్ని మాట్లాడండి", stopMic: "వాయిస్ ఇన్‌పుట్ ఆపు", listening: "వింటోంది…",
    previous: "మునుపటి స్లైడ్", play: "ప్రారంభించు", pause: "పాజ్", resume: "కొనసాగించు", replay: "మళ్లీ చూపించు", next: "తదుపరి స్లైడ్", speed: "వేగం",
    mute: "వాయిస్ ఆపు", unmute: "వాయిస్ ప్రారంభించు", captionsOn: "క్యాప్షన్లు: ఆన్", captionsOff: "క్యాప్షన్లు: ఆఫ్",
    progress: "పురోగతి", complete: "పూర్తి", unsupportedVoice: "వాయిస్ అందుబాటులో లేదు; బోర్డు రాత, క్యాప్షన్లు కొనసాగుతాయి.", voiceInputError: "మైక్రోఫోన్ ఇన్‌పుట్ అందుబాటులో లేదు. బదులుగా టైప్ చేయండి.",
    installVoice: "సహజ వాయిస్ కోసం పరికర సెట్టింగ్‌లలో $language వాయిస్‌ను ఇన్‌స్టాల్ చేయండి.",
    state: { idle: "బోధించడానికి సిద్ధం", writing: "బోర్డుపై రాస్తోంది", explaining: "వివరిస్తోంది", asking: "ప్రశ్న అడుగుతోంది", listening: "వింటోంది", thinking: "వివరణ సిద్ధం చేస్తోంది", happy: "చాలా బాగా చేశారు" },
    traceStep: "దశ", traceVariables: "వేరియబుల్స్", traceOutput: "అవుట్‌పుట్",
  },
  hi: {
    title: "लाइव AI शिक्षक व्हाइटबोर्ड", language: "पाठ की भाषा", boardTab: "लाइव बोर्ड", videoTab: "वैकल्पिक YouTube वीडियो", noVideos: "कोई वीडियो नहीं मिला; लाइव बोर्ड उपलब्ध है।",
    preparing: "आपका पाठ तैयार हो रहा है…", boardReady: "बोर्ड तैयार है।", diagramLabel: "पाठ की अवधारणा का चित्र", teacher: "विद्यासेतु AI शिक्षक",
    switchTeacher: "शिक्षक बदलें", doubtPrompt: "क्या आपको कोई सवाल है?", yes: "हाँ", no: "नहीं", closing: "बहुत बढ़िया! अभ्यास जारी रखें!",
    replayLesson: "पाठ फिर से देखें", doneClose: "हो गया / बंद करें", doubtLabel: "आप क्या समझना चाहेंगे?", doubtPlaceholder: "अपना सवाल पूछें…",
    ask: "पूछें", thinking: "सोच रहा है", startMic: "अपना सवाल बोलें", stopMic: "वॉइस इनपुट रोकें", listening: "सुन रहा है…",
    previous: "पिछली स्लाइड", play: "चलाएँ", pause: "रोकें", resume: "जारी रखें", replay: "फिर चलाएँ", next: "अगली स्लाइड", speed: "गति",
    mute: "शिक्षक की आवाज़ बंद करें", unmute: "शिक्षक की आवाज़ चालू करें", captionsOn: "कैप्शन: चालू", captionsOff: "कैप्शन: बंद",
    progress: "प्रगति", complete: "पूरा", unsupportedVoice: "आवाज़ उपलब्ध नहीं है; बोर्ड लेखन और कैप्शन जारी रहेंगे।", voiceInputError: "माइक्रोफ़ोन उपलब्ध नहीं है। इसके बजाय टाइप करें।",
    installVoice: "स्वाभाविक ऑडियो के लिए डिवाइस सेटिंग में $language आवाज़ इंस्टॉल करें।",
    state: { idle: "पढ़ाने के लिए तैयार", writing: "बोर्ड पर लिख रहा है", explaining: "समझा रहा है", asking: "सवाल पूछ रहा है", listening: "सुन रहा है", thinking: "समझाने की तैयारी", happy: "बहुत अच्छा" },
    traceStep: "चरण", traceVariables: "वेरिएबल", traceOutput: "आउटपुट",
  },
  ta: {
    title: "நேரடி AI ஆசிரியர் பலகை", language: "பாட மொழி", boardTab: "நேரடி பலகை", videoTab: "விருப்ப YouTube காணொளிகள்", noVideos: "காணொளிகள் கிடைக்கவில்லை; நேரடி பலகையைப் பயன்படுத்தலாம்.",
    preparing: "உங்கள் பாடம் தயாராகிறது…", boardReady: "பலகை தயாராக உள்ளது.", diagramLabel: "பாடக் கருத்து வரைபடம்", teacher: "வித்யாசேது AI ஆசிரியர்",
    switchTeacher: "ஆசிரியரை மாற்று", doubtPrompt: "உங்களுக்கு ஏதேனும் சந்தேகம் உள்ளதா?", yes: "ஆம்", no: "இல்லை", closing: "அருமை! தொடர்ந்து பயிற்சி செய்யுங்கள்!",
    replayLesson: "பாடத்தை மீண்டும் இயக்கு", doneClose: "முடி / மூடு", doubtLabel: "எதை விளக்க வேண்டும்?", doubtPlaceholder: "உங்கள் சந்தேகத்தைக் கேளுங்கள்…",
    ask: "கேள்", thinking: "சிந்திக்கிறது", startMic: "சந்தேகத்தைப் பேசுங்கள்", stopMic: "குரல் உள்ளீட்டை நிறுத்து", listening: "கேட்கிறது…",
    previous: "முந்தைய ஸ்லைடு", play: "இயக்கு", pause: "இடைநிறுத்து", resume: "தொடரவும்", replay: "மீண்டும் இயக்கு", next: "அடுத்த ஸ்லைடு", speed: "வேகம்",
    mute: "ஆசிரியர் குரலை முடக்கு", unmute: "ஆசிரியர் குரலை இயக்கு", captionsOn: "தலைப்புகள்: இயக்கு", captionsOff: "தலைப்புகள்: முடக்கு",
    progress: "முன்னேற்றம்", complete: "முடிந்தது", unsupportedVoice: "குரல் வசதி இல்லை; பலகை எழுதுதலும் தலைப்புகளும் தொடரும்.", voiceInputError: "ஒலிவாங்கி கிடைக்கவில்லை. பதிலாகத் தட்டச்சு செய்யுங்கள்.",
    installVoice: "இயல்பான ஒலிக்காக சாதன அமைப்புகளில் $language குரலை நிறுவவும்.",
    state: { idle: "கற்பிக்கத் தயார்", writing: "பலகையில் எழுதுகிறது", explaining: "விளக்குகிறது", asking: "கேள்வி கேட்கிறது", listening: "கேட்கிறது", thinking: "விளக்கத் தயாராகிறது", happy: "மிக நன்று" },
    traceStep: "படி", traceVariables: "மாறிகள்", traceOutput: "வெளியீடு",
  },
  kn: {
    title: "ಲೈವ್ AI ಶಿಕ್ಷಕರ ಫಲಕ", language: "ಪಾಠದ ಭಾಷೆ", boardTab: "ಲೈವ್ ಫಲಕ", videoTab: "ಐಚ್ಛಿಕ YouTube ವೀಡಿಯೊಗಳು", noVideos: "ವೀಡಿಯೊಗಳು ಸಿಗಲಿಲ್ಲ; ಲೈವ್ ಫಲಕ ಲಭ್ಯವಿದೆ.",
    preparing: "ನಿಮ್ಮ ಪಾಠ ಸಿದ್ಧವಾಗುತ್ತಿದೆ…", boardReady: "ಫಲಕ ಸಿದ್ಧವಾಗಿದೆ.", diagramLabel: "ಪಾಠದ ಕಲ್ಪನೆಯ ಚಿತ್ರ", teacher: "ವಿದ್ಯಾಸೇತು AI ಶಿಕ್ಷಕರು",
    switchTeacher: "ಶಿಕ್ಷಕರನ್ನು ಬದಲಿಸಿ", doubtPrompt: "ನಿಮಗೆ ಯಾವುದಾದರೂ ಸಂದೇಹವಿದೆಯೇ?", yes: "ಹೌದು", no: "ಇಲ್ಲ", closing: "ಅದ್ಭುತ! ಅಭ್ಯಾಸ ಮುಂದುವರಿಸಿ!",
    replayLesson: "ಪಾಠವನ್ನು ಮತ್ತೆ ವೀಕ್ಷಿಸಿ", doneClose: "ಮುಗಿಸಿ / ಮುಚ್ಚಿ", doubtLabel: "ನಾನು ಏನನ್ನು ವಿವರಿಸಲಿ?", doubtPlaceholder: "ನಿಮ್ಮ ಸಂದೇಹವನ್ನು ಕೇಳಿ…",
    ask: "ಕೇಳಿ", thinking: "ಯೋಚಿಸುತ್ತಿದೆ", startMic: "ಸಂದೇಹವನ್ನು ಮಾತನಾಡಿ", stopMic: "ಧ್ವನಿ ಇನ್‌ಪುಟ್ ನಿಲ್ಲಿಸಿ", listening: "ಆಲಿಸುತ್ತಿದೆ…",
    previous: "ಹಿಂದಿನ ಸ್ಲೈಡ್", play: "ಪ್ರಾರಂಭಿಸಿ", pause: "ವಿರಾಮ", resume: "ಮುಂದುವರಿಸಿ", replay: "ಮತ್ತೆ ಪ್ಲೇ", next: "ಮುಂದಿನ ಸ್ಲೈಡ್", speed: "ವೇಗ",
    mute: "ಶಿಕ್ಷಕರ ಧ್ವನಿ ನಿಲ್ಲಿಸಿ", unmute: "ಶಿಕ್ಷಕರ ಧ್ವನಿ ಆನ್ ಮಾಡಿ", captionsOn: "ಶೀರ್ಷಿಕೆಗಳು: ಆನ್", captionsOff: "ಶೀರ್ಷಿಕೆಗಳು: ಆಫ್",
    progress: "ಪ್ರಗತಿ", complete: "ಪೂರ್ಣ", unsupportedVoice: "ಧ್ವನಿ ಲಭ್ಯವಿಲ್ಲ; ಫಲಕ ಬರವಣಿಗೆ ಮತ್ತು ಶೀರ್ಷಿಕೆಗಳು ಮುಂದುವರಿಯುತ್ತವೆ.", voiceInputError: "ಮೈಕ್ರೊಫೋನ್ ಲಭ್ಯವಿಲ್ಲ. ಬದಲಿಗೆ ಟೈಪ್ ಮಾಡಿ.",
    installVoice: "ಸ್ವಾಭಾವಿಕ ಧ್ವನಿಗಾಗಿ ಸಾಧನ ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ $language ಧ್ವನಿಯನ್ನು ಸ್ಥಾಪಿಸಿ.",
    state: { idle: "ಬೋಧಿಸಲು ಸಿದ್ಧ", writing: "ಫಲಕದಲ್ಲಿ ಬರೆಯುತ್ತಿದೆ", explaining: "ವಿವರಿಸುತ್ತಿದೆ", asking: "ಪ್ರಶ್ನೆ ಕೇಳುತ್ತಿದೆ", listening: "ಆಲಿಸುತ್ತಿದೆ", thinking: "ವಿವರಣೆ ಸಿದ್ಧಪಡಿಸುತ್ತಿದೆ", happy: "ಚೆನ್ನಾಗಿದೆ" },
    traceStep: "ಹಂತ", traceVariables: "ಚರಾಂಶಗಳು", traceOutput: "ಔಟ್‌ಪುಟ್",
  },
  ml: {
    title: "ലൈവ് AI അധ്യാപക ബോർഡ്", language: "പാഠഭാഷ", boardTab: "ലൈവ് ബോർഡ്", videoTab: "ഐച്ഛിക YouTube വീഡിയോകൾ", noVideos: "വീഡിയോകൾ കണ്ടെത്തിയില്ല; ലൈവ് ബോർഡ് ഉപയോഗിക്കാം.",
    preparing: "നിങ്ങളുടെ പാഠം തയ്യാറാക്കുന്നു…", boardReady: "ബോർഡ് തയ്യാറാണ്.", diagramLabel: "പാഠ ആശയത്തിന്റെ ചിത്രം", teacher: "വിദ്യാസേതു AI അധ്യാപകൻ",
    switchTeacher: "അധ്യാപകനെ മാറ്റുക", doubtPrompt: "നിങ്ങൾക്ക് എന്തെങ്കിലും സംശയമുണ്ടോ?", yes: "അതെ", no: "ഇല്ല", closing: "മികച്ചത്! പരിശീലനം തുടരൂ!",
    replayLesson: "പാഠം വീണ്ടും കാണുക", doneClose: "പൂർത്തിയാക്കുക / അടയ്ക്കുക", doubtLabel: "എന്താണ് വിശദീകരിക്കേണ്ടത്?", doubtPlaceholder: "നിങ്ങളുടെ സംശയം ചോദിക്കൂ…",
    ask: "ചോദിക്കുക", thinking: "ചിന്തിക്കുന്നു", startMic: "സംശയം പറയുക", stopMic: "ശബ്ദ ഇൻപുട്ട് നിർത്തുക", listening: "കേൾക്കുന്നു…",
    previous: "മുൻ സ്ലൈഡ്", play: "പ്ലേ", pause: "താൽക്കാലികമായി നിർത്തുക", resume: "തുടരുക", replay: "വീണ്ടും പ്ലേ", next: "അടുത്ത സ്ലൈഡ്", speed: "വേഗത",
    mute: "അധ്യാപക ശബ്ദം നിർത്തുക", unmute: "അധ്യാപക ശബ്ദം ഓണാക്കുക", captionsOn: "ക്യാപ്ഷനുകൾ: ഓൺ", captionsOff: "ക്യാപ്ഷനുകൾ: ഓഫ്",
    progress: "പുരോഗതി", complete: "പൂർത്തിയായി", unsupportedVoice: "ശബ്ദം ലഭ്യമല്ല; ബോർഡ് എഴുത്തും ക്യാപ്ഷനുകളും തുടരും.", voiceInputError: "മൈക്രോഫോൺ ലഭ്യമല്ല. പകരം ടൈപ്പ് ചെയ്യുക.",
    installVoice: "സ്വാഭാവിക ശബ്ദത്തിനായി ഉപകരണ ക്രമീകരണങ്ങളിൽ $language ശബ്ദം ഇൻസ്റ്റാൾ ചെയ്യുക.",
    state: { idle: "പഠിപ്പിക്കാൻ തയ്യാറാണ്", writing: "ബോർഡിൽ എഴുതുന്നു", explaining: "വിശദീകരിക്കുന്നു", asking: "ചോദ്യം ചോദിക്കുന്നു", listening: "കേൾക്കുന്നു", thinking: "വിശദീകരണം തയ്യാറാക്കുന്നു", happy: "വളരെ നന്നായി" },
    traceStep: "ഘട്ടം", traceVariables: "വേരിയബിളുകൾ", traceOutput: "ഔട്ട്പുട്ട്",
  },
  mr: {
    title: "लाइव्ह AI शिक्षक फळा", language: "पाठाची भाषा", boardTab: "लाइव्ह फळा", videoTab: "ऐच्छिक YouTube व्हिडिओ", noVideos: "व्हिडिओ सापडले नाहीत; लाइव्ह फळा उपलब्ध आहे.",
    preparing: "तुमचा पाठ तयार होत आहे…", boardReady: "फळा तयार आहे.", diagramLabel: "पाठाच्या संकल्पनेचे चित्र", teacher: "विद्यासेतू AI शिक्षक",
    switchTeacher: "शिक्षक बदला", doubtPrompt: "तुम्हाला काही शंका आहे का?", yes: "होय", no: "नाही", closing: "छान! सराव सुरू ठेवा!",
    replayLesson: "पाठ पुन्हा पाहा", doneClose: "पूर्ण / बंद करा", doubtLabel: "काय समजावून सांगू?", doubtPlaceholder: "तुमचा प्रश्न विचारा…",
    ask: "विचारा", thinking: "विचार करत आहे", startMic: "तुमचा प्रश्न बोला", stopMic: "आवाज इनपुट थांबवा", listening: "ऐकत आहे…",
    previous: "मागील स्लाइड", play: "सुरू करा", pause: "थांबवा", resume: "पुन्हा सुरू करा", replay: "पुन्हा दाखवा", next: "पुढील स्लाइड", speed: "वेग",
    mute: "शिक्षकाचा आवाज बंद करा", unmute: "शिक्षकाचा आवाज सुरू करा", captionsOn: "मथळे: सुरू", captionsOff: "मथळे: बंद",
    progress: "प्रगती", complete: "पूर्ण", unsupportedVoice: "आवाज उपलब्ध नाही; फळ्यावरील लेखन आणि मथळे सुरू राहतील.", voiceInputError: "मायक्रोफोन उपलब्ध नाही. त्याऐवजी टाइप करा.",
    installVoice: "नैसर्गिक आवाजासाठी डिव्हाइस सेटिंग्जमध्ये $language आवाज स्थापित करा.",
    state: { idle: "शिकवण्यासाठी तयार", writing: "फळ्यावर लिहित आहे", explaining: "समजावून सांगत आहे", asking: "प्रश्न विचारत आहे", listening: "ऐकत आहे", thinking: "स्पष्टीकरण तयार करत आहे", happy: "उत्तम काम" },
    traceStep: "पायरी", traceVariables: "चल", traceOutput: "आउटपुट",
  },
  bn: {
    title: "লাইভ AI শিক্ষক বোর্ড", language: "পাঠের ভাষা", boardTab: "লাইভ বোর্ড", videoTab: "ঐচ্ছিক YouTube ভিডিও", noVideos: "কোনো ভিডিও পাওয়া যায়নি; লাইভ বোর্ড ব্যবহার করতে পারেন।",
    preparing: "আপনার পাঠ তৈরি হচ্ছে…", boardReady: "বোর্ড প্রস্তুত।", diagramLabel: "পাঠের ধারণার চিত্র", teacher: "বিদ্যাসেতু AI শিক্ষক",
    switchTeacher: "শিক্ষক বদলান", doubtPrompt: "আপনার কি কোনো প্রশ্ন আছে?", yes: "হ্যাঁ", no: "না", closing: "দারুণ! অনুশীলন চালিয়ে যান!",
    replayLesson: "পাঠ আবার দেখুন", doneClose: "সম্পন্ন / বন্ধ করুন", doubtLabel: "কী বুঝিয়ে বলব?", doubtPlaceholder: "আপনার প্রশ্ন লিখুন…",
    ask: "জিজ্ঞাসা করুন", thinking: "ভাবছে", startMic: "প্রশ্নটি বলুন", stopMic: "ভয়েস ইনপুট বন্ধ করুন", listening: "শুনছে…",
    previous: "আগের স্লাইড", play: "চালান", pause: "বিরতি", resume: "চালিয়ে যান", replay: "আবার চালান", next: "পরের স্লাইড", speed: "গতি",
    mute: "শিক্ষকের কণ্ঠ বন্ধ করুন", unmute: "শিক্ষকের কণ্ঠ চালু করুন", captionsOn: "ক্যাপশন: চালু", captionsOff: "ক্যাপশন: বন্ধ",
    progress: "অগ্রগতি", complete: "সম্পূর্ণ", unsupportedVoice: "কণ্ঠস্বর পাওয়া যায়নি; বোর্ড লেখা ও ক্যাপশন চলবে।", voiceInputError: "মাইক্রোফোন উপলব্ধ নেই। পরিবর্তে লিখুন।",
    installVoice: "স্বাভাবিক কণ্ঠের জন্য ডিভাইস সেটিংসে $language কণ্ঠ ইনস্টল করুন।",
    state: { idle: "পড়ানোর জন্য প্রস্তুত", writing: "বোর্ডে লিখছে", explaining: "ব্যাখ্যা করছে", asking: "প্রশ্ন করছে", listening: "শুনছে", thinking: "ব্যাখ্যা তৈরি করছে", happy: "খুব ভালো" },
    traceStep: "ধাপ", traceVariables: "ভেরিয়েবল", traceOutput: "আউটপুট",
  },
  gu: {
    title: "લાઇવ AI શિક્ષક બોર્ડ", language: "પાઠની ભાષા", boardTab: "લાઇવ બોર્ડ", videoTab: "વૈકલ્પિક YouTube વિડિયો", noVideos: "કોઈ વિડિયો મળ્યો નથી; લાઇવ બોર્ડ ઉપલબ્ધ છે.",
    preparing: "તમારો પાઠ તૈયાર થઈ રહ્યો છે…", boardReady: "બોર્ડ તૈયાર છે.", diagramLabel: "પાઠના વિચારનું ચિત્ર", teacher: "વિદ્યાસેતુ AI શિક્ષક",
    switchTeacher: "શિક્ષક બદલો", doubtPrompt: "તમને કોઈ પ્રશ્ન છે?", yes: "હા", no: "ના", closing: "ખૂબ સરસ! અભ્યાસ ચાલુ રાખો!",
    replayLesson: "પાઠ ફરી જુઓ", doneClose: "પૂર્ણ / બંધ કરો", doubtLabel: "શું સમજાવું?", doubtPlaceholder: "તમારો પ્રશ્ન પૂછો…",
    ask: "પૂછો", thinking: "વિચારી રહ્યા છે", startMic: "તમારો પ્રશ્ન બોલો", stopMic: "વૉઇસ ઇનપુટ બંધ કરો", listening: "સાંભળી રહ્યા છે…",
    previous: "પાછલી સ્લાઇડ", play: "ચાલુ કરો", pause: "રોકો", resume: "ચાલુ રાખો", replay: "ફરી ચલાવો", next: "આગળની સ્લાઇડ", speed: "ઝડપ",
    mute: "શિક્ષકનો અવાજ બંધ કરો", unmute: "શિક્ષકનો અવાજ ચાલુ કરો", captionsOn: "કૅપ્શન: ચાલુ", captionsOff: "કૅપ્શન: બંધ",
    progress: "પ્રગતિ", complete: "પૂર્ણ", unsupportedVoice: "અવાજ ઉપલબ્ધ નથી; બોર્ડ લેખન અને કૅપ્શન ચાલુ રહેશે.", voiceInputError: "માઇક્રોફોન ઉપલબ્ધ નથી. તેના બદલે લખો.",
    installVoice: "કુદરતી અવાજ માટે ઉપકરણ સેટિંગ્સમાં $language અવાજ ઇન્સ્ટોલ કરો.",
    state: { idle: "ભણાવવા તૈયાર", writing: "બોર્ડ પર લખી રહ્યા છે", explaining: "સમજાવી રહ્યા છે", asking: "પ્રશ્ન પૂછી રહ્યા છે", listening: "સાંભળી રહ્યા છે", thinking: "સમજૂતી તૈયાર કરી રહ્યા છે", happy: "ખૂબ સરસ" },
    traceStep: "પગલું", traceVariables: "ચલ", traceOutput: "આઉટપુટ",
  },
  pa: {
    title: "ਲਾਈਵ AI ਅਧਿਆਪਕ ਬੋਰਡ", language: "ਪਾਠ ਦੀ ਭਾਸ਼ਾ", boardTab: "ਲਾਈਵ ਬੋਰਡ", videoTab: "ਵਿਕਲਪਿਕ YouTube ਵੀਡੀਓ", noVideos: "ਕੋਈ ਵੀਡੀਓ ਨਹੀਂ ਮਿਲੀ; ਲਾਈਵ ਬੋਰਡ ਉਪਲਬਧ ਹੈ।",
    preparing: "ਤੁਹਾਡਾ ਪਾਠ ਤਿਆਰ ਹੋ ਰਿਹਾ ਹੈ…", boardReady: "ਬੋਰਡ ਤਿਆਰ ਹੈ।", diagramLabel: "ਪਾਠ ਦੇ ਵਿਚਾਰ ਦਾ ਚਿੱਤਰ", teacher: "ਵਿਦਿਆਸੇਤੂ AI ਅਧਿਆਪਕ",
    switchTeacher: "ਅਧਿਆਪਕ ਬਦਲੋ", doubtPrompt: "ਕੀ ਤੁਹਾਡਾ ਕੋਈ ਸਵਾਲ ਹੈ?", yes: "ਹਾਂ", no: "ਨਹੀਂ", closing: "ਸ਼ਾਬਾਸ਼! ਅਭਿਆਸ ਜਾਰੀ ਰੱਖੋ!",
    replayLesson: "ਪਾਠ ਦੁਬਾਰਾ ਚਲਾਓ", doneClose: "ਮੁਕੰਮਲ / ਬੰਦ ਕਰੋ", doubtLabel: "ਕੀ ਸਮਝਾਵਾਂ?", doubtPlaceholder: "ਆਪਣਾ ਸਵਾਲ ਪੁੱਛੋ…",
    ask: "ਪੁੱਛੋ", thinking: "ਸੋਚ ਰਿਹਾ ਹੈ", startMic: "ਆਪਣਾ ਸਵਾਲ ਬੋਲੋ", stopMic: "ਆਵਾਜ਼ ਇਨਪੁੱਟ ਰੋਕੋ", listening: "ਸੁਣ ਰਿਹਾ ਹੈ…",
    previous: "ਪਿਛਲੀ ਸਲਾਈਡ", play: "ਚਲਾਓ", pause: "ਰੋਕੋ", resume: "ਜਾਰੀ ਰੱਖੋ", replay: "ਦੁਬਾਰਾ ਚਲਾਓ", next: "ਅਗਲੀ ਸਲਾਈਡ", speed: "ਗਤੀ",
    mute: "ਅਧਿਆਪਕ ਦੀ ਆਵਾਜ਼ ਬੰਦ ਕਰੋ", unmute: "ਅਧਿਆਪਕ ਦੀ ਆਵਾਜ਼ ਚਾਲੂ ਕਰੋ", captionsOn: "ਕੈਪਸ਼ਨ: ਚਾਲੂ", captionsOff: "ਕੈਪਸ਼ਨ: ਬੰਦ",
    progress: "ਤਰੱਕੀ", complete: "ਮੁਕੰਮਲ", unsupportedVoice: "ਆਵਾਜ਼ ਉਪਲਬਧ ਨਹੀਂ; ਬੋਰਡ ਲਿਖਾਈ ਅਤੇ ਕੈਪਸ਼ਨ ਜਾਰੀ ਰਹਿਣਗੇ।", voiceInputError: "ਮਾਈਕ੍ਰੋਫ਼ੋਨ ਉਪਲਬਧ ਨਹੀਂ। ਇਸ ਦੀ ਥਾਂ ਲਿਖੋ।",
    installVoice: "ਕੁਦਰਤੀ ਆਵਾਜ਼ ਲਈ ਡਿਵਾਈਸ ਸੈਟਿੰਗਾਂ ਵਿੱਚ $language ਆਵਾਜ਼ ਇੰਸਟਾਲ ਕਰੋ।",
    state: { idle: "ਪੜ੍ਹਾਉਣ ਲਈ ਤਿਆਰ", writing: "ਬੋਰਡ ਉੱਤੇ ਲਿਖ ਰਿਹਾ ਹੈ", explaining: "ਸਮਝਾ ਰਿਹਾ ਹੈ", asking: "ਸਵਾਲ ਪੁੱਛ ਰਿਹਾ ਹੈ", listening: "ਸੁਣ ਰਿਹਾ ਹੈ", thinking: "ਵਿਆਖਿਆ ਤਿਆਰ ਕਰ ਰਿਹਾ ਹੈ", happy: "ਬਹੁਤ ਵਧੀਆ" },
    traceStep: "ਕਦਮ", traceVariables: "ਵੇਰੀਏਬਲ", traceOutput: "ਆਉਟਪੁੱਟ",
  },
  ur: {
    title: "لائیو AI استاد وائٹ بورڈ", language: "سبق کی زبان", boardTab: "لائیو بورڈ", videoTab: "اختیاری YouTube ویڈیوز", noVideos: "کوئی ویڈیو نہیں ملی؛ لائیو بورڈ دستیاب ہے۔",
    preparing: "آپ کا سبق تیار ہو رہا ہے…", boardReady: "بورڈ تیار ہے۔", diagramLabel: "سبق کے تصور کا خاکہ", teacher: "ودیا سیتو AI استاد",
    switchTeacher: "استاد تبدیل کریں", doubtPrompt: "کیا آپ کا کوئی سوال ہے؟", yes: "ہاں", no: "نہیں", closing: "زبردست! مشق جاری رکھیں!",
    replayLesson: "سبق دوبارہ چلائیں", doneClose: "مکمل / بند کریں", doubtLabel: "کیا سمجھاؤں؟", doubtPlaceholder: "اپنا سوال پوچھیں…",
    ask: "پوچھیں", thinking: "سوچ رہا ہے", startMic: "اپنا سوال بولیں", stopMic: "آواز روکیں", listening: "سن رہا ہے…",
    previous: "پچھلی سلائیڈ", play: "چلائیں", pause: "روکیں", resume: "جاری رکھیں", replay: "دوبارہ چلائیں", next: "اگلی سلائیڈ", speed: "رفتار",
    mute: "استاد کی آواز بند کریں", unmute: "استاد کی آواز کھولیں", captionsOn: "کیپشن: آن", captionsOff: "کیپشن: آف",
    progress: "پیش رفت", complete: "مکمل", unsupportedVoice: "آواز دستیاب نہیں؛ بورڈ لکھائی اور کیپشن جاری رہیں گے۔", voiceInputError: "مائیکروفون دستیاب نہیں۔ اس کے بجائے لکھیں۔",
    installVoice: "قدرتی آواز کے لیے ڈیوائس کی ترتیبات میں $language آواز انسٹال کریں۔",
    state: { idle: "پڑھانے کے لیے تیار", writing: "بورڈ پر لکھ رہا ہے", explaining: "سمجھا رہا ہے", asking: "سوال پوچھ رہا ہے", listening: "سن رہا ہے", thinking: "وضاحت تیار کر رہا ہے", happy: "بہت خوب" },
    traceStep: "مرحلہ", traceVariables: "متغیرات", traceOutput: "آؤٹ پٹ",
  },
};
