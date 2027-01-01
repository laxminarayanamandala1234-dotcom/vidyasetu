import type { StudentProfile } from "./types";

const ACTIVE_PROFILE_KEY = "vidyasetu:auth:active-profile";
const profileKey = (userId: string) => `vidyasetu:auth:profile:${userId}`;
type CachedProfile = Omit<
  StudentProfile,
  "dateOfBirth" | "gender" | "guardianName" | "guardianContact" | "username"
>;

function isCachedProfile(value: unknown): value is CachedProfile {
  if (!value || typeof value !== "object") return false;
  const profile = value as Record<string, unknown>;
  const textFields: (keyof CachedProfile)[] = [
    "userId",
    "fullName",
    "email",
    "mobile",
    "rollNumber",
    "institutionName",
    "courseBranch",
    "bio",
    "schoolBoard",
    "schoolClass",
    "interBoard",
    "interYear",
    "interGroup",
    "engRegulation",
    "engYear",
    "engSemester",
    "engBranch",
    "competitiveTrack",
    "preferredLanguage",
  ];
  return (
    textFields.every((field) => typeof profile[field] === "string") &&
    ["school", "inter", "engineering"].includes(String(profile.stream)) &&
    typeof profile.dailyStudyHours === "number" &&
    typeof profile.xp === "number" &&
    typeof profile.streakDays === "number" &&
    profile.onboardingCompleted === true
  );
}

export function readCachedProfile(): StudentProfile | null {
  try {
    const userId = localStorage.getItem(ACTIVE_PROFILE_KEY);
    if (!userId) return null;
    const rawProfile = localStorage.getItem(profileKey(userId));
    if (!rawProfile) return null;
    const parsed: unknown = JSON.parse(rawProfile);
    if (!isCachedProfile(parsed) || parsed.userId !== userId) return null;
    return {
      ...parsed,
      dateOfBirth: "",
      gender: "",
      guardianName: "",
      guardianContact: "",
      username: "",
    };
  } catch (error) {
    console.warn(
      "[VidyaSetu] Could not read cached profile.",
      error instanceof Error ? error.name : "UNKNOWN"
    );
    return null;
  }
}

export function cacheProfile(profile: StudentProfile): void {
  if (!profile.onboardingCompleted) return;
  try {
    const previousUserId = localStorage.getItem(ACTIVE_PROFILE_KEY);
    if (previousUserId && previousUserId !== profile.userId) {
      localStorage.removeItem(profileKey(previousUserId));
    }
    const cachedProfile: CachedProfile = {
      userId: profile.userId,
      fullName: profile.fullName,
      email: profile.email,
      mobile: profile.mobile,
      rollNumber: profile.rollNumber,
      institutionName: profile.institutionName,
      courseBranch: profile.courseBranch,
      bio: profile.bio,
      stream: profile.stream,
      schoolBoard: profile.schoolBoard,
      schoolClass: profile.schoolClass,
      interBoard: profile.interBoard,
      interYear: profile.interYear,
      interGroup: profile.interGroup,
      engRegulation: profile.engRegulation,
      engYear: profile.engYear,
      engSemester: profile.engSemester,
      engBranch: profile.engBranch,
      competitiveTrack: profile.competitiveTrack,
      preferredLanguage: profile.preferredLanguage,
      dailyStudyHours: profile.dailyStudyHours,
      onboardingCompleted: profile.onboardingCompleted,
      xp: profile.xp,
      streakDays: profile.streakDays,
    };
    localStorage.setItem(profileKey(profile.userId), JSON.stringify(cachedProfile));
    localStorage.setItem(ACTIVE_PROFILE_KEY, profile.userId);
  } catch (error) {
    console.warn(
      "[VidyaSetu] Could not cache profile for hydration.",
      error instanceof Error ? error.name : "UNKNOWN"
    );
  }
}

export function clearCachedProfile(): void {
  try {
    const userId = localStorage.getItem(ACTIVE_PROFILE_KEY);
    if (userId) localStorage.removeItem(profileKey(userId));
    localStorage.removeItem(ACTIVE_PROFILE_KEY);
  } catch (error) {
    console.warn(
      "[VidyaSetu] Could not clear cached profile.",
      error instanceof Error ? error.name : "UNKNOWN"
    );
  }
}
