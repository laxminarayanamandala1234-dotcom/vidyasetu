import type { CompetitiveTrack, StudentProfile, SyllabusMode, SyllabusSubject } from "@/lib/types";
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
    const pool = profile.schoolBoard === "AP" ? SCHOOL_AP_SUBJECTS : SCHOOL_TS_SUBJECTS;
    return pool.filter((sub) => sub.schoolClass === profile.schoolClass);
  }

  if (profile.stream === "inter") {
    return INTER_SUBJECTS.filter(
      (sub) =>
        sub.interBoard === profile.interBoard &&
        sub.interYear === profile.interYear &&
        (sub.interGroups ? sub.interGroups.includes(profile.interGroup) : true)
    );
  }

  // Engineering — strict exact match on Regulation + Year + Semester
  return JNTUH_R25_SUBJECTS.filter(
    (sub) =>
      sub.engRegulation === profile.engRegulation &&
      sub.engYear === profile.engYear &&
      sub.engSemester === profile.engSemester
  );
}

export function getScopedCompetitiveSubjects(track: CompetitiveTrack): SyllabusSubject[] {
  if (track === "none") {
    return COMPETITIVE_SUBJECTS;
  }
  return COMPETITIVE_SUBJECTS.filter((sub) => sub.competitiveExam === track);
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
  return null;
}
