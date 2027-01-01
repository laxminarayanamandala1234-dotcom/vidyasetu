import type { LanguageCode } from "./types";

export type SubjectTeacherId = "default" | "maths" | "english" | "physics";
export type TeacherPersonaId =
  | SubjectTeacherId
  | "invigilator"
  | "chemistry"
  | "biology"
  | "social"
  | "aptitude"
  | "cs-lab"
  | "physics-lab"
  | "chemistry-lab"
  | "bio-lab"
  | "ece-lab"
  | "elcs-lab"
  | "workshop-lab";

export interface SubjectTeacherOption {
  id: SubjectTeacherId;
  color: string;
  gender: "male" | "female";
}

export const SUBJECT_TEACHERS: SubjectTeacherOption[] = [
  { id: "default", color: "#4f46e5", gender: "male" },
  { id: "maths", color: "#0f766e", gender: "female" },
  { id: "english", color: "#c2410c", gender: "female" },
  { id: "physics", color: "#7c3aed", gender: "male" },
];

export const TEACHER_PERSONA_GENDERS: Record<TeacherPersonaId, "male" | "female"> = {
  // Active portraits on disk:
  default: "male",        // smiling blue-suit boy anime
  maths: "female",        // chalk-holding girl anime
  english: "female",      // beige-blazer glasses girl anime
  physics: "male",        // serious grey-suit boy anime
  invigilator: "male",    // currently matches grey-suit boy portrait (invigilator.png / teacher.png)
  // Optional future personas:
  chemistry: "female",
  biology: "male",
  social: "female",
  aptitude: "male",
  "cs-lab": "female",
  "physics-lab": "male",
  "chemistry-lab": "female",
  "bio-lab": "male",
  "ece-lab": "female",
  "elcs-lab": "male",
  "workshop-lab": "female",
};

export const AVAILABLE_TEACHER_ASSETS: Partial<Record<TeacherPersonaId, string>> = {
  default: "/teachers/default.png",
  maths: "/teachers/maths.png",
  english: "/teachers/english.png",
  physics: "/teachers/physics.png",
  // The verified invigilator portrait is used when present; adding it at this path upgrades the fallback without component changes.
  invigilator: "/teachers/invigilator.png",
};

export const TEACHER_PORTRAIT_PATHS: Record<SubjectTeacherId, string | null> = {
  default: AVAILABLE_TEACHER_ASSETS.default || null,
  maths: AVAILABLE_TEACHER_ASSETS.maths || null,
  english: AVAILABLE_TEACHER_ASSETS.english || null,
  physics: AVAILABLE_TEACHER_ASSETS.physics || null,
};

export const INVIGILATOR_PORTRAIT_PATH =
  AVAILABLE_TEACHER_ASSETS.invigilator || AVAILABLE_TEACHER_ASSETS.physics || null;

export const VIDYASETU_LOGO_PATH = "/vidyasetu-logo.webp";

export const TEACHER_NAMES: Record<LanguageCode, Record<SubjectTeacherId, string>> = {
  en: { default: "CS & Coding Mentor", maths: "Maths Teacher", english: "English Teacher", physics: "Physics Teacher" },
  te: { default: "కంప్యూటర్ సైన్స్ & కోడింగ్ మార్గదర్శి", maths: "గణిత ఉపాధ్యాయుడు", english: "ఆంగ్ల ఉపాధ్యాయుడు", physics: "భౌతిక శాస్త్ర ఉపాధ్యాయుడు" },
  hi: { default: "कंप्यूटर विज्ञान और कोडिंग मार्गदर्शक", maths: "गणित शिक्षक", english: "अंग्रेज़ी शिक्षक", physics: "भौतिकी शिक्षक" },
  ta: { default: "கணினி அறிவியல் மற்றும் குறியீட்டு வழிகாட்டி", maths: "கணித ஆசிரியர்", english: "ஆங்கில ஆசிரியர்", physics: "இயற்பியல் ஆசிரியர்" },
  kn: { default: "ಕಂಪ್ಯೂಟರ್ ವಿಜ್ಞಾನ ಮತ್ತು ಕೋಡಿಂಗ್ ಮಾರ್ಗದರ್ಶಕ", maths: "ಗಣಿತ ಶಿಕ್ಷಕರು", english: "ಇಂಗ್ಲಿಷ್ ಶಿಕ್ಷಕರು", physics: "ಭೌತಶಾಸ್ತ್ರ ಶಿಕ್ಷಕರು" },
  ml: { default: "കമ്പ്യൂട്ടർ സയൻസ്, കോഡിംഗ് വഴികാട്ടി", maths: "ഗണിത അധ്യാപകൻ", english: "ഇംഗ്ലീഷ് അധ്യാപകൻ", physics: "ഭൗതികശാസ്ത്ര അധ്യാപകൻ" },
  mr: { default: "संगणक विज्ञान आणि कोडिंग मार्गदर्शक", maths: "गणित शिक्षक", english: "इंग्रजी शिक्षक", physics: "भौतिकशास्त्र शिक्षक" },
  bn: { default: "কম্পিউটার বিজ্ঞান ও কোডিং গাইড", maths: "গণিত শিক্ষক", english: "ইংরেজি শিক্ষক", physics: "পদার্থবিদ্যার শিক্ষক" },
  gu: { default: "કમ્પ્યુટર વિજ્ઞાન અને કોડિંગ માર્ગદર્શક", maths: "ગણિત શિક્ષક", english: "અંગ્રેજી શિક્ષક", physics: "ભૌતિકશાસ્ત્ર શિક્ષક" },
  pa: { default: "ਕੰਪਿਊਟਰ ਵਿਗਿਆਨ ਅਤੇ ਕੋਡਿੰਗ ਮਾਰਗਦਰਸ਼ਕ", maths: "ਗਣਿਤ ਅਧਿਆਪਕ", english: "ਅੰਗਰੇਜ਼ੀ ਅਧਿਆਪਕ", physics: "ਭੌਤਿਕ ਵਿਗਿਆਨ ਅਧਿਆਪਕ" },
  ur: { default: "کمپیوٹر سائنس اور کوڈنگ رہنما", maths: "ریاضی کے استاد", english: "انگریزی کے استاد", physics: "طبیعیات کے استاد" },
};
