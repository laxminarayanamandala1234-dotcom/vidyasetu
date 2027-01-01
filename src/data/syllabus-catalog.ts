import type { CompetitiveTrack, StudentProfile, SyllabusMode, SyllabusSubject } from "@/lib/types";
import {
  COMPETITIVE_EXAM_DEFINITIONS,
  CURRICULUM_TRACKS,
  getCurriculumScopeOptions,
  getCurriculumSubjects,
  getProfileCurriculumSelection,
} from "./academic-catalog";
import { INTER_SUBJECTS } from "./syllabus-inter";
import { JNTUH_R25_SUBJECTS } from "./syllabus-jntuh-r25";
import { SCHOOL_AP_SUBJECTS } from "./syllabus-school-ap";
import { COMPETITIVE_SUBJECTS } from "./syllabus-school-comp";
import { SCHOOL_TS_SUBJECTS } from "./syllabus-school-ts";

export const SYLLABUS_CATALOG: SyllabusSubject[] = [
  ...SCHOOL_TS_SUBJECTS,
  ...SCHOOL_AP_SUBJECTS,
  ...INTER_SUBJECTS,
  ...JNTUH_R25_SUBJECTS,
  ...COMPETITIVE_SUBJECTS,
];

export function getScopedAcademicSubjects(
  profile: Pick<
    StudentProfile,
    | "stream"
    | "schoolBoard"
    | "schoolClass"
    | "interBoard"
    | "interYear"
    | "interGroup"
    | "engRegulation"
    | "engYear"
    | "engSemester"
    | "engBranch"
  >
): SyllabusSubject[] {
  if (profile.stream === "school") {
    const pool = profile.schoolBoard === "AP"
      ? SCHOOL_AP_SUBJECTS
      : profile.schoolBoard === "TS"
        ? SCHOOL_TS_SUBJECTS
        : getCurriculumSubjects(getProfileCurriculumSelection(profile));
    const scoped = pool.filter((sub) => sub.schoolClass === profile.schoolClass);
    return scoped.length > 0 ? scoped : getCurriculumSubjects(getProfileCurriculumSelection(profile));
  }

  if (profile.stream === "inter") {
    const scoped = INTER_SUBJECTS.filter(
      (sub) =>
        sub.interBoard === profile.interBoard &&
        sub.interYear === profile.interYear &&
        (sub.interGroups ? sub.interGroups.includes(profile.interGroup) : true)
    );
    return scoped.length > 0 ? scoped : getCurriculumSubjects(getProfileCurriculumSelection(profile));
  }

  const scoped = JNTUH_R25_SUBJECTS.filter(
    (sub) =>
      sub.engRegulation === profile.engRegulation &&
      sub.engYear === profile.engYear &&
      sub.engSemester === profile.engSemester &&
      (!sub.engBranch || sub.engBranch === profile.engBranch)
  );
  return scoped.length > 0 ? scoped : getCurriculumSubjects(getProfileCurriculumSelection(profile));
}

export function getScopedCompetitiveSubjects(track: CompetitiveTrack): SyllabusSubject[] {
  if (track === "none") {
    return [
      ...COMPETITIVE_SUBJECTS,
      ...COMPETITIVE_EXAM_DEFINITIONS
        .filter((exam) => !COMPETITIVE_SUBJECTS.some((subject) => subject.competitiveExam === exam.track))
        .flatMap((exam) =>
          getCurriculumSubjects({ trackId: `exam-${exam.track}`, level: "all" })
      ),
    ];
  }
  const curated = COMPETITIVE_SUBJECTS.filter((sub) => sub.competitiveExam === track);
  return curated.length > 0
    ? curated
    : getCurriculumSubjects({ trackId: `exam-${track}`, level: "all" });
}

export function getScopedSubjects(
  profile: Pick<
    StudentProfile,
    | "stream"
    | "schoolBoard"
    | "schoolClass"
    | "interBoard"
    | "interYear"
    | "interGroup"
    | "engRegulation"
    | "engYear"
    | "engSemester"
    | "engBranch"
    | "competitiveTrack"
  >,
  mode: SyllabusMode = "academic"
): SyllabusSubject[] {
  if (mode === "competitive") {
    return getScopedCompetitiveSubjects(profile.competitiveTrack);
  }
  return getScopedAcademicSubjects(profile);
}

export function findTopicAndSubject(topicId: string): {
  subject: SyllabusSubject;
  topic: SyllabusSubject["topics"][number];
} | null {
  for (const subject of SYLLABUS_CATALOG) {
    const topic = subject.topics.find((t) => t.id === topicId);
    if (topic) {
      return { subject, topic };
    }
  }
  return getGeneratedTopicIndex().get(topicId) || null;
}

let generatedTopicIndex: Map<string, { subject: SyllabusSubject; topic: SyllabusSubject["topics"][number] }> | null = null;

function getGeneratedTopicIndex() {
  if (generatedTopicIndex) return generatedTopicIndex;
  generatedTopicIndex = new Map();
  for (const track of CURRICULUM_TRACKS) {
    for (const option of getCurriculumScopeOptions(track.id)) {
      for (const subject of getCurriculumSubjects(option.selection)) {
        for (const topic of subject.topics) {
          generatedTopicIndex.set(topic.id, { subject, topic });
        }
      }
    }
  }
  return generatedTopicIndex;
}
