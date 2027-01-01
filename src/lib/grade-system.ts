export const GRADE_SCALE = [
  { grade: "O", label: "Outstanding", minPercentage: 90, gradePoint: 10, passed: true },
  { grade: "A+", label: "Excellent", minPercentage: 80, gradePoint: 9, passed: true },
  { grade: "A", label: "Very Good", minPercentage: 70, gradePoint: 8, passed: true },
  { grade: "B+", label: "Good", minPercentage: 60, gradePoint: 7, passed: true },
  { grade: "B", label: "Above Average", minPercentage: 50, gradePoint: 6, passed: true },
  { grade: "C", label: "Pass", minPercentage: 40, gradePoint: 5, passed: true },
  { grade: "F", label: "Needs Improvement", minPercentage: 0, gradePoint: 0, passed: false },
] as const;

export type GradeCode = (typeof GRADE_SCALE)[number]["grade"];

export interface GradeResult {
  percentage: number;
  grade: GradeCode;
  gradePoint: number;
  passed: boolean;
}

export function calculateGrade(marksObtained: number, totalMarks: number): GradeResult {
  const percentage = totalMarks > 0
    ? Math.min(100, Math.max(0, (marksObtained / totalMarks) * 100))
    : 0;
  const band = GRADE_SCALE.find((item) => percentage >= item.minPercentage) || GRADE_SCALE[GRADE_SCALE.length - 1];
  return {
    percentage: Math.round(percentage * 100) / 100,
    grade: band.grade,
    gradePoint: band.gradePoint,
    passed: band.passed,
  };
}
