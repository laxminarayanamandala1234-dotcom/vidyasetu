import { CODING_LANGUAGES } from "./languages";
import { BROWSER_PROGRAMS } from "./programs/browser";
import { CORE_PROGRAMS } from "./programs/core";
import { MODERN_PROGRAMS } from "./programs/modern";
import { SYSTEMS_PROGRAMS } from "./programs/systems";
import type { CodingLanguageId, CodingLanguageMeta, PracticeProgram } from "./types";

export * from "./types";
export * from "./extensions";
export { CODING_LANGUAGES };

export const ALL_PRACTICE_PROGRAMS: PracticeProgram[] = [
  ...BROWSER_PROGRAMS,
  ...SYSTEMS_PROGRAMS,
  ...CORE_PROGRAMS,
  ...MODERN_PROGRAMS,
];

const LANG_MAP = new Map<CodingLanguageId, CodingLanguageMeta>(
  CODING_LANGUAGES.map((l) => [l.id, l])
);

export function getLanguageMeta(id: CodingLanguageId): CodingLanguageMeta {
  return LANG_MAP.get(id) || CODING_LANGUAGES[0];
}

export function getProgramsByLanguage(id: CodingLanguageId): PracticeProgram[] {
  return ALL_PRACTICE_PROGRAMS.filter((p) => p.language === id);
}
