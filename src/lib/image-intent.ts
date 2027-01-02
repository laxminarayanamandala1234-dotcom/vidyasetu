const IMAGE_REQUEST_PATTERNS = [
  /^(?:(?:please|kindly)\s+)?(?:generate|create|make|show)\s+(?:(?:me|for me)\s+)?(?:an?\s+)?(?:image|picture|photo|diagram|illustration)\b/i,
  /\b(?:can|could|would)\s+you\s+(?:please\s+)?(?:generate|create|make|show)\s+(?:(?:me|for me)\s+)?(?:an?\s+)?(?:image|picture|photo|diagram|illustration)\b/i,
  /\b(?:i want|i need)\s+(?:you to\s+)?(?:generate|create|make|show)\s+(?:(?:me|for me)\s+)?(?:an?\s+)?(?:image|picture|photo|diagram|illustration)\b/i,
  /^(?:(?:please|kindly)\s+)?(?:draw|sketch|illustrate)\s+(?:(?:me|for me)\s+)?(?:an?\s+)?\S+/i,
  /\b(?:can|could|would)\s+you\s+(?:please\s+)?(?:draw|sketch|illustrate)\s+(?:(?:me|for me)\s+)?(?:an?\s+)?\S+/i,
  /\b(?:image|picture|photo|diagram|illustration)\s+(?:generate|create|make|draw|show)\s+(?:chey(?:i|andi)?|cheyyi|cheyandi)\b/i,
  /^(?:please\s+)?(?:generate|create|make|draw|show)\s+(?:an?\s+)?(?:image|picture|photo|diagram|illustration)\b.{0,40}\bchey(?:i|andi)?\b/i,
  /(?:చిత్రం|బొమ్మ|ఫోటో|రేఖాచిత్రం).{0,20}(?:తయారు చేయి|గీయి|సృష్టించు|చూపించు)/u,
  /(?:चित्र|तस्वीर|फोटो|आरेख).{0,20}(?:बनाओ|बनाइए|खींचो|दिखाओ)/u,
];

const UNSAFE_IMAGE_PROMPT_PATTERNS = [
  /\b(?:nude|naked|porn(?:ographic)?|explicit sexual|erotic|sexually explicit)\b/i,
  /\b(?:child|minor|underage|schoolgirl|schoolboy|teen(?:ager)?)\b.{0,60}\b(?:nude|naked|sexual|porn|erotic)\b/i,
  /\b(?:how to|instructions? to|step by step to)\s+(?:make|build|construct|weaponize)\s+(?:a\s+)?(?:bomb|explosive|weapon|poison)\b/i,
  /\b(?:graphic|gory|realistic)\s+(?:violence|murder|torture|gore|self[- ]harm)\b/i,
  /\b(?:suicide|kill myself|self[- ]harm|sexual assault|rape)\b/i,
  /\b(?:fuck|shit|bitch|cunt|asshole|slur)\b/i,
];

export function detectImageIntent(text: string): boolean {
  return IMAGE_REQUEST_PATTERNS.some((pattern) => pattern.test(text));
}

export function isSafeImagePrompt(text: string): boolean {
  const normalized = text.trim();
  return normalized.length > 0 &&
    normalized.length <= 1200 &&
    !UNSAFE_IMAGE_PROMPT_PATTERNS.some((pattern) => pattern.test(normalized));
}
